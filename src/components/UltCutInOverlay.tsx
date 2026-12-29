"use client";

import React from "react";
import type { RoundResolution } from "@/engine/matchEngine";

interface UltCutInOverlayProps {
  resolution: RoundResolution;
  onDismiss: () => void;
}

export default function UltCutInOverlay({
  resolution,
  onDismiss,
}: UltCutInOverlayProps) {
  const isHomeSuccess =
    resolution.outcome === "HOME_GOAL" ||
    resolution.outcome === "HOME_DEFENSE_SAVE";
  const isGoal =
    resolution.outcome === "HOME_GOAL" || resolution.outcome === "AWAY_GOAL";

  const actor = resolution.homeActor;
  const ult =
    resolution.phase === "ATTACK"
      ? actor.card.attackUlt
      : actor.card.defenseUlt;

  const totalPower = Math.max(1, resolution.homePower + resolution.awayPower);
  const homePct = Math.max(
    18,
    Math.min(82, Math.round((resolution.homePower / totalPower) * 100))
  );

  const bannerColor =
    resolution.outcome === "HOME_GOAL"
      ? "#00D1FF"
      : resolution.outcome === "HOME_DEFENSE_SAVE"
      ? "#10B981"
      : resolution.outcome === "HOME_CLOSE_MISS"
      ? "#F5C451"
      : "#FF1E56";

  return (
    <div
      className="fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onDismiss}
    >
      <div
        className={`relative w-full max-w-4xl border-2 bg-pitch overflow-hidden animate-cutin-slide ${
          isGoal ? "animate-impact-shake" : ""
        }`}
        style={{
          borderColor: bannerColor,
          boxShadow: `0 0 60px ${bannerColor}55`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Background Manga Panel */}
        <div className="relative h-[260px] md:h-[320px] overflow-hidden bg-pitch">
          {actor.card.panelImage ? (
            <img
              src={actor.card.panelImage}
              alt={actor.card.name}
              className="w-full h-full object-cover opacity-55 scale-105"
            />
          ) : (
            <div className="w-full h-full speed-lines-bg opacity-70" />
          )}

          {/* Diagonal Color Wash + Halftone */}
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background: `linear-gradient(108deg, rgba(5,5,7,0.96) 28%, ${actor.card.accentColor}44 65%, rgba(5,5,7,0.88) 100%)`,
            }}
          />

          {/* Foreground Character Cutout */}
          {actor.card.cutoutImage && (
            <img
              src={actor.card.cutoutImage}
              alt={actor.card.name}
              className="absolute right-4 bottom-0 h-[96%] object-contain drop-shadow-[0_0_24px_rgba(0,0,0,0.9)] pointer-events-none"
            />
          )}

          {/* Left Manga Impact Typography */}
          <div className="relative z-10 h-full flex flex-col justify-between p-6 md:p-8 max-w-xl">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em]">
              <span
                className="px-2.5 py-0.5 font-bold text-pitch"
                style={{ backgroundColor: actor.card.accentColor }}
              >
                ROUND {resolution.round} // {resolution.phase} ULT
              </span>
              {resolution.usedFlow && (
                <span className="px-2.5 py-0.5 bg-amber-400 text-pitch font-bold">
                  FLOW STATE +35%!!
                </span>
              )}
            </div>

            <div>
              <div className="font-mono text-xs text-manga-white/75 tracking-[0.2em] uppercase">
                {actor.card.name} // {actor.card.japaneseName}
              </div>
              <h2
                className="font-impact text-5xl md:text-7xl font-black uppercase tracking-tight leading-none mt-1"
                style={{
                  color: "#F5F5F5",
                  textShadow: `0 0 28px ${actor.card.accentColor}`,
                }}
              >
                {ult.impactWord}
              </h2>
              <div
                className="font-mono text-xs md:text-sm font-bold uppercase tracking-[0.18em] mt-1"
                style={{ color: actor.card.accentColor }}
              >
                {ult.name} — {ult.subtitle}
              </div>
            </div>
          </div>
        </div>

        {/* CLASH DATA METER + RESULT BANNER */}
        <div className="p-5 md:p-6 border-t border-manga-white/15 bg-pitch space-y-4">
          {/* Clash Numbers */}
          <div className="flex items-center justify-between font-mono text-xs md:text-sm">
            <div>
              <span className="text-manga-white/55">YOUR {resolution.phase === "ATTACK" ? "ATK" : "DEF"}: </span>
              <span className="font-impact text-3xl text-ego-cyan ml-1">
                {resolution.homePower}
              </span>
              <span className="text-manga-white/50 ml-2">
                ({actor.card.shortName})
              </span>
            </div>

            <span className="font-impact text-2xl text-manga-white/40">VS</span>

            <div className="text-right">
              <span className="text-manga-white/50 mr-2">
                ({resolution.awayActor.card.shortName})
              </span>
              <span className="font-impact text-3xl text-rose-400 mr-1">
                {resolution.awayPower}
              </span>
              <span className="text-manga-white/55">
                :RIVAL {resolution.phase === "ATTACK" ? "DEF" : "ATK"}
              </span>
            </div>
          </div>

          {/* Animated Power Bar */}
          <div className="w-full h-4 bg-rose-500/35 border border-manga-white/20 overflow-hidden flex">
            <div
              className="h-full transition-all duration-500"
              style={{
                width: `${homePct}%`,
                background: isHomeSuccess
                  ? `linear-gradient(90deg, ${actor.card.accentColor}, #F5F5F5)`
                  : `linear-gradient(90deg, #0066FF, ${actor.card.accentColor})`,
              }}
            />
          </div>

          {/* Final Outcome Headline */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <div>
              <div
                className="font-impact text-3xl md:text-4xl font-black uppercase tracking-wide"
                style={{ color: bannerColor }}
              >
                {resolution.headline}
              </div>
              <div className="font-mono text-xs text-manga-white/70 mt-0.5">
                {resolution.subline}
              </div>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              className="manga-cut-badge px-6 py-2.5 bg-manga-white text-pitch font-mono text-xs font-bold uppercase tracking-[0.18em] hover:bg-ego-cyan transition-colors"
            >
              CONTINUE &rarr;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
