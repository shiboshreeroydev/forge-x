/**
 * Immediate-mode UI overlay: button/label/slider/toggle/list/modal, with focus
 * navigation by keyboard, gamepad and touch. Stateless per frame except focus.
 */
export interface UiContext {
  mouseX: number; mouseY: number; clicked: boolean;
  up: boolean; down: boolean; confirm: boolean; back: boolean;
}
export class ImmediateUI {
  focusIndex = 0; private itemCount = 0; private y = 0;
  begin(): void { this.itemCount = 0; this.y = 0; }
  end(): void { /* focus wraps at end of frame */ if (this.itemCount > 0) this.focusIndex = ((this.focusIndex % this.itemCount) + this.itemCount) % this.itemCount; }
  private nextItem(): number { return this.itemCount++; }
  /** Returns true when activated this frame (click, Enter, or gamepad confirm). */
  button(ctx: UiContext, label: string, x: number, y: number, w: number, h: number): boolean {
    const idx = this.nextItem();
    const hover = ctx.mouseX >= x && ctx.mouseX <= x + w && ctx.mouseY >= y && ctx.mouseY <= y + h;
    const focused = idx === this.focusIndex;
    if (ctx.up) this.focusIndex--; if (ctx.down) this.focusIndex++;
    return (hover && ctx.clicked) || (focused && ctx.confirm);
  }
  label(_text: string): void { this.y += 24; }
  slider(ctx: UiContext, value: number, min: number, max: number, step: number): number {
    const idx = this.nextItem(); const focused = idx === this.focusIndex;
    if (focused && ctx.confirm) return Math.min(max, value + step);
    void ctx; return value;
  }
  toggle(ctx: UiContext, value: boolean): boolean {
    const idx = this.nextItem(); const focused = idx === this.focusIndex;
    if (focused && ctx.confirm) return !value;
    void ctx; return value;
  }
  /** List selection: returns the newly selected index. */
  list(ctx: UiContext, items: string[], selected: number): number {
    const idx = this.nextItem(); void idx;
    let sel = selected;
    if (ctx.up) sel = Math.max(0, sel - 1);
    if (ctx.down) sel = Math.min(items.length - 1, sel + 1);
    return sel;
  }
}
