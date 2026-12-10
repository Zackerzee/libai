import test from 'node:test';
import assert from 'node:assert/strict';
import storeApi from '../state/store.js';
import { encodeProjectImages, decodeProjectImages } from '../services/project-images.mjs';
import { captureDocumentSession, validateDocumentSession } from '../services/workspace-document-session.mjs';

const referenceUrl = 'data:image/png;base64,cmVmZXJlbmNl';
const underlayUrl = 'data:image/webp;base64,dW5kZXJsYXk=';

test('project save and reopen retain independent reference and underlay with shared alignment', () => {
  const store = storeApi.createStore();
  store.patchState('referenceState', {
    url: referenceUrl, underlayUrl, underlayName: '同尺寸原图.webp', activeImage: 'underlay',
    fit: 'stretch', offsetX: 12.5, offsetY: -4, scale: 1.25, opacity: 65, visible: true,
  });
  const saved = JSON.parse(JSON.stringify(encodeProjectImages(store.getState())));
  const reopened = decodeProjectImages(saved);
  const next = storeApi.createStore();
  next.patchState('referenceState', reopened.reference);
  for (const key of ['url','underlayUrl','underlayName','activeImage','fit','offsetX','offsetY','scale','opacity','visible']) {
    assert.deepEqual(next.getState().referenceState[key], store.getState().referenceState[key], key);
  }
  assert.equal(saved.reference.url, referenceUrl);
  assert.equal(saved.reference.underlayUrl, underlayUrl);
});

test('legacy projects get empty underlay defaults and preserve their reference settings', () => {
  const legacy = decodeProjectImages({ version: 1, reference: { url: referenceUrl, offsetX: 8, opacity: 20 } });
  assert.equal(legacy.reference.underlayUrl, '');
  assert.equal(legacy.reference.underlayName, '');
  assert.equal(legacy.reference.activeImage, 'reference');
  assert.equal(legacy.reference.offsetX, 8);
  assert.equal(legacy.reference.opacity, 20);
  assert.equal(decodeProjectImages(null).reference.activeImage, 'reference');
});

test('underlay cannot save a temporary or non-image URL and target values are validated', () => {
  for (const underlayUrl of ['blob:old-browser-url', 'https://example.com/image.png', 'data:text/plain;base64,YQ==', 'data:image/png;base64,']) {
    assert.throws(() => decodeProjectImages({version:1,reference:{underlayUrl}}), /工程原图或参考图数据无效/);
  }
  assert.throws(() => decodeProjectImages({version:1,reference:{activeImage:'other'}}), /工程原图或参考图数据无效/);
  assert.throws(() => decodeProjectImages({version:1,reference:{underlayName:12}}), /工程原图或参考图数据无效/);
});

test('document sessions retain both image bytes and active target during canvas switches', () => {
  const store = storeApi.createStore();
  store.patchState('referenceState', {url:referenceUrl,underlayUrl,underlayName:'原图',activeImage:'underlay'});
  const snapshot = validateDocumentSession(captureDocumentSession(store), storeApi);
  const next = storeApi.createStore();
  next.replaceNamespaces(snapshot);
  assert.equal(next.getState().referenceState.url, referenceUrl);
  assert.equal(next.getState().referenceState.underlayUrl, underlayUrl);
  assert.equal(next.getState().referenceState.activeImage, 'underlay');
});
