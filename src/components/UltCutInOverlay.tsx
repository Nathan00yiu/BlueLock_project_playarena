"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { formatMatchMinute, type RoundResolution } from "@/engine/matchEngine";
import {
  buildHomeUltPresentation,
  getPlayerPortraitImage,
  resolveUltCategory,
  scaleByGameSpeed,
  ULT_TYPE_META,
  type GameSpeed,
} from "@/engine/ultPresentation";
import { FacilityPortrait } from "./FifaCard";
import { arenaAudio } from "@/lib/audio";

interface UltCutInOverlayProps {
  resolution: RoundResolution;
  /** When true, plays before the ball flight on the pitch and prompts the user to watch the play unfold. */
  preFlight?: boolean;
  gameSpeed?: GameSpeed;
  onDismiss: () => void;
}

const INTRO_DURATION_MS = 1050;
const RESULT_AUTO_SKIP_MS = 2000;

/**
 * Two-Step Full-Screen Manga Ult Cut-In Overlay:
 * - STEP 1 (INTRO): Shows the activated Player Name, Ult Name, and Ult Type
 *   (PASS ULT / DRIBBLE ULT / DEFENSE ULT / SHOOTING ULT).
 * - STEP 2 (RESULT): Reveals the full uncropped Ult manga image(s) AND clearly
 *   displays whether the Ult SUCCEEDED or FAILED!
 */
