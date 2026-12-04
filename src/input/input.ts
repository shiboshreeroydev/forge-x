/**
 * Input: action-map abstraction (actions, not keys). Bindings are rebindable at
 * runtime and persisted to localStorage. Keyboard, pointer, multi-touch virtual
 * stick/buttons, gamepad with deadzones, and an input-buffer window.
 */
export type ActionName = 'up' | 'down' | 'left' | 'right' | 'dash' | 'special' | 'pause' | 'confirm' | 'back';
export const ALL_ACTIONS: ActionName[] = ['up','down','left','right','dash','special','pause','confirm','back'];
export const DEFAULT_BINDINGS: Record<ActionName, string[]> = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  dash: ['Space', 'ShiftLeft'], special: ['KeyE', 'KeyQ'], pause: ['Escape', 'KeyP'],
  confirm: ['Enter', 'Space'], back: ['Escape'],
};
const STORAGE_KEY = 'forge-x.bindings.v1';
export interface BufferedInput { action: ActionName; time: number; }
export class InputManager {
  bindings: Record<ActionName, string[]> = JSON.parse(JSON.stringify(DEFAULT_BINDINGS)) as Record<ActionName, string[]>;
  private held = new Set<ActionName>();
  private pressedEdge = new Set<ActionName>();
  private keysDown = new Set<string>();
  private buffer: BufferedInput[] = [];
  bufferWindow = 0.15;
  /** Virtual stick state (-1..1). Set by touch UI or pointer. */
  stickX = 0; stickY = 0;
  pointerX = 0; pointerY = 0; pointerDown = false;
  gamepadDeadzone = 0.2;
  private gamepadIndex: number | null = null;
  private time = 0;
  constructor() { this.loadBindings(); }
  loadBindings(): void {
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) { const parsed = JSON.parse(raw) as Partial<Record<ActionName, string[]>>; for (const a of ALL_ACTIONS) if (Array.isArray(parsed[a])) this.bindings[a] = parsed[a] as string[]; } } catch { /* corrupted bindings: keep defaults */ }
  }
  saveBindings(): void { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.bindings)); } catch { /* storage unavailable */ } }
  rebind(action: ActionName, code: string): void { this.bindings[action] = [code]; this.saveBindings(); }
  resetBindings(): void { this.bindings = JSON.parse(JSON.stringify(DEFAULT_BINDINGS)) as Record<ActionName, string[]>; this.saveBindings(); }
  attach(target: HTMLElement | Window = window): void {
    target.addEventListener('keydown', (e) => this.onKey(e as KeyboardEvent, true));
    target.addEventListener('keyup', (e) => this.onKey(e as KeyboardEvent, false));
    window.addEventListener('gamepadconnected', (e) => { this.gamepadIndex = (e as GamepadEvent).gamepad.index; });
    window.addEventListener('gamepaddisconnected', () => { this.gamepadIndex = null; });
  }
  onKey(e: KeyboardEvent, down: boolean): void {
    if (down) { if (this.keysDown.has(e.code)) return; this.keysDown.add(e.code); } else this.keysDown.delete(e.code);
    for (const a of ALL_ACTIONS) {
      if (this.bindings[a]?.includes(e.code)) {
        if (down) { if (!this.held.has(a)) { this.pressedEdge.add(a); this.buffer.push({ action: a, time: this.time }); } this.held.add(a); }
        else this.held.delete(a);
      }
    }
  }
  /** Test / synthetic helper: press an action directly. */
  pressAction(a: ActionName): void { if (!this.held.has(a)) { this.pressedEdge.add(a); this.buffer.push({ action: a, time: this.time }); } this.held.add(a); }
  releaseAction(a: ActionName): void { this.held.delete(a); }
  setStick(x: number, y: number): void { this.stickX = Math.max(-1, Math.min(1, x)); this.stickY = Math.max(-1, Math.min(1, y)); }
  isHeld(a: ActionName): boolean { return this.held.has(a); }
  /** True only on the frame the action was pressed. */
  pressed(a: ActionName): boolean { return this.pressedEdge.has(a); }
  /** True if the action was pressed within the buffer window. */
  buffered(a: ActionName): boolean {
    this.buffer = this.buffer.filter((b) => this.time - b.time <= this.bufferWindow);
    return this.buffer.some((b) => b.action === a);
  }
  consumeBuffer(a: ActionName): boolean { const i = this.buffer.findIndex((b) => b.action === a); if (i >= 0) { this.buffer.splice(i, 1); return true; } return false; }
  /** Movement vector from keys / stick / gamepad, normalized. */
  moveVector(out: { x: number; y: number }): { x: number; y: number } {
    let x = 0, y = 0;
    if (this.isHeld('left')) x -= 1; if (this.isHeld('right')) x += 1;
    if (this.isHeld('up')) y -= 1; if (this.isHeld('down')) y += 1;
    x += this.stickX; y += this.stickY;
    const gp = this.pollGamepad();
    if (gp) { x += gp.lx; y += gp.ly; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    out.x = x; out.y = y; return out;
  }
  pollGamepad(): { lx: number; ly: number; dash: boolean; special: boolean } | null {
    if (this.gamepadIndex === null || typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const gp = navigator.getGamepads()[this.gamepadIndex]; if (!gp) return null;
    const dz = (v: number): number => Math.abs(v) < this.gamepadDeadzone ? 0 : v;
    const lx = dz(gp.axes[0] ?? 0), ly = dz(gp.axes[1] ?? 0);
    const dash = (gp.buttons[0]?.pressed ?? false) || (gp.buttons[5]?.pressed ?? false);
    const special = gp.buttons[2]?.pressed ?? false;
    if (dash) this.pressAction('dash'); if (special) this.pressAction('special');
    if (gp.buttons[9]?.pressed) this.pressAction('pause');
    return { lx, ly, dash, special };
  }
  /** Call once per frame after systems read input. */
  endFrame(dt: number): void { this.time += dt; this.pressedEdge.clear(); this.buffer = this.buffer.filter((b) => this.time - b.time <= this.bufferWindow); }
}
