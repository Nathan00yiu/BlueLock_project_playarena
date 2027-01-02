/**
 * Procedural Web Audio BGM Engine for BLUE LOCK // EGO ARENA.
 * Synthesizes 3 distinct, studio-mixed anime electronic/stadium tracks using
 * Chris Wilson's precision lookahead scheduler (zero audio assets needed, zero gapless loop clicks):
 *  - "start":  EGO AWAKENING (108 BPM, D Minor) — dark, atmospheric Blue Lock title theme
 *  - "lobby":  BLUE LOCK FACILITY (122 BPM, F# Minor) — sleek, driving tactical menu groove
 *  - "match":  EGOIST OVERDRIVE (140 BPM, E Minor) — high-octane stadium football battle anthem
 */

export type BgmTrack = "none" | "start" | "lobby" | "match";

const LOOKAHEAD_MS = 35;
const SCHEDULE_AHEAD_SEC = 0.18;

/** Converts MIDI note number (A4 = 69 -> 440Hz) to frequency in Hz. */
function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface TrackSpec {
  bpm: number;
  totalSteps: number; // 16th-note steps in full loop (128 = 8 bars)
}

const TRACK_SPECS: Record<Exclude<BgmTrack, "none">, TrackSpec> = {
  start: { bpm: 108, totalSteps: 128 },
  lobby: { bpm: 122, totalSteps: 128 },
  match: { bpm: 140, totalSteps: 128 },
};

// ============================================================================
// TRACK 1: START MENU — "EGO AWAKENING" (108 BPM, D Minor, 8 bars)
// ============================================================================
const START_CHORDS: number[][] = [
  [50, 57, 60, 64, 65], // Dm9 (bars 0-1)
  [50, 57, 60, 64, 65],
  [46, 53, 57, 60, 62], // BbMaj9 (bars 2-3)
  [46, 53, 57, 60, 62],
  [43, 50, 53, 57, 58], // Gm9 (bars 4-5)
  [43, 50, 53, 57, 58],
  [45, 52, 55, 58, 61], // A7b9 (bars 6-7)
  [45, 52, 55, 61, 64],
];
const START_BASS_ROOTS = [38, 38, 34, 34, 31, 31, 33, 33]; // D2, Bb1, G1, A1
const START_ARP_PATTERNS: number[][] = [
  [62, 69, 72, 76, 77, 76, 72, 69], // Dm9 shimmer
  [62, 69, 72, 74, 77, 74, 72, 69],
  [58, 65, 69, 72, 74, 72, 69, 65], // BbMaj7
  [58, 65, 69, 74, 77, 74, 69, 65],
  [55, 62, 65, 69, 70, 69, 65, 62], // Gm9
  [55, 62, 65, 70, 74, 70, 65, 62],
  [57, 64, 67, 70, 73, 70, 67, 64], // A7 tension
  [57, 64, 69, 73, 76, 73, 69, 64],
];

// ============================================================================
// TRACK 2: LOBBY — "BLUE LOCK FACILITY" (122 BPM, F# Minor, 8 bars)
// ============================================================================
const LOBBY_CHORDS: number[][] = [
  [54, 57, 61, 64], // F#m7
  [54, 57, 61, 66],
  [50, 54, 57, 61], // DMaj7
  [50, 54, 57, 64],
  [52, 56, 59, 64], // E
  [52, 56, 59, 66],
  [49, 52, 56, 59], // C#m7
  [49, 53, 56, 59], // C#7 turnaround
];
const LOBBY_BASS_ROOTS = [42, 42, 38, 38, 40, 40, 37, 37]; // F#2, D2, E2, C#2
// 16-step melody motifs (null = rest)
const LOBBY_MELODY_A: (number | null)[][] = [
  [73, null, null, 76, null, null, 73, null, 71, null, 69, null, 66, null, null, null],
  [null, null, 73, null, 76, null, 78, null, 76, null, 73, null, null, null, 71, null],
  [74, null, null, 76, null, null, 78, null, 73, null, 71, null, 69, null, null, null],
  [null, null, 69, null, 71, null, 73, null, 76, null, 73, null, null, null, null, null],
  [76, null, null, 78, null, null, 80, null, 76, null, 74, null, 71, null, null, null],
  [null, null, 76, null, 78, null, 80, null, 83, null, 80, null, 76, null, null, null],
  [73, null, null, 71, null, null, 68, null, 71, null, 73, null, 76, null, null, null],
  [73, null, 76, null, 78, null, 80, null, 77, null, 73, null, null, null, null, null],
];

