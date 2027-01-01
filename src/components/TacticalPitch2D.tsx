"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type {
  MatchState,
  PassTargetEvaluation,
  SelectableOption,
} from "@/engine/matchEngine";
import {
  computeDeoverlappedPositions,
  createPitchFxState,
  MAX_SPARKS,
  stepPitchFx,
  triggerShotFx,
  type ShotFxCommand,
} from "@/engine/pitchMotion";
import type { GameSpeed } from "@/engine/ultPresentation";

export interface TriggeredShotFx extends ShotFxCommand {
  id: number;
}

interface TacticalPitch2DProps {
  match: MatchState;
  options: SelectableOption[];
  selectedSlots: number[];
  flowArmed: boolean;
  lockedInput: boolean;
  passMode?: boolean;
  passUltActive?: boolean;
  passTargets?: PassTargetEvaluation[];
  shotFx?: TriggeredShotFx | null;
  animatedPositions?: Pick<MatchState, "homeActors" | "awayActors"> | null;
  movementDurationMs?: number;
  gameSpeed?: GameSpeed;
  onSelectPlayer: (slotIndex: number) => void;
}

export default function TacticalPitch2D({
  match,
  options,
  selectedSlots,
  flowArmed,
  lockedInput,
  passMode = false,
  passUltActive = false,
  passTargets = [],
  shotFx,
  animatedPositions,
  movementDurationMs,
  gameSpeed = 1,
  onSelectPlayer,
}: TacticalPitch2DProps) {
  const homeMoveMs = movementDurationMs ?? Math.round(350 / gameSpeed);
  const awayMoveMs = movementDurationMs ?? Math.round(500 / gameSpeed);
  const ballMoveMs = Math.round(320 / gameSpeed);
  const homeActors = animatedPositions?.homeActors ?? match.homeActors;
  const awayActors = animatedPositions?.awayActors ?? match.awayActors;
  const optionBySlot = new Map(options.map((o) => [o.actor.slotIndex, o]));
  const passEvalBySlot = new Map(passTargets.map((p) => [p.targetSlot, p]));
  const isAttack = match.phase === "ATTACK";

  // Top 5 recommended Ult-ready players get bright pulse rings
  const highlightedSlots = new Set(
    options
      .filter((o) => o.ultReady)
      .slice(0, 5)
      .map((o) => o.actor.slotIndex)
  );

  // De-overlap all 22 LIVE player coordinates (kickoff at 50,50; Dribble / Dribble Ult surges toward PA!)
  const resolvedPositions = useMemo(() => {
    const nodes = [
      ...homeActors.map((actor) => ({
        id: `home-${actor.slotIndex}`,
        x: actor.pitchX,
        y: actor.pitchY,
      })),
      ...awayActors.map((actor) => ({
        id: `away-${actor.slotIndex}`,
        x: actor.pitchX,
        y: actor.pitchY,
      })),
    ];
    return computeDeoverlappedPositions(nodes);
  }, [homeActors, awayActors]);
  const carrierPosition = resolvedPositions[
    isAttack
      ? `home-${match.ballCarrierSlot}`
      : `away-${match.awayBallCarrierSlot}`
  ];
  const kickoffCarrierPosition = useMemo(() => {
    if (!match.isKickoffPass) return undefined;
    const kickoffPositions = computeDeoverlappedPositions([
      ...match.homeActors.map((actor) => ({
        id: `home-${actor.slotIndex}`,
        x: actor.pitchX,
        y: actor.pitchY,
      })),
      ...match.awayActors.map((actor) => ({
        id: `away-${actor.slotIndex}`,
        x: actor.pitchX,
        y: actor.pitchY,
      })),
    ]);
    return kickoffPositions[
      isAttack
        ? `home-${match.ballCarrierSlot}`
        : `away-${match.awayBallCarrierSlot}`
    ];
  }, [
    isAttack,
    match.awayActors,
    match.awayBallCarrierSlot,
    match.ballCarrierSlot,
    match.homeActors,
    match.isKickoffPass,
  ]);
  const ballCarrierPosition = match.isKickoffPass
    ? kickoffCarrierPosition
    : carrierPosition;
  const anchorBallToCarrier =
    !match.isFinished &&
    !match.isHalftime &&
    Boolean(ballCarrierPosition);
  const displayedBallX = anchorBallToCarrier && ballCarrierPosition
    ? ballCarrierPosition.x
    : match.ballX;
  const displayedBallY = anchorBallToCarrier && ballCarrierPosition
    ? ballCarrierPosition.y
    : match.ballY;

  // Canvas2D dt-driven FX layer
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxRef = useRef(createPitchFxState(match.ballX, match.ballY));
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number>(0);
  const lastFxIdRef = useRef<number>(-1);
  const [fxActive, setFxActive] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!shotFx || shotFx.id === lastFxIdRef.current) return;
    lastFxIdRef.current = shotFx.id;

    const fx = fxRef.current;
    triggerShotFx(fx, shotFx);
    setFxActive(true);

    const drawFrame = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const cw = canvas.width;
      const ch = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      ctx.clearRect(0, 0, cw, ch);

      if (container) {
        if (Math.abs(fx.shakeX) > 0.05 || Math.abs(fx.shakeY) > 0.05) {
          container.style.transform = `translate3d(${fx.shakeX.toFixed(2)}px, ${fx.shakeY.toFixed(2)}px, 0)`;
        } else {
          container.style.transform = "";
        }
      }

      if (fx.trailCount > 1) {
        ctx.save();
        ctx.lineCap = "round";
        for (let i = fx.trailCount - 1; i >= 1; i--) {
          const p0 = fx.trail[i];
          const p1 = fx.trail[i - 1];
          if (p0.alpha <= 0.02) continue;
          const x0 = (p0.x / 100) * cw;
          const y0 = (p0.y / 100) * ch;
          const x1 = (p1.x / 100) * cw;
          const y1 = (p1.y / 100) * ch;
          const taper = 1 - i / fx.trailCount;

          ctx.strokeStyle = fx.color;
          ctx.globalAlpha = p0.alpha * 0.72 * taper;
          ctx.lineWidth = Math.max(1.5, p0.radius * 1.45 * taper * dpr);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();

          ctx.strokeStyle = "#F5F5F5";
          ctx.globalAlpha = p0.alpha * 0.5 * taper;
          ctx.lineWidth = Math.max(0.8, p0.radius * 0.45 * taper * dpr);
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (fx.ringAlpha > 0.01) {
        const rx = (fx.ringX / 100) * cw;
        const ry = (fx.ringY / 100) * ch;
        const rad = (fx.ringRadius / 100) * cw * 0.55;

        ctx.save();
        ctx.strokeStyle = fx.color;
        ctx.globalAlpha = fx.ringAlpha * 0.9;
        ctx.lineWidth = Math.max(2, 3.6 * dpr * fx.ringAlpha);
        ctx.beginPath();
        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = "#FFFFFF";
        ctx.globalAlpha = fx.ringAlpha * 0.55;
        ctx.lineWidth = Math.max(1, 1.8 * dpr * fx.ringAlpha);
        ctx.beginPath();
        ctx.arc(rx, ry, rad * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      for (let i = 0; i < MAX_SPARKS; i++) {
        const s = fx.sparks[i];
        if (!s.active) continue;
        const lifeT = Math.max(0, 1 - s.life / s.maxLife);
        const sx = (s.x / 100) * cw;
        const sy = (s.y / 100) * ch;
        const tailX = sx - s.vx * 0.025 * (cw / 100);
        const tailY = sy - s.vy * 0.025 * (ch / 100);

        ctx.strokeStyle = i % 3 === 0 ? "#FFFFFF" : fx.color;
        ctx.globalAlpha = lifeT * 0.95;
        ctx.lineWidth = s.size * dpr * lifeT;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
      ctx.restore();

      const bx = (fx.ballX / 100) * cw;
      const by = (fx.ballY / 100) * ch;
      const r = 8.5 * dpr * fx.ballScale;

      ctx.save();
      ctx.shadowColor = fx.color;
      ctx.shadowBlur = 18 * dpr;
      ctx.fillStyle = "#F5F5F5";
      ctx.strokeStyle = fx.color;
      ctx.lineWidth = 2.2 * dpr;
      ctx.beginPath();
      ctx.arc(bx, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#050507";
      ctx.beginPath();
      ctx.arc(bx, by, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const tick = (ts: number) => {
      if (lastTsRef.current === 0) lastTsRef.current = ts;
      const dt = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;

      const keepGoing = stepPitchFx(fx, dt);
      drawFrame();

      if (keepGoing) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
        lastTsRef.current = 0;
        const container = containerRef.current;
        if (container) container.style.transform = "";
        const canvas = canvasRef.current;
        if (canvas) {
          canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
        }
        setFxActive(false);
      }
    };

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }
    lastTsRef.current = 0;
    rafRef.current = window.requestAnimationFrame(tick);
  }, [shotFx]);

  useEffect(() => {
    const container = containerRef.current;
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (container) container.style.transform = "";
    };
  }, []);

  // Build combo passing-lane segments (#1 -> #2 -> #3)
  const comboSegments = useMemo(() => {
    const segs: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (let i = 0; i < selectedSlots.length - 1; i++) {
      const a = resolvedPositions[`home-${selectedSlots[i]}`];
      const b = resolvedPositions[`home-${selectedSlots[i + 1]}`];
      if (a && b) {
        segs.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y });
      }
    }
    return segs;
  }, [selectedSlots, resolvedPositions]);

  return (
    <div
      ref={containerRef}
      className="landscape-pitch relative w-full aspect-[4/3] sm:aspect-[16/9] md:aspect-[21/10] min-h-[260px] sm:min-h-[340px] border border-manga-white/25 overflow-hidden select-none will-change-transform touch-manipulation"
      style={{
        background:
          "radial-gradient(ellipse 70% 80% at 50% 50%, #091d26 0%, #050a0f 65%, #040508 100%)",
      }}
    >
      {/* Tactical Metavision Grid & Pitch Lines */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="pitch-grid"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 10 0 L 0 0 0 10"
              fill="none"
              stroke="rgba(0,209,255,0.08)"
              strokeWidth="0.25"
            />
          </pattern>
        </defs>

        <rect width="100" height="100" fill="url(#pitch-grid)" />

        <rect
          x="2"
          y="3"
          width="96"
          height="94"
          fill="none"
          stroke="rgba(245,245,245,0.28)"
          strokeWidth="0.45"
        />
        <line
          x1="50"
          y1="3"
          x2="50"
          y2="97"
          stroke="rgba(0,209,255,0.38)"
          strokeWidth="0.4"
        />
        <circle
          cx="50"
          cy="50"
          r="13"
          fill="none"
          stroke="rgba(0,209,255,0.38)"
          strokeWidth="0.4"
        />

        <rect
          x="2"
          y="22"
          width="15"
          height="56"
          fill={isAttack ? "none" : "rgba(255,30,86,0.08)"}
          stroke={isAttack ? "rgba(245,245,245,0.3)" : "rgba(255,30,86,0.6)"}
          strokeWidth="0.45"
        />
        <rect
          x="2"
          y="36"
          width="5.5"
          height="28"
          fill="none"
          stroke="rgba(245,245,245,0.35)"
          strokeWidth="0.4"
        />

        <rect
          x="83"
          y="22"
          width="15"
          height="56"
          fill={isAttack ? "rgba(0,209,255,0.08)" : "none"}
          stroke={isAttack ? "rgba(0,209,255,0.6)" : "rgba(245,245,245,0.3)"}
          strokeWidth="0.45"
        />
        <rect
          x="92.5"
          y="36"
          width="5.5"
          height="28"
          fill="none"
          stroke="rgba(245,245,245,0.35)"
          strokeWidth="0.4"
        />

        {isAttack ? (
          <path
            d="M 55 50 L 90 50"
            stroke="rgba(0,209,255,0.35)"
            strokeWidth="0.6"
            strokeDasharray="2 2"
          />
        ) : (
          <path
            d="M 45 50 L 10 50"
            stroke="rgba(255,30,86,0.45)"
            strokeWidth="0.6"
            strokeDasharray="2 2"
          />
        )}

        {/* Active Combo Passing-Lane Connectors (#1 -> #2 -> #3) */}
        {comboSegments.map((seg, idx) => (
          <line
            key={`seg-${idx}`}
            x1={seg.x1}
            y1={seg.y1}
            x2={seg.x2}
            y2={seg.y2}
            stroke={flowArmed ? "#F5C451" : isAttack ? "#FFD84D" : "#34D399"}
            strokeWidth="0.9"
            strokeDasharray="2 1.2"
          />
        ))}

        {/* Rival Planned Pass / Dribble / Shot Trajectory Preview on Defense */}
        {!isAttack &&
          match.incomingThreat &&
          (() => {
            const carrierPos =
              resolvedPositions[`away-${match.incomingThreat.awayActorSlot}`];
            if (!carrierPos) return null;
            const targetPos =
              match.incomingThreat.intent === "PASS" &&
              match.incomingThreat.targetSlot !== null
                ? resolvedPositions[`away-${match.incomingThreat.targetSlot}`]
                : {
                    x: match.incomingThreat.targetX,
                    y: match.incomingThreat.targetY,
                  };
            if (!targetPos) return null;
            return (
              <line
                x1={carrierPos.x}
                y1={carrierPos.y}
                x2={targetPos.x}
                y2={targetPos.y}
                stroke={
                  match.incomingThreat.intent === "SHOOT" ? "#FF1E56" : "#FB7185"
                }
                strokeWidth={match.incomingThreat.intent === "SHOOT" ? "1.05" : "0.75"}
                strokeDasharray="2.2 1.6"
              />
            );
          })()}
      </svg>

      {/* Glowing Penalty Area Scoring Zone Highlight (Right on Attack, Left on Defense!) */}
      {isAttack ? (
        <div
          aria-hidden="true"
          className="absolute right-0 top-[20%] bottom-[20%] w-[18%] bg-emerald-400/10 border-l-2 border-dashed border-emerald-300/55 pointer-events-none flex items-end justify-center pb-1.5"
        >
          <span className="font-mono text-[8px] font-black tracking-[0.18em] text-emerald-300/90 uppercase bg-pitch/70 px-1.5 py-[1px]">
            PA ZONE
          </span>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="absolute left-0 top-[20%] bottom-[20%] w-[18%] bg-rose-500/12 border-r-2 border-dashed border-rose-400/65 pointer-events-none flex items-end justify-center pb-1.5"
        >
          <span className="font-mono text-[8px] font-black tracking-[0.18em] text-rose-300/95 uppercase bg-pitch/75 px-1.5 py-[1px]">
            YOUR PA
          </span>
        </div>
      )}

      <div className="pitch-header-strip absolute top-1.5 sm:top-2 left-2 sm:left-3 right-2 sm:right-3 z-10 flex items-center justify-between gap-1 font-mono text-[7.5px] sm:text-[9px] tracking-[0.12em] sm:tracking-[0.2em] uppercase pointer-events-none">
        <span className="inline-flex items-center gap-1 sm:gap-1.5 text-manga-white font-bold bg-sky-600/90 px-1.5 sm:px-2.5 py-0.5 border border-cyan-300 shadow-[0_0_12px_rgba(0,209,255,0.4)] shrink-0">
          <span
            aria-hidden="true"
            className="inline-block w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-ego-cyan border border-white shrink-0"
          />
          <span className="hidden sm:inline">YOUR XI (BLUE LOCK)</span>
          <span className="sm:hidden">YOU</span> &rarr;
        </span>
        <span
          className={`px-1.5 sm:px-2.5 py-0.5 font-bold border truncate max-w-[48%] sm:max-w-none ${
            match.extraTimeFinalAttack
              ? "bg-amber-400/30 border-amber-300 text-amber-200 animate-pulse"
              : passMode
              ? passUltActive
                ? "bg-amber-400/25 border-amber-300 text-amber-200"
                : "bg-emerald-400/25 border-emerald-300 text-emerald-200"
              : match.activeChain
              ? "bg-amber-400/25 border-amber-300 text-amber-200 animate-pulse"
              : isAttack
              ? "bg-ego-cyan/20 border-ego-cyan text-ego-cyan"
              : "bg-rose-500/20 border-rose-500 text-rose-300"
          }`}
        >
          {match.extraTimeFinalAttack
            ? "🔥 EXTRA TIME FINAL ATTACK!!"
            : passMode
            ? passUltActive
              ? "PASS ULT // SELECT TARGET"
              : "PASS MODE // SELECT TARGET"
            : match.activeChain
            ? `⚡ ${match.activeChain.steps.length}× ULT CHAIN (+${Math.round(
                match.activeChain.chainBonusPct * 100
              )}%)`
            : isAttack
            ? `ATTACK ${match.minute}'`
            : match.incomingThreat?.intent === "PASS"
            ? `DEFENSE ${match.minute}' // RIVAL PASS`
            : match.incomingThreat?.intent === "DRIBBLE"
            ? `DEFENSE ${match.minute}' // RIVAL DRIBBLE`
            : `⚠️ DEFENSE ${match.minute}' // RIVAL SHOT`}
        </span>
        <span className="inline-flex items-center gap-1 sm:gap-1.5 text-manga-white font-bold bg-rose-700/90 px-1.5 sm:px-2.5 py-0.5 border border-rose-300 shadow-[0_0_12px_rgba(255,30,86,0.4)] shrink-0 max-w-[34%] sm:max-w-none">
          &larr; <span className="truncate">{match.stage.name}</span>
          <span
            aria-hidden="true"
            className="inline-block w-2 h-2 sm:w-2.5 sm:h-2.5 rotate-45 bg-rose-400 border border-white shrink-0"
          />
        </span>
      </div>

      {/* 11 HOME PLAYERS (CLICK TO PASS OR SELECT FOR DEFENSE!) */}
      {homeActors.map((actor) => {
        const pos = resolvedPositions[`home-${actor.slotIndex}`];
        const opt = optionBySlot.get(actor.slotIndex);
        const passEval = passEvalBySlot.get(actor.slotIndex);
        const x = pos?.x ?? 50;
        const y = pos?.y ?? 50;
        const selectionOrder = selectedSlots.indexOf(actor.slotIndex);
        const isSelected = selectionOrder !== -1;
        const isBallCarrier = isAttack && match.ballCarrierSlot === actor.slotIndex;
        const isPassTarget = passMode && isAttack && !isBallCarrier;
        const isExhaustedDef = !isAttack && Boolean(opt?.isExhaustedDefender);
        const isNearBallDef = !isAttack && !isExhaustedDef && Boolean(opt?.isNearBall);
        const canToggle =
          !lockedInput &&
          !match.isFinished &&
          !(passMode && isBallCarrier) &&
          !isExhaustedDef &&
          opt?.isAvailable !== false;
        const isTopPick =
          (isNearBallDef || highlightedSlots.has(actor.slotIndex)) &&
          canToggle &&
          !isSelected &&
          !passMode;

        const passPct = passEval
          ? passUltActive
            ? passEval.ultSuccessPct
            : passEval.normalSuccessPct
          : 80;
        const passColor =
          passUltActive
            ? "#F5C451"
            : passPct >= 74
            ? "#34D399"
            : passPct >= 54
            ? "#F59E0B"
            : "#F43F5E";

        return (
          <button
            key={`home-${actor.slotIndex}`}
            type="button"
            disabled={!canToggle}
            onClick={() => onSelectPlayer(actor.slotIndex)}
            title={
              isPassTarget
                ? `${passUltActive ? "Pass Ult" : "Pass"} to ${actor.card.name} (${passPct}% · ${
                    passEval?.nearbyDefenders.length ?? 0
                  } defenders nearby)`
                : `${actor.card.name} — ${opt?.ultName} (${
                    isAttack ? "ATK" : "DEF"
                  } ${opt?.projectedPower})`
            }
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: "translate(-50%, -50%)",
              transitionDuration: `${homeMoveMs}ms`,
            }}
            className={`absolute flex flex-col items-center transition-all ${
              isSelected || isBallCarrier ? "z-30 scale-115" : "z-20"
            } ${
              canToggle
                ? "cursor-pointer hover:scale-120 hover:z-30"
                : "opacity-55 cursor-not-allowed"
            }`}
          >
            {/* Numbered Combo Selection Badge on Defense */}
            {!passMode && !isAttack && isSelected && (
              <span
                className="pitch-badge-top absolute -top-4 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[1px] font-mono text-[8px] font-black uppercase bg-amber-300 text-pitch border border-pitch shadow-[0_0_12px_rgba(255,216,77,0.9)] whitespace-nowrap"
              >
                #{selectionOrder + 1}{isNearBallDef ? " ⚡" : ""}
              </span>
            )}

            {/* Nearby Home Defender Press Indicator on Defense */}
            {!passMode && !isAttack && !isSelected && isNearBallDef && (
              <span
                className="pitch-badge-top absolute -top-4 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[1px] font-mono text-[7px] font-black uppercase bg-emerald-400 text-pitch border border-pitch shadow-[0_0_10px_rgba(52,211,153,0.9)] whitespace-nowrap"
              >
                {opt?.proximityMult && opt.proximityMult >= 1.18
                  ? "⚡ PRESS +20%"
                  : "⚡ SUPPORT +10%"}
              </span>
            )}

            {/* Exhausted Non-Ult Defender Lock Badge (cannot defend again until block/goal!) */}
            {!passMode && !isAttack && isExhaustedDef && (
              <span
                className="pitch-badge-top absolute -top-4 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[1px] font-mono text-[7px] font-black uppercase bg-slate-700 text-slate-200 border border-slate-500 whitespace-nowrap"
              >
                BEAT
              </span>
            )}

            {/* Ball Carrier indicator on Attack */}
            {isBallCarrier && (
              <span
                className="pitch-badge-top absolute -top-4 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[1px] font-mono text-[7px] font-black uppercase bg-manga-white text-pitch border border-ego-cyan shadow-[0_0_10px_rgba(0,209,255,0.9)] whitespace-nowrap"
              >
                ● BALL
              </span>
            )}

            {/* Pass Target Live Success % badge in Pass Mode */}
            {isPassTarget && (
              <span
                className="pitch-badge-top absolute -top-4 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[1px] font-mono text-[7.5px] font-black uppercase text-pitch border border-pitch whitespace-nowrap shadow"
                style={{ backgroundColor: passColor }}
              >
                {passPct}%
                {passEval?.paInfo.isNearPa ? " ★PA" : ""}
              </span>
            )}

            {/* Pulsing ring for top Ult-ready options, active combo pick, or pass target */}
            {(isTopPick || isSelected || isPassTarget || isBallCarrier) && (
              <span
                aria-hidden="true"
                className="absolute -inset-1.5 rounded-full animate-ping opacity-35 pointer-events-none"
                style={{
                  backgroundColor: isPassTarget
                    ? passColor
                    : isSelected
                    ? "#FFD84D"
                    : isBallCarrier
                    ? "#00FFA3"
                    : flowArmed
                    ? "#F5C451"
                    : "#00D1FF",
                }}
              />
            )}

            {/* HOME TOKEN: Glowing CYAN-BLUE Circle (distinct silhouette & color from red Rival shields!) */}
            <div
              className={`pitch-token-home relative w-8 h-8 sm:w-10 sm:h-10 md:w-11 md:h-11 rounded-full border-2 sm:border-[3px] ring-1 sm:ring-2 ring-ego-cyan/75 bg-pitch overflow-hidden flex items-center justify-center transition-shadow ${
                isPassTarget
                  ? "shadow-[0_0_20px_rgba(52,211,153,0.95)]"
                  : isSelected
                  ? "shadow-[0_0_22px_rgba(255,216,77,0.95)]"
                  : isBallCarrier
                  ? "shadow-[0_0_24px_rgba(0,255,163,0.95)]"
                  : "shadow-[0_0_16px_rgba(0,209,255,0.75)]"
              }`}
              style={{
                borderColor: isPassTarget
                  ? passColor
                  : isSelected
                  ? "#FFD84D"
                  : isBallCarrier
                  ? "#00FFA3"
                  : flowArmed && opt?.ultReady
                  ? "#F5C451"
                  : "#00D1FF",
              }}
            >
              {actor.card.cutoutImage || actor.card.thumbImage ? (
                <img
                  src={actor.card.cutoutImage || actor.card.thumbImage}
                  alt={actor.card.shortName}
                  className={`w-full h-full object-cover object-top ${
                    opt?.ultReady || isPassTarget || isBallCarrier ? "" : "opacity-85"
                  }`}
                />
              ) : (
                <span className="font-impact text-xs font-black text-ego-cyan">
                  {actor.slotLabel}
                </span>
              )}

              {opt?.ultStatus === "USED_HALF" && !isPassTarget && (
                <div className="absolute inset-0 bg-pitch/55 flex items-center justify-center font-mono text-[7px] font-bold text-amber-300">
                  USED
                </div>
              )}
            </div>

            {/* Solid CYAN-BLUE Home Nameplate */}
            <div className="pitch-nameplate mt-0.5 px-1 sm:px-1.5 py-[1px] rounded-sm bg-sky-600/95 border border-cyan-300 font-mono text-[6.5px] sm:text-[8px] leading-tight whitespace-nowrap flex items-center gap-0.5 sm:gap-1 shadow-[0_2px_8px_rgba(0,209,255,0.45)]">
              <span
                aria-hidden="true"
                className="pitch-nameplate-extra hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-cyan-200 shrink-0"
              />
              <span className="font-black text-manga-white drop-shadow-sm">
                {actor.card.shortName}
              </span>
              <span className="pitch-nameplate-extra hidden sm:inline px-1 rounded-[2px] bg-pitch/80 font-bold text-cyan-200">
                {opt?.projectedPower}
              </span>
            </div>
          </button>
        );
      })}

      {/* 11 AWAY RIVAL PLAYERS */}
      {awayActors.map((actor) => {
        const pos = resolvedPositions[`away-${actor.slotIndex}`];
        const x = pos?.x ?? 50;
        const y = pos?.y ?? 50;
        const isIncomingThreat =
          !isAttack && match.incomingThreat?.awayActorSlot === actor.slotIndex;
        const isRivalPassTarget =
          !isAttack &&
          match.incomingThreat?.intent === "PASS" &&
          match.incomingThreat?.targetSlot === actor.slotIndex;
        const rivalOctagonClip =
          "polygon(22% 0%, 78% 0%, 100% 22%, 100% 78%, 78% 100%, 22% 100%, 0% 78%, 0% 22%)";

        return (
          <div
            key={`away-${actor.slotIndex}`}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: "translate(-50%, -50%)",
              transitionDuration: `${awayMoveMs}ms`,
            }}
            className={`absolute z-10 flex flex-col items-center transition-all ${
              isIncomingThreat
                ? "scale-120 z-30"
                : isRivalPassTarget
                ? "scale-110 z-25"
                : "opacity-95"
            }`}
          >
            {isIncomingThreat && (
              <>
                <span className="absolute -top-4 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[1px] font-mono text-[7px] font-black uppercase bg-rose-500 text-manga-white border border-pitch shadow whitespace-nowrap">
                  ● {match.incomingThreat?.intent === "SHOOT" ? "SHOOTING" : "BALL"}
                </span>
                <span
                  aria-hidden="true"
                  style={{ clipPath: rivalOctagonClip }}
                  className="absolute -inset-2 bg-rose-500/45 animate-ping pointer-events-none"
                />
              </>
            )}
            {isRivalPassTarget && (
              <span className="absolute -top-4 left-1/2 -translate-x-1/2 z-40 px-1.5 py-[1px] font-mono text-[7px] font-black uppercase bg-amber-400 text-pitch border border-pitch shadow whitespace-nowrap">
                TARGET
              </span>
            )}

            {/* RIVAL TOKEN: Crimson-Red Octagonal Shield (distinct angular shape vs Home circles!) */}
            <div
              className="pitch-token-away relative w-7 h-7 sm:w-9 sm:h-9 md:w-10 md:h-10 flex items-center justify-center"
              style={{
                filter: isIncomingThreat
                  ? "drop-shadow(0 0 12px rgba(255,30,86,0.95))"
                  : isRivalPassTarget
                  ? "drop-shadow(0 0 10px rgba(245,196,81,0.85))"
                  : "drop-shadow(0 0 7px rgba(255,30,86,0.7))",
              }}
            >
              <div
                style={{ clipPath: rivalOctagonClip }}
                className={`w-full h-full p-[3px] flex items-center justify-center ${
                  isRivalPassTarget
                    ? "bg-amber-400"
                    : isIncomingThreat
                    ? "bg-rose-400"
                    : "bg-rose-500"
                }`}
              >
                <div
                  style={{ clipPath: rivalOctagonClip }}
                  className="w-full h-full bg-pitch overflow-hidden flex items-center justify-center"
                >
                  {actor.card.cutoutImage || actor.card.thumbImage ? (
                    <img
                      src={actor.card.cutoutImage || actor.card.thumbImage}
                      alt={actor.card.shortName}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : (
                    <span className="font-impact text-[10px] text-rose-400">
                      {actor.slotLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Solid CRIMSON-RED Rival Nameplate */}
            <div
              className={`pitch-nameplate mt-0.5 px-1 sm:px-1.5 py-[1px] font-mono text-[6.5px] sm:text-[8px] leading-tight whitespace-nowrap flex items-center gap-0.5 sm:gap-1 shadow-[0_2px_8px_rgba(255,30,86,0.45)] ${
                isIncomingThreat
                  ? "bg-rose-600 border border-rose-200 text-manga-white font-black"
                  : isRivalPassTarget
                  ? "bg-rose-700/95 border border-amber-300 text-manga-white font-bold"
                  : "bg-rose-800/95 border border-rose-400/90 text-manga-white font-bold"
              }`}
            >
              <span
                aria-hidden="true"
                className="pitch-nameplate-extra hidden sm:inline-block w-1.5 h-1.5 rotate-45 bg-rose-200 shrink-0"
              />
              <span>{actor.card.shortName}</span>
              {isIncomingThreat && (
                <span className="pitch-nameplate-extra px-1 rounded-[2px] bg-pitch/80 text-rose-200 font-bold">
                  {match.incomingThreat?.threatAttackPower}
                </span>
              )}
            </div>
          </div>
        );
      })}

      {/* 60FPS CANVAS2D CURVED BALL FLIGHT, TRAIL, SHOCKWAVE & SPARK LAYER */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full z-30 pointer-events-none"
      />

      {!fxActive && (
        <div
          style={{
            left: `${displayedBallX}%`,
            top: `${displayedBallY}%`,
            transform: "translate(-50%, -50%)",
            transitionDuration: `${ballMoveMs}ms`,
          }}
          className="pitch-ball-dot absolute z-30 w-5 h-5 rounded-full bg-manga-white border-2 border-ego-cyan shadow-[0_0_18px_#00D1FF] flex items-center justify-center transition-all pointer-events-none"
        >
          <span className="w-2 h-2 rounded-full bg-pitch" />
        </div>
      )}
    </div>
  );
}
