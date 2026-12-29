"use client";

import React, { useEffect, useRef, useState } from "react";
import { CARD_BY_ID, type AuraShaderPreset } from "@/data/characters";
import { RIVAL_STAGES, type RivalStage } from "@/data/stages";
import { computeTeamSummary } from "@/engine/stats";
import {
  createMatchState,
  getMatchRewards,
  getSelectablePlayers,
  resolveRoundAction,
  type MatchState,
  type RoundResolution,
} from "@/engine/matchEngine";
import { useGameStore } from "@/store/gameStore";
import { arenaAudio } from "@/lib/audio";
import FifaCard from "./FifaCard";
import TacticalPitch2D from "./TacticalPitch2D";
import UltCutInOverlay from "./UltCutInOverlay";

interface MatchArenaProps {
  onAuraOverride?: (preset: AuraShaderPreset | null) => void;
  onGoToSquad: () => void;
  onGoToScout: () => void;
}

export default function MatchArena({
  onAuraOverride,
  onGoToSquad,
  onGoToScout,
}: MatchArenaProps) {
  const { state, claimMatchRewards } = useGameStore();
  const [match, setMatch] = useState<MatchState | null>(null);
  const [activeCutIn, setActiveCutIn] = useState<RoundResolution | null>(null);
  const [flowArmed, setFlowArmed] = useState(false);
  const [fastMode, setFastMode] = useState(false);
  const [autoPlay, setAutoPlay] = useState(false);
  const [claimedReward, setClaimedReward] = useState<{
    result: "WIN" | "DRAW" | "LOSS";
    gems: number;
    trainingData: number;
    isFirstClear: boolean;
  } | null>(null);

  const rewardClaimedRef = useRef(false);
  const team = computeTeamSummary(state.lineup, state.ownedCards, state.formation);

  useEffect(() => {
    return () => {
      onAuraOverride?.(null);
    };
  }, [onAuraOverride]);

  const startStage = (stage: RivalStage) => {
    const initial = createMatchState(
      stage,
      state.lineup,
      state.ownedCards,
      state.formation
    );
    setMatch(initial);
    setActiveCutIn(null);
    setFlowArmed(false);
    setAutoPlay(false);
    setClaimedReward(null);
    rewardClaimedRef.current = false;
    arenaAudio.playUltSlash(1.1);
  };

  const handleSelectPlayer = (slotIndex: number) => {
    if (!match || match.isFinished || activeCutIn) return;

    const useFlow = flowArmed && match.flowGauge >= 100;
    const nextState = resolveRoundAction(match, slotIndex, useFlow);
    const res = nextState.lastResolution;

    setMatch(nextState);
    setFlowArmed(false);

    if (res) {
      onAuraOverride?.(res.homeActor.card.shader);
      arenaAudio.playUltSlash(res.usedFlow ? 1.35 : 1.0);
      if (res.outcome === "HOME_GOAL") {
        window.setTimeout(() => arenaAudio.playGoalRoar(res.usedFlow), 220);
      } else if (res.outcome === "HOME_DEFENSE_SAVE") {
        window.setTimeout(() => arenaAudio.playBlockClang(), 200);
      }

      if (!fastMode) {
        setActiveCutIn(res);
      }
    }

    if (nextState.isFinished && !rewardClaimedRef.current) {
      rewardClaimedRef.current = true;
      const alreadyCleared = state.clearedStages.includes(nextState.stage.id);
      const rewards = getMatchRewards(nextState, alreadyCleared);
      setClaimedReward(rewards);
      claimMatchRewards(
        nextState.stage.id,
        rewards.result === "WIN",
        rewards.gems,
        rewards.trainingData
      );
    }
  };

  // Auto-dismiss cut-in after a short beat when AUTO mode is active
  useEffect(() => {
    if (!activeCutIn || !autoPlay) return;
    const t = window.setTimeout(() => setActiveCutIn(null), 950);
    return () => window.clearTimeout(t);
  }, [activeCutIn, autoPlay]);

  // AUTO-PLAY picks highest projected available player each round
  useEffect(() => {
    if (!autoPlay || !match || match.isFinished || activeCutIn) return;
    const t = window.setTimeout(() => {
      const canFlow = match.flowGauge >= 100;
      const opts = getSelectablePlayers(match, canFlow);
      const best = opts.find((o) => o.isAvailable) ?? opts[0];
      if (best) {
        if (canFlow) setFlowArmed(true);
        handleSelectPlayer(best.actor.slotIndex);
      }
    }, fastMode ? 350 : 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, match, activeCutIn, fastMode]);

  // =========================================================================
  // VIEW 1: STAGE SELECTION (5 RIVAL 11v11 MATCHES)
  // =========================================================================
  if (!match) {
    return (
      <section className="max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-6">
        {/* Hero Banner */}
        <div className="border border-manga-white/20 bg-pitch/90 p-6 md:p-8 flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="font-mono text-[10px] tracking-[0.26em] text-ego-cyan uppercase">
              11 vs 11 ROUND-BASED 2D TACTICAL ARENA
            </div>
            <h1 className="font-impact text-5xl md:text-6xl font-black uppercase tracking-tight mt-1">
              SELECT YOUR RIVAL MATCH
            </h1>
            <p className="mt-2 font-mono text-xs leading-relaxed text-manga-white/70">
              One-click Ult gameplay: during <strong className="text-ego-cyan">ATTACK ROUNDS</strong>, click any striker to unleash their Ult and beat the opponent&apos;s Defense Data to score. During <strong className="text-emerald-300">DEFENSE ROUNDS</strong>, trigger a defender or GK skill to shut down the rival strike!
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="px-4 py-3 border border-manga-white/15 bg-pitch font-mono text-xs">
              <div className="text-[10px] text-manga-white/50 uppercase">YOUR XI</div>
              <div className="font-impact text-3xl text-emerald-300 leading-none mt-0.5">
                OVR {team.avgOvr}
              </div>
              <div className="text-[10px] text-manga-white/60 mt-0.5">
                {state.formation} // {team.bestPosCount}/11 BEST POS
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToSquad}
              className="px-4 py-3 border border-manga-white/25 hover:border-ego-cyan hover:text-ego-cyan font-mono text-xs uppercase tracking-wider"
            >
              EDIT SQUAD XI
            </button>
            <button
              type="button"
              onClick={onGoToScout}
              className="manga-cut-badge px-5 py-3 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300"
            >
              SCOUT CARDS &rarr;
            </button>
          </div>
        </div>

        {/* 5 Rival Stages */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {RIVAL_STAGES.map((stage) => {
            const cleared = state.clearedStages.includes(stage.id);
            const featured = CARD_BY_ID[stage.featuredCardId];
            const ready = team.avgOvr >= stage.recommendedOvr - 4;

            return (
              <div
                key={stage.id}
                className="relative border bg-pitch/90 p-5 flex flex-col justify-between gap-4 hover:border-ego-cyan/70 transition-colors"
                style={{ borderColor: `${stage.accentColor}55` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-widest">
                      <span
                        className="px-2 py-0.5 font-bold text-pitch"
                        style={{ backgroundColor: stage.accentColor }}
                      >
                        STAGE 0{stage.order} // {stage.difficulty}
                      </span>
                      {cleared && (
                        <span className="px-2 py-0.5 border border-emerald-400/60 text-emerald-300">
                          CLEARED
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-manga-white/45 tracking-[0.16em]">
                      {stage.arcTag}
                    </div>
                    <h2 className="font-impact text-3xl font-black uppercase tracking-wide">
                      {stage.name}
                    </h2>
                    <p className="font-mono text-[11px] text-manga-white/65 leading-relaxed">
                      {stage.subtitle}
                    </p>
                  </div>

                  {featured && (
                    <div className="shrink-0 hidden sm:block">
                      <FifaCard card={featured} size="xs" />
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-manga-white/15 space-y-3">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className={ready ? "text-emerald-300" : "text-amber-300"}>
                      REC OVR: {stage.recommendedOvr}
                    </span>
                    <span className="text-ego-cyan font-bold">
                      ◆ {cleared ? stage.repeatGems : stage.firstClearGems}{" "}
                      {cleared ? "GEMS" : "FIRST CLEAR"}
                    </span>
                    <span className="text-amber-300">⚡{stage.trainingReward}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => startStage(stage)}
                    className="w-full manga-cut-badge py-2.5 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-[0.2em] hover:bg-manga-white transition-colors"
                  >
                    KICK OFF 11v11 MATCH &rarr;
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  // =========================================================================
  // VIEW 2: LIVE 11v11 ROUND-BASED 2D MATCH
  // =========================================================================
  const options = getSelectablePlayers(match, flowArmed);
  const isAttack = match.phase === "ATTACK";
  const flowReady = match.flowGauge >= 100;

  // Show top 6 most relevant players in the bottom Ult Command Dock (all 11 remain clickable on the 2D pitch!)
  const dockOptions = options.slice(0, 6);

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 py-4 space-y-4">
      {/* TOP SCOREBOARD & CONTROLS */}
      <div className="border border-manga-white/20 bg-pitch/95 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Back & Stage */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setMatch(null);
              setActiveCutIn(null);
              onAuraOverride?.(null);
            }}
            className="px-3 py-1.5 border border-manga-white/25 font-mono text-[10px] uppercase tracking-wider hover:border-ego-cyan hover:text-ego-cyan"
          >
            &larr; EXIT
          </button>
          <div>
            <div className="font-mono text-[9px] tracking-[0.2em] text-manga-white/45 uppercase">
              {match.stage.arcTag}
            </div>
            <div className="font-impact text-xl uppercase tracking-wide">
              {match.stage.name}
            </div>
          </div>
        </div>

        {/* Center: Scoreboard + Round */}
        <div className="flex items-center gap-4 md:gap-6">
          <div className="text-right">
            <div className="font-mono text-[9px] text-ego-cyan tracking-widest">BLUE LOCK XI</div>
            <div className="font-impact text-4xl font-black text-manga-white leading-none">
              {match.homeScore}
            </div>
          </div>

          <div className="flex flex-col items-center px-3 py-1 border border-manga-white/20 bg-pitch">
            <span className="font-mono text-[10px] font-bold tracking-[0.2em] text-amber-300">
              {match.isFinished
                ? "FULL TIME"
                : `ROUND ${match.round} / ${match.maxRounds}`}
            </span>
            <span
              className={`font-mono text-[9px] font-bold uppercase tracking-widest mt-0.5 ${
                match.isFinished
                  ? "text-manga-white"
                  : isAttack
                  ? "text-ego-cyan"
                  : "text-rose-400"
              }`}
            >
              {match.isFinished
                ? "MATCH COMPLETE"
                : isAttack
                ? "YOUR ATTACK"
                : "DEFEND NOW!"}
            </span>
          </div>

          <div className="text-left">
            <div className="font-mono text-[9px] text-rose-400 tracking-widest">RIVAL XI</div>
            <div className="font-impact text-4xl font-black text-manga-white leading-none">
              {match.awayScore}
            </div>
          </div>
        </div>

        {/* Right: Flow Gauge + Speed + Auto */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!flowReady || match.isFinished}
            onClick={() => setFlowArmed((v) => !v)}
            className={`manga-cut-badge px-3.5 py-1.5 border font-mono text-[10px] font-bold uppercase tracking-wider transition-all ${
              flowReady
                ? flowArmed
                  ? "bg-amber-400 text-pitch border-amber-300 shadow-[0_0_22px_rgba(245,196,81,0.8)] animate-pulse"
                  : "bg-amber-400/20 text-amber-300 border-amber-400 hover:bg-amber-400 hover:text-pitch"
                : "border-manga-white/20 text-manga-white/50 cursor-not-allowed"
            }`}
          >
            {flowArmed
              ? "FLOW ARMED (+35%!)"
              : `FLOW ${match.flowGauge}%`}
          </button>

          <button
            type="button"
            onClick={() => setFastMode((v) => !v)}
            className={`px-2.5 py-1.5 border font-mono text-[10px] uppercase ${
              fastMode
                ? "border-ego-cyan text-ego-cyan bg-ego-cyan/10"
                : "border-manga-white/20 text-manga-white/60"
            }`}
          >
            {fastMode ? "2x FAST" : "1x CUT-IN"}
          </button>

          <button
            type="button"
            disabled={match.isFinished}
            onClick={() => setAutoPlay((v) => !v)}
            className={`px-2.5 py-1.5 border font-mono text-[10px] uppercase ${
              autoPlay
                ? "border-emerald-400 text-emerald-300 bg-emerald-400/15"
                : "border-manga-white/20 text-manga-white/60"
            }`}
          >
            {autoPlay ? "AUTO: ON" : "AUTO"}
          </button>
        </div>
      </div>

      {/* INCOMING THREAT ALERT ON DEFENSE ROUNDS */}
      {!match.isFinished && !isAttack && match.incomingThreat && (
        <div className="border border-rose-500/70 bg-rose-500/15 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
          <div className="flex items-center gap-3">
            <span className="px-2 py-0.5 bg-rose-500 text-pitch font-bold uppercase text-[10px] tracking-widest">
              INCOMING STRIKE
            </span>
            <span className="text-manga-white font-bold">
              {match.incomingThreat.card.name} — {match.incomingThreat.ultName}
            </span>
          </div>
          <div className="text-rose-300 font-bold">
            RIVAL ATTACK DATA: {match.incomingThreat.threatAttackPower} // CLICK A DEFENDER OR GK WITH HIGHER DEF!
          </div>
        </div>
      )}

      {/* LIVE 2D 11v11 TACTICAL PITCH */}
      <TacticalPitch2D
        match={match}
        options={options}
        flowArmed={flowArmed}
        lockedInput={Boolean(activeCutIn)}
        onSelectPlayer={handleSelectPlayer}
      />

      {/* LAST ROUND RESULT BAR (helpful in 2x Fast Mode) */}
      {match.lastResolution && (
        <div className="border border-manga-white/15 bg-pitch/90 px-4 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <span className="text-ego-cyan font-bold">
            R{match.lastResolution.round}: {match.lastResolution.headline}
          </span>
          <span className="text-manga-white/65">
            {match.lastResolution.subline}
          </span>
        </div>
      )}

      {/* BOTTOM ONE-CLICK PLAYER ULT COMMAND BAR */}
      {!match.isFinished ? (
        <div className="border border-manga-white/20 bg-pitch/95 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] uppercase">
            <span className={isAttack ? "text-ego-cyan font-bold" : "text-emerald-300 font-bold"}>
              {isAttack
                ? "ATTACK ROUND // CLICK A PLAYER ULT TO SHOOT & SCORE"
                : "DEFENSE ROUND // CLICK A DEFENDER / GK ULT TO BLOCK"}
            </span>
            <span className="text-manga-white/50 text-[10px]">
              Tip: You can click cards below OR click any of your 11 players directly on the 2D pitch!
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {dockOptions.map((opt) => {
              const { actor } = opt;
              const disabled = !opt.isAvailable || Boolean(activeCutIn);

              return (
                <button
                  key={actor.slotIndex}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleSelectPlayer(actor.slotIndex)}
                  className={`relative border p-2.5 text-left transition-all flex flex-col justify-between gap-2 ${
                    disabled
                      ? "border-manga-white/10 bg-pitch/50 opacity-45 cursor-not-allowed"
                      : "border-manga-white/25 bg-pitch hover:border-ego-cyan hover:-translate-y-1 hover:shadow-[0_0_20px_rgba(0,209,255,0.3)] cursor-pointer"
                  }`}
                  style={{
                    borderColor: !disabled
                      ? flowArmed
                        ? "#F5C451"
                        : `${actor.card.accentColor}88`
                      : undefined,
                  }}
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-9 h-9 rounded-full border overflow-hidden shrink-0 bg-pitch flex items-center justify-center"
                      style={{ borderColor: actor.card.accentColor }}
                    >
                      {actor.card.thumbImage ? (
                        <img
                          src={actor.card.cutoutImage || actor.card.thumbImage}
                          alt={actor.card.shortName}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        <span className="font-impact text-xs text-ego-cyan">
                          {actor.slotLabel}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-impact text-lg font-black uppercase leading-none truncate">
                        {actor.card.shortName}
                      </div>
                      <div className="font-mono text-[9px] text-manga-white/60 uppercase">
                        {actor.slotLabel} // {actor.card.rarity}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div
                      className="font-mono text-[10px] font-bold truncate"
                      style={{ color: actor.card.accentColor }}
                    >
                      {opt.ultName}
                    </div>
                    <div className="flex items-center justify-between mt-1 font-mono text-xs">
                      <span className="text-manga-white/55 text-[10px]">
                        {isAttack ? "ATK DATA" : "DEF DATA"}
                      </span>
                      <span
                        className={`font-impact text-2xl leading-none ${
                          flowArmed
                            ? "text-amber-300"
                            : isAttack
                            ? "text-ego-cyan"
                            : "text-emerald-300"
                        }`}
                      >
                        {opt.projectedPower}
                      </span>
                    </div>
                  </div>

                  {!opt.isAvailable && (
                    <div className="text-center font-mono text-[9px] uppercase text-amber-300 bg-amber-400/10 py-0.5">
                      COOLDOWN (1 ROUND)
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* POST-MATCH FULL TIME SUMMARY & REWARDS */
        <div className="border-2 border-ego-cyan bg-pitch/95 p-6 md:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-manga-white/15 pb-5">
            <div>
              <div className="font-mono text-xs tracking-[0.24em] uppercase text-ego-cyan">
                FULL TIME // {match.stage.name}
              </div>
              <h2
                className={`font-impact text-5xl md:text-6xl font-black uppercase mt-1 ${
                  claimedReward?.result === "WIN"
                    ? "text-emerald-300"
                    : claimedReward?.result === "DRAW"
                    ? "text-amber-300"
                    : "text-rose-400"
                }`}
              >
                {claimedReward?.result === "WIN"
                  ? "VICTORY // EGO DOMINANCE"
                  : claimedReward?.result === "DRAW"
                  ? "DRAW // DEADLOCK"
                  : "DEFEAT // EVOLVE YOUR XI"}
              </h2>
            </div>

            <div className="font-impact text-6xl font-black tracking-wider">
              {match.homeScore} <span className="text-manga-white/30">-</span>{" "}
              {match.awayScore}
            </div>
          </div>

          {claimedReward && (
            <div className="flex flex-wrap items-center gap-4 font-mono text-sm">
              <div className="px-4 py-2.5 border border-ego-cyan/50 bg-ego-cyan/10">
                <span className="text-manga-white/60 mr-2">REWARD:</span>
                <span className="text-ego-cyan font-bold">
                  +◆ {claimedReward.gems.toLocaleString()} EGO GEMS
                </span>
                {claimedReward.isFirstClear && (
                  <span className="ml-2 px-1.5 py-0.5 bg-amber-400 text-pitch text-[10px] font-bold">
                    FIRST CLEAR BONUS!
                  </span>
                )}
              </div>
              <div className="px-4 py-2.5 border border-amber-400/50 bg-amber-400/10 text-amber-300 font-bold">
                +⚡ {claimedReward.trainingData.toLocaleString()} TRAINING DATA
              </div>
            </div>
          )}

          {/* Round-by-Round Compact Log */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1 font-mono text-[11px]">
            {match.history.map((h) => (
              <div
                key={h.round}
                className="px-3 py-1.5 border border-manga-white/10 bg-pitch/70 flex items-center justify-between gap-2"
              >
                <span className="text-manga-white/50">R{h.round}</span>
                <span className="truncate font-bold text-manga-white">
                  {h.headline}
                </span>
                <span className="text-manga-white/60 shrink-0">
                  {h.homePower} vs {h.awayPower}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => startStage(match.stage)}
              className="manga-cut-badge px-6 py-2.5 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-manga-white"
            >
              REMATCH
            </button>
            <button
              type="button"
              onClick={() => {
                setMatch(null);
                onAuraOverride?.(null);
              }}
              className="px-5 py-2.5 border border-manga-white/25 font-mono text-xs uppercase tracking-wider hover:border-ego-cyan hover:text-ego-cyan"
            >
              STAGE SELECT
            </button>
            <button
              type="button"
              onClick={() => {
                setMatch(null);
                onAuraOverride?.(null);
                onGoToScout();
              }}
              className="manga-cut-badge px-6 py-2.5 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300"
            >
              SPEND GEMS IN SCOUT &rarr;
            </button>
          </div>
        </div>
      )}

      {/* FULL-SCREEN MANGA ULT CUT-IN OVERLAY */}
      {activeCutIn && (
        <UltCutInOverlay
          resolution={activeCutIn}
          onDismiss={() => setActiveCutIn(null)}
        />
      )}
    </section>
  );
}
