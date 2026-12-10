import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveReferenceImage } from '../services/reference-underlay.mjs';

const reference = {url:'reference.png',underlayUrl:'original.png',activeImage:'underlay',fit:'stretch',offsetX:7,offsetY:-3,scale:1.4,opacity:27,smoothing:'pixelated'};
test('underlay switching retains shared alignment and reference image settings', () => {
  const original = structuredClone(reference);
  const resolved = resolveReferenceImage(reference, 'source.png');
  assert.equal(resolved.url,'original.png');
  assert.equal(resolved.smoothing,'smooth');
  for (const key of ['fit','offsetX','offsetY','scale','opacity']) assert.equal(resolved[key],reference[key]);
  assert.deepEqual(reference,original);
  const base = resolveReferenceImage({...reference,activeImage:'reference'});
  assert.equal(base.url,'reference.png'); assert.equal(base.smoothing,'pixelated');
});
test('missing underlay falls back to reference and existing source rules', () => {
  assert.equal(resolveReferenceImage({...reference,underlayUrl:''}).url,'reference.png');
  assert.equal(resolveReferenceImage({activeImage:'underlay',useSource:true},'source.png').url,'source.png');
  assert.equal(resolveReferenceImage({useSource:false},'source.png').url,'');
});
test('underlay alone remains selectable and old reference states retain behavior', () => {
  assert.equal(resolveReferenceImage({underlayUrl:'original.png'}).activeImage,'underlay');
  assert.equal(resolveReferenceImage({url:'old.png',opacity:40}).url,'old.png');
  assert.equal(resolveReferenceImage({url:'old.png'}).hasUploadedImage,true);
  assert.equal(resolveReferenceImage({},'source.png').hasUploadedImage,false);
});
