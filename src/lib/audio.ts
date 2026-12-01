"use client";

class TempleAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private unlocked = false;
  private muted = true;
  private droneStarted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    if (!this.droneStarted && !this.muted) {
      this.startAmbience();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (!muted && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, now, 0.15);
    if (!muted && !this.droneStarted) {
      this.startAmbience();
    }
  }

  public toggleMute(): boolean {
    this.unlock();
    this.setMuted(!this.muted);
    return this.muted;
  }

  private startAmbience(): void {
    if (this.droneStarted || !this.ctx || !this.masterGain) return;
    this.droneStarted = true;
    const ctx = this.ctx;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.055;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    this.droneGain.connect(filter);
    filter.connect(this.masterGain);

    // Subtle Sa-Pa-Sa tanpura-inspired temple drone (D3, A3, D4)
    const freqs = [146.83, 220.0, 293.66];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? "triangle" : "sine";
      osc.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.5 : 0.25;
      osc.connect(g);
      g.connect(this.droneGain!);
      osc.start();
    });
  }

  public playBellChime(baseFreq = 587.33): void {
    if (this.muted || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const partials = [1, 2.0, 2.98, 4.12];
    const gains = [0.22, 0.11, 0.06, 0.03];

    partials.forEach((ratio, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq * ratio, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gains[i], now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (2.4 - i * 0.4));

      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 2.5);
    });
  }

  public playLampSpark(pitchIndex = 0): void {
    if (this.muted || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
    const freq = notes[pitchIndex % notes.length];
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.02, now + 0.35);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.85);
  }

  public playSoftTap(freq = 392): void {
    if (this.muted || !this.unlocked) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playSealEffect(): void {
    if (this.muted || !this.unlocked) return;
    this.playBellChime(440);
    setTimeout(() => this.playBellChime(659.25), 140);
  }
}

export const templeAudio = new TempleAudioEngine();
