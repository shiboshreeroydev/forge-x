/** Manifest generator: scans public/ for assets and writes public/manifest.json with content hashes. */
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = 'public'; const assets: Record<string, { url: string; type: string; hash: string }> = {};
  if (existsSync(dir)) for (const f of readdirSync(dir)) {
    if (f === 'manifest.json') continue;
    const buf = readFileSync(`${dir}/${f}`);
    const type = f.endsWith('.json') ? 'json' : f.endsWith('.png') ? 'image' : 'text';
    assets[f.replace(/\.[^.]+$/, '')] = { url: `/${f}`, type, hash: createHash('sha256').update(buf).digest('hex').slice(0, 12) };
  }
  writeFileSync('public/manifest.json', JSON.stringify({ version: 1, assets }, null, 2));
  console.log(`Wrote public/manifest.json with ${Object.keys(assets).length} assets`);
}
