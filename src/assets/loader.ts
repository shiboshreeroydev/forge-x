/** Asset loader: JSON manifest, parallel fetch with progress events, retry with backoff, hash cache. */
export interface ManifestEntry { url: string; type: 'image' | 'json' | 'text'; hash?: string; }
export interface Manifest { version: number; assets: Record<string, ManifestEntry>; }
export interface LoadProgress { loaded: number; total: number; name: string; }
export class AssetLoader {
  private cache = new Map<string, unknown>();
  private inFlight = new Map<string, Promise<unknown>>();
  maxRetries = 3; baseDelayMs = 100;
  async loadManifest(url: string): Promise<Manifest> {
    const res = await this.fetchWithRetry(url); return (await res.json()) as Manifest;
  }
  async loadAll(manifest: Manifest, onProgress?: (p: LoadProgress) => void): Promise<Map<string, unknown>> {
    const entries = Object.entries(manifest.assets);
    let loaded = 0;
    const jobs = entries.map(async ([name, entry]) => {
      const v = await this.loadOne(name, entry);
      loaded++; onProgress?.({ loaded, total: entries.length, name });
      return [name, v] as const;
    });
    const results = await Promise.all(jobs);
    return new Map(results);
  }
  async loadOne(name: string, entry: ManifestEntry): Promise<unknown> {
    const key = entry.hash ? `${name}:${entry.hash}` : name;
    const cached = this.cache.get(key); if (cached !== undefined) return cached;
    const existing = this.inFlight.get(key); if (existing) return existing;
    const job = (async (): Promise<unknown> => {
      const res = await this.fetchWithRetry(entry.url);
      let value: unknown;
      if (entry.type === 'json') value = await res.json();
      else if (entry.type === 'image') { const blob = await res.blob(); value = await createImageBitmap(blob); }
      else value = await res.text();
      this.cache.set(key, value); return value;
    })();
    this.inFlight.set(key, job);
    try { return await job; } finally { this.inFlight.delete(key); }
  }
  async fetchWithRetry(url: string, attempt = 0): Promise<Response> {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      return res;
    } catch (err) {
      if (attempt >= this.maxRetries) throw err;
      await new Promise((r) => setTimeout(r, this.baseDelayMs * Math.pow(2, attempt)));
      return this.fetchWithRetry(url, attempt + 1);
    }
  }
  get cacheSize(): number { return this.cache.size; }
  clear(): void { this.cache.clear(); }
}
