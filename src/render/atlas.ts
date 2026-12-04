/** Texture atlas: JSON frame table + image. Frames are looked up by name for sprite UVs. */
export interface AtlasFrame { x: number; y: number; w: number; h: number; }
export interface AtlasData { image: string; width: number; height: number; frames: Record<string, AtlasFrame>; }
export class Atlas {
  constructor(public data: AtlasData) {}
  frame(name: string): AtlasFrame | null { return this.data.frames[name] ?? null; }
  /** UV rect in 0..1 space for a frame. */
  uv(name: string): { u0: number; v0: number; u1: number; v1: number } | null {
    const f = this.frame(name); if (!f) return null;
    return { u0: f.x / this.data.width, v0: f.y / this.data.height, u1: (f.x + f.w) / this.data.width, v1: (f.y + f.h) / this.data.height };
  }
  static fromJSON(json: string): Atlas { return new Atlas(JSON.parse(json) as AtlasData); }
}
