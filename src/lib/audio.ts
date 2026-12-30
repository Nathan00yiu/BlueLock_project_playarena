import type { Rarity } from "@/data/characters";

/**
 * Procedural Web Audio API sound engine for BLUE LOCK // EGO ARENA.
 * Optimized for 60fps sessions:
 * - Pre-bakes metallic slash noise buffer once (zero per-shot heap allocations).
 * - Disconnects transient oscillator/filter/gain nodes on completion.
 * - Auto-suspends AudioContext when the browser tab is hidden and resumes when visible.
 */
class ArenaAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crowdNoise: AudioBufferSourceNode | null = null;
  private slashNoiseBuffer: AudioBuffer | null = null;
  private whiteNoiseBuffer: AudioBuffer | null = null;
  private enabled = false;
  private userMuted = false;
  private visibilityBound = false;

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
   * Unlocks Web Audio automatically on a game gesture (like clicking KICK OFF)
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
      this.masterGain.gain.setTargetAtTime(0.28, now, 0.08);
    }
    this.enabled = true;
    return true;
  }

  private bindVisibility(): void {
    if (this.visibilityBound || typeof document === "undefined") return;
    this.visibilityBound = true;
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

    // Pre-bake subtle night-stadium crowd hum buffer
    const loopLen = Math.floor(this.ctx.sampleRate * 4);
    const buf = this.ctx.createBuffer(1, loopLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < loopLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.025 * white) / 1.025;
      data[i] = lastOut * 2.2;
    }

    // Pre-bake metallic Ult slash burst buffer once (reused across all Ults)
    const slashLen = Math.floor(this.ctx.sampleRate * 0.14);
    const sBuf = this.ctx.createBuffer(1, slashLen, this.ctx.sampleRate);
    const sData = sBuf.getChannelData(0);
    for (let i = 0; i < slashLen; i++) {
      sData[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / slashLen, 2.0);
    }
    this.slashNoiseBuffer = sBuf;

    // Pre-bake steady white noise buffer (reused for whistle breath, net swish, turf scuffs, crowd gasps)
    const whiteLen = Math.floor(this.ctx.sampleRate * 1.2);
    const wBuf = this.ctx.createBuffer(1, whiteLen, this.ctx.sampleRate);
    const wData = wBuf.getChannelData(0);
    for (let i = 0; i < whiteLen; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.whiteNoiseBuffer = wBuf;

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

    this.bindVisibility();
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
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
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
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.28);

    // Reuse pre-baked metallic blade noise buffer (zero allocation)
    if (this.slashNoiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.slashNoiseBuffer;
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
      noise.onended = () => {
        noise.disconnect();
        bp.disconnect();
        ng.disconnect();
      };
      noise.start(now);
    }
  }

  /**
   * Authentic stadium referee pea-whistle (Acme Thunderer / Fox 40 style):
   * - Piercing dual-chamber sine tones (~2820 Hz & ~3110 Hz) creating a sharp ~290 Hz ring.
   * - True amplitude+pitch pea-ball flutter (~28 Hz trill) instead of a flat synth beep.
   * - High-frequency breath hiss through the whistle barrel + short stadium slapback echo.
   */
  public playWhistle(kind: "kickoff" | "halftime" | "fulltime" = "kickoff"): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const master = this.masterGain;
    const base = ctx.currentTime;

    const notes: Array<{ start: number; dur: number; pitch: number; gain: number }> =
      kind === "kickoff"
        ? [{ start: 0, dur: 0.56, pitch: 1.0, gain: 1.0 }]
        : kind === "halftime"
        ? [
            { start: 0, dur: 0.24, pitch: 0.99, gain: 0.92 },
            { start: 0.34, dur: 0.62, pitch: 1.01, gain: 1.0 },
          ]
        : [
            { start: 0, dur: 0.2, pitch: 0.98, gain: 0.88 },
            { start: 0.29, dur: 0.22, pitch: 1.0, gain: 0.94 },
            { start: 0.6, dur: 0.72, pitch: 1.02, gain: 1.05 },
          ];

    // Subtle open-stadium echo bus (shared for this whistle call, disconnected after tail)
    const dryBus = ctx.createGain();
    dryBus.gain.setValueAtTime(1.0, base);
    dryBus.connect(master);

    const delay = ctx.createDelay(0.4);
    delay.delayTime.setValueAtTime(0.115, base);
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = "lowpass";
    echoFilter.frequency.setValueAtTime(2400, base);
    const echoGain = ctx.createGain();
    echoGain.gain.setValueAtTime(0.24, base);
    dryBus.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(echoGain);
    echoGain.connect(master);

    // One-shot cleanup after echo finishes
    const lastNote = notes[notes.length - 1];
    const totalEnd = base + lastNote.start + lastNote.dur + 0.45;
    window.setTimeout(() => {
      try {
        dryBus.disconnect();
        delay.disconnect();
        echoFilter.disconnect();
        echoGain.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    }, Math.ceil((totalEnd - base) * 1000) + 120);

    for (const n of notes) {
      const t0 = base + n.start;
      const t1 = t0 + n.dur;

      // Dual chamber resonance (pure shrill sines beat together like a real brass/plastic pea whistle)
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const oscC = ctx.createOscillator();
      oscA.type = "sine";
      oscB.type = "sine";
      oscC.type = "sine";

      // Slight breath-pressure chirp upward on attack, then steady ring
      oscA.frequency.setValueAtTime(2740 * n.pitch, t0);
      oscA.frequency.exponentialRampToValueAtTime(2845 * n.pitch, t0 + 0.032);
      oscB.frequency.setValueAtTime(3010 * n.pitch, t0);
      oscB.frequency.exponentialRampToValueAtTime(3120 * n.pitch, t0 + 0.032);
      // Subtle harmonic shimmer
      oscC.frequency.setValueAtTime(5960 * n.pitch, t0);

      const gA = ctx.createGain();
      const gB = ctx.createGain();
      const gC = ctx.createGain();
      gA.gain.setValueAtTime(0.22 * n.gain, t0);
      gB.gain.setValueAtTime(0.18 * n.gain, t0);
      gC.gain.setValueAtTime(0.035 * n.gain, t0);

      // Pea-ball flutter: real choppy AM + subtle FM trill (~29 Hz)
      const peaLfo = ctx.createOscillator();
      peaLfo.type = "sine";
      peaLfo.frequency.setValueAtTime(29, t0);

      const peaFm = ctx.createGain();
      peaFm.gain.setValueAtTime(52, t0);
      peaLfo.connect(peaFm);
      peaFm.connect(oscA.frequency);
      peaFm.connect(oscB.frequency);

      const peaAmNode = ctx.createGain();
      peaAmNode.gain.setValueAtTime(0.68, t0);
      const peaAmDepth = ctx.createGain();
      peaAmDepth.gain.setValueAtTime(0.32, t0);
      peaLfo.connect(peaAmDepth);
      peaAmDepth.connect(peaAmNode.gain);

      // Crisp breath air rush through the whistle mouthpiece
      let airSrc: AudioBufferSourceNode | null = null;
      let airBp: BiquadFilterNode | null = null;
      let airGain: GainNode | null = null;
      if (this.whiteNoiseBuffer) {
        airSrc = ctx.createBufferSource();
        airSrc.buffer = this.whiteNoiseBuffer;
        airSrc.loop = true;
        airBp = ctx.createBiquadFilter();
        airBp.type = "bandpass";
        airBp.frequency.setValueAtTime(3150 * n.pitch, t0);
        airBp.Q.setValueAtTime(2.4, t0);
        airGain = ctx.createGain();
        airGain.gain.setValueAtTime(0.14 * n.gain, t0);
        airSrc.connect(airBp);
        airBp.connect(airGain);
        airGain.connect(peaAmNode);
      }

      // Main envelope: sharp referee attack -> sustained trill -> crisp tongue stop
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(0.95, t0 + 0.016);
      env.gain.setValueAtTime(0.88, Math.max(t0 + 0.03, t1 - 0.045));
      env.gain.exponentialRampToValueAtTime(0.0001, t1);

      oscA.connect(gA);
      oscB.connect(gB);
      oscC.connect(gC);
      gA.connect(peaAmNode);
      gB.connect(peaAmNode);
      gC.connect(peaAmNode);
      peaAmNode.connect(env);
      env.connect(dryBus);

      oscA.onended = () => {
        oscA.disconnect();
        oscB.disconnect();
        oscC.disconnect();
        gA.disconnect();
        gB.disconnect();
        gC.disconnect();
        peaLfo.disconnect();
        peaFm.disconnect();
        peaAmDepth.disconnect();
        peaAmNode.disconnect();
        env.disconnect();
        if (airSrc) airSrc.disconnect();
        if (airBp) airBp.disconnect();
        if (airGain) airGain.disconnect();
      };

      peaLfo.start(t0);
      oscA.start(t0);
      oscB.start(t0);
      oscC.start(t0);
      if (airSrc) airSrc.start(t0);

      peaLfo.stop(t1 + 0.02);
      oscA.stop(t1 + 0.02);
      oscB.stop(t1 + 0.02);
      oscC.stop(t1 + 0.02);
      if (airSrc) airSrc.stop(t1 + 0.02);
    }
  }

  /**
   * Ready-to-use football sound library (can be hooked into match actions, misses & transitions):
   */

  /** Clean nylon net swish when a shot ripples the back of the goal. */
  public playNetSwish(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.whiteNoiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.whiteNoiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2200, now);
    bp.frequency.exponentialRampToValueAtTime(680, now + 0.24);
    bp.Q.setValueAtTime(1.1, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      bp.disconnect();
      gain.disconnect();
    };
    src.start(now);
    src.stop(now + 0.3);
  }

  /** Crisp instep leather ball pass + subtle turf scuff (ready for Pass action). */
  public playBootPass(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.09);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(now);
    osc.stop(now + 0.12);

    if (this.whiteNoiseBuffer) {
      const scuff = this.ctx.createBufferSource();
      scuff.buffer = this.whiteNoiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1250, now);
      bp.Q.setValueAtTime(1.6, now);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.14, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      scuff.connect(bp);
      bp.connect(sg);
      sg.connect(this.masterGain);
      scuff.onended = () => {
        scuff.disconnect();
        bp.disconnect();
        sg.disconnect();
      };
      scuff.start(now);
      scuff.stop(now + 0.09);
    }
  }

  /** Quick soft double-tap ball touch & grass glide (ready for Dribble action). */
  public playDribbleTouch(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const base = this.ctx.currentTime;
    [0, 0.11].forEach((offset, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = base + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(idx === 0 ? 155 : 178, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.07);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(t);
      osc.stop(t + 0.09);
    });
  }

  /** Metallic crossbar / goalpost clang for close misses. */
  public playPostClang(): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [620, 1430, 2190].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.985, now + 0.45);
      g.gain.setValueAtTime(0.26 / (i + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (0.48 - i * 0.08));
      osc.connect(g);
      g.connect(this.masterGain);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  /** Stadium crowd "OOH!" gasp swell for near misses and dramatic saves. */
  public playCrowdGasp(): void {
    if (!this.enabled || !this.ctx || !this.masterGain || !this.whiteNoiseBuffer) return;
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
    g.gain.linearRampToValueAtTime(0.32, now + 0.12);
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

  public playGoalRoar(isJackpot = false, isRival = false): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Crisp net ripple right on goal impact
    this.playNetSwish();

    // Punchy stadium goal horn chord
    const hornFreqs = isRival ? [130.8, 155.6] : isJackpot ? [196.0, 246.9, 293.7] : [174.6, 220.0, 261.6];
    hornFreqs.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const hOsc = this.ctx.createOscillator();
      const hLp = this.ctx.createBiquadFilter();
      const hGain = this.ctx.createGain();
      hOsc.type = "sawtooth";
      hOsc.frequency.setValueAtTime(f, now);
      hLp.type = "lowpass";
      hLp.frequency.setValueAtTime(isRival ? 680 : 1200, now);
      hGain.gain.setValueAtTime(0.001, now);
      hGain.gain.linearRampToValueAtTime(isRival ? 0.14 : 0.16, now + 0.04);
      hGain.gain.exponentialRampToValueAtTime(0.001, now + (isRival ? 0.55 : isJackpot ? 0.95 : 0.65));
      hOsc.connect(hLp);
      hLp.connect(hGain);
      hGain.connect(this.masterGain);
      hOsc.onended = () => {
        hOsc.disconnect();
        hLp.disconnect();
        hGain.disconnect();
      };
      hOsc.start(now);
      hOsc.stop(now + 1.0);
    });

    if (isRival) return;

    // Triumphant rising fanfare arpeggio for Blue Lock goals
    const freqs = isJackpot
      ? [261.6, 329.6, 392.0, 523.25, 659.25]
      : [261.6, 329.6, 392.0];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const lp = this.ctx.createBiquadFilter();
      osc.type = isJackpot ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(f, now + idx * 0.055);
      gain.gain.setValueAtTime(0.001, now + idx * 0.055);
      gain.gain.linearRampToValueAtTime(
        isJackpot ? 0.18 : 0.16,
        now + idx * 0.055 + 0.04
      );
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + idx * 0.055 + (isJackpot ? 0.85 : 0.52)
      );
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(isJackpot ? 2500 : 1600, now);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      osc.onended = () => {
        osc.disconnect();
        lp.disconnect();
        gain.disconnect();
      };
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.92);
    });

    // Crowd roar swell (reuse pre-baked noise buffer pitched down)
    if (this.slashNoiseBuffer) {
      const cheer = this.ctx.createBufferSource();
      cheer.buffer = this.slashNoiseBuffer;
      cheer.playbackRate.setValueAtTime(0.24, now);
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(750, now);
      bp.Q.setValueAtTime(0.7, now);
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(0.001, now);
      cg.gain.linearRampToValueAtTime(isJackpot ? 0.36 : 0.25, now + 0.08);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      cheer.connect(bp);
      bp.connect(cg);
      cg.connect(this.masterGain);
      cheer.onended = () => {
        cheer.disconnect();
        bp.disconnect();
        cg.disconnect();
      };
      cheer.start(now);
    }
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
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
      osc.start(now);
      osc.stop(now + 0.22);
    });
  }

  public playGachaOutcome(rarity: Rarity): void {
    if (rarity === "UR") {
      this.playUltSlash(1.65);
      this.playGoalRoar(true);
    } else if (rarity === "SSR") {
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
