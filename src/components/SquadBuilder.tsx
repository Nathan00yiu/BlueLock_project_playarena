"use client";

import React, { useMemo, useState } from "react";
import {
  CARD_BY_ID,
  RARITY_ORDER,
  type CharacterCard,
  type Position,
} from "@/data/characters";
import { FORMATION_LIST, FORMATIONS } from "@/data/formations";
import {
  computeCardStats,
  computeTeamSummary,
  getMaxLevel,
  getUpgradeCost,
} from "@/engine/stats";
import { useGameStore } from "@/store/gameStore";
import FifaCard from "./FifaCard";

export default function SquadBuilder() {
  const { state, setFormation, assignSlot, autoBestXI, levelUpCard } =
    useGameStore();
  const [selectedSlot, setSelectedSlot] = useState<number>(9); // Default ST slot
  const [benchRoleFilter, setBenchRoleFilter] = useState<Position | "ALL">("ALL");

  const formation = FORMATIONS[state.formation];
  const summary = computeTeamSummary(
    state.lineup,
    state.ownedCards,
    state.formation
  );

  const activeSlotDef = formation.slots[selectedSlot] ?? formation.slots[0];
  const activeCardId = state.lineup[selectedSlot];
  const activeCard = CARD_BY_ID[activeCardId];
  const activeOwned = state.ownedCards[activeCardId];
  const activeComputed = activeCard
    ? computeCardStats(activeCard, activeOwned, activeSlotDef.role)
    : null;

  // Owned cards sorted by best fit for the currently selected pitch slot
  const benchCards = useMemo(() => {
    return Object.keys(state.ownedCards)
      .map((id) => CARD_BY_ID[id])
      .filter((c): c is CharacterCard => Boolean(c))
      .filter((c) =>
        benchRoleFilter === "ALL" ? true : c.bestPosition === benchRoleFilter
      )
      .sort((a, b) => {
        const statA = computeCardStats(a, state.ownedCards[a.id], activeSlotDef.role);
        const statB = computeCardStats(b, state.ownedCards[b.id], activeSlotDef.role);
        const scoreA =
          (activeSlotDef.role === "DF" || activeSlotDef.role === "GK"
            ? statA.defenseUltPower
            : statA.attackUltPower) +
          (statA.affinity === "BEST" ? 40 : statA.affinity === "SECONDARY" ? 12 : 0);
        const scoreB =
          (activeSlotDef.role === "DF" || activeSlotDef.role === "GK"
            ? statB.defenseUltPower
            : statB.attackUltPower) +
          (statB.affinity === "BEST" ? 40 : statB.affinity === "SECONDARY" ? 12 : 0);
        if (scoreB !== scoreA) return scoreB - scoreA;
        return RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity);
      });
  }, [state.ownedCards, benchRoleFilter, activeSlotDef.role]);

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-5">
      {/* Top Squad Telemetry & Formation Bar */}
      <div className="border border-manga-white/15 bg-pitch/90 p-4 md:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <div className="font-mono text-[10px] tracking-[0.22em] text-ego-cyan uppercase">
              STARTING XI // TACTICAL LINEUP
            </div>
            <div className="flex items-baseline gap-4 mt-1">
              <span className="font-impact text-4xl font-black">
                OVR <span className="text-emerald-300">{summary.avgOvr}</span>
              </span>
              <span className="font-mono text-xs text-ego-cyan">
                TEAM ATK {summary.totalAttack}
              </span>
              <span className="font-mono text-xs text-emerald-300">
                TEAM DEF {summary.totalDefense}
              </span>
              <span className="font-mono text-xs text-amber-300">
                BEST POS {summary.bestPosCount}/11
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {FORMATION_LIST.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFormation(f.id)}
              className={`px-3 py-1.5 border font-mono text-xs font-bold uppercase transition-colors ${
                state.formation === f.id
                  ? "bg-manga-white text-pitch border-manga-white"
                  : "border-manga-white/20 text-manga-white/70 hover:border-ego-cyan"
              }`}
            >
              {f.id}
            </button>
          ))}

          <button
            type="button"
            onClick={autoBestXI}
            className="manga-cut-badge ml-1 px-4 py-1.5 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-manga-white"
          >
            AUTO-BEST XI
          </button>
        </div>
      </div>

      {/* Main Split: 2D 11-Slot Formation Pitch (Left) + Bench & Upgrade (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Interactive 2D Formation Pitch */}
        <div className="xl:col-span-7 border border-manga-white/20 bg-pitch/90 p-3 md:p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-manga-white/60 mb-3">
            <span>CLICK ANY PITCH SLOT TO SWAP PLAYER</span>
            <span className="text-emerald-300">
              BEST POS = +20% // SUB = +5% // OUT = -15%
            </span>
          </div>

          <div
            className="relative w-full aspect-[4/3] md:aspect-[16/11] border border-manga-white/25 overflow-hidden"
            style={{
              background:
                "linear-gradient(180deg, #06141b 0%, #050a0f 50%, #06141b 100%)",
            }}
          >
            {/* Pitch Geometry SVG */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none opacity-35"
              aria-hidden="true"
            >
              {/* Halfway Line */}
              <line x1="50" y1="0" x2="50" y2="100" stroke="#00D1FF" strokeWidth="0.4" />
              {/* Center Circle */}
              <circle cx="50" cy="50" r="12" fill="none" stroke="#00D1FF" strokeWidth="0.4" />
              {/* Left Penalty Area (Home GK) */}
              <rect x="0" y="22" width="16" height="56" fill="none" stroke="#F5F5F5" strokeWidth="0.4" />
              <rect x="0" y="36" width="6" height="28" fill="none" stroke="#F5F5F5" strokeWidth="0.4" />
              {/* Right Penalty Area (Attack Direction) */}
              <rect x="84" y="22" width="16" height="56" fill="none" stroke="#F5F5F5" strokeWidth="0.4" />
              <rect x="94" y="36" width="6" height="28" fill="none" stroke="#F5F5F5" strokeWidth="0.4" />
            </svg>

            {/* 11 Interactive Pitch Slots */}
            {formation.slots.map((slot) => {
              const cardId = state.lineup[slot.slotIndex];
              const card = CARD_BY_ID[cardId];
              if (!card) return null;
              const owned = state.ownedCards[cardId];
              const computed = computeCardStats(card, owned, slot.role);
              const isSelected = selectedSlot === slot.slotIndex;

              return (
                <button
                  key={slot.slotIndex}
                  type="button"
                  onClick={() => setSelectedSlot(slot.slotIndex)}
                  style={{
                    left: `${slot.x}%`,
                    top: `${slot.y}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                  className={`absolute z-10 flex flex-col items-center group transition-transform ${
                    isSelected ? "scale-110 z-20" : "hover:scale-105"
                  }`}
                >
                  <div
                    className={`w-12 h-14 md:w-14 md:h-16 flex flex-col items-center justify-between p-1 border-2 bg-pitch/95 transition-all ${
                      isSelected
                        ? "border-ego-cyan shadow-[0_0_20px_rgba(0,209,255,0.75)]"
                        : card.rarity === "SSR"
                        ? "border-amber-400 shadow-[0_0_12px_rgba(245,196,81,0.45)]"
                        : card.rarity === "SR"
                        ? "border-purple-400"
                        : card.rarity === "R"
                        ? "border-sky-400"
                        : "border-manga-white/35"
                    }`}
                    style={{
                      clipPath:
                        "polygon(12% 0%, 88% 0%, 100% 14%, 95% 84%, 50% 100%, 5% 84%, 0% 14%)",
                    }}
                  >
                    <div className="w-full flex items-center justify-between leading-none px-0.5">
                      <span className="font-impact text-sm font-black text-manga-white">
                        {computed.ovr}
                      </span>
                      <span className="font-mono text-[8px] font-bold text-ego-cyan">
                        {slot.label}
                      </span>
                    </div>

                    {card.thumbImage ? (
                      <img
                        src={card.cutoutImage || card.thumbImage}
                        alt={card.shortName}
                        className="w-8 h-7 object-contain"
                      />
                    ) : (
                      <span className="font-impact text-[10px] text-ego-cyan">
                        {card.positionLabel}
                      </span>
                    )}

                    <span className="font-mono text-[7px] font-bold uppercase truncate w-full text-center text-manga-white/90">
                      {card.shortName}
                    </span>
                  </div>

                  {/* Position Match Dot */}
                  <span
                    className={`mt-0.5 px-1 font-mono text-[8px] font-bold uppercase ${
                      computed.affinity === "BEST"
                        ? "bg-emerald-400 text-pitch"
                        : computed.affinity === "SECONDARY"
                        ? "bg-sky-400 text-pitch"
                        : "bg-rose-500 text-manga-white"
                    }`}
                  >
                    {computed.affinity === "BEST"
                      ? "BEST"
                      : computed.affinity === "SECONDARY"
                      ? "FIT"
                      : "OUT"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Panel: Active Slot Inspector + Bench FIFA Cards */}
        <div className="xl:col-span-5 space-y-4">
          {/* Active Slot Card + Level Up */}
          {activeCard && activeOwned && activeComputed && (
            <div className="border border-ego-cyan/45 bg-pitch/90 p-4 flex flex-wrap sm:flex-nowrap items-center gap-4">
              <FifaCard
                card={activeCard}
                owned={activeOwned}
                assignedRole={activeSlotDef.role}
                size="sm"
              />
              <div className="flex-1 space-y-2 font-mono text-xs">
                <div className="text-[10px] text-ego-cyan tracking-[0.2em] uppercase">
                  SLOT #{activeSlotDef.slotIndex + 1} // {activeSlotDef.label} ({activeSlotDef.role})
                </div>
                <div className="font-impact text-3xl font-black uppercase leading-none">
                  {activeCard.name}
                </div>
                <div className="text-manga-white/70">
                  Best Position:{" "}
                  <strong className="text-emerald-300">
                    {activeCard.bestPosition} ({activeCard.positionLabel})
                  </strong>
                  {activeCard.secondaryPosition && (
                    <span className="text-sky-300 ml-2">
                      Sub: {activeCard.secondaryPosition}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <span className="text-ego-cyan font-bold">
                    ATK ULT: {activeComputed.attackUltPower}
                  </span>
                  <span className="text-emerald-300 font-bold">
                    DEF ULT: {activeComputed.defenseUltPower}
                  </span>
                </div>
                {activeOwned.level < getMaxLevel(activeCard) && (
                  <button
                    type="button"
                    disabled={
                      state.trainingData < getUpgradeCost(activeOwned.level)
                    }
                    onClick={() => levelUpCard(activeCard.id, 1)}
                    className={`mt-2 manga-cut-badge px-4 py-1.5 font-mono text-[11px] font-bold uppercase ${
                      state.trainingData >= getUpgradeCost(activeOwned.level)
                        ? "bg-amber-400 text-pitch hover:bg-amber-300"
                        : "bg-manga-white/10 text-manga-white/35 cursor-not-allowed"
                    }`}
                  >
                    TRAIN +1 LV (⚡{getUpgradeCost(activeOwned.level)})
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Bench Picker */}
          <div className="border border-manga-white/15 bg-pitch/90 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-manga-white/80">
                ASSIGN TO {activeSlotDef.label} ({activeSlotDef.role})
              </span>
              <div className="flex items-center gap-1 font-mono text-[10px]">
                {(["ALL", "FW", "MF", "DF", "GK"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setBenchRoleFilter(r)}
                    className={`px-2 py-0.5 border uppercase ${
                      benchRoleFilter === r
                        ? "bg-ego-cyan text-pitch border-ego-cyan font-bold"
                        : "border-manga-white/20 text-manga-white/60"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div className="max-h-[400px] overflow-y-auto pr-1 flex flex-wrap gap-3 justify-center sm:justify-start">
              {benchCards.map((card) => {
                const owned = state.ownedCards[card.id];
                const inLineupIdx = state.lineup.indexOf(card.id);
                const isCurrent = inLineupIdx === selectedSlot;

                return (
                  <FifaCard
                    key={card.id}
                    card={card}
                    owned={owned}
                    assignedRole={activeSlotDef.role}
                    size="sm"
                    selected={isCurrent}
                    badgeText={
                      isCurrent
                        ? "ACTIVE"
                        : inLineupIdx !== -1
                        ? `XI #${inLineupIdx + 1}`
                        : undefined
                    }
                    onClick={() => assignSlot(selectedSlot, card.id)}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
