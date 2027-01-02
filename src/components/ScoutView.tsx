"use client";

import React, { useState } from "react";
import {
  CARD_BY_ID,
  type AuraShaderPreset,
  type CharacterCard,
} from "@/data/characters";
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
import CardPreviewModal from "./CardPreviewModal";
import BannerRatesModal from "./BannerRatesModal";
import ScoutRecordsModal from "./ScoutRecordsModal";

interface ScoutViewProps {
  onAuraOverride?: (preset: AuraShaderPreset | null) => void;
  onGoToBag: () => void;
}

export default function ScoutView({ onAuraOverride, onGoToBag }: ScoutViewProps) {
  const { state, executeScout } = useGameStore();
  const [bannerId, setBannerId] = useState<BannerId>("isagi_gamble_up");
  const [activePull, setActivePull] = useState<{
    pullId: number;
    result: ScoutPullResult;
    entries: PullHistoryEntry[];
  } | null>(null);
  const pullSeqRef = React.useRef(0);
  const [previewCard, setPreviewCard] = useState<CharacterCard | null>(null);
  const [showRatesModal, setShowRatesModal] = useState(false);
  const [showRecordsModal, setShowRecordsModal] = useState(false);

  const banner = SCOUT_BANNERS[bannerId];
  const featuredCards = banner.featuredCardIds
    .map((id) => CARD_BY_ID[id])
    .filter(Boolean);

  const devMode = Boolean(state.devMode);
  const canPull1 = devMode || state.gems >= SINGLE_PULL_COST;
  const canPull10 = devMode || state.gems >= TEN_PULL_COST;

  const triggerPull = (count: 1 | 10) => {
    const res = executeScout(bannerId, count);
    if (!res) return;
    pullSeqRef.current += 1;
    setActivePull({ pullId: pullSeqRef.current, ...res });
  };

  return (
    <section className="mob-page animate-view-enter max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-6">
      {/* Banner Tabs + Pity Telemetry */}
      <div className="bag-filter-bar flex flex-wrap items-center justify-between gap-4 border-b border-ego-cyan/25 pb-4">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(SCOUT_BANNERS) as BannerId[]).map((id) => {
            const b = SCOUT_BANNERS[id];
            const active = id === bannerId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setBannerId(id)}
                className={`manga-cut-badge px-3.5 py-2 font-mono text-[11px] font-bold tracking-[0.12em] uppercase border transition-all flex items-center gap-2 ${
                  active
                    ? "bg-manga-white text-pitch border-manga-white shadow-md"
                    : "bg-pitch/80 text-manga-white/75 border-manga-white/20 hover:border-ego-cyan"
                }`}
              >
                <span
                  className="px-1.5 py-[1px] text-[9px] font-black tracking-wider"
                  style={{
                    backgroundColor: active ? "#050507" : `${b.accentColor}26`,
                    color: b.accentColor,
                  }}
                >
                  {b.tag}
                </span>
                <span>{b.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <div className="px-3 py-1.5 border border-ego-cyan/45 bg-[#071529]/90 space-y-1 min-w-[155px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-manga-white/60 text-[10px]">SSR/UR PITY</span>
              <span className="text-ego-cyan font-bold">
                {state.pityCount} / {SSR_PITY_THRESHOLD}
              </span>
            </div>
            <div className="h-1 w-full bg-pitch overflow-hidden">
              <div
                className="bl-progress-shimmer h-full bg-gradient-to-r from-ego-blue via-ego-cyan to-amber-300 transition-all duration-500"
                style={{
                  width: `${Math.min(100, Math.round((state.pityCount / SSR_PITY_THRESHOLD) * 100))}%`,
                }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowRecordsModal(true)}
            className="px-3 py-2 border border-ego-cyan/40 bg-[#071529]/85 text-ego-cyan hover:bg-ego-cyan hover:text-pitch font-bold uppercase tracking-[0.14em] transition-colors"
          >
            RECORDS{state.scoutRecords.length > 0 ? ` (${state.scoutRecords.length})` : ""}
          </button>
          <button
            type="button"
            onClick={onGoToBag}
            className="px-3 py-2 border border-ego-cyan/30 bg-[#071529]/75 hover:border-ego-cyan hover:text-ego-cyan uppercase tracking-[0.14em] transition-colors"
          >
            OPEN BAG &rarr;
          </button>
        </div>
      </div>

      {/* Main Banner Showcase */}
      <div
        className="mob-hero bl-hero relative border p-6 md:p-8 overflow-hidden"
        style={{ borderColor: `${banner.accentColor}77` }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            background: `radial-gradient(ellipse 65% 75% at 72% 45%, ${banner.accentColor}, transparent 70%)`,
          }}
        />

        <div className="scout-banner-grid relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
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
              <h1 className="mob-hero-title font-impact text-5xl md:text-6xl font-black uppercase tracking-tight leading-none">
                {banner.name}
              </h1>
            </div>

            {/* Shot Outcome Rules Box */}
            <div className="mob-card-pad border border-manga-white/15 bg-pitch/90 p-4 space-y-2 font-mono text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-manga-white/50 tracking-[0.18em] uppercase text-[10px]">
                  BLUE LOCK MAN GOAL TELEMETRY
                </span>
                <button
                  type="button"
                  onClick={() => setShowRatesModal(true)}
                  className="manga-cut-badge px-2.5 py-1 border border-ego-cyan/70 bg-ego-cyan/15 text-ego-cyan hover:bg-ego-cyan hover:text-pitch font-mono text-[10px] font-bold tracking-[0.14em] uppercase transition-colors"
                >
                  % DETAIL
                </button>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-rose-400 font-bold">ULTRA SUPER GOAL</span>
                <span className="text-rose-300">UR (0.6%)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-amber-300 font-bold">SUPER GOAL (JACKPOT)</span>
                <span className="text-amber-200">SSR (2.2%)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-purple-300 font-bold">NORMAL GOAL</span>
                <span className="text-purple-200">SR (10%)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sky-300">PARRY / BLOCKED</span>
                <span className="text-manga-white/70">R (40%) / N (47.2%)</span>
              </div>
            </div>

            {/* Pull Buttons (Equal Height) */}
            <div className="grid grid-cols-2 gap-3 pt-2 items-stretch">
              <button
                type="button"
                disabled={!canPull1}
                onClick={() => triggerPull(1)}
                className={`scout-pull-btn manga-cut-badge min-h-[70px] py-3 px-4 border font-mono text-xs font-bold tracking-[0.14em] uppercase transition-all flex flex-col items-center justify-center ${
                  canPull1
                    ? "border-manga-white/40 bg-pitch hover:border-ego-cyan hover:text-ego-cyan"
                    : "border-manga-white/15 text-manga-white/35 cursor-not-allowed"
                }`}
              >
                <div>SCOUT x1</div>
                <div className={devMode ? "text-emerald-300 mt-0.5" : "text-ego-cyan mt-0.5"}>
                  {devMode ? "FREE (DEV ∞)" : `◆ ${SINGLE_PULL_COST} GEMS`}
                </div>
              </button>

              <button
                type="button"
                disabled={!canPull10}
                onClick={() => triggerPull(10)}
                className={`scout-pull-btn manga-cut-badge min-h-[70px] py-3 px-4 font-mono text-xs font-bold tracking-[0.13em] uppercase transition-all flex flex-col items-center justify-center active:scale-[0.98] ${
                  canPull10
                    ? "bl-btn-sheen bg-gradient-to-r from-[#00B8FF] via-ego-cyan to-amber-300 text-pitch hover:from-manga-white hover:to-amber-200 shadow-[0_0_28px_rgba(0,209,255,0.48)]"
                    : "bg-manga-white/10 text-manga-white/35 cursor-not-allowed"
                }`}
              >
                <div>SCOUT x10</div>
                <div className="mt-0.5">
                  {devMode ? "FREE (DEV ∞)" : `◆ ${TEN_PULL_COST.toLocaleString()} GEMS`}
                </div>
              </button>
            </div>

            {!canPull1 && (
              <p className="font-mono text-[11px] text-rose-400">
                Not enough Ego Gems! Win 11v11 matches in the MATCH tab or use +30K Test Gems below.
              </p>
            )}
          </div>

          {/* Right Featured FIFA Cards (Single Pick-Up renders large centerpiece!) */}
          <div className="lg:col-span-7 space-y-3">
            <div className="text-center font-mono text-[10px] tracking-[0.2em] uppercase text-manga-white/55">
              {featuredCards.length === 1
                ? "SINGLE PICK-UP RATE-UP SPOTLIGHT // CLICK CARD TO PREVIEW"
                : "FEATURED RATE-UP POOL // CLICK ANY CARD TO PREVIEW"}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 md:gap-4 pt-2">
              {featuredCards.map((card, cardIdx) => {
                const owned = state.ownedCards[card.id];
                const isSingle = featuredCards.length === 1;
                return (
                  <div
                    key={card.id}
                    style={{ "--stagger-i": cardIdx } as React.CSSProperties}
                    className={`animate-stagger-in transition-transform duration-300 hover:-translate-y-1.5 ${
                      isSingle
                        ? "scout-featured-wrap-lg inline-flex"
                        : "scout-featured-wrap-md inline-flex"
                    }`}
                  >
                    <div
                      className={
                        isSingle
                          ? "scout-featured-scaler-lg"
                          : "scout-featured-scaler-md"
                      }
                    >
                      <FifaCard
                        card={card}
                        owned={owned}
                        locked={!owned}
                        size={isSingle ? "lg" : "md"}
                        badgeText={
                          owned
                            ? "OWNED"
                            : isSingle
                            ? "SINGLE UP!!"
                            : "RATE UP"
                        }
                        onClick={() => setPreviewCard(card)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Blue Lock Man Shoot-to-Pull Cinematic Modal */}
      {activePull && (
        <BlueLockManPullModal
          key={activePull.pullId}
          pullResult={activePull.result}
          entries={activePull.entries}
          onAuraOverride={onAuraOverride}
          onClose={() => setActivePull(null)}
          onPullTenMore={
            activePull.entries.length === 10 ? () => triggerPull(10) : undefined
          }
          canPullTenMore={canPull10}
          tenPullCostLabel={
            devMode ? "FREE (DEV ∞)" : `◆ ${TEN_PULL_COST.toLocaleString()} GEMS`
          }
        />
      )}

      {/* Banner Per-Character Drop % Detail Modal */}
      {showRatesModal && (
        <BannerRatesModal
          bannerId={bannerId}
          onClose={() => setShowRatesModal(false)}
          onPreviewCard={(card) => setPreviewCard(card)}
        />
      )}

      {/* Scout Pull History Records Modal */}
      {showRecordsModal && (
        <ScoutRecordsModal
          onClose={() => setShowRecordsModal(false)}
          onPreviewCard={(card) => setPreviewCard(card)}
        />
      )}

      {/* Featured Card Preview Modal */}
      {previewCard && (
        <CardPreviewModal
          card={previewCard}
          onClose={() => setPreviewCard(null)}
        />
      )}
    </section>
  );
}
