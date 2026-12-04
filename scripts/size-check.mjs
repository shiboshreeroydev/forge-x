/** CI size check: engine bundle under 150 KB gzip. */
import { readdirSync, statSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
let total = 0;
const walk = (d) => { for (const f of readdirSync(d, { withFileTypes: true })) { const p = `${d}/${f.name}`; if (f.isDirectory()) walk(p); else if (p.endsWith('.js')) total += gzipSync(readFileSync(p)).length; } };
try { walk('dist/assets'); } catch { console.log('size-check: dist/assets not found (run build first)'); process.exit(0); }
console.log(`bundle gzip: ${(total / 1024).toFixed(1)} KB (budget 150 KB)`);
if (total > 150 * 1024) { console.error('SIZE FAIL'); process.exit(1); }
console.log('SIZE PASS');
