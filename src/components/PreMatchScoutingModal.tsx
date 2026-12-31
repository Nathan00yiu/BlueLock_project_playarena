"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CARD_BY_ID,
  hasAttackUlt,
  RARITY_META,
  type CharacterCard,
  type FifaBaseStats,
} from "@/data/characters";
import { FORMATIONS, type FormationId } from "@/data/formations";
import type { RivalStage } from "@/data/stages";
import {
  computeCardStats,
  computeTeamSummary,
  type OwnedCardState,
} from "@/engine/stats";
import { useGameStore } from "@/store/gameStore";
import CardPreviewModal from "./CardPreviewModal";

interface PreMatchScoutingModalProps {
  stage: RivalStage;
  storyTag?: string | null;
  playerLineup: string[];
  playerOwnedCards: Record<string, OwnedCardState>;
  playerFormation: FormationId;
  onConfirmKickoff: () => void;
  onCancel: () => void;
  onEditSquad?: () => void;
}

const STAT_KEYS: Array<{ key: keyof FifaBaseStats; label: string }> = [
  { key: "pac", label: "PAC" },
  { key: "sho", label: "SHO" },
  { key: "pas", label: "PAS" },
  { key: "dri", label: "DRI" },
  { key: "def", label: "DEF" },
  { key: "phy", label: "PHY" },
];

function computeAvgSixStats(
  lineup: string[],
  formationId: FormationId,
  getOwned: (cardId: string) => OwnedCardState | undefined
): FifaBaseStats {
  const slots = FORMATIONS[formationId].slots;
  const totals: FifaBaseStats = { pac: 0, sho: 0, pas: 0, dri: 0, def: 0, phy: 0 };
  let count = 0;

  slots.forEach((slot, idx) => {
    const cardId = lineup[idx];
    const card = CARD_BY_ID[cardId];
    if (!card) return;
    const computed = computeCardStats(card, getOwned(cardId), slot.role);
    totals.pac += computed.stats.pac;
    totals.sho += computed.stats.sho;
    totals.pas += computed.stats.pas;
    totals.dri += computed.stats.dri;
    totals.def += computed.stats.def;
    totals.phy += computed.stats.phy;
    count += 1;
  });

  if (count === 0) return totals;
  return {
    pac: Math.round(totals.pac / count),
    sho: Math.round(totals.sho / count),
    pas: Math.round(totals.pas / count),
    dri: Math.round(totals.dri / count),
    def: Math.round(totals.def / count),
    phy: Math.round(totals.phy / count),
  };
}