export default function UltCutInOverlay({
  resolution,
  preFlight = false,
  gameSpeed = 1,
  onDismiss,
}: UltCutInOverlayProps) {
  const ultPlayers = resolution.ultParticipants;
  const presentation = buildHomeUltPresentation(resolution);
  const [stage, setStage] = useState<"INTRO" | "RESULT">("INTRO");

  const handleAdvance = useCallback(() => {
    if (stage === "INTRO") {
      setStage("RESULT");
      return;
    }
    onDismiss();
  }, [stage, onDismiss]);

  // Reset to Step 1 whenever a brand-new resolution is presented
  useEffect(() => {
    setStage("INTRO");
  }, [resolution]);

  // Auto-advance from Step 1 (Player / Ult / Type) -> Step 2 (Ult Image + Success/Fail)
  useEffect(() => {
    if (stage !== "INTRO") return;
    const t = window.setTimeout(() => {
      setStage("RESULT");
    }, Math.round(scaleByGameSpeed(INTRO_DURATION_MS, gameSpeed)));
    return () => window.clearTimeout(t);
  }, [stage, gameSpeed]);

  // Play Step 2 Verdict impact audio right as the manga panel & SUCCESS/FAILED stamp lands!
  const succeeded = presentation?.verdict.succeeded;
  useEffect(() => {
    if (stage !== "RESULT" || succeeded === undefined) return;
    arenaAudio.playUltVerdict(succeeded, false);
  }, [stage, succeeded]);

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  // Auto-skip Step 2 (Result) after 2 seconds (scaled by gameSpeed) — no need to click Watch Play!
  const resultAutoSkipMs = Math.round(
    scaleByGameSpeed(RESULT_AUTO_SKIP_MS, gameSpeed)
  );
  useEffect(() => {
    if (stage !== "RESULT") return;
    const t = window.setTimeout(() => {
      onDismissRef.current();
    }, resultAutoSkipMs);
    return () => window.clearTimeout(t);
  }, [stage, resultAutoSkipMs]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onDismiss();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleAdvance();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleAdvance, onDismiss]);

  if (!presentation || ultPlayers.length === 0) return null;

  const { ultTypeMeta, verdict } = presentation;
  const timeLabel = formatMatchMinute(
    resolution.matchMinute,
    resolution.matchAddedMinute
  );
  const totalPower = Math.max(1, resolution.homePower + resolution.awayPower);
  const homePct = Math.max(
    18,
    Math.min(82, Math.round((resolution.homePower / totalPower) * 100))
  );
  const isGoal =
    resolution.outcome === "HOME_GOAL" || resolution.outcome === "AWAY_GOAL";
  const isMultiUlt = ultPlayers.length > 1;

  // =========================================================================
  // STEP 1: ACTIVATION CALLOUT — PLAYER NAME, ULT NAME & ULT TYPE
  // =========================================================================
  if (stage === "INTRO") {
    return (
      <div
        role="dialog"
        aria-label="Ult Activation"
        className="ovl-backdrop fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 safe-top safe-bottom cursor-pointer overflow-y-auto"
        onClick={handleAdvance}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 speed-lines-bg opacity-65"
        />

        <div
          className="ovl-dialog relative w-full max-w-4xl border-y-4 border-x-2 bg-pitch/95 overflow-hidden flex flex-col animate-ult-intro-reveal"
          style={{
            borderColor: ultTypeMeta.color,
            boxShadow: `0 0 95px ${ultTypeMeta.color}66`,
          }}
        >
          {/* Ambient radial glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              background: `radial-gradient(circle at 50% 45%, ${ultTypeMeta.color}, transparent 68%)`,
            }}
          />

          {/* Top Metadata Strip */}
          <div className="ovl-header relative z-10 shrink-0 border-b border-manga-white/15 px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em]">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-2.5 py-0.5 font-black text-pitch"
                style={{ backgroundColor: ultTypeMeta.color }}
              >
                {ultTypeMeta.label}
              </span>
              <span className="text-manga-white/70">
                BLUE LOCK XI // {timeLabel}
              </span>
              {resolution.usedFlow && (
                <span className="px-2 py-0.5 bg-amber-300 text-pitch font-black">
                  FLOW +32%!!
                </span>
              )}
            </div>
            <span className="px-2 py-0.5 border border-manga-white/25 text-manga-white/80">
              STEP 1 / 2 · CLICK TO REVEAL &raquo;
            </span>
          </div>

          {/* Main Activation Centerpiece: Big Player Portrait + Player Name / Ult Name / Ult Type */}
          <div className="ovl-intro-side relative z-10 px-4 sm:px-8 lg:px-10 py-4 sm:py-5 lg:py-10 flex flex-row items-center justify-center gap-4 sm:gap-7 lg:gap-9">
            {/* Large Recognizable Player Portrait Card */}
            <div
              className="ovl-intro-portrait relative w-32 h-40 sm:w-40 sm:h-48 lg:w-52 lg:h-64 shrink-0 border-2 bg-gradient-to-b from-black/75 via-pitch to-black overflow-hidden flex items-end justify-center shadow-2xl"
              style={{
                borderColor: presentation.actorAccentColor,
                boxShadow: `0 0 42px ${presentation.actorAccentColor}55`,
              }}
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-30"
                style={{
                  background: `radial-gradient(circle at 50% 35%, ${presentation.actorAccentColor}, transparent 72%)`,
                }}
              />
              {presentation.playerImage ? (
                <img
                  src={presentation.playerImage}
                  alt={presentation.playerName}
                  className="relative z-10 w-full h-full object-contain object-bottom drop-shadow-[0_6px_18px_rgba(0,0,0,0.9)]"
                />
              ) : (
                <div className="relative z-10 w-full h-full p-2">
                  <FacilityPortrait card={presentation.playerCard} />
                </div>
              )}

              {/* Rarity & Position Corner Badges */}
              <div className="absolute top-2 left-2 z-20 flex items-center gap-1 font-mono text-[9px] font-black uppercase">
                <span
                  className="px-1.5 py-0.5 text-pitch"
                  style={{ backgroundColor: presentation.actorAccentColor }}
                >
                  {presentation.playerRarity}
                </span>
                <span className="px-1.5 py-0.5 bg-pitch/85 border border-manga-white/30 text-manga-white">
                  {presentation.playerPosition}
                </span>
              </div>
              {presentation.playerJerseyNumber && (
                <span className="absolute top-2 right-2 z-20 px-1.5 py-0.5 bg-pitch/85 border border-manga-white/25 font-mono text-[9px] font-bold text-manga-white/85">
                  {presentation.playerJerseyNumber}
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-pitch via-pitch/85 to-transparent px-2.5 py-1.5 text-center">
                <div className="font-impact text-lg font-black uppercase tracking-wide text-manga-white leading-none truncate">
                  {presentation.playerShortName}
                </div>
              </div>
            </div>

            {/* Activation Text Block */}
            <div className="flex flex-col items-center md:items-start text-center md:text-left gap-3 max-w-2xl min-w-0">
              {/* Ult Type Pill */}
              <div
                className="manga-cut-badge px-5 py-1.5 font-mono text-xs sm:text-sm font-black uppercase tracking-[0.28em] text-pitch shadow-xl"
                style={{
                  backgroundColor: ultTypeMeta.color,
                  boxShadow: `0 0 30px ${ultTypeMeta.color}88`,
                }}
              >
                ⚡ {ultTypeMeta.label} ACTIVATED
              </div>

              {/* Player Name */}
              <div>
                <div className="font-mono text-[10px] sm:text-xs font-bold uppercase tracking-[0.26em] text-manga-white/60">
                  PLAYER
                </div>
                <div
                  className="font-impact text-3xl sm:text-4xl font-black uppercase tracking-wide leading-none mt-0.5"
                  style={{ color: presentation.actorAccentColor }}
                >
                  {presentation.playerName}
                </div>
                {presentation.playerJapaneseName && (
                  <div className="font-mono text-[10px] text-manga-white/55 tracking-[0.18em] mt-0.5">
                    {presentation.playerJapaneseName}
                  </div>
                )}
              </div>

              {/* Huge Ult Name */}
              <div className="space-y-1.5">
                <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-manga-white/55">
                  ULTIMATE TECHNIQUE
                </div>
                <h2
                  className="font-impact text-4xl sm:text-5xl md:text-6xl font-black uppercase tracking-tight leading-[0.94] text-manga-white"
                  style={{
                    textShadow: `0 0 34px ${ultTypeMeta.color}aa, 0 4px 16px rgba(0,0,0,0.95)`,
                  }}
                >
                  {presentation.ultName}
                </h2>
                <div
                  className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-[0.24em] pt-0.5"
                  style={{ color: ultTypeMeta.color }}
                >
                  {ultTypeMeta.tagline}
                </div>
              </div>
            </div>
          </div>

          {/* Multi-Ult Chain / Combo Breakdown with Player Portraits */}
          {isMultiUlt && (
            <div className="relative z-10 mx-6 mb-5 border border-manga-white/20 bg-pitch/85 px-4 py-2.5 flex flex-wrap items-center justify-center gap-2 font-mono text-[10px] uppercase">
              <span className="px-2 py-0.5 bg-amber-300 text-pitch font-black">
                {ultPlayers.length}× ULT COMBO
              </span>
              {ultPlayers.map((p, idx) => {
                const cat = resolveUltCategory(resolution, p);
                const meta = ULT_TYPE_META[cat];
                const thumb = getPlayerPortraitImage(p.actor.card);
                return (
                  <React.Fragment key={`intro-chain-${p.actor.slotIndex}-${idx}`}>
                    {idx > 0 && <span className="text-manga-white/40">&rarr;</span>}
                    <span className="px-2 py-1 border border-manga-white/20 bg-black/60 text-manga-white inline-flex items-center gap-1.5">
                      {thumb && (
                        <img
                          src={thumb}
                          alt={p.actor.card.shortName}
                          className="w-6 h-6 rounded-full object-cover object-top border border-manga-white/35 bg-pitch shrink-0"
                        />
                      )}
                      <strong style={{ color: meta.color }}>{meta.shortLabel}</strong>{" "}
                      {p.actor.card.shortName}: {p.actionName}
                    </span>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {/* Bottom Progress Bar Hint */}
          <div className="relative z-10 border-t border-manga-white/15 bg-black/70 px-5 py-2.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-manga-white/65">
            <span>REVEALING ULT PANEL &amp; OUTCOME...</span>
            <span style={{ color: ultTypeMeta.color }} className="font-bold">
              CLICK / SPACE TO SKIP &rarr;
            </span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STEP 2: ULT IMAGE + CLEAR SUCCESS / FAILED RESULT VERDICT
  // =========================================================================
  return (
    <div
      role="dialog"
      aria-label="Ult Result"
      className="ovl-backdrop fixed inset-0 z-50 bg-pitch/88 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 safe-top safe-bottom cursor-pointer"
      onClick={onDismiss}
    >
      <div
        className={`ovl-dialog relative w-full max-w-5xl max-h-[90dvh] border-2 bg-pitch flex flex-col overflow-hidden animate-cutin-slide ${
          isGoal && verdict.succeeded ? "animate-impact-shake" : ""
        }`}
        style={{
          borderColor: verdict.accentColor,
          boxShadow: `0 0 75px ${verdict.accentColor}66`,
        }}
      >
        {/* Top Identity Bar: Player Portrait + Ult Type + Player Name + Ult Name + Verdict Pill */}
        <div className="ovl-header relative z-20 shrink-0 border-b border-manga-white/15 bg-pitch/95 px-4 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em]">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div
              className="ovl-clash-avatar w-9 h-9 rounded-full border-2 overflow-hidden bg-pitch shrink-0 flex items-center justify-center"
              style={{ borderColor: presentation.actorAccentColor }}
            >
              {presentation.playerImage ? (
                <img
                  src={presentation.playerImage}
                  alt={presentation.playerName}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <FacilityPortrait card={presentation.playerCard} />
              )}
            </div>
            <span
              className="px-2.5 py-0.5 font-black text-pitch shadow-lg"
              style={{ backgroundColor: ultTypeMeta.color }}
            >
              {ultTypeMeta.label}
            </span>
            <span className="font-bold text-manga-white">
              {presentation.playerName}
            </span>
            <span className="text-manga-white/45">//</span>
            <span
              className="font-bold"
              style={{ color: ultTypeMeta.color }}
            >
              {presentation.ultName}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-manga-white/60">{timeLabel}</span>
            {resolution.usedFlow && (
              <span className="px-2 py-0.5 bg-amber-300 text-pitch font-black">
                FLOW +32%!!
              </span>
            )}
            <span
              className="px-2.5 py-0.5 font-black shadow-lg"
              style={{
                backgroundColor: verdict.accentColor,
                color: verdict.succeeded ? "#050507" : "#F5F5F5",
              }}
            >
              {verdict.shortStatus}
            </span>
          </div>
        </div>

        {/* Centered Uncropped Manga Ult Image Stage + Prominent SUCCESS / FAILED Stamp */}
        <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-black flex items-center justify-center">
          {!isMultiUlt ? (
            <div className="relative w-full h-full flex items-center justify-center bg-pitch">
              {presentation.panelImage ? (
                <>
                  <img
                    src={presentation.panelImage}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-20 scale-110 pointer-events-none"
                  />
                  <img
                    key={presentation.panelImage}
                    src={presentation.panelImage}
                    alt={`${presentation.playerName} — ${presentation.ultName}`}
                    className={`relative z-10 w-auto max-w-full max-h-full object-contain pointer-events-none ${
                      verdict.succeeded
                        ? "contrast-110"
                        : "opacity-80 grayscale-[28%]"
                    }`}
                  />
                </>
              ) : presentation.fallbackPortrait ? (
                <img
                  src={presentation.fallbackPortrait}
                  alt={`${presentation.playerName} — ${presentation.ultName}`}
                  className={`relative z-10 max-h-full object-contain pointer-events-none ${
                    verdict.succeeded ? "" : "opacity-75 grayscale-[25%]"
                  }`}
                />
              ) : (
                <div className="w-full h-[320px] speed-lines-bg opacity-70 flex flex-col items-center justify-center gap-2 pointer-events-none">
                  <div className="font-impact text-5xl text-manga-white uppercase">
                    {presentation.impactWord}
                  </div>
                  <div className="font-mono text-xs text-manga-white/75 uppercase">
                    {presentation.playerName} — {presentation.ultName}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* MULTI-ULT SPLIT SHOWCASE (2 or 3 uncropped manga pages side by side) */
            <div className="relative w-full flex bg-pitch">
              {ultPlayers.map((p, idx) => {
                const pCat = resolveUltCategory(resolution, p);
                const pMeta = ULT_TYPE_META[pCat];
                const imgSrc =
                  p.panelImage ||
                  p.actor.card.panelImage ||
                  p.actor.card.cutoutImage ||
                  "";
                return (
                  <div
                    key={`split-${p.actor.slotIndex}-${idx}`}
                    className="relative flex-1 min-w-0 overflow-hidden border-r last:border-r-0 border-manga-white/25 flex items-center justify-center bg-pitch"
                  >
                    {imgSrc ? (
                      <>
                        <img
                          src={imgSrc}
                          alt=""
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-20 scale-110 pointer-events-none"
                        />
                        <img
                          src={imgSrc}
                          alt={`${p.actor.card.name} — ${p.actionName}`}
                          className={`relative z-10 w-full max-h-[60vh] object-contain pointer-events-none ${
                            verdict.succeeded
                              ? ""
                              : "opacity-80 grayscale-[25%]"
                          }`}
                        />
                      </>
                    ) : (
                      <div className="w-full h-[300px] speed-lines-bg opacity-70" />
                    )}

                    <div className="absolute bottom-2.5 left-2.5 right-2.5 z-20 flex items-end gap-2">
                      <div
                        className="w-10 h-10 rounded-full border-2 overflow-hidden bg-pitch shrink-0 shadow-lg"
                        style={{ borderColor: p.actor.card.accentColor }}
                      >
                        {getPlayerPortraitImage(p.actor.card) ? (
                          <img
                            src={getPlayerPortraitImage(p.actor.card)}
                            alt={p.actor.card.name}
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <FacilityPortrait card={p.actor.card} />
                        )}
                      </div>
                      <div className="flex flex-col gap-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1">
                          <span
                            className="px-2 py-0.5 font-mono text-[9px] font-black text-pitch uppercase tracking-wider shadow-lg"
                            style={{ backgroundColor: pMeta.color }}
                          >
                            {pMeta.label}
                          </span>
                          <span className="px-2 py-0.5 font-mono text-[9px] font-bold bg-pitch/90 text-manga-white uppercase border border-manga-white/25">
                            #{idx + 1} {p.actor.card.name}
                          </span>
                        </div>
                        <span className="font-mono text-[9px] font-bold uppercase text-manga-white bg-pitch/85 px-2 py-0.5 self-start border border-manga-white/25">
                          {p.actionName}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {resolution.synergyTitle && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 px-3 py-1 bg-pitch/90 border border-amber-300/80 text-amber-200 font-mono text-[10px] font-bold uppercase tracking-[0.18em] shadow-xl whitespace-nowrap">
                  {resolution.synergyTitle}
                </div>
              )}
            </div>
          )}

          {/* PROMINENT SUCCESS / FAILED VERDICT STAMP OVER THE ULT IMAGE */}
          <div className="ovl-stamp-wrap pointer-events-none absolute inset-x-0 bottom-4 z-30 flex justify-center px-4">
            <div
              className="ovl-stamp-box animate-ult-verdict-stamp px-6 sm:px-8 py-2.5 sm:py-3 bg-pitch/90 border-2 backdrop-blur-sm text-center"
              style={{
                borderColor: verdict.accentColor,
                boxShadow: `0 0 42px ${verdict.accentColor}77, 0 8px 28px rgba(0,0,0,0.92)`,
              }}
            >
              <div className="flex items-center justify-center gap-2 font-mono text-[10px] sm:text-xs font-black uppercase tracking-[0.24em]">
                <span style={{ color: ultTypeMeta.color }}>
                  {ultTypeMeta.label}
                </span>
                <span className="text-manga-white/40">•</span>
                <span
                  style={{ color: verdict.accentColor }}
                >
                  {verdict.detailLabel}
                </span>
              </div>
              <div
                className="ovl-stamp-title font-impact text-3xl sm:text-5xl font-black uppercase tracking-wider leading-none mt-1"
                style={{
                  color: verdict.accentColor,
                  textShadow: `0 0 28px ${verdict.accentColor}aa, 0 3px 12px rgba(0,0,0,0.98)`,
                }}
              >
                {verdict.stampLabel}
              </div>
            </div>
          </div>
        </div>

        {/* COMPACT BOTTOM BROADCAST BAR */}
        <div
          className="ovl-footer relative z-20 shrink-0 border-t-2 bg-pitch px-5 py-3.5"
          style={{ borderColor: verdict.accentColor }}
        >
          {/* Auto-skip 2s progress line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-manga-white/10 overflow-hidden"
          >
            <div
              className="h-full w-full animate-ult-autoskip-drain"
              style={{
                backgroundColor: verdict.accentColor,
                animationDuration: `${resultAutoSkipMs}ms`,
              }}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="ovl-clash-verdict font-impact text-2xl md:text-3xl font-black uppercase tracking-wide leading-none"
                  style={{ color: verdict.accentColor }}
                >
                  {resolution.headline}
                </span>
                {resolution.scorerName && (
                  <span className="font-mono text-[10px] font-bold uppercase px-2 py-0.5 border border-amber-300/70 bg-amber-400/15 text-amber-200">
                    ⚽ {resolution.scorerName} ({timeLabel})
                  </span>
                )}
              </div>
              <div className="font-mono text-[11px] text-manga-white/75 mt-1 truncate max-w-xl">
                {resolution.subline}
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
                      background: verdict.succeeded
                        ? `linear-gradient(90deg, ${verdict.accentColor}, #F5F5F5)`
                        : `linear-gradient(90deg, #0066FF, ${verdict.accentColor})`,
                    }}
                  />
                </div>
              </div>

              <span className="shrink-0 whitespace-nowrap font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.18em] text-manga-white/55">
                {preFlight ? "AUTO · TAP TO SKIP" : "TAP TO SKIP"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
