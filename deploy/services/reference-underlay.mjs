/** Both images share the reference transform so switching keeps their alignment. */
export function resolveReferenceImage(reference = {}, sourceUrl = '') {
  const referenceUrl = reference.url || (reference.useSource !== false ? sourceUrl : '');
  const underlayUrl = reference.underlayUrl || '';
  const isUnderlay = Boolean(underlayUrl && (reference.activeImage === 'underlay' || !referenceUrl));
  return {
    ...reference,
    url: isUnderlay ? underlayUrl : referenceUrl,
    activeImage: isUnderlay ? 'underlay' : 'reference',
    isUnderlay,
    hasUploadedImage: Boolean(reference.url || underlayUrl),
    smoothing: isUnderlay ? 'smooth' : reference.smoothing,
  };
}
