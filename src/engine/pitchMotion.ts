/**
 * Pure, decoupled 2D pitch motion, curved shot trajectory, hit-stop,
 * damped impact shake, particle burst pool, and 22-player label de-overlap engine.
 *
 * Designed for 60fps zero-GC-per-frame rendering:
 * - All animation state updates via delta-time (`dt` in seconds).
 * - Fixed-capacity pre-allocated buffers for ball trail and impact sparks.
 * - Zero React or DOM dependencies.
 */

export interface PitchNodeInput {
  id: string;
  x: number; // 0..100 pitch percentage
  y: number; // 0..100 pitch percentage
}

export interface PitchNodePosition {
  id: string;
  x: number;
  y: number;
}

/**
 * Deterministically separates closely overlapping 22-player pitch tokens (especially
 * where mirrored away defenders/midfielders collide with home attackers near the box)
 * while clamping every token cleanly inside playable touchlines.
 */
export function computeDeoverlappedPositions(
  nodes: PitchNodeInput[],
  options?: {
    minDistX?: number;
    minDistY?: number;
    iterations?: number;
    bounds?: { minX: number; maxX: number; minY: number; maxY: number };
  }
): Record<string, PitchNodePosition> {
  const minDistX = options?.minDistX ?? 8.2;
  const minDistY = options?.minDistY ?? 12.2;
  const iterations = options?.iterations ?? 10;
  const bounds = options?.bounds ?? {
    minX: 5.5,
    maxX: 94.5,
    minY: 13.5,
    maxY: 89.5,
  };

  const pts = nodes.map((n) => ({
    id: n.id,
    x: Math.max(bounds.minX, Math.min(bounds.maxX, n.x)),
    y: Math.max(bounds.minY, Math.min(bounds.maxY, n.y)),
  }));

  for (let iter = 0; iter < iterations; iter++) {
    let moved = false;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i];
        const b = pts[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;

        // Normalize into elliptical label-box space (labels are wider horizontally & taller vertically with name pills)
        const nx = dx / minDistX;
        const ny = dy / minDistY;
        const distSq = nx * nx + ny * ny;

        if (distSq < 1.0) {
          moved = true;
          const dist = Math.sqrt(distSq);
          let ux: number;
          let uy: number;
          if (dist < 1e-4) {
            // Deterministic tie-breaker when two tokens share exact coordinates
            const angle = ((i * 7 + j * 13) % 8) * (Math.PI / 4) + 0.35;
            ux = Math.cos(angle);
            uy = Math.sin(angle);
          } else {
            ux = nx / dist;
            uy = ny / dist;
          }

          const overlap = (1.0 - dist) * 0.52;
          const pushX = ux * overlap * minDistX;
          const pushY = uy * overlap * minDistY;

          a.x = Math.max(bounds.minX, Math.min(bounds.maxX, a.x - pushX));
          a.y = Math.max(bounds.minY, Math.min(bounds.maxY, a.y - pushY));
          b.x = Math.max(bounds.minX, Math.min(bounds.maxX, b.x + pushX));
          b.y = Math.max(bounds.minY, Math.min(bounds.maxY, b.y + pushY));
        }
      }
    }
    if (!moved) break;
  }

  const out: Record<string, PitchNodePosition> = {};
  for (const p of pts) {
    out[p.id] = p;
  }
  return out;
}

export interface TrailPoint {
  x: number;
  y: number;
  alpha: number;
  radius: number;
}

export interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

export interface ShotFxCommand {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  /** Signed perpendicular curve bend in pitch-% units */
  curveBend: number;
  duration: number;
  color: string;
  impactIntensity: number; // 0.4 (normal) .. 1.0 (goal/flow/lockdown)
  hitStopDuration: number; // seconds, e.g. 0.075
}

export interface PitchFxState {
  active: boolean;
  flightActive: boolean;
  impactTriggered: boolean;
  elapsed: number;
  duration: number;
  hitStopRemaining: number;

  // Ball quadratic bezier control points (0..100 pitch %)
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;

  // Live ball coords (0..100 pitch %)
  ballX: number;
  ballY: number;
  ballScale: number;

  // Visual style
  color: string;
  impactIntensity: number;

  // Impact shockwave ring
  ringAlpha: number;
  ringRadius: number;
  ringX: number;
  ringY: number;

  // Screen shake (in px offsets)
  shakeTime: number;
  shakeDuration: number;
  shakeAmplitude: number;
  shakeX: number;
  shakeY: number;

  // Pre-allocated pools (zero GC per frame)
  trail: TrailPoint[];
  trailCount: number;
  sparks: SparkParticle[];
}

export const MAX_TRAIL_POINTS = 26;
export const MAX_SPARKS = 32;

