"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CARD_BY_ID,
  RARITY_META,
  type AuraShaderPreset,
} from "@/data/characters";
import {
  formatResetCountdown,
  generateInfinityTower,
  getInfinityResetStatus,
  INFINITY_TIERS,
  INFINITY_TOTAL_FLOORS,
  type InfinityFloor,
  type InfinityTierId,
} from "@/engine/infinityTower";
import { computeTeamSummary } from "@/engine/stats";
import { useGameStore } from "@/store/gameStore";
import MatchArena from "./MatchArena";
import FifaCard from "./FifaCard";
import CardPreviewModal from "./CardPreviewModal";

interface InfinityTowerViewProps {
  onAuraOverride?: (preset: AuraShaderPreset | null) => void;
  onAudioChange?: (enabled: boolean) => void;
  onMatchActiveChange?: (active: boolean) => void;
  onGoToSquad: () => void;
  onGoToScout: () => void;
  onRunImpactTransition?: (
    onUnderCover?: () => void,
    onComplete?: () => void,
    options?: { force?: boolean }
  ) => void;
}

export default function InfinityTowerView({
  onAuraOverride,
  onAudioChange,
  onMatchActiveChange,
  onGoToSquad,
  onGoToScout,
  onRunImpactTransition,
}: InfinityTowerViewProps) {
  const {
    state,
    selectTeam,
    completeInfinityFloor,
    resetInfinityTower,
  } = useGameStore();

  const [selectedTier, setSelectedTier] = useState<"ALL" | InfinityTierId>("ALL");
  const [activeFloorNum, setActiveFloorNum] = useState<number | null>(null);
  const [previewCardId, setPreviewCardId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [resetFlash, setResetFlash] = useState(false);
  const savedScrollTopRef = useRef<number | null>(null);

  const launchFloor = (floorNum: number) => {
    const pane = document.querySelector(".app-scroll-pane");
    if (pane) savedScrollTopRef.current = pane.scrollTop;
    setActiveFloorNum(floorNum);
  };

  useLayoutEffect(() => {
    if (activeFloorNum !== null) return;
    const target = savedScrollTopRef.current;
    if (target === null) return;
    const restore = () => {
      const pane = document.querySelector(".app-scroll-pane");
      if (pane) pane.scrollTop = target;
    };
    restore();
    const raf1 = window.requestAnimationFrame(() => {
      restore();
      savedScrollTopRef.current = null;
    });
    return () => window.cancelAnimationFrame(raf1);
  }, [activeFloorNum]);

  const devMode = Boolean(state.devMode);
  const towerState = state.infinityTower;
  const team = computeTeamSummary(state.lineup, state.ownedCards, state.formation);

  // Live 1-second timer tick for the weekly reset countdown (paused during a live match so MatchArena isn't re-rendered every second)
  useEffect(() => {
    if (activeFloorNum !== null) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeFloorNum]);

  const handleFloorMatchComplete = useCallback(
    (won: boolean) => {
      if (won && activeFloorNum !== null) {
        completeInfinityFloor(activeFloorNum);
      }
    },
    [activeFloorNum, completeInfinityFloor]
  );

  const floors = useMemo(
    () => generateInfinityTower(towerState.seed),
    [towerState.seed]
  );

  const resetStatus = useMemo(
    () => getInfinityResetStatus(towerState.lastResetAt, nowMs, devMode),
    [towerState.lastResetAt, nowMs, devMode]
  );

  const activeFloor: InfinityFloor | null = useMemo(() => {
    if (activeFloorNum === null) return null;
    return floors.find((f) => f.floor === activeFloorNum) ?? null;
  }, [floors, activeFloorNum]);

  const nextTargetFloorNum = Math.min(
    INFINITY_TOTAL_FLOORS,
    towerState.highestClearedFloor + 1
  );
  const spotlightFloor = floors[nextTargetFloorNum - 1] ?? floors[0];
  const allCleared = towerState.highestClearedFloor >= INFINITY_TOTAL_FLOORS;

  const isFloorUnlocked = (floorNum: number): boolean => {
    if (devMode) return true;
    return floorNum <= towerState.highestClearedFloor + 1;
  };

  const handleResetTower = () => {
    if (!resetStatus.canReset) return;
    if (!devMode) {
      const ok = window.confirm(
        "Reset Infinity Tower back to Floor 1 and generate 40 brand-new random computer teams?\n\nNormal accounts can only reset once every 7 days."
      );
      if (!ok) return;
    }
    const didReset = resetInfinityTower();
    if (didReset) {
      setNowMs(Date.now());
      setResetFlash(true);
      window.setTimeout(() => setResetFlash(false), 1800);
    }
  };

  // Launch MatchArena directly when climbing a floor
  if (activeFloor) {
    const nextFloor =
      activeFloor.floor < INFINITY_TOTAL_FLOORS
        ? floors[activeFloor.floor]
        : null;

    return (
      <MatchArena
        key={activeFloor.stage.id}
        initialStage={activeFloor.stage}
        externalModeTag={`INFINITY TOWER // FLOOR ${String(activeFloor.floor).padStart(2, "0")} OF ${INFINITY_TOTAL_FLOORS}`}
        exitButtonLabel="TOWER MAP"
        exitShortLabel="TOWER"
        nextButtonLabel={
          nextFloor
            ? `NEXT FLOOR (F${String(nextFloor.floor).padStart(2, "0")})`
            : undefined
        }
        onMatchComplete={handleFloorMatchComplete}
        onExitToStory={() => {
          onAuraOverride?.(null);
          setActiveFloorNum(null);
        }}
        onPlayNextStory={
          nextFloor
            ? () => {
                setActiveFloorNum(nextFloor.floor);
              }
            : undefined
        }
        onAuraOverride={onAuraOverride}
        onAudioChange={onAudioChange}
        onMatchActiveChange={onMatchActiveChange}
        onGoToSquad={onGoToSquad}
        onGoToScout={onGoToScout}
        onRunImpactTransition={onRunImpactTransition}
      />
    );
  }

  const visibleFloors =
    selectedTier === "ALL"
      ? floors
      : floors.filter((f) => f.tierId === selectedTier);

  const spotlightAce = CARD_BY_ID[spotlightFloor.stage.featuredCardId];
  const progressPct = Math.round(
    (towerState.highestClearedFloor / INFINITY_TOTAL_FLOORS) * 100
  );

  return (
    <section className="mob-page animate-view-enter max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-6">
      {/* Infinity Tower Hero Header */}
      <div className="mob-hero bl-hero relative border border-rose-500/45 p-6 md:p-8 overflow-hidden space-y-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            background:
              "radial-gradient(ellipse 65% 80% at 80% 35%, #FF3B7F, transparent 70%)",
          }}
        />

        <div className="relative z-10 flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.22em] uppercase">
              <span className="px-2 py-0.5 bg-rose-500 text-pitch font-black">
                CLIMB TOWER // 40 FLOORS
              </span>
              <span className="text-rose-300">
                RANDOMIZED OPPONENT XIs · SEED #{towerState.seed}
              </span>
            </div>
            <h1 className="mob-hero-title font-impact text-5xl md:text-6xl font-black uppercase tracking-tight leading-none">
              INFINITY MODE
            </h1>
            <p className="font-mono text-xs text-manga-white/70 leading-relaxed">
              Conquer 40 escalating floors against randomly generated 11v11 squads from Stratum
              rookies up to ★5 World Apex bosses. Reset to regenerate 40 brand-new random teams
              and claim fresh Ego Gem rewards!
            </p>
          </div>

          {/* Progress & Squad Telemetry */}
          <div className="flex flex-wrap items-stretch gap-3">
            <div className="mob-card-pad px-4 py-3 border border-rose-400/50 bg-rose-500/10 font-mono text-xs min-w-[175px]">
              <div className="flex items-center justify-between gap-2 text-[9px] text-rose-300 uppercase tracking-widest">
                <span>CURRENT CLIMB</span>
                <span className="text-amber-300 font-bold">
                  BEST F{String(towerState.bestEverFloor).padStart(2, "0")}
                </span>
              </div>
              <div className="font-impact text-3xl text-manga-white leading-none mt-1">
                {towerState.highestClearedFloor}{" "}
                <span className="text-manga-white/40">/ {INFINITY_TOTAL_FLOORS}</span>
              </div>
              <div className="w-full h-1.5 bg-pitch/85 mt-2 overflow-hidden">
                <div
                  className="bl-progress-shimmer h-full bg-gradient-to-r from-ego-cyan via-rose-400 to-amber-300 transition-all duration-500"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="mob-card-pad px-4 py-3 border border-manga-white/15 bg-pitch font-mono text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[9px] text-ego-cyan uppercase font-bold truncate max-w-[130px]">
                  {state.teams[state.activeTeamIndex]?.name ?? "YOUR XI"}
                </span>
                <div className="flex items-center gap-1">
                  {state.teams.map((t, idx) => (
                    <button
                      key={`tower-team-${t.id}`}
                      type="button"
                      title={`Switch to ${t.name} (${t.formation})`}
                      onClick={() => selectTeam(idx)}
                      className={`px-1.5 py-[1px] text-[9px] font-bold border transition-colors cursor-pointer ${
                        idx === state.activeTeamIndex
                          ? "border-ego-cyan bg-ego-cyan text-pitch"
                          : "border-manga-white/20 text-manga-white/65 hover:border-ego-cyan hover:text-ego-cyan"
                      }`}
                    >
                      T{idx + 1}
                    </button>
                  ))}
                </div>
              </div>
              <div className="font-impact text-3xl text-emerald-300 leading-none">
                OVR {team.avgOvr}
              </div>
              <button
                type="button"
                onClick={onGoToSquad}
                className="text-[9px] text-ego-cyan hover:underline uppercase"
              >
                EDIT SQUAD &rarr;
              </button>
            </div>
          </div>
        </div>

        {/* Reset & Regenerate Bar with Weekly Cooldown Timer / Dev Unlimited */}
        <div className="relative z-10 pt-4 border-t border-manga-white/15 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            {devMode ? (
              <span className="px-2.5 py-1 border border-emerald-400/70 bg-emerald-400/15 text-emerald-300 font-bold tracking-wider uppercase">
                ● DEV MODE: UNLIMITED RESETS
              </span>
            ) : resetStatus.canReset ? (
              <span className="px-2.5 py-1 border border-ego-cyan/60 bg-ego-cyan/15 text-ego-cyan font-bold tracking-wider uppercase">
                ● WEEKLY RESET READY (1× PER 7 DAYS)
              </span>
            ) : (
              <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 border border-amber-400/60 bg-amber-400/10 text-amber-200">
                <span className="text-[10px] text-amber-300/80 uppercase tracking-widest">
                  NEXT RESET TIMER:
                </span>
                <span className="font-bold text-amber-300 tracking-wider tabular-nums">
                  {formatResetCountdown(resetStatus.remainingMs)}
                </span>
              </div>
            )}

            {towerState.totalResets > 0 && (
              <span className="text-[10px] text-manga-white/50 uppercase tracking-widest">
                RESETS: {towerState.totalResets}
              </span>
            )}
            {resetFlash && (
              <span className="text-[11px] text-emerald-300 font-bold uppercase tracking-wider animate-pulse">
                ✓ 40 NEW RANDOM TEAMS GENERATED!
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!resetStatus.canReset}
            onClick={handleResetTower}
            className={`manga-cut-badge px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.14em] border transition-all ${
              resetStatus.canReset
                ? devMode
                  ? "border-emerald-400 bg-emerald-400 text-pitch hover:bg-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.45)] cursor-pointer active:scale-95"
                  : "border-rose-400 bg-rose-500 text-pitch hover:bg-rose-400 shadow-[0_0_20px_rgba(244,63,94,0.45)] cursor-pointer active:scale-95"
                : "border-manga-white/15 bg-pitch/80 text-manga-white/35 cursor-not-allowed"
            }`}
          >
            {devMode
              ? "↻ RESET & REGENERATE 40 TEAMS (DEV ∞)"
              : resetStatus.canReset
              ? "↻ RESET & REGENERATE 40 TEAMS"
              : `🔒 RESET LOCKED (${formatResetCountdown(resetStatus.remainingMs)})`}
          </button>
        </div>
      </div>

      {/* Next Floor Climb Spotlight */}
      <div
        className="bl-panel border p-5 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
        style={{ borderColor: `${spotlightFloor.stage.accentColor}88` }}
      >
        <div className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest">
            <span
              className="px-2.5 py-0.5 text-pitch"
              style={{ backgroundColor: spotlightFloor.stage.accentColor }}
            >
              {allCleared
                ? "TOWER CONQUERED! // FLOOR 40 APEX"
                : `NEXT CHALLENGE // FLOOR ${String(spotlightFloor.floor).padStart(2, "0")}`}
            </span>
            {spotlightFloor.isBoss && (
              <span className="px-2 py-0.5 bg-amber-400 text-pitch">★ BOSS FLOOR</span>
            )}
            <span className="px-2 py-0.5 border border-manga-white/25 text-manga-white/80">
              {spotlightFloor.stage.formation} · ★{spotlightFloor.stage.opponentStars}
            </span>
            <span className="px-2 py-0.5 border border-emerald-400/50 text-emerald-300">
              REC OVR {spotlightFloor.stage.recommendedOvr}
            </span>
            <span className="px-2 py-0.5 border border-ego-cyan/50 text-ego-cyan">
              ◆ {spotlightFloor.stage.firstClearGems.toLocaleString()} GEMS
            </span>
          </div>

          <h2 className="font-impact text-3xl md:text-4xl font-black uppercase leading-none">
            {spotlightFloor.stage.name}
          </h2>
          <p className="font-mono text-xs text-manga-white/65">
            {spotlightFloor.stage.subtitle}
          </p>

          {/* Compact Random Opponent XI Preview Chips */}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {spotlightFloor.stage.opponentLineup.map((cardId, i) => {
              const c = CARD_BY_ID[cardId];
              if (!c) return null;
              const rMeta = RARITY_META[c.rarity];
              return (
                <button
                  key={`${spotlightFloor.stage.id}-xi-${i}`}
                  type="button"
                  onClick={() => setPreviewCardId(c.id)}
                  className="px-2 py-1 border bg-pitch/90 hover:border-ego-cyan font-mono text-[10px] flex items-center gap-1.5 transition-colors cursor-pointer"
                  style={{ borderColor: `${rMeta.borderColor}66` }}
                >
                  <span
                    className="font-black text-[9px]"
                    style={{ color: rMeta.color }}
                  >
                    {c.rarity}
                  </span>
                  <span className="text-manga-white/90 font-bold">{c.shortName}</span>
                  <span className="text-manga-white/45 text-[9px]">{c.positionLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => launchFloor(spotlightFloor.floor)}
              className="bl-btn-sheen manga-cut-badge px-8 py-3.5 bg-gradient-to-r from-rose-500 via-pink-500 to-amber-400 text-pitch font-mono text-xs font-black uppercase tracking-[0.2em] hover:brightness-110 shadow-[0_0_26px_rgba(255,59,127,0.5)] transition-all active:scale-95"
            >
              {allCleared
                ? `REPLAY FLOOR ${spotlightFloor.floor} APEX →`
                : `CHALLENGE FLOOR ${String(spotlightFloor.floor).padStart(2, "0")} →`}
            </button>
          </div>
        </div>

        {spotlightAce && (
          <div className="lg:col-span-4 flex flex-col items-center">
            <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-manga-white/50 mb-1.5">
              FLOOR {String(spotlightFloor.floor).padStart(2, "0")} RIVAL ACE
            </span>
            <FifaCard
              card={spotlightAce}
              owned={state.ownedCards[spotlightAce.id]}
              locked={!state.ownedCards[spotlightAce.id]}
              size="sm"
              onClick={() => setPreviewCardId(spotlightAce.id)}
            />
          </div>
        )}
      </div>

      {/* Tier Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-manga-white/15 pb-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedTier("ALL")}
            className={`manga-cut-badge px-3.5 py-1.5 font-mono text-[11px] font-bold uppercase tracking-wider border transition-colors ${
              selectedTier === "ALL"
                ? "bg-manga-white text-pitch border-manga-white"
                : "bg-pitch/80 text-manga-white/70 border-manga-white/20 hover:border-ego-cyan"
            }`}
          >
            ALL FLOORS ({towerState.highestClearedFloor}/{INFINITY_TOTAL_FLOORS})
          </button>
          {INFINITY_TIERS.map((tier) => {
            const active = selectedTier === tier.id;
            const tierCleared = floors.filter(
              (f) => f.tierId === tier.id && f.floor <= towerState.highestClearedFloor
            ).length;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setSelectedTier(tier.id)}
                className={`manga-cut-badge px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider border transition-colors flex items-center gap-1.5 ${
                  active
                    ? "bg-pitch text-manga-white shadow-md"
                    : "bg-pitch/70 text-manga-white/65 border-manga-white/20 hover:border-ego-cyan"
                }`}
                style={active ? { borderColor: tier.accentColor, color: tier.accentColor } : undefined}
              >
                <span>{tier.floorRange}</span>
                <span className="opacity-70">({tierCleared}/8)</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 40-Floor Climb Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {visibleFloors.map((fl) => {
          const cleared = fl.floor <= towerState.highestClearedFloor;
          const isCurrent = fl.floor === nextTargetFloorNum && !allCleared;
          const unlocked = isFloorUnlocked(fl.floor);
          const ace = CARD_BY_ID[fl.stage.featuredCardId];
          const ready = team.avgOvr >= fl.stage.recommendedOvr - 4;

          return (
            <button
              key={fl.stage.id}
              type="button"
              disabled={!unlocked}
              onClick={() => launchFloor(fl.floor)}
              className={`group relative text-left border p-4 flex flex-col justify-between gap-3 transition-all ${
                unlocked
                  ? isCurrent
                    ? "bl-card cursor-pointer shadow-[0_0_24px_rgba(255,59,127,0.3)] -translate-y-0.5"
                    : "bl-card cursor-pointer hover:-translate-y-0.5"
                  : "bg-pitch/45 border-manga-white/10 opacity-50 cursor-not-allowed"
              }`}
              style={{
                borderColor: !unlocked
                  ? undefined
                  : isCurrent
                  ? "#FF3B7F"
                  : cleared
                  ? "rgba(52,211,153,0.55)"
                  : fl.isBoss
                  ? "rgba(245,196,81,0.7)"
                  : `${fl.tierColor}55`,
              }}
            >
              {/* Top Row: Floor Tag + Status */}
              <div className="flex items-center justify-between gap-2 font-mono text-[9px] font-bold uppercase tracking-wider">
                <span
                  className="px-2 py-0.5 text-pitch"
                  style={{
                    backgroundColor: unlocked
                      ? fl.isBoss
                        ? "#F5C451"
                        : fl.tierColor
                      : "#475569",
                  }}
                >
                  F{String(fl.floor).padStart(2, "0")}
                  {fl.isBoss ? " · BOSS" : ""}
                </span>

                {cleared ? (
                  <span className="px-1.5 py-0.5 bg-emerald-400 text-pitch">
                    CLEARED ✓
                  </span>
                ) : isCurrent ? (
                  <span className="px-1.5 py-0.5 bg-rose-500 text-pitch animate-pulse">
                    NEXT FLOOR
                  </span>
                ) : !unlocked ? (
                  <span className="text-manga-white/50">🔒 LOCKED</span>
                ) : (
                  <span className="text-amber-300">DEV OPEN</span>
                )}
              </div>

              {/* Floor Title + Featured Ace */}
              <div className="flex items-center gap-3">
                {ace?.thumbImage && (
                  <img
                    src={ace.cutoutImage || ace.thumbImage}
                    alt={ace.shortName}
                    className={`w-12 h-14 object-contain object-bottom shrink-0 border border-manga-white/15 bg-pitch/90 ${
                      unlocked ? "" : "grayscale opacity-45"
                    }`}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-impact text-lg font-black uppercase leading-tight truncate">
                    {fl.stage.name}
                  </div>
                  <div className="font-mono text-[10px] text-manga-white/60 truncate mt-0.5">
                    ACE: <span className="text-manga-white/90">{ace?.shortName}</span> ({ace?.rarity})
                  </div>
                  <div className="font-mono text-[9px] text-manga-white/45 uppercase mt-0.5">
                    {fl.stage.formation} · ★{fl.stage.opponentStars} · {fl.stage.difficulty}
                  </div>
                </div>
              </div>

              {/* Footer: REC OVR + Gems */}
              <div className="pt-2 border-t border-manga-white/10 flex items-center justify-between font-mono text-[10px]">
                <span className={ready ? "text-emerald-300" : "text-amber-300"}>
                  OVR {fl.stage.recommendedOvr}
                </span>
                <span className="text-ego-cyan font-bold">
                  ◆ {(cleared ? fl.stage.repeatGems : fl.stage.firstClearGems).toLocaleString()}
                </span>
                <span className="text-manga-white/80 group-hover:text-ego-cyan font-bold uppercase">
                  {unlocked ? (cleared ? "REPLAY" : "CLIMB →") : "LOCKED"}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Card Preview Modal */}
      {previewCardId && CARD_BY_ID[previewCardId] && (
        <CardPreviewModal
          card={CARD_BY_ID[previewCardId]}
          onClose={() => setPreviewCardId(null)}
          onGoToScout={onGoToScout}
        />
      )}
    </section>
  );
}
