/**
 * WebGL2 backend: single shader, dynamic vertex buffer, sprite batcher.
 * One draw call per texture (atlas page); quads are 4 verts / 6 indices.
 * A built-in 1x1 white texture lets colored shapes batch with textured sprites.
 */
import type { Renderer, RenderStats, SpriteDraw } from './renderer.js';
const VERT = `#version 300 es
layout(location=0) in vec2 aPos; layout(location=1) in vec2 aUV; layout(location=2) in vec4 aColor;
uniform vec2 uRes; out vec2 vUV; out vec4 vColor;
void main(){ vec2 clip = (aPos / uRes) * 2.0 - 1.0; gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0); vUV=aUV; vColor=aColor; }`;
const FRAG = `#version 300 es
precision mediump float; in vec2 vUV; in vec4 vColor; uniform sampler2D uTex; out vec4 outColor;
void main(){ outColor = texture(uTex, vUV) * vColor; }`;
const MAX_QUADS = 10000;
function hexToRgba(hex: string): [number, number, number, number] {
  const h = hex.replace('#', '');
  const v = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255, 1];
}
export class WebGLRenderer implements Renderer {
  readonly kind = 'webgl2' as const;
  private gl: WebGL2RenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private vbo: WebGLBuffer | null = null; private ibo: WebGLBuffer | null = null; private vao: WebGLVertexArrayObject | null = null;
  private whiteTex: WebGLTexture | null = null;
  private verts = new Float32Array(MAX_QUADS * 4 * 8); // x,y,u,v,r,g,b,a per vertex
  private quadCount = 0; private width = 0; private height = 0;
  private stats: RenderStats = { drawCalls: 0, sprites: 0, frameMs: 0, triangles: 0 };
  private frameStart = 0; private lost = false; private canvas: HTMLCanvasElement | null = null;
  private tex: WebGLTexture | null = null; private texImage: HTMLImageElement | HTMLCanvasElement | null = null;
  init(canvas: HTMLCanvasElement): boolean {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
    if (!gl) return false;
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.setupGL(); });
    return this.setupGL();
  }
  private compile(type: number, src: string): WebGLShader {
    const gl = this.gl as WebGL2RenderingContext;
    const sh = gl.createShader(type) as WebGLShader; gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { const log = gl.getShaderInfoLog(sh); gl.deleteShader(sh); throw new Error(`Shader compile failed: ${log}`); }
    return sh;
  }
  private setupGL(): boolean {
    const gl = this.gl as WebGL2RenderingContext;
    const vs = this.compile(gl.VERTEX_SHADER, VERT); const fs = this.compile(gl.FRAGMENT_SHADER, FRAG);
    this.prog = gl.createProgram() as WebGLProgram;
    gl.attachShader(this.prog, vs); gl.attachShader(this.prog, fs); gl.linkProgram(this.prog);
    if (!gl.getProgramParameter(this.prog, gl.LINK_STATUS)) throw new Error(`Program link failed: ${gl.getProgramInfoLog(this.prog)}`);
    gl.deleteShader(vs); gl.deleteShader(fs);
    this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.verts.byteLength, gl.DYNAMIC_DRAW);
    const stride = 8 * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, stride, 2 * 4);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 4 * 4);
    const idx = new Uint32Array(MAX_QUADS * 6);
    for (let i = 0; i < MAX_QUADS; i++) { const o = i * 4, q = i * 6; idx[q]=o; idx[q+1]=o+1; idx[q+2]=o+2; idx[q+3]=o; idx[q+4]=o+2; idx[q+5]=o+3; }
    this.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    this.whiteTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.whiteTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.tex = this.whiteTex;
    if (this.texImage) this.setAtlasImage(this.texImage);
    return true;
  }
  /** Bind an atlas image as the active texture (drawn sprites use its UVs). */
  setAtlasImage(img: HTMLImageElement | HTMLCanvasElement): void {
    this.texImage = img; const gl = this.gl; if (!gl) return;
    if (this.tex && this.tex !== this.whiteTex) gl.deleteTexture(this.tex);
    const t = gl.createTexture() as WebGLTexture; gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.tex = t;
  }
  useWhiteTexture(): void { this.tex = this.whiteTex; }
  resize(w: number, h: number, dpr: number): void { this.width = w; this.height = h; if (this.canvas) { this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); } const gl = this.gl; if (gl) gl.viewport(0, 0, Math.round(w * dpr), Math.round(h * dpr)); }
  beginFrame(): void { this.quadCount = 0; this.stats.drawCalls = 0; this.stats.sprites = 0; this.stats.triangles = 0; this.frameStart = performance.now(); const gl = this.gl; if (gl && !this.lost) { gl.clearColor(0.02, 0.03, 0.06, 1); gl.clear(gl.COLOR_BUFFER_BIT); } }
  private pushQuad(x: number, y: number, w: number, h: number, rot: number, u0: number, v0: number, u1: number, v1: number, r: number, g: number, b: number, a: number): void {
    if (this.quadCount >= MAX_QUADS) this.flush();
    const c = Math.cos(rot), s = Math.sin(rot), hw = w / 2, hh = h / 2;
    const cx = x + hw, cy = y + hh;
    const corners: [number, number, number, number][] = [[-hw, -hh, u0, v0], [hw, -hh, u1, v0], [hw, hh, u1, v1], [-hw, hh, u0, v1]];
    const base = this.quadCount * 32;
    for (let i = 0; i < 4; i++) { const [lx, ly, u, v] = corners[i] as [number, number, number, number]; const o = base + i * 8;
      this.verts[o] = cx + lx * c - ly * s; this.verts[o+1] = cy + lx * s + ly * c; this.verts[o+2] = u; this.verts[o+3] = v; this.verts[o+4]=r; this.verts[o+5]=g; this.verts[o+6]=b; this.verts[o+7]=a; }
    this.quadCount++;
  }
  drawSprite(s: SpriteDraw): void {
    const [r, g, b] = hexToRgba(s.color);
    this.pushQuad(s.x, s.y, s.w, s.h, s.rot, s.u0 ?? 0, s.v0 ?? 0, s.u1 ?? 1, s.v1 ?? 1, r, g, b, 1);
    this.stats.sprites++;
  }
  drawRect(x: number, y: number, w: number, h: number, color: string, rot = 0): void { const [r,g,b]=hexToRgba(color); this.pushQuad(x,y,w,h,rot,0,0,1,1,r,g,b,1); this.stats.sprites++; }
  drawCircle(x: number, y: number, r: number, color: string): void { // approximated as a quad; Canvas2D backend draws true circles
    const [cr,cg,cb]=hexToRgba(color); this.pushQuad(x-r, y-r, r*2, r*2, 0, 0,0,1,1, cr,cg,cb,1); this.stats.sprites++; }
  drawLine(x0: number, y0: number, x1: number, y1: number, color: string, width = 1): void {
    const dx = x1-x0, dy = y1-y0, len = Math.hypot(dx, dy) || 1, ang = Math.atan2(dy, dx);
    const [r,g,b]=hexToRgba(color); this.pushQuad(x0, y0 - width/2, len, width, ang, 0,0,1,1, r,g,b,1); this.stats.sprites++; }
  flush(): void {
    const gl = this.gl; if (!gl || this.lost || this.quadCount === 0 || !this.prog) return;
    gl.useProgram(this.prog);
    gl.uniform2f(gl.getUniformLocation(this.prog, 'uRes'), this.canvas?.width ?? this.width, this.canvas?.height ?? this.height);
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.verts.subarray(0, this.quadCount * 32));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(gl.getUniformLocation(this.prog, 'uTex'), 0);
    gl.drawElements(gl.TRIANGLES, this.quadCount * 6, gl.UNSIGNED_INT, 0);
    this.stats.drawCalls++; this.stats.triangles += this.quadCount * 2; this.quadCount = 0;
  }
  endFrame(): void { this.flush(); this.stats.frameMs = performance.now() - this.frameStart; }
  getStats(): RenderStats { return { ...this.stats }; }
  get contextLost(): boolean { return this.lost; }
  dispose(): void { const gl = this.gl; if (!gl) return; if (this.vbo) gl.deleteBuffer(this.vbo); if (this.ibo) gl.deleteBuffer(this.ibo); if (this.prog) gl.deleteProgram(this.prog); if (this.whiteTex) gl.deleteTexture(this.whiteTex); if (this.tex && this.tex !== this.whiteTex) gl.deleteTexture(this.tex); this.gl = null; }
}