export function createPitchFxState(initialX = 52, initialY = 50): PitchFxState {
  const trail: TrailPoint[] = [];
  for (let i = 0; i < MAX_TRAIL_POINTS; i++) {
    trail.push({ x: initialX, y: initialY, alpha: 0, radius: 0 });
  }
  const sparks: SparkParticle[] = [];
  for (let i = 0; i < MAX_SPARKS; i++) {
    sparks.push({
      active: false,
      x: initialX,
      y: initialY,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 2,
    });
  }

  return {
    active: false,
    flightActive: false,
    impactTriggered: false,
    elapsed: 0,
    duration: 0.42,
    hitStopRemaining: 0,
    startX: initialX,
    startY: initialY,
    ctrlX: initialX,
    ctrlY: initialY,
    endX: initialX,
    endY: initialY,
    ballX: initialX,
    ballY: initialY,
    ballScale: 1,
    color: "#00D1FF",
    impactIntensity: 0.6,
    ringAlpha: 0,
    ringRadius: 0,
    ringX: initialX,
    ringY: initialY,
    shakeTime: 0,
    shakeDuration: 0.32,
    shakeAmplitude: 0,
    shakeX: 0,
    shakeY: 0,
    trail,
    trailCount: 0,
    sparks,
  };
}

/** Mutates `fx` in place to start a curved shot/block animation with zero object allocation. */
export function triggerShotFx(fx: PitchFxState, cmd: ShotFxCommand): void {
  const midX = (cmd.startX + cmd.endX) * 0.5;
  const midY = (cmd.startY + cmd.endY) * 0.5;
  const dx = cmd.endX - cmd.startX;
  const dy = cmd.endY - cmd.startY;
  const len = Math.hypot(dx, dy) || 1;
  // Unit perpendicular vector for curved football swerve
  const perpX = -dy / len;
  const perpY = dx / len;

  fx.active = true;
  fx.flightActive = true;
  fx.impactTriggered = false;
  fx.elapsed = 0;
  fx.duration = Math.max(0.14, cmd.duration);
  fx.hitStopRemaining = Math.max(0, cmd.hitStopDuration);

  fx.startX = cmd.startX;
  fx.startY = cmd.startY;
  fx.ctrlX = Math.max(4, Math.min(96, midX + perpX * cmd.curveBend));
  fx.ctrlY = Math.max(6, Math.min(94, midY + perpY * cmd.curveBend));
  fx.endX = cmd.endX;
  fx.endY = cmd.endY;

  fx.ballX = cmd.startX;
  fx.ballY = cmd.startY;
  fx.ballScale = 1.0;

  fx.color = cmd.color;
  fx.impactIntensity = Math.max(0.2, Math.min(1.2, cmd.impactIntensity));
  fx.ringAlpha = 0;
  fx.ringRadius = 0;
  fx.shakeTime = 0;
  fx.shakeAmplitude = 0;
  fx.shakeX = 0;
  fx.shakeY = 0;
  fx.trailCount = 0;

  for (let i = 0; i < MAX_TRAIL_POINTS; i++) {
    fx.trail[i].alpha = 0;
  }
  for (let i = 0; i < MAX_SPARKS; i++) {
    fx.sparks[i].active = false;
  }
}

function spawnImpactSparks(fx: PitchFxState): void {
  const count = Math.min(MAX_SPARKS, Math.round(14 + fx.impactIntensity * 16));
  // Deterministic golden-angle radial distribution (zero Math.random allocations, crisp manga burst)
  for (let i = 0; i < count; i++) {
    const s = fx.sparks[i];
    const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.14;
    const speed = (14 + ((i * 19) % 24)) * (0.75 + fx.impactIntensity * 0.55);
    s.active = true;
    s.x = fx.endX;
    s.y = fx.endY;
    s.vx = Math.cos(angle) * speed;
    s.vy = Math.sin(angle) * speed * 1.45; // Aspect compensation for 16:9 / 21:10 pitch %
    s.life = 0;
    s.maxLife = 0.28 + ((i * 7) % 10) * 0.024;
    s.size = 1.8 + (i % 3) * 1.1;
  }
}

/**
 * Advances the pitch FX simulation by `rawDt` seconds (clamped to <= 0.05s for stability).
 * Returns `true` while any visual FX remains active; `false` when settled (allowing rAF to sleep).
 */