// ============================================================================
// TRACK 3: LIVE MATCH — "EGOIST OVERDRIVE" (140 BPM, E Minor, 8 bars)
// ============================================================================
const MATCH_CHORDS: number[][] = [
  [52, 55, 59, 64], // Em
  [52, 55, 59, 66],
  [48, 52, 55, 60], // C
  [48, 52, 55, 64],
  [50, 54, 57, 62], // D
  [50, 54, 57, 66],
  [47, 50, 54, 59], // Bm
  [47, 51, 54, 57], // B7 driving turnaround
];
const MATCH_BASS_ROOTS = [40, 40, 36, 36, 38, 38, 35, 35]; // E2, C2, D2, B1
const MATCH_LEAD: (number | null)[][] = [
  [76, null, 76, null, 79, null, 76, null, 74, null, 71, null, 74, null, 76, null],
  [79, null, null, 78, null, null, 76, null, 74, null, 71, null, null, null, 74, null],
  [72, null, 72, null, 76, null, 72, null, 71, null, 67, null, 71, null, 72, null],
  [76, null, null, 79, null, null, 83, null, 79, null, 76, null, null, null, null, null],
  [74, null, 74, null, 78, null, 74, null, 76, null, 78, null, 81, null, 78, null],
  [83, null, null, 81, null, null, 78, null, 76, null, 74, null, 76, null, 78, null],
  [79, null, 78, null, 76, null, 74, null, 71, null, 74, null, 76, null, 78, null],
  [75, null, 78, null, 81, null, 83, null, 87, null, 83, null, 78, null, 75, null],
];

export class BlueLockBgmEngine {
  private ctx: AudioContext | null = null;
  private outputBus: GainNode | null = null;
  private duckBus: GainNode | null = null;
  private trackFadeBus: GainNode | null = null;
  private delayInput: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private currentTrack: BgmTrack = "none";
  private pendingTrack: BgmTrack = "none";
  private isPlaying = false;
  private timerId: number | null = null;
  private crossfadeTimeoutId: number | null = null;

  private stepIndex = 0;
  private nextStepTime = 0;

  public attach(ctx: AudioContext, destination: AudioNode): void {
    if (this.ctx === ctx && this.outputBus) return;
    this.ctx = ctx;

    // Master BGM bus -> gentle limiter/compressor -> destination
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, ctx.currentTime);
    compressor.knee.setValueAtTime(14, ctx.currentTime);
    compressor.ratio.setValueAtTime(3.2, ctx.currentTime);
    compressor.attack.setValueAtTime(0.008, ctx.currentTime);
    compressor.release.setValueAtTime(0.18, ctx.currentTime);

    this.outputBus = ctx.createGain();
    this.outputBus.gain.setValueAtTime(0.46, ctx.currentTime);

    this.duckBus = ctx.createGain();
    this.duckBus.gain.setValueAtTime(1.0, ctx.currentTime);

    this.trackFadeBus = ctx.createGain();
    this.trackFadeBus.gain.setValueAtTime(0.0001, ctx.currentTime);

    // Warm dotted-eighth echo send for arps & leads
    this.delayInput = ctx.createGain();
    this.delayInput.gain.setValueAtTime(0.32, ctx.currentTime);

    const delayNode = ctx.createDelay(1.0);
    delayNode.delayTime.setValueAtTime(0.34, ctx.currentTime);

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = "lowpass";
    delayFilter.frequency.setValueAtTime(2200, ctx.currentTime);

    const delayFeedback = ctx.createGain();
    delayFeedback.gain.setValueAtTime(0.36, ctx.currentTime);

    this.delayInput.connect(delayNode);
    delayNode.connect(delayFilter);
    delayFilter.connect(delayFeedback);
    delayFeedback.connect(delayNode);
    delayFilter.connect(this.trackFadeBus);

    this.trackFadeBus.connect(this.duckBus);
    this.duckBus.connect(this.outputBus);
    this.outputBus.connect(compressor);
    compressor.connect(destination);

