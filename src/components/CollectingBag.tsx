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
import {
  computeCardStats,
  getMaxLevel,
  getUpgradeCost,
} from "@/engine/stats";
import { useGameStore } from "@/store/gameStore";
import FifaCard from "./FifaCard";

interface CollectingBagProps {
  onGoToScout: () => void;
}

type OwnershipFilter = "ALL" | "COLLECTED" | "MISSING";
type ViewMode = "BY_CHARACTER" | "GRID";

export default function CollectingBag({ onGoToScout }: CollectingBagProps) {
  const { state, levelUpCard } = useGameStore();
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>("ALL");
  const [rarityFilter, setRarityFilter] = useState<Rarity | "ALL">("ALL");
  const [posFilter, setPosFilter] = useState<Position | "ALL">("ALL");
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
      const rDiff = RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity);
      if (rDiff !== 0) return rDiff;
      return a.name.localeCompare(b.name);
    });
  }, [ownershipFilter, rarityFilter, posFilter, state.ownedCards]);

  const inspectedOwned = inspectedCard
    ? state.ownedCards[inspectedCard.id]
    : undefined;
  const inspectedStats = inspectedCard
    ? computeCardStats(inspectedCard, inspectedOwned)
    : null;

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
            View every FIFA-style Blue Lock card you own and track every missing variant still locked in Scout.
          </p>
        </div>

        {/* Per-Rarity Collection Counters */}
        <div className="flex flex-wrap gap-2">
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
              { id: "MISSING", label: `MISSING (${collectionStats.missing})` },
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
            {(["ALL", "SSR", "SR", "R", "N"] as const).map((r) => (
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
            {(["ALL", "FW", "MF", "DF"] as const).map((p) => (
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
          {CHARACTER_DIRECTORY.map((charMeta) => {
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

                <div className="flex flex-wrap gap-4 md:gap-5">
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
        <div className="flex flex-wrap gap-4 md:gap-5 justify-center md:justify-start">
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

      {/* FIFA CARD DETAIL & LEVEL-UP MODAL */}
      {inspectedCard && inspectedStats && (
        <div
          className="fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setInspectedCard(null)}
        >
          <div
            className="relative w-full max-w-3xl border bg-pitch p-6 md:p-8"
            style={{ borderColor: `${inspectedCard.accentColor}88` }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setInspectedCard(null)}
              className="absolute top-4 right-4 px-3 py-1 border border-manga-white/25 font-mono text-xs hover:border-ego-cyan hover:text-ego-cyan"
            >
              CLOSE [X]
            </button>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Left Large FIFA Card */}
              <div className="md:col-span-5 flex flex-col items-center">
                <FifaCard
                  card={inspectedCard}
                  owned={inspectedOwned}
                  locked={!inspectedOwned}
                  size="lg"
                />
              </div>

              {/* Right Detailed Info + Ults + Upgrade */}
              <div className="md:col-span-7 space-y-4">
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] uppercase">
                    <span
                      className="px-2 py-0.5 font-bold text-pitch"
                      style={{
                        backgroundColor: RARITY_META[inspectedCard.rarity].color,
                      }}
                    >
                      {inspectedCard.rarity} // {RARITY_META[inspectedCard.rarity].fullName}
                    </span>
                    <span className="px-2 py-0.5 border border-emerald-400/50 text-emerald-300">
                      BEST: {inspectedCard.bestPosition} ({inspectedCard.positionLabel})
                    </span>
                  </div>
                  <h2 className="font-impact text-4xl font-black uppercase mt-2">
                    {inspectedCard.name}
                  </h2>
                  <div className="font-mono text-xs text-manga-white/60">
                    {inspectedCard.japaneseName} // {inspectedCard.epithet}
                  </div>
                </div>

                {/* Manga Panel Preview */}
                {inspectedCard.panelImage && (
                  <div className="relative h-28 overflow-hidden border border-manga-white/15">
                    <img
                      src={inspectedCard.panelImage}
                      alt={inspectedCard.name}
                      className={`w-full h-full object-cover ${
                        !inspectedOwned ? "grayscale brightness-50" : ""
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-pitch via-transparent to-transparent" />
                  </div>
                )}

                {/* Attack & Defense Ults */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
                  <div className="border border-ego-cyan/35 bg-ego-cyan/5 p-3">
                    <div className="text-[10px] text-ego-cyan uppercase tracking-widest">
                      ATTACK ULT (x{inspectedCard.attackUlt.multiplier.toFixed(2)})
                    </div>
                    <div className="font-bold text-manga-white mt-0.5">
                      {inspectedCard.attackUlt.name}
                    </div>
                    <div className="text-[10px] text-manga-white/60 mt-1">
                      {inspectedCard.attackUlt.description}
                    </div>
                    {inspectedOwned && (
                      <div className="mt-2 text-ego-cyan font-bold">
                        CLASH ATK: {inspectedStats.attackUltPower}
                      </div>
                    )}
                  </div>

                  <div className="border border-emerald-400/35 bg-emerald-400/5 p-3">
                    <div className="text-[10px] text-emerald-300 uppercase tracking-widest">
                      DEFENSE ULT (x{inspectedCard.defenseUlt.multiplier.toFixed(2)})
                    </div>
                    <div className="font-bold text-manga-white mt-0.5">
                      {inspectedCard.defenseUlt.name}
                    </div>
                    <div className="text-[10px] text-manga-white/60 mt-1">
                      {inspectedCard.defenseUlt.description}
                    </div>
                    {inspectedOwned && (
                      <div className="mt-2 text-emerald-300 font-bold">
                        CLASH DEF: {inspectedStats.defenseUltPower}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions: Level Up (if owned) OR Go to Scout (if missing) */}
                {inspectedOwned ? (
                  <div className="pt-2 border-t border-manga-white/15 flex flex-wrap items-center justify-between gap-3">
                    <div className="font-mono text-xs">
                      <span className="text-manga-white/60">LEVEL: </span>
                      <span className="font-bold text-manga-white">
                        {inspectedOwned.level} / {getMaxLevel(inspectedCard)}
                      </span>
                      <span className="text-amber-300 ml-3">
                        {"★".repeat(inspectedOwned.stars)}
                        {"☆".repeat(5 - inspectedOwned.stars)}
                      </span>
                    </div>

                    {inspectedOwned.level < getMaxLevel(inspectedCard) ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={
                            state.trainingData < getUpgradeCost(inspectedOwned.level)
                          }
                          onClick={() => levelUpCard(inspectedCard.id, 1)}
                          className={`manga-cut-badge px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider ${
                            state.trainingData >= getUpgradeCost(inspectedOwned.level)
                              ? "bg-amber-400 text-pitch hover:bg-amber-300"
                              : "bg-manga-white/10 text-manga-white/35 cursor-not-allowed"
                          }`}
                        >
                          LEVEL UP +1 (⚡{getUpgradeCost(inspectedOwned.level)})
                        </button>
                        <button
                          type="button"
                          disabled={
                            state.trainingData < getUpgradeCost(inspectedOwned.level)
                          }
                          onClick={() => levelUpCard(inspectedCard.id, 5)}
                          className={`px-3 py-2 border font-mono text-xs font-bold uppercase ${
                            state.trainingData >= getUpgradeCost(inspectedOwned.level)
                              ? "border-amber-400/60 text-amber-300 hover:bg-amber-400/15"
                              : "border-manga-white/15 text-manga-white/30 cursor-not-allowed"
                          }`}
                        >
                          +5 LV
                        </button>
                      </div>
                    ) : (
                      <span className="font-mono text-xs text-emerald-300 font-bold">
                        MAX LEVEL REACHED
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="pt-3 border-t border-manga-white/15 flex items-center justify-between gap-3">
                    <span className="font-mono text-xs text-manga-white/65">
                      Not yet collected — available in Blue Lock Man Scout!
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setInspectedCard(null);
                        onGoToScout();
                      }}
                      className="manga-cut-badge px-5 py-2 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-manga-white"
                    >
                      SCOUT NOW &rarr;
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
