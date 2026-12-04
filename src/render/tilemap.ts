/** Chunked tilemap renderer with view culling. Tiles are 32px; chunks are 16x16 tiles. */
export const TILE = 32; export const CHUNK = 16;
export class Tilemap {
  constructor(public cols: number, public rows: number, public tiles: Uint16Array) {}
  static empty(cols: number, rows: number): Tilemap { return new Tilemap(cols, rows, new Uint16Array(cols * rows)); }
  get(col: number, row: number): number { if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return 0; return this.tiles[row * this.cols + col] ?? 0; }
  set(col: number, row: number, v: number): void { if (col >= 0 && row >= 0 && col < this.cols && row < this.rows) this.tiles[row * this.cols + col] = v; }
  /** Visible tile coordinates for a world rect — culling happens here, not per-tile in render. */
  visibleTiles(view: { minX: number; minY: number; maxX: number; maxY: number }): { col: number; row: number; tile: number }[] {
    const c0 = Math.max(0, Math.floor(view.minX / TILE)), c1 = Math.min(this.cols - 1, Math.floor(view.maxX / TILE));
    const r0 = Math.max(0, Math.floor(view.minY / TILE)), r1 = Math.min(this.rows - 1, Math.floor(view.maxY / TILE));
    const out: { col: number; row: number; tile: number }[] = [];
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const t = this.get(c, r); if (t !== 0) out.push({ col: c, row: r, tile: t }); }
    return out;
  }
  chunkCount(): number { return Math.ceil(this.cols / CHUNK) * Math.ceil(this.rows / CHUNK); }
}
