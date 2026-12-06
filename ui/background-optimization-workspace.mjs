import { createBackgroundOptimization } from '../services/background-optimization.mjs';
import { createOptimizationApplication } from '../services/optimization-apply.mjs?v=20261111-large-grid-1';
import { captureDocumentSession } from '../services/workspace-document-session.mjs?v=20261111-large-grid-1';
import { taskFingerprint } from '../services/task-scheduler.mjs';
import { mountBackgroundOptimizationPanel } from './background-optimization-panel.mjs';
import { mountOptimizationComparison } from './optimization-comparison.mjs';

/** Integration uses the existing bridge, project store, commands and schemes. */
export function mountBackgroundOptimizationWorkspace({ host, interactionRoot, bridge, store,
  namespaceStore, editor, schemes, getRevision, notify = () => {}, window: win = globalThis.window,
  createController = createBackgroundOptimization, mountPanel = mountBackgroundOptimizationPanel }) {
  const palette = () => bridge.getGenerationPaletteColors();
  const maxColors = () => Number(store.getState().palette.maxColors) || palette().length;
  const getIdentity = () => {
    const state = store.getState();
    return { documentKey: bridge.getWorkbenchDocumentKey(), sourceVersion: bridge.getSourceUploadRevision(),
      parameterVersion: taskFingerprint({ generation: state.generation, maxColors: state.palette.maxColors,
        transform: bridge.getSourceTransform(), dimensions: bridge.getSourceDimensions() }),
      paletteVersion: taskFingerprint(palette()), gridVersion: getRevision() };
  };
  // A recipe is eligible only after a successful foreground generation in this
  // document. Loaded projects and manually resized/edited grids are not guessed.
  let generatedIdentity = null, disposed = false;
  const controller = createController({ getIdentity,
    getContext: () => {
      const result = bridge.getResult(), identity = getIdentity();
      if (!generatedIdentity || taskFingerprint(identity) !== taskFingerprint(generatedIdentity)
        || result.manualEdited || store.getState().status.generating) return null;
      const descriptor = bridge.getOptimizationSourceDescriptor();
      if (!descriptor) return null;
      return { sourceUrl: result.sourceUrl, descriptor, palette: palette(), maxColors: maxColors(),
        baselineGrid: result.grid, width: result.width, height: result.height };
    },
  });
  const application = createOptimizationApplication({ bridge, editor, getIdentity,
    getPalette: palette, getMaxColors: maxColors, getObjects: () => store.getState().editor,
    saveAsScheme: (candidate, title) => {
      const snapshot = captureDocumentSession(namespaceStore);
      const colors = bridge.getGridStatistics(candidate.grid);
      snapshot.patternState = { ...snapshot.patternState, grid: structuredClone(candidate.grid),
        width: candidate.width, height: candidate.height, templateLockedMask: null,
        stats: colors, editorGrid: [], generationOriginalGrid: null, generationOptimizedGrid: null,
        showingOptimizedGrid: true, directPatternFile: null, patternAdjustBase: null,
        gridAlignBase: null, structuralDetectionBaseline: null, regionalBlockReport: null,
        pindoReport: null, bgsReport: null, pwReport: null, optimizerReport: null,
        structuralTransitionReport: null, smartToleranceReport: null, smartToleranceBaselineRevision: null,
        paletteBudget: null };
      snapshot.statsState = { ...snapshot.statsState, colors, usedColors: colors.length,
        totalBeads: colors.reduce((sum, color) => sum + color.count, 0) };
      snapshot.canvasState = { ...snapshot.canvasState, width: candidate.width, height: candidate.height };
      snapshot.editorState = { ...snapshot.editorState, textLayers: [], qrLayers: [], wsSelection: null,
        selectedCell: null, activeTextLayerId: null, activeQrLayerId: null };
      snapshot.processingState = { ...snapshot.processingState, manualEdited: true };
      snapshot.statusState = { ...snapshot.statusState, hasPattern: true, dirty: true };
      snapshot.documentState = { ...snapshot.documentState, name: title };
      const id = schemes.createFromSnapshot(snapshot, title);
      notify('已另存优化方案，当前作品未改变'); return id;
    },
  });
  const panel = mountPanel({ host, controller, application, getIdentity,
    getCurrentSource: () => bridge.getResult().sourceUrl,
    mountComparison: options => mountOptimizationComparison({ ...options,
      sourceDescriptor: bridge.getOptimizationSourceDescriptor() }), onError: error => notify(error.message) });
  const generated = () => { if (disposed) return; generatedIdentity = getIdentity(); controller.request(); };
  const visibility = () => controller.setHidden(win.document.hidden);
  const activity = () => controller.noteInteraction();
  const unsubscribe = store.subscribe((_state, patch = {}) => {
    // Hover/current-color changes are not parameter changes and must not hash a
    // large palette or churn the candidate UI at pointer frequency.
    if (patch.generation || patch.palette || patch.canvas || patch.project || patch.source) {
      controller.sync(); panel.refresh();
    }
  });
  const unsubscribeNamespaces = ['documentState', 'sourceState', 'processingState', 'paletteState', 'canvasState']
    .map(namespace => namespaceStore.subscribe(namespace, () => { controller.sync(); panel.refresh(); }));
  const edited = () => { controller.sync(); panel.refresh(); };
  win.addEventListener('libms:artwork-generation-completed', generated);
  win.addEventListener('libms:grid-edited', edited);
  win.document.addEventListener('visibilitychange', visibility);
  for (const event of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'input']) interactionRoot.addEventListener(event, activity, { passive: true });
  visibility();
  const dispose = () => {
    if (disposed) return; disposed = true;
    unsubscribe(); unsubscribeNamespaces.forEach(off => off()); panel.dispose(); controller.dispose();
    win.removeEventListener('libms:artwork-generation-completed', generated);
    win.removeEventListener('libms:grid-edited', edited);
    win.document.removeEventListener('visibilitychange', visibility);
    win.removeEventListener('pagehide', dispose);
    for (const event of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'input']) interactionRoot.removeEventListener(event, activity);
  };
  win.addEventListener('pagehide', dispose);
  return { controller, application, dispose };
}
