class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;

  public setEnabled(val: boolean) {
    this.enabled = val;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.12,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private filteredClick(filterFreq: number, q: number, duration: number, gainPeak: number, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;

    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  /** Realistic tabletop dice tumble: multi-impact resonant ceramic clacks */
  public playDiceRoll() {
    const offsets = [0, 0.055, 0.115, 0.19, 0.275];
    const pitches = [680, 820, 740, 910, 620];
    offsets.forEach((delay, idx) => {
      const gain = 0.095 - idx * 0.012;
      this.filteredClick(pitches[idx] * 1.8, 3.2, 0.04, gain, delay);
      this.tone(pitches[idx], 0.038, 'triangle', gain * 0.65, delay, pitches[idx] * 0.62);
    });
  }

  /** Crisp ascending magnetic-ceramic tap on every square entered */
  public playStep(stepIndex = 0, totalSteps = 6) {
    const ratio = totalSteps > 1 ? stepIndex / (totalSteps - 1) : 0;
    const baseFreq = 420 + ratio * 190;
    this.tone(baseFreq, 0.075, 'sine', 0.085, 0, baseFreq * 0.86);
    this.tone(baseFreq * 1.5, 0.045, 'triangle', 0.035, 0);
    this.filteredClick(1900, 4.5, 0.025, 0.035, 0);
  }

  /** Warm magnetic lift chime when deploying an orb from yard */
  public playRelease() {
    this.tone(340, 0.1, 'sine', 0.09, 0, 480);
    this.tone(523.25, 0.14, 'triangle', 0.085, 0.065);
    this.tone(659.25, 0.18, 'sine', 0.07, 0.13);
  }

  /** Magnetic snap-lock resonance when 2 friendly orbs stack into a Pair */
  public playPairFormed() {
    this.tone(195, 0.12, 'triangle', 0.11, 0, 145);
    this.tone(392, 0.14, 'sine', 0.095, 0.02);
    this.tone(587.33, 0.2, 'sine', 0.09, 0.07);
    this.filteredClick(1400, 3.0, 0.04, 0.05, 0.01);
  }

  /** Punchy sub-bass impact + crisp shatter when capturing enemy orb(s) */
  public playCapture(isPair: boolean) {
    const weight = isPair ? 1.28 : 1.0;
    this.tone(180, 0.22, 'sawtooth', 0.11 * weight, 0, 62);
    this.tone(120, 0.26, 'triangle', 0.13 * weight, 0.01, 48);
    this.filteredClick(1100, 1.4, 0.12, 0.11 * weight, 0);
    if (isPair) {
      this.tone(310, 0.18, 'square', 0.05, 0.06, 95);
    }
  }

  /** Subtle whoosh when captured enemy orb glides back to its yard */
  public playCaptureReturn() {
    this.tone(420, 0.18, 'sine', 0.06, 0, 190);
  }

  /** Descending penalty alert for three consecutive sixes */
  public playThreeSixesPenalty() {
    this.tone(370, 0.13, 'sawtooth', 0.075, 0, 290);
    this.tone(260, 0.18, 'sawtooth', 0.08, 0.11, 185);
  }

  /** Bright crystalline arpeggio when entering central Home triangle */
  public playHomeFinish() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      this.tone(freq, 0.22, 'triangle', 0.085, i * 0.065);
    });
  }

  /** Full celebratory victory fanfare */
  public playVictory() {
    const melody = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    melody.forEach((freq, idx) => {
      this.tone(freq, 0.34, 'triangle', 0.11, idx * 0.1);
      this.tone(freq * 0.5, 0.32, 'sine', 0.07, idx * 0.1);
    });
  }
}

export const soundEngine = new SoundEngine();
