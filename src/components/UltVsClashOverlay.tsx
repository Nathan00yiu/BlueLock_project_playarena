"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  formatMatchMinute,
  type RivalUltShowcaseData,
  type RoundResolution,
  type UltVsClashData,
} from "@/engine/matchEngine";
import {
  buildClashUltSummary,
  evaluateRivalUltVerdict,
  getPlayerPortraitImage,
  scaleByGameSpeed,
  ULT_TYPE_META,
  type GameSpeed,
} from "@/engine/ultPresentation";
import { FacilityPortrait } from "./FifaCard";
import { arenaAudio } from "@/lib/audio";

interface UltVsClashOverlayProps {
  resolution: RoundResolution;
  clash: UltVsClashData;
  /** When true, dismisses after Clash verdict so the 2D pitch plays ball flight -> net impact -> GoalCelebrationOverlay! */
  deferGoalCelebration?: boolean;
  gameSpeed?: GameSpeed;
  onDismiss: () => void;
}

const CLASH_INTRO_MS = 1150;
const RIVAL_INTRO_MS = 1050;
const RESULT_AUTO_SKIP_MS = 2000;

/**
 * Standalone Goal Celebration Popup — shown RIGHT AFTER the ball visibly hits the net!
 * Displays ONLY the scoring character's full uncropped manga Ult image + animated "GOAL!!" slam
 * + a BIG centered stadium scoreboard that animates from old score -> new score and waits for click!
 */
