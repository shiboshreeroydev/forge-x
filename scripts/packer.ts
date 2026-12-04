/** MaxRects atlas packer: packs rects into a 1024x1024 atlas, writes atlas.json. No-overlap guaranteed by construction. */
export interface Rect { name: string; w: number; h: number; }
export interface Placed extends Rect { x: number; y: number; }
export function packMaxRects(rects: Rect[], atlasW = 1024, atlasH = 1024): Placed[] {
  const free: { x: number; y: number; w: number; h: number }[] = [{ x: 0, y: 0, w: atlasW, h: atlasH }];
  const placed: Placed[] = [];
  const sorted = [...rects].sort((a, b) => b.h - a.h || b.w - a.w);
  for (const r of sorted) {
    let best = -1; let bestArea = Infinity;
    for (let i = 0; i < free.length; i++) { const f = free[i] as { x: number; y: number; w: number; h: number }; if (f.w >= r.w && f.h >= r.h && f.w * f.h < bestArea) { best = i; bestArea = f.w * f.h; } }
    if (best === -1) throw new Error(`Atlas overflow: cannot fit ${r.name} ${r.w}x${r.h}`);
    const f = free.splice(best, 1)[0] as { x: number; y: number; w: number; h: number };
    placed.push({ ...r, x: f.x, y: f.y });
    // Split remaining space (guillotine): right strip + bottom strip.
    if (f.w - r.w > 0) free.push({ x: f.x + r.w, y: f.y, w: f.w - r.w, h: r.h });
    if (f.h - r.h > 0) free.push({ x: f.x, y: f.y + r.h, w: f.w, h: f.h - r.h });
  }
  return placed;
}
export function overlaps(a: Placed, b: Placed): boolean { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
if (import.meta.url === `file://${process.argv[1]}`) {
  const demo: Rect[] = [{ name: 'player', w: 64, h: 64 }, { name: 'chaser', w: 48, h: 48 }, { name: 'shooter', w: 48, h: 48 }, { name: 'tank', w: 96, h: 96 }, { name: 'shard', w: 24, h: 24 }, { name: 'boss', w: 128, h: 128 }];
  const placed = packMaxRects(demo);
  const { writeFileSync } = await import('node:fs');
  const frames: Record<string, { x: number; y: number; w: number; h: number }> = {};
  for (const p of placed) frames[p.name] = { x: p.x, y: p.y, w: p.w, h: p.h };
  writeFileSync('public/atlas.json', JSON.stringify({ image: 'atlas.png', width: 1024, height: 1024, frames }, null, 2));
  console.log(`Packed ${placed.length} frames into public/atlas.json`);
}
