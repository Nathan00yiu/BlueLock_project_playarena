"use client";

import React, { useEffect, useState } from "react";
import type { RoundResolution } from "@/engine/matchEngine";

interface UltCutInOverlayProps {
  resolution: RoundResolution;
  /** When true, plays as the Step-1 pre-flight Ult activation anime BEFORE the ball flies on the pitch (no goal spoiler!). */
  preFlight?: boolean;
  onDismiss: () => void;
}

/**
 * Full-Screen Cinema Single- or Multi-Ult Manga Cut-In Overlay:
 * - Only renders players who ACTUALLY fired an Ult (never shows cooling-down or no-Ult players!).
 * - Uses full viewport (w-screen h-screen) with `object-contain` so the entire manga page spread
 *   is displayed cleanly without ever getting cropped or cut off.
 * - Multi-Ult combos play each player's full-screen manga page in sequence, then reveal a
 *   full-screen side-by-side split showcase!
 */
export default function UltCutInOverlay({
  resolution,
  preFlight = false,
  onDismiss,
}: UltCutInOverlayProps) {
  const ultPlayers = resolution.ultParticipants;
  const isMultiUlt = ultPlayers.length > 1;
  const [step, setStep] = useState<number>(isMultiUlt ? 0 : ultPlayers.length);

  // Auto-advance multi-ult sequence beats smoothly
  useEffect(() => {
    if (!isMultiUlt || step >= ultPlayers.length) return;
    const t = window.setTimeout(() => {
      setStep((s) => s + 1);
    }, 950);
    return () => window.clearTimeout(t);
  }, [isMultiUlt, step, ultPlayers.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (isMultiUlt && step < ultPlayers.length) {
          setStep(ultPlayers.length);
        } else {
          onDismiss();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMultiUlt, step, ultPlayers.length, onDismiss]);

  if (ultPlayers.length === 0) return null;

  const isSuperGoal = resolution.shotTier === "SUPER_GOAL";
  const isSteal = resolution.shotTier === "STEAL";
  const isSuperClear = resolution.shotTier === "SUPER_CLEAR";
  const isHomeSuccess =
    resolution.outcome === "HOME_GOAL" ||
    resolution.outcome === "HOME_DEFENSE_SAVE";
  const isGoal =
    resolution.outcome === "HOME_GOAL" || resolution.outcome === "AWAY_GOAL";

  const bannerColor = preFlight
    ? resolution.actionType === "PASS_ULT"
      ? "#A855F7"
      : resolution.actionType === "DRIBBLE_ULT"
      ? "#34D399"
      : resolution.phase === "DEFENSE"
      ? "#10B981"
      : "#F5C451"
    : isSuperGoal
    ? "#F5C451"
    : isSteal
    ? "#00FFA3"
    : isSuperClear
    ? "#10B981"
    : resolution.shotTier === "NORMAL_BLOCK"
    ? "#38BDF8"
    : resolution.outcome === "HOME_GOAL"
    ? "#00D1FF"
    : resolution.outcome === "HOME_CLOSE_MISS"
    ? "#F59E0B"
    : "#FF1E56";

  const tierLabel = preFlight
    ? resolution.actionType === "PASS_ULT"
      ? "PASS ULT ACTIVATED!!"
      : resolution.actionType === "DRIBBLE_ULT"
      ? "DRIBBLE ULT ACTIVATED!!"
      : resolution.phase === "DEFENSE"
      ? "DEFENSE ULT ACTIVATED!!"
      : "SHOOT ULT ACTIVATED!!"
    : resolution.actionType === "PASS_ULT"
    ? resolution.ballRecovered
      ? "PASS ULT!! CHAIN READY"
      : "PASS ULT INTERCEPTED"
    : resolution.actionType === "DRIBBLE_ULT"
    ? resolution.ballRecovered
      ? "DRIBBLE ULT!! PA BREACH"
      : "DRIBBLE STOPPED"
    : isSuperGoal
    ? "SUPER GOAL"
    : resolution.shotTier === "GOAL"
    ? "GOAL"
    : isSteal
    ? "CLEAN STEAL"
    : isSuperClear
    ? "SUPER CLEAR"
    : resolution.shotTier === "NORMAL_BLOCK"
    ? "NORMAL BLOCK"
    : resolution.outcome === "HOME_CLOSE_MISS"
    ? "CROSSBAR // BLOCKED"
    : resolution.shotTier === "BLOCKED"
    ? "SHOT BLOCKED"
    : "CONCEDED";

  const totalPower = Math.max(1, resolution.homePower + resolution.awayPower);
  const homePct = Math.max(
    18,
    Math.min(82, Math.round((resolution.homePower / totalPower) * 100))
  );

  // =========================================================================
  // BEAT 0..N-1: FULL-SCREEN SEQUENTIAL INDIVIDUAL ULT MANGA PAGE
  // =========================================================================
  if (isMultiUlt && step < ultPlayers.length) {
    const p = ultPlayers[step];
    const actor = p.actor;
    const ult =
      resolution.phase === "ATTACK"
        ? actor.card.attackUlt
        : actor.card.defenseUlt;
    const isFinalUlt = step === ultPlayers.length - 1;
    const roleBeat =
      p.ultCategory === "PASS"
        ? "PASS ULT // CHAIN SETUP"
        : p.ultCategory === "DRIBBLE"
        ? "DRIBBLE ULT // PA BREAKTHROUGH"
        : p.ultCategory === "SHOOT"
        ? "SHOOT ULT // FINISHER"
        : p.ultCategory === "DEFENSE"
        ? "DEFENSE ULT // LOCKDOWN"
        : resolution.phase === "ATTACK"
        ? isFinalUlt
          ? "FINISHING ULT"
          : "SUPER PASS // SETUP ULT"
        : isFinalUlt
        ? "LOCKDOWN ULT"
        : "PRESSURE // ASSIST ULT";

    return (
      <div
        className="fixed inset-0 z-50 bg-pitch/85 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
        onClick={() => setStep((s) => s + 1)}
      >
        <div
          key={`beat-${actor.slotIndex}-${step}`}
          className="relative w-full max-w-4xl max-h-[88vh] border-2 bg-pitch flex flex-col overflow-hidden animate-cutin-slide"
          style={{
            borderColor: actor.card.accentColor,
            boxShadow: `0 0 70px ${actor.card.accentColor}66`,
          }}
        >
          {/* Uncropped Manga Page Stage */}
          <div className="relative flex-1 min-h-0 w-full flex items-center justify-center bg-pitch overflow-hidden">
            {p.panelImage ? (
              <>
                <img
                  src={p.panelImage}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-20 scale-110 pointer-events-none"
                />
                <img
                  src={p.panelImage}
                  alt={`${actor.card.name} combo Ult`}
                  className="relative z-10 w-full max-h-[68vh] object-contain pointer-events-none"
                />
              </>
            ) : (
              <div className="w-full h-[360px] speed-lines-bg opacity-70 pointer-events-none" />
            )}

            <div className="absolute top-3 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.2em]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 bg-amber-300 text-pitch font-bold shadow-lg">
                  COMBO {step + 1} / {ultPlayers.length}
                </span>
                <span
                  className="px-2.5 py-0.5 font-bold text-pitch shadow-lg"
                  style={{ backgroundColor: actor.card.accentColor }}
                >
                  {roleBeat}
                </span>
              </div>
              <span className="font-mono text-[10px] tracking-[0.18em] text-manga-white/85 bg-pitch/80 px-2 py-0.5 border border-manga-white/25">
                CLICK TO SKIP &raquo;
              </span>
            </div>
          </div>

          <div
            className="relative z-20 shrink-0 border-t-2 bg-pitch px-5 py-3 flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: actor.card.accentColor }}
          >
            <div className="flex items-baseline flex-wrap gap-3">
              <h2
                className="font-impact text-3xl md:text-4xl font-black uppercase tracking-tight leading-none"
                style={{
                  color: "#F5F5F5",
                  textShadow: `0 0 20px ${actor.card.accentColor}`,
                }}
              >
                {ult.impactWord}
              </h2>
              <span
                className="font-mono text-xs font-bold uppercase tracking-[0.18em]"
                style={{ color: actor.card.accentColor }}
              >
                {ult.name}
              </span>
            </div>
            <div className="font-mono text-[11px] text-manga-white/75 tracking-[0.16em] uppercase">
              {actor.card.name} // {actor.card.japaneseName}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // FINAL FRAME: FULL-SCREEN SINGLE OR SPLIT-SCREEN MULTI-ULT CELEBRATION
  // =========================================================================
  const leadUlt = ultPlayers[ultPlayers.length - 1];
  const primaryUltSkill =
    resolution.phase === "ATTACK"
      ? leadUlt.actor.card.attackUlt
      : leadUlt.actor.card.defenseUlt;

  return (
    <div
      className="fixed inset-0 z-50 bg-pitch/85 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        className={`relative w-full max-w-5xl max-h-[90vh] border-2 bg-pitch flex flex-col overflow-hidden animate-cutin-slide ${
          isGoal && !preFlight ? "animate-impact-shake" : ""
        }`}
        style={{
          borderColor: bannerColor,
          boxShadow:
            isSuperGoal || isSteal
              ? `0 0 75px ${bannerColor}77`
              : `0 0 50px ${bannerColor}55`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Centered Manga Page Stage (fits entire page with zero cropping!) */}
        <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-pitch">
          {ultPlayers.length === 1 ? (
            <div className="relative w-full flex items-center justify-center bg-pitch">
              {leadUlt.panelImage ? (
                <>
                  <img
                    src={leadUlt.panelImage}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-20 scale-110 pointer-events-none"
                  />
                  <img
                    key={leadUlt.panelImage}
                    src={leadUlt.panelImage}
                    alt={`${leadUlt.actor.card.name} — ${tierLabel}`}
                    className={`relative z-10 w-full max-h-[68vh] object-contain pointer-events-none ${
                      preFlight || isSuperGoal || isSteal
                        ? "contrast-110"
                        : resolution.shotTier === "BLOCKED" ||
                          resolution.shotTier === "CONCEDED"
                        ? "opacity-75 grayscale-[25%]"
                        : ""
                    }`}
                  />
                </>
              ) : (
                <div className="w-full h-[340px] speed-lines-bg opacity-70 pointer-events-none" />
              )}

              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-20 z-10"
                style={{
                  background:
                    "linear-gradient(180deg, rgba(5,5,7,0.82) 0%, transparent 100%)",
                }}
              />

              <div className="absolute top-3 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.2em]">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-2.5 py-0.5 font-bold text-pitch shadow-lg"
                    style={{ backgroundColor: leadUlt.actor.card.accentColor }}
                  >
                    {resolution.matchMinute}&apos; // {resolution.phase} ULT
                  </span>
                  <span
                    className="px-2.5 py-0.5 font-bold text-pitch shadow-lg"
                    style={{ backgroundColor: bannerColor }}
                  >
                    {tierLabel}
                  </span>
                  {!preFlight && resolution.scorerShortName && (
                    <span className="px-2.5 py-0.5 bg-manga-white text-pitch font-bold shadow-lg">
                      ⚽ {resolution.scorerShortName} {resolution.matchMinute}&apos;
                    </span>
                  )}
                  {resolution.usedFlow && (
                    <span className="px-2.5 py-0.5 bg-amber-300 text-pitch font-bold shadow-lg">
                      FLOW +35%!!
                    </span>
                  )}
                </div>

                <div className="hidden sm:flex items-center gap-2 bg-pitch/80 px-2.5 py-0.5 border border-manga-white/25">
                  <span
                    className="font-bold"
                    style={{ color: leadUlt.actor.card.accentColor }}
                  >
                    {primaryUltSkill.name}
                  </span>
                  <span className="text-manga-white/60">
                    // {leadUlt.actor.card.shortName}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            /* MULTI-ULT SPLIT SHOWCASE (2 or 3 uncropped manga pages side by side!) */
            <div className="relative w-full flex bg-pitch">
              {ultPlayers.map((p, idx) => (
                <div
                  key={`split-${p.actor.slotIndex}-${idx}`}
                  className="relative flex-1 min-w-0 overflow-hidden border-r last:border-r-0 border-manga-white/25 flex items-center justify-center bg-pitch"
                >
                  {p.panelImage ? (
                    <>
                      <img
                        src={p.panelImage}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-20 scale-110 pointer-events-none"
                      />
                      <img
                        src={p.panelImage}
                        alt={p.actor.card.name}
                        className="relative z-10 w-full max-h-[64vh] object-contain pointer-events-none"
                      />
                    </>
                  ) : (
                    <div className="w-full h-[320px] speed-lines-bg opacity-70" />
                  )}

                  <div className="absolute bottom-2.5 left-2.5 z-20 flex flex-col gap-1">
                    <span
                      className="self-start px-2 py-0.5 font-mono text-[9px] font-bold text-pitch uppercase tracking-wider shadow-lg"
                      style={{ backgroundColor: p.actor.card.accentColor }}
                    >
                      #{idx + 1} {p.actor.card.shortName}
                    </span>
                    <span className="font-mono text-[9px] font-bold uppercase text-manga-white bg-pitch/85 px-2 py-0.5 self-start border border-manga-white/25">
                      {p.actionName}
                    </span>
                  </div>
                </div>
              ))}

              <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] whitespace-nowrap">
                <span
                  className="px-2.5 py-0.5 font-bold text-pitch shadow-xl"
                  style={{ backgroundColor: bannerColor }}
                >
                  {tierLabel} {resolution.matchMinute}&apos;
                </span>
                {!preFlight && resolution.scorerShortName && (
                  <span className="px-2.5 py-0.5 bg-manga-white text-pitch font-bold shadow-xl">
                    ⚽ {resolution.scorerShortName} {resolution.matchMinute}&apos;
                  </span>
                )}
                {resolution.synergyTitle && (
                  <span className="px-2.5 py-0.5 bg-pitch/90 border border-amber-300/80 text-amber-200 font-bold shadow-xl">
                    {resolution.synergyTitle}
                  </span>
                )}
                {resolution.usedFlow && (
                  <span className="px-2 py-0.5 bg-amber-300 text-pitch font-bold">
                    FLOW +35%!!
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* COMPACT BOTTOM BROADCAST BAR */}
        <div
          className="relative z-20 shrink-0 border-t-2 bg-pitch px-5 py-3.5"
          style={{ borderColor: bannerColor }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span
                  className="font-impact text-2xl md:text-3xl font-black uppercase tracking-wide leading-none"
                  style={{ color: bannerColor }}
                >
                  {preFlight
                    ? `${leadUlt.actor.card.shortName} — ${leadUlt.actionName}!!`
                    : resolution.headline}
                </span>
                {!preFlight && resolution.scorerName && (
                  <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 border border-amber-300/70 bg-amber-400/15 text-amber-200">
                    ⚽ {resolution.scorerName} ({resolution.matchMinute}&apos;)
                  </span>
                )}
                {!preFlight &&
                  resolution.phase === "DEFENSE" &&
                  resolution.ballRecovered !== null && (
                  <span
                    className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 border ${
                      resolution.ballRecovered
                        ? "border-emerald-400/70 bg-emerald-400/15 text-emerald-300"
                        : "border-amber-400/70 bg-amber-400/15 text-amber-300"
                    }`}
                  >
                    {resolution.ballRecovered ? "BALL RECOVERED" : "LOOSE BALL"}
                  </span>
                )}
              </div>
              <div className="font-mono text-[11px] text-manga-white/70 mt-0.5 truncate max-w-xl">
                {preFlight
                  ? "Click to watch the ball play out on the pitch!"
                  : resolution.subline}
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="hidden md:flex flex-col items-end gap-1 font-mono text-xs min-w-[170px]">
                <div className="flex items-center gap-2">
                  <span className="font-impact text-2xl text-ego-cyan leading-none">
                    {resolution.homePower}
                  </span>
                  <span className="text-manga-white/40 text-[10px]">VS</span>
                  <span className="font-impact text-2xl text-rose-400 leading-none">
                    {resolution.awayPower}
                  </span>
                </div>
                <div className="w-full h-2 bg-rose-500/35 border border-manga-white/20 overflow-hidden flex">
                  <div
                    className="h-full transition-all duration-500"
                    style={{
                      width: `${homePct}%`,
                      background: isHomeSuccess
                        ? `linear-gradient(90deg, ${bannerColor}, #F5F5F5)`
                        : `linear-gradient(90deg, #0066FF, ${bannerColor})`,
                    }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={onDismiss}
                className="manga-cut-badge px-5 py-2.5 bg-manga-white text-pitch font-mono text-xs font-bold uppercase tracking-[0.18em] hover:bg-ego-cyan transition-colors"
              >
                {preFlight
                  ? resolution.phase === "ATTACK" &&
                    resolution.actionType !== "PASS_ULT" &&
                    resolution.actionType !== "DRIBBLE_ULT"
                    ? "WATCH SHOT →"
                    : "WATCH PLAY →"
                  : "CONTINUE →"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
