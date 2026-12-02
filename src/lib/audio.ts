"use client";

const WEDDING_SONG_URL = encodeURI("/01 - Kalyanam Vybhogam - SenSongsMp3.Co.mp3");

class TempleAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmAudio: HTMLAudioElement | null = null;
  private unlocked = false;
  private muted = true;

  public isMuted(): boolean {
    return this.muted;
  }

  public isUnlocked(): boolean {
    return this.unlocked;
  }

  private ensureBgm(): HTMLAudioElement | null {
    if (typeof window === "undefined") return null;
    if (!this.bgmAudio) {
      const audio = new Audio(WEDDING_SONG_URL);
      audio.loop = true;
      audio.preload = "none";
      audio.volume = 0.55;
      audio.muted = this.muted;
      this.bgmAudio = audio;
    }
    return this.bgmAudio;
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
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    if (!this.muted) {
      this.playMusic();
    }
  }

  private playMusic(): void {
    const audio = this.ensureBgm();
    if (!audio) return;
    audio.muted = false;
    audio.volume = 0.55;
    if (audio.paused) {
      audio.play().catch(() => {});
    }
  }

  private pauseMusic(): void {
    if (!this.bgmAudio) return;
    this.bgmAudio.muted = true;
    if (!this.bgmAudio.paused) {
      this.bgmAudio.pause();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.pauseMusic();
    } else {
      this.playMusic();
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (!muted && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, now, 0.15);
  }

  public toggleMute(): boolean {
    this.unlock();
    this.setMuted(!this.muted);
    return this.muted;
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
