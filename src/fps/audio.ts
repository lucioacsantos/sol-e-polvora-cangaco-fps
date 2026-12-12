/**
 * Procedural Web Audio API sound designer for Cangaço FPS
 * Generates historical rifle/revolver cracks, canyon reverb echoes, reloads, and melee swishes.
 */
class SertaoAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  public playGunshot(weaponId: string, distance = 0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const atten = Math.max(0.08, 1 / (1 + distance * 0.055));

    if (weaponId === 'peixeira') {
      // Blade whoosh
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.14);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.25 * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.18);
      return;
    }

    const isMauser = weaponId === 'mauser7mm';
    const isRevolver = weaponId === 'revolver38';

    // 1. Crack noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isMauser ? 2400 : isRevolver ? 3200 : 2800, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + (isMauser ? 0.32 : 0.22));

    const gain = ctx.createGain();
    const peak = (isMauser ? 0.65 : isRevolver ? 0.42 : 0.52) * atten;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isMauser ? 0.36 : 0.24));

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.4);

    // 2. Low punch body
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isMauser ? 145 : isRevolver ? 210 : 170, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(peak * 0.8, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);

    // 3. Subtle Sertão gully / plaza echo tail
    if (distance < 35) {
      const echo = ctx.createBufferSource();
      echo.buffer = this.noiseBuffer;
      const echoFilter = ctx.createBiquadFilter();
      echoFilter.type = 'bandpass';
      echoFilter.frequency.value = 620;
      const echoGain = ctx.createGain();
      echoGain.gain.setValueAtTime(0.001, now + 0.12);
      echoGain.gain.linearRampToValueAtTime(peak * 0.22, now + 0.16);
      echoGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      echo.connect(echoFilter).connect(echoGain).connect(ctx.destination);
      echo.start(now + 0.12);
      echo.stop(now + 0.55);
    }
  }

  public playReloadClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.045);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playHitConfirm(headshot = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(headshot ? 1150 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 1550 : 320, now + 0.08);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playPlayerHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playOrderSignal(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.linearRampToValueAtTime(980, now + 0.09);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }
}

export const sertaoAudio = new SertaoAudioEngine();
