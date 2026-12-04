/**
 * WebAudio manager: unlock on first gesture, master/music/sfx buses,
 * audio sprites (named synth patches), spatial pan, ducking, looping synth music.
 * All SFX are synthesized — no external audio files are required.
 */
export interface SfxDef { freq: number; freqEnd?: number; dur: number; type: OscillatorType; vol: number; }
export const SFX: Record<string, SfxDef> = {
  shoot: { freq: 880, freqEnd: 220, dur: 0.09, type: 'square', vol: 0.25 },
  hit: { freq: 200, freqEnd: 60, dur: 0.12, type: 'sawtooth', vol: 0.35 },
  explosion: { freq: 120, freqEnd: 30, dur: 0.4, type: 'sawtooth', vol: 0.5 },
  pickup: { freq: 660, freqEnd: 1320, dur: 0.15, type: 'sine', vol: 0.3 },
  dash: { freq: 300, freqEnd: 900, dur: 0.12, type: 'triangle', vol: 0.3 },
  wave: { freq: 440, freqEnd: 880, dur: 0.3, type: 'triangle', vol: 0.3 },
  upgrade: { freq: 523, freqEnd: 1046, dur: 0.25, type: 'sine', vol: 0.35 },
  gameover: { freq: 400, freqEnd: 80, dur: 0.8, type: 'sawtooth', vol: 0.4 },
};
export class AudioManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null; private musicBus: GainNode | null = null; private sfxBus: GainNode | null = null;
  masterVolume = 0.8; musicVolume = 0.5; sfxVolume = 0.8;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0; private musicOn = false;
  unlocked = false;
  /** Must be called from a user gesture at least once. */
  unlock(): void {
    if (this.unlocked) return;
    try {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = this.masterVolume; this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = this.musicVolume; this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = this.sfxVolume; this.sfxBus.connect(this.master);
      void this.ctx.resume(); this.unlocked = true;
    } catch { this.unlocked = false; }
  }
  setVolumes(master: number, music: number, sfx: number): void {
    this.masterVolume = master; this.musicVolume = music; this.sfxVolume = sfx;
    if (this.master) this.master.gain.value = master;
    if (this.musicBus) this.musicBus.gain.value = music;
    if (this.sfxBus) this.sfxBus.gain.value = sfx;
  }
  play(name: keyof typeof SFX, pan = 0): void {
    if (!this.ctx || !this.sfxBus || !this.unlocked) return;
    const def = SFX[name]; if (!def) return; const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(); osc.type = def.type; osc.frequency.setValueAtTime(def.freq, t);
    if (def.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, def.freqEnd), t + def.dur);
    const g = this.ctx.createGain(); g.gain.setValueAtTime(def.vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + def.dur);
    const panner = this.ctx.createStereoPanner(); panner.pan.value = Math.max(-1, Math.min(1, pan));
    osc.connect(g); g.connect(panner); panner.connect(this.sfxBus); osc.start(t); osc.stop(t + def.dur + 0.02);
  }
  /** Duck music briefly (e.g. on explosion). */
  duck(amount = 0.4, ms = 300): void {
    if (!this.ctx || !this.musicBus) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(t); this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, t);
    this.musicBus.gain.linearRampToValueAtTime(this.musicVolume * amount, t + 0.05);
    this.musicBus.gain.linearRampToValueAtTime(this.musicVolume, t + ms / 1000);
  }
  /** Simple looping synth track: minor-key bass + arpeggio, scheduled every 200 ms. */
  startMusic(): void {
    if (!this.ctx || this.musicOn) return; this.musicOn = true; this.musicStep = 0;
    const scale = [0, 3, 5, 7, 10, 12, 15];
    this.musicTimer = setInterval(() => {
      if (!this.ctx || !this.musicBus) return;
      const step = this.musicStep++;
      const root = 55; const note = scale[step % scale.length] as number;
      const freq = root * Math.pow(2, note / 12) * (step % 16 === 0 ? 1 : 2);
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator(); osc.type = step % 4 === 0 ? 'triangle' : 'sine'; osc.frequency.value = freq;
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g); g.connect(this.musicBus); osc.start(t); osc.stop(t + 0.2);
    }, 200);
  }
  stopMusic(): void { if (this.musicTimer) clearInterval(this.musicTimer); this.musicTimer = null; this.musicOn = false; }
  dispose(): void { this.stopMusic(); void this.ctx?.close(); this.ctx = null; this.unlocked = false; }
}
