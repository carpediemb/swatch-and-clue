// Tactile studio Web Audio SFX synthesizer (zero external audio files)

const MUTE_KEY = 'swatch_clue_muted_v1';

class StudioAudio {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        this.muted = window.localStorage.getItem(MUTE_KEY) === '1';
      }
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(MUTE_KEY, this.muted ? '1' : '0');
      }
    } catch {
      // ignore storage failure
    }
    if (!this.muted) {
      this.playTap();
    }
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType, gainPeak: number, delay = 0): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playTap(): void {
    this.tone(540, 0.055, 'triangle', 0.06);
  }

  playLock(): void {
    this.tone(420, 0.07, 'sine', 0.08, 0);
    this.tone(660, 0.11, 'triangle', 0.09, 0.045);
  }

  playCardFlip(): void {
    this.tone(320, 0.08, 'sine', 0.05, 0);
    this.tone(480, 0.09, 'sine', 0.05, 0.05);
  }

  playRevealFrame(): void {
    this.tone(392, 0.24, 'triangle', 0.08, 0);
    this.tone(493.88, 0.26, 'triangle', 0.08, 0.07);
    this.tone(587.33, 0.34, 'sine', 0.09, 0.14);
  }

  playScorePoints(pts: number): void {
    if (pts <= 0) {
      this.tone(240, 0.14, 'sine', 0.05, 0);
      return;
    }
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const count = Math.min(4, Math.max(1, pts));
    for (let i = 0; i < count; i++) {
      this.tone(notes[i], 0.22, 'triangle', 0.08, i * 0.075);
    }
  }

  playVictory(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((n, idx) => {
      this.tone(n, 0.45, 'triangle', 0.07, idx * 0.08);
    });
  }
}

export const studioAudio = new StudioAudio();
