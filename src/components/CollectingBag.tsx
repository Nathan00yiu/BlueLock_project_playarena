"use client";

import React, { useMemo, useState } from "react";
import {
  CHARACTER_DIRECTORY,
  COLLECTIBLE_CARDS,
  RARITY_META,
  RARITY_ORDER,
  type CharacterCard,
  type Position,
  type Rarity,
} from "@/data/characters";
import { computeCardStats } from "@/engine/stats";
import { useGameStore } from "@/store/gameStore";
import FifaCard from "./FifaCard";
import CardPreviewModal from "./CardPreviewModal";
import { IconGrid, IconList, IconSearch } from "./GameIcons";

interface CollectingBagProps {
  onGoToScout: () => void;
}

type OwnershipFilter = "ALL" | "COLLECTED" | "MISSING";
type ViewMode = "BY_CHARACTER" | "BY_RARITY" | "GRID";
type BagSortMode = "OVR_DESC" | "OVR_ASC" | "RARITY";

const RARITY_TOKENS = new Set<string>(["ur", "ssr", "sr", "r", "n"]);

export default function CollectingBag({ onGoToScout }: CollectingBagProps) {
  const { state, unlockAllCards } = useGameStore();
  const devMode = Boolean(state.devMode);
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>("COLLECTED");
  const [rarityFilter, setRarityFilter] = useState<Rarity | "ALL">("ALL");
  const [posFilter, setPosFilter] = useState<Position | "ALL">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState<BagSortMode>("OVR_DESC");
  const [viewMode, setViewMode] = useState<ViewMode>("GRID");
  const [inspectedCard, setInspectedCard] = useState<CharacterCard | null>(null);

  const collectionStats = useMemo(() => {
    const total = COLLECTIBLE_CARDS.length;
    const owned = COLLECTIBLE_CARDS.filter((c) => Boolean(state.ownedCards[c.id])).length;
    const byRarity = RARITY_ORDER.map((r) => {
      const pool = COLLECTIBLE_CARDS.filter((c) => c.rarity === r);
      const have = pool.filter((c) => Boolean(state.ownedCards[c.id])).length;
      return { rarity: r, have, total: pool.length };
    });
    return { total, owned, missing: total - owned, byRarity };
  }, [state.ownedCards]);

  const filteredCards = useMemo(() => {
    const tokens = searchQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    const raritySearchTokens = tokens.filter((t) => RARITY_TOKENS.has(t));
    const nameSearchTokens = tokens.filter((t) => !RARITY_TOKENS.has(t));

    return COLLECTIBLE_CARDS.filter((card) => {
      const isOwned = Boolean(state.ownedCards[card.id]);
      if (ownershipFilter === "COLLECTED" && !isOwned) return false;
      if (ownershipFilter === "MISSING" && isOwned) return false;
      if (rarityFilter !== "ALL" && card.rarity !== rarityFilter) return false;
      if (posFilter !== "ALL" && card.bestPosition !== posFilter) return false;
      if (
        raritySearchTokens.length > 0 &&
        !raritySearchTokens.includes(card.rarity.toLowerCase())
      ) {
        return false;
      }
      if (nameSearchTokens.length > 0) {
        const haystack =
          `${card.name} ${card.shortName} ${card.japaneseName} ${card.characterKey} ${RARITY_META[card.rarity].fullName}`.toLowerCase();
        if (!nameSearchTokens.every((t) => haystack.includes(t))) {
          return false;
        }
      }
      return true;
    }).sort((a, b) => {
      if (sortMode === "OVR_DESC" || sortMode === "OVR_ASC") {
        const ovrA = computeCardStats(a, state.ownedCards[a.id]).ovr;
        const ovrB = computeCardStats(b, state.ownedCards[b.id]).ovr;
        if (ovrB !== ovrA) {
          return sortMode === "OVR_DESC" ? ovrB - ovrA : ovrA - ovrB;
        }
      }
      const rDiff = RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity);
      if (rDiff !== 0) return rDiff;
      return a.name.localeCompare(b.name);
    });
  }, [ownershipFilter, rarityFilter, posFilter, searchQuery, sortMode, state.ownedCards]);

  const filteredByRarityCounts = useMemo(() => {
    return RARITY_ORDER.map((rarity) => ({
      rarity,
      count: filteredCards.filter((c) => c.rarity === rarity).length,
    }));
  }, [filteredCards]);

  const orderedCharacters = useMemo(() => {
    if (sortMode === "RARITY") return CHARACTER_DIRECTORY;
    return [...CHARACTER_DIRECTORY].sort((a, b) => {
      const cardsA = filteredCards.filter((c) => c.characterKey === a.key);
      const cardsB = filteredCards.filter((c) => c.characterKey === b.key);
      const ovrsA = cardsA.map((c) => computeCardStats(c, state.ownedCards[c.id]).ovr);
      const ovrsB = cardsB.map((c) => computeCardStats(c, state.ownedCards[c.id]).ovr);
      const scoreA =
        ovrsA.length > 0
          ? sortMode === "OVR_DESC"
            ? Math.max(...ovrsA)
            : Math.min(...ovrsA)
          : -1;
      const scoreB =
        ovrsB.length > 0
          ? sortMode === "OVR_DESC"
            ? Math.max(...ovrsB)
            : Math.min(...ovrsB)
          : -1;
      if (scoreB !== scoreA) {
        return sortMode === "OVR_DESC" ? scoreB - scoreA : scoreA - scoreB;
      }
      return a.name.localeCompare(b.name);
    });
  }, [filteredCards, sortMode, state.ownedCards]);

  return (
    <section className="mob-page animate-view-enter max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-6">
      {/* Header & Progress Bar */}
      <div className="mob-hero bl-hero border p-5 md:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[240px]">
          <h1 className="mob-hero-title font-impact text-4xl md:text-5xl font-black uppercase tracking-wide leading-none">
            BAG{" "}
            <span className="text-ego-cyan">{collectionStats.owned}</span>
            <span className="text-manga-white/40">/{collectionStats.total}</span>
          </h1>
          <div className="mt-2.5 h-1.5 w-full max-w-xs bg-pitch/90 border border-ego-cyan/25 overflow-hidden">
            <div
              className="bl-progress-shimmer h-full bg-gradient-to-r from-ego-blue via-ego-cyan to-[#7CEBFF] transition-all duration-500"
              style={{
                width: `${Math.round(
                  (collectionStats.owned / Math.max(1, collectionStats.total)) * 100
                )}%`,
              }}
            />
          </div>
        </div>

        {/* Per-Rarity Collection Counters + Dev Mode Unlock All */}
        <div className="flex flex-wrap items-center gap-2">
          {devMode && collectionStats.missing > 0 && (
            <button
              type="button"
              onClick={unlockAllCards}
              className="mob-btn manga-cut-badge px-4 py-2.5 bg-emerald-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-emerald-300 transition-colors"
            >
              UNLOCK ALL ({collectionStats.missing})
            </button>
          )}
          {collectionStats.byRarity.map(({ rarity, have, total }) => {
            const isSelectedRarity = rarityFilter === rarity;
            return (
              <button
                key={rarity}
                type="button"
                onClick={() =>
                  setRarityFilter((prev) => (prev === rarity ? "ALL" : rarity))
                }
                className={`bag-rarity-chip px-3 py-2 border font-mono text-xs text-center min-w-[76px] transition-all cursor-pointer ${
                  isSelectedRarity
                    ? "bg-manga-white/15 scale-105"
                    : "bg-pitch/85 hover:bg-manga-white/10"
                }`}
                style={{
                  borderColor: isSelectedRarity
                    ? RARITY_META[rarity].color
                    : `${RARITY_META[rarity].borderColor}66`,
                  boxShadow: isSelectedRarity
                    ? `0 0 14px ${RARITY_META[rarity].color}55`
                    : undefined,
                }}
              >
                <div
                  className="font-bold tracking-widest text-[11px]"
                  style={{ color: RARITY_META[rarity].color }}
                >
                  {rarity}
                </div>
                <div className="text-manga-white font-bold mt-0.5">
                  {have}/{total}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bag-filter-bar flex flex-wrap items-center justify-between gap-3 border-b border-manga-white/15 pb-4 font-mono text-[11px]">
        {/* Search Input + Ownership Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center w-full sm:w-auto">
            <IconSearch className="w-3.5 h-3.5 text-manga-white/45 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="SEARCH..."
              aria-label="Search bag"
              className="mob-input w-full sm:w-56 min-h-[44px] sm:min-h-0 pl-8 pr-8 py-1.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan text-manga-white placeholder:text-manga-white/40 font-mono text-[11px] uppercase tracking-wider outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center text-manga-white/60 hover:text-ego-cyan font-bold text-sm"
              >
                ×
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "ALL", label: `ALL (${collectionStats.total})` },
                { id: "COLLECTED", label: `OWNED (${collectionStats.owned})` },
                { id: "MISSING", label: `LOCKED (${collectionStats.missing})` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setOwnershipFilter(item.id)}
                className={`px-3 py-1.5 border uppercase tracking-wider transition-colors ${
                  ownershipFilter === item.id
                    ? "bg-ego-cyan text-pitch border-ego-cyan font-bold"
                    : "border-manga-white/20 text-manga-white/70 hover:border-ego-cyan/60"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Rarity + Best Position + View Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            {(["ALL", "UR", "SSR", "SR", "R", "N"] as const).map((r) => {
              const active = rarityFilter === r;
              const matchCount =
                r === "ALL"
                  ? filteredCards.length
                  : filteredByRarityCounts.find((x) => x.rarity === r)?.count ?? 0;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRarityFilter(r)}
                  style={
                    active && r !== "ALL"
                      ? {
                          backgroundColor: RARITY_META[r].color,
                          borderColor: RARITY_META[r].color,
                          color: "#050507",
                        }
                      : undefined
                  }
                  className={`px-2.5 py-1 border uppercase transition-colors ${
                    active
                      ? "bg-manga-white text-pitch border-manga-white font-bold"
                      : "border-manga-white/20 text-manga-white/70 hover:text-manga-white"
                  }`}
                >
                  {r}
                  {r !== "ALL" && searchQuery.trim() ? ` (${matchCount})` : ""}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            {(["ALL", "FW", "MF", "DF", "GK"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPosFilter(p)}
                className={`px-2.5 py-1 border uppercase ${
                  posFilter === p
                    ? "bg-emerald-400 text-pitch border-emerald-400 font-bold"
                    : "border-manga-white/20 text-manga-white/65 hover:text-manga-white"
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 border-l border-manga-white/15 pl-2">
            <button
              type="button"
              onClick={() =>
                setSortMode((prev) =>
                  prev === "OVR_DESC" ? "OVR_ASC" : "OVR_DESC"
                )
              }
              className={`px-2.5 py-1 border uppercase transition-colors ${
                sortMode === "OVR_DESC" || sortMode === "OVR_ASC"
                  ? "bg-amber-400 text-pitch border-amber-400 font-bold"
                  : "border-manga-white/20 text-manga-white/65 hover:text-manga-white"
              }`}
            >
              {sortMode === "OVR_ASC" ? "OVR ↑" : "OVR ↓"}
            </button>
            <button
              type="button"
              onClick={() => setSortMode("RARITY")}
              className={`px-2.5 py-1 border uppercase transition-colors ${
                sortMode === "RARITY"
                  ? "border-manga-white bg-manga-white text-pitch font-bold"
                  : "border-manga-white/20 text-manga-white/60 hover:text-manga-white"
              }`}
            >
              RARITY
            </button>
          </div>

          <div className="flex items-center gap-1 border-l border-manga-white/15 pl-2">
            <button
              type="button"
              onClick={() => setViewMode("BY_CHARACTER")}
              title="Group by Character"
              className={`px-2.5 py-1 border uppercase inline-flex items-center gap-1 ${
                viewMode === "BY_CHARACTER"
                  ? "border-ego-cyan text-ego-cyan font-bold"
                  : "border-manga-white/20 text-manga-white/60"
              }`}
            >
              <IconList className="w-3 h-3" />
              <span>PLAYER</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("BY_RARITY")}
              title="Group by Rarity"
              className={`px-2.5 py-1 border uppercase ${
                viewMode === "BY_RARITY"
                  ? "border-amber-400 text-amber-300 font-bold"
                  : "border-manga-white/20 text-manga-white/60"
              }`}
            >
              TIER
            </button>
            <button
              type="button"
              onClick={() => setViewMode("GRID")}
              aria-label="Grid View"
              title="Grid View"
              className={`p-1.5 border ${
                viewMode === "GRID"
                  ? "border-ego-cyan text-ego-cyan"
                  : "border-manga-white/20 text-manga-white/60"
              }`}
            >
              <IconGrid className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Collection Display */}
      {viewMode === "BY_CHARACTER" ? (
        <div className="space-y-6">
          {orderedCharacters.map((charMeta) => {
            const charCards = filteredCards.filter(
              (c) => c.characterKey === charMeta.key
            );
            if (charCards.length === 0) return null;

            const totalForChar = COLLECTIBLE_CARDS.filter(
              (c) => c.characterKey === charMeta.key
            ).length;
            const ownedForChar = COLLECTIBLE_CARDS.filter(
              (c) => c.characterKey === charMeta.key && Boolean(state.ownedCards[c.id])
            ).length;

            return (
              <div
                key={charMeta.key}
                className="border border-manga-white/15 bg-pitch/80 p-4 md:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-manga-white/10">
                  <div className="flex items-center gap-3">
                    <span
                      className="font-mono text-xs font-bold px-2 py-0.5 text-pitch"
                      style={{ backgroundColor: charMeta.accentColor }}
                    >
                      {charMeta.index}
                    </span>
                    <h2 className="font-impact text-2xl md:text-3xl font-black uppercase tracking-wide">
                      {charMeta.name}
                    </h2>
                    <span className="font-mono text-xs text-manga-white/50">
                      {charMeta.japaneseName}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="px-2 py-0.5 border border-emerald-400/50 bg-emerald-400/10 text-emerald-300 uppercase">
                      BEST POS: {charMeta.bestPosition} ({charMeta.positionLabel})
                    </span>
                    {charMeta.secondaryPosition && (
                      <span className="px-2 py-0.5 border border-sky-400/40 text-sky-300 uppercase">
                        SUB: {charMeta.secondaryPosition}
                      </span>
                    )}
                    <span className="text-manga-white/65">
                      {ownedForChar}/{totalForChar} COLLECTED
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 md:gap-5 pt-1">
                  {charCards.map((card) => {
                    const owned = state.ownedCards[card.id];
                    return (
                      <div key={card.id} className="bag-card-wrap inline-flex">
                        <div className="bag-card-scaler">
                          <FifaCard
                            card={card}
                            owned={owned}
                            locked={!owned}
                            size="md"
                            onClick={() => setInspectedCard(card)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === "BY_RARITY" ? (
        <div className="space-y-6">
          {RARITY_ORDER.map((rarity) => {
            const rarityCards = filteredCards.filter((c) => c.rarity === rarity);
            if (rarityCards.length === 0) return null;
            const meta = RARITY_META[rarity];
            const ownedInGroup = rarityCards.filter((c) =>
              Boolean(state.ownedCards[c.id])
            ).length;

            return (
              <div
                key={`rarity-group-${rarity}`}
                className="border bg-pitch/85 p-4 md:p-5"
                style={{ borderColor: `${meta.borderColor}66` }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-manga-white/10">
                  <div className="flex items-center gap-3">
                    <span
                      className="font-mono text-xs font-black px-2.5 py-0.5 text-pitch uppercase tracking-widest"
                      style={{ backgroundColor: meta.color }}
                    >
                      {meta.label}
                    </span>
                    <h2
                      className="font-impact text-2xl md:text-3xl font-black uppercase tracking-wide"
                      style={{ color: meta.color }}
                    >
                      {meta.fullName}
                    </h2>
                  </div>

                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span className="text-manga-white/70">
                      {rarityCards.length} {rarityCards.length === 1 ? "CARD" : "CARDS"}
                    </span>
                    <span className="px-2 py-0.5 border border-manga-white/20 text-manga-white">
                      {ownedInGroup}/{rarityCards.length} OWNED
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 md:gap-5 pt-1">
                  {rarityCards.map((card) => {
                    const owned = state.ownedCards[card.id];
                    return (
                      <div key={card.id} className="bag-card-wrap inline-flex">
                        <div className="bag-card-scaler">
                          <FifaCard
                            card={card}
                            owned={owned}
                            locked={!owned}
                            size="md"
                            onClick={() => setInspectedCard(card)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap gap-3 md:gap-5 pt-1 justify-center md:justify-start">
          {filteredCards.map((card) => {
            const owned = state.ownedCards[card.id];
            return (
              <div key={card.id} className="bag-card-wrap inline-flex">
                <div className="bag-card-scaler">
                  <FifaCard
                    card={card}
                    owned={owned}
                    locked={!owned}
                    size="md"
                    onClick={() => setInspectedCard(card)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filteredCards.length === 0 && (
        <div className="border border-manga-white/15 bg-pitch/80 p-10 text-center font-mono text-sm text-manga-white/60 space-y-3">
          <div>
            {searchQuery.trim()
              ? `No players found matching "${searchQuery.trim()}".`
              : "No cards match the current filter."}
          </div>
          {searchQuery.trim() && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="px-3 py-1 border border-ego-cyan text-ego-cyan text-xs uppercase hover:bg-ego-cyan hover:text-pitch transition-colors"
            >
              CLEAR SEARCH
            </button>
          )}
        </div>
      )}

      {/* UNIVERSAL CARD PREVIEW & UPGRADE MODAL */}
      {inspectedCard && (
        <CardPreviewModal
          card={inspectedCard}
          onClose={() => setInspectedCard(null)}
          onGoToScout={onGoToScout}
        />
      )}
    </section>
  );
}
