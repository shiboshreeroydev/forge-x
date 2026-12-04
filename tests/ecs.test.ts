import { describe, it, expect } from 'vitest';
import { World, NumericStore, ObjectStore, createStandardStores } from '../src/ecs/ecs.js';
describe('ECS', () => {
  it('add/remove/query correctness and generation reuse safety', () => {
    const w = new World(); const s = createStandardStores(w);
    const e1 = w.create(); w.addNumeric(e1, 'transform', { x: 10, y: 20, rot: 0, scaleX: 1, scaleY: 1 });
    const e2 = w.create(); w.addNumeric(e2, 'transform', { x: 30, y: 40, rot: 0, scaleX: 1, scaleY: 1 }); w.addNumeric(e2, 'health', { hp: 50, maxHp: 100 });
    expect(w.query('transform')).toHaveLength(2);
    expect(w.query('transform', 'health')).toHaveLength(1);
    expect(s.transform.get(e1 & 0xffff, 'x')).toBe(10);
    w.destroy(e1); expect(w.isAlive(e1)).toBe(false);
    const e3 = w.create(); // reuses index 0 with a new generation
    expect(e3).not.toBe(e1); expect(w.isAlive(e3)).toBe(true); expect(w.isAlive(e1)).toBe(false);
    expect(w.query('transform')).toHaveLength(1);
  });
  it('deferred destroy via command buffer + system stages run in order', () => {
    const w = new World(); createStandardStores(w);
    const order: string[] = [];
    w.addSystem('render', () => { order.push('render'); });
    w.addSystem('input', () => { order.push('input'); });
    w.addSystem('physics', () => { order.push('physics'); });
    const e = w.create(); w.destroyDeferred(e); expect(w.isAlive(e)).toBe(true);
    w.runSystems(1 / 60); expect(order).toEqual(['input', 'physics', 'render']); expect(w.isAlive(e)).toBe(false);
  });
  it('object store round-trips', () => {
    const w = new World(); const store = new ObjectStore<string>('tag'); w.registerStore(store);
    const e = w.create(); w.addObject(e, 'tag', 'boss'); expect((w.store('tag') as ObjectStore<string>).get(e & 0xffff)).toBe('boss');
    expect(w.query('tag')).toHaveLength(1);
  });
  it('numeric store grows past initial capacity', () => {
    const w = new World(); createStandardStores(w);
    for (let i = 0; i < 1500; i++) { const e = w.create(); w.addNumeric(e, 'transform', { x: i, y: 0, rot: 0, scaleX: 1, scaleY: 1 }); }
    expect(w.query('transform')).toHaveLength(1500);
  });
});
