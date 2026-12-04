/**
 * Soak test: runs the Ember sim + physics for the equivalent of 10 minutes of
 * simulated play (36,000 ticks) and asserts heap growth under 5%.
 * Run with --quick for a 30-second equivalent in CI.
 */
import { EmberSim } from '../src/game/ember.js';
const quick = process.argv.includes('--quick');
const ticks = quick ? 1800 : 36000;
const sim = new EmberSim(99); sim.startWave(1);
if (global.gc) global.gc();
const before = process.memoryUsage().heapUsed;
for (let i = 0; i < ticks; i++) {
  sim.step(1 / 60, { mx: Math.sin(i / 30), my: Math.cos(i / 40), dash: i % 120 === 0, special: false });
  if (sim.gameOver) { const s2 = new EmberSim(99 + i); s2.startWave(1); Object.assign(sim, s2); }
  else if (sim.betweenWaves && sim.wave < 6) sim.startWave(sim.wave + 1);
}
if (global.gc) global.gc();
const after = process.memoryUsage().heapUsed;
const growth = ((after - before) / before) * 100;
console.log(`soak ${ticks} ticks: heap ${(before / 1048576).toFixed(1)}MB -> ${(after / 1048576).toFixed(1)}MB (${growth.toFixed(2)}%), score ${sim.score}, wave ${sim.wave}`);
if (growth > 5) { console.error('SOAK FAIL: heap growth over 5%'); process.exit(1); }
console.log('SOAK PASS');
