import test from 'node:test';
import assert from 'node:assert/strict';
import storeApi from '../state/store.js';
import { createDocumentWorkbench } from '../services/workspace-document-session.mjs';
import { createBlankStageSnapshot } from '../ui/creative-stages-panel.mjs';

test('new canvases retain earlier pixels, source, reference, names and per-document history through switches and recovery', async () => {
  const store = storeApi.createStore();
  const first = createBlankStageSnapshot(storeApi, store, { width: 3, height: 2, name: '第一画布' });
  first.patternState.grid[1][2] = { code: 'F11', rgb: [90, 20, 20] };
  first.sourceState.dataUrl = 'data:image/png;base64,dGVzdA==';
  first.referenceState.opacity = .37;
  store.replaceNamespaces(first);
  let history = { version: 1, undo: ['first-stroke'], redo: [] }, saved;
  const editor = {
    suspendHistory: () => structuredClone(history),
    resumeHistory: value => { history = structuredClone(value || {version:1,undo:[],redo:[]}); },
    exportHistory: value => structuredClone(value || history),
    importHistory: value => structuredClone(value),
  };
  const persist = { get: async () => saved, put: async value => { saved = structuredClone(value); } };
  let index = 0;
  const workbench = createDocumentWorkbench({ store, storeApi, editor, persist, idFactory: () => `canvas-${++index}` });
  workbench.initialize();
  const firstId = workbench.getState().activeId;
  for (const [width, height, name] of [[5,4,'第二画布'],[7,6,'第三画布']]) {
    const next = createBlankStageSnapshot(storeApi, store, {width,height,name});
    const id = await workbench.addSnapshot(next, name);
    await workbench.activate(id);
    assert.equal(store.getState().patternState.width, width);
  }
  await workbench.activate(firstId);
  assert.equal(store.getState().patternState.grid[1][2].code, 'F11');
  assert.equal(store.getState().sourceState.dataUrl, first.sourceState.dataUrl);
  assert.equal(store.getState().referenceState.opacity, .37);
  assert.deepEqual(history.undo, ['first-stroke']);
  assert.deepEqual(workbench.getState().order.map(id => workbench.getState().entries[id].name), ['第一画布','第二画布','第三画布']);
  await workbench.save();
  await workbench.activate(workbench.getState().order[2]);
  await workbench.restore();
  assert.equal(workbench.getState().activeId, firstId);
  assert.equal(store.getState().patternState.grid[1][2].code, 'F11');
  assert.deepEqual(history.undo, ['first-stroke']);
});