    // Pre-bake 0.5s white noise buffer for crisp electronic hi-hats & snares
    const len = Math.floor(ctx.sampleRate * 0.5);
    const nBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const nData = nBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      nData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = nBuf;
  }

  public getTrack(): BgmTrack {
    return this.pendingTrack !== "none" ? this.pendingTrack : this.currentTrack;
  }

  /** Smoothly crossfades into the requested BGM track (or stops when "none"). */
  public setTrack(track: BgmTrack, shouldPlay: boolean): void {
    this.pendingTrack = track;
    if (!shouldPlay || track === "none") {
      this.stop(true);
      return;
    }
    if (!this.ctx || !this.trackFadeBus) return;

    if (this.isPlaying && this.currentTrack === track) {
      // Ensure fade bus is audible in case we just re-enabled
      const now = this.ctx.currentTime;
      this.trackFadeBus.gain.cancelScheduledValues(now);
      this.trackFadeBus.gain.setTargetAtTime(1.0, now, 0.14);
      return;
    }

    if (this.crossfadeTimeoutId !== null) {
      window.clearTimeout(this.crossfadeTimeoutId);
      this.crossfadeTimeoutId = null;
    }

    const startNewTrack = () => {
      if (!this.ctx || !this.trackFadeBus) return;
      this.clearScheduler();
      this.currentTrack = track;
      this.stepIndex = 0;
      this.nextStepTime = this.ctx.currentTime + 0.06;
      this.isPlaying = true;

      const now = this.ctx.currentTime;
      this.trackFadeBus.gain.cancelScheduledValues(now);
      this.trackFadeBus.gain.setValueAtTime(0.001, now);
      this.trackFadeBus.gain.linearRampToValueAtTime(1.0, now + 0.55);

      this.schedulerTick();
      this.timerId = window.setInterval(() => this.schedulerTick(), LOOKAHEAD_MS);
    };

    if (this.isPlaying && this.currentTrack !== track) {
      // Fade current track out cleanly before bringing in the new track
      const now = this.ctx.currentTime;
      this.trackFadeBus.gain.cancelScheduledValues(now);
      this.trackFadeBus.gain.setTargetAtTime(0.0001, now, 0.09);
      this.crossfadeTimeoutId = window.setTimeout(() => {
        this.crossfadeTimeoutId = null;
        if (this.pendingTrack === track) {
          startNewTrack();
        }
      }, 280);
    } else {
      startNewTrack();
    }
  }

  public stop(fade = true): void {
    if (this.crossfadeTimeoutId !== null) {
      window.clearTimeout(this.crossfadeTimeoutId);
      this.crossfadeTimeoutId = null;
    }
    this.isPlaying = false;
    this.clearScheduler();
    if (this.ctx && this.trackFadeBus) {
      const now = this.ctx.currentTime;
      this.trackFadeBus.gain.cancelScheduledValues(now);
      if (fade) {
        this.trackFadeBus.gain.setTargetAtTime(0.0001, now, 0.08);
      } else {
        this.trackFadeBus.gain.setValueAtTime(0.0001, now);
      }
    }
  }

  /** Temporarily ducks BGM during huge goal roars or ult impacts so SFX punch cleanly. */
  public duck(level = 0.42, holdSeconds = 1.6): void {
    if (!this.ctx || !this.duckBus) return;
    const now = this.ctx.currentTime;
    this.duckBus.gain.cancelScheduledValues(now);
    this.duckBus.gain.setTargetAtTime(level, now, 0.04);
    this.duckBus.gain.setTargetAtTime(1.0, now + holdSeconds, 0.35);
  }

  private clearScheduler(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private schedulerTick(): void {
    if (!this.ctx || !this.isPlaying || this.currentTrack === "none") return;
    if (this.ctx.state !== "running") {
      // Keep nextStepTime synced when resuming after tab switch so notes never burst
      this.nextStepTime = this.ctx.currentTime + 0.06;
      return;
    }

    const spec = TRACK_SPECS[this.currentTrack];
    const stepDur = 60 / spec.bpm / 4; // 16th-note duration

    // Guard against huge catch-up bursts if browser throttled timers
    if (this.nextStepTime < this.ctx.currentTime - 0.25) {
      this.nextStepTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextStepTime < this.ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      this.scheduleStep(this.currentTrack, this.stepIndex, this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.stepIndex = (this.stepIndex + 1) % spec.totalSteps;
    }
  }

  private scheduleStep(
    track: Exclude<BgmTrack, "none">,
    step: number,
    time: number,
    stepDur: number
  ): void {
    const bar = Math.floor(step / 16);
    const beatStep = step % 16;

    if (track === "start") {
      this.scheduleStartStep(bar, beatStep, time, stepDur);
    } else if (track === "lobby") {
      this.scheduleLobbyStep(bar, beatStep, time, stepDur);
    } else {
      this.scheduleMatchStep(bar, beatStep, time, stepDur);
    }
  }

  // --------------------------------------------------------------------------
  // TRACK 1: START MENU ("EGO AWAKENING")
  // --------------------------------------------------------------------------
  private scheduleStartStep(
    bar: number,
    s: number,
    time: number,
    stepDur: number
  ): void {
    const root = START_BASS_ROOTS[bar];

    // Warm cinematic pad swell at the start of every 2-bar chord change
    if (s === 0 && bar % 2 === 0) {
      this.playPadChord(START_CHORDS[bar], time, stepDur * 31.5, 0.13, 1150);
    } else if (s === 0 && bar === 7) {
      // Bar 7 harmonic tension shift (A7b9 -> A7)
      this.playPadChord(START_CHORDS[7], time, stepDur * 15.5, 0.11, 1300);
    }

    // Deep pulsing sub-bass heartbeat on 8th notes
    if (s % 2 === 0) {
      const accent = s === 0 || s === 8 ? 0.25 : 0.16;
      this.playBassNote(root, time, stepDur * 1.7, accent, 380, "triangle");
    }

    // Echoing crystalline Metavision arpeggio (every 8th note)
    if (s % 2 === 0) {
      const arp = START_ARP_PATTERNS[bar];
      const note = arp[(s / 2) % arp.length];
      this.playPluck(note, time, stepDur * 1.8, 0.085, 2200, true);
    }

    // Subtle dramatic low kick pulse (deep stadium anticipation)
    if (s === 0 || (bar >= 4 && s === 10)) {
      this.playKick(time, bar >= 4 ? 0.32 : 0.24, 92);
    }

    // Delicate high-hat shimmer on second half of loop (bars 4..7)
    if (bar >= 4 && s % 4 === 2) {
      this.playHiHat(time, 0.04, 0.045);
    }
  }

  // --------------------------------------------------------------------------
  // TRACK 2: LOBBY ("BLUE LOCK FACILITY")
  // --------------------------------------------------------------------------
  private scheduleLobbyStep(
    bar: number,
    s: number,
    time: number,
    stepDur: number
  ): void {
    const root = LOBBY_BASS_ROOTS[bar];
    const chord = LOBBY_CHORDS[bar];

    // Sleek warm chord bed on bar downbeat + syncopated mid-bar stab
    if (s === 0) {
      this.playPadChord(chord, time, stepDur * 15.2, 0.09, 1500);
    }
    if (s === 6 || s === 14) {
      this.playChordStab(chord, time, stepDur * 1.6, 0.065, 1900);
    }

    // Groovy syncopated electro bassline
    if (s === 0 || s === 3 || s === 6 || s === 8 || s === 10 || s === 14) {
      const bassNote =
        s === 14 ? root + 12 : s === 10 ? root + 7 : root;
      const dur = s === 0 || s === 8 ? stepDur * 2.1 : stepDur * 1.3;
      this.playBassNote(bassNote, time, dur, 0.26, 780, "sawtooth");
    }

    // Crisp 4-on-the-floor kick + snappy snare on 4 & 12
    if (s === 0 || s === 4 || s === 8 || s === 12) {
      this.playKick(time, 0.36, 128);
    }
    if (s === 4 || s === 12) {
      this.playSnare(time, 0.16);
    }

    // Shuffling 16th hi-hats with velocity groove
    if (s % 2 === 0) {
      this.playHiHat(time, s % 4 === 2 ? 0.085 : 0.038, s % 4 === 2 ? 0.07 : 0.03);
    } else if (s === 7 || s === 15) {
      this.playHiHat(time, 0.045, 0.025);
    }

    // Glassy Blue Lock melody hook
    const melNote = LOBBY_MELODY_A[bar]?.[s];
    if (melNote !== null && melNote !== undefined) {
      this.playPluck(melNote, time, stepDur * 2.6, 0.105, 2800, true);
    }
  }

  // --------------------------------------------------------------------------
  // TRACK 3: LIVE MATCH ("EGOIST OVERDRIVE")
  // --------------------------------------------------------------------------
  private scheduleMatchStep(
    bar: number,
    s: number,
    time: number,
    stepDur: number
  ): void {
    const root = MATCH_BASS_ROOTS[bar];
    const chord = MATCH_CHORDS[bar];

    // Driving 16th-note anime battle bassline (alternating octave pump!)
    const octaveLift = s % 4 === 2 ? 12 : 0;
    const bassVol = s % 4 === 0 ? 0.29 : 0.21;
    this.playBassNote(root + octaveLift, time, stepDur * 0.88, bassVol, 960, "sawtooth");

    // Stadium anthem power-chord synth stabs
    if (s === 0 || s === 6 || s === 12) {
      const stabLen = s === 0 ? stepDur * 3.6 : stepDur * 2.0;
      this.playChordStab(chord, time, stabLen, 0.095, 2400);
    }

    // Punchy driving drum kit + bar-7 fill
    if (s === 0 || s === 4 || s === 8 || s === 12 || (bar % 2 === 1 && s === 10)) {
      this.playKick(time, 0.44, 148);
    }
    if (s === 4 || s === 12) {
      this.playSnare(time, 0.25);
    }
    // High-energy snare fill at end of 8-bar phrase
    if (bar === 7 && (s === 13 || s === 14 || s === 15)) {
      this.playSnare(time, 0.18 + (s - 13) * 0.04);
    }

    // Relentless 16th-note hi-hats
    const openHat = s === 2 || s === 6 || s === 10 || s === 14;
    this.playHiHat(time, openHat ? 0.09 : 0.04, openHat ? 0.075 : 0.028);

    // Soaring electric anime lead synth riff
    const leadNote = MATCH_LEAD[bar]?.[s];
    if (leadNote !== null && leadNote !== undefined) {
      this.playLead(leadNote, time, stepDur * 2.1, 0.115);
    }
  }

  // ==========================================================================
  // SYNTHESIS INSTRUMENTS (Warm, filtered, studio-balanced)
  // ==========================================================================
  private playBassNote(
    midi: number,
    time: number,
    dur: number,
    volume: number,
    cutoffHz: number,
    wave: OscillatorType
  ): void {
    if (!this.ctx || !this.trackFadeBus) return;
    const ctx = this.ctx;
    const freq = midiToHz(midi);

    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = wave;
    sub.type = "sine";
    osc.frequency.setValueAtTime(freq, time);
    sub.frequency.setValueAtTime(freq, time);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoffHz * 1.6, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(160, cutoffHz * 0.55), time + dur);
    filter.Q.setValueAtTime(1.8, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.55, time);

    osc.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.trackFadeBus);

    osc.onended = () => {
      osc.disconnect();
      sub.disconnect();
      subGain.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.02);
    sub.stop(time + dur + 0.02);
  }

  private playPadChord(
    notes: number[],
    time: number,
    dur: number,
    volume: number,
    cutoffHz: number
  ): void {
    if (!this.ctx || !this.trackFadeBus) return;
    const ctx = this.ctx;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoffHz * 0.65, time);
    filter.frequency.linearRampToValueAtTime(cutoffHz, time + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(cutoffHz * 0.72, time + dur);
    filter.Q.setValueAtTime(0.8, time);

    const gain = ctx.createGain();
    const perVoice = volume / Math.max(1, notes.length * 0.65);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(perVoice, time + Math.min(0.45, dur * 0.25));
    gain.gain.setValueAtTime(perVoice, time + Math.max(0.1, dur - 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0006, time + dur);

    filter.connect(gain);
    gain.connect(this.trackFadeBus);

    notes.forEach((midi, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
      osc.frequency.setValueAtTime(midiToHz(midi), time);
      osc.detune.setValueAtTime(idx % 2 === 0 ? -7 : 7, time);
      osc.connect(filter);
      osc.onended = () => {
        osc.disconnect();
        if (idx === notes.length - 1) {
          filter.disconnect();
          gain.disconnect();
        }
      };
      osc.start(time);
      osc.stop(time + dur + 0.04);
    });
  }

  private playChordStab(
    notes: number[],
    time: number,
    dur: number,
    volume: number,
    cutoffHz: number
  ): void {
    if (!this.ctx || !this.trackFadeBus) return;
    const ctx = this.ctx;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoffHz, time);
    filter.frequency.exponentialRampToValueAtTime(520, time + dur);
    filter.Q.setValueAtTime(1.2, time);

    const gain = ctx.createGain();
    const perVoice = volume / Math.max(1, notes.length * 0.65);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(perVoice, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    filter.connect(gain);
    gain.connect(this.trackFadeBus);

    notes.forEach((midi, idx) => {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(midiToHz(midi), time);
      osc.detune.setValueAtTime((idx - 1.5) * 6, time);
      osc.connect(filter);
      osc.onended = () => {
        osc.disconnect();
        if (idx === notes.length - 1) {
          filter.disconnect();
          gain.disconnect();
        }
      };
      osc.start(time);
      osc.stop(time + dur + 0.03);
    });
  }

  private playPluck(
    midi: number,
    time: number,
    dur: number,
    volume: number,
    cutoffHz: number,
    sendDelay = false
  ): void {
    if (!this.ctx || !this.trackFadeBus) return;
    const ctx = this.ctx;

    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(midiToHz(midi), time);

    const overtone = ctx.createOscillator();
    overtone.type = "sawtooth";
    overtone.frequency.setValueAtTime(midiToHz(midi), time);
    overtone.detune.setValueAtTime(6, time);

    const overGain = ctx.createGain();
    overGain.gain.setValueAtTime(0.32, time);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoffHz, time);
    filter.frequency.exponentialRampToValueAtTime(480, time + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0007, time + dur);

    osc.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.trackFadeBus);
    if (sendDelay && this.delayInput) {
      gain.connect(this.delayInput);
    }

    osc.onended = () => {
      osc.disconnect();
      overtone.disconnect();
      overGain.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    osc.start(time);
    overtone.start(time);
    osc.stop(time + dur + 0.02);
    overtone.stop(time + dur + 0.02);
  }

  private playLead(
    midi: number,
    time: number,
    dur: number,
    volume: number
  ): void {
    if (!this.ctx || !this.trackFadeBus) return;
    const ctx = this.ctx;
    const freq = midiToHz(midi);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = "sawtooth";
    osc2.type = "sawtooth";
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq, time);
    osc1.detune.setValueAtTime(-9, time);
    osc2.detune.setValueAtTime(9, time);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(3400, time);
    filter.frequency.exponentialRampToValueAtTime(1400, time + dur);
    filter.Q.setValueAtTime(2.2, time);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.014);
    gain.gain.setValueAtTime(volume * 0.85, time + dur * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.trackFadeBus);
    if (this.delayInput) {
      gain.connect(this.delayInput);
    }

    osc1.onended = () => {
      osc1.disconnect();
      osc2.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.03);
    osc2.stop(time + dur + 0.03);
  }

  private playKick(time: number, volume: number, startHz: number): void {
    if (!this.ctx || !this.trackFadeBus) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(startHz, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    osc.connect(gain);
    gain.connect(this.trackFadeBus);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(time);
    osc.stop(time + 0.2);
  }

  private playSnare(time: number, volume: number): void {
    if (!this.ctx || !this.trackFadeBus || !this.noiseBuffer) return;
    const ctx = this.ctx;

    // Noise snap
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(1400, time);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(volume, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(this.trackFadeBus);

    // Body punch
    const body = ctx.createOscillator();
    body.type = "triangle";
    body.frequency.setValueAtTime(195, time);
    body.frequency.exponentialRampToValueAtTime(110, time + 0.065);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(volume * 0.55, time);
    bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
    body.connect(bGain);
    bGain.connect(this.trackFadeBus);

    noise.onended = () => {
      noise.disconnect();
      hp.disconnect();
      nGain.disconnect();
    };
    body.onended = () => {
      body.disconnect();
      bGain.disconnect();
    };

    noise.start(time);
    noise.stop(time + 0.15);
    body.start(time);
    body.stop(time + 0.09);
  }

  private playHiHat(time: number, volume: number, dur: number): void {
    if (!this.ctx || !this.trackFadeBus || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(7200, time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + dur);
    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.trackFadeBus);
    src.onended = () => {
      src.disconnect();
      hp.disconnect();
      gain.disconnect();
    };
    src.start(time);
    src.stop(time + dur + 0.015);
  }
}
