import { GameSettings } from './types';

/**
 * Original procedural Web Audio API sound & dark-fantasy ambient music engine.
 * Requires no external audio assets and respects user volume/mute settings.
 */
class AudioManager {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicStarted = false;
  private droneOscs: OscillatorNode[] = [];
  private settings: Pick<GameSettings, 'musicVolume' | 'sfxVolume' | 'muted'> = {
    musicVolume: 0.45,
    sfxVolume: 0.72,
    muted: false,
  };
  private arpeggioTimer: number | null = null;
  private arpStep = 0;

  applySettings(settings: Pick<GameSettings, 'musicVolume' | 'sfxVolume' | 'muted'>): void {
    this.settings = { ...settings };
    this.updateGains();
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);
        this.updateGains();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private updateGains(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const mVol = this.settings.muted ? 0 : this.settings.musicVolume * 0.22;
    const sVol = this.settings.muted ? 0 : this.settings.sfxVolume * 0.38;
    this.musicGain.gain.setTargetAtTime(mVol, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(sVol, now, 0.03);
  }

  unlockAndStartMusic(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain || this.musicStarted) return;
    this.musicStarted = true;

    // Deep dark-fantasy Cathedral drone (D minor fifths: D2 + A2 + soft lowpass filter)
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.Q.value = 1.4;
    filter.connect(this.musicGain);

    const freqs = [73.42, 110.0, 146.83];
    for (let i = 0; i < freqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = freqs[i];
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.22 : i === 1 ? 0.14 : 0.07;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      this.droneOscs.push(osc);
    }

    // Subtle slow haunted bell motif in D minor
    const notes = [293.66, 349.23, 329.63, 220.0, 261.63, 293.66, 233.08, 220.0];
    this.arpeggioTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.settings.muted || this.settings.musicVolume <= 0.02) return;
      const now = this.ctx.currentTime;
      const freq = notes[this.arpStep % notes.length];
      this.arpStep++;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 2.3);
    }, 2400);
  }

  stopAll(): void {
    if (this.arpeggioTimer !== null) {
      window.clearInterval(this.arpeggioTimer);
      this.arpeggioTimer = null;
    }
    for (const osc of this.droneOscs) {
      try {
        osc.stop();
      } catch {
        // Ignore already stopped oscillators
      }
    }
    this.droneOscs = [];
    this.musicStarted = false;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playNoiseBurst(duration: number, cutoff: number, volume: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.value = volume;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    source.start();
  }

  playSlash(crit = false): void {
    this.playNoiseBurst(0.1, crit ? 1400 : 950, crit ? 0.52 : 0.35);
    this.playTone(crit ? 420 : 280, crit ? 130 : 95, 0.12, 'sawtooth', crit ? 0.25 : 0.16);
  }

  playHit(crit = false): void {
    this.playTone(crit ? 260 : 185, 62, 0.1, 'triangle', crit ? 0.48 : 0.32);
    if (crit) {
      this.playTone(620, 880, 0.08, 'sine', 0.2, 0.015);
    }
  }

  playPlayerHurt(): void {
    this.playNoiseBurst(0.14, 340, 0.5);
    this.playTone(150, 52, 0.18, 'sawtooth', 0.34);
  }

  playEnemyDeath(isElite = false): void {
    this.playNoiseBurst(isElite ? 0.28 : 0.14, isElite ? 600 : 480, isElite ? 0.45 : 0.28);
    this.playTone(isElite ? 240 : 180, 48, isElite ? 0.34 : 0.18, 'sawtooth', isElite ? 0.3 : 0.18);
    if (isElite) {
      this.playTone(440, 660, 0.28, 'triangle', 0.22, 0.08);
    }
  }

  playDodge(): void {
    this.playNoiseBurst(0.14, 1500, 0.28);
    this.playTone(320, 140, 0.13, 'sine', 0.18);
  }

  playAbility(): void {
    this.playNoiseBurst(0.28, 700, 0.48);
    this.playTone(220, 580, 0.18, 'triangle', 0.28);
    this.playTone(146, 55, 0.42, 'sawtooth', 0.26, 0.05);
  }

  playXp(): void {
    this.playTone(540 + Math.random() * 140, 760, 0.075, 'sine', 0.12);
  }

  playCoin(): void {
    this.playTone(880, 1180, 0.09, 'triangle', 0.16);
    this.playTone(1320, 1560, 0.12, 'sine', 0.12, 0.045);
  }

  playLevelUp(): void {
    this.playTone(293.66, 293.66, 0.14, 'triangle', 0.22, 0);
    this.playTone(369.99, 369.99, 0.14, 'triangle', 0.22, 0.08);
    this.playTone(440, 440, 0.18, 'triangle', 0.24, 0.16);
    this.playTone(587.33, 587.33, 0.34, 'sine', 0.28, 0.24);
  }

  playRelic(): void {
    this.playTone(220, 330, 0.24, 'triangle', 0.26, 0);
    this.playTone(329.63, 493.88, 0.3, 'sine', 0.24, 0.12);
    this.playTone(440, 659.25, 0.42, 'sine', 0.25, 0.24);
  }

  playAchievement(): void {
    this.playTone(523.25, 523.25, 0.12, 'triangle', 0.2, 0);
    this.playTone(659.25, 659.25, 0.14, 'triangle', 0.22, 0.09);
    this.playTone(783.99, 1046.5, 0.35, 'sine', 0.25, 0.18);
  }

  playBossVictory(): void {
    const chord = [293.66, 369.99, 440, 587.33, 739.99];
    chord.forEach((f, idx) => {
      this.playTone(f, f * 1.01, 0.85, idx % 2 === 0 ? 'triangle' : 'sine', 0.22, idx * 0.09);
    });
  }

  playBossTelegraph(): void {
    this.playTone(130, 210, 0.24, 'sawtooth', 0.16);
  }

  playPortal(): void {
    this.playTone(240, 520, 0.28, 'sine', 0.2);
  }

  playUiClick(): void {
    this.playTone(480, 390, 0.055, 'triangle', 0.12);
  }
}

export const audio = new AudioManager();
