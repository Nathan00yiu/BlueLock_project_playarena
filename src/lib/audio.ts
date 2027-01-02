import type { Rarity, UltCategory } from "@/data/characters";
import { withBasePath } from "@/lib/assetPath";
import { BlueLockBgmEngine, type BgmTrack } from "@/lib/bgm";

export type { BgmTrack };
export type UltAudioCategory = UltCategory | "CLASH";

const BGM_MUTE_STORAGE_KEY = "bluelock_bgm_muted";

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
  private bgmMasterGain: GainNode | null = null;
  private bgmEngine = new BlueLockBgmEngine();
  private desiredBgmTrack: BgmTrack = "none";
  private synthCrowdGain: GainNode | null = null;
  private realAmbienceSource: AudioBufferSourceNode | null = null;
  private realAmbienceGain: GainNode | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;

  private samples = new Map<SampleKey, DecodedSample>();
  private rawBuffers = new Map<SampleKey, ArrayBuffer>();
  private prefetchStarted = false;
  private loadingStarted = false;
  private kickToggle = false;
  private gestureUnlockBound = false;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        this.bgmUserMuted =
          window.localStorage.getItem(BGM_MUTE_STORAGE_KEY) === "1";
      } catch {
        this.bgmUserMuted = false;
      }
      this.bgmEnabled = !this.bgmUserMuted;
      this.prefetchRawBuffers();
      this.bindFirstGestureUnlock();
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
  private bgmEnabled = true;
  private bgmUserMuted = false;
  private visibilityBound = false;
  private listeners = new Set<(enabled: boolean) => void>();
  private bgmListeners = new Set<(enabled: boolean) => void>();

  public subscribe(listener: (enabled: boolean) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public subscribeBgm(listener: (enabled: boolean) => void): () => void {
    this.bgmListeners.add(listener);
    return () => {
      this.bgmListeners.delete(listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((fn) => fn(this.enabled));
  }

  private notifyBgm(): void {
    this.bgmListeners.forEach((fn) => fn(this.bgmEnabled));
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isUserMuted(): boolean {
    return this.userMuted;
  }

  public isBgmEnabled(): boolean {
    return this.bgmEnabled;
  }

  public getBgmTrack(): BgmTrack {
    return this.desiredBgmTrack;
  }

  /** Switches the active BGM scene ("start" | "lobby" | "match" | "none") with smooth crossfade. */
  public setBgmTrack(track: BgmTrack): void {
    this.desiredBgmTrack = track;
    this.syncAmbienceLevel();
    if (!this.ctx) {
      this.bindFirstGestureUnlock();
      return;
    }
    this.bgmEngine.setTrack(track, this.bgmEnabled);
  }

  public toggleBgm(): boolean {
    if (this.bgmEnabled) {
      this.bgmUserMuted = true;
      this.bgmEnabled = false;
      try {
        window.localStorage.setItem(BGM_MUTE_STORAGE_KEY, "1");
      } catch {}
      this.bgmEngine.stop(true);
      if (this.ctx && this.bgmMasterGain) {
        const now = this.ctx.currentTime;
        this.bgmMasterGain.gain.cancelScheduledValues(now);
        this.bgmMasterGain.gain.setTargetAtTime(0.0001, now, 0.08);
      }
    } else {
      this.bgmUserMuted = false;
      this.bgmEnabled = true;
      try {
        window.localStorage.removeItem(BGM_MUTE_STORAGE_KEY);
      } catch {}
      this.initGraph();
      if (this.ctx && this.ctx.state === "suspended") {
        void this.ctx.resume();
      }
      if (this.ctx && this.bgmMasterGain) {
        const now = this.ctx.currentTime;
        this.bgmMasterGain.gain.cancelScheduledValues(now);
        this.bgmMasterGain.gain.setTargetAtTime(0.72, now, 0.12);
      }
      if (this.desiredBgmTrack !== "none") {
        this.bgmEngine.setTrack(this.desiredBgmTrack, true);
      }
    }
    this.notifyBgm();
    return this.bgmEnabled;
  }

  private bindFirstGestureUnlock(): void {
    if (this.gestureUnlockBound || typeof document === "undefined") return;
    this.gestureUnlockBound = true;

    const unlockSilentBuffer = (ctx: AudioContext) => {
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // Ignore if context is not yet ready
      }
    };

    const removeListeners = () => {
      document.removeEventListener("touchstart", onFirstGesture, true);
      document.removeEventListener("touchend", onFirstGesture, true);
      document.removeEventListener("pointerdown", onFirstGesture, true);
      document.removeEventListener("click", onFirstGesture, true);
      document.removeEventListener("keydown", onFirstGesture, true);
    };

    const onFirstGesture = () => {
      if (this.bgmUserMuted && this.userMuted) {
        removeListeners();
        return;
      }
      this.initGraph();
      if (!this.ctx) return;

      const ctx = this.ctx;
      const finalizeUnlock = () => {
        if (!this.userMuted && this.masterGain) {
          const now = ctx.currentTime;
          this.masterGain.gain.cancelScheduledValues(now);
          this.masterGain.gain.setTargetAtTime(0.55, now, 0.08);
          this.enabled = true;
          this.notify();
        }
        if (this.bgmEnabled && this.bgmMasterGain) {
          const now = ctx.currentTime;
          this.bgmMasterGain.gain.cancelScheduledValues(now);
          this.bgmMasterGain.gain.setTargetAtTime(0.72, now, 0.14);
          if (this.desiredBgmTrack !== "none") {
            this.bgmEngine.setTrack(this.desiredBgmTrack, true);
          }
        }
        if (ctx.state === "running") {
          removeListeners();
        }
      };

      unlockSilentBuffer(ctx);
      if (ctx.state !== "running") {
        void ctx
          .resume()
          .then(() => finalizeUnlock())
          .catch(() => {});
      } else {
        finalizeUnlock();
      }
    };

    document.addEventListener("touchstart", onFirstGesture, true);
    document.addEventListener("touchend", onFirstGesture, true);
    document.addEventListener("pointerdown", onFirstGesture, true);
    document.addEventListener("click", onFirstGesture, true);
    document.addEventListener("keydown", onFirstGesture, true);
  }

  /** Keep stadium crowd ambience audible only during live matches (silent on Start Menu & Lobby). */
  private syncAmbienceLevel(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const inMatch = this.desiredBgmTrack === "match";
    if (this.realAmbienceGain) {
      this.realAmbienceGain.gain.cancelScheduledValues(now);
      this.realAmbienceGain.gain.setTargetAtTime(inMatch ? 0.11 : 0.0001, now, 0.35);
    }
    if (this.synthCrowdGain && !this.realAmbienceSource) {
      this.synthCrowdGain.gain.cancelScheduledValues(now);
      this.synthCrowdGain.gain.setTargetAtTime(inMatch ? 0.07 : 0.0001, now, 0.35);
    }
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
    if (typeof window === "undefined") return this.enabled;
    if (this.userMuted && this.bgmUserMuted) return this.enabled;
    this.initGraph();
    if (this.ctx && this.ctx.state !== "running") {
      try {
        const silent = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = silent;
        src.connect(this.ctx.destination);
        src.start(0);
      } catch {}
      void this.ctx.resume();
    }
    if (this.bgmEnabled && this.ctx && this.bgmMasterGain) {
      const now = this.ctx.currentTime;
      this.bgmMasterGain.gain.cancelScheduledValues(now);
      this.bgmMasterGain.gain.setTargetAtTime(0.72, now, 0.12);
      if (this.desiredBgmTrack !== "none") {
        this.bgmEngine.setTrack(this.desiredBgmTrack, true);
      }
    }
    if (this.userMuted) return this.enabled;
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
    const resumeIfNeeded = () => {
      // Handles both "suspended" and iOS Safari's "interrupted" AudioContext state
      if ((this.enabled || this.bgmEnabled) && this.ctx && this.ctx.state !== "running") {
        void this.ctx.resume().catch(() => {});
      }
    };
    document.addEventListener("touchstart", resumeIfNeeded, true);
    document.addEventListener("touchend", resumeIfNeeded, true);
    document.addEventListener("pointerdown", resumeIfNeeded, true);
    document.addEventListener("click", resumeIfNeeded, true);
    document.addEventListener("keydown", resumeIfNeeded, true);
    window.addEventListener("pageshow", resumeIfNeeded);
    window.addEventListener("focus", resumeIfNeeded);
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) {
        if (this.ctx.state === "running") {
          void this.ctx.suspend().catch(() => {});
        }
      } else {
        resumeIfNeeded();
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
    if (this.desiredBgmTrack === "match") {
      gain.gain.linearRampToValueAtTime(0.11, now + 1.2);
    }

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

    // Independent BGM master bus so BGM & SFX can be toggled separately
    this.bgmMasterGain = this.ctx.createGain();
    this.bgmMasterGain.gain.setValueAtTime(
      this.bgmEnabled ? 0.72 : 0.0001,
      this.ctx.currentTime
    );
    this.bgmMasterGain.connect(this.ctx.destination);
    this.bgmEngine.attach(this.ctx, this.bgmMasterGain);
    if (this.bgmEnabled && this.desiredBgmTrack !== "none") {
      this.bgmEngine.setTrack(this.desiredBgmTrack, true);
    }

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
    this.synthCrowdGain.gain.setValueAtTime(
      this.desiredBgmTrack === "match" ? 0.07 : 0.0001,
      this.ctx.currentTime
    );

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
   * Signature Blue Lock Ult activation audio — plays whenever any Ult triggers!
   * Layers a cinematic ego sub-bass drop + rising energy whoosh + category-specific anime accent:
   * - SHOOT:   heavy cannon kick + blazing rising power chord + metallic slash
   * - DRIBBLE: high-speed phantom wind-slice + twin kinetic blade whip
   * - PASS:    crystalline Metavision lock-on arpeggio ping + magnetic snap
   * - DEFENSE: resonant lockdown barrier slam + steel shield ring
   * - CLASH:   explosive dual-blade Ult-vs-Ult shockwave collision
   */
  public playUltActivation(
    category: UltAudioCategory = "SHOOT",
    opts?: { isRival?: boolean; isFlow?: boolean }
  ): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const isRival = Boolean(opts?.isRival);
    const isFlow = Boolean(opts?.isFlow);
    const isClash = category === "CLASH";

    this.bgmEngine.duck(isClash ? 0.34 : 0.44, isClash ? 1.4 : 1.15);

    // 1. Deep cinematic Ego sub-bass drop
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = "sine";
    subOsc.frequency.setValueAtTime(isClash ? 135 : 112, now);
    subOsc.frequency.exponentialRampToValueAtTime(34, now + 0.36);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(isClash ? 0.62 : 0.48, now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.onended = () => {
      subOsc.disconnect();
      subGain.disconnect();
    };
    subOsc.start(now);
    subOsc.stop(now + 0.44);

    // 2. Rising Ego Aura energy whoosh (bandpass-swept noise)
    if (this.whiteNoiseBuffer) {
      const whoosh = ctx.createBufferSource();
      whoosh.buffer = this.whiteNoiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(isRival ? 280 : 380, now);
      bp.frequency.exponentialRampToValueAtTime(
        isClash ? 4800 : category === "DRIBBLE" ? 3900 : 3100,
        now + 0.24
      );
      bp.frequency.exponentialRampToValueAtTime(750, now + 0.48);
      bp.Q.setValueAtTime(2.2, now);

      const wg = ctx.createGain();
      wg.gain.setValueAtTime(0.001, now);
      wg.gain.linearRampToValueAtTime(isClash ? 0.36 : 0.26, now + 0.07);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

      whoosh.connect(bp);
      bp.connect(wg);
      wg.connect(this.masterGain);
      whoosh.onended = () => {
        whoosh.disconnect();
        bp.disconnect();
        wg.disconnect();
      };
      whoosh.start(now);
      whoosh.stop(now + 0.52);
    }

    // 3. Category-specific signature Blue Lock anime layer
    const playTone = (
      freqStart: number,
      freqEnd: number,
      delay: number,
      dur: number,
      vol: number,
      type: OscillatorType = "sawtooth",
      cutoffHz = 3600
    ) => {
      const t = now + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
      }
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(cutoffHz, t);
      lp.frequency.exponentialRampToValueAtTime(650, t + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain!);
      osc.onended = () => {
        osc.disconnect();
        lp.disconnect();
        g.disconnect();
      };
      osc.start(t);
      osc.stop(t + dur + 0.02);
    };

    if (category === "CLASH") {
      // Explosive dual-blade Ult-vs-Ult shockwave!
      this.playSample("kickPower", { gain: 0.95, rate: 0.88, bassBoostDb: 6 });
      this.playSample("kickVolley", { gain: 0.8, rate: 1.12, delay: 0.03 });
      // Metallic opposing blade sparks
      playTone(1860, 520, 0.0, 0.28, 0.22, "sawtooth", 5200);
      playTone(1240, 2680, 0.03, 0.32, 0.2, "sawtooth", 5400);
      // Dramatic tension power chord (E4 + B4 + F5 tritone-clash edge)
      [330, 494, 622, 988].forEach((f, i) => {
        playTone(f, f * 1.015, 0.02 + i * 0.015, 0.52, 0.14, "sawtooth", 3400);
      });
    } else if (category === "PASS") {
      // Crystalline Metavision lock-on chime arpeggio
      const notes = isRival ? [587, 622, 880, 1175] : [659, 988, 1319, 1976];
      notes.forEach((f, i) => {
        playTone(f, f, i * 0.045, 0.32, 0.15, "triangle", 4800);
        playTone(f * 2, f * 2, i * 0.045, 0.18, 0.06, "sine", 6200);
      });
    } else if (category === "DRIBBLE") {
      // High-speed phantom wind-slice & twin kinetic zip
      playTone(isRival ? 440 : 520, isRival ? 1480 : 2100, 0.0, 0.14, 0.2, "sawtooth", 4400);
      playTone(isRival ? 1480 : 2100, 420, 0.12, 0.22, 0.18, "triangle", 3600);
      playTone(isRival ? 740 : 880, isRival ? 1760 : 2640, 0.16, 0.18, 0.15, "sawtooth", 4800);
    } else if (category === "DEFENSE") {
      // Heavy steel lockdown barrier slam + resonant shield ring
      this.playSample("ballBounce", { gain: 0.72, rate: 0.78, bassBoostDb: 5 });
      const shieldChord = isRival ? [220, 261, 466] : [220, 330, 587, 880];
      shieldChord.forEach((f, i) => {
        playTone(f * 1.06, f, i * 0.012, 0.44, 0.15, i % 2 === 0 ? "sawtooth" : "triangle", 2600);
      });
    } else {
      // SHOOT ULT: Heavy cannon impact + blazing Blue Lock rising harmonic surge!
      this.playSample("kickPower", { gain: 0.92, rate: 0.9, bassBoostDb: 6 });
      const shootChord = isRival
        ? [293.7, 311.1, 440, 622.3] // Menacing crimson rival surge
        : [329.6, 493.9, 659.3, 987.8]; // Heroic Blue Lock cyan/gold surge
      shootChord.forEach((f, i) => {
        playTone(f * 0.86, f, i * 0.028, 0.48, 0.15, "sawtooth", 4200);
      });
      // Razor blade flash
      playTone(2200, 880, 0.02, 0.2, 0.14, "triangle", 5200);
    }

    // 4. Extra radiant golden shimmer when FLOW is active!
    if (isFlow) {
      [1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
        playTone(f, f * 1.02, 0.06 + i * 0.035, 0.42, 0.1, "sine", 6500);
      });
    }
  }

  /**
   * Step 2 Ult Result Verdict impact audio (plays right when the manga panel & SUCCESS/FAILED stamp lands!).
   */
  public playUltVerdict(succeeded: boolean, isClash = false): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const triggerVoice = (
      freqStart: number,
      freqEnd: number,
      delay: number,
      dur: number,
      vol: number,
      type: OscillatorType
    ) => {
      const t = now + delay;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, t);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
      }
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(succeeded ? 4200 : 1800, t);
      lp.frequency.exponentialRampToValueAtTime(520, t + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0008, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0008, t + dur);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain!);
      osc.onended = () => {
        osc.disconnect();
        lp.disconnect();
        g.disconnect();
      };
      osc.start(t);
      osc.stop(t + dur + 0.02);
    };

    if (succeeded) {
      // Crisp panel-slam thump + victorious Blue Lock cyan power hit
      triggerVoice(118, 44, 0, 0.22, isClash ? 0.45 : 0.34, "sine");
      const winNotes = isClash ? [440, 659.3, 880, 1318.5] : [392, 587.3, 784, 1174.7];
      winNotes.forEach((f, i) => {
        triggerVoice(f, f, i * 0.02, 0.36, 0.12, i % 2 === 0 ? "sawtooth" : "triangle");
      });
    } else {
      // Dramatic metallic deflection / failed shatter drop
      this.playSample("ballBounce", { gain: 0.55, rate: 0.8, lowpassHz: 1100 });
      triggerVoice(240, 92, 0, 0.34, 0.28, "sawtooth");
      triggerVoice(311, 138, 0.03, 0.34, 0.2, "triangle");
    }
  }

  /** Crisp Metavision lock-on ping when arming a Pass Ult or Flow State. */
  public playUltArm(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [784, 1174.7].forEach((f, i) => {
      const t = now + i * 0.045;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.18);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /**
   * Backwards-compatible wrapper for Ult activation audio.
   */
  public playUltSlash(pitch = 1.0): void {
    this.playUltActivation(pitch >= 1.3 ? "CLASH" : "SHOOT");
  }

  /**
   * Real recorded stadium referee pea-whistle (kickoff / halftime / fulltime).
   */
  public playWhistle(kind: "kickoff" | "halftime" | "fulltime" = "kickoff"): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;

    this.bgmEngine.duck(0.52, kind === "fulltime" ? 1.5 : kind === "halftime" ? 1.15 : 0.78);

    const hasShort = this.samples.has("whistleShort");
    const hasLong = this.samples.has("whistleLong");

    if (hasShort || hasLong) {
      if (kind === "kickoff") {
        this.playSample(hasLong ? "whistleLong" : "whistleShort", {
          gain: 0.74,
          rate: 1.02,
          maxDuration: 0.72,
          fadeOut: 0.08,
        });
      } else if (kind === "halftime") {
        this.playSample(hasShort ? "whistleShort" : "whistleLong", {
          gain: 0.62,
          rate: 1.0,
          maxDuration: 0.26,
          fadeOut: 0.05,
        });
        this.playSample(hasLong ? "whistleLong" : "whistleShort", {
          gain: 0.72,
          rate: 1.03,
          delay: 0.36,
          maxDuration: 0.72,
          fadeOut: 0.1,
        });
      } else {
        this.playSample(hasShort ? "whistleShort" : "whistleLong", {
          gain: 0.6,
          rate: 0.99,
          maxDuration: 0.22,
          fadeOut: 0.04,
        });
        this.playSample(hasShort ? "whistleShort" : "whistleLong", {
          gain: 0.64,
          rate: 1.01,
          delay: 0.3,
          maxDuration: 0.24,
          fadeOut: 0.05,
        });
        this.playSample(hasLong ? "whistleLong" : "whistleShort", {
          gain: 0.76,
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
    g.gain.linearRampToValueAtTime(0.28, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.54);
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
   * Real football goal audio (identical full stadium eruption for BOTH user and computer goals!):
   * - Instant nylon net swish & muffled net impact
   * - Authentic recorded stadium goal crowd eruption (super-goal-cheer.mp3 + goal-roar.mp3)
   * - Smooth temporary BGM duck so the stadium roar punches through cleanly
   */
  public playGoalRoar(isJackpot = false, _isRival = false): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;

    this.bgmEngine.duck(0.38, isJackpot ? 2.4 : 1.9);

    // Immediate net ripple on ball impact
    this.playNetSwish();

    // Full packed stadium crowd eruption (same audio whether user or computer team scores!)
    const playedCheer = this.playSample("superGoalCheer", {
      gain: isJackpot ? 0.88 : 0.72,
      rate: isJackpot ? 1.03 : 0.98,
      delay: 0.04,
      maxDuration: isJackpot ? 2.8 : 2.2,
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
