import { describe, it, expect } from 'vitest';
import { freshSave, migrate, validateSave, checksum, SaveManager } from '../src/save/save.js';
describe('save migrations + corruption', () => {
  it('v1 -> v3 migration chain', () => {
    const v1 = migrate({ version: 1, scores: [100, 250] });
    expect(v1.version).toBe(3); expect(v1.highScores).toHaveLength(2); expect(v1.highScores[1]?.score).toBe(250);
    expect(v1.settings.reducedMotion).toBe(false);
  });
  it('v2 -> v3 adds reducedMotion', () => {
    const v2 = migrate({ version: 2, highScores: [], settings: { master: 0.5, music: 0.5, sfx: 0.5 } });
    expect(v2.settings.reducedMotion).toBe(false); expect(v2.settings.master).toBe(0.5);
  });
  it('checksum mismatch = corruption fallback (null)', () => {
    const s = freshSave(); const bad = { ...s, checksum: 12345 };
    expect(validateSave(bad)).toBeNull();
    expect(validateSave(s)).not.toBeNull();
    expect(validateSave(null)).toBeNull(); expect(validateSave('garbage')).toBeNull();
  });
  it('checksum changes when data changes', () => { const a = freshSave(); const b = { ...a, totalRuns: 5 }; expect(checksum(a)).not.toBe(checksum(b)); });
  it('addHighScore keeps top 10 sorted', () => {
    const mgr = new SaveManager(); let s = freshSave();
    for (let i = 0; i < 12; i++) s = mgr.addHighScore(s, 'YOU', i * 10, 1);
    expect(s.highScores).toHaveLength(10); expect(s.highScores[0]?.score).toBe(110);
  });
  it('export/import round-trips, bad import returns null', () => {
    const mgr = new SaveManager(); const s = freshSave();
    expect(mgr.importFromString(mgr.exportToString(s))).toEqual(s);
    expect(mgr.importFromString('not json')).toBeNull();
  });
});