export function stepPitchFx(fx: PitchFxState, rawDt: number): boolean {
  if (!fx.active) return false;
  const dt = Math.max(0, Math.min(rawDt, 0.05));

  // 1. Fade existing trail points smoothly
  let anyTrail = false;
  for (let i = 0; i < fx.trailCount; i++) {
    const tp = fx.trail[i];
    tp.alpha = Math.max(0, tp.alpha - dt * 2.4);
    if (tp.alpha > 0.01) anyTrail = true;
  }

  // 2. Curved Bezier ball flight
  if (fx.flightActive) {
    fx.elapsed += dt;
    const rawT = Math.min(1, fx.elapsed / fx.duration);
    // Ease-out cubic with slight acceleration kick at launch
    const t = 1 - Math.pow(1 - rawT, 2.35);
    const inv = 1 - t;

    fx.ballX = inv * inv * fx.startX + 2 * inv * t * fx.ctrlX + t * t * fx.endX;
    fx.ballY = inv * inv * fx.startY + 2 * inv * t * fx.ctrlY + t * t * fx.endY;
    // Slight arc lift scale (ball rises mid-flight then slams into target)
    fx.ballScale = 1.0 + Math.sin(rawT * Math.PI) * 0.36;

    // Shift trail ring buffer (pre-allocated in-place, zero allocations)
    const nextCount = Math.min(MAX_TRAIL_POINTS, fx.trailCount + 1);
    for (let i = nextCount - 1; i > 0; i--) {
      const dst = fx.trail[i];
      const src = fx.trail[i - 1];
      dst.x = src.x;
      dst.y = src.y;
      dst.alpha = src.alpha;
      dst.radius = src.radius;
    }
    fx.trail[0].x = fx.ballX;
    fx.trail[0].y = fx.ballY;
    fx.trail[0].alpha = 0.95;
    fx.trail[0].radius = 4.6 + fx.impactIntensity * 2.4;
    fx.trailCount = nextCount;
    anyTrail = true;

    if (rawT >= 1) {
      fx.flightActive = false;
      fx.ballX = fx.endX;
      fx.ballY = fx.endY;
      fx.ballScale = 1.25;
      fx.impactTriggered = true;
      fx.ringX = fx.endX;
      fx.ringY = fx.endY;
      fx.ringAlpha = 0.95;
      fx.ringRadius = 1.2;
      fx.shakeTime = 0;
      fx.shakeDuration = 0.28 + fx.impactIntensity * 0.12;
      fx.shakeAmplitude = 3.5 + fx.impactIntensity * 6.5;
      spawnImpactSparks(fx);
    }
  } else if (fx.hitStopRemaining > 0) {
    // 3. Hit-stop freeze frame right on impact (ball & ring freeze momentarily while shake kicks in)
    fx.hitStopRemaining = Math.max(0, fx.hitStopRemaining - dt);
    fx.ballScale = 1.28;
    fx.shakeX = (fx.hitStopRemaining > 0.035 ? 1 : -1) * fx.shakeAmplitude * 0.7;
    fx.shakeY = (fx.hitStopRemaining > 0.035 ? -0.6 : 0.6) * fx.shakeAmplitude * 0.5;
    return true;
  }

  // 4. Post-impact shockwave ring + damped spring shake + spark burst
  if (fx.impactTriggered) {
    fx.ballScale += (1.0 - fx.ballScale) * Math.min(1, dt * 14);

    if (fx.ringAlpha > 0) {
      fx.ringRadius += dt * (26 + fx.impactIntensity * 18);
      fx.ringAlpha = Math.max(0, fx.ringAlpha - dt * 2.35);
    }

    if (fx.shakeTime < fx.shakeDuration) {
      fx.shakeTime += dt;
      const p = Math.min(1, fx.shakeTime / fx.shakeDuration);
      const decay = Math.pow(1 - p, 2.0) * fx.shakeAmplitude;
      fx.shakeX = Math.sin(fx.shakeTime * 68) * decay;
      fx.shakeY = Math.cos(fx.shakeTime * 54) * decay * 0.65;
    } else {
      fx.shakeX = 0;
      fx.shakeY = 0;
    }
  }

  let anySparks = false;
  for (let i = 0; i < MAX_SPARKS; i++) {
    const s = fx.sparks[i];
    if (!s.active) continue;
    s.life += dt;
    if (s.life >= s.maxLife) {
      s.active = false;
      continue;
    }
    const drag = Math.max(0, 1 - dt * 4.2);
    s.vx *= drag;
    s.vy *= drag;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    anySparks = true;
  }

  const stillActive =
    fx.flightActive ||
    fx.hitStopRemaining > 0 ||
    fx.ringAlpha > 0.01 ||
    fx.shakeTime < fx.shakeDuration ||
    anyTrail ||
    anySparks;

  if (!stillActive) {
    fx.active = false;
    fx.shakeX = 0;
    fx.shakeY = 0;
    fx.ballScale = 1;
  }

  return fx.active;
}
