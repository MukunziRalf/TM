import { AudioSettings, SoundProfileId } from '../types/typing';

export interface SoundProfileMeta {
  id: SoundProfileId;
  name: string;
  subtitle: string;
  character: string;
}

export const SOUND_PROFILES: SoundProfileMeta[] = [
  {
    id: 'thock',
    name: 'Deep Thock',
    subtitle: 'Lubed linear POM switch with warm polycarbonate bottom-out',
    character: '165Hz low resonance · 38ms decay',
  },
  {
    id: 'cherry-blue',
    name: 'Crisp Clicky',
    subtitle: 'Tactile click-jacket switch with snappy high-frequency actuation',
    character: '2.4kHz transient snap · bright return',
  },
  {
    id: 'typewriter',
    name: 'Vintage Typewriter',
    subtitle: 'Mechanical typebar strike with carriage bell chime on Enter',
    character: 'Steel strike impulse · 1.8kHz bell',
  },
  {
    id: 'cyber-synth',
    name: 'Cyber Synth',
    subtitle: 'Harmonic pentatonic micro-pluck scaled dynamically per keystroke',
    character: 'FM sine-triangle · adaptive pitch',
  },
  {
    id: 'silent',
    name: 'Zero Audio',
    subtitle: 'Silent dampened mode with all acoustic synthesis muted',
    character: '0 dB output',
  },
];

const PENTATONIC_RATIOS = [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 2.5];

class TypingSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.noiseBuffer && this.ctx) {
      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 0.12);
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private pitchMultiplier(semitones: number): number {
    return Math.pow(2, semitones / 12);
  }

  public playKeystroke(
    key: string,
    isCorrect: boolean,
    settings: AudioSettings
  ): void {
    if (settings.profileId === 'silent' || settings.volume <= 0.01) {
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(Math.min(1, Math.max(0, settings.volume)) * 0.45, now);
    masterGain.connect(ctx.destination);

    if (!isCorrect && settings.errorSoundEnabled) {
      this.playErrorTone(ctx, masterGain, now);
      return;
    }

    const isSpaceOrEnter = key === ' ' || key === 'Enter' || key === 'Backspace';
    const pitch = this.pitchMultiplier(settings.pitchOffset);
    const jitter = 0.96 + Math.random() * 0.08;

    switch (settings.profileId) {
      case 'thock':
        this.playThock(ctx, masterGain, now, pitch * jitter, isSpaceOrEnter && settings.stabilizerSoundEnabled);
        break;
      case 'cherry-blue':
        this.playClicky(ctx, masterGain, now, pitch * jitter, isSpaceOrEnter && settings.stabilizerSoundEnabled);
        break;
      case 'typewriter':
        this.playTypewriter(ctx, masterGain, now, pitch * jitter, key === 'Enter' && settings.stabilizerSoundEnabled);
        break;
      case 'cyber-synth':
        this.playCyberSynth(ctx, masterGain, now, key, pitch, isSpaceOrEnter && settings.stabilizerSoundEnabled);
        break;
      default:
        break;
    }
  }

  private playErrorTone(ctx: AudioContext, dest: AudioNode, now: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(155, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.09);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  private playThock(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    pitch: number,
    isHeavy: boolean
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = (isHeavy ? 125 : 175) * pitch;
    osc.frequency.setValueAtTime(baseFreq * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.52, now + 0.045);

    gain.gain.setValueAtTime(isHeavy ? 0.65 : 0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.06);

    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime((isHeavy ? 520 : 880) * pitch, now);
      filter.Q.setValueAtTime(1.4, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.24, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      noise.start(now);
      noise.stop(now + 0.03);
    }
  }

  private playClicky(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    pitch: number,
    isHeavy: boolean
  ): void {
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime((isHeavy ? 1600 : 2500) * pitch, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.45, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      noise.start(now);
      noise.stop(now + 0.022);
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    const snapFreq = (isHeavy ? 1100 : 1950) * pitch;
    osc.frequency.setValueAtTime(snapFreq, now);
    osc.frequency.exponentialRampToValueAtTime(snapFreq * 0.35, now + 0.016);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.022);
  }

  private playTypewriter(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    pitch: number,
    withBell: boolean
  ): void {
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1450 * pitch, now);
      filter.Q.setValueAtTime(2.0, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.55, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      noise.start(now);
      noise.stop(now + 0.038);
    }

    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(240 * pitch, now);
    thud.frequency.exponentialRampToValueAtTime(80, now + 0.035);
    thudGain.gain.setValueAtTime(0.35, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    thud.connect(thudGain);
    thudGain.connect(dest);
    thud.start(now);
    thud.stop(now + 0.045);

    if (withBell) {
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(1880 * pitch, now);
      bellGain.gain.setValueAtTime(0.28, now);
      bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      bell.connect(bellGain);
      bellGain.connect(dest);
      bell.start(now);
      bell.stop(now + 0.36);
    }
  }

  private playCyberSynth(
    ctx: AudioContext,
    dest: AudioNode,
    now: number,
    key: string,
    pitch: number,
    isHeavy: boolean
  ): void {
    const code = key.charCodeAt(0) || 65;
    const ratio = PENTATONIC_RATIOS[code % PENTATONIC_RATIOS.length];
    const base = (isHeavy ? 220 : 330) * ratio * pitch;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.985, now + 0.06);

    const overtone = ctx.createOscillator();
    const overGain = ctx.createGain();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(base * 2, now);
    overGain.gain.setValueAtTime(0.12, now);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    overtone.connect(overGain);
    overGain.connect(dest);
    gain.connect(dest);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.08);
    overtone.stop(now + 0.04);
  }
}

export const soundEngine = new TypingSoundEngine();
