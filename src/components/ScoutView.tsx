"use client";

import React, { useState } from "react";
import { CARD_BY_ID, type AuraShaderPreset } from "@/data/characters";
import {
  SCOUT_BANNERS,
  SINGLE_PULL_COST,
  SSR_PITY_THRESHOLD,
  TEN_PULL_COST,
  type BannerId,
  type ScoutPullResult,
} from "@/engine/gacha";
import { useGameStore, type PullHistoryEntry } from "@/store/gameStore";
import FifaCard from "./FifaCard";
import BlueLockManPullModal from "./BlueLockManPullModal";

interface ScoutViewProps {
  onAuraOverride?: (preset: AuraShaderPreset | null) => void;
  onGoToBag: () => void;
}

export default function ScoutView({ onAuraOverride, onGoToBag }: ScoutViewProps) {
  const { state, executeScout } = useGameStore();
  const [bannerId, setBannerId] = useState<BannerId>("new_gen_xi");
  const [activePull, setActivePull] = useState<{
    result: ScoutPullResult;
    entries: PullHistoryEntry[];
  } | null>(null);

  const banner = SCOUT_BANNERS[bannerId];
  const featuredCards = banner.featuredCardIds
    .map((id) => CARD_BY_ID[id])
    .filter(Boolean);

  const canPull1 = state.gems >= SINGLE_PULL_COST;
  const canPull10 = state.gems >= TEN_PULL_COST;

  const triggerPull = (count: 1 | 10) => {
    const res = executeScout(bannerId, count);
    if (!res) return;
    setActivePull(res);
  };

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-6">
      {/* Banner Tabs + Pity Telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-manga-white/15 pb-4">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(SCOUT_BANNERS) as BannerId[]).map((id) => {
            const b = SCOUT_BANNERS[id];
            const active = id === bannerId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setBannerId(id)}
                className={`manga-cut-badge px-4 py-2 font-mono text-xs font-bold tracking-[0.16em] uppercase border transition-all ${
                  active
                    ? "bg-manga-white text-pitch border-manga-white"
                    : "bg-pitch/80 text-manga-white/70 border-manga-white/20 hover:border-ego-cyan"
                }`}
              >
                {b.name}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <div className="px-3 py-1.5 border border-amber-400/40 bg-amber-400/10">
            <span className="text-manga-white/60 mr-2">SSR PITY:</span>
            <span className="text-amber-300 font-bold">
              {state.pityCount} / {SSR_PITY_THRESHOLD}
            </span>
          </div>
          <button
            type="button"
            onClick={onGoToBag}
            className="px-3 py-1.5 border border-manga-white/20 hover:border-ego-cyan hover:text-ego-cyan uppercase tracking-[0.14em]"
          >
            OPEN BAG &rarr;
          </button>
        </div>
      </div>

      {/* Main Banner Showcase */}
      <div
        className="relative border bg-pitch/85 p-6 md:p-8 overflow-hidden"
        style={{ borderColor: `${banner.accentColor}66` }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            background: `radial-gradient(ellipse 65% 75% at 72% 45%, ${banner.accentColor}, transparent 70%)`,
          }}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Banner Copy + Pull Controls */}
          <div className="lg:col-span-5 space-y-5">
            <div>
              <span
                className="inline-block px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.22em] uppercase border mb-3"
                style={{
                  borderColor: banner.accentColor,
                  color: banner.accentColor,
                }}
              >
                BLUE LOCK MAN SHOOT-TO-PULL
              </span>
              <h1 className="font-impact text-5xl md:text-6xl font-black uppercase tracking-tight leading-none">
                {banner.name}
              </h1>
              <p className="mt-3 font-mono text-xs leading-relaxed text-manga-white/70">
                {banner.subtitle}
              </p>
            </div>

            {/* Shot Outcome Rules Box */}
            <div className="border border-manga-white/15 bg-pitch/90 p-4 space-y-2 font-mono text-[11px]">
              <div className="text-manga-white/50 tracking-[0.18em] uppercase text-[10px]">
                BLUE LOCK MAN GOAL TELEMETRY
              </div>
              <div className="flex items-center justify-between">
                <span className="text-amber-300 font-bold">SUPER GOAL (JACKPOT)</span>
                <span className="text-amber-200">SSR (5%)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-purple-300 font-bold">NORMAL GOAL</span>
                <span className="text-purple-200">SR (20%)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sky-300">PARRY / BLOCKED</span>
                <span className="text-manga-white/70">R (35%) / N (40%)</span>
              </div>
            </div>

            {/* Pull Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={!canPull1}
                onClick={() => triggerPull(1)}
                className={`manga-cut-badge py-3.5 px-4 border font-mono text-xs font-bold tracking-[0.16em] uppercase transition-all ${
                  canPull1
                    ? "border-manga-white/40 bg-pitch hover:border-ego-cyan hover:text-ego-cyan"
                    : "border-manga-white/15 text-manga-white/35 cursor-not-allowed"
                }`}
              >
                <div>SCOUT x1</div>
                <div className="text-ego-cyan mt-0.5">◆ {SINGLE_PULL_COST} GEMS</div>
              </button>

              <button
                type="button"
                disabled={!canPull10}
                onClick={() => triggerPull(10)}
                className={`manga-cut-badge py-3.5 px-4 font-mono text-xs font-bold tracking-[0.16em] uppercase transition-all ${
                  canPull10
                    ? "bg-amber-400 text-pitch hover:bg-amber-300 shadow-[0_0_24px_rgba(245,196,81,0.45)]"
                    : "bg-manga-white/10 text-manga-white/35 cursor-not-allowed"
                }`}
              >
                <div>SCOUT x10 (SR+ GUARANTEED)</div>
                <div className="mt-0.5">◆ {TEN_PULL_COST.toLocaleString()} GEMS</div>
              </button>
            </div>

            {!canPull1 && (
              <p className="font-mono text-[11px] text-rose-400">
                Not enough Ego Gems! Win 11v11 matches in the MATCH tab to earn more Gems.
              </p>
            )}
          </div>

          {/* Right Featured SSR FIFA Cards */}
          <div className="lg:col-span-7 flex flex-wrap items-center justify-center gap-4">
            {featuredCards.map((card) => (
              <FifaCard
                key={card.id}
                card={card}
                size="md"
                badgeText={
                  state.ownedCards[card.id] ? "OWNED" : "RATE UP"
                }
              />
            ))}
          </div>
        </div>
      </div>

      {/* Blue Lock Man Shoot-to-Pull Cinematic Modal */}
      {activePull && (
        <BlueLockManPullModal
          pullResult={activePull.result}
          entries={activePull.entries}
          onAuraOverride={onAuraOverride}
          onClose={() => setActivePull(null)}
        />
      )}
    </section>
  );
}
