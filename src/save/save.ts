/**
 * Save system: versioned schema, migration chain, FNV checksum, IndexedDB with
 * localStorage fallback, export/import, corruption fallback to a fresh save.
 */
import { fnv1a } from '../core/prng.js';
export const SAVE_VERSION = 3;
export interface SaveData {
  version: number; checksum: number;
  highScores: { name: string; score: number; wave: number; date: number }[];
  settings: { master: number; music: number; sfx: number; reducedMotion: boolean };
  bindings: Record<string, string[]> | null;
  totalRuns: number;
}
export function freshSave(): SaveData {
  const s: SaveData = { version: SAVE_VERSION, checksum: 0, highScores: [], settings: { master: 0.8, music: 0.5, sfx: 0.8, reducedMotion: false }, bindings: null, totalRuns: 0 };
  s.checksum = checksum(s); return s;
}
export function checksum(s: Omit<SaveData, 'checksum'> & { checksum?: number }): number {
  const body = JSON.stringify({ v: s.version, hs: s.highScores, st: s.settings, b: s.bindings, tr: s.totalRuns });
  let h = 0x811c9dc5;
  for (let i = 0; i < body.length; i++) { h ^= body.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
/** Migration chain: v1 {scores:number[]} -> v2 {highScores} -> v3 {+settings.reducedMotion}. */
export function migrate(raw: Record<string, unknown>): SaveData {
  let v = (raw.version as number) ?? 1;
  let data: Record<string, unknown> = { ...raw };
  if (v === 1) {
    const scores = (data.scores as number[]) ?? [];
    data = { ...data, highScores: scores.map((score) => ({ name: 'YOU', score, wave: 1, date: 0 })), version: 2 };
    v = 2;
  }
  if (v === 2) {
    const st = (data.settings as Record<string, unknown>) ?? {};
    data = { ...data, settings: { master: 0.8, music: 0.5, sfx: 0.8, reducedMotion: false, ...st }, version: 3 };
    v = 3;
  }
  const s = { ...freshSave(), ...data, version: SAVE_VERSION } as unknown as SaveData;
  s.checksum = checksum(s); return s;
}
export function validateSave(raw: unknown): SaveData | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.version !== 'number') return null;
  if (rec.version < SAVE_VERSION) return migrate(rec);
  if (typeof rec.checksum !== 'number' || rec.checksum !== checksum(rec as unknown as SaveData)) return null;
  return rec as unknown as SaveData;
}
const DB_NAME = 'forge-x'; const STORE = 'saves'; const LS_KEY = 'forge-x.save.v3';
export class SaveManager {
  private idbAvailable(): boolean { try { return typeof indexedDB !== 'undefined'; } catch { return false; } }
  async save(data: SaveData): Promise<void> {
    const s = { ...data, version: SAVE_VERSION }; s.checksum = checksum(s);
    if (this.idbAvailable()) {
      try {
        const db = await this.openDb();
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE, 'readwrite'); const req = tx.objectStore(STORE).put(s, 'main');
          req.onsuccess = () => resolve(); req.onerror = () => reject(req.error); tx.oncomplete = () => db.close();
        });
        return;
      } catch { /* fall through to localStorage */ }
    }
    try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch { /* storage full/unavailable */ }
  }
  async load(): Promise<SaveData> {
    let raw: unknown = null;
    if (this.idbAvailable()) {
      try {
        const db = await this.openDb();
        raw = await new Promise<unknown>((resolve, reject) => {
          const req = db.transaction(STORE, 'readonly').objectStore(STORE).get('main');
          req.onsuccess = () => resolve(req.result ?? null); req.onerror = () => reject(req.error); db.onclose = () => undefined;
        });
        db.close();
      } catch { raw = null; }
    }
    if (raw === null) { try { const ls = localStorage.getItem(LS_KEY); raw = ls ? JSON.parse(ls) as unknown : null; } catch { raw = null; } }
    const valid = validateSave(raw);
    if (!valid) { const fresh = freshSave(); await this.save(fresh); return fresh; }
    return valid;
  }
  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
    });
  }
  exportToString(data: SaveData): string { return JSON.stringify(data); }
  importFromString(text: string): SaveData | null { try { return validateSave(JSON.parse(text) as unknown); } catch { return null; } }
  addHighScore(data: SaveData, name: string, score: number, wave: number): SaveData {
    const hs = [...data.highScores, { name, score, wave, date: Date.now() }].sort((a, b) => b.score - a.score).slice(0, 10);
    const next = { ...data, highScores: hs, totalRuns: data.totalRuns + 1 }; next.checksum = checksum(next); return next;
  }
}
export { fnv1a };
