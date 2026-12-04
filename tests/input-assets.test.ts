import { describe, it, expect, vi } from 'vitest';
import { InputManager } from '../src/input/input.js';
import { AssetLoader } from '../src/assets/loader.js';
import { packMaxRects, overlaps } from '../scripts/packer.js';
const memStore = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => memStore.get(k) ?? null,
  setItem: (k: string, v: string) => { memStore.set(k, v); },
  removeItem: (k: string) => { memStore.delete(k); },
  clear: () => memStore.clear(),
  key: (i: number) => [...memStore.keys()][i] ?? null,
  get length() { return memStore.size; },
} as Storage;
describe('input action mapping', () => {
  it('key maps to action, rebinding persists via localStorage', () => {
    const input = new InputManager();
    input.onKey({ code: 'KeyW' } as KeyboardEvent, true);
    expect(input.isHeld('up')).toBe(true); expect(input.pressed('up')).toBe(true);
    input.endFrame(1 / 60); expect(input.pressed('up')).toBe(false);
    input.rebind('dash', 'KeyX'); expect(input.bindings.dash).toEqual(['KeyX']);
    const input2 = new InputManager(); expect(input2.bindings.dash).toEqual(['KeyX']);
    input.resetBindings(); expect(input.bindings.dash).toContain('Space');
  });
  it('buffer expiry', () => {
    const input = new InputManager(); input.bufferWindow = 0.1;
    input.pressAction('dash'); expect(input.buffered('dash')).toBe(true);
    input.endFrame(0.2); expect(input.buffered('dash')).toBe(false);
  });
  it('move vector normalizes diagonals and stick', () => {
    const input = new InputManager(); input.pressAction('up'); input.pressAction('right');
    const out = { x: 0, y: 0 }; input.moveVector(out); expect(Math.hypot(out.x, out.y)).toBeCloseTo(1);
    input.setStick(2, 0); input.moveVector(out); expect(out.x).toBeLessThanOrEqual(1);
  });
});
describe('asset loader retry', () => {
  it('retries then succeeds; caches by hash', async () => {
    const loader = new AssetLoader(); loader.baseDelayMs = 1;
    let calls = 0;
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => { calls++; if (calls < 3) throw new Error('down'); return new Response(JSON.stringify({ ok: true }), { status: 200 }); }) as never;
    try {
      const v = await loader.loadOne('cfg', { url: '/cfg.json', type: 'json', hash: 'abc' });
      expect(v).toEqual({ ok: true }); expect(calls).toBe(3);
      await loader.loadOne('cfg', { url: '/cfg.json', type: 'json', hash: 'abc' });
      expect(calls).toBe(3); // cached, no extra fetch
    } finally { globalThis.fetch = origFetch; }
  });
  it('gives up after max retries', async () => {
    const loader = new AssetLoader(); loader.baseDelayMs = 1; loader.maxRetries = 1;
    const origFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => { throw new Error('down'); }) as never;
    try { await expect(loader.loadOne('x', { url: '/x.json', type: 'json' })).rejects.toThrow('down'); } finally { globalThis.fetch = origFetch; }
  });
});
describe('atlas packer', () => {
  it('no overlap and all rects fit', () => {
    const rects = Array.from({ length: 40 }, (_, i) => ({ name: `r${i}`, w: 16 + (i % 5) * 16, h: 16 + (i % 3) * 16 }));
    const placed = packMaxRects(rects);
    expect(placed).toHaveLength(40);
    for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) expect(overlaps(placed[i] as never, placed[j] as never)).toBe(false);
  });
});
