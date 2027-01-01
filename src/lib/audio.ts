import type { Rarity } from "@/data/characters";
import { withBasePath } from "@/lib/assetPath";

type SampleKey =
  | "kickPower"
  | "kickVolley"
  | "kickPass"
  | "ballBounce"
  | "goalRoar"
  | "superGoalCheer"
  | "stadiumAmbience"
  | "whistleShort"
  | "whistleLong";

const SAMPLE_URLS: Record<SampleKey, string> = {
  kickPower: withBasePath("/audio/kick-power.mp3"),
  kickVolley: withBasePath("/audio/kick-volley.mp3"),
  kickPass: withBasePath("/audio/kick-pass.mp3"),
  ballBounce: withBasePath("/audio/ball-bounce.mp3"),
  goalRoar: withBasePath("/audio/goal-roar.mp3"),
  superGoalCheer: withBasePath("/audio/super-goal-cheer.mp3"),
  stadiumAmbience: withBasePath("/audio/stadium-ambience.mp3"),
  whistleShort: withBasePath("/audio/whistle-short.mp3"),
  whistleLong: withBasePath("/audio/whistle-long.mp3"),
};

interface DecodedSample {
  buffer: AudioBuffer;
  /** Trimmed start offset in seconds so shots fire with zero leading silence */
  trimStart: number;
}

export type KickIntensity = "normal" | "power" | "ult";

/**
 * Real-sample Football Audio Engine for BLUE LOCK // EGO ARENA.
 * - Preloads authentic recorded football .mp3 audio into decoded Web Audio AudioBuffers
 *   (leather ball power shots, volleys, passes, bounces/glove saves, stadium goal roars,
 *   stadium ambience, and real referee whistles).
 * - Automatically detects & trims leading silence so every kick fires instantaneously.
 * - Falls back cleanly to acoustic Web Audio synthesis if a sample is still loading.
 */
class ArenaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private synthCrowdGain: GainNode | null = null;
  private realAmbienceSource: AudioBufferSourceNode | null = null;
  private realAmbienceGain: GainNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;

  private samples = new Map<SampleKey, DecodedSample>();
  private rawBuffers = new Map<SampleKey, ArrayBuffer>();
  private prefetchStarted = false;
  private loadingStarted = false;
  private kickToggle = false;

  constructor() {
    if (typeof window !== "undefined") {
      this.prefetchRawBuffers();
    }
  }

  /** Prefetches raw .mp3 bytes on load (no user gesture needed) so the very first shot is instant real audio. */
  private prefetchRawBuffers(): void {
    if (this.prefetchStarted || typeof window === "undefined") return;
    this.prefetchStarted = true;
    (Object.keys(SAMPLE_URLS) as SampleKey[]).forEach((key) => {
      void fetch(SAMPLE_URLS[key])
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((arr) => {
          if (!arr) return;
          this.rawBuffers.set(key, arr);
          if (this.ctx && !this.samples.has(key)) {
            this.decodeKey(key, arr);
          }
        })
        .catch(() => {});
    });
  }

  private decodeKey(key: SampleKey, arr: ArrayBuffer): void {
    if (!this.ctx || this.samples.has(key)) return;
    const ctx = this.ctx;
    // Slice a copy so decodeAudioData detaching the buffer never invalidates cache
    void ctx
      .decodeAudioData(arr.slice(0))
      .then((decoded) => {
        const trimStart =
          key === "stadiumAmbience" ? 0.2 : this.detectTrimStart(decoded);
        this.samples.set(key, { buffer: decoded, trimStart });
        if (key === "stadiumAmbience") {
          this.startRealStadiumAmbience(decoded);
        }
      })
      .catch(() => {});
  }

  private enabled = false;
  private userMuted = false;
  private visibilityBound = false;
  private listeners = new Set<(enabled: boolean) => void>();

  public subscribe(listener: (enabled: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn(this.enabled));
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isUserMuted(): boolean {
    return this.userMuted;
  }

  public toggle(): boolean {
    if (this.enabled) {
      this.userMuted = true;
      this.disable();
    } else {
      this.userMuted = false;
      this.enable();
    }
    return this.enabled;
  }

  /**
   * Unlocks Web Audio automatically on a game gesture (like clicking KICK OFF or STRIKE BALL)
   * unless the player explicitly muted SFX. Returns true if audio is active.
   */
  public ensureUnlocked(): boolean {
    if (typeof window === "undefined" || this.userMuted) return this.enabled;
    this.initGraph();
    if (this.ctx && this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.55, now, 0.06);
    }
    this.enabled = true;
    this.notify();
    return true;
  }

  private bindVisibility(): void {
    if (this.visibilityBound || typeof document === "undefined") return;
    this.visibilityBound = true;
    const resumeOnGesture = () => {
      if (this.enabled && this.ctx?.state === "suspended") {
        void this.ctx.resume();
      }
    };
    document.addEventListener("pointerdown", resumeOnGesture, true);
    document.addEventListener("touchend", resumeOnGesture, true);
    document.addEventListener("keydown", resumeOnGesture, true);
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) {
        if (this.ctx.state === "running") {
          void this.ctx.suspend();
        }
      } else if (this.enabled && this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
    });
  }

  private detectTrimStart(buffer: AudioBuffer, threshold = 0.015): number {
    const ch = buffer.getChannelData(0);
    const len = ch.length;
    for (let i = 0; i < len; i++) {
      if (Math.abs(ch[i]) >= threshold) {
        const preRollSamples = Math.floor(buffer.sampleRate * 0.004);
        return Math.max(0, (i - preRollSamples) / buffer.sampleRate);
      }
    }
    return 0;
  }

  private preloadAllSamples(): void {
    if (this.loadingStarted || !this.ctx || typeof window === "undefined") return;
    this.loadingStarted = true;
    this.prefetchRawBuffers();
    this.rawBuffers.forEach((arr, key) => {
      this.decodeKey(key, arr);
    });
  }

  private startRealStadiumAmbience(buffer: AudioBuffer): void {
    if (!this.ctx || !this.masterGain || this.realAmbienceSource) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1650, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 1.2);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);

    this.realAmbienceSource = src;
    this.realAmbienceGain = gain;

    // Fade out synthetic brown-noise hum once real stadium ambience is running
    if (this.synthCrowdGain) {
      this.synthCrowdGain.gain.cancelScheduledValues(now);
      this.synthCrowdGain.gain.setTargetAtTime(0.0001, now, 0.4);
    }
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

    // Pre-bake white noise buffer for nylon net swish & turf scuff accents
    const whiteLen = Math.floor(this.ctx.sampleRate * 1.2);
    const wBuf = this.ctx.createBuffer(1, whiteLen, this.ctx.sampleRate);
    const wData = wBuf.getChannelData(0);
    for (let i = 0; i < whiteLen; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = wBuf;

    // Temporary subtle stadium crowd bed until real stadium-ambience.mp3 decodes
    const loopLen = Math.floor(this.ctx.sampleRate * 4);
    const buf = this.ctx.createBuffer(1, loopLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < loopLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = lastOut * 2.0;
    }

    const synthCrowd = this.ctx.createBufferSource();
    synthCrowd.buffer = buf;
    synthCrowd.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(220, this.ctx.currentTime);
    filter.Q.setValueAtTime(0.9, this.ctx.currentTime);

    this.synthCrowdGain = this.ctx.createGain();
    this.synthCrowdGain.gain.setValueAtTime(0.08, this.ctx.currentTime);

    synthCrowd.connect(filter);
    filter.connect(this.synthCrowdGain);
    this.synthCrowdGain.connect(this.masterGain);
    synthCrowd.start();

    this.bindVisibility();
    this.preloadAllSamples();
  }

  /** Helper to play a decoded real audio sample with optional rate, EQ, offset, and fade-out. */
  private playSample(
    key: SampleKey,
    opts?: {
      gain?: number;
      rate?: number;
      delay?: number;
      maxDuration?: number;
      fadeOut?: number;
      lowpassHz?: number;
      bassBoostDb?: number;
    }
  ): boolean {
    if (!this.ctx || !this.masterGain) return false;
    const entry = this.samples.get(key);
    if (!entry) return false;

    const ctx = this.ctx;
    const startAt = ctx.currentTime + (opts?.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = entry.buffer;
    src.playbackRate.setValueAtTime(opts?.rate ?? 1.0, startAt);

    let tail: AudioNode = src;
    const extraNodes: AudioNode[] = [];

    if (opts?.bassBoostDb) {
      const shelf = ctx.createBiquadFilter();
      shelf.type = "lowshelf";
      shelf.frequency.setValueAtTime(110, startAt);
      shelf.gain.setValueAtTime(opts.bassBoostDb, startAt);
      tail.connect(shelf);
      tail = shelf;
      extraNodes.push(shelf);
    }

    if (opts?.lowpassHz) {
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(opts.lowpassHz, startAt);
      tail.connect(lp);
      tail = lp;
      extraNodes.push(lp);
    }

    const gainNode = ctx.createGain();
    const targetGain = opts?.gain ?? 0.9;
    gainNode.gain.setValueAtTime(targetGain, startAt);

    const availableDur =
      (entry.buffer.duration - entry.trimStart) / (opts?.rate ?? 1.0);
    const playDur = opts?.maxDuration
      ? Math.min(opts.maxDuration, availableDur)
      : availableDur;

    if (opts?.fadeOut && playDur > opts.fadeOut) {
      const fadeStart = startAt + playDur - opts.fadeOut;
      gainNode.gain.setValueAtTime(targetGain, fadeStart);
      gainNode.gain.exponentialRampToValueAtTime(0.0008, startAt + playDur);
    }

    tail.connect(gainNode);
    gainNode.connect(this.masterGain);

    src.onended = () => {
      src.disconnect();
      extraNodes.forEach((n) => n.disconnect());
      gainNode.disconnect();
    };

    if (opts?.maxDuration) {
      src.start(startAt, entry.trimStart, playDur * (opts?.rate ?? 1.0));
    } else {
      src.start(startAt, entry.trimStart);
    }
    return true;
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
      this.masterGain.gain.setTargetAtTime(0.55, now, 0.12);
    }
    this.enabled = true;
    this.notify();
    this.playKick("normal");
  }

  public disable(): void {
    this.enabled = false;
    this.notify();
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.1);
    }
  }

  /**
   * Real recorded leather football kick / shooting audio!
   * - "normal": crisp quick ball kick (UI taps / light strikes)
   * - "power":  heavy outdoor leather football shot (standard match shots)
   * - "ult":    layered dual-strike cannon shot (Ult shots, Super Goals, Blue Lock Man strikes)
   */
  public playKick(intensity: KickIntensity = "normal"): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;

    const jitter = 0.96 + Math.random() * 0.08;

    if (intensity === "ult") {
      const playedPower = this.playSample("kickPower", {
        gain: 1.05,
        rate: 0.91 * jitter,
        bassBoostDb: 6,
      });
      const playedVolley = this.playSample("kickVolley", {
        gain: 0.85,
        rate: 1.05 * jitter,
        delay: 0.014,
      });
      if (playedPower || playedVolley) {
        this.playAirWhip(0.18);
        return;
      }
    } else if (intensity === "power") {
      this.kickToggle = !this.kickToggle;
      const primary: SampleKey = this.kickToggle ? "kickPower" : "kickVolley";
      const played = this.playSample(primary, {
        gain: 0.96,
        rate: jitter,
        bassBoostDb: 3.5,
      });
      if (played) {
        this.playAirWhip(0.09);
        return;
      }
    } else {
      const played = this.playSample("kickPass", {
        gain: 0.65,
        rate: 1.02 * jitter,
      });
      if (played) return;
    }

    // Fallback acoustic leather thump if samples are still decoding
    this.playSynthLeatherKick(intensity === "ult" ? 1.15 : 0.85);
  }

  private playAirWhip(volume: number): void {
    if (!this.ctx || !this.masterGain || !this.whiteNoiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1400, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 0.16);
    bp.Q.setValueAtTime(1.4, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      bp.disconnect();
      g.disconnect();
    };
    src.start(now);
    src.stop(now + 0.2);
  }

  private playSynthLeatherKick(power = 1.0): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(155 * power, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    gain.gain.setValueAtTime(0.62 * power, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /**
   * Ult activation impact — real heavy football cannon strike layered with air whip
   * instead of a sci-fi synth beep.
   */
  public playUltSlash(pitch = 1.0): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const rate = Math.max(0.84, Math.min(1.14, 0.92 + (pitch - 1.0) * 0.25));
    const a = this.playSample("kickPower", {
      gain: 1.0,
      rate,
      bassBoostDb: 6,
    });
    const b = this.playSample("kickVolley", {
      gain: 0.78,
      rate: rate * 1.12,
      delay: 0.018,
    });
    if (a || b) {
      this.playAirWhip(0.22);
      return;
    }
    this.playSynthLeatherKick(1.1);
  }

  /**
   * Real recorded stadium referee pea-whistle (kickoff / halftime / fulltime).
   */
  public playWhistle(kind: "kickoff" | "halftime" | "fulltime" = "kickoff"): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;

    const hasShort = this.samples.has("whistleShort");
    const hasLong = this.samples.has("whistleLong");

    if (hasShort || hasLong) {
      if (kind === "kickoff") {
        this.playSample(hasLong ? "whistleLong" : "whistleShort", {
          gain: 0.58,
          rate: 1.02,
          maxDuration: 0.65,
          fadeOut: 0.08,
        });
      } else if (kind === "halftime") {
        this.playSample(hasShort ? "whistleShort" : "whistleLong", {
          gain: 0.52,
          rate: 1.0,
          maxDuration: 0.26,
          fadeOut: 0.05,
        });
        this.playSample(hasLong ? "whistleLong" : "whistleShort", {
          gain: 0.6,
          rate: 1.03,
          delay: 0.36,
          maxDuration: 0.72,
          fadeOut: 0.1,
        });
      } else {
        this.playSample(hasShort ? "whistleShort" : "whistleLong", {
          gain: 0.5,
          rate: 0.99,
          maxDuration: 0.22,
          fadeOut: 0.04,
        });
        this.playSample(hasShort ? "whistleShort" : "whistleLong", {
          gain: 0.54,
          rate: 1.01,
          delay: 0.3,
          maxDuration: 0.24,
          fadeOut: 0.05,
        });
        this.playSample(hasLong ? "whistleLong" : "whistleShort", {
          gain: 0.64,
          rate: 1.03,
          delay: 0.62,
          maxDuration: 0.85,
          fadeOut: 0.12,
        });
      }
      return;
    }

    // Minimal fallback whistle if samples are still decoding
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(2860, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.5);
  }

  /** Clean nylon net swish + ball-in-net thump when a shot rips the back of the goal. */
  public playNetSwish(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    // Muffled ball-hitting-net thump
    this.playSample("ballBounce", {
      gain: 0.55,
      rate: 0.78,
      lowpassHz: 950,
    });

    if (!this.whiteNoiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2300, now);
    bp.frequency.exponentialRampToValueAtTime(620, now + 0.28);
    bp.Q.setValueAtTime(1.0, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      bp.disconnect();
      gain.disconnect();
    };
    src.start(now);
    src.stop(now + 0.34);
  }

  /** Real recorded crisp instep football pass. */
  public playBootPass(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const jitter = 0.96 + Math.random() * 0.1;
    if (this.playSample("kickPass", { gain: 0.85, rate: jitter })) {
      return;
    }
    this.playSynthLeatherKick(0.65);
  }

  /** Real recorded quick double-tap football dribble touches. */
  public playDribbleTouch(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const a = this.playSample("ballBounce", {
      gain: 0.45,
      rate: 1.15,
      lowpassHz: 1800,
    });
    const b = this.playSample("kickPass", {
      gain: 0.48,
      rate: 1.12,
      delay: 0.13,
      lowpassHz: 2200,
    });
    if (a || b) return;
    this.playSynthLeatherKick(0.45);
  }

  /** Real leather ball strike smashing into the metallic crossbar / goalpost. */
  public playPostClang(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    // Real ball impact transient
    this.playSample("kickVolley", { gain: 0.65, rate: 1.15 });

    const now = this.ctx.currentTime;
    [620, 1430, 2190].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 0.48);
      g.gain.setValueAtTime(0.3 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (0.5 - i * 0.08));
      osc.connect(g);
      g.connect(this.masterGain);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.52);
    });
  }

  /** Stadium crowd "OOH!" gasp swell for near misses and dramatic saves. */
  public playCrowdGasp(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.whiteNoiseBuffer)
      return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(980, now + 0.18);
    bp.frequency.exponentialRampToValueAtTime(360, now + 0.62);
    bp.Q.setValueAtTime(1.4, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.3, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      bp.disconnect();
      g.disconnect();
    };
    src.start(now);
    src.stop(now + 0.7);
  }

  /**
   * Real football goal audio:
   * - Instant nylon net swish & muffled net impact
   * - Authentic recorded stadium goal crowd eruption (super-goal-cheer.mp3 + goal-roar.mp3)
   */
  public playGoalRoar(isJackpot = false, isRival = false): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;

    // Immediate net ripple on ball impact
    this.playNetSwish();

    if (isRival) {
      // Distant opponent goal murmur + crowd gasp (no Blue Lock celebration)
      this.playCrowdGasp();
      this.playSample("goalRoar", {
        gain: 0.24,
        rate: 0.88,
        delay: 0.08,
        lowpassHz: 900,
        maxDuration: 1.5,
        fadeOut: 0.6,
      });
      return;
    }

    // Blue Lock goal: authentic packed stadium crowd eruption!
    const playedCheer = this.playSample("superGoalCheer", {
      gain: isJackpot ? 0.88 : 0.7,
      rate: isJackpot ? 1.03 : 0.98,
      delay: 0.04,
      maxDuration: isJackpot ? 2.8 : 2.1,
      fadeOut: 0.75,
    });

    if (isJackpot || !playedCheer) {
      this.playSample("goalRoar", {
        gain: isJackpot ? 0.62 : 0.75,
        rate: 1.0,
        delay: 0.1,
        maxDuration: isJackpot ? 3.0 : 2.2,
        fadeOut: 0.85,
      });
    }
  }

  /**
   * Real goalkeeper glove parry / defender tackle block thud
   * (replaces the old arcade square-wave buzz).
   */
  public playBlockClang(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const jitter = 0.94 + Math.random() * 0.12;
    const a = this.playSample("ballBounce", {
      gain: 0.95,
      rate: 0.88 * jitter,
      bassBoostDb: 4,
    });
    const b = this.playSample("kickVolley", {
      gain: 0.55,
      rate: 0.82 * jitter,
      lowpassHz: 920,
      delay: 0.012,
    });
    if (a || b) return;

    this.playSynthLeatherKick(0.8);
  }

  public playGachaOutcome(rarity: Rarity): void {
    if (rarity === "UR") {
      this.playGoalRoar(true, false);
    } else if (rarity === "SSR") {
      this.playGoalRoar(true, false);
    } else if (rarity === "SR") {
      this.playGoalRoar(false, false);
    } else {
      this.playBlockClang();
    }
  }
}

export const arenaAudio = new ArenaAudioEngine();
