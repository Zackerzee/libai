import { paletteIdOf } from './palette-identity.js';

/** Flatten a drawing-order prefix so surviving objects keep the same appearance. */
export function planCreativeMerge(data, collection, id, usedColors = []) {
  if (!['paths', 'effects'].includes(collection)) throw new Error('未知创作对象类型');
  const items = data[collection] ?? [];
  const index = items.findIndex(item => item.id === id);
  if (index < 0) throw new Error('此对象已不存在');
  const paths = data.paths ?? [], effects = data.effects ?? [];
  const mergesEffects = collection === 'effects';
  const toneColors = usedColors.map(color => ({paletteId:paletteIdOf(color),count:color.count ?? 1}));
  const remainingEffects = (mergesEffects ? effects.slice(index + 1) : effects).map(effect =>
    effect.type === 'cel' && !effect.toneColors ? {...effect,toneColors} : effect);
  return {
    composition: {
      ...data,
      paths: mergesEffects ? paths : paths.slice(0, index + 1),
      effects: mergesEffects ? effects.slice(0, index + 1) : [],
    },
    remaining: {
      ...data,
      paths: mergesEffects ? [] : paths.slice(index + 1),
      effects: remainingEffects,
      tileInstances: [],
    },
  };
}