export default function PreMatchScoutingModal({
  stage,
  storyTag,
  playerLineup,
  playerOwnedCards,
  playerFormation,
  onConfirmKickoff,
  onCancel,
  onEditSquad,
}: PreMatchScoutingModalProps) {
  const { state, selectTeam } = useGameStore();
  const [inspectedCard, setInspectedCard] = useState<CharacterCard | null>(null);

  const activeTeam = state.teams[state.activeTeamIndex] ?? state.teams[0];
  const allTeamSummaries = useMemo(
    () =>
      state.teams.map((t) =>
        computeTeamSummary(t.lineup, playerOwnedCards, t.formation)
      ),
    [state.teams, playerOwnedCards]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (inspectedCard) {
          setInspectedCard(null);
        } else {
          onCancel();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onCancel, inspectedCard]);

  const rivalOwnedMap = useMemo<Record<string, OwnedCardState>>(() => {
    const map: Record<string, OwnedCardState> = {};
    for (const id of stage.opponentLineup) {
      map[id] = {
        cardId: id,
        level: stage.opponentLevel,
        stars: stage.opponentStars,
        copies: stage.opponentStars + 1,
        obtainedAt: 0,
      };
    }
    return map;
  }, [stage.opponentLineup, stage.opponentLevel, stage.opponentStars]);

  const homeSummary = useMemo(
    () => computeTeamSummary(playerLineup, playerOwnedCards, playerFormation),
    [playerLineup, playerOwnedCards, playerFormation]
  );
  const awaySummary = useMemo(
    () => computeTeamSummary(stage.opponentLineup, rivalOwnedMap, stage.formation),
    [stage.opponentLineup, rivalOwnedMap, stage.formation]
  );

  const homeAvg = useMemo(
    () => computeAvgSixStats(playerLineup, playerFormation, (id) => playerOwnedCards[id]),
    [playerLineup, playerFormation, playerOwnedCards]
  );
  const awayAvg = useMemo(
    () => computeAvgSixStats(stage.opponentLineup, stage.formation, (id) => rivalOwnedMap[id]),
    [stage.opponentLineup, stage.formation, rivalOwnedMap]
  );

  const rivalRoster = useMemo(() => {
    const form = FORMATIONS[stage.formation];
    return form.slots
      .map((slot, idx) => {
        const card = CARD_BY_ID[stage.opponentLineup[idx]] ?? CARD_BY_ID["facility_dfc_n"];
        const computed = computeCardStats(card, rivalOwnedMap[card.id], slot.role);
        return { slot, card, computed };
      })
      .sort((a, b) => b.computed.ovr - a.computed.ovr);
  }, [stage.formation, stage.opponentLineup, rivalOwnedMap]);

  const ovrDiff = homeSummary.avgOvr - awaySummary.avgOvr;
  const maxAtk = Math.max(1, homeSummary.totalAttack + awaySummary.totalAttack);
  const maxDef = Math.max(1, homeSummary.totalDefense + awaySummary.totalDefense);
  const rivalForm = FORMATIONS[stage.formation];

  return (
    <div
      className="pms-backdrop !mt-0 fixed inset-0 z-50 bg-pitch/95 backdrop-blur-md flex items-center justify-center p-2 sm:p-3 lg:p-6 safe-top safe-bottom safe-x"
      onClick={onCancel}
    >
      <div
        className="pms-dialog relative w-full max-w-7xl max-h-[94dvh] flex flex-col border-2 bg-pitch shadow-[0_0_80px_rgba(0,209,255,0.25)] overflow-hidden"
        style={{ borderColor: stage.accentColor }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Matchup Header */}
        <div className="pms-header shrink-0 border-b border-manga-white/15 bg-pitch/95 px-4 lg:px-5 py-2 lg:py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 lg:gap-2 font-mono text-[9.5px] lg:text-[10px] uppercase tracking-[0.18em]">
              <span
                className="px-2 py-0.5 text-pitch font-bold"
                style={{ backgroundColor: stage.accentColor }}
              >
                {storyTag ?? stage.arcTag}
              </span>
              <span
                className={`px-2 py-0.5 font-bold border ${
                  stage.difficulty === "EASY"
                    ? "border-emerald-400/70 text-emerald-300 bg-emerald-400/10"
                    : stage.difficulty === "MEDIUM" || stage.difficulty === "NORMAL"
                    ? "border-amber-400/70 text-amber-300 bg-amber-400/10"
                    : "border-rose-500/70 text-rose-300 bg-rose-500/10"
                }`}
              >
                {stage.difficulty}
              </span>
              <span className="landscape-hide-short px-2 py-0.5 border border-manga-white/25 text-manga-white/80">
                PRE-MATCH SCOUTING
              </span>
              <span
                className={`px-2 py-0.5 font-bold ${
                  ovrDiff >= 4
                    ? "bg-emerald-400/20 text-emerald-300 border border-emerald-400/50"
                    : ovrDiff >= -4
                    ? "bg-amber-400/20 text-amber-300 border border-amber-400/50"
                    : "bg-rose-500/20 text-rose-300 border border-rose-500/50"
                }`}
              >
                {ovrDiff >= 4
                  ? `ADVANTAGE +${ovrDiff} OVR`
                  : ovrDiff >= -4
                  ? "EVEN MATCH"
                  : `UNDERDOG ${ovrDiff} OVR`}
              </span>
            </div>
            <h2 className="font-impact text-xl sm:text-2xl lg:text-4xl font-black uppercase tracking-wide mt-0.5 lg:mt-1 truncate">
              {activeTeam?.name ?? "BLUE LOCK XI"}{" "}
              <span className="text-manga-white/35 mx-1">VS</span>{" "}
              <span style={{ color: stage.accentColor }}>{stage.name}</span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="shrink-0 min-h-[38px] lg:min-h-0 px-3 py-1.5 border border-manga-white/25 font-mono text-[10px] uppercase hover:border-ego-cyan hover:text-ego-cyan"
          >
            CLOSE [X]
          </button>
        </div>

        {/* 5-TEAM QUICK SWITCHER BEFORE KICKOFF */}
        <div className="pms-team-bar shrink-0 border-b border-manga-white/15 bg-pitch/90 px-4 lg:px-5 py-2 lg:py-3 flex items-center justify-between gap-2.5 overflow-x-auto no-scrollbar">
          <div className="shrink-0 font-mono text-[10px] uppercase tracking-[0.18em] text-ego-cyan font-bold">
            TEAM ({state.activeTeamIndex + 1}/{state.teams.length}):
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {state.teams.map((t, idx) => {
              const isSelected = idx === state.activeTeamIndex;
              const sum = allTeamSummaries[idx];
              return (
                <button
                  key={`pre-team-${t.id}`}
                  type="button"
                  onClick={() => selectTeam(idx)}
                  className={`px-2.5 py-1.5 border font-mono text-[10px] uppercase transition-all flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? "border-ego-cyan bg-ego-cyan text-pitch font-black shadow-[0_0_16px_rgba(0,209,255,0.45)]"
                      : "border-manga-white/20 bg-pitch text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan"
                  }`}
                >
                  <span>T{idx + 1}: {t.name}</span>
                  <span
                    className={`px-1 py-[0.5px] text-[9px] font-bold ${
                      isSelected
                        ? "bg-pitch text-ego-cyan"
                        : "bg-manga-white/10 text-emerald-300"
                    }`}
                  >
                    OVR {sum?.avgOvr ?? 0} · {t.formation}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Body: Left Comparison Stats, Right Opponent Formation & XI */}
        <div className="pms-body flex-1 min-h-0 overflow-y-auto p-3.5 lg:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5">
          {/* LEFT: Head-to-Head Team Stats Comparison */}
          <div className="lg:col-span-5 space-y-3 lg:space-y-4">
            {/* Big OVR / ATK / DEF Strip */}
            <div className="grid grid-cols-3 gap-2 font-mono text-center">
              <div className="pms-ovr-card border border-ego-cyan/40 bg-ego-cyan/5 p-3">
                <div className="text-[9px] text-ego-cyan uppercase">YOUR XI ({playerFormation})</div>
                <div className="pms-ovr-digit font-impact text-4xl text-manga-white leading-none mt-1">
                  {homeSummary.avgOvr}
                </div>
                <div className="text-[9px] text-manga-white/55 mt-0.5">AVG OVR</div>
              </div>

              <div className="pms-ovr-card border border-manga-white/15 bg-pitch/80 p-3 flex flex-col items-center justify-center">
                <span className="font-impact text-2xl text-amber-300">VS</span>
                <span className="text-[8px] text-manga-white/50 uppercase mt-0.5">
                  ★{stage.opponentStars} LIMIT BREAK
                </span>
              </div>

              <div
                className="pms-ovr-card border p-3"
                style={{
                  borderColor: `${stage.accentColor}77`,
                  backgroundColor: `${stage.accentColor}12`,
                }}
              >
                <div
                  className="text-[9px] uppercase truncate"
                  style={{ color: stage.accentColor }}
                >
                  RIVAL ({stage.formation})
                </div>
                <div className="pms-ovr-digit font-impact text-4xl text-manga-white leading-none mt-1">
                  {awaySummary.avgOvr}
                </div>
                <div className="text-[9px] text-manga-white/55 mt-0.5">AVG OVR</div>
              </div>
            </div>

            {/* Total Team ATK & DEF Comparison Bars */}
            <div className="border border-manga-white/15 bg-pitch/80 p-3.5 space-y-3 font-mono text-xs">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-ego-cyan font-bold">{homeSummary.totalAttack}</span>
                  <span className="text-[10px] tracking-[0.2em] text-manga-white/60">TEAM ATK</span>
                  <span className="text-rose-400 font-bold">{awaySummary.totalAttack}</span>
                </div>
                <div className="w-full h-2.5 bg-rose-500/35 flex overflow-hidden">
                  <div
                    className="h-full bg-ego-cyan transition-all"
                    style={{ width: `${Math.round((homeSummary.totalAttack / maxAtk) * 100)}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-emerald-300 font-bold">{homeSummary.totalDefense}</span>
                  <span className="text-[10px] tracking-[0.2em] text-manga-white/60">TEAM DEF</span>
                  <span className="text-rose-400 font-bold">{awaySummary.totalDefense}</span>
                </div>
                <div className="w-full h-2.5 bg-rose-500/35 flex overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 transition-all"
                    style={{ width: `${Math.round((homeSummary.totalDefense / maxDef) * 100)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* 6 Core Stat Comparison Table (PAC / SHO / PAS / DRI / DEF / PHY) */}
            <div className="border border-manga-white/15 bg-pitch/80 p-3.5 space-y-2 font-mono text-xs">
              <div className="text-[10px] tracking-[0.2em] text-amber-300 uppercase font-bold">
                AVERAGE TEAM ATTRIBUTES
              </div>
              {STAT_KEYS.map(({ key, label }) => {
                const hv = homeAvg[key];
                const av = awayAvg[key];
                const homeAhead = hv >= av;
                const total = Math.max(1, hv + av);
                return (
                  <div key={key} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                    <span
                      className={`col-span-2 text-right font-bold ${
                        homeAhead ? "text-ego-cyan" : "text-manga-white/65"
                      }`}
                    >
                      {hv}
                    </span>
                    <div className="col-span-8 flex flex-col gap-0.5">
                      <div className="flex items-center justify-between text-[8px] text-manga-white/45 tracking-widest">
                        <span>{homeAhead ? "▲" : ""}</span>
                        <span>{label}</span>
                        <span>{!homeAhead ? "▲" : ""}</span>
                      </div>
                      <div className="h-1.5 w-full bg-rose-500/40 flex overflow-hidden">
                        <div
                          className="h-full bg-ego-cyan"
                          style={{ width: `${Math.round((hv / total) * 100)}%` }}
                        />
                      </div>
                    </div>
                    <span
                      className={`col-span-2 font-bold ${
                        !homeAhead ? "text-rose-400" : "text-manga-white/65"
                      }`}
                    >
                      {av}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Opponent Formation Pitch & Top Players */}
          <div className="lg:col-span-7 space-y-4">
            {/* Full-Width Readable Rival Formation Pitch */}
            <div className="border border-manga-white/15 bg-pitch/80 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.16em]">
                <span className="text-rose-400 font-bold">
                  OPPONENT FORMATION ({stage.formation}) // CLICK ANY PLAYER TO INSPECT
                </span>
                <span className="text-manga-white/60 text-[10px]">{rivalForm.name}</span>
              </div>

              <div
                className="pms-pitch relative w-full min-h-[340px] sm:min-h-[400px] border border-manga-white/25 overflow-hidden"
                style={{
                  background: "linear-gradient(180deg, #160912 0%, #07050a 50%, #160912 100%)",
                }}
              >
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  className="absolute inset-0 w-full h-full opacity-30 pointer-events-none"
                  aria-hidden="true"
                >
                  <line x1="50" y1="0" x2="50" y2="100" stroke="#FF1E56" strokeWidth="0.5" />
                  <circle cx="50" cy="50" r="14" fill="none" stroke="#FF1E56" strokeWidth="0.5" />
                  <rect x="0" y="22" width="16" height="56" fill="none" stroke="#F5F5F5" strokeWidth="0.5" />
                  <rect x="84" y="22" width="16" height="56" fill="none" stroke="#F5F5F5" strokeWidth="0.5" />
                </svg>

                {rivalForm.slots.map((slot, idx) => {
                  const card = CARD_BY_ID[stage.opponentLineup[idx]] ?? CARD_BY_ID["facility_dfc_n"];
                  const computed = computeCardStats(card, rivalOwnedMap[card.id], slot.role);
                  // Spread formation evenly across the full horizontal pitch (GK on right ~91%, FW on left ~12%)
                  const displayX = 91 - ((slot.x - 7) / 61) * 79;
                  const borderCol =
                    card.rarity === "UR"
                      ? "#FF3B7F"
                      : card.rarity === "SSR"
                      ? "#F5C451"
                      : card.rarity === "SR"
                      ? "#C084FC"
                      : card.rarity === "R"
                      ? "#38BDF8"
                      : "#FF1E56";

                  return (
                    <button
                      key={`scout-${idx}`}
                      type="button"
                      onClick={() => setInspectedCard(card)}
                      title={`Click to inspect ${card.name} (${card.rarity})`}
                      style={{
                        left: `${displayX}%`,
                        top: `${slot.y}%`,
                        transform: "translate(-50%, -50%)",
                      }}
                      className="absolute flex flex-col items-center group hover:scale-110 hover:z-30 transition-transform cursor-pointer"
                    >
                      <div
                        className="pms-pitch-token relative w-[58px] h-[76px] sm:w-[68px] sm:h-[88px] border-2 bg-pitch/95 overflow-hidden flex flex-col justify-between shadow-lg"
                        style={{
                          borderColor: borderCol,
                          boxShadow:
                            card.rarity === "UR"
                              ? "0 0 16px rgba(255,59,127,0.55)"
                              : card.rarity === "SSR"
                              ? "0 0 14px rgba(245,196,81,0.45)"
                              : undefined,
                        }}
                      >
                        {/* Portrait */}
                        <div className="absolute inset-0 flex items-end justify-center overflow-hidden pointer-events-none">
                          {card.cutoutImage || card.thumbImage ? (
                            <img
                              src={card.cutoutImage || card.thumbImage}
                              alt={card.shortName}
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <span className="font-impact text-xs text-rose-300 mb-4">
                              {slot.label}
                            </span>
                          )}
                        </div>

                        {/* Top OVR & Slot */}
                        <div className="relative z-10 w-full flex items-center justify-between px-1 pt-0.5 pb-2 bg-gradient-to-b from-pitch/95 via-pitch/75 to-transparent leading-none">
                          <span className="font-impact text-sm sm:text-base font-black text-manga-white drop-shadow">
                            {computed.ovr}
                          </span>
                          <span className="font-mono text-[8px] font-bold text-rose-300 drop-shadow">
                            {slot.label}
                          </span>
                        </div>

                        {/* Bottom Nameplate */}
                        <div className="relative z-10 w-full bg-gradient-to-t from-pitch via-pitch/95 to-transparent pt-2 pb-1 px-1 text-center">
                          <span className="block font-mono text-[8.5px] sm:text-[9.5px] font-black uppercase truncate text-manga-white">
                            {card.shortName}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Opponent Starting XI Roster Breakdown */}
            <div className="border border-manga-white/15 bg-pitch/80 p-3.5 space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-amber-300 font-bold">
                RIVAL LINEUP &amp; THREAT RATINGS
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1 font-mono text-xs">
                {rivalRoster.map(({ slot, card, computed }) => (
                  <button
                    key={`rr-${slot.slotIndex}`}
                    type="button"
                    onClick={() => setInspectedCard(card)}
                    className="px-2.5 py-2 border border-manga-white/15 bg-pitch/90 hover:border-ego-cyan transition-colors flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      {card.cutoutImage || card.thumbImage ? (
                        <img
                          src={card.cutoutImage || card.thumbImage}
                          alt={card.shortName}
                          className="w-8 h-9 object-cover object-top border border-manga-white/25 shrink-0"
                        />
                      ) : (
                        <span className="w-8 h-9 flex items-center justify-center bg-rose-500/15 border border-rose-500/35 text-[9px] font-bold text-rose-300 shrink-0">
                          {slot.label}
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] px-1 bg-rose-500/20 text-rose-300 font-bold shrink-0">
                            {slot.label}
                          </span>
                          <span
                            className="text-[9px] font-black shrink-0"
                            style={{ color: RARITY_META[card.rarity].color }}
                          >
                            {card.rarity}
                          </span>
                        </div>
                        <div className="truncate font-bold text-xs text-manga-white mt-0.5">
                          {card.shortName}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end shrink-0 leading-tight">
                      <span className="font-impact text-lg text-amber-300 leading-none">
                        {computed.ovr}
                      </span>
                      {hasAttackUlt(card) ? (
                        <span className="text-[10px] text-ego-cyan font-bold">
                          ATK {computed.attackUltPower}
                        </span>
                      ) : (
                        <span className="text-[10px] text-emerald-300 font-bold">
                          DEF {computed.defenseUltPower}
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="pms-footer shrink-0 border-t border-manga-white/15 bg-pitch/95 px-4 lg:px-5 py-2 lg:py-3.5 flex flex-wrap items-center justify-between gap-2 lg:gap-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-manga-white/60 uppercase">
            {onEditSquad && (
              <button
                type="button"
                onClick={() => {
                  onCancel();
                  onEditSquad();
                }}
                className="min-h-[40px] lg:min-h-0 px-3 py-1.5 border border-manga-white/25 text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan"
              >
                EDIT SQUAD XI
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[40px] lg:min-h-0 px-4 py-2 border border-manga-white/25 font-mono text-xs uppercase tracking-wider hover:border-rose-400 hover:text-rose-300"
            >
              CANCEL
            </button>
            <button
              type="button"
              onClick={onConfirmKickoff}
              className="manga-cut-badge min-h-[42px] px-7 py-2 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-[0.2em] hover:bg-amber-300 shadow-[0_0_24px_rgba(245,196,81,0.5)] transition-colors"
            >
              KICK OFF &rarr;
            </button>
          </div>
        </div>
      </div>
      {inspectedCard && (
        <CardPreviewModal
          card={inspectedCard}
          onClose={() => setInspectedCard(null)}
        />
      )}
    </div>
  );
}
