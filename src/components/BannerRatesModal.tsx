"use client";

import React, { useMemo, useState } from "react";
import {
  RARITY_META,
  type CharacterCard,
  type Rarity,
} from "@/data/characters";
import {
  getBannerDropRates,
  SCOUT_BANNERS,
  SSR_PITY_THRESHOLD,
  type BannerId,
} from "@/engine/gacha";
import { useGameStore } from "@/store/gameStore";
import { IconClose } from "./GameIcons";

interface BannerRatesModalProps {
  bannerId: BannerId;
  onClose: () => void;
  onPreviewCard?: (card: CharacterCard) => void;
}

type RateMode = "STANDARD" | "SR_PLUS" | "PITY";

function formatPct(value: number): string {
  if (value <= 0) return "0.00%";
  if (value >= 10) return `${value.toFixed(2)}%`;
  return `${value.toFixed(3)}%`;
}

export default function BannerRatesModal({
  bannerId,
  onClose,
  onPreviewCard,
}: BannerRatesModalProps) {
  const { state } = useGameStore();
  const [mode, setMode] = useState<RateMode>("STANDARD");
  const [rarityFilter, setRarityFilter] = useState<Rarity | "ALL">("ALL");
  const [query, setQuery] = useState("");

  const banner = SCOUT_BANNERS[bannerId];
  const groups = useMemo(() => getBannerDropRates(bannerId), [bannerId]);

  const normalizedQuery = query.trim().toLowerCase();

  const visibleGroups = useMemo(() => {
    return groups
      .filter((g) => {
        if (rarityFilter !== "ALL" && g.rarity !== rarityFilter) return false;
        const poolPct =
          mode === "STANDARD"
            ? g.standardPoolPct
            : mode === "SR_PLUS"
            ? g.srPlusPoolPct
            : g.pityPoolPct;
        return poolPct > 0;
      })
      .map((g) => ({
        ...g,
        entries: normalizedQuery
          ? g.entries.filter(
              (e) =>
                e.card.name.toLowerCase().includes(normalizedQuery) ||
                e.card.shortName.toLowerCase().includes(normalizedQuery) ||
                e.card.positionLabel.toLowerCase().includes(normalizedQuery) ||
                e.card.bestPosition.toLowerCase().includes(normalizedQuery)
            )
          : g.entries,
      }))
      .filter((g) => g.entries.length > 0);
  }, [groups, rarityFilter, mode, normalizedQuery]);

  const getModePoolPct = (g: (typeof groups)[number]) =>
    mode === "STANDARD"
      ? g.standardPoolPct
      : mode === "SR_PLUS"
      ? g.srPlusPoolPct
      : g.pityPoolPct;

  const getModeCardPct = (e: (typeof groups)[number]["entries"][number]) =>
    mode === "STANDARD"
      ? e.standardPct
      : mode === "SR_PLUS"
      ? e.srPlusPct
      : e.pityPct;

  return (
    <div
      className="ovl-backdrop fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="ovl-dialog animate-modal-pop bl-panel relative w-full max-w-4xl max-h-[88vh] flex flex-col border overflow-hidden shadow-[0_0_64px_rgba(0,209,255,0.24)]"
        style={{ borderColor: `${banner.accentColor}88` }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 md:px-7 py-4 border-b border-manga-white/15 flex flex-wrap items-start justify-between gap-3 bg-pitch/95">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] uppercase">
              <span
                className="px-2 py-0.5 font-bold text-pitch"
                style={{ backgroundColor: banner.accentColor }}
              >
                {banner.tag}
              </span>
              <span className="text-manga-white/55">DROP RATE % DETAIL</span>
            </div>
            <h2 className="font-impact text-3xl md:text-4xl font-black uppercase tracking-wide mt-1">
              {banner.name}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 border border-manga-white/25 text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>

        {/* Pool Mode Switcher + Rarity Filter + Search */}
        <div className="px-5 md:px-7 py-3 border-b border-manga-white/15 bg-pitch/85 space-y-3 font-mono text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "STANDARD", label: "STANDARD PULL" },
                  { id: "SR_PLUS", label: "10th SLOT (SR+)" },
                  { id: "PITY", label: `${SSR_PITY_THRESHOLD}-PULL PITY` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`manga-cut-badge px-3.5 py-1.5 border uppercase tracking-wider transition-colors ${
                    mode === tab.id
                      ? "bg-ego-cyan text-pitch border-ego-cyan font-bold"
                      : "border-manga-white/20 text-manga-white/70 hover:border-ego-cyan/60"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search character / pos..."
              className="px-3 py-1.5 bg-pitch border border-manga-white/20 text-manga-white placeholder:text-manga-white/35 focus:outline-none focus:border-ego-cyan w-full sm:w-52 text-xs"
            />
          </div>

          {/* Rarity Quick Summary Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRarityFilter("ALL")}
              className={`px-2.5 py-1 border uppercase ${
                rarityFilter === "ALL"
                  ? "bg-manga-white text-pitch border-manga-white font-bold"
                  : "border-manga-white/20 text-manga-white/65 hover:text-manga-white"
              }`}
            >
              ALL (100%)
            </button>
            {groups.map((g) => {
              const poolPct = getModePoolPct(g);
              const meta = RARITY_META[g.rarity];
              if (poolPct <= 0) return null;
              return (
                <button
                  key={g.rarity}
                  type="button"
                  onClick={() => setRarityFilter(g.rarity)}
                  className={`px-2.5 py-1 border uppercase transition-colors ${
                    rarityFilter === g.rarity
                      ? "bg-manga-white text-pitch border-manga-white font-bold"
                      : "border-manga-white/20 hover:border-manga-white/50"
                  }`}
                  style={
                    rarityFilter === g.rarity
                      ? undefined
                      : { color: meta.color, borderColor: `${meta.borderColor}66` }
                  }
                >
                  {g.rarity}: {poolPct.toFixed(1)}% ({g.entries.length})
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Character Percentage Breakdown */}
        <div className="flex-1 overflow-y-auto px-5 md:px-7 py-4 space-y-5">
          {visibleGroups.map((group) => {
            const meta = RARITY_META[group.rarity];
            const poolPct = getModePoolPct(group);
            const maxEntryPct = Math.max(
              ...group.entries.map((e) => getModeCardPct(e)),
              0.001
            );

            return (
              <div
                key={group.rarity}
                className="border bg-pitch/85 overflow-hidden"
                style={{ borderColor: `${meta.borderColor}55` }}
              >
                {/* Rarity Tier Header */}
                <div
                  className="px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 font-mono text-xs"
                  style={{
                    borderColor: `${meta.borderColor}40`,
                    backgroundColor: `${meta.borderColor}14`,
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="px-2 py-0.5 font-black text-pitch text-[11px]"
                      style={{ backgroundColor: meta.color }}
                    >
                      {group.rarity}
                    </span>
                    <span className="font-bold text-manga-white uppercase tracking-wider">
                      {meta.fullName}
                    </span>
                    <span className="text-manga-white/50 text-[10px]">
                      ({group.entries.length} CARDS)
                    </span>
                  </div>
                  <div
                    className="font-bold tracking-wider"
                    style={{ color: meta.color }}
                  >
                    TIER TOTAL: {poolPct.toFixed(2)}%
                  </div>
                </div>

                {/* Individual Character Rows */}
                <div className="divide-y divide-manga-white/10">
                  {group.entries.map((entry) => {
                    const pct = getModeCardPct(entry);
                    const barWidth = Math.max(
                      4,
                      Math.min(100, (pct / maxEntryPct) * 100)
                    );
                    const isOwned = Boolean(state.ownedCards[entry.card.id]);

                    return (
                      <button
                        key={entry.card.id}
                        type="button"
                        onClick={() => onPreviewCard?.(entry.card)}
                        className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors hover:bg-manga-white/5 ${
                          entry.isFeatured ? "bg-amber-400/[0.06]" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className="w-9 h-9 rounded-sm border overflow-hidden shrink-0 bg-pitch flex items-center justify-center"
                            style={{
                              borderColor: entry.isFeatured
                                ? "#F5C451"
                                : `${meta.borderColor}77`,
                            }}
                          >
                            {entry.card.thumbImage || entry.card.cutoutImage ? (
                              <img
                                src={
                                  entry.card.cutoutImage || entry.card.thumbImage
                                }
                                alt={entry.card.name}
                                className="w-full h-full object-cover object-top"
                              />
                            ) : (
                              <span className="font-impact text-xs text-ego-cyan">
                                {entry.card.positionLabel}
                              </span>
                            )}
                          </div>

                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-impact text-lg font-black uppercase tracking-wide text-manga-white leading-none truncate">
                                {entry.card.name}
                              </span>
                              <span className="px-1.5 py-[1px] border border-manga-white/20 font-mono text-[9px] text-manga-white/75 uppercase">
                                {entry.card.bestPosition} · {entry.card.positionLabel}
                              </span>
                              {entry.isFeatured && (
                                <span className="px-1.5 py-[1px] bg-amber-400 text-pitch font-mono text-[9px] font-black uppercase tracking-wider">
                                  RATE UP ×{banner.featuredBoost}
                                </span>
                              )}
                              {isOwned && (
                                <span className="px-1.5 py-[1px] border border-emerald-400/50 text-emerald-300 font-mono text-[9px] uppercase">
                                  OWNED
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[10px] text-manga-white/50 truncate mt-0.5">
                              {entry.card.epithet}
                            </div>
                          </div>
                        </div>

                        {/* Exact Drop % + Relative Weight Bar */}
                        <div className="w-32 sm:w-44 shrink-0 text-right">
                          <div
                            className="font-mono text-sm font-bold"
                            style={{
                              color: entry.isFeatured ? "#F5C451" : meta.color,
                            }}
                          >
                            {formatPct(pct)}
                          </div>
                          <div className="mt-1 h-1.5 w-full bg-manga-white/10 overflow-hidden">
                            <div
                              className="h-full"
                              style={{
                                width: `${barWidth}%`,
                                backgroundColor: entry.isFeatured
                                  ? "#F5C451"
                                  : meta.color,
                              }}
                            />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {visibleGroups.length === 0 && (
            <div className="border border-manga-white/15 p-8 text-center font-mono text-xs text-manga-white/55">
              No characters match your filter.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 md:px-7 py-3 border-t border-manga-white/15 bg-pitch/95 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-manga-white/55">
          <span>
            Featured cards receive a ×{banner.featuredBoost} weight boost inside their rarity pool. Click any character to preview stats.
          </span>
          <span className="text-ego-cyan uppercase">TOTAL: 100.00%</span>
        </div>
      </div>
    </div>
  );
}
