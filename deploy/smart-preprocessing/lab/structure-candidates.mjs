/** Experimental fixed-grid candidates. No production routing or recommendation. */
export const STRUCTURE_CANDIDATES = Object.freeze([
  Object.freeze({ id: 'region-edge-v1', version: '1.0.0', label: '区域主色与边缘保留',
    upstreamRevision: 'ad668369a648027208ed188e44322a868a67f6a9', experimental: true }),
  Object.freeze({ id: 'fixed-two-stage-v1', version: '1.0.0', label: '固定尺寸双阶段结构重建',
    upstreamRevision: 'ef376e57e1c272633ca2dbf5f29ec3fcf6596465', experimental: true }),
  Object.freeze({ id: 'structure-protected-v1', version: '1.0.0', label: '连续结构保护采样',
    upstreamRevision: 'libms-perceptual-structure-v1', experimental: true }),
  Object.freeze({ id: 'value-relations-v1', version: '1.0.0', label: '局部明暗关系保护',
    upstreamRevision: 'libms-value-relations-v1', experimental: true }),
]);
export const STRUCTURE_RECOMMENDATION_WHITELIST = Object.freeze([]);
