/** Fixed object pool — zero allocation after warmup. Factory creates, reset cleans. */
export class Pool<T> {
  private free: T[] = [];
  private created = 0;
  constructor(private factory: () => T, private reset: (o: T) => void, private maxSize = 4096) {}
  obtain(): T { const o = this.free.pop(); if (o !== undefined) return o; this.created++; return this.factory(); }
  release(o: T): void { if (this.free.length >= this.maxSize) return; this.reset(o); this.free.push(o); }
  get freeCount(): number { return this.free.length; }
  get totalCreated(): number { return this.created; }
  clear(): void { this.free.length = 0; }
}