export function GoalCelebrationOverlay({
  resolution,
  prevHomeScore,
  prevAwayScore,
  nextHomeScore,
  nextAwayScore,
  rivalTeamName = "RIVAL XI",
  onDismiss,
}: {
  resolution: RoundResolution;
  prevHomeScore?: number;
  prevAwayScore?: number;
  nextHomeScore?: number;
  nextAwayScore?: number;
  rivalTeamName?: string;
  onDismiss: () => void;
}) {
  const isHomeGoal = resolution.outcome === "HOME_GOAL";
  const isSuperGoal = isHomeGoal && resolution.shotTier === "SUPER_GOAL";
  const accent = isHomeGoal
    ? isSuperGoal
      ? "#F5C451"
      : "#00D1FF"
    : "#FF1E56";

  const hasScoreData =
    nextHomeScore !== undefined && nextAwayScore !== undefined;
  const oldHome =
    prevHomeScore ?? Math.max(0, (nextHomeScore ?? 0) - (isHomeGoal ? 1 : 0));
  const oldAway =
    prevAwayScore ?? Math.max(0, (nextAwayScore ?? 0) - (isHomeGoal ? 0 : 1));
  const newHome = nextHomeScore ?? oldHome + (isHomeGoal ? 1 : 0);
  const newAway = nextAwayScore ?? oldAway + (isHomeGoal ? 0 : 1);

  const [scoreFlipped, setScoreFlipped] = useState(false);

  // Brief beat showing the old score, then flip with dramatic slam animation to the new score!
  useEffect(() => {
    const t = window.setTimeout(() => setScoreFlipped(true), 460);
    return () => window.clearTimeout(t);
  }, []);

  // Pick ONLY the winning scorer's Ult info & manga image
  const scorerActor = isHomeGoal ? resolution.homeActor : resolution.awayActor;
  const scorerShort =
    resolution.scorerShortName ?? scorerActor.card.shortName;
  const scorerFull = resolution.scorerName ?? scorerActor.card.name;

  const winningUltName = isHomeGoal
    ? resolution.ultVsClash?.homeSide.ultName ??
      resolution.ultParticipants[resolution.ultParticipants.length - 1]
        ?.actionName ??
      resolution.participants[resolution.participants.length - 1]?.actionName ??
      scorerActor.card.attackUlt.name
    : resolution.ultVsClash?.awaySide.ultName ??
      resolution.rivalUltShowcase?.ultName ??
      scorerActor.card.attackUlt.name;

  const winningPanel = isHomeGoal
    ? resolution.ultVsClash?.homeSide.panelImage ||
      resolution.ultParticipants[resolution.ultParticipants.length - 1]
        ?.panelImage ||
      resolution.ultPanelImage ||
      scorerActor.card.panelImage
    : resolution.ultVsClash?.awaySide.panelImage ||
      resolution.rivalUltShowcase?.panelImage ||
      scorerActor.card.panelImage;

  const chainNames =
    isHomeGoal && resolution.ultVsClash?.homeSide.chainNames
      ? resolution.ultVsClash.homeSide.chainNames
      : isHomeGoal && resolution.ultParticipants.length > 1
      ? resolution.ultParticipants.map((p) => p.actor.card.shortName)
      : [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDismiss]);

  const shownHome = scoreFlipped ? newHome : oldHome;
  const shownAway = scoreFlipped ? newAway : oldAway;
  const goalTimeLabel = formatMatchMinute(
    resolution.matchMinute,
    resolution.matchAddedMinute
  );

  return (
    <div
      role="dialog"
      aria-label="Goal Celebration"
      onClick={onDismiss}
      className="ovl-backdrop fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 safe-top safe-bottom cursor-pointer"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 speed-lines-bg opacity-55"
      />

      <div
        className="ovl-dialog relative w-full max-w-5xl max-h-[92vh] border-2 bg-pitch flex flex-col overflow-hidden animate-cutin-slam animate-impact-shake"
        style={{
          borderColor: accent,
          boxShadow: `0 0 95px ${accent}70`,
        }}
        onClick={onDismiss}
      >
        {/* Full Uncropped Winning Character Manga Ult + BIG CENTERED ANIMATED SCOREBOARD + GOAL!! SLAM */}
        <div className="relative flex-1 min-h-0 bg-black flex items-center justify-center overflow-hidden p-2 sm:p-3">
          {winningPanel ? (
            <img
              src={winningPanel}
              alt={scorerFull}
              className="max-h-full w-auto max-w-full object-contain"
            />
          ) : (
            <div className="h-44 sm:h-64 flex items-center justify-center font-impact text-5xl text-manga-white">
              {scorerShort}
            </div>
          )}

          {/* BIG CENTERED ANIMATED SCOREBOARD + GOAL!! OVERLAY */}
          <div className="ovl-goal-stage pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4 gap-3">
            {/* Animated GOAL!! Words */}
            <div
              className="ovl-goal-word-box animate-goal-word-slam px-7 py-2 bg-[#050810]/92 border-y-2 backdrop-blur-sm"
              style={{
                borderColor: accent,
                boxShadow: `0 0 44px ${accent}77`,
              }}
            >
              <div
                className="ovl-goal-word font-impact text-5xl sm:text-7xl font-black uppercase tracking-wider leading-none"
                style={{
                  color: accent,
                  textShadow: `0 0 32px ${accent}, 0 4px 16px rgba(0,0,0,0.98)`,
                }}
              >
                {isSuperGoal ? "SUPER GOAL!!" : "GOAL!!"}
              </div>
              <div className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.22em] text-manga-white mt-1 drop-shadow">
                ⚽ {scorerShort} · {goalTimeLabel}
              </div>
            </div>

            {/* BIG SCORE IN THE MIDDLE WITH ANIMATED FLIP */}
            {hasScoreData && (
              <div
                className="ovl-goal-scorebox px-7 sm:px-10 py-3.5 sm:py-4 bg-[#050810]/95 border-2 backdrop-blur-md flex items-center justify-center gap-6 sm:gap-10 shadow-[0_0_70px_rgba(0,0,0,0.95)]"
                style={{
                  borderColor: scoreFlipped ? accent : "rgba(245,245,245,0.35)",
                  boxShadow: scoreFlipped
                    ? `0 0 55px ${accent}66, 0 12px 40px rgba(0,0,0,0.9)`
                    : "0 12px 40px rgba(0,0,0,0.9)",
                }}
              >
                {/* HOME SIDE */}
                <div className="flex flex-col items-center min-w-[72px] sm:min-w-[110px]">
                  <span className="font-mono text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase text-ego-cyan">
                    YOU
                  </span>
                  <div className="relative mt-1 flex items-center justify-center">
                    {scoreFlipped && isHomeGoal && (
                      <span
                        className="ovl-goal-plusone animate-score-plus-one absolute -top-2 -right-7 font-impact text-xl sm:text-2xl font-black"
                        style={{
                          color: accent,
                          textShadow: `0 0 18px ${accent}`,
                        }}
                      >
                        +1
                      </span>
                    )}
                    <span
                      key={`home-score-${shownHome}`}
                      className={`ovl-goal-digit font-impact text-7xl sm:text-9xl font-black leading-none inline-block ${
                        scoreFlipped && isHomeGoal ? "animate-score-flip" : ""
                      }`}
                      style={{
                        color: isHomeGoal && scoreFlipped ? accent : "#00D1FF",
                        textShadow:
                          isHomeGoal && scoreFlipped
                            ? `0 0 36px ${accent}`
                            : "0 0 16px rgba(0,209,255,0.45)",
                      }}
                    >
                      {shownHome}
                    </span>
                  </div>
                </div>

                {/* SEPARATOR */}
                <span className="ovl-goal-sep font-impact text-5xl sm:text-7xl font-black text-manga-white/45 leading-none">
                  -
                </span>

                {/* AWAY SIDE */}
                <div className="flex flex-col items-center min-w-[72px] sm:min-w-[110px]">
                  <span className="font-mono text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase text-rose-400 max-w-[120px] truncate">
                    {rivalTeamName}
                  </span>
                  <div className="relative mt-1 flex items-center justify-center">
                    {scoreFlipped && !isHomeGoal && (
                      <span className="ovl-goal-plusone animate-score-plus-one absolute -top-2 -right-7 font-impact text-xl sm:text-2xl font-black text-rose-400">
                        +1
                      </span>
                    )}
                    <span
                      key={`away-score-${shownAway}`}
                      className={`ovl-goal-digit font-impact text-7xl sm:text-9xl font-black leading-none inline-block ${
                        scoreFlipped && !isHomeGoal ? "animate-score-flip" : ""
                      }`}
                      style={{
                        color:
                          !isHomeGoal && scoreFlipped ? "#FF1E56" : "#FB7185",
                        textShadow:
                          !isHomeGoal && scoreFlipped
                            ? "0 0 36px rgba(255,30,86,0.9)"
                            : "0 0 16px rgba(255,30,86,0.35)",
                      }}
                    >
                      {shownAway}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Compact Footer — Ult Name + Continue Button */}
        <div className="ovl-footer shrink-0 bg-pitch/95 border-t border-manga-white/15 px-5 py-2.5 flex items-center justify-between gap-3">
          <div className="font-mono text-xs font-bold uppercase tracking-wider text-manga-white/80 truncate">
            {chainNames.length > 1
              ? `${chainNames.join(" → ")} · ${winningUltName}`
              : winningUltName}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            className="manga-cut-badge shrink-0 px-6 py-2 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300"
          >
            CONTINUE &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Two-Step Dramatic ULT vs ULT Manga Clash Window:
 * - STEP 1 (INTRO): Displays BOTH players' Name, Ult Name, and Ult Type
 *   (PASS / DRIBBLE / DEFENSE / SHOOTING ULT) colliding around VS.
 * - STEP 2 (REVEALED): Shows BOTH uncropped Ult images side-by-side +
 *   unmistakable SUCCESS!! / FAILED stamps and clash verdict!
 */
export default function UltVsClashOverlay({
  resolution,
  clash,
  deferGoalCelebration = false,
  gameSpeed = 1,
  onDismiss,
}: UltVsClashOverlayProps) {
  const isGoal =
    resolution.outcome === "HOME_GOAL" || resolution.outcome === "AWAY_GOAL";
  const summary = buildClashUltSummary(resolution, clash);
  const {
    homeMeta,
    awayMeta,
    homePlayerImage,
    awayPlayerImage,
    homeWon,
    homeVerdict,
    awayVerdict,
  } = summary;
  const timeLabel = formatMatchMinute(
    resolution.matchMinute,
    resolution.matchAddedMinute
  );

  const [stage, setStage] = useState<"INTRO" | "REVEALED" | "GOAL_CELEBRATION">(
    "INTRO"
  );

  useEffect(() => {
    setStage("INTRO");
  }, [resolution]);

  const handleAdvance = useCallback(() => {
    if (stage === "INTRO") {
      setStage("REVEALED");
      return;
    }
    if (stage === "REVEALED" && isGoal && !deferGoalCelebration) {
      setStage("GOAL_CELEBRATION");
      return;
    }
    onDismiss();
  }, [stage, isGoal, deferGoalCelebration, onDismiss]);

  useEffect(() => {
    if (stage !== "INTRO") return;
    const t = window.setTimeout(
      () => setStage("REVEALED"),
      Math.round(scaleByGameSpeed(CLASH_INTRO_MS, gameSpeed))
    );
    return () => window.clearTimeout(t);
  }, [stage, gameSpeed]);

  const clashAutoSkipMs = Math.round(
    scaleByGameSpeed(RESULT_AUTO_SKIP_MS, gameSpeed)
  );

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  // Play Step 2 Clash Verdict impact audio right as both Ult panels & winner stamp land!
  useEffect(() => {
    if (stage !== "REVEALED") return;
    arenaAudio.playUltVerdict(homeWon, true);
  }, [stage, homeWon]);

  useEffect(() => {
    if (stage !== "REVEALED") return;
    if (isGoal && !deferGoalCelebration) {
      const t = window.setTimeout(
        () => setStage("GOAL_CELEBRATION"),
        Math.round(scaleByGameSpeed(1400, gameSpeed))
      );
      return () => window.clearTimeout(t);
    }
    // Auto-skip after 2 seconds (scaled by gameSpeed) — no need to click Watch Play!
    const t = window.setTimeout(() => onDismissRef.current(), clashAutoSkipMs);
    return () => window.clearTimeout(t);
  }, [stage, isGoal, deferGoalCelebration, gameSpeed, clashAutoSkipMs]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onDismiss();
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleAdvance, onDismiss]);

  if (stage === "GOAL_CELEBRATION" && isGoal) {
    return (
      <GoalCelebrationOverlay resolution={resolution} onDismiss={onDismiss} />
    );
  }

  // =========================================================================
  // STEP 1 (INTRO): BOTH PLAYERS' NAME, ULT NAME & ULT TYPE COLLISION BANNER
  // =========================================================================
  if (stage === "INTRO") {
    return (
      <div
        role="dialog"
        aria-label="Ult vs Ult Activation"
        onClick={handleAdvance}
        className="ovl-backdrop fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 safe-top safe-bottom cursor-pointer overflow-y-auto"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 speed-lines-bg opacity-65"
        />

        <div className="ovl-dialog relative w-full max-w-5xl border-y-4 border-x-2 border-amber-300 bg-pitch/95 overflow-hidden flex flex-col animate-ult-intro-reveal shadow-[0_0_95px_rgba(245,196,81,0.45)]">
          {/* Top Header */}
          <div className="ovl-header shrink-0 border-b border-manga-white/15 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em]">
            <span className="px-2.5 py-0.5 bg-amber-400 text-pitch font-black shrink-0">
              ⚡ ULT CLASH
            </span>
            <span className="text-manga-white/75 truncate">
              {homeMeta.shortLabel} VS {awayMeta.shortLabel} · {timeLabel}
            </span>
            <span className="text-manga-white/55 shrink-0">SKIP &raquo;</span>
          </div>

          {/* Split Activation Callout with Large Player Portrait Images */}
          <div className="ovl-split-2 relative grid grid-cols-1 md:grid-cols-2 flex-1 min-h-0 overflow-hidden">
            {/* LEFT: BLUE LOCK PLAYER */}
            <div className="ovl-intro-side relative p-5 sm:p-7 border-b md:border-b-0 md:border-r border-manga-white/20 bg-gradient-to-br from-ego-cyan/15 via-pitch to-pitch flex flex-col sm:flex-row items-center gap-4 sm:gap-5 min-w-0">
              {/* Home Player Portrait */}
              <div
                className="ovl-intro-portrait relative w-32 h-40 sm:w-36 sm:h-48 shrink-0 border-2 bg-gradient-to-b from-black/75 via-pitch to-black overflow-hidden flex items-end justify-center shadow-xl"
                style={{
                  borderColor: clash.homeSide.actor.card.accentColor,
                  boxShadow: `0 0 32px ${clash.homeSide.actor.card.accentColor}55`,
                }}
              >
                {homePlayerImage ? (
                  <img
                    src={homePlayerImage}
                    alt={clash.homeSide.actor.card.name}
                    className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]"
                  />
                ) : (
                  <div className="relative z-10 w-full h-full p-2">
                    <FacilityPortrait card={clash.homeSide.actor.card} />
                  </div>
                )}
                <span className="absolute top-1.5 left-1.5 z-20 px-1.5 py-0.5 bg-ego-cyan text-pitch font-mono text-[8px] font-black uppercase">
                  {clash.homeSide.actor.card.rarity} · {clash.homeSide.actor.slotLabel}
                </span>
              </div>

              <div className="flex flex-col items-center sm:items-start text-center sm:text-left justify-center gap-2.5 min-w-0">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 font-mono text-[10px] uppercase tracking-[0.2em]">
                  <span className="px-2 py-0.5 bg-ego-cyan text-pitch font-black">
                    BLUE LOCK XI
                  </span>
                  <span
                    className="px-2.5 py-0.5 font-black text-pitch"
                    style={{ backgroundColor: homeMeta.color }}
                  >
                    {homeMeta.label}
                  </span>
                </div>

                <div className="font-impact text-2xl sm:text-3xl font-black uppercase text-ego-cyan leading-none">
                  {clash.homeSide.actor.card.name}
                </div>
                {clash.homeSide.chainNames.length > 1 && (
                  <div className="font-mono text-[10px] text-amber-300 uppercase">
                    {clash.homeSide.chainNames.join(" → ")}
                  </div>
                )}

                <div
                  className="font-impact text-3xl sm:text-4xl font-black uppercase text-manga-white leading-[0.95]"
                  style={{ textShadow: `0 0 26px ${homeMeta.color}99` }}
                >
                  {clash.homeSide.ultName}
                </div>
              </div>
            </div>

            {/* CENTER VS EMBLEM */}
            <div className="ovl-vs-badge hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-16 h-16 rounded-full bg-pitch border-2 border-amber-300 items-center justify-center shadow-[0_0_40px_rgba(245,196,81,0.9)] pointer-events-none">
              <span className="font-impact text-3xl font-black text-amber-300">
                VS
              </span>
            </div>

            {/* RIGHT: RIVAL PLAYER */}
            <div className="ovl-intro-side relative p-5 sm:p-7 bg-gradient-to-bl from-rose-500/15 via-pitch to-pitch flex flex-col-reverse sm:flex-row items-center justify-end gap-4 sm:gap-5 min-w-0">
              <div className="flex flex-col items-center sm:items-end text-center sm:text-right justify-center gap-2.5 min-w-0">
                <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 font-mono text-[10px] uppercase tracking-[0.2em]">
                  <span
                    className="px-2.5 py-0.5 font-black text-pitch"
                    style={{ backgroundColor: awayMeta.color }}
                  >
                    {awayMeta.label}
                  </span>
                  <span className="px-2 py-0.5 bg-rose-500 text-manga-white font-black">
                    RIVAL XI
                  </span>
                </div>

                <div className="font-impact text-2xl sm:text-3xl font-black uppercase text-rose-400 leading-none">
                  {clash.awaySide.actor.card.name}
                </div>

                <div
                  className="font-impact text-3xl sm:text-4xl font-black uppercase text-manga-white leading-[0.95]"
                  style={{ textShadow: `0 0 26px ${awayMeta.color}99` }}
                >
                  {clash.awaySide.ultName}
                </div>
              </div>

              {/* Rival Player Portrait */}
              <div
                className="ovl-intro-portrait relative w-32 h-40 sm:w-36 sm:h-48 shrink-0 border-2 border-rose-500 bg-gradient-to-b from-black/75 via-pitch to-black overflow-hidden flex items-end justify-center shadow-[0_0_32px_rgba(244,63,94,0.45)]"
              >
                {awayPlayerImage ? (
                  <img
                    src={awayPlayerImage}
                    alt={clash.awaySide.actor.card.name}
                    className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]"
                  />
                ) : (
                  <div className="relative z-10 w-full h-full p-2">
                    <FacilityPortrait card={clash.awaySide.actor.card} />
                  </div>
                )}
                <span className="absolute top-1.5 right-1.5 z-20 px-1.5 py-0.5 bg-rose-500 text-manga-white font-mono text-[8px] font-black uppercase">
                  {clash.awaySide.actor.card.rarity} · {clash.awaySide.actor.slotLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-manga-white/15 bg-black/70 px-5 py-2 flex items-center justify-end font-mono text-[10px] uppercase tracking-[0.18em]">
            <span className="text-amber-300 font-bold">
              SKIP &rarr;
            </span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STEP 2 (REVEALED): BOTH ULT IMAGES + CLEAR SUCCESS / FAILED VERDICT
  // =========================================================================
  const totalPower = Math.max(1, clash.homeSide.power + clash.awaySide.power);
  const homeBarPct = Math.max(
    18,
    Math.min(82, Math.round((clash.homeSide.power / totalPower) * 100))
  );
  const homePanelImg =
    clash.homeSide.panelImage ||
    clash.homeSide.actor.card.panelImage ||
    clash.homeSide.actor.card.cutoutImage ||
    "";
  const awayPanelImg =
    clash.awaySide.panelImage ||
    clash.awaySide.actor.card.panelImage ||
    clash.awaySide.actor.card.cutoutImage ||
    "";

  return (
    <div
      role="dialog"
      aria-label="Ult vs Ult Clash Result"
      onClick={handleAdvance}
      className="ovl-backdrop fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 safe-top safe-bottom cursor-pointer"
    >
      <div
        className="ovl-dialog relative w-full max-w-5xl max-h-[92vh] border-2 bg-pitch flex flex-col overflow-hidden shadow-[0_0_90px_rgba(0,209,255,0.45)] animate-cutin-slam"
        style={{
          borderColor: homeWon ? "#00FFA3" : "#FF1E56",
        }}
      >
        {/* Top Clash Header */}
        <div className="ovl-header shrink-0 bg-pitch/95 border-b border-manga-white/15 px-4 py-2 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.2em]">
          <span className="px-2.5 py-0.5 bg-amber-400 text-pitch font-black shrink-0">
            ⚡ ULT CLASH
          </span>
          <span className="text-manga-white/60 shrink-0">{timeLabel}</span>
        </div>

        {/* Split Manga Panels: HOME ULT vs RIVAL ULT */}
        <div className="ovl-split-2 relative grid grid-cols-1 md:grid-cols-2 bg-black flex-1 min-h-0 overflow-hidden">
          {/* LEFT: HOME ULT */}
          <div
            className={`ovl-clash-side relative flex flex-col items-center justify-between min-h-0 overflow-hidden p-3 sm:p-4 border-b md:border-b-0 md:border-r border-manga-white/20 transition-all duration-300 ${
              homeWon
                ? "bg-emerald-500/10 ring-2 ring-inset ring-emerald-400"
                : "opacity-60 grayscale-[35%]"
            }`}
          >
            <div className="shrink-0 w-full flex items-center justify-between gap-2 font-mono text-[10px] uppercase mb-1.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 bg-ego-cyan text-pitch font-black">
                  BLUE LOCK
                </span>
                <span
                  className="px-2 py-0.5 font-black text-pitch"
                  style={{ backgroundColor: homeMeta.color }}
                >
                  {homeMeta.label}
                </span>
              </div>
              <span className="font-impact text-2xl text-ego-cyan leading-none">
                {clash.homeSide.power}
              </span>
            </div>

            <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-black/90 border border-ego-cyan/40 overflow-hidden">
              {homePanelImg ? (
                <img
                  src={homePanelImg}
                  alt={`${clash.homeSide.actor.card.name} — ${clash.homeSide.ultName}`}
                  className="max-h-full max-w-full w-auto object-contain"
                />
              ) : (
                <div className="h-28 sm:h-44 flex items-center justify-center font-impact text-2xl sm:text-3xl text-ego-cyan">
                  {clash.homeSide.actor.card.shortName}
                </div>
              )}
              <div
                className="animate-ult-verdict-stamp absolute top-1.5 left-1.5 px-2.5 py-0.5 font-impact text-base sm:text-xl uppercase tracking-wider shadow-xl"
                style={{
                  backgroundColor: homeVerdict.accentColor,
                  color: homeWon ? "#050507" : "#F5F5F5",
                }}
              >
                {homeVerdict.stampLabel}
              </div>
            </div>

            <div className="shrink-0 w-full mt-1.5 flex items-center gap-2 text-left min-w-0">
              <div
                className="ovl-clash-avatar w-10 h-10 rounded-full border-2 overflow-hidden bg-pitch shrink-0"
                style={{ borderColor: clash.homeSide.actor.card.accentColor }}
              >
                {homePlayerImage ? (
                  <img
                    src={homePlayerImage}
                    alt={clash.homeSide.actor.card.name}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <FacilityPortrait card={clash.homeSide.actor.card} />
                )}
              </div>
              <div className="min-w-0">
                <div className="font-mono text-[9.5px] text-ego-cyan uppercase tracking-wider font-bold truncate">
                  {clash.homeSide.actor.card.name}
                  {clash.homeSide.chainNames.length > 1
                    ? ` · CHAIN: ${clash.homeSide.chainNames.join(" → ")}`
                    : ""}
                </div>
                <div className="ovl-clash-ultname font-impact text-2xl sm:text-3xl font-black uppercase text-manga-white leading-tight truncate">
                  {clash.homeSide.ultName}
                </div>
              </div>
            </div>
          </div>

          {/* Center VS Emblem */}
          <div className="ovl-vs-badge hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-16 h-16 rounded-full bg-pitch border-2 border-amber-300 items-center justify-center shadow-[0_0_32px_rgba(245,196,81,0.85)] pointer-events-none">
            <span className="font-impact text-3xl font-black text-amber-300">
              VS
            </span>
          </div>

          {/* RIGHT: RIVAL ULT */}
          <div
            className={`ovl-clash-side relative flex flex-col items-center justify-between min-h-0 overflow-hidden p-3 sm:p-4 transition-all duration-300 ${
              !homeWon
                ? "bg-rose-500/15 ring-2 ring-inset ring-rose-500"
                : "opacity-60 grayscale-[35%]"
            }`}
          >
            <div className="shrink-0 w-full flex items-center justify-between gap-2 font-mono text-[10px] uppercase mb-1.5">
              <span className="font-impact text-2xl text-rose-400 leading-none">
                {clash.awaySide.power}
              </span>
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <span
                  className="px-2 py-0.5 font-black text-pitch"
                  style={{ backgroundColor: awayMeta.color }}
                >
                  {awayMeta.label}
                </span>
                <span className="px-2 py-0.5 bg-rose-500 text-manga-white font-black">
                  RIVAL
                </span>
              </div>
            </div>

            <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-black/90 border border-rose-500/40 overflow-hidden">
              {awayPanelImg ? (
                <img
                  src={awayPanelImg}
                  alt={`${clash.awaySide.actor.card.name} — ${clash.awaySide.ultName}`}
                  className="max-h-full max-w-full w-auto object-contain"
                />
              ) : (
                <div className="h-28 sm:h-44 flex items-center justify-center font-impact text-2xl sm:text-3xl text-rose-400">
                  {clash.awaySide.actor.card.shortName}
                </div>
              )}
              <div
                className="animate-ult-verdict-stamp absolute top-1.5 right-1.5 px-2.5 py-0.5 font-impact text-base sm:text-xl uppercase tracking-wider shadow-xl"
                style={{
                  backgroundColor: awayVerdict.accentColor,
                  color: "#F5F5F5",
                }}
              >
                {awayVerdict.stampLabel}
              </div>
            </div>

            <div className="shrink-0 w-full mt-1.5 flex items-center justify-end gap-2 text-right min-w-0">
              <div className="min-w-0">
                <div className="font-mono text-[9.5px] text-rose-400 uppercase tracking-wider font-bold truncate">
                  {clash.awaySide.actor.card.name}
                </div>
                <div className="ovl-clash-ultname font-impact text-2xl sm:text-3xl font-black uppercase text-manga-white leading-tight truncate">
                  {clash.awaySide.ultName}
                </div>
              </div>
              <div className="ovl-clash-avatar w-10 h-10 rounded-full border-2 border-rose-500 overflow-hidden bg-pitch shrink-0">
                {awayPlayerImage ? (
                  <img
                    src={awayPlayerImage}
                    alt={clash.awaySide.actor.card.name}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <FacilityPortrait card={clash.awaySide.actor.card} />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Power Bar */}
        <div className="ovl-footer relative shrink-0 bg-pitch/95 border-t border-manga-white/15 px-5 py-2.5">
          {/* Auto-skip 2s progress line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-manga-white/10 overflow-hidden"
          >
            <div
              className="h-full w-full animate-ult-autoskip-drain"
              style={{
                backgroundColor: homeWon ? "#00FFA3" : "#FF1E56",
                animationDuration: `${clashAutoSkipMs}ms`,
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1 font-mono text-xs">
              <span className="font-impact text-2xl text-ego-cyan leading-none shrink-0">
                {clash.homeSide.power}
              </span>
              <div className="flex-1 h-2.5 bg-rose-500/75 border border-manga-white/25 overflow-hidden flex">
                <div
                  className="h-full bg-ego-cyan transition-all duration-500"
                  style={{ width: `${homeBarPct}%` }}
                />
              </div>
              <span className="font-impact text-2xl text-rose-400 leading-none shrink-0">
                {clash.awaySide.power}
              </span>
            </div>

            <span className="shrink-0 whitespace-nowrap font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.14em] text-manga-white/55">
              SKIP &raquo;
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface RivalUltOverlayProps {
  resolution: RoundResolution;
  rivalUlt: RivalUltShowcaseData;
  deferGoalCelebration?: boolean;
  gameSpeed?: GameSpeed;
  onDismiss: () => void;
}

/**
 * Two-Step Uncontested Rival Ult Cut-In:
 * - STEP 1 (INTRO): Shows Rival Player Name, Ult Name, and Ult Type
 *   (PASS ULT / DRIBBLE ULT / DEFENSE ULT / SHOOTING ULT).
 * - STEP 2 (RESULT): Reveals Rival's uncropped Ult image AND clearly stamps
 *   whether the Rival Ult SUCCEEDED or FAILED!
 */
export function RivalUltOverlay({
  resolution,
  rivalUlt,
  deferGoalCelebration = false,
  gameSpeed = 1,
  onDismiss,
}: RivalUltOverlayProps) {
  const ultTypeMeta = ULT_TYPE_META[rivalUlt.ultCategory];
  const verdict = evaluateRivalUltVerdict(resolution, rivalUlt);
  const timeLabel = formatMatchMinute(
    resolution.matchMinute,
    resolution.matchAddedMinute
  );
  const [stage, setStage] = useState<"INTRO" | "RESULT">("INTRO");

  useEffect(() => {
    setStage("INTRO");
  }, [resolution]);

  const handleAdvance = useCallback(() => {
    if (stage === "INTRO") {
      setStage("RESULT");
      return;
    }
    onDismiss();
  }, [stage, onDismiss]);

  useEffect(() => {
    if (stage !== "INTRO") return;
    const t = window.setTimeout(
      () => setStage("RESULT"),
      Math.round(scaleByGameSpeed(RIVAL_INTRO_MS, gameSpeed))
    );
    return () => window.clearTimeout(t);
  }, [stage, gameSpeed]);

  // Play Step 2 Rival Ult Verdict impact audio right as the rival Ult panel & stamp land!
  useEffect(() => {
    if (stage !== "RESULT") return;
    arenaAudio.playUltVerdict(!verdict.succeeded, false);
  }, [stage, verdict.succeeded]);

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  // Auto-skip Rival Ult Result after 2 seconds (scaled by gameSpeed) — no need to click Watch Play!
  const rivalAutoSkipMs = Math.round(
    scaleByGameSpeed(RESULT_AUTO_SKIP_MS, gameSpeed)
  );
  useEffect(() => {
    if (stage !== "RESULT") return;
    const t = window.setTimeout(() => onDismissRef.current(), rivalAutoSkipMs);
    return () => window.clearTimeout(t);
  }, [stage, rivalAutoSkipMs]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onDismiss();
      } else if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleAdvance, onDismiss]);

  if (!rivalUlt.isUlt && rivalUlt.scored && !deferGoalCelebration) {
    return (
      <GoalCelebrationOverlay resolution={resolution} onDismiss={onDismiss} />
    );
  }

  const panelImg =
    rivalUlt.panelImage ||
    rivalUlt.actor.card.panelImage ||
    rivalUlt.actor.card.cutoutImage ||
    "";
  const portraitImg = getPlayerPortraitImage(rivalUlt.actor.card);

  // =========================================================================
  // STEP 1 (INTRO): RIVAL PLAYER NAME, ULT NAME & ULT TYPE
  // =========================================================================
  if (stage === "INTRO") {
    return (
      <div
        role="dialog"
        aria-label="Rival Ult Activation"
        onClick={handleAdvance}
        className="ovl-backdrop fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 safe-top safe-bottom cursor-pointer overflow-y-auto"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 speed-lines-bg opacity-60"
        />

        <div
          className="ovl-dialog relative w-full max-w-4xl border-y-4 border-x-2 border-rose-500 bg-pitch/95 overflow-hidden flex flex-col animate-ult-intro-reveal shadow-[0_0_95px_rgba(255,30,86,0.5)]"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-20"
            style={{
              background:
                "radial-gradient(circle at 50% 45%, #FF1E56, transparent 68%)",
            }}
          />

          <div className="relative z-10 border-b border-manga-white/15 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 bg-rose-500 text-manga-white font-black">
                RIVAL XI
              </span>
              <span
                className="px-2.5 py-0.5 font-black text-pitch"
                style={{ backgroundColor: ultTypeMeta.color }}
              >
                {ultTypeMeta.label}
              </span>
              <span className="text-manga-white/70">{timeLabel}</span>
            </div>
            <span className="text-manga-white/55">SKIP &raquo;</span>
          </div>

          <div className="ovl-intro-side relative z-10 px-6 sm:px-10 py-7 sm:py-10 flex flex-col md:flex-row items-center justify-center gap-6 sm:gap-9">
            {/* Large Recognizable Rival Player Portrait */}
            <div className="ovl-intro-portrait relative w-44 h-56 sm:w-52 sm:h-64 shrink-0 border-2 border-rose-500 bg-gradient-to-b from-black/75 via-pitch to-black overflow-hidden flex items-end justify-center shadow-[0_0_42px_rgba(255,30,86,0.5)]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-30"
                style={{
                  background:
                    "radial-gradient(circle at 50% 35%, #FF1E56, transparent 72%)",
                }}
              />
              {portraitImg ? (
                <img
                  src={portraitImg}
                  alt={rivalUlt.actor.card.name}
                  className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_6px_18px_rgba(0,0,0,0.9)]"
                />
              ) : (
                <div className="relative z-10 w-full h-full p-2">
                  <FacilityPortrait card={rivalUlt.actor.card} />
                </div>
              )}
              <div className="absolute top-2 left-2 z-20 flex items-center gap-1 font-mono text-[9px] font-black uppercase">
                <span className="px-1.5 py-0.5 bg-rose-500 text-manga-white">
                  {rivalUlt.actor.card.rarity}
                </span>
                <span className="px-1.5 py-0.5 bg-pitch/85 border border-manga-white/30 text-manga-white">
                  {rivalUlt.actor.slotLabel}
                </span>
              </div>
              <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-pitch via-pitch/85 to-transparent px-2.5 py-1.5 text-center">
                <div className="font-impact text-lg font-black uppercase tracking-wide text-manga-white leading-none truncate">
                  {rivalUlt.actor.card.shortName}
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center md:items-start text-center md:text-left gap-3 max-w-2xl min-w-0">
              <div
                className="manga-cut-badge px-4 py-1 font-mono text-xs sm:text-sm font-black uppercase tracking-[0.24em] text-pitch shadow-xl"
                style={{ backgroundColor: ultTypeMeta.color }}
              >
                ⚠️ RIVAL {ultTypeMeta.label}
              </div>

              <div className="font-impact text-3xl sm:text-4xl font-black uppercase tracking-wide leading-none text-rose-400">
                {rivalUlt.actor.card.name}
              </div>

              <h2
                className="font-impact text-4xl sm:text-5xl md:text-6xl font-black uppercase tracking-tight leading-[0.94] text-manga-white"
                style={{
                  textShadow:
                    "0 0 34px rgba(255,30,86,0.75), 0 4px 16px rgba(0,0,0,0.95)",
                }}
              >
                {rivalUlt.ultName}
              </h2>
            </div>
          </div>

          <div className="relative z-10 border-t border-manga-white/15 bg-black/70 px-5 py-2 flex items-center justify-end font-mono text-[10px] uppercase tracking-[0.18em]">
            <span className="text-rose-400 font-bold">
              SKIP &rarr;
            </span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STEP 2 (RESULT): RIVAL ULT IMAGE + CLEAR SUCCESS / FAILED VERDICT
  // =========================================================================
  return (
    <div
      role="dialog"
      aria-label="Rival Ult Result"
      onClick={onDismiss}
      className="ovl-backdrop fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 safe-top safe-bottom cursor-pointer"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 speed-lines-bg opacity-50"
      />

      <div
        className="ovl-dialog relative w-full max-w-5xl max-h-[92vh] border-2 bg-pitch flex flex-col overflow-hidden animate-cutin-slam"
        style={{
          borderColor: verdict.accentColor,
          boxShadow: `0 0 85px ${verdict.accentColor}60`,
        }}
      >
        <div className="ovl-header shrink-0 bg-pitch/95 border-b border-manga-white/15 px-5 py-2 flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="ovl-clash-avatar w-8 h-8 rounded-full border-2 border-rose-500 overflow-hidden bg-pitch shrink-0 flex items-center justify-center">
              {portraitImg ? (
                <img
                  src={portraitImg}
                  alt={rivalUlt.actor.card.name}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <FacilityPortrait card={rivalUlt.actor.card} />
              )}
            </div>
            <span className="text-manga-white font-bold truncate">
              {rivalUlt.actor.card.shortName}
            </span>
            <span className="text-manga-white/35">·</span>
            <span
              className="font-bold truncate"
              style={{ color: ultTypeMeta.color }}
            >
              {rivalUlt.ultName}
            </span>
          </div>

          <span className="text-manga-white/60 shrink-0">{timeLabel}</span>
        </div>

        <div className="relative flex-1 min-h-0 bg-black flex items-center justify-center overflow-hidden p-2 sm:p-3">
          {panelImg ? (
            <img
              src={panelImg}
              alt={`${rivalUlt.actor.card.name} — ${rivalUlt.ultName}`}
              className={`max-h-full w-auto max-w-full object-contain ${
                verdict.succeeded ? "contrast-110" : "opacity-80 grayscale-[28%]"
              }`}
            />
          ) : (
            <div className="h-44 sm:h-64 flex items-center justify-center font-impact text-5xl text-rose-400">
              {rivalUlt.actor.card.shortName}
            </div>
          )}

          {/* PROMINENT RIVAL SUCCESS / FAILED STAMP */}
          <div className="ovl-stamp-wrap pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center text-center px-4">
            <div
              className="ovl-stamp-box animate-ult-verdict-stamp px-6 sm:px-8 py-2 bg-pitch/92 border-2 backdrop-blur-sm"
              style={{
                borderColor: verdict.accentColor,
                boxShadow: `0 0 40px ${verdict.accentColor}77, 0 8px 28px rgba(0,0,0,0.92)`,
              }}
            >
              <div
                className="ovl-stamp-title font-impact text-3xl sm:text-5xl font-black uppercase tracking-wider leading-none"
                style={{
                  color: verdict.accentColor,
                  textShadow: `0 0 26px ${verdict.accentColor}aa, 0 3px 12px rgba(0,0,0,0.98)`,
                }}
              >
                {verdict.stampLabel}
              </div>
            </div>
          </div>
        </div>

        <div className="ovl-footer relative shrink-0 bg-pitch/95 border-t border-manga-white/15 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          {/* Auto-skip 2s progress line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-manga-white/10 overflow-hidden"
          >
            <div
              className="h-full w-full animate-ult-autoskip-drain"
              style={{
                backgroundColor: verdict.accentColor,
                animationDuration: `${rivalAutoSkipMs}ms`,
              }}
            />
          </div>

          <div className="font-mono text-xs text-manga-white/80">
            <span className="text-rose-400 font-bold mr-2">
              {rivalUlt.power}
            </span>
            <span className="text-manga-white/40 mr-2">VS</span>
            <span className="text-ego-cyan font-bold">
              {resolution.homePower}
            </span>
          </div>
          <span className="shrink-0 whitespace-nowrap font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.14em] text-manga-white/55">
            SKIP &raquo;
          </span>
        </div>
      </div>
    </div>
  );
}
