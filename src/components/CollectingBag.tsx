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

interface CollectingBagProps {
  onGoToScout: () => void;
}

type OwnershipFilter = "ALL" | "COLLECTED" | "MISSING";
type ViewMode = "BY_CHARACTER" | "GRID";
type BagSortMode = "OVR_DESC" | "OVR_ASC" | "RARITY";

export default function CollectingBag({ onGoToScout }: CollectingBagProps) {
  const { state, unlockAllCards } = useGameStore();
  const devMode = Boolean(state.devMode);
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>("ALL");
  const [rarityFilter, setRarityFilter] = useState<Rarity | "ALL">("ALL");
  const [posFilter, setPosFilter] = useState<Position | "ALL">("ALL");
  const [sortMode, setSortMode] = useState<BagSortMode>("OVR_DESC");
  const [viewMode, setViewMode] = useState<ViewMode>("BY_CHARACTER");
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
    return COLLECTIBLE_CARDS.filter((card) => {
      const isOwned = Boolean(state.ownedCards[card.id]);
      if (ownershipFilter === "COLLECTED" && !isOwned) return false;
      if (ownershipFilter === "MISSING" && isOwned) return false;
      if (rarityFilter !== "ALL" && card.rarity !== rarityFilter) return false;
      if (posFilter !== "ALL" && card.bestPosition !== posFilter) return false;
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
  }, [ownershipFilter, rarityFilter, posFilter, sortMode, state.ownedCards]);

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
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-6">
      {/* Header & Progress Bar */}
      <div className="border border-manga-white/15 bg-pitch/90 p-5 md:p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-mono text-[10px] tracking-[0.24em] text-ego-cyan uppercase">
            EGOIST VAULT // PLAYER COLLECTING BAG
          </div>
          <h1 className="font-impact text-4xl md:text-5xl font-black uppercase tracking-wide mt-1">
            COLLECTED {collectionStats.owned}{" "}
            <span className="text-manga-white/40">/ {collectionStats.total}</span>
          </h1>
          <p className="font-mono text-xs text-manga-white/60 mt-1">
            Click any card — including locked players — to preview full colored portraits, Base vs Max stats, and their Signature Attack or Defense Ult.
          </p>
        </div>

        {/* Per-Rarity Collection Counters + Dev Mode Unlock All */}
        <div className="flex flex-wrap items-center gap-2">
          {devMode && collectionStats.missing > 0 && (
            <button
              type="button"
              onClick={unlockAllCards}
              className="manga-cut-badge px-4 py-2.5 bg-emerald-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-emerald-300 transition-colors"
            >
              UNLOCK ALL ({collectionStats.missing})
            </button>
          )}
          {collectionStats.byRarity.map(({ rarity, have, total }) => (
            <div
              key={rarity}
              className="px-3 py-2 border bg-pitch/85 font-mono text-xs text-center min-w-[76px]"
              style={{ borderColor: `${RARITY_META[rarity].borderColor}66` }}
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
            </div>
          ))}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-manga-white/15 pb-4 font-mono text-[11px]">
        {/* Ownership Filter */}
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

        {/* Rarity + Best Position + View Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            {(["ALL", "UR", "SSR", "SR", "R", "N"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRarityFilter(r)}
                className={`px-2.5 py-1 border uppercase ${
                  rarityFilter === r
                    ? "bg-manga-white text-pitch border-manga-white font-bold"
                    : "border-manga-white/20 text-manga-white/65 hover:text-manga-white"
                }`}
              >
                {r}
              </button>
            ))}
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
                {p === "ALL" ? "ALL POS" : p}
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
              {sortMode === "OVR_ASC" ? "SORT: OVR ↑" : "SORT: OVR ↓"}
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
              className={`px-2.5 py-1 border uppercase ${
                viewMode === "BY_CHARACTER"
                  ? "border-ego-cyan text-ego-cyan"
                  : "border-manga-white/20 text-manga-white/60"
              }`}
            >
              BY STRIKER
            </button>
            <button
              type="button"
              onClick={() => setViewMode("GRID")}
              className={`px-2.5 py-1 border uppercase ${
                viewMode === "GRID"
                  ? "border-ego-cyan text-ego-cyan"
                  : "border-manga-white/20 text-manga-white/60"
              }`}
            >
              ALL CARDS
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

                <div className="flex flex-wrap gap-4 md:gap-5 pt-1">
                  {charCards.map((card) => {
                    const owned = state.ownedCards[card.id];
                    return (
                      <FifaCard
                        key={card.id}
                        card={card}
                        owned={owned}
                        locked={!owned}
                        size="md"
                        onClick={() => setInspectedCard(card)}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-wrap gap-4 md:gap-5 pt-1 justify-center md:justify-start">
          {filteredCards.map((card) => {
            const owned = state.ownedCards[card.id];
            return (
              <FifaCard
                key={card.id}
                card={card}
                owned={owned}
                locked={!owned}
                size="md"
                onClick={() => setInspectedCard(card)}
              />
            );
          })}
        </div>
      )}

      {filteredCards.length === 0 && (
        <div className="border border-manga-white/15 bg-pitch/80 p-10 text-center font-mono text-sm text-manga-white/60">
          No cards match the current filter.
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
