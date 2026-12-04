/** Strongly-typed event bus. `on` returns an unsubscribe handle; emitting copies the listener list so unsubscribe-during-emit is safe. */
export type EventMap = Record<string, unknown>;
export class EventBus<Events extends EventMap> {
  private listeners = new Map<keyof Events, Set<(payload: never) => void>>();
  on<K extends keyof Events>(type: K, fn: (payload: Events[K]) => void): () => void {
    let set = this.listeners.get(type);
    if (!set) { set = new Set(); this.listeners.set(type, set); }
    set.add(fn as (p: never) => void);
    return () => { set?.delete(fn as (p: never) => void); };
  }
  once<K extends keyof Events>(type: K, fn: (payload: Events[K]) => void): () => void {
    const off = this.on(type, (p) => { off(); fn(p); }); return off;
  }
  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    const set = this.listeners.get(type); if (!set) return;
    for (const fn of [...set]) (fn as (p: Events[K]) => void)(payload);
  }
  listenerCount<K extends keyof Events>(type: K): number { return this.listeners.get(type)?.size ?? 0; }
  clear(): void { this.listeners.clear(); }
}
