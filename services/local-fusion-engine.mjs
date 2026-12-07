/** Local fusion runner; callers explicitly own opt-in and transport. */
import { buildFlatRegionCandidate } from './flat-region-candidate.mjs';
import { sourceFlatCellMask, planSourceFlatCleanup, planStructurePreservingFusion } from './structure-preserving-flat-cleanup.mjs';
import { paletteIdOf } from './palette-identity.js';
import { runGenerationPipeline } from './generation-pipeline.mjs';
import { analyzeLocalFusionEvidence, evaluateLocalFlatStructure } from './local-fusion-routing.mjs';
import { isLocalFusionSampler } from '../smart-preprocessing/local-fusion-sampler.mjs';

export function selectLocalFusionStrategy(evidence, sampler = 'auto') {
  if (sampler !== 'auto' && sampler !== 'v2-baseline' && !isLocalFusionSampler(sampler)) throw new RangeError(`Unknown local fusion strategy: ${sampler}`);
  if (sampler !== 'auto') return { sampler: sampler === 'v2-baseline' ? null : sampler, reason: 'explicit-local-override' };
  const routing = evidence?.routing;
  const signals = evidence?.fusionSignals;
  // Hard pixel routing is already decisive even when the classifier's score
  // margin is small. Require independent, clean magnification evidence rather
  // than treating that margin as a probability or enabling the fixer for photos.
  const cleanPixelGrid = routing?.mode === 'pixel' && routing.hardRule === 'hard-pixel'
    && signals?.magnificationTrace >= 0.9 && signals.traceBlockSize >= 2
    && signals.paletteSize95 <= 64 && signals.antiAliasRatio <= 0.1;
  const eligible = cleanPixelGrid || ['pixel', 'logo'].includes(routing?.mode) && routing.confidence >= 0.75;
  const policy = evaluateLocalFlatStructure(evidence?.fusionSignals);
  const externalSampler = routing?.mode === 'pixel' ? 'fusion-pixel-art-fixer' : 'fusion-image-to-pixel';
  return { sampler: eligible || policy.eligible ? externalSampler : null,
    reason: cleanPixelGrid ? 'clean-magnified-pixel-grid' : eligible ? 'high-confidence-flat-or-pixel' : policy.eligible ? 'experimental-clean-flat-structure' : 'conservative-v2-fallback', policy };
}

/** Auto routing must not turn an existing large-image upload into a failure. */
export function boundAutomaticFusionStrategy(strategy, source) {
  const pixels = Number(source?.width) * Number(source?.height);
  const desired = strategy.sampler;
  const cappedFixer = desired === 'fusion-pixel-art-fixer' && pixels > 4_000_000;
  const cappedImage = desired === 'fusion-image-to-pixel' && pixels > 16_777_216;
  if (!cappedFixer && !cappedImage) return strategy;
  const sampler = pixels <= 16_777_216 ? 'fusion-image-to-pixel' : 'fusion-pindou-dominant';
  return {...strategy,sampler,reason:'external-source-limit-compatible-fallback',
    sourceSizeFallback:{requested:desired,selected:sampler,sourcePixels:pixels}};
}

