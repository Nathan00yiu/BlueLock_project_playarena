"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  formatMatchMinute,
  type RivalUltShowcaseData,
  type RoundResolution,
  type UltVsClashData,
} from "@/engine/matchEngine";

interface UltVsClashOverlayProps {
  resolution: RoundResolution;
  clash: UltVsClashData;
  /** When true, dismisses after Clash verdict so the 2D pitch plays ball flight -> net impact -> GoalCelebrationOverlay! */
  deferGoalCelebration?: boolean;
  onDismiss: () => void;
}

const CAT_BADGE: Record<string, string> = {
  SHOOT: "SHOOT ULT",
  PASS: "PASS ULT",
  DRIBBLE: "DRIBBLE ULT",
  DEFENSE: "DEFENSE ULT",
};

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
  const oldHome = prevHomeScore ?? Math.max(0, (nextHomeScore ?? 0) - (isHomeGoal ? 1 : 0));
  const oldAway = prevAwayScore ?? Math.max(0, (nextAwayScore ?? 0) - (isHomeGoal ? 0 : 1));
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
      resolution.ultParticipants[resolution.ultParticipants.length - 1]?.actionName ??
      resolution.participants[resolution.participants.length - 1]?.actionName ??
      scorerActor.card.attackUlt.name
    : resolution.ultVsClash?.awaySide.ultName ??
      resolution.rivalUltShowcase?.ultName ??
      scorerActor.card.attackUlt.name;

  const winningPanel = isHomeGoal
    ? resolution.ultVsClash?.homeSide.panelImage ||
      resolution.ultParticipants[resolution.ultParticipants.length - 1]?.panelImage ||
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
      className="fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 cursor-pointer"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 speed-lines-bg opacity-55"
      />

      <div
        className="relative w-full max-w-5xl max-h-[92vh] border-2 bg-pitch flex flex-col overflow-hidden animate-cutin-slam animate-impact-shake"
        style={{
          borderColor: accent,
          boxShadow: `0 0 95px ${accent}70`,
        }}
        onClick={onDismiss}
      >
        {/* Top Scorer Bar */}
        <div className="shrink-0 bg-pitch/95 border-b border-manga-white/15 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em]">
          <span
            className="px-2.5 py-0.5 font-black"
            style={{
              backgroundColor: accent,
              color: isHomeGoal ? "#050507" : "#F5F5F5",
            }}
          >
            {isHomeGoal ? "BLUE LOCK XI" : rivalTeamName} // {goalTimeLabel}
          </span>
          <span className="text-manga-white/85 font-bold">
            {scorerFull} — {winningUltName}
          </span>
          <span className="px-2.5 py-0.5 border border-amber-300/60 text-amber-300 font-bold animate-pulse">
            CLICK TO CONTINUE &rarr;
          </span>
        </div>

        {/* Full Uncropped Winning Character Manga Ult + BIG CENTERED ANIMATED SCOREBOARD + GOAL!! SLAM */}
        <div className="relative flex-1 min-h-0 bg-black flex items-center justify-center overflow-hidden p-2 sm:p-3">
          {winningPanel ? (
            <img
              src={winningPanel}
              alt={scorerFull}
              className="max-h-[68vh] w-auto max-w-full object-contain"
            />
          ) : (
            <div className="h-64 flex items-center justify-center font-impact text-5xl text-manga-white">
              {scorerShort}
            </div>
          )}

          {/* BIG CENTERED ANIMATED SCOREBOARD + GOAL!! OVERLAY */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-4 gap-3">
            {/* Animated GOAL!! Words */}
            <div
              className="animate-goal-word-slam px-6 py-1.5 bg-pitch/85 border-y-2 backdrop-blur-[2px]"
              style={{
                borderColor: accent,
                boxShadow: `0 0 44px ${accent}77`,
              }}
            >
              <div
                className="font-impact text-5xl sm:text-7xl font-black uppercase tracking-wider leading-none"
                style={{
                  color: accent,
                  textShadow: `0 0 32px ${accent}, 0 4px 16px rgba(0,0,0,0.98)`,
                }}
              >
                {isSuperGoal ? "SUPER GOAL!!" : "GOAL!!"}
              </div>
              <div className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.24em] text-manga-white mt-1 drop-shadow">
                ⚽ {scorerShort} · {goalTimeLabel} // {winningUltName}
              </div>
            </div>

            {/* BIG SCORE IN THE MIDDLE WITH ANIMATED FLIP */}
            {hasScoreData && (
              <div
                className="px-6 sm:px-10 py-3.5 sm:py-4 bg-pitch/92 border-2 backdrop-blur-md flex items-center justify-center gap-5 sm:gap-9 shadow-[0_0_70px_rgba(0,0,0,0.95)]"
                style={{
                  borderColor: scoreFlipped ? accent : "rgba(245,245,245,0.35)",
                  boxShadow: scoreFlipped
                    ? `0 0 55px ${accent}66, 0 12px 40px rgba(0,0,0,0.9)`
                    : "0 12px 40px rgba(0,0,0,0.9)",
                }}
              >
                {/* HOME SIDE */}
                <div className="flex flex-col items-center min-w-[90px] sm:min-w-[130px]">
                  <span className="font-mono text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase text-ego-cyan">
                    BLUE LOCK XI
                  </span>
                  <div className="relative mt-1 flex items-center justify-center">
                    {scoreFlipped && isHomeGoal && (
                      <span
                        className="animate-score-plus-one absolute -top-4 -right-6 font-impact text-2xl sm:text-3xl font-black"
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
                      className={`font-impact text-7xl sm:text-9xl font-black leading-none inline-block ${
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
                <div className="flex flex-col items-center">
                  <span className="font-impact text-5xl sm:text-7xl font-black text-manga-white/45 leading-none">
                    -
                  </span>
                  <span className="font-mono text-[10px] font-bold text-amber-300 mt-1">
                    {goalTimeLabel}
                  </span>
                </div>

                {/* AWAY SIDE */}
                <div className="flex flex-col items-center min-w-[90px] sm:min-w-[130px]">
                  <span className="font-mono text-[10px] sm:text-xs font-bold tracking-[0.2em] uppercase text-rose-400 max-w-[150px] truncate">
                    {rivalTeamName}
                  </span>
                  <div className="relative mt-1 flex items-center justify-center">
                    {scoreFlipped && !isHomeGoal && (
                      <span className="animate-score-plus-one absolute -top-4 -right-6 font-impact text-2xl sm:text-3xl font-black text-rose-400">
                        +1
                      </span>
                    )}
                    <span
                      key={`away-score-${shownAway}`}
                      className={`font-impact text-7xl sm:text-9xl font-black leading-none inline-block ${
                        scoreFlipped && !isHomeGoal ? "animate-score-flip" : ""
                      }`}
                      style={{
                        color: !isHomeGoal && scoreFlipped ? "#FF1E56" : "#FB7185",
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

        {/* Compact Footer — Waits for User Click to Continue */}
        <div className="shrink-0 bg-pitch/95 border-t border-manga-white/15 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-xs text-manga-white/75">
            {chainNames.length > 1 ? `CHAIN: ${chainNames.join(" → ")} · ` : ""}
            {resolution.subline}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDismiss();
            }}
            className="manga-cut-badge px-6 py-2 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300"
          >
            CLICK TO CONTINUE &rarr;
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Dramatic ULT vs ULT Manga Clash Window (plays BEFORE ball flight so the player watches the clash,
 * then sees the winning ball shoot/pass/block on the pitch!).
 */
export default function UltVsClashOverlay({
  resolution,
  clash,
  deferGoalCelebration = false,
  onDismiss,
}: UltVsClashOverlayProps) {
  const isGoal =
    resolution.outcome === "HOME_GOAL" || resolution.outcome === "AWAY_GOAL";
  const homeWon = clash.winner === "HOME";
  const winningSide = homeWon ? clash.homeSide : clash.awaySide;

  const [stage, setStage] = useState<"CLASH" | "REVEALED" | "GOAL_CELEBRATION">("CLASH");

  const handleAdvance = useCallback(() => {
    if (stage === "CLASH") {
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
    if (stage !== "CLASH") return;
    const t = window.setTimeout(() => setStage("REVEALED"), 560);
    return () => window.clearTimeout(t);
  }, [stage]);

  useEffect(() => {
    if (stage !== "REVEALED" || !isGoal || deferGoalCelebration) return;
    const t = window.setTimeout(() => setStage("GOAL_CELEBRATION"), 1150);
    return () => window.clearTimeout(t);
  }, [stage, isGoal, deferGoalCelebration]);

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
    return <GoalCelebrationOverlay resolution={resolution} onDismiss={onDismiss} />;
  }

  const revealed = stage === "REVEALED";
  const totalPower = Math.max(1, clash.homeSide.power + clash.awaySide.power);
  const homeBarPct = Math.max(
    18,
    Math.min(82, Math.round((clash.homeSide.power / totalPower) * 100))
  );

  return (
    <div
      role="dialog"
      aria-label="Ult vs Ult Clash"
      onClick={handleAdvance}
      className="fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 cursor-pointer"
    >
      <div
        className="relative w-full max-w-5xl max-h-[92vh] border-2 bg-pitch flex flex-col overflow-hidden shadow-[0_0_90px_rgba(0,209,255,0.45)] animate-cutin-slam"
        style={{
          borderColor: revealed
            ? homeWon
              ? "#00FFA3"
              : "#FF1E56"
            : "#F5C451",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Clash Header */}
        <div className="shrink-0 bg-pitch/95 border-b border-manga-white/15 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em]">
          <span className="px-2.5 py-0.5 bg-amber-400 text-pitch font-black">
            ULT vs ULT CLASH!!
          </span>
          <span className="text-manga-white/75">
            {clash.clashType.replace(/_/g, " ")} · {resolution.matchMinute}&apos;
          </span>
          <button
            type="button"
            onClick={handleAdvance}
            className="px-2.5 py-0.5 border border-manga-white/25 text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan"
          >
            WATCH PLAY &rarr;
          </button>
        </div>

        {/* Split Manga Panels: HOME ULT vs RIVAL ULT */}
        <div className="relative grid grid-cols-1 md:grid-cols-2 bg-black flex-1 min-h-0">
          {/* LEFT: HOME ULT */}
          <div
            className={`relative flex flex-col items-center justify-between p-3 sm:p-4 border-b md:border-b-0 md:border-r border-manga-white/20 transition-all duration-300 ${
              revealed
                ? homeWon
                  ? "bg-ego-cyan/10 ring-2 ring-inset ring-emerald-400"
                  : "opacity-45 grayscale"
                : "bg-ego-cyan/5"
            }`}
          >
            <div className="w-full flex items-center justify-between gap-2 font-mono text-[10px] uppercase mb-2">
              <span className="px-2 py-0.5 bg-ego-cyan text-pitch font-black">
                BLUE LOCK // {CAT_BADGE[clash.homeSide.ultCategory] ?? "ULT"}
              </span>
              <span className="font-impact text-2xl text-ego-cyan leading-none">
                {clash.homeSide.power}
              </span>
            </div>

            <div className="relative w-full flex items-center justify-center bg-black/90 border border-ego-cyan/40 overflow-hidden">
              {clash.homeSide.panelImage ? (
                <img
                  src={clash.homeSide.panelImage}
                  alt={clash.homeSide.actor.card.name}
                  className="max-h-[42vh] w-full object-contain"
                />
              ) : (
                <div className="h-44 flex items-center justify-center font-impact text-3xl text-ego-cyan">
                  {clash.homeSide.actor.card.shortName}
                </div>
              )}
              {revealed && homeWon && (
                <div className="absolute top-2 left-2 px-3 py-1 bg-emerald-400 text-pitch font-impact text-xl uppercase tracking-wider shadow-[0_0_24px_rgba(52,211,153,0.9)]">
                  WINNER!!
                </div>
              )}
            </div>

            <div className="w-full mt-2 text-left">
              <div className="font-mono text-[10px] text-ego-cyan uppercase tracking-wider">
                {clash.homeSide.chainNames.length > 1
                  ? `CHAIN: ${clash.homeSide.chainNames.join(" → ")}`
                  : clash.homeSide.actor.card.name}
              </div>
              <div className="font-impact text-2xl sm:text-3xl font-black uppercase text-manga-white leading-tight">
                {clash.homeSide.ultName}
              </div>
            </div>
          </div>

          {/* Center VS Emblem */}
          <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-16 h-16 rounded-full bg-pitch border-2 border-amber-300 items-center justify-center shadow-[0_0_32px_rgba(245,196,81,0.85)] pointer-events-none">
            <span className="font-impact text-3xl font-black text-amber-300">
              VS
            </span>
          </div>

          {/* RIGHT: RIVAL ULT */}
          <div
            className={`relative flex flex-col items-center justify-between p-3 sm:p-4 transition-all duration-300 ${
              revealed
                ? !homeWon
                  ? "bg-rose-500/15 ring-2 ring-inset ring-rose-500"
                  : "opacity-45 grayscale"
                : "bg-rose-500/5"
            }`}
          >
            <div className="w-full flex items-center justify-between gap-2 font-mono text-[10px] uppercase mb-2">
              <span className="font-impact text-2xl text-rose-400 leading-none">
                {clash.awaySide.power}
              </span>
              <span className="px-2 py-0.5 bg-rose-500 text-manga-white font-black">
                RIVAL // {CAT_BADGE[clash.awaySide.ultCategory] ?? "ULT"}
              </span>
            </div>

            <div className="relative w-full flex items-center justify-center bg-black/90 border border-rose-500/40 overflow-hidden">
              {clash.awaySide.panelImage ? (
                <img
                  src={clash.awaySide.panelImage}
                  alt={clash.awaySide.actor.card.name}
                  className="max-h-[42vh] w-full object-contain"
                />
              ) : (
                <div className="h-44 flex items-center justify-center font-impact text-3xl text-rose-400">
                  {clash.awaySide.actor.card.shortName}
                </div>
              )}
              {revealed && !homeWon && (
                <div className="absolute top-2 right-2 px-3 py-1 bg-rose-500 text-manga-white font-impact text-xl uppercase tracking-wider shadow-[0_0_24px_rgba(244,63,94,0.9)]">
                  WINNER!!
                </div>
              )}
            </div>

            <div className="w-full mt-2 text-right">
              <div className="font-mono text-[10px] text-rose-400 uppercase tracking-wider">
                {clash.awaySide.actor.card.name}
              </div>
              <div className="font-impact text-2xl sm:text-3xl font-black uppercase text-manga-white leading-tight">
                {clash.awaySide.ultName}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Power Bar & Winning Ult Verdict */}
        <div className="shrink-0 bg-pitch/95 border-t border-manga-white/15 px-5 py-3.5 space-y-2.5">
          <div className="w-full h-3 bg-rose-500/75 border border-manga-white/25 overflow-hidden flex">
            <div
              className="h-full bg-ego-cyan transition-all duration-500"
              style={{ width: `${homeBarPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div
                className={`font-impact text-2xl sm:text-3xl font-black uppercase leading-none ${
                  !revealed
                    ? "text-amber-300"
                    : homeWon
                    ? "text-emerald-300"
                    : "text-rose-400"
                }`}
              >
                {!revealed
                  ? "CLASHING ULTS..."
                  : `WINNING ULT: ${winningSide.ultName}!!`}
              </div>
              <div className="font-mono text-[11px] text-manga-white/75 mt-1">
                {revealed
                  ? "Click to watch the play unfold on the pitch!"
                  : "Measuring Ego clash power..."}
              </div>
            </div>

            <button
              type="button"
              onClick={handleAdvance}
              className="manga-cut-badge px-5 py-2 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300"
            >
              WATCH PLAY &rarr;
            </button>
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
  onDismiss: () => void;
}

/**
 * Uncontested Rival Ult Cut-In (plays BEFORE the rival shot flies across the pitch!).
 */
export function RivalUltOverlay({
  resolution,
  rivalUlt,
  deferGoalCelebration = false,
  onDismiss,
}: RivalUltOverlayProps) {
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

  if (!rivalUlt.isUlt && rivalUlt.scored && !deferGoalCelebration) {
    return <GoalCelebrationOverlay resolution={resolution} onDismiss={onDismiss} />;
  }

  return (
    <div
      role="dialog"
      aria-label="Rival Ult Cut-In"
      onClick={onDismiss}
      className="fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 cursor-pointer"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 speed-lines-bg opacity-50"
      />

      <div
        className="relative w-full max-w-5xl max-h-[92vh] border-2 border-rose-500 bg-pitch flex flex-col overflow-hidden animate-cutin-slam shadow-[0_0_90px_rgba(255,30,86,0.5)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 bg-pitch/95 border-b border-manga-white/15 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em]">
          <span className="px-2.5 py-0.5 bg-rose-500 text-manga-white font-black">
            RIVAL {CAT_BADGE[rivalUlt.ultCategory] ?? "ULT"} // {resolution.matchMinute}&apos;
          </span>
          <span className="text-manga-white/85 font-bold">
            {rivalUlt.actor.card.name} — {rivalUlt.ultName}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            className="px-2.5 py-0.5 border border-manga-white/25 text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan"
          >
            {rivalUlt.ultCategory === "SHOOT" ? "WATCH SHOT →" : "WATCH PLAY →"}
          </button>
        </div>

        <div className="relative flex-1 min-h-0 bg-black flex items-center justify-center overflow-hidden p-2 sm:p-3">
          {rivalUlt.panelImage ? (
            <img
              src={rivalUlt.panelImage}
              alt={rivalUlt.actor.card.name}
              className="max-h-[66vh] w-auto max-w-full object-contain"
            />
          ) : (
            <div className="h-64 flex items-center justify-center font-impact text-5xl text-rose-400">
              {rivalUlt.actor.card.shortName}
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-4 flex flex-col items-center text-center px-4">
            <div className="px-5 py-2 bg-pitch/85 border border-rose-500 backdrop-blur-[2px]">
              <div className="font-impact text-3xl sm:text-5xl font-black uppercase tracking-wider leading-none text-rose-400">
                {rivalUlt.actor.card.shortName} // {rivalUlt.ultName}!!
              </div>
            </div>
          </div>
        </div>

        <div className="shrink-0 bg-pitch/95 border-t border-manga-white/15 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="font-mono text-xs text-manga-white/80">
            <span className="text-rose-400 font-bold mr-2">
              RIVAL ULT PWR {rivalUlt.power}
            </span>
            <span className="text-manga-white/40 mr-2">vs</span>
            <span className="text-ego-cyan font-bold">
              YOUR DEF {resolution.homePower}
            </span>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="manga-cut-badge px-6 py-2 bg-rose-500 text-manga-white font-mono text-xs font-bold uppercase tracking-wider hover:bg-rose-400"
          >
            {rivalUlt.ultCategory === "SHOOT" ? "WATCH SHOT →" : "WATCH PLAY →"}
          </button>
        </div>
      </div>
    </div>
  );
}
