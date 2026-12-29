import type { Rarity } from "@/data/characters";

/**
 * Procedural Web Audio API sound engine for BLUE LOCK // EGO ARENA.
 * Opt-in only (OFF by default) with stadium hum, ego pulse, referee whistle,
 * kinetic Ult slashes, goal roars, defensive blocks, and Blue Lock Man gacha SFX.
 */
class ArenaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crowdNoise: AudioBufferSourceNode | null = null;
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public toggle(): boolean {
    if (this.enabled) {
      this.disable();
    } else {
      this.enable();
    }
    return this.enabled;
  }

  private initGraph(): void {
    if (this.ctx || typeof window === "undefined") return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);

    // Subtle night-stadium crowd hum
    const loopLen = Math.floor(this.ctx.sampleRate * 4);
    const buf = this.ctx.createBuffer(1, loopLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < loopLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = lastOut * 2.2;
    }

    this.crowdNoise = this.ctx.createBufferSource();
    this.crowdNoise.buffer = buf;
    this.crowdNoise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(210, this.ctx.currentTime);
    filter.Q.setValueAtTime(0.9, this.ctx.currentTime);

    const crowdGain = this.ctx.createGain();
    crowdGain.gain.setValueAtTime(0.14, this.ctx.currentTime);

    this.crowdNoise.connect(filter);
    filter.connect(crowdGain);
    crowdGain.connect(this.masterGain);
    this.crowdNoise.start();
  }

  public enable(): void {
    if (typeof window === "undefined") return;
    this.initGraph();
    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.26, now, 0.15);
    }
    this.enabled = true;
    this.playUltSlash(1.0);
  }

  public disable(): void {
    this.enabled = false;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.1);
    }
  }

  public playKick(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.16);
    gain.gain.setValueAtTime(0.62, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playUltSlash(pitch = 1.0): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(150 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.24);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);

    // Metallic blade burst
    const len = Math.floor(this.ctx.sampleRate * 0.14);
    const nBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = nBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.0);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = nBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2600 * pitch, now);
    bp.Q.setValueAtTime(3.0, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.28, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.masterGain);
    noise.start(now);
  }

  public playGoalRoar(isJackpot = false): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Power chord fanfare
    const freqs = isJackpot ? [261.6, 329.6, 392.0, 523.25, 659.25] : [220, 277.2, 329.6];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isJackpot ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(isJackpot ? 0.16 : 0.14, now + idx * 0.055 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + (isJackpot ? 0.85 : 0.48));
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(isJackpot ? 2400 : 1400, now);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.9);
    });
  }

  public playBlockClang(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [320, 480].forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.45, now + 0.18);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.22);
    });
  }

  public playGachaOutcome(rarity: Rarity): void {
    if (rarity === "SSR") {
      this.playUltSlash(1.4);
      this.playGoalRoar(true);
    } else if (rarity === "SR") {
      this.playGoalRoar(false);
    } else {
      this.playBlockClang();
    }
  }
}

export const arenaAudio = new ArenaAudioEngine();