export function runLocalFusionEngine({ sampler: explicitSampler, ...request }) {
  const sampler = explicitSampler ?? request.overrides?.localFusionSampler ?? 'auto';
  const contour = sampler === 'fusion-contour-lines';
  const evidence = sampler === 'auto' || contour ? analyzeLocalFusionEvidence(request.image) : null;
  const contourBase = contour ? boundAutomaticFusionStrategy(selectLocalFusionStrategy(evidence), request.image) : null;
  const selected = selectLocalFusionStrategy(evidence, sampler);
  const strategy = sampler === 'auto' ? boundAutomaticFusionStrategy(selected, request.image) : selected;
  // Plain name uses the same field already passed through existing job overrides.
  const overrides = { ...request.overrides };
  const flatFusion = overrides.flatRegionFusion === true || overrides.flatRegionFusion === 'existing-dpid';
  const flatCandidate = overrides.flatRegionFusion === 'existing-dpid' ? 'existing-dpid' : 'local-palette-vote';
  delete overrides.flatRegionFusion;
  delete overrides.localFusionEnabled;
  delete overrides.localFusionSampler;
  if (strategy.sampler) overrides.localFusionSampler = strategy.sampler;
  if (contour) { overrides.contourBaseSampler = contourBase.sampler; overrides.contourFlatCleanup = flatFusion && Number(request.size?.width) * Number(request.size?.height) <= 100_000; }
  let result = runGenerationPipeline({ ...request, routingEvidence: evidence, experimentalSampler: null, overrides });
  let flatRegionFusion = null;
  if (flatFusion) {
    // Bound the optional second sampling pass and flat-region cleanup.
    if (result.width * result.height > 100_000) {
      flatRegionFusion = {enabled:false,reason:'bounded-experiment-size-limit'};
    } else {
      const started = performance.now();
      const used = new Map();
      for (const row of result.grid) for (const color of row) if (color) used.set(paletteIdOf(color),color);
      if (used.size) {
        const protectionThreshold = result.diagnostics?.resolvedConfig?.cleanupProtectionThreshold ?? 1;
        const isProtected = (x,y)=>(result.diagnostics?.protectionMap?.[y*result.width+x] ?? 0)>=protectionThreshold;
        const candidate = flatCandidate === 'existing-dpid'
          ? runGenerationPipeline({ ...request, onPhase: null, palette: request.maxColors > 0 ? [...used.values()] : request.palette, maxColors: 0, routingEvidence: evidence, experimentalSampler: null,
            overrides: { ...overrides, localFusionSampler: 'fusion-pindou-dpid' } })
          : buildFlatRegionCandidate(result.grid,{isProtected});
        const sourceFlat = flatCandidate === 'existing-dpid' && !result.diagnostics?.optimizationSourceDescriptor?.cropBox
          ? sourceFlatCellMask(request.image,result.width,result.height) : null;
        const protectFusion = sourceFlat ? (x,y) => isProtected(x,y) || !sourceFlat[y*result.width+x] : isProtected;
        const plan = planStructurePreservingFusion(result.grid,candidate.grid,{palette:request.palette,isProtected:protectFusion});
        const grid = result.grid.slice(), changedRows = new Set();
        for (const change of plan.changes) {
          if (!changedRows.has(change.y)) {grid[change.y]=grid[change.y].slice();changedRows.add(change.y);}
          grid[change.y][change.x]=change.after;
        }
        let residualCleanup = null;
        if (flatCandidate === 'existing-dpid') {
          const residual = buildFlatRegionCandidate(grid, {isProtected});
          const residualPlan = planStructurePreservingFusion(grid, residual.grid, {palette:request.palette,isProtected});
          for (const change of residualPlan.changes) {
            if (!changedRows.has(change.y)) {grid[change.y]=grid[change.y].slice();changedRows.add(change.y);}
            grid[change.y][change.x]=change.after;
          }
          residualCleanup = residualPlan.diagnostics;
        }
        let sourceFlatCleanup = null;
        if (flatCandidate === 'existing-dpid' && !result.diagnostics?.optimizationSourceDescriptor?.cropBox) {
          const sourcePlan = planSourceFlatCleanup(grid, request.image, {isProtected});
          for (const change of sourcePlan.changes) {
            if (!changedRows.has(change.y)) {grid[change.y]=grid[change.y].slice();changedRows.add(change.y);}
            grid[change.y][change.x]=change.after;
          }
          sourceFlatCleanup = sourcePlan.diagnostics;
        }
        const finalColors = new Set();
        for (const row of grid) for (const color of row) if (color) finalColors.add(paletteIdOf(color));
        flatRegionFusion = {...plan.diagnostics,enabled:true,candidate:flatCandidate,candidateDiagnostics:flatCandidate === 'existing-dpid'
            ? {sampler:'fusion-pindou-dpid',colorsAfterBudget:candidate.diagnostics?.colorsAfterBudget} : candidate.diagnostics,
          ...(residualCleanup ? {residualCleanup} : {}),...(sourceFlatCleanup ? {sourceFlatCleanup} : {}),milliseconds:performance.now()-started,colorsBefore:used.size,colorsAfter:finalColors.size};
        result = {...result,grid,diagnostics:{...result.diagnostics,colorsAfterBudget:finalColors.size}};
      } else flatRegionFusion = {enabled:false,reason:'empty-grid'};
    }
  }
  const fusion = { version: 2, strategy: strategy.sampler ?? 'v2-baseline', reason: strategy.reason, ...(contourBase ? {contourBaseSampler:contourBase.sampler ?? 'v2-baseline'} : {}), evidence: evidence ?? result.pipeline.analysis,
    policy: strategy.policy ?? null, sourceSizeFallback:strategy.sourceSizeFallback ?? null, scope: flatRegionFusion?.enabled ? 'sampling-and-flat-interior-fusion' : 'sampling-only', ...(flatRegionFusion ? {flatRegionFusion} : {}), legacyOptimization: false };
  return { ...result, fusion, pipeline: { ...result.pipeline, fusion }, diagnostics: { ...result.diagnostics, localFusion: fusion } };
}
