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
  getPositionAffinity,
} from "@/engine/stats";
import { arenaAudio } from "@/lib/audio";
import {
  MAX_BENCH_SIZE,
  useGameStore,
} from "@/store/gameStore";
import FifaCard, { FacilityPortrait } from "./FifaCard";
import CardPreviewModal from "./CardPreviewModal";
import SelectionArrow from "./SelectionArrow";

interface SquadBuilderProps {
  onGoToScout?: () => void;
}

type DragPayload =
  | { type: "BENCH"; cardId: string }
  | { type: "SLOT"; slotIndex: number; cardId: string };

type BenchSortMode = "OVR_DESC" | "OVR_ASC" | "FIT";

const DRAG_MIME = "application/x-bluelock-squad";

export default function SquadBuilder({ onGoToScout }: SquadBuilderProps) {
  const {
    state,
    selectTeam,
    renameTeam,
    setFormation,
    assignSlot,
    assignBench,
    removeBench,
    swapSlots,
    autoBestXI,
    adjustCardStars,
  } = useGameStore();

  const [selectedSlot, setSelectedSlot] = useState<number>(9); // Default ST slot
  const [selectedBenchIndex, setSelectedBenchIndex] = useState<number | null>(null);
  const [benchRoleFilter, setBenchRoleFilter] = useState<Position | "ALL">("ALL");
  const [benchSearchQuery, setBenchSearchQuery] = useState("");
  const [benchSortMode, setBenchSortMode] = useState<BenchSortMode>("OVR_DESC");
  const [previewCard, setPreviewCard] = useState<CharacterCard | null>(null);
  const [editingTeamName, setEditingTeamName] = useState(false);
  const [draftTeamName, setDraftTeamName] = useState("");

  // Drag-and-drop state
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [dragOverBackupIdx, setDragOverBackupIdx] = useState<number | null>(null);
  const [dragOverBenchId, setDragOverBenchId] = useState<string | null>(null);

  const formation = FORMATIONS[state.formation];
  const summary = computeTeamSummary(
    state.lineup,
    state.ownedCards,
    state.formation
  );

  const activeSlotDef = formation.slots[selectedSlot] ?? formation.slots[0];
  const selectedSubCardId =
    selectedBenchIndex !== null ? state.bench[selectedBenchIndex] : undefined;
  const inspectingSub = Boolean(selectedSubCardId && CARD_BY_ID[selectedSubCardId]);
  const activeCardId = inspectingSub
    ? selectedSubCardId!
    : state.lineup[selectedSlot];
  const activeCard = CARD_BY_ID[activeCardId];
  const activeOwned = state.ownedCards[activeCardId];
  const activeComputed = activeCard
    ? computeCardStats(
        activeCard,
        activeOwned,
        inspectingSub ? undefined : activeSlotDef.role
      )
    : null;

  const draggedCard = dragPayload ? CARD_BY_ID[dragPayload.cardId] : null;

  // Owned playable cards filtered by role & player name search, sorted by OVR or active slot fit
  const benchCards = useMemo(() => {
    const q = benchSearchQuery.trim().toLowerCase();
    const ownedList = Object.keys(state.ownedCards)
      .map((id) => CARD_BY_ID[id])
      .filter((c): c is CharacterCard => Boolean(c))
      .filter((c) =>
        benchRoleFilter === "ALL" ? true : c.bestPosition === benchRoleFilter
      )
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q) ||
          c.japaneseName.toLowerCase().includes(q) ||
          c.characterKey.toLowerCase().includes(q)
        );
      });

    return ownedList.sort((a, b) => {
      if (benchSortMode === "OVR_DESC" || benchSortMode === "OVR_ASC") {
        const ovrA = computeCardStats(a, state.ownedCards[a.id]).ovr;
        const ovrB = computeCardStats(b, state.ownedCards[b.id]).ovr;
        if (ovrB !== ovrA) {
          return benchSortMode === "OVR_DESC" ? ovrB - ovrA : ovrA - ovrB;
        }
        const rDiff = RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity);
        if (rDiff !== 0) return rDiff;
        return a.name.localeCompare(b.name);
      }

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
  }, [state.ownedCards, benchRoleFilter, benchSearchQuery, benchSortMode, activeSlotDef.role]);

  const readDragPayload = (e: React.DragEvent<HTMLElement>): DragPayload | null => {
    try {
      const raw = e.dataTransfer.getData(DRAG_MIME);
      if (raw) return JSON.parse(raw) as DragPayload;
    } catch {
      // Fallback to React state
    }
    return dragPayload;
  };

  const handleStartDragSlot = (
    e: React.DragEvent<HTMLElement>,
    slotIndex: number,
    cardId: string
  ) => {
    const payload: DragPayload = { type: "SLOT", slotIndex, cardId };
    setDragPayload(payload);
    try {
      e.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
      e.dataTransfer.setData("text/plain", cardId);
      e.dataTransfer.effectAllowed = "move";
    } catch {
      // Ignore browser dataTransfer restrictions
    }
  };

  const handleStartDragBench = (
    e: React.DragEvent<HTMLElement>,
    cardId: string
  ) => {
    if (!state.ownedCards[cardId]) {
      e.preventDefault();
      return;
    }
    const payload: DragPayload = { type: "BENCH", cardId };
    setDragPayload(payload);
    try {
      e.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
      e.dataTransfer.setData("text/plain", cardId);
      e.dataTransfer.effectAllowed = "move";
    } catch {
      // Ignore
    }
  };

  const clearDragState = () => {
    setDragPayload(null);
    setDragOverSlot(null);
    setDragOverBackupIdx(null);
    setDragOverBenchId(null);
  };

  const handleDropOnBackupSlot = (
    e: React.DragEvent<HTMLElement>,
    backupIdx: number
  ) => {
    e.preventDefault();
    const payload = readDragPayload(e);
    clearDragState();
    if (!payload) return;
    if (payload.type === "BENCH" && state.ownedCards[payload.cardId]) {
      assignBench(backupIdx, payload.cardId);
      arenaAudio.playKick();
    } else if (payload.type === "SLOT") {
      // Swapping a pitch slot into a backup slot: if backup slot holds a card, promote it to that pitch slot!
      const backupCardId = state.bench[backupIdx];
      if (backupCardId && state.ownedCards[backupCardId]) {
        assignSlot(payload.slotIndex, backupCardId);
        arenaAudio.playKick();
      }
    }
  };

  const handleDropOnPitchSlot = (
    e: React.DragEvent<HTMLElement>,
    targetSlotIndex: number
  ) => {
    e.preventDefault();
    const payload = readDragPayload(e);
    clearDragState();
    if (!payload) return;

    if (payload.type === "SLOT") {
      if (payload.slotIndex !== targetSlotIndex) {
        swapSlots(payload.slotIndex, targetSlotIndex);
        arenaAudio.playKick();
      }
      setSelectedSlot(targetSlotIndex);
    } else if (payload.type === "BENCH") {
      if (state.ownedCards[payload.cardId]) {
        assignSlot(targetSlotIndex, payload.cardId);
        setSelectedSlot(targetSlotIndex);
        arenaAudio.playKick();
      }
    }
  };

  const handleDropOnBenchCard = (
    e: React.DragEvent<HTMLElement>,
    benchCardId: string
  ) => {
    e.preventDefault();
    const payload = readDragPayload(e);
    clearDragState();
    if (!payload || !state.ownedCards[benchCardId]) return;

    // If user dragged a pitch slot onto an owned bench card, equip that bench card into that pitch slot!
    if (payload.type === "SLOT") {
      assignSlot(payload.slotIndex, benchCardId);
      setSelectedSlot(payload.slotIndex);
      arenaAudio.playKick();
    }
  };

  const activeTeam = state.teams[state.activeTeamIndex] ?? state.teams[0];
  const teamSummaries = useMemo(
    () =>
      state.teams.map((t) =>
        computeTeamSummary(t.lineup, state.ownedCards, t.formation)
      ),
    [state.teams, state.ownedCards]
  );

  return (
    <section className="mob-page max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-5">
      {/* 5-TEAM PRESET SWITCHER & RENAME BAR */}
      <div className="squad-preset-bar border border-ego-cyan/35 bg-pitch/95 p-3.5 md:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-ego-cyan uppercase font-bold">
            <span>SAVED SQUAD PRESETS ({state.activeTeamIndex + 1} / {state.teams.length})</span>
            <span className="text-manga-white/45 hidden sm:inline">
              // EDIT UP TO 5 TEAMS &amp; SWITCH BEFORE ANY MATCH
            </span>
          </div>

          {editingTeamName ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                renameTeam(state.activeTeamIndex, draftTeamName);
                setEditingTeamName(false);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                maxLength={22}
                value={draftTeamName}
                onChange={(e) => setDraftTeamName(e.target.value)}
                autoFocus
                placeholder={`TEAM ${state.activeTeamIndex + 1}`}
                className="px-2.5 py-1 bg-pitch border border-ego-cyan font-mono text-xs text-manga-white uppercase tracking-wider outline-none w-44"
              />
              <button
                type="submit"
                className="px-2.5 py-1 bg-ego-cyan text-pitch font-mono text-[10px] font-bold uppercase"
              >
                SAVE
              </button>
              <button
                type="button"
                onClick={() => setEditingTeamName(false)}
                className="px-2 py-1 border border-manga-white/25 font-mono text-[10px] text-manga-white/70 uppercase"
              >
                CANCEL
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraftTeamName(activeTeam?.name ?? `TEAM ${state.activeTeamIndex + 1}`);
                setEditingTeamName(true);
              }}
              className="px-2.5 py-1 border border-manga-white/25 hover:border-ego-cyan hover:text-ego-cyan font-mono text-[10px] uppercase tracking-wider transition-colors"
            >
              ✎ RENAME TEAM
            </button>
          )}
        </div>

        <div className="squad-preset-grid grid grid-cols-2 sm:grid-cols-5 gap-2">
          {state.teams.map((t, idx) => {
            const isActive = idx === state.activeTeamIndex;
            const sum = teamSummaries[idx];
            return (
              <button
                key={`team-tab-${t.id}`}
                type="button"
                onClick={() => {
                  selectTeam(idx);
                  setEditingTeamName(false);
                  setSelectedBenchIndex(null);
                  arenaAudio.playKick();
                }}
                className={`border p-2.5 text-left transition-all font-mono cursor-pointer ${
                  isActive
                    ? "border-ego-cyan bg-ego-cyan/15 shadow-[0_0_20px_rgba(0,209,255,0.28)]"
                    : "border-manga-white/15 bg-pitch hover:border-ego-cyan/60"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`px-1.5 py-[1px] text-[9px] font-black uppercase ${
                      isActive
                        ? "bg-ego-cyan text-pitch"
                        : "bg-manga-white/10 text-manga-white/70"
                    }`}
                  >
                    T{idx + 1}
                  </span>
                  <span className="font-impact text-xl leading-none text-emerald-300">
                    {sum?.avgOvr ?? 0}
                  </span>
                </div>
                <div className="font-impact text-sm sm:text-base uppercase tracking-wide text-manga-white truncate mt-1">
                  {t.name}
                </div>
                <div className="text-[9px] text-manga-white/55 flex items-center justify-between mt-0.5">
                  <span>{t.formation}</span>
                  <span>SUBS {t.bench.length}/5</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Squad Telemetry & Formation Bar */}
      <div className="mob-hero border border-manga-white/15 bg-pitch/90 p-4 md:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <div className="font-mono text-[10px] tracking-[0.22em] text-ego-cyan uppercase">
              {activeTeam?.name ?? "STARTING XI"} // DRAG &amp; DROP TACTICAL LINEUP
            </div>
            <div className="flex flex-wrap items-baseline gap-4 mt-1">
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
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-manga-white/65 mb-3">
            {draggedCard ? (
              <strong className="text-ego-cyan">
                DRAGGING {draggedCard.shortName} ({draggedCard.bestPosition}) — DROP ON ANY PITCH SLOT!
              </strong>
            ) : (
              <span />
            )}
            <span className="text-emerald-300">
              BEST = +20% (GK +150%) // FIT = +5% // OUT = -15% (GK -50%)
            </span>
          </div>

          <div
            className="squad-pitch-canvas relative w-full aspect-[4/3] md:aspect-[16/11] min-h-[340px] sm:min-h-[540px] border border-manga-white/25 select-none overflow-hidden"
            style={{
              background:
                "linear-gradient(180deg, #06141b 0%, #050a0f 50%, #06141b 100%)",
            }}
          >
            {/* Pitch Geometry SVG (clipped internally so flowing selection arrows never clip at edges) */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="w-full h-full opacity-35"
                aria-hidden="true"
              >
                <line x1="50" y1="0" x2="50" y2="100" stroke="#00D1FF" strokeWidth="0.4" />
                <circle cx="50" cy="50" r="12" fill="none" stroke="#00D1FF" strokeWidth="0.4" />
                <rect x="0" y="22" width="16" height="56" fill="none" stroke="#F5F5F5" strokeWidth="0.4" />
                <rect x="0" y="36" width="6" height="28" fill="none" stroke="#F5F5F5" strokeWidth="0.4" />
                <rect x="84" y="22" width="16" height="56" fill="none" stroke="#F5F5F5" strokeWidth="0.4" />
                <rect x="94" y="36" width="6" height="28" fill="none" stroke="#F5F5F5" strokeWidth="0.4" />
              </svg>
            </div>

            {/* 11 Interactive & Draggable Pitch Slots */}
            {formation.slots.map((slot) => {
              const cardId = state.lineup[slot.slotIndex];
              const card = CARD_BY_ID[cardId];
              if (!card) return null;
              const owned = state.ownedCards[cardId];
              const computed = computeCardStats(card, owned, slot.role);
              const isSelected =
                selectedBenchIndex === null && selectedSlot === slot.slotIndex;
              const isDropHover = dragOverSlot === slot.slotIndex;
              const isDragOrigin =
                dragPayload?.type === "SLOT" &&
                dragPayload.slotIndex === slot.slotIndex;

              // Live affinity preview if dragging a player
              const previewAffinity = draggedCard
                ? getPositionAffinity(draggedCard, slot.role)
                : null;

              const dropRingClass = isDropHover
                ? "ring-2 ring-ego-cyan scale-125 z-30 shadow-[0_0_26px_rgba(0,209,255,0.95)]"
                : previewAffinity === "BEST"
                ? "ring-2 ring-emerald-400/80 shadow-[0_0_16px_rgba(52,211,153,0.55)]"
                : previewAffinity === "SECONDARY"
                ? "ring-1 ring-sky-400/75"
                : previewAffinity === "OUT"
                ? "ring-1 ring-rose-500/50 opacity-85"
                : "";

              const portraitSrc = card.cutoutImage || card.thumbImage;
              // Spread formation lines evenly across the full horizontal pitch so larger cards have ample room
              const displayX = 9 + ((slot.x - 7) / 61) * 79;

              return (
                <button
                  key={slot.slotIndex}
                  type="button"
                  draggable
                  onDragStart={(e) =>
                    handleStartDragSlot(e, slot.slotIndex, cardId)
                  }
                  onDragEnd={clearDragState}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    if (dragOverSlot !== slot.slotIndex) {
                      setDragOverSlot(slot.slotIndex);
                    }
                  }}
                  onDragLeave={() => {
                    if (dragOverSlot === slot.slotIndex) {
                      setDragOverSlot(null);
                    }
                  }}
                  onDrop={(e) => handleDropOnPitchSlot(e, slot.slotIndex)}
                  onClick={() => {
                    if (isSelected) {
                      setPreviewCard(card);
                    } else {
                      setSelectedBenchIndex(null);
                      setSelectedSlot(slot.slotIndex);
                    }
                  }}
                  style={{
                    left: `${displayX}%`,
                    top: `${slot.y}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                  title={
                    isSelected
                      ? `Click again to inspect ${card.name} (${slot.label}) · Drag to move/swap`
                      : `Click to select ${card.name} (${slot.label}) · Drag to move/swap`
                  }
                  className={`absolute z-10 flex flex-col items-center group transition-all cursor-pointer active:cursor-grabbing ${
                    isDragOrigin ? "opacity-45 scale-95" : ""
                  } ${
                    isDropHover
                      ? "scale-115 z-30"
                      : isSelected
                      ? "scale-105 z-20"
                      : "hover:scale-108 hover:z-25"
                  }`}
                >
                  {/* Flowing selection arrow pointing at the active slot */}
                  {isSelected && !draggedCard && (
                    <span
                      aria-hidden="true"
                      className="squad-pitch-arrow absolute -top-9 left-1/2 -translate-x-1/2 z-30 pointer-events-none"
                    >
                      <SelectionArrow size="sm" />
                    </span>
                  )}

                  {/* Live Drag-Target Affinity Preview Pill */}
                  {draggedCard && !isDragOrigin && (
                    <span
                      className={`-mt-2 mb-0.5 px-1.5 py-[1px] font-mono text-[8px] font-bold uppercase tracking-wider shadow-md pointer-events-none ${
                        previewAffinity === "BEST"
                          ? "bg-emerald-400 text-pitch"
                          : previewAffinity === "SECONDARY"
                          ? "bg-sky-400 text-pitch"
                          : "bg-rose-500 text-manga-white"
                      }`}
                    >
                      {previewAffinity === "BEST"
                        ? slot.role === "GK"
                          ? "DROP +150%"
                          : "DROP +20%"
                        : previewAffinity === "SECONDARY"
                        ? "DROP +5%"
                        : slot.role === "GK"
                        ? "DROP -50%"
                        : "DROP -15%"}
                    </span>
                  )}

                  <div
                    className={`squad-pitch-card relative w-[74px] h-[98px] sm:w-[88px] sm:h-[114px] md:w-[96px] md:h-[124px] flex flex-col items-center justify-between border-2 bg-pitch/95 transition-all overflow-hidden ${dropRingClass} ${
                      card.rarity === "UR"
                        ? "border-rose-400 shadow-[0_0_22px_rgba(255,59,127,0.65)]"
                        : card.rarity === "SSR"
                        ? "border-amber-400 shadow-[0_0_18px_rgba(245,196,81,0.5)]"
                        : card.rarity === "SR"
                        ? "border-purple-400 shadow-[0_0_14px_rgba(192,132,252,0.4)]"
                        : card.rarity === "R"
                        ? "border-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.35)]"
                        : "border-manga-white/40"
                    }`}
                    style={{
                      clipPath:
                        "polygon(10% 0%, 90% 0%, 100% 11%, 96% 86%, 50% 100%, 4% 86%, 0% 11%)",
                    }}
                  >
                    {/* Subtle rarity backdrop tint */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none opacity-30"
                      style={{
                        background: `radial-gradient(circle at 50% 38%, ${card.accentColor}, transparent 75%)`,
                      }}
                    />

                    {/* Full-bleed crisp player artwork */}
                    <div className="absolute inset-0 flex items-end justify-center overflow-hidden pointer-events-none">
                      {card.isStarterFacility ? (
                        <div className="w-16 h-16 mb-3">
                          <FacilityPortrait card={card} />
                        </div>
                      ) : portraitSrc ? (
                        <img
                          src={portraitSrc}
                          alt={card.shortName}
                          draggable={false}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <span className="font-impact text-sm text-ego-cyan mb-6">
                          {card.positionLabel}
                        </span>
                      )}
                    </div>

                    {/* Top OVR & Slot Header Overlay */}
                    <div className="relative z-10 w-full flex items-center justify-between leading-none px-1.5 pt-1 pb-2 bg-gradient-to-b from-pitch/95 via-pitch/70 to-transparent">
                      <span
                        className={`squad-pitch-ovr font-impact font-black text-manga-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] ${
                          computed.ovr >= 100
                            ? "text-base sm:text-lg"
                            : "text-lg sm:text-xl"
                        }`}
                      >
                        {computed.ovr}
                      </span>
                      <span className="squad-pitch-slot font-mono text-[9px] sm:text-[10px] font-bold text-ego-cyan drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                        {slot.label}
                      </span>
                    </div>

                    {/* Bottom Nameplate Overlay */}
                    <div className="relative z-10 w-full text-center bg-gradient-to-t from-pitch via-pitch/90 to-transparent pt-2 pb-1.5 px-1">
                      <span className="squad-pitch-name block font-mono text-[9px] sm:text-[10px] font-black uppercase truncate text-manga-white drop-shadow">
                        {card.shortName}
                      </span>
                    </div>
                  </div>

                  {/* Position Match Pill */}
                  <span
                    className={`squad-pitch-pill mt-0.5 px-1.5 py-[1px] font-mono text-[8.5px] font-bold uppercase shadow ${
                      computed.affinity === "BEST"
                        ? "bg-emerald-400 text-pitch"
                        : computed.affinity === "SECONDARY"
                        ? "bg-sky-400 text-pitch"
                        : "bg-rose-500 text-manga-white"
                    }`}
                  >
                    {computed.affinity === "BEST"
                      ? slot.role === "GK"
                        ? "GK +150%"
                        : "BEST"
                      : computed.affinity === "SECONDARY"
                      ? "FIT"
                      : slot.role === "GK"
                      ? "NO GK"
                      : "OUT"}
                  </span>

                  {/* Pulsing gold ground ring under the selected slot */}
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="squad-pitch-ring absolute left-1/2 -bottom-1.5 w-24 h-3.5 rounded-[50%] border-2 border-amber-300 animate-selection-ring pointer-events-none"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* 5-SLOT HALFTIME BACKUP SUBSTITUTES BENCH */}
          <div className="mt-5 border-t border-amber-400/30 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.16em]">
              <span className="text-amber-300 font-bold">
                BACKUP BENCH ({state.bench.length}/{MAX_BENCH_SIZE}) // HALFTIME SUBSTITUTES
              </span>
              {selectedBenchIndex !== null && (
                <span className="text-manga-white/65 text-[10px]">
                  PICK A PLAYER ON RIGHT TO FILL SUB #{selectedBenchIndex + 1}
                </span>
              )}
            </div>

            <div className="squad-bench-grid grid grid-cols-2 sm:grid-cols-5 gap-3 pt-8">
              {Array.from({ length: MAX_BENCH_SIZE }).map((_, idx) => {
                const subId = state.bench[idx];
                const subCard = subId ? CARD_BY_ID[subId] : null;
                const subOwned = subId ? state.ownedCards[subId] : undefined;
                const subStats =
                  subCard && subOwned ? computeCardStats(subCard, subOwned) : null;
                const isSubSelected = selectedBenchIndex === idx;
                const isSubHover = dragOverBackupIdx === idx;
                const subPortrait = subCard
                  ? subCard.cutoutImage || subCard.thumbImage
                  : null;
                const subRarityBorder =
                  subCard?.rarity === "UR"
                    ? "border-rose-400 shadow-[0_0_20px_rgba(255,59,127,0.55)]"
                    : subCard?.rarity === "SSR"
                    ? "border-amber-400 shadow-[0_0_16px_rgba(245,196,81,0.4)]"
                    : subCard?.rarity === "SR"
                    ? "border-purple-400 shadow-[0_0_14px_rgba(192,132,252,0.35)]"
                    : subCard?.rarity === "R"
                    ? "border-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.3)]"
                    : "border-manga-white/35";

                return (
                  <div
                    key={`sub-${idx}`}
                    draggable={Boolean(subCard)}
                    onDragStart={(e) => {
                      if (subId) handleStartDragBench(e, subId);
                    }}
                    onDragEnd={clearDragState}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverBackupIdx !== idx) setDragOverBackupIdx(idx);
                    }}
                    onDragLeave={() => {
                      if (dragOverBackupIdx === idx) setDragOverBackupIdx(null);
                    }}
                    onDrop={(e) => handleDropOnBackupSlot(e, idx)}
                    onClick={() => {
                      if (subCard) {
                        if (isSubSelected) {
                          setPreviewCard(subCard);
                        } else {
                          setSelectedBenchIndex(idx);
                        }
                      } else {
                        setSelectedBenchIndex((prev) => (prev === idx ? null : idx));
                      }
                    }}
                    title={
                      subCard
                        ? isSubSelected
                          ? `Click again to inspect ${subCard.name} · Drag onto pitch to swap`
                          : `Click to select ${subCard.name} · Drag onto pitch to swap`
                        : `Click to assign Backup Sub #${idx + 1}`
                    }
                    className="relative cursor-pointer"
                  >
                    {/* Flowing selection arrow pointing at the active backup sub slot */}
                    {isSubSelected && !draggedCard && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-8 left-1/2 -translate-x-1/2 z-30 pointer-events-none"
                      >
                        <SelectionArrow size="sm" />
                      </span>
                    )}

                    <div
                      className={`squad-bench-card relative overflow-hidden border-2 min-h-[154px] sm:min-h-[176px] flex flex-col justify-between transition-all group ${
                        isSubHover
                          ? "border-ego-cyan bg-ego-cyan/15 scale-105 ring-2 ring-ego-cyan/70"
                          : isSubSelected
                          ? "border-amber-300 bg-amber-400/15 ring-2 ring-amber-300/60"
                          : subCard
                          ? `${subRarityBorder} bg-pitch/95 hover:scale-[1.03]`
                          : "border-dashed border-amber-300/35 bg-pitch/85 hover:border-amber-300/80 hover:bg-amber-400/5"
                      }`}
                    >
                    {subCard && subStats ? (
                      <>
                        {/* Rarity glow backdrop */}
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 pointer-events-none opacity-30"
                          style={{
                            background: `radial-gradient(circle at 50% 35%, ${subCard.accentColor}, transparent 75%)`,
                          }}
                        />

                        {/* Full-bleed crisp player portrait */}
                        <div className="absolute inset-0 flex items-end justify-center overflow-hidden pointer-events-none">
                          {subCard.isStarterFacility ? (
                            <div className="w-24 h-24 mb-5">
                              <FacilityPortrait card={subCard} />
                            </div>
                          ) : subPortrait ? (
                            <img
                              src={subPortrait}
                              alt={subCard.shortName}
                              draggable={false}
                              className="w-full h-full object-cover object-top"
                            />
                          ) : null}
                        </div>

                        {/* Top Bar: SUB Tag, OVR, Position & Remove Button */}
                        <div className="relative z-10 w-full px-2 pt-1.5 pb-4 bg-gradient-to-b from-pitch/95 via-pitch/75 to-transparent">
                          <div className="flex items-center justify-between font-mono text-[9px] leading-none mb-1">
                            <span className="px-1 py-[1px] bg-amber-400/20 border border-amber-300/60 text-amber-300 font-bold">
                              SUB {idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeBench(idx);
                              }}
                              title="Remove from backup bench"
                              className="w-5 h-5 flex items-center justify-center bg-pitch/90 border border-manga-white/25 text-manga-white/80 hover:border-rose-400 hover:text-rose-400 font-bold text-xs leading-none"
                            >
                              ×
                            </button>
                          </div>
                          <div className="flex items-baseline justify-between leading-none">
                            <span className="font-impact text-2xl font-black text-manga-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                              {subStats.ovr}
                            </span>
                            <span className="font-mono text-[10px] font-bold text-ego-cyan uppercase drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
                              {subCard.bestPosition} · {subCard.rarity}
                            </span>
                          </div>
                        </div>

                        {/* Bottom Nameplate */}
                        <div className="relative z-10 w-full bg-gradient-to-t from-pitch via-pitch/95 to-transparent pt-4 pb-2 px-2 text-center">
                          <span className="block font-mono text-xs font-black uppercase truncate text-manga-white drop-shadow">
                            {subCard.shortName}
                          </span>
                          <span className="block font-mono text-[8.5px] text-ego-cyan/85 uppercase tracking-wider mt-0.5">
                            {isSubSelected ? "CLICK AGAIN TO INSPECT" : "CLICK TO SELECT"}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center p-2 text-center gap-1.5">
                        <span className="px-1.5 py-0.5 bg-amber-400/15 border border-amber-300/40 font-mono text-[10px] font-bold text-amber-300">
                          SUB {idx + 1}
                        </span>
                        <span className="font-impact text-2xl text-manga-white/35 leading-none">
                          +
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-manga-white/60">
                          EMPTY SLOT
                        </span>
                      </div>
                    )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Panel: Active Slot Inspector + Draggable Bench FIFA Cards */}
        <div className="xl:col-span-5 space-y-4">
          {/* Active Slot Card + Level Up + Preview */}
          {activeCard && activeOwned && activeComputed && (
            <div className="mob-card-pad border border-ego-cyan/45 bg-pitch/90 p-4 flex flex-wrap sm:flex-nowrap items-center gap-4">
              <div className="squad-active-card-frame">
                <div className="squad-active-card-scaler">
                  <FifaCard
                    card={activeCard}
                    owned={activeOwned}
                    assignedRole={inspectingSub ? undefined : activeSlotDef.role}
                    size="md"
                    onClick={() => setPreviewCard(activeCard)}
                  />
                </div>
              </div>
              <div className="flex-1 space-y-2 font-mono text-xs">
                <div className="text-[10px] text-ego-cyan tracking-[0.2em] uppercase">
                  {inspectingSub && selectedBenchIndex !== null
                    ? `BACKUP SUB #${selectedBenchIndex + 1} // HALFTIME SUBSTITUTE`
                    : `SLOT #${activeSlotDef.slotIndex + 1} // ${activeSlotDef.label} (${activeSlotDef.role})`}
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
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {activeCard.ults.map((u) => (
                    <span
                      key={u.id}
                      className={`px-2 py-0.5 border text-[10px] font-bold uppercase ${
                        u.category === "SHOOT"
                          ? "border-amber-400/60 bg-amber-400/10 text-amber-300"
                          : u.category === "PASS"
                          ? "border-purple-400/60 bg-purple-400/10 text-purple-300"
                          : u.category === "DRIBBLE"
                          ? "border-ego-cyan/60 bg-ego-cyan/10 text-ego-cyan"
                          : "border-emerald-400/60 bg-emerald-400/10 text-emerald-300"
                      }`}
                    >
                      {u.category}: {u.name}
                    </span>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="px-2.5 py-1 border border-amber-400/40 bg-amber-400/10 font-mono text-[10px] text-amber-300 font-bold uppercase">
                    LIMIT BREAK {"★".repeat(activeOwned.stars)}
                    {"☆".repeat(5 - activeOwned.stars)} (★{activeOwned.stars}/5)
                  </span>

                  {state.devMode && (
                    <>
                      <button
                        type="button"
                        disabled={activeOwned.stars <= 0}
                        onClick={() => adjustCardStars(activeCard.id, -1)}
                        className={`px-2 py-1 border font-mono text-[10px] font-bold uppercase ${
                          activeOwned.stars > 0
                            ? "border-rose-400/70 text-rose-300 hover:bg-rose-500/20"
                            : "border-manga-white/15 text-manga-white/30 cursor-not-allowed"
                        }`}
                      >
                        -1 ★
                      </button>
                      <button
                        type="button"
                        disabled={activeOwned.stars >= 5}
                        onClick={() => adjustCardStars(activeCard.id, 1)}
                        className={`px-2 py-1 border font-mono text-[10px] font-bold uppercase ${
                          activeOwned.stars < 5
                            ? "border-emerald-400/80 text-emerald-300 hover:bg-emerald-400/20"
                            : "border-manga-white/15 text-manga-white/30 cursor-not-allowed"
                        }`}
                      >
                        +1 ★
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setPreviewCard(activeCard)}
                    className="px-3 py-1.5 border border-manga-white/25 hover:border-ego-cyan hover:text-ego-cyan font-mono text-[10px] uppercase tracking-wider"
                  >
                    INSPECT CARD
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Draggable Owned Roster Picker */}
          <div className="border border-manga-white/15 bg-pitch/90 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-manga-white/85">
                  {selectedBenchIndex !== null
                    ? `ASSIGN TO BACKUP BENCH SUB #${selectedBenchIndex + 1}`
                    : `ASSIGN → ${activeSlotDef.label} (${activeSlotDef.role})`}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
                {(["ALL", "FW", "MF", "DF", "GK"] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setBenchRoleFilter(r)}
                    className={`px-2 py-0.5 border uppercase ${
                      benchRoleFilter === r
                        ? "bg-ego-cyan text-pitch border-ego-cyan font-bold"
                        : "border-manga-white/20 text-manga-white/60 hover:text-manga-white"
                    }`}
                  >
                    {r}
                  </button>
                ))}

                <div className="flex items-center gap-1 ml-1 pl-2 border-l border-manga-white/15">
                  <button
                    type="button"
                    onClick={() =>
                      setBenchSortMode((prev) =>
                        prev === "OVR_DESC" ? "OVR_ASC" : "OVR_DESC"
                      )
                    }
                    className={`px-2 py-0.5 border uppercase transition-colors ${
                      benchSortMode === "OVR_DESC" || benchSortMode === "OVR_ASC"
                        ? "bg-amber-400 text-pitch border-amber-400 font-bold"
                        : "border-manga-white/20 text-manga-white/65 hover:text-manga-white"
                    }`}
                  >
                    {benchSortMode === "OVR_ASC" ? "OVR ↑" : "OVR ↓"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBenchSortMode("FIT")}
                    className={`px-2 py-0.5 border uppercase transition-colors ${
                      benchSortMode === "FIT"
                        ? "bg-emerald-400 text-pitch border-emerald-400 font-bold"
                        : "border-manga-white/20 text-manga-white/65 hover:text-manga-white"
                    }`}
                  >
                    SLOT FIT
                  </button>
                </div>
              </div>
            </div>

            {/* Player Name Search Bar */}
            <div className="relative flex items-center">
              <input
                type="text"
                value={benchSearchQuery}
                onChange={(e) => setBenchSearchQuery(e.target.value)}
                placeholder="SEARCH PLAYER NAME..."
                aria-label="Search player name in squad roster"
                className="mob-input w-full min-h-[44px] sm:min-h-0 pl-3 pr-9 py-1.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan text-manga-white placeholder:text-manga-white/40 font-mono text-[11px] uppercase tracking-wider outline-none transition-colors"
              />
              {benchSearchQuery && (
                <button
                  type="button"
                  onClick={() => setBenchSearchQuery("")}
                  aria-label="Clear player search"
                  className="absolute right-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center text-manga-white/60 hover:text-ego-cyan font-bold text-sm"
                >
                  ×
                </button>
              )}
            </div>

            {/* Padding top pt-11 prevents flowing selection arrow (-top-9 + bob) and badges from clipping! */}
            <div className="squad-bag-scroll max-h-[580px] overflow-y-auto pt-11 pb-3 px-1 grid grid-cols-3 min-[440px]:grid-cols-4 gap-x-1.5 2xl:gap-x-2 gap-y-5 justify-items-center">
              {benchCards.length === 0 && (
                <div className="col-span-full w-full py-10 text-center font-mono text-xs text-manga-white/55 space-y-2">
                  <div>
                    {benchSearchQuery.trim()
                      ? `No owned players matching "${benchSearchQuery.trim()}".`
                      : "No players match the selected filter."}
                  </div>
                  {benchSearchQuery.trim() && (
                    <button
                      type="button"
                      onClick={() => setBenchSearchQuery("")}
                      className="px-2.5 py-1 border border-ego-cyan text-ego-cyan text-[10px] uppercase hover:bg-ego-cyan hover:text-pitch transition-colors"
                    >
                      CLEAR SEARCH
                    </button>
                  )}
                </div>
              )}
              {benchCards.map((card) => {
                const owned = state.ownedCards[card.id];
                const isLocked = !owned;
                const inLineupIdx = state.lineup.indexOf(card.id);
                const inBenchIdx = state.bench.indexOf(card.id);
                const isCurrent =
                  selectedBenchIndex !== null
                    ? inBenchIdx === selectedBenchIndex
                    : inLineupIdx === selectedSlot;
                const isBenchDropHover = dragOverBenchId === card.id && !isLocked;

                return (
                  <div
                    key={card.id}
                    className="relative group/card flex flex-col items-center"
                  >
                    <FifaCard
                      card={card}
                      owned={owned}
                      locked={isLocked}
                      assignedRole={activeSlotDef.role}
                      size="xs"
                      className="md:w-[114px] md:h-[164px] xl:w-[100px] xl:h-[145px] 2xl:w-[112px] 2xl:h-[162px]"
                      selected={isCurrent || isBenchDropHover}
                      draggable={!isLocked}
                      onDragStart={
                        !isLocked
                          ? (e) => handleStartDragBench(e, card.id)
                          : undefined
                      }
                      onDragEnd={!isLocked ? clearDragState : undefined}
                      onDragOver={
                        !isLocked && dragPayload?.type === "SLOT"
                          ? (e) => {
                              e.preventDefault();
                              if (dragOverBenchId !== card.id) {
                                setDragOverBenchId(card.id);
                              }
                            }
                          : undefined
                      }
                      onDrop={
                        !isLocked
                          ? (e) => handleDropOnBenchCard(e, card.id)
                          : undefined
                      }
                      badgeText={
                        isCurrent
                          ? "ACTIVE"
                          : inLineupIdx !== -1
                          ? `XI #${inLineupIdx + 1}`
                          : inBenchIdx !== -1
                          ? `SUB #${inBenchIdx + 1}`
                          : undefined
                      }
                      onClick={() => {
                        if (isLocked || isCurrent) {
                          setPreviewCard(card);
                        } else if (selectedBenchIndex !== null) {
                          assignBench(selectedBenchIndex, card.id);
                          arenaAudio.playKick();
                        } else {
                          assignSlot(selectedSlot, card.id);
                          arenaAudio.playKick();
                        }
                      }}
                    />
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPreviewCard(card);
                        }}
                        title={`Inspect ${card.name}`}
                        className="mt-1 px-2 py-[1px] bg-pitch/95 border border-ego-cyan/75 text-ego-cyan hover:bg-ego-cyan hover:text-pitch font-mono text-[8.5px] font-bold uppercase tracking-wider shadow-sm transition-colors"
                      >
                        INSPECT
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Card Preview Modal (for locked roster previews or inspecting active squad card) */}
      {previewCard && (
        <CardPreviewModal
          card={previewCard}
          onClose={() => setPreviewCard(null)}
          onGoToScout={onGoToScout}
        />
      )}
    </section>
  );
}
