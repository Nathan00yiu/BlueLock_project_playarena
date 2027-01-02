"use client";

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CARD_BY_ID,
  findComboSynergy,
  type AuraShaderPreset,
} from "@/data/characters";
import { FORMATIONS } from "@/data/formations";
import {
  RIVAL_STAGES,
  STAGE_CATEGORIES,
  type RivalStage,
  type StageCategory,
} from "@/data/stages";
import { computeTeamSummary } from "@/engine/stats";
import {
  applyHalftimeSubstitution,
  computeUltActionPower,
  createMatchState,
  endAttackChain,
  evaluateDribbleThreat,
  evaluateSelection,
  formatMatchMinute,
  chooseSmartAutoPassTarget,
  getAllPassTargets,
  getAttackTimeCost,
  getAvailableUltsForActor,
  getMatchRewards,
  getPaShotInfo,
  getSelectablePlayers,
  getStrikerPaShotMult,
  getTotalHomeUltsCapacity,
  getUltsRemaining,
  isOnlyGkInPa,
  isUltAvailableThisHalf,
  MAX_CHAIN_ULTS,
  MAX_COMBO_SIZE,
  PASS_DRIBBLE_MINUTES,
  resolveTacticalDefense,
  resolveTacticalDribble,
  resolveTacticalPass,
  resolveTacticalShoot,
  resumeSecondHalf,
  type MatchState,
  type RoundResolution,
} from "@/engine/matchEngine";
import { useGameStore } from "@/store/gameStore";
import { arenaAudio } from "@/lib/audio";
import { getSupabaseClient } from "@/lib/supabase";
import { computeDeoverlappedPositions } from "@/engine/pitchMotion";
import {
  GAME_SPEED_OPTIONS,
  scaleByGameSpeed,
  type GameSpeed,
} from "@/engine/ultPresentation";
import FifaCard, { FacilityPortrait } from "./FifaCard";
import TacticalPitch2D, { type TriggeredShotFx } from "./TacticalPitch2D";
import UltCutInOverlay from "./UltCutInOverlay";
import UltVsClashOverlay, {
  GoalCelebrationOverlay,
  RivalUltOverlay,
} from "./UltVsClashOverlay";
import CardPreviewModal from "./CardPreviewModal";
import PreMatchScoutingModal from "./PreMatchScoutingModal";
import PvpArenaView from "./PvpArenaView";
import {
  IconBolt,
  IconClose,
  IconDribble,
  IconFlame,
  IconMusic,
  IconPass,
  IconShield,
  IconSparkles,
  IconSquad,
  IconSwap,
  IconSwords,
  IconTarget,
  IconTrophy,
  IconVolume,
} from "./GameIcons";

export interface StoryContext {
  chapterNumber: number;
  mangaRange: string;
  title: string;
  victoryQuote: {
    speaker: string;
    role: string;
    line: string;
    accentColor: string;
  };
  nextChapterTitle: string | null;
}

interface MatchArenaProps {
  onAuraOverride?: (preset: AuraShaderPreset | null) => void;
  onAudioChange?: (enabled: boolean) => void;
  onMatchActiveChange?: (active: boolean) => void;
  onGoToSquad: () => void;
  onGoToScout: () => void;
  initialStage?: RivalStage | null;
  storyContext?: StoryContext | null;
  onExitToStory?: () => void;
  onPlayNextStory?: () => void;
  /** Optional custom button/tag labels when MatchArena is launched from non-Story modes (e.g. Infinity Tower) */
  externalModeTag?: string | null;
  exitButtonLabel?: string;
  exitShortLabel?: string;
  nextButtonLabel?: string;
  onMatchComplete?: (won: boolean, stageId: string) => void;
  onRunImpactTransition?: (
    onUnderCover?: () => void,
    onComplete?: () => void,
    options?: { force?: boolean }
  ) => void;
}

export default function MatchArena({
  onAuraOverride,
  onAudioChange,
  onMatchActiveChange,
  onGoToSquad,
  onGoToScout,
  initialStage = null,
  storyContext = null,
  onExitToStory,
  onPlayNextStory,
  externalModeTag = null,
  exitButtonLabel,
  exitShortLabel,
  nextButtonLabel,
  onMatchComplete,
  onRunImpactTransition,
}: MatchArenaProps) {
  const { state, selectTeam, claimMatchRewards } = useGameStore();
  const [match, setMatch] = useState<MatchState | null>(null);
  const [pendingStage, setPendingStage] = useState<RivalStage | null>(null);
  const [arenaMode, setArenaMode] = useState<"PVE" | "PVP">("PVE");
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | StageCategory>("ALL");
  const [pvpSettlement, setPvpSettlement] = useState<{
    ratingDelta: number;
    newRating: number;
  } | null>(null);
  const [selectedSlots, setSelectedSlots] = useState<number[]>([]);
  const [passMode, setPassMode] = useState(false);
  /** When non-null, user armed a specific PASS ULT ID and is choosing the teammate receiver */
  const [armedPassUltId, setArmedPassUltId] = useState<string | null>(null);
  const [htBenchIdx, setHtBenchIdx] = useState<number | null>(null);
  const [kickoffBanner, setKickoffBanner] = useState<{
    half: 1 | 2;
    phase: "ATTACK" | "DEFENSE";
    key: number;
  } | null>(null);
  const [activeCutIn, setActiveCutIn] = useState<RoundResolution | null>(null);
  /** Deferred next match state waiting until the Ult anime finishes -> then ball flies -> then score updates! */
  const [pendingPlay, setPendingPlay] = useState<{
    prevMatch: MatchState;
    nextState: MatchState;
    res: RoundResolution;
  } | null>(null);
  /** Goal Celebration popup shown RIGHT AFTER the ball hits the net — shows big animated center score & waits for click! */
  const [goalCelebration, setGoalCelebration] = useState<{
    res: RoundResolution;
    prevHomeScore: number;
    prevAwayScore: number;
    nextHomeScore: number;
    nextAwayScore: number;
    rivalTeamName: string;
  } | null>(null);
  /** Fourth Official's Added Time / Extra Time popup board shown when crossing 45' or 90'! */
  const [addedTimePopup, setAddedTimePopup] = useState<{
    half: 1 | 2;
    minutes: number;
  } | null>(null);
  const [inlineToast, setInlineToast] = useState<RoundResolution | null>(null);
  const [shotFx, setShotFx] = useState<TriggeredShotFx | null>(null);
  const [pitchMovement, setPitchMovement] = useState<{
    homeActors: MatchState["homeActors"];
    awayActors: MatchState["awayActors"];
    durationMs: number;
  } | null>(null);
  const [isShotAnimating, setIsShotAnimating] = useState(false);
  const [flowArmed, setFlowArmed] = useState(false);
  const [gameSpeed, setGameSpeed] = useState<GameSpeed>(1);
  const fastMode = gameSpeed === 2;
  const [autoPlay, setAutoPlay] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState(false);
  const [bgmEnabled, setBgmEnabled] = useState(true);

  useEffect(() => {
    setSfxEnabled(arenaAudio.isEnabled());
    setBgmEnabled(arenaAudio.isBgmEnabled());
    const unsubSfx = arenaAudio.subscribe(setSfxEnabled);
    const unsubBgm = arenaAudio.subscribeBgm(setBgmEnabled);
    return () => {
      unsubSfx();
      unsubBgm();
    };
  }, []);

  // Hide the top NavigationHud banner while inside a live match so nothing blocks the pitch/scoreboard
  useEffect(() => {
    onMatchActiveChange?.(Boolean(match));
  }, [match, onMatchActiveChange]);

  useEffect(() => {
    return () => {
      onMatchActiveChange?.(false);
    };
  }, [onMatchActiveChange]);
  const [previewCardId, setPreviewCardId] = useState<string | null>(null);
  const [endModalDismissed, setEndModalDismissed] = useState(false);
  const [claimedReward, setClaimedReward] = useState<{
    result: "WIN" | "DRAW" | "LOSS";
    gems: number;
    trainingData: number;
    isFirstClear: boolean;
  } | null>(null);

  const rewardClaimedRef = useRef(false);
  const onMatchCompleteRef = useRef(onMatchComplete);
  onMatchCompleteRef.current = onMatchComplete;
  const isMountedRef = useRef(true);
  const timersRef = useRef<number[]>([]);
  const fxSeqRef = useRef(0);
  const kickoffSeqRef = useRef(0);
  const autoLaunchedRef = useRef<string | null>(null);
  const lastAutoDefRoundRef = useRef<number>(-1);
  const savedStageScrollTopRef = useRef<number | null>(null);
  const team = computeTeamSummary(state.lineup, state.ownedCards, state.formation);

  // Restore Stage Select scroll position when exiting a live 11v11 match
  useLayoutEffect(() => {
    if (match !== null || initialStage) return;
    const target = savedStageScrollTopRef.current;
    if (target === null) return;
    const restore = () => {
      const pane = document.querySelector(".app-scroll-pane");
      if (pane) pane.scrollTop = target;
    };
    restore();
    const raf1 = window.requestAnimationFrame(() => {
      restore();
      savedStageScrollTopRef.current = null;
    });
    return () => window.cancelAnimationFrame(raf1);
  }, [match, initialStage]);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearTimers();
      onAuraOverride?.(null);
    };
  }, [clearTimers, onAuraOverride]);

  const triggerKickoffIntro = useCallback(
    (half: 1 | 2, phase: "ATTACK" | "DEFENSE") => {
      const unlocked = arenaAudio.ensureUnlocked();
      onAudioChange?.(unlocked);
      arenaAudio.playWhistle("kickoff");
      kickoffSeqRef.current += 1;
      const myKey = kickoffSeqRef.current;
      setKickoffBanner({ half, phase, key: myKey });
      schedule(() => {
        setKickoffBanner((curr) => (curr && curr.key === myKey ? null : curr));
      }, Math.round(scaleByGameSpeed(1600, gameSpeed)));
    },
    [onAudioChange, schedule, gameSpeed]
  );

  const startStage = useCallback(
    (stage: RivalStage) => {
      if (!initialStage && savedStageScrollTopRef.current === null) {
        const pane = document.querySelector(".app-scroll-pane");
        if (pane) savedStageScrollTopRef.current = pane.scrollTop;
      }
      const unlocked = arenaAudio.ensureUnlocked();
      onAudioChange?.(unlocked);

      const initial = createMatchState(
        stage,
        state.lineup,
        state.ownedCards,
        state.formation,
        state.bench
      );

      const applyMatchStart = () => {
        clearTimers();
        setMatch(initial);
        lastAutoDefRoundRef.current = -1;
        setSelectedSlots([]);
        setPassMode(false);
        setArmedPassUltId(null);
        setHtBenchIdx(null);
        setActiveCutIn(null);
        setPendingPlay(null);
        setGoalCelebration(null);
        setAddedTimePopup(null);
        setInlineToast(null);
        setShotFx(null);
        setPitchMovement(null);
        setIsShotAnimating(false);
        setFlowArmed(false);
        setAutoPlay(false);
        setEndModalDismissed(false);
        setClaimedReward(null);
        setPvpSettlement(null);
        rewardClaimedRef.current = false;
      };

      if (onRunImpactTransition) {
        onRunImpactTransition(
          applyMatchStart,
          () => {
            if (isMountedRef.current) {
              triggerKickoffIntro(1, initial.phase);
            }
          },
          { force: true }
        );
      } else {
        applyMatchStart();
        triggerKickoffIntro(1, initial.phase);
      }
    },
    [
      clearTimers,
      onAudioChange,
      onRunImpactTransition,
      state.lineup,
      state.ownedCards,
      state.formation,
      state.bench,
      triggerKickoffIntro,
    ]
  );

  const exitMatch = useCallback(() => {
    const performExit = () => {
      clearTimers();
      setMatch(null);
      setSelectedSlots([]);
      setActiveCutIn(null);
      setGoalCelebration(null);
      setPendingPlay(null);
      setInlineToast(null);
      setShotFx(null);
      setPitchMovement(null);
      setIsShotAnimating(false);
      onAuraOverride?.(null);
      onExitToStory?.();
    };
    if (onRunImpactTransition) {
      onRunImpactTransition(performExit, undefined, { force: true });
    } else {
      performExit();
    }
  }, [clearTimers, onAuraOverride, onExitToStory, onRunImpactTransition]);

  // Auto-open Pre-Match Scouting screen when launched from Story Mode
  useEffect(() => {
    if (!initialStage) return;
    if (autoLaunchedRef.current === initialStage.id) return;
    autoLaunchedRef.current = initialStage.id;
    setPendingStage(initialStage);
  }, [initialStage]);

  const finalizeIfNeeded = useCallback(
    (nextState: MatchState) => {
      if (nextState.isFinished && !rewardClaimedRef.current) {
        rewardClaimedRef.current = true;
        const pvpMeta = nextState.stage.pvpMeta;
        if (pvpMeta) {
          const result: "WIN" | "DRAW" | "LOSS" =
            nextState.homeScore > nextState.awayScore
              ? "WIN"
              : nextState.homeScore < nextState.awayScore
              ? "LOSS"
              : "DRAW";
          const gems = result === "WIN" ? 350 : result === "DRAW" ? 180 : 100;
          const trainingData = result === "WIN" ? 400 : 150;
          setClaimedReward({
            result,
            gems,
            trainingData,
            isFirstClear: false,
          });
          claimMatchRewards(nextState.stage.id, result === "WIN", gems, trainingData, {
            opponentName: nextState.stage.name,
            homeScore: nextState.homeScore,
            awayScore: nextState.awayScore,
            isPvp: true,
          });
          onMatchCompleteRef.current?.(result === "WIN", nextState.stage.id);

          const supabase = getSupabaseClient();
          if (supabase) {
            void supabase
              .rpc("record_pvp_match", {
                p_defender_id: pvpMeta.defenderId,
                p_attacker_score: nextState.homeScore,
                p_defender_score: nextState.awayScore,
              })
              .then(({ data }) => {
                if (data && typeof data === "object") {
                  const settled = data as {
                    ratingDelta?: number;
                    newRating?: number;
                  };
                  if (
                    typeof settled.ratingDelta === "number" &&
                    typeof settled.newRating === "number"
                  ) {
                    setPvpSettlement({
                      ratingDelta: settled.ratingDelta,
                      newRating: settled.newRating,
                    });
                  }
                }
              });
          }
          return;
        }

        const alreadyCleared = state.clearedStages.includes(nextState.stage.id);
        const rewards = getMatchRewards(nextState, alreadyCleared);
        setClaimedReward(rewards);
        claimMatchRewards(
          nextState.stage.id,
          rewards.result === "WIN",
          rewards.gems,
          rewards.trainingData,
          {
            opponentName: nextState.stage.name,
            homeScore: nextState.homeScore,
            awayScore: nextState.awayScore,
            isPvp: false,
          }
        );
        onMatchCompleteRef.current?.(rewards.result === "WIN", nextState.stage.id);
      }
    },
    [state.clearedStages, claimMatchRewards]
  );

  /**
   * STEP 2 of the anime sequence:
   * Plays the visible curved ball pass / dribble / shot flight across the 2D pitch,
   * updates the scoreboard & positions RIGHT as the ball hits the net/target,
   * and (if a goal was scored!) pops the Goal Celebration after a crisp net-impact beat!
   */
  const playPitchBallSequence = useCallback(
    (prevMatch: MatchState, nextState: MatchState, res: RoundResolution) => {
      const isSuperGoal = res.shotTier === "SUPER_GOAL";
      const isSteal = res.shotTier === "STEAL";
      const isGoal = res.outcome === "HOME_GOAL" || res.outcome === "AWAY_GOAL";
      const isPassAction =
        res.actionType === "PASS" ||
        res.actionType === "PASS_ULT" ||
        res.outcome === "RIVAL_PASS";
      const isDribbleAction =
        res.actionType === "DRIBBLE" ||
        res.actionType === "DRIBBLE_ULT" ||
        res.outcome === "RIVAL_DRIBBLE";
      const isPassOrDribble = isPassAction || isDribbleAction;
      const isRecovery =
        res.ballRecovered !== null &&
        (res.outcome === "HOME_DEFENSE_SAVE" ||
          res.outcome === "HOME_SAVED" ||
          res.outcome === "HOME_CLOSE_MISS" ||
          res.outcome === "PASS_FAIL" ||
          res.outcome === "DRIBBLE_FAIL");

      arenaAudio.ensureUnlocked();
      if (isPassAction) {
        arenaAudio.playBootPass();
      } else if (isDribbleAction) {
        arenaAudio.playDribbleTouch();
      } else {
        arenaAudio.playKick(
          isSuperGoal || Boolean(res.ultVsClash) || res.usedFlow || res.shouldShowCutIn
            ? "ult"
            : "power"
        );
      }

      const getDisplayedPositions = (matchState: MatchState) =>
        computeDeoverlappedPositions([
          ...matchState.homeActors.map((actor) => ({
            id: `home-${actor.slotIndex}`,
            x: actor.pitchX,
            y: actor.pitchY,
          })),
          ...matchState.awayActors.map((actor) => ({
            id: `away-${actor.slotIndex}`,
            x: actor.pitchX,
            y: actor.pitchY,
          })),
        ]);
      const previousPositions = getDisplayedPositions(prevMatch);
      const nextPositions = getDisplayedPositions(nextState);
      const getCarrierPosition = (
        matchState: MatchState,
        positions: ReturnType<typeof getDisplayedPositions>
      ) =>
        positions[
          matchState.phase === "ATTACK"
            ? `home-${matchState.ballCarrierSlot}`
            : `away-${matchState.awayBallCarrierSlot}`
        ];
      const previousCarrierPosition = getCarrierPosition(
        prevMatch,
        previousPositions
      );
      const nextCarrierPosition = getCarrierPosition(nextState, nextPositions);
      const startX =
        previousCarrierPosition?.x ?? res.ballStartX ?? prevMatch.ballX;
      const startY =
        previousCarrierPosition?.y ?? res.ballStartY ?? prevMatch.ballY;
      const canFollowNextCarrier =
        !isGoal &&
        !nextState.isKickoffPass &&
        !nextState.isFinished &&
        !nextState.isHalftime;
      const endX =
        canFollowNextCarrier && nextCarrierPosition
          ? nextCarrierPosition.x
          : res.ballEndX;
      const endY =
        canFollowNextCarrier && nextCarrierPosition
          ? nextCarrierPosition.y
          : res.ballEndY;
      const contactActor =
        res.actionType === "DEFENSE" ? res.homeActor : res.awayActor;
      const contactSide = res.actionType === "DEFENSE" ? "home" : "away";
      const contactPosition =
        previousPositions[`${contactSide}-${contactActor.slotIndex}`];
      const nextCarrierSide = nextState.phase === "ATTACK" ? "HOME" : "AWAY";
      const nextCarrierSlot =
        nextState.phase === "ATTACK"
          ? nextState.ballCarrierSlot
          : nextState.awayBallCarrierSlot;
      const needsRecoveryBounce =
        isRecovery &&
        canFollowNextCarrier &&
        Boolean(contactPosition) &&
        (contactActor.side !== nextCarrierSide ||
          contactActor.slotIndex !== nextCarrierSlot) &&
        Math.hypot(contactPosition.x - endX, contactPosition.y - endY) > 4;
      const isHighImpact =
        isSuperGoal ||
        isSteal ||
        isGoal ||
        Boolean(res.ultVsClash) ||
        res.shotTier === "SUPER_CLEAR" ||
        res.usedFlow;

      // Dramatic, clearly readable ball flight scaled by match speed (0.5x = half speed / 2x duration!)
      const baseFlight = isRecovery
        ? 1.1
        : isPassOrDribble
        ? 0.72
        : 0.92;
      const flightDuration =
        gameSpeed === 2
          ? isRecovery
            ? 0.42
            : isPassOrDribble
            ? 0.28
            : 0.36
          : Number(scaleByGameSpeed(baseFlight, gameSpeed).toFixed(2));
      const baseHitStop =
        isSuperGoal || isSteal ? 0.12 : isHighImpact ? 0.09 : 0.04;
      const hitStopDuration = Number(
        scaleByGameSpeed(baseHitStop, gameSpeed).toFixed(2)
      );
      const curveSign = startY <= 50 ? -1 : 1;

      const fxColor = isSuperGoal
          ? "#F5C451"
          : res.ultVsClash
          ? "#FF3B7F"
          : isSteal || res.outcome === "GOOD_PASS"
          ? "#00FFA3"
          : res.outcome === "AWAY_GOAL" ||
            res.outcome === "RIVAL_PASS" ||
            res.outcome === "RIVAL_DRIBBLE" ||
            res.outcome === "PASS_FAIL" ||
            res.outcome === "DRIBBLE_FAIL"
          ? "#FF1E56"
          : res.shouldShowCutIn
          ? res.homeActor.card.accentColor
          : "#00D1FF";
      const fxIntensity =
        isSuperGoal || isSteal || res.ultVsClash
          ? 1.1
          : isHighImpact
          ? 0.85
          : 0.5;
      const launchBallFx = (
        fromX: number,
        fromY: number,
        toX: number,
        toY: number,
        duration: number,
        curveBend: number,
        intensity: number,
        hitStop: number
      ) => {
        fxSeqRef.current += 1;
        setShotFx({
          id: fxSeqRef.current,
          startX: fromX,
          startY: fromY,
          endX: toX,
          endY: toY,
          curveBend,
          duration,
          color: fxColor,
          impactIntensity: intensity,
          hitStopDuration: hitStop,
        });
      };

      if (needsRecoveryBounce && contactPosition) {
        const firstLegDuration = Number((flightDuration * 0.58).toFixed(2));
        const secondLegDuration = Number(
          (flightDuration - firstLegDuration).toFixed(2)
        );
        launchBallFx(
          startX,
          startY,
          contactPosition.x,
          contactPosition.y,
          firstLegDuration,
          curveSign * 8,
          fxIntensity * 0.7,
          0
        );
        schedule(
          () =>
            launchBallFx(
              contactPosition.x,
              contactPosition.y,
              endX,
              endY,
              secondLegDuration,
              -curveSign * 11,
              fxIntensity,
              hitStopDuration
            ),
          Math.round(firstLegDuration * 1000)
        );
      } else {
        launchBallFx(
          startX,
          startY,
          endX,
          endY,
          flightDuration,
          isDribbleAction
            ? 0
            : curveSign * (isSuperGoal ? 17 : isPassAction ? 9 : 13),
          fxIntensity,
          hitStopDuration
        );
      }

      setIsShotAnimating(true);

      // Impact moment: ball hits the net / receiver / defender -> update scoreboard & play impact SFX!
      const impactMs = Math.round(flightDuration * 1000);
      setPitchMovement({
        homeActors: isGoal ? prevMatch.homeActors : nextState.homeActors,
        awayActors: isGoal ? prevMatch.awayActors : nextState.awayActors,
        durationMs: impactMs,
      });
      schedule(() => {
        arenaAudio.ensureUnlocked();
        setMatch(nextState);
        if (!isGoal) setPitchMovement(null);
        if (res.outcome === "HOME_GOAL") {
          arenaAudio.playGoalRoar(isSuperGoal, false);
        } else if (res.outcome === "AWAY_GOAL") {
          arenaAudio.playGoalRoar(isSuperGoal, false);
        } else if (res.outcome === "HOME_CLOSE_MISS") {
          arenaAudio.playPostClang();
          arenaAudio.playCrowdGasp();
        } else if (
          res.outcome === "HOME_DEFENSE_SAVE" ||
          res.outcome === "PASS_FAIL" ||
          res.outcome === "DRIBBLE_FAIL" ||
          res.outcome === "HOME_SAVED"
        ) {
          arenaAudio.playBlockClang();
        }
        setInlineToast(res);
      }, impactMs);

      // Visual settle beat so the player clearly sees the ball in the net & score updated -> then Goal Celebration / whistle!
      const settleDelay = Math.round(
        scaleByGameSpeed(isGoal ? 560 : 320, gameSpeed)
      );
      const unlockMs = impactMs + Math.round(hitStopDuration * 1000) + settleDelay;
      schedule(() => {
        setIsShotAnimating(false);
        finalizeIfNeeded(nextState);

        if (isGoal) {
          setInlineToast(null);
          setGoalCelebration({
            res,
            prevHomeScore: prevMatch.homeScore,
            prevAwayScore: prevMatch.awayScore,
            nextHomeScore: nextState.homeScore,
            nextAwayScore: nextState.awayScore,
            rivalTeamName: nextState.stage.name,
          });
        } else {
          if (nextState.addedTimeJustAnnounced) {
            setAddedTimePopup(nextState.addedTimeJustAnnounced);
          } else if (nextState.isHalftime && !prevMatch.isHalftime) {
            arenaAudio.playWhistle("halftime");
          } else if (nextState.isFinished && !prevMatch.isFinished) {
            arenaAudio.playWhistle("fulltime");
          }
          schedule(
            () => setInlineToast(null),
            Math.round(scaleByGameSpeed(2400, gameSpeed))
          );
        }
      }, unlockMs);
    },
    [gameSpeed, schedule, finalizeIfNeeded]
  );

  /**
   * STEP 1 of the anime sequence:
   * - If an Ult / Ult-vs-Ult / Rival Ult occurred: play the Ult anime FIRST (keeping the old score & ball position intact!).
   * - When the Ult anime finishes/dismisses, Step 2 plays the ball flight across the pitch into the net & updates the score!
   * - If NO Ult occurred (Normal Pass / Dribble / Shot / Block): jump straight into Step 2 ball flight!
   */
  const commitResolution = useCallback(
    (prevMatch: MatchState, nextState: MatchState) => {
      const res = nextState.lastResolution;
      setSelectedSlots([]);
      setPassMode(false);
      setArmedPassUltId(null);
      setFlowArmed(false);

      if (!res) {
        setMatch(nextState);
        finalizeIfNeeded(nextState);
        return;
      }

      const isUltEvent =
        Boolean(res.ultVsClash) ||
        Boolean(res.rivalUltShowcase?.isUlt) ||
        Boolean(res.shouldShowCutIn) ||
        res.ultParticipants.length > 0;

      const hasPreFlightUltAnime =
        Boolean(res.ultVsClash) ||
        Boolean(res.rivalUltShowcase?.isUlt && !fastMode) ||
        Boolean(res.shouldShowCutIn && !fastMode);

      if (isUltEvent) {
        arenaAudio.ensureUnlocked();
        const ultCategory = res.ultVsClash
          ? ("CLASH" as const)
          : res.rivalUltShowcase?.isUlt
          ? res.rivalUltShowcase.ultCategory
          : res.actionType === "PASS_ULT"
          ? ("PASS" as const)
          : res.actionType === "DRIBBLE_ULT"
          ? ("DRIBBLE" as const)
          : res.actionType === "DEFENSE"
          ? ("DEFENSE" as const)
          : ("SHOOT" as const);
        arenaAudio.playUltActivation(ultCategory, {
          isRival: Boolean(res.rivalUltShowcase?.isUlt && !res.ultVsClash),
          isFlow: Boolean(res.usedFlow),
        });
      }

      if (hasPreFlightUltAnime) {
        if (res.shotTier === "SUPER_GOAL") {
          onAuraOverride?.({
            ...res.homeActor.card.shader,
            primaryColor: "#F5C451",
            turbulence: 2.1,
            speed: 2.0,
            emberIntensity: 1.7,
          });
        } else {
          onAuraOverride?.(
            res.rivalUltShowcase && !res.ultVsClash
              ? res.awayActor.card.shader
              : res.homeActor.card.shader
          );
        }
        setInlineToast(null);
        setPendingPlay({ prevMatch, nextState, res });
        setActiveCutIn(res);
      } else {
        // Normal action (no Ult) -> immediately animate the ball flight on the 2D pitch!
        playPitchBallSequence(prevMatch, nextState, res);
      }
    },
    [fastMode, onAuraOverride, finalizeIfNeeded, playPitchBallSequence]
  );

  const handleDismissPreFlightUlt = useCallback(() => {
    setActiveCutIn(null);
    if (pendingPlay) {
      const { prevMatch, nextState, res } = pendingPlay;
      setPendingPlay(null);
      playPitchBallSequence(prevMatch, nextState, res);
    }
  }, [pendingPlay, playPitchBallSequence]);

  const handleDismissGoalCelebration = useCallback(() => {
    setPitchMovement(null);
    setGoalCelebration(null);
    const unlocked = arenaAudio.ensureUnlocked();
    onAudioChange?.(unlocked);
    if (match?.addedTimeJustAnnounced) {
      setAddedTimePopup(match.addedTimeJustAnnounced);
    } else if (match?.isHalftime) {
      arenaAudio.playWhistle("halftime");
    } else if (match?.isFinished) {
      arenaAudio.playWhistle("fulltime");
    } else if (match?.isKickoffPass) {
      // Referee blows kickoff whistle for the post-goal restart at center circle!
      arenaAudio.playWhistle("kickoff");
    }
  }, [
    match?.addedTimeJustAnnounced,
    match?.isHalftime,
    match?.isFinished,
    match?.isKickoffPass,
    onAudioChange,
  ]);

  const handleDismissAddedTime = useCallback(() => {
    setAddedTimePopup(null);
    if (match?.isKickoffPass && !match.isHalftime && !match.isFinished) {
      const unlocked = arenaAudio.ensureUnlocked();
      onAudioChange?.(unlocked);
      arenaAudio.playWhistle("kickoff");
    }
  }, [match?.isKickoffPass, match?.isHalftime, match?.isFinished, onAudioChange]);

  const executePass = useCallback(
    (targetSlot: number, ultId: string | null = null) => {
      if (
        !match ||
        match.isFinished ||
        match.isHalftime ||
        match.phase !== "ATTACK" ||
        activeCutIn ||
        goalCelebration ||
        pendingPlay ||
        isShotAnimating
      ) {
        return;
      }
      if (targetSlot === match.ballCarrierSlot) return;
      const useFlow = flowArmed && match.flowGauge >= 100;
      const nextState = resolveTacticalPass(
        match,
        targetSlot,
        ultId ?? armedPassUltId,
        useFlow
      );
      commitResolution(match, nextState);
    },
    [
      match,
      activeCutIn,
      goalCelebration,
      pendingPlay,
      isShotAnimating,
      flowArmed,
      armedPassUltId,
      commitResolution,
    ]
  );

  const executeDribble = useCallback(
    (ultId: string | null = null) => {
      if (
        !match ||
        match.isFinished ||
        match.isHalftime ||
        match.phase !== "ATTACK" ||
        activeCutIn ||
        goalCelebration ||
        pendingPlay ||
        isShotAnimating
      ) {
        return;
      }
      const useFlow = flowArmed && match.flowGauge >= 100;
      const nextState = resolveTacticalDribble(match, ultId, useFlow);
      commitResolution(match, nextState);
    },
    [
      match,
      activeCutIn,
      goalCelebration,
      pendingPlay,
      isShotAnimating,
      flowArmed,
      commitResolution,
    ]
  );

  const executeShoot = useCallback(
    (ultId: string | null = null) => {
      if (
        !match ||
        match.isFinished ||
        match.isHalftime ||
        match.phase !== "ATTACK" ||
        activeCutIn ||
        goalCelebration ||
        pendingPlay ||
        isShotAnimating
      ) {
        return;
      }
      const useFlow = flowArmed && match.flowGauge >= 100;
      const nextState = resolveTacticalShoot(match, ultId, useFlow);
      commitResolution(match, nextState);
    },
    [
      match,
      activeCutIn,
      goalCelebration,
      pendingPlay,
      isShotAnimating,
      flowArmed,
      commitResolution,
    ]
  );

  const executeDefense = useCallback(
    (overrideSlots?: number[], chosenUltId: string | null = null, forceFlow?: boolean) => {
      if (
        !match ||
        match.isFinished ||
        match.isHalftime ||
        match.phase !== "DEFENSE" ||
        activeCutIn ||
        goalCelebration ||
        pendingPlay ||
        isShotAnimating
      ) {
        return;
      }
      const slotsToUse = overrideSlots ?? selectedSlots;
      if (slotsToUse.length === 0) return;
      const useFlow = (forceFlow ?? flowArmed) && match.flowGauge >= 100;
      const nextState = resolveTacticalDefense(match, slotsToUse, chosenUltId, useFlow);
      commitResolution(match, nextState);
    },
    [
      match,
      selectedSlots,
      activeCutIn,
      goalCelebration,
      pendingPlay,
      isShotAnimating,
      flowArmed,
      commitResolution,
    ]
  );

  const togglePlayerSelection = useCallback(
    (slotIndex: number) => {
      if (
        !match ||
        match.isFinished ||
        match.isHalftime ||
        activeCutIn ||
        goalCelebration ||
        pendingPlay ||
        isShotAnimating
      ) {
        return;
      }
      if (match.phase === "ATTACK") {
        // Mandatory Kickoff Pass: ONLY clicking an own Midfielder (100% kickoff target) is allowed!
        if (match.isKickoffPass) {
          const validKickoff = getAllPassTargets(match).some(
            (pt) => pt.targetSlot === slotIndex && pt.isKickoffTarget
          );
          if (validKickoff) {
            executePass(slotIndex, null);
          }
          return;
        }
        // Clicking any teammate on pitch while in Pass Mode (or directly clicking a teammate during Attack) passes to them!
        if (slotIndex !== match.ballCarrierSlot) {
          if (passMode || armedPassUltId) {
            executePass(slotIndex, armedPassUltId);
          } else {
            // Quick-pass on pitch click to make tactical passing super snappy!
            executePass(slotIndex, null);
          }
        }
        return;
      }
      // On Rival's mandatory 100% kickoff pass: no defender selection needed!
      if (match.incomingThreat?.isKickoffPass) {
        return;
      }
      // On DEFENSE: toggle 1–3 available (non-exhausted) defenders
      const allExhausted =
        match.exhaustedDefendersThisPossession.length >= match.homeActors.length;
      if (
        !allExhausted &&
        match.exhaustedDefendersThisPossession.includes(slotIndex)
      ) {
        return;
      }
      setSelectedSlots((prev) => {
        if (prev.includes(slotIndex)) {
          return prev.filter((s) => s !== slotIndex);
        }
        if (prev.length >= MAX_COMBO_SIZE) {
          return [...prev.slice(0, MAX_COMBO_SIZE - 1), slotIndex];
        }
        return [...prev, slotIndex];
      });
    },
    [
      match,
      activeCutIn,
      goalCelebration,
      pendingPlay,
      isShotAnimating,
      passMode,
      armedPassUltId,
      executePass,
    ]
  );

  // Press Enter to execute defense; Escape cancels Pass mode
  useEffect(() => {
    if (
      !match ||
      match.isFinished ||
      match.isHalftime ||
      activeCutIn ||
      goalCelebration ||
      pendingPlay ||
      isShotAnimating
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (passMode || armedPassUltId)) {
        setPassMode(false);
        setArmedPassUltId(null);
      } else if (
        e.key === "Enter" &&
        match.phase === "DEFENSE" &&
        selectedSlots.length > 0
      ) {
        e.preventDefault();
        executeDefense();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    match,
    activeCutIn,
    goalCelebration,
    pendingPlay,
    isShotAnimating,
    selectedSlots,
    passMode,
    armedPassUltId,
    executeDefense,
  ]);

  // Auto-preselect the closest NEARBY Home defender ONCE per Defense round so they step up to press!
  useEffect(() => {
    if (
      !match ||
      match.isFinished ||
      match.isHalftime ||
      match.phase !== "DEFENSE" ||
      activeCutIn ||
      goalCelebration ||
      addedTimePopup ||
      pendingPlay ||
      isShotAnimating
    ) {
      return;
    }
    if (lastAutoDefRoundRef.current === match.round) return;
    const nearby = match.incomingThreat?.nearbyHomeDefenders ?? [];
    if (nearby.length > 0) {
      lastAutoDefRoundRef.current = match.round;
      setSelectedSlots([nearby[0]]);
    }
  }, [
    match?.round,
    match?.phase,
    match?.isHalftime,
    match?.isFinished,
    match?.incomingThreat,
    activeCutIn,
    goalCelebration,
    addedTimePopup,
    pendingPlay,
    isShotAnimating,
  ]);

  // Keep latest dismiss handlers in refs so auto-dismiss timers never get reset by parent re-renders
  const dismissPreFlightUltRef = useRef(handleDismissPreFlightUlt);
  dismissPreFlightUltRef.current = handleDismissPreFlightUlt;
  const dismissGoalCelebrationRef = useRef(handleDismissGoalCelebration);
  dismissGoalCelebrationRef.current = handleDismissGoalCelebration;
  const dismissAddedTimeRef = useRef(handleDismissAddedTime);
  dismissAddedTimeRef.current = handleDismissAddedTime;

  // Auto-dismiss pre-flight Ult anime & Goal Celebration cleanly when AUTO mode is active
  // (Give both Step 1: Player/Ult/Type and Step 2: Ult Image + Success/Fail time to be seen!)
  useEffect(() => {
    if (!activeCutIn || !autoPlay) return;
    const baseDelay = activeCutIn.ultVsClash ? 2600 : 2400;
    const delay = Math.round(scaleByGameSpeed(baseDelay, gameSpeed));
    const t = window.setTimeout(() => dismissPreFlightUltRef.current(), delay);
    return () => window.clearTimeout(t);
  }, [activeCutIn, autoPlay, gameSpeed]);

  useEffect(() => {
    if (!goalCelebration || !autoPlay) return;
    const delay = Math.round(scaleByGameSpeed(1850, gameSpeed));
    const t = window.setTimeout(() => dismissGoalCelebrationRef.current(), delay);
    return () => window.clearTimeout(t);
  }, [goalCelebration, autoPlay, gameSpeed]);

  useEffect(() => {
    if (!addedTimePopup) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        dismissAddedTimeRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [addedTimePopup]);

  useEffect(() => {
    if (!addedTimePopup || !autoPlay) return;
    const delay = Math.round(scaleByGameSpeed(1500, gameSpeed));
    const t = window.setTimeout(() => dismissAddedTimeRef.current(), delay);
    return () => window.clearTimeout(t);
  }, [addedTimePopup, autoPlay, gameSpeed]);

  // Auto-resume Halftime smoothly when AUTO mode is active (plays 2nd half kickoff whistle!)
  useEffect(() => {
    if (
      !autoPlay ||
      !match ||
      !match.isHalftime ||
      activeCutIn ||
      goalCelebration ||
      addedTimePopup ||
      pendingPlay ||
      isShotAnimating
    ) {
      return;
    }
    const t = window.setTimeout(() => {
      const resumed = resumeSecondHalf(match);
      setMatch(resumed);
      triggerKickoffIntro(2, resumed.phase);
    }, Math.round(scaleByGameSpeed(900, gameSpeed)));
    return () => window.clearTimeout(t);
  }, [
    autoPlay,
    match,
    activeCutIn,
    goalCelebration,
    addedTimePopup,
    pendingPlay,
    isShotAnimating,
    gameSpeed,
    triggerKickoffIntro,
  ]);

  // Smart AUTO-PLAY: advances to PA via open passes / Dribble Ults, chains up to 3 Ults into Shoot Ult near PA!
  useEffect(() => {
    if (
      !autoPlay ||
      !match ||
      match.isFinished ||
      match.isHalftime ||
      activeCutIn ||
      goalCelebration ||
      addedTimePopup ||
      pendingPlay ||
      isShotAnimating
    ) {
      return;
    }
    const t = window.setTimeout(() => {
      const canFlow = match.flowGauge >= 100;
      if (match.phase === "DEFENSE") {
        const opts = getSelectablePlayers(match, canFlow).filter((o) => o.isAvailable);
        const picks = opts.slice(0, Math.min(2, opts.length)).map((o) => o.actor.slotIndex);
        if (picks.length > 0) executeDefense(picks, null, canFlow);
        return;
      }

      const carrier = match.homeActors[match.ballCarrierSlot];
      if (!carrier) return;
      const paInfo = getPaShotInfo(carrier.pitchX, carrier.pitchY);
      const shootUlts = getAvailableUltsForActor(match, carrier, ["SHOOT"]);
      const passUlts = getAvailableUltsForActor(match, carrier, ["PASS"]);
      const dribbleUlts = getAvailableUltsForActor(match, carrier, ["DRIBBLE"]);
      const chainLen = match.activeChain?.steps.length ?? 0;

      // 0. Opening Kickoff Pass: MUST tap back to your own Midfielder first (100% guaranteed like real football!)
      if (match.isKickoffPass) {
        const kickoffTarget = chooseSmartAutoPassTarget(match, false);
        if (kickoffTarget) {
          executePass(kickoffTarget.targetSlot, null);
          return;
        }
      }

      // 1. Inside/near PA -> Shoot Ult (or Normal Shot)
      if (paInfo.isNearPa) {
        if (shootUlts.length > 0 && chainLen < MAX_CHAIN_ULTS) {
          executeShoot(shootUlts[0].id);
          return;
        }
        if (passUlts.length > 0 && chainLen < MAX_CHAIN_ULTS - 1) {
          const targets = getAllPassTargets(match)
            .filter((p) => p.paInfo.isNearPa && getAvailableUltsForActor(match, p.targetActor, ["SHOOT"]).length > 0)
            .sort((a, b) => b.ultSuccessPct - a.ultSuccessPct);
          if (targets[0]) {
            executePass(targets[0].targetSlot, passUlts[0].id);
            return;
          }
        }
        executeShoot(null);
        return;
      }

      // 2. Far from PA -> Backline (GK / DF) plays high-percentage passes into Midfield first;
      //    Midfielders / Forwards use Dribble Ult or safe progressive passes toward PA!
      const isBacklineCarrier = carrier.role === "GK" || carrier.role === "DF";
      const canChainPassUlt = passUlts.length > 0 && chainLen < MAX_CHAIN_ULTS - 1;

      if (!isBacklineCarrier && dribbleUlts.length > 0 && chainLen < MAX_CHAIN_ULTS - 1) {
        executeDribble(dribbleUlts[0].id);
        return;
      }

      const bestTarget = chooseSmartAutoPassTarget(match, canChainPassUlt);
      if (bestTarget && canChainPassUlt && bestTarget.ultSuccessPct >= 58) {
        executePass(bestTarget.targetSlot, passUlts[0].id);
        return;
      }
      if (
        bestTarget &&
        (carrier.role === "GK" ||
          bestTarget.normalSuccessPct >= 52 ||
          (isBacklineCarrier && bestTarget.normalSuccessPct >= 44))
      ) {
        executePass(bestTarget.targetSlot, null);
        return;
      }
      if (dribbleUlts.length > 0 && chainLen < MAX_CHAIN_ULTS - 1) {
        executeDribble(dribbleUlts[0].id);
        return;
      }
      executeDribble(null);
    }, Math.round(scaleByGameSpeed(720, gameSpeed)));
    return () => window.clearTimeout(t);
  }, [
    autoPlay,
    match,
    activeCutIn,
    goalCelebration,
    addedTimePopup,
    pendingPlay,
    isShotAnimating,
    gameSpeed,
    executeDefense,
    executeShoot,
    executePass,
    executeDribble,
  ]);

  const liveEval = useMemo(() => {
    if (!match) return null;
    return evaluateSelection(match, selectedSlots, flowArmed);
  }, [match, selectedSlots, flowArmed]);

  // =========================================================================
  // VIEW 0: STORY MODE PRE-MATCH SCOUTING (no flash of regular stage select)
  // =========================================================================
  if (!match && initialStage && pendingStage) {
    return (
      <PreMatchScoutingModal
        stage={pendingStage}
        storyTag={
          storyContext
            ? `STORY CH.${storyContext.chapterNumber} // ${storyContext.mangaRange}`
            : externalModeTag
        }
        playerLineup={state.lineup}
        playerOwnedCards={state.ownedCards}
        playerFormation={state.formation}
        onConfirmKickoff={() => {
          const stageToStart = pendingStage;
          setPendingStage(null);
          startStage(stageToStart);
        }}
        onCancel={() => {
          setPendingStage(null);
          onExitToStory?.();
        }}
        onEditSquad={onGoToSquad}
      />
    );
  }

  // =========================================================================
  // VIEW 1: STAGE SELECTION
  // =========================================================================
  if (!match) {
    const totalClearedStages = RIVAL_STAGES.filter((s) =>
      state.clearedStages.includes(s.id)
    ).length;

    const visibleCategories =
      selectedCategory === "ALL"
        ? STAGE_CATEGORIES
        : STAGE_CATEGORIES.filter((cat) => cat.id === selectedCategory);

    return (
      <section className="mob-page animate-view-enter max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-6">
        <div className="mob-hero bl-hero border p-5 md:p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-4">
            <h1 className="mob-hero-title font-impact text-4xl md:text-5xl font-black uppercase tracking-tight leading-none">
              MATCH ARENA
            </h1>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-emerald-300 font-bold">
              <IconTrophy className="w-3.5 h-3.5" />
              {totalClearedStages}/{RIVAL_STAGES.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="mob-card-pad px-4 py-2.5 border border-manga-white/15 bg-pitch font-mono text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] text-ego-cyan uppercase font-bold truncate max-w-[140px]">
                  {state.teams[state.activeTeamIndex]?.name ?? "YOUR XI"}
                </span>
                <div className="flex items-center gap-1">
                  {state.teams.map((t, idx) => (
                    <button
                      key={`stage-team-${t.id}`}
                      type="button"
                      title={`${t.name} (${t.formation})`}
                      onClick={() => selectTeam(idx)}
                      className={`mob-btn min-w-[36px] min-h-[36px] lg:min-w-0 lg:min-h-0 px-2 lg:px-1.5 py-1 lg:py-[1px] text-[10px] lg:text-[9px] font-bold border transition-colors cursor-pointer ${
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
              <div className="flex items-baseline gap-2.5">
                <span className="font-impact text-3xl text-emerald-300 leading-none">
                  OVR {team.avgOvr}
                </span>
                <span className="text-[10px] text-manga-white/55">
                  {state.formation} · {state.bench.length}/5 SUBS
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onGoToSquad}
              className="mob-btn min-h-[44px] px-4 py-2.5 border border-manga-white/25 hover:border-ego-cyan hover:text-ego-cyan font-mono text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
            >
              <IconSquad className="w-3.5 h-3.5" />
              <span>SQUAD</span>
            </button>
            <button
              type="button"
              onClick={onGoToScout}
              className="mob-btn manga-cut-badge min-h-[44px] px-5 py-2.5 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300 inline-flex items-center gap-1.5"
            >
              <IconSparkles className="w-3.5 h-3.5" />
              <span>SCOUT</span>
            </button>
          </div>
        </div>

        {/* ARENA MODE SWITCH: PVE vs PVP */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-manga-white/15 pb-3">
          <button
            type="button"
            onClick={() => setArenaMode("PVE")}
            className={`mob-btn manga-cut-badge min-h-[42px] px-5 py-2 border font-mono text-xs font-bold uppercase tracking-[0.18em] transition-all cursor-pointer inline-flex items-center gap-2 ${
              arenaMode === "PVE"
                ? "border-ego-cyan bg-ego-cyan text-pitch shadow-[0_0_18px_rgba(0,209,255,0.4)]"
                : "border-manga-white/25 bg-pitch/90 text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan"
            }`}
          >
            <IconTrophy className="w-3.5 h-3.5" />
            <span>PVE ({totalClearedStages}/{RIVAL_STAGES.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setArenaMode("PVP")}
            className={`mob-btn manga-cut-badge min-h-[42px] px-5 py-2 border font-mono text-xs font-bold uppercase tracking-[0.18em] transition-all cursor-pointer inline-flex items-center gap-2 ${
              arenaMode === "PVP"
                ? "border-emerald-400 bg-emerald-400 text-pitch shadow-[0_0_18px_rgba(52,211,153,0.4)]"
                : "border-emerald-400/45 bg-pitch/90 text-emerald-300 hover:border-emerald-400 hover:bg-emerald-400/15"
            }`}
          >
            <IconSwords className="w-3.5 h-3.5" />
            <span>PVP ARENA</span>
          </button>
        </div>

        {arenaMode === "PVP" ? (
          <PvpArenaView onChallengeStage={(pvpStage) => setPendingStage(pvpStage)} />
        ) : (
        <>
        {/* DIFFICULTY CATEGORY FILTER TABS */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("ALL")}
            className={`mob-btn min-h-[42px] px-4 py-2 border font-mono text-xs font-bold uppercase tracking-[0.18em] transition-colors cursor-pointer ${
              selectedCategory === "ALL"
                ? "border-ego-cyan bg-ego-cyan text-pitch"
                : "border-manga-white/20 bg-pitch/90 text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan"
            }`}
          >
            ALL ({totalClearedStages}/{RIVAL_STAGES.length})
          </button>

          {STAGE_CATEGORIES.map((cat) => {
            const catStages = RIVAL_STAGES.filter((s) => s.category === cat.id);
            const catCleared = catStages.filter((s) =>
              state.clearedStages.includes(s.id)
            ).length;
            const active = selectedCategory === cat.id;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className="mob-btn min-h-[42px] px-4 py-2 border font-mono text-xs font-bold uppercase tracking-[0.18em] transition-all cursor-pointer flex items-center gap-2"
                style={{
                  borderColor: active ? cat.accentColor : `${cat.accentColor}55`,
                  backgroundColor: active ? cat.accentColor : "rgba(5, 8, 16, 0.9)",
                  color: active ? "#050810" : cat.accentColor,
                }}
              >
                <span>{cat.label}</span>
                <span
                  className="text-[10px] px-1.5 py-0.5 font-mono"
                  style={{
                    backgroundColor: active
                      ? "rgba(5, 8, 16, 0.2)"
                      : `${cat.accentColor}22`,
                    color: active ? "#050810" : cat.accentColor,
                  }}
                >
                  {catCleared}/{catStages.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* CATEGORIZED STAGE SECTIONS */}
        <div className="space-y-8">
          {visibleCategories.map((cat) => {
            const catStages = RIVAL_STAGES.filter((s) => s.category === cat.id);
            const catCleared = catStages.filter((s) =>
              state.clearedStages.includes(s.id)
            ).length;

            return (
              <div key={cat.id} className="space-y-4">
                <div
                  className="flex flex-wrap items-center justify-between gap-3 border-b pb-2"
                  style={{ borderColor: `${cat.accentColor}66` }}
                >
                  <span
                    className="px-3 py-1 font-mono text-xs font-black text-pitch uppercase tracking-[0.2em]"
                    style={{ backgroundColor: cat.accentColor }}
                  >
                    {cat.label}
                  </span>
                  <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-widest">
                    <span style={{ color: cat.accentColor }} className="font-bold">
                      {cat.ovrRange}
                    </span>
                    <span className="text-manga-white/60">
                      {catCleared}/{catStages.length}
                    </span>
                  </div>
                </div>

                <div className="mob-grid-2 grid grid-cols-1 md:grid-cols-2 gap-5">
                  {catStages.map((stage, stageIdx) => {
                    const cleared = state.clearedStages.includes(stage.id);
                    const featured = CARD_BY_ID[stage.featuredCardId];
                    const ready = team.avgOvr >= stage.recommendedOvr - 4;
                    const stageNum = String(stage.order).padStart(2, "0");

                    return (
                      <div
                        key={stage.id}
                        className="mob-card-pad bl-card animate-stagger-in relative border p-5 flex flex-col justify-between gap-4 hover:border-ego-cyan/80"
                        style={
                          {
                            borderColor: `${stage.accentColor}55`,
                            "--stagger-i": stageIdx,
                          } as React.CSSProperties
                        }
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1.5 flex-1">
                            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-widest">
                              <span
                                className="px-2 py-0.5 font-bold text-pitch"
                                style={{ backgroundColor: stage.accentColor }}
                              >
                                STAGE {stageNum}
                              </span>
                              <span
                                className="px-2 py-0.5 border font-bold"
                                style={{
                                  borderColor: `${cat.accentColor}99`,
                                  color: cat.accentColor,
                                }}
                              >
                                {stage.difficulty}
                              </span>
                              <span className="px-2 py-0.5 border border-manga-white/15 text-manga-white/60">
                                {stage.formation} · ★{stage.opponentStars}
                              </span>
                              {cleared && (
                                <span className="px-2 py-0.5 border border-emerald-400/60 text-emerald-300">
                                  ✓
                                </span>
                              )}
                            </div>
                            <h2 className="font-impact text-3xl font-black uppercase tracking-wide pt-1">
                              {stage.name}
                            </h2>
                          </div>

                          {featured && (
                            <div className="shrink-0 hidden sm:block">
                              <FifaCard
                                card={featured}
                                owned={state.ownedCards[featured.id]}
                                locked={!state.ownedCards[featured.id]}
                                size="xs"
                                onClick={() => setPreviewCardId(featured.id)}
                              />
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
                          </div>

                          <button
                            type="button"
                            onClick={() => setPendingStage(stage)}
                            className="mob-btn bl-btn-sheen w-full manga-cut-badge min-h-[44px] py-2.5 bg-gradient-to-r from-[#00B8FF] via-ego-cyan to-[#45E6FF] text-pitch font-mono text-xs font-bold uppercase tracking-[0.2em] hover:from-manga-white hover:via-manga-white hover:to-[#E2FAFF] shadow-[0_0_20px_rgba(0,209,255,0.3)] hover:shadow-[0_0_28px_rgba(0,209,255,0.58)] transition-all active:scale-[0.98]"
                          >
                            KICK OFF &rarr;
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
        </>
        )}

        {pendingStage && (
          <PreMatchScoutingModal
            stage={pendingStage}
            storyTag={
              storyContext
                ? `STORY CH.${storyContext.chapterNumber} // ${storyContext.mangaRange}`
                : null
            }
            playerLineup={state.lineup}
            playerOwnedCards={state.ownedCards}
            playerFormation={state.formation}
            onConfirmKickoff={() => {
              const stageToStart = pendingStage;
              setPendingStage(null);
              startStage(stageToStart);
            }}
            onCancel={() => {
              setPendingStage(null);
              onExitToStory?.();
            }}
            onEditSquad={onGoToSquad}
          />
        )}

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

  // =========================================================================
  // VIEW 2: LIVE 11v11 COMBO MATCH
  // =========================================================================
  const options = getSelectablePlayers(match, flowArmed);
  const isAttack = match.phase === "ATTACK";
  const flowReady = match.flowGauge >= 100;
  const ultsRemaining = getUltsRemaining(match);
  const totalUltsCapacity = getTotalHomeUltsCapacity(match);
  const dockOptions = options.slice(0, 8);
  const carrierActor = match.homeActors[match.ballCarrierSlot];
  const carrierPaInfo = carrierActor
    ? getPaShotInfo(carrierActor.pitchX, carrierActor.pitchY)
    : null;
  const carrierStrikerPaMult =
    carrierActor && carrierPaInfo
      ? getStrikerPaShotMult(carrierActor, carrierPaInfo)
      : 1.0;
  const onlyGkInRivalPa = isAttack && isOnlyGkInPa(match.awayActors, "AWAY");
  const passTargets = isAttack ? getAllPassTargets(match) : [];
  const dribbleEval = isAttack ? evaluateDribbleThreat(match) : null;
  const homeGoals = match.goalEvents.filter((g) => g.side === "HOME");
  const awayGoals = match.goalEvents.filter((g) => g.side === "AWAY");
  const chainSteps = match.activeChain?.steps ?? [];
  const canChainMoreUlts =
    chainSteps.length < MAX_CHAIN_ULTS || Boolean(match.extraTimeFinalAttack);
  const isInPassTargetMode = isAttack && (passMode || Boolean(armedPassUltId));
  const carrierAttackUlts = carrierActor
    ? carrierActor.card.ults.filter((u) => u.category !== "DEFENSE")
    : [];
  const cycleGameSpeed = () =>
    setGameSpeed((prev) => (prev === 1 ? 2 : prev === 2 ? 0.5 : 1));
  const compactZoneLabel =
    carrierPaInfo?.zone === "INSIDE_PA"
      ? "PA"
      : carrierPaInfo?.zone === "EDGE_PA"
      ? "EDGE"
      : carrierPaInfo?.zone === "MIDFIELD"
      ? "MID"
      : "OWN";
  const scorebugPhaseLabel = match.isFinished
    ? "FT"
    : match.isHalftime
    ? "HT"
    : match.extraTimeFinalAttack
    ? "FINAL!"
    : match.inAddedTime && match.addedTimeElapsed >= match.addedTimeMinutes
    ? "LAST!"
    : isAttack
    ? match.activeChain
      ? `⚡${chainSteps.length}×`
      : armedPassUltId
      ? "PASS ULT"
      : passMode
      ? "PASS"
      : "ATK"
    : match.incomingThreat?.intent === "SHOOT"
    ? "DEF · SHOT"
    : match.incomingThreat?.intent === "DRIBBLE"
    ? "DEF · DRB"
    : "DEF · PASS";
  const isInputLocked =
    Boolean(activeCutIn) ||
    Boolean(goalCelebration) ||
    Boolean(addedTimePopup) ||
    Boolean(pendingPlay) ||
    isShotAnimating ||
    match.isHalftime;

  return (
    <section className="match-live-shell animate-view-enter max-w-[1440px] mx-auto px-2.5 sm:px-4 md:px-8 py-2 lg:py-4 space-y-2 lg:space-y-4">
      {/* REDESIGNED BROADCAST TOP BAR */}
      <div className="match-topbar bl-panel relative border border-ego-cyan/35 bg-[#060912]/95 px-2.5 sm:px-3.5 py-1.5 lg:py-2 flex items-center justify-between gap-2">
        {/* LEFT ZONE: Exit + Tactical Gauges (Ults + Flow) */}
        <div className="match-topbar-left flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
          <button
            type="button"
            onClick={exitMatch}
            aria-label={exitShortLabel ?? (onExitToStory ? "Story" : "Exit")}
            title={exitShortLabel ?? (onExitToStory ? "Story" : "Exit")}
            className="match-exit-btn inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1 border border-manga-white/20 bg-pitch/80 font-mono text-[10px] font-bold uppercase tracking-wider text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan transition-colors shrink-0"
          >
            <span>&larr;</span>
            <span className="match-exit-label">
              {exitShortLabel ?? (onExitToStory ? "STORY" : "EXIT")}
            </span>
          </button>

          {/* Unified Resource Capsule: Ults + Flow Progress Button */}
          <div className="match-gauge-pill inline-flex items-center border border-manga-white/15 bg-pitch/90 overflow-hidden shrink-0">
            <div
              title={`Ults: ${ultsRemaining}/${totalUltsCapacity}`}
              className={`inline-flex items-center gap-1 px-2 py-1 font-mono text-[10px] font-bold tracking-wider border-r border-manga-white/15 ${
                ultsRemaining === 0
                  ? "bg-rose-500/15 text-rose-300"
                  : ultsRemaining <= 3
                  ? "bg-amber-400/15 text-amber-300"
                  : "text-ego-cyan"
              }`}
            >
              <IconBolt className="w-3 h-3 shrink-0" />
              <span>
                {ultsRemaining}/{totalUltsCapacity}
              </span>
            </div>

            <button
              type="button"
              disabled={!flowReady || match.isFinished}
              onClick={() =>
                setFlowArmed((v) => {
                  if (!v) {
                    arenaAudio.ensureUnlocked();
                    arenaAudio.playUltArm();
                  }
                  return !v;
                })
              }
              title={
                flowReady
                  ? flowArmed
                    ? "Flow armed (+35%)"
                    : "Activate Flow (+35%)"
                  : `Flow ${match.flowGauge}%`
              }
              className={`relative inline-flex items-center gap-1 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider transition-all ${
                flowReady
                  ? flowArmed
                    ? "bg-amber-400 text-pitch shadow-[0_0_18px_rgba(245,196,81,0.85)] animate-pulse"
                    : "bg-amber-400/20 text-amber-300 hover:bg-amber-400 hover:text-pitch cursor-pointer"
                  : "text-manga-white/60 cursor-not-allowed"
              }`}
            >
              {!flowArmed && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-manga-white/10"
                >
                  <span
                    className={`block h-full transition-all duration-300 ${
                      flowReady ? "bg-amber-300" : "bg-ego-cyan/80"
                    }`}
                    style={{ width: `${Math.min(100, match.flowGauge)}%` }}
                  />
                </span>
              )}
              <IconFlame className="w-3 h-3 shrink-0" />
              <span>
                {flowArmed ? "+35%" : flowReady ? "FLOW" : `${match.flowGauge}%`}
              </span>
            </button>
          </div>
        </div>

        {/* CENTER ZONE: Broadcast-Style Angled Scorebug */}
        <div
          className={`match-scoreboard flex items-center gap-1.5 sm:gap-2.5 px-2 sm:px-3 py-0.5 sm:py-1 border bg-pitch/95 shrink-0 ${
            match.extraTimeFinalAttack
              ? "border-amber-300/80 shadow-[0_0_18px_rgba(245,196,81,0.3)]"
              : isAttack
              ? "border-ego-cyan/55 shadow-[0_0_16px_rgba(0,209,255,0.2)]"
              : "border-rose-500/60 shadow-[0_0_16px_rgba(255,30,86,0.22)]"
          }`}
        >
          {/* Home Team + Score */}
          <div className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-ego-cyan shadow-[0_0_8px_rgba(0,209,255,0.9)] shrink-0"
            />
            <span className="font-mono text-[9px] font-bold tracking-widest text-ego-cyan uppercase">
              <span className="hidden md:inline">BLUE LOCK</span>
              <span className="md:hidden">BL</span>
            </span>
            <span className="match-score-digit font-impact text-2xl sm:text-3xl font-black text-manga-white leading-none">
              {match.homeScore}
            </span>
          </div>

          {/* Center Clock + Phase Divider */}
          <div className="match-clock-box flex items-center gap-1.5 px-2 py-0.5 border-x border-manga-white/15 bg-black/50">
            <span className="match-clock-minute font-impact text-lg sm:text-xl font-black tracking-wider text-amber-300 leading-none">
              {formatMatchMinute(match.minute, match.addedTimeElapsed)}
            </span>
            {match.inAddedTime && (
              <span className="font-mono text-[8px] font-black text-emerald-300 animate-pulse">
                +{match.addedTimeMinutes}&apos;
              </span>
            )}
            <span
              className={`px-1.5 py-[1px] font-mono text-[8.5px] font-black uppercase tracking-wider leading-tight ${
                match.isFinished
                  ? "bg-manga-white/15 text-manga-white"
                  : match.isHalftime || match.extraTimeFinalAttack
                  ? "bg-amber-400 text-pitch"
                  : isAttack
                  ? match.activeChain || armedPassUltId
                    ? "bg-amber-400 text-pitch"
                    : passMode
                    ? "bg-emerald-400 text-pitch"
                    : "bg-ego-cyan/20 text-ego-cyan border border-ego-cyan/50"
                  : match.incomingThreat?.intent === "SHOOT"
                  ? "bg-rose-500 text-manga-white animate-pulse"
                  : "bg-rose-500/20 text-rose-300 border border-rose-500/50"
              }`}
            >
              {scorebugPhaseLabel}
            </span>
          </div>

          {/* Away Score + Rival Team */}
          <div className="flex items-center gap-1.5">
            <span className="match-score-digit font-impact text-2xl sm:text-3xl font-black text-manga-white leading-none">
              {match.awayScore}
            </span>
            <span className="match-rival-tag font-mono text-[9px] font-bold tracking-wider text-rose-300 uppercase truncate max-w-[64px] sm:max-w-[110px]">
              {match.stage.name}
            </span>
            <span
              aria-hidden="true"
              className="w-2 h-2 rotate-45 bg-rose-500 shadow-[0_0_8px_rgba(255,30,86,0.9)] shrink-0"
            />
          </div>
        </div>

        {/* RIGHT ZONE: Unified Utility Cluster (Speed + Auto + Audio) */}
        <div className="match-controls-row flex items-center gap-1.5 shrink-0">
          {/* Mobile single-tap speed cycler */}
          <button
            type="button"
            onClick={cycleGameSpeed}
            aria-label={`Speed ${gameSpeed}x`}
            title="Tap to cycle speed (1x / 2x / 0.5x)"
            className={`match-speed-cycle hidden items-center justify-center px-2 py-1 border font-mono text-[10px] font-black uppercase transition-colors shrink-0 ${
              gameSpeed === 2
                ? "border-ego-cyan bg-ego-cyan text-pitch"
                : gameSpeed === 0.5
                ? "border-amber-400 bg-amber-400 text-pitch"
                : "border-manga-white/25 bg-pitch text-manga-white/85"
            }`}
          >
            {gameSpeed}x
          </button>

          {/* Desktop 3-way speed selector */}
          <div
            role="group"
            aria-label="Match Playback Speed"
            title="Speed: 0.5x / 1x / 2x"
            className="match-speed-group inline-flex items-center border border-manga-white/20 bg-pitch"
          >
            {GAME_SPEED_OPTIONS.map((spd) => {
              const active = gameSpeed === spd;
              return (
                <button
                  key={`spd-${spd}`}
                  type="button"
                  onClick={() => setGameSpeed(spd)}
                  className={`px-2 py-1 font-mono text-[10px] font-bold uppercase transition-colors border-r last:border-r-0 border-manga-white/15 ${
                    active
                      ? spd === 0.5
                        ? "bg-amber-400 text-pitch"
                        : "bg-ego-cyan text-pitch"
                      : "text-manga-white/65 hover:text-manga-white hover:bg-manga-white/10"
                  }`}
                >
                  {spd}x
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={match.isFinished}
            aria-pressed={autoPlay}
            aria-label={autoPlay ? "Auto Play: ON" : "Auto Play: OFF"}
            title={autoPlay ? "Auto: ON" : "Auto: OFF"}
            onClick={() => setAutoPlay((v) => !v)}
            className={`group inline-flex items-center justify-center px-2 py-1 border font-mono text-[10px] uppercase transition-all shrink-0 ${
              autoPlay
                ? "border-emerald-400 text-emerald-300 bg-emerald-400/15 shadow-[0_0_12px_rgba(52,211,153,0.4)]"
                : "border-manga-white/20 text-manga-white/60 hover:border-ego-cyan/70 hover:text-ego-cyan bg-pitch/80"
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            <svg
              viewBox="0 0 44 22"
              className={`w-6 h-3.5 overflow-visible ${
                autoPlay ? "animate-infinity-glow" : ""
              }`}
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M 22 11 C 17 3, 5 3, 5 11 C 5 19, 17 19, 22 11 C 27 3, 39 3, 39 11 C 39 19, 27 19, 22 11 Z"
                stroke="currentColor"
                strokeWidth={autoPlay ? "2.4" : "2.1"}
                strokeOpacity={autoPlay ? "0.35" : "0.65"}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 22 11 C 17 3, 5 3, 5 11 C 5 19, 17 19, 22 11 C 27 3, 39 3, 39 11 C 39 19, 27 19, 22 11 Z"
                pathLength={100}
                stroke={autoPlay ? "#34D399" : "#00D1FF"}
                strokeWidth={autoPlay ? "2.8" : "2.1"}
                strokeDasharray={autoPlay ? "24 76" : "16 84"}
                strokeLinecap="round"
                strokeLinejoin="round"
                className={
                  autoPlay
                    ? "animate-infinity-flow"
                    : "opacity-45 group-hover:opacity-95 animate-infinity-flow-idle"
                }
              />
              {autoPlay && (
                <path
                  d="M 22 11 C 17 3, 5 3, 5 11 C 5 19, 17 19, 22 11 C 27 3, 39 3, 39 11 C 39 19, 27 19, 22 11 Z"
                  pathLength={100}
                  stroke="#A7F3D0"
                  strokeWidth="1.6"
                  strokeDasharray="8 92"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-infinity-flow"
                />
              )}
            </svg>
          </button>

          <div className="inline-flex items-center border border-manga-white/20 bg-pitch/80 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = arenaAudio.toggleBgm();
                setBgmEnabled(next);
              }}
              aria-pressed={bgmEnabled}
              aria-label={bgmEnabled ? "Mute BGM" : "Enable BGM"}
              title={bgmEnabled ? "BGM: ON" : "BGM: OFF"}
              className={`inline-flex items-center justify-center p-1.5 border-r border-manga-white/15 shrink-0 ${
                bgmEnabled
                  ? "text-ego-cyan bg-ego-cyan/10"
                  : "text-manga-white/40 hover:text-manga-white"
              }`}
            >
              <IconMusic className="w-3.5 h-3.5" muted={!bgmEnabled} />
            </button>

            <button
              type="button"
              onClick={() => {
                const next = arenaAudio.toggle();
                setSfxEnabled(next);
                onAudioChange?.(next);
              }}
              aria-pressed={sfxEnabled}
              aria-label={sfxEnabled ? "Mute SFX" : "Enable SFX"}
              title={sfxEnabled ? "SFX: ON" : "SFX: OFF"}
              className={`inline-flex items-center justify-center p-1.5 shrink-0 ${
                sfxEnabled
                  ? "text-ego-cyan bg-ego-cyan/10"
                  : "text-manga-white/40 hover:text-manga-white"
              }`}
            >
              <IconVolume className="w-3.5 h-3.5" muted={!sfxEnabled} />
            </button>
          </div>
        </div>
      </div>

      {/* MAIN LIVE AREA: Full-width big pitch + zero-scroll bottom dock on mobile landscape; stacked full console on desktop */}
      <div className="match-main-split space-y-2 lg:space-y-4">
      <div className="match-pitch-col space-y-2 lg:space-y-4">
      {/* LIVE REAL-MATCH GOAL SCORERS STRIP (hidden on mobile landscape to maximize field size) */}
      {match.goalEvents.length > 0 && (
        <div className="landscape-hide-short border border-manga-white/15 bg-pitch/85 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-ego-cyan font-bold uppercase">BL:</span>
            {homeGoals.length > 0 ? (
              homeGoals.map((g, i) => (
                <span
                  key={`hg-${i}`}
                  className="px-1.5 py-0.5 bg-ego-cyan/15 border border-ego-cyan/40 text-manga-white"
                >
                  ⚽ {g.scorerShortName} {formatMatchMinute(g.minute, g.addedMinute)}
                </span>
              ))
            ) : (
              <span className="text-manga-white/35">—</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-rose-400 font-bold uppercase">RIVAL:</span>
            {awayGoals.length > 0 ? (
              awayGoals.map((g, i) => (
                <span
                  key={`ag-${i}`}
                  className="px-1.5 py-0.5 bg-rose-500/15 border border-rose-500/40 text-rose-200"
                >
                  ⚽ {g.scorerShortName} {formatMatchMinute(g.minute, g.addedMinute)}
                </span>
              ))
            ) : (
              <span className="text-manga-white/35">—</span>
            )}
          </div>
        </div>
      )}

      {/* COUNTER-ATTACK / DRIBBLE-PASS BONUS BANNER (desktop; shown as compact pill in mobile dock) */}
      {!match.isFinished &&
        !match.isHalftime &&
        isAttack &&
        (match.counterBonusPct > 0 || match.dribbleBonusPct > 0) && (
          <div className="landscape-hide-short border border-emerald-400/70 bg-emerald-400/15 px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-3 text-emerald-300 font-bold uppercase tracking-wider">
              {match.counterBonusPct > 0 && (
                <span>
                  COUNTER +{Math.round(match.counterBonusPct * 100)}%
                </span>
              )}
              {match.dribbleBonusPct > 0 && (
                <span className="text-amber-300">
                  BUILD-UP +{Math.round(match.dribbleBonusPct * 100)}%
                </span>
              )}
            </div>
          </div>
        )}

      {/* INCOMING THREAT ALERT ON DEFENSE ROUNDS */}
      {!match.isFinished && !match.isHalftime && !isAttack && match.incomingThreat && (
        <div
          className={`hidden md:flex landscape-hide-short border px-4 py-2.5 flex-wrap items-center justify-between gap-3 font-mono text-xs ${
            match.incomingThreat.intent === "SHOOT"
              ? "border-rose-500/85 bg-rose-500/20"
              : "border-amber-400/70 bg-amber-500/12"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 font-bold uppercase text-[10px] tracking-widest ${
                match.incomingThreat.intent === "SHOOT"
                  ? "bg-rose-500 text-manga-white"
                  : "bg-amber-400 text-pitch"
              }`}
            >
              {match.incomingThreat.intent === "PASS" ? (
                <IconPass className="w-3 h-3" />
              ) : match.incomingThreat.intent === "DRIBBLE" ? (
                <IconDribble className="w-3 h-3" />
              ) : (
                <IconTarget className="w-3 h-3" />
              )}
              {match.incomingThreat.intent} {match.incomingThreat.timeCost}&apos;
            </span>
            <span className="text-manga-white font-bold">
              {match.incomingThreat.card.shortName} · {match.incomingThreat.ultName}
            </span>
            <span className="px-2 py-0.5 bg-pitch/80 border border-manga-white/20 text-[10px] text-amber-200 uppercase">
              {match.incomingThreat.paInfo.zone === "INSIDE_PA"
                ? "IN PA"
                : match.incomingThreat.paInfo.zone === "EDGE_PA"
                ? "EDGE PA"
                : "MID"}
            </span>
            {match.incomingThreat.intent === "SHOOT" &&
              getStrikerPaShotMult(
                match.awayActors[match.incomingThreat.awayActorSlot] ?? {
                  slotLabel: "",
                  role: "MF",
                },
                match.incomingThreat.paInfo
              ) > 1 && (
                <span className="px-2 py-0.5 bg-amber-400 text-pitch text-[10px] font-black uppercase animate-pulse">
                  🔥 PA ×
                  {getStrikerPaShotMult(
                    match.awayActors[match.incomingThreat.awayActorSlot],
                    match.incomingThreat.paInfo
                  ).toFixed(2)}
                </span>
              )}
            {match.incomingThreat.suppressesDefense && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-rose-500 text-manga-white text-[10px] font-black uppercase animate-pulse">
                <IconBolt className="w-3 h-3" /> ULT
              </span>
            )}
          </div>
          <div className="text-rose-300 font-bold">
            PWR {match.incomingThreat.threatAttackPower}
          </div>
        </div>
      )}

      {/* LIVE 2D 11v11 TACTICAL PITCH (+ floating non-blocking outcome pill on mobile landscape) */}
      <div className="match-pitch-stage relative flex flex-col flex-1 min-h-0">
        <TacticalPitch2D
          match={match}
          options={options}
          selectedSlots={selectedSlots}
          flowArmed={flowArmed}
          lockedInput={isInputLocked}
          passMode={isInPassTargetMode}
          passUltActive={Boolean(armedPassUltId)}
          passTargets={passTargets}
          shotFx={shotFx}
          animatedPositions={pitchMovement}
          movementDurationMs={pitchMovement?.durationMs}
          gameSpeed={gameSpeed}
          onSelectPlayer={togglePlayerSelection}
        />

        {/* Mobile Floating Outcome Pill (only visible briefly while inlineToast is active; never shrinks the pitch) */}
        {inlineToast && (
          <div className="match-mob-toast hidden pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-40 max-w-[85%] px-2.5 py-0.5 border border-amber-300/80 bg-pitch/92 backdrop-blur-sm font-mono text-[9.5px] font-bold text-amber-200 uppercase tracking-wider truncate shadow-[0_0_16px_rgba(0,0,0,0.85)]">
            {inlineToast.matchMinute}&apos; {inlineToast.headline}
          </div>
        )}
      </div>

      {/* DESKTOP INLINE OUTCOME TOAST */}
      {(inlineToast || match.lastResolution) && (
        <div
          className={`match-inline-toast landscape-hide-short border px-3 sm:px-4 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 font-mono text-[10px] sm:text-xs transition-colors ${
            inlineToast
              ? "border-amber-300 bg-amber-400/15 text-amber-100"
              : "border-manga-white/15 bg-pitch/90"
          }`}
        >
          <span className="text-ego-cyan font-bold">
            {(inlineToast ?? match.lastResolution)!.matchMinute}&apos;:{" "}
            {(inlineToast ?? match.lastResolution)!.headline}
          </span>
        </div>
      )}
      </div>

      {/* ZERO-SCROLL MOBILE LANDSCAPE BOTTOM ACTION DOCK (replaces bulky skills/pass/defender scroll panels!) */}
      <div className="match-mob-dock hidden items-center justify-between gap-1.5 border border-ego-cyan/35 bg-[#060912]/95 px-2 py-1 font-mono shrink-0">
        {!match.isFinished ? (
          isAttack && carrierActor ? (
            match.isKickoffPass ? (
              <>
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-7 h-7 rounded-full border border-emerald-400 overflow-hidden bg-pitch shrink-0">
                    {carrierActor.card.cutoutImage || carrierActor.card.thumbImage ? (
                      <img
                        src={carrierActor.card.cutoutImage || carrierActor.card.thumbImage}
                        alt={carrierActor.card.shortName}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : null}
                  </div>
                  <span className="font-impact text-base text-manga-white uppercase leading-none truncate">
                    {carrierActor.card.shortName}
                  </span>
                  <span className="px-1.5 py-0.5 bg-emerald-400/20 border border-emerald-400/60 text-emerald-300 text-[9px] font-black uppercase">
                    KICKOFF
                  </span>
                </div>
                <span className="px-2.5 py-1 bg-emerald-400/15 border border-emerald-400/70 text-emerald-200 text-[10px] font-black uppercase tracking-wider">
                  ⚽ TAP GLOWING MF
                </span>
              </>
            ) : (
              <>
                {/* Left: Ball Carrier + Zone + Chain/Bonus Micro-Pills */}
                <div className="flex items-center gap-1.5 min-w-0 shrink">
                  <div className="w-7 h-7 rounded-full border border-emerald-400 overflow-hidden bg-pitch shrink-0">
                    {carrierActor.card.cutoutImage || carrierActor.card.thumbImage ? (
                      <img
                        src={carrierActor.card.cutoutImage || carrierActor.card.thumbImage}
                        alt={carrierActor.card.shortName}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : null}
                  </div>
                  <span className="font-impact text-base text-manga-white uppercase leading-none truncate max-w-[72px]">
                    {carrierActor.card.shortName}
                  </span>
                  <span
                    className={`px-1.5 py-[1px] text-[8.5px] font-black uppercase shrink-0 ${
                      carrierPaInfo?.zone === "INSIDE_PA"
                        ? "bg-emerald-400 text-pitch"
                        : carrierPaInfo?.zone === "EDGE_PA"
                        ? "bg-amber-400 text-pitch"
                        : carrierPaInfo?.zone === "MIDFIELD"
                        ? "bg-orange-500/30 border border-orange-400 text-orange-200"
                        : "bg-rose-500/30 border border-rose-400 text-rose-200"
                    }`}
                  >
                    {compactZoneLabel}
                  </span>
                  {carrierStrikerPaMult > 1 && (
                    <span className="px-1 py-[1px] bg-amber-400 text-pitch text-[8px] font-black uppercase shrink-0">
                      ×{carrierStrikerPaMult.toFixed(2)}
                    </span>
                  )}
                  {onlyGkInRivalPa && carrierPaInfo?.isNearPa && (
                    <span className="px-1 py-[1px] bg-emerald-400 text-pitch text-[8px] font-black uppercase shrink-0">
                      1v1
                    </span>
                  )}
                  {(match.counterBonusPct > 0 || match.dribbleBonusPct > 0) && (
                    <span className="px-1 py-[1px] bg-emerald-400/20 border border-emerald-400/60 text-emerald-300 text-[8px] font-black uppercase shrink-0">
                      +{Math.round((match.counterBonusPct + match.dribbleBonusPct) * 100)}%
                    </span>
                  )}
                  {match.activeChain && (
                    <button
                      type="button"
                      onClick={() =>
                        setMatch((prev) => (prev ? endAttackChain(prev) : prev))
                      }
                      title="End Ult Chain"
                      className="inline-flex items-center gap-0.5 px-1.5 py-[1px] bg-amber-400 text-pitch text-[8.5px] font-black uppercase shrink-0"
                    >
                      <span>
                        ⚡{chainSteps.length}/{MAX_CHAIN_ULTS} +
                        {Math.round(match.activeChain.chainBonusPct * 100)}%
                      </span>
                      <span>×</span>
                    </button>
                  )}
                </div>

                {/* Right: All Normal + Signature Attack Ults in ONE Zero-Scroll Row */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={isInputLocked}
                    onClick={() => {
                      setArmedPassUltId(null);
                      setPassMode((v) => !v);
                    }}
                    className={`h-[32px] px-2 border text-[9.5px] font-black uppercase transition-colors inline-flex items-center gap-1 shrink-0 ${
                      passMode && !armedPassUltId
                        ? "bg-emerald-400 text-pitch border-emerald-300"
                        : "border-emerald-400/65 text-emerald-300 bg-emerald-400/10"
                    }`}
                  >
                    <IconPass className="w-3 h-3 shrink-0" />
                    <span>{passMode && !armedPassUltId ? "CANCEL" : "PASS"}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isInputLocked}
                    onClick={() => executeDribble(null)}
                    className={`h-[32px] px-2 border text-[9.5px] font-black uppercase transition-colors inline-flex items-center gap-1 shrink-0 ${
                      dribbleEval?.threatLevel === "HEAVY"
                        ? "border-rose-400/80 text-rose-300 bg-rose-500/10"
                        : dribbleEval?.threatLevel === "GUARDED"
                        ? "border-amber-400/75 text-amber-300 bg-amber-400/10"
                        : "border-sky-400/70 text-sky-300 bg-sky-400/10"
                    }`}
                  >
                    <IconDribble className="w-3 h-3 shrink-0" />
                    <span>
                      DRB{dribbleEval ? ` ${dribbleEval.normalSuccessPct}%` : ""}
                    </span>
                    {dribbleEval?.ultDefenseSkill && (
                      <IconShield className="w-3 h-3 text-rose-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isInputLocked}
                    onClick={() => executeShoot(null)}
                    className={`h-[32px] px-2 border text-[9.5px] font-black uppercase transition-colors inline-flex items-center gap-1 shrink-0 ${
                      carrierPaInfo?.isNearPa
                        ? "border-ego-cyan bg-ego-cyan/20 text-ego-cyan"
                        : "border-manga-white/25 text-manga-white/70 bg-pitch"
                    }`}
                  >
                    <IconTarget className="w-3 h-3 shrink-0" />
                    <span>
                      SHOT {Math.round((carrierPaInfo?.distanceMult ?? 0.5) * 100)}%
                    </span>
                  </button>

                  {carrierAttackUlts.length > 0 && (
                    <span
                      aria-hidden="true"
                      className="w-[1px] h-5 bg-manga-white/20 mx-0.5 shrink-0"
                    />
                  )}

                  {carrierAttackUlts.map((ult, uIdx) => {
                    const unused = isUltAvailableThisHalf(
                      match,
                      "HOME",
                      carrierActor.slotIndex,
                      ult.id
                    );
                    const canUse = unused && canChainMoreUlts && !isInputLocked;
                    const isArmedPass = armedPassUltId === ult.id;
                    const chainBoost = match.activeChain?.chainBonusPct ?? 0;
                    const rawUltPower = computeUltActionPower(
                      carrierActor,
                      ult,
                      chainBoost + match.dribbleBonusPct + match.counterBonusPct
                    );
                    const effectivePower =
                      ult.category === "SHOOT"
                        ? Math.round(
                            rawUltPower *
                              (carrierPaInfo?.distanceMult ?? 0.5) *
                              carrierStrikerPaMult
                          )
                        : rawUltPower;
                    const duplicateCat =
                      carrierAttackUlts.filter((x) => x.category === ult.category)
                        .length > 1;
                    const catShort =
                      ult.category === "DRIBBLE"
                        ? "DRB"
                        : ult.category === "SHOOT"
                        ? "SHOOT"
                        : "PASS";
                    const ultBtnColors =
                      ult.category === "SHOOT"
                        ? "border-amber-400 bg-amber-400/20 text-amber-200"
                        : ult.category === "PASS"
                        ? "border-purple-400 bg-purple-400/20 text-purple-200"
                        : "border-emerald-400 bg-emerald-400/20 text-emerald-200";

                    return (
                      <button
                        key={`mob-${ult.id}`}
                        type="button"
                        disabled={!canUse}
                        title={ult.name}
                        onClick={() => {
                          if (!canUse) return;
                          if (ult.category === "PASS") {
                            setPassMode(true);
                            setArmedPassUltId((prev) => {
                              const next = prev === ult.id ? null : ult.id;
                              if (next) {
                                arenaAudio.ensureUnlocked();
                                arenaAudio.playUltArm();
                              }
                              return next;
                            });
                          } else if (ult.category === "DRIBBLE") {
                            executeDribble(ult.id);
                          } else if (ult.category === "SHOOT") {
                            executeShoot(ult.id);
                          }
                        }}
                        className={`h-[32px] px-2 border text-[9.5px] font-black uppercase transition-all inline-flex items-center gap-1 shrink-0 ${
                          isArmedPass
                            ? "border-amber-300 bg-amber-400 text-pitch shadow-[0_0_16px_rgba(245,196,81,0.75)] animate-pulse"
                            : canUse
                            ? ultBtnColors
                            : "border-manga-white/15 bg-pitch/60 text-manga-white/35 cursor-not-allowed"
                        }`}
                      >
                        <IconBolt className="w-3 h-3 shrink-0" />
                        <span>
                          {isArmedPass
                            ? "PICK TARGET"
                            : `${catShort}${duplicateCat ? ` ${uIdx + 1}` : ""}`}
                        </span>
                        <span className="font-impact text-sm leading-none text-manga-white">
                          {unused ? effectivePower : "USED"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )
          ) : match.incomingThreat?.isKickoffPass ? (
            <>
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-emerald-300 min-w-0 truncate">
                <span>RIVAL KICKOFF</span>
                <span className="text-manga-white">
                  {match.incomingThreat.card.shortName} &rarr;{" "}
                  {match.incomingThreat.targetShortName}
                </span>
              </div>
              <button
                type="button"
                disabled={isInputLocked}
                onClick={() => executeDefense([0], null, false)}
                className="manga-cut-badge h-[32px] px-4 bg-ego-cyan text-pitch text-[10px] font-black uppercase tracking-wider shrink-0"
              >
                PLAY &rarr;
              </button>
            </>
          ) : (
            <>
              {/* DEFENSE DOCK LEFT: Rival Threat Power + Selected Defender Chips (Tap Pitch to Pick!) */}
              <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                {match.incomingThreat && (
                  <div
                    className={`inline-flex items-center gap-1 px-1.5 h-[30px] border text-[9px] font-black uppercase shrink-0 ${
                      match.incomingThreat.intent === "SHOOT"
                        ? "border-rose-500 bg-rose-500/20 text-rose-200"
                        : "border-amber-400/70 bg-amber-400/15 text-amber-200"
                    }`}
                  >
                    {match.incomingThreat.intent === "PASS" ? (
                      <IconPass className="w-3 h-3 shrink-0" />
                    ) : match.incomingThreat.intent === "DRIBBLE" ? (
                      <IconDribble className="w-3 h-3 shrink-0" />
                    ) : (
                      <IconTarget className="w-3 h-3 shrink-0" />
                    )}
                    <span>{match.incomingThreat.threatAttackPower}</span>
                    {match.incomingThreat.suppressesDefense && (
                      <IconBolt className="w-3 h-3 text-rose-400 shrink-0" />
                    )}
                  </div>
                )}

                <div className="flex items-center gap-1 min-w-0 overflow-hidden">
                  {liveEval && liveEval.entries.length > 0 ? (
                    liveEval.entries.map((entry, idx) => (
                      <button
                        key={`mob-def-${entry.actor.slotIndex}`}
                        type="button"
                        onClick={() => togglePlayerSelection(entry.actor.slotIndex)}
                        className={`h-[30px] px-1.5 border inline-flex items-center gap-1 text-[9px] font-black uppercase shrink-0 ${
                          entry.usedUlt
                            ? "border-emerald-400 bg-emerald-400/20 text-manga-white"
                            : "border-slate-500 bg-slate-800/70 text-slate-200"
                        }`}
                      >
                        <span className="text-amber-300">#{idx + 1}</span>
                        <span className="max-w-[54px] truncate">
                          {entry.actor.card.shortName}
                        </span>
                        {entry.usedUlt && (
                          <IconBolt className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                        )}
                        <span className="text-manga-white/50">×</span>
                      </button>
                    ))
                  ) : (
                    <span className="text-[9.5px] font-bold uppercase text-manga-white/55 truncate">
                      TAP 1–3 ON PITCH
                    </span>
                  )}
                </div>
              </div>

              {/* DEFENSE DOCK RIGHT: Total DEF + Clear + Execute CTA */}
              <div className="flex items-center gap-1.5 shrink-0">
                {selectedSlots.length > 0 && (
                  <>
                    <div className="h-[30px] px-2 border border-manga-white/20 bg-pitch inline-flex items-baseline gap-1">
                      <span className="text-[8.5px] text-manga-white/55 font-bold">
                        DEF
                      </span>
                      <span
                        className={`font-impact text-lg leading-none ${
                          match.incomingThreat &&
                          (liveEval?.totalPower ?? 0) >=
                            match.incomingThreat.threatAttackPower
                            ? "text-emerald-300"
                            : "text-amber-300"
                        }`}
                      >
                        {liveEval?.totalPower ?? 0}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSlots([])}
                      aria-label="Clear selection"
                      className="h-[30px] w-[30px] border border-manga-white/20 text-manga-white/65 hover:border-rose-400 hover:text-rose-300 inline-flex items-center justify-center shrink-0"
                    >
                      <IconClose className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={selectedSlots.length === 0 || isInputLocked}
                  onClick={() => executeDefense()}
                  className={`manga-cut-badge h-[32px] px-3.5 text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap shrink-0 ${
                    selectedSlots.length === 0 || isInputLocked
                      ? "bg-manga-white/10 text-manga-white/35 cursor-not-allowed"
                      : (liveEval?.ultEntries.length ?? 0) > 0
                      ? "bg-emerald-400 text-pitch shadow-[0_0_16px_rgba(52,211,153,0.5)]"
                      : "bg-ego-cyan text-pitch"
                  }`}
                >
                  {selectedSlots.length === 0
                    ? "DEFEND"
                    : (liveEval?.ultEntries.length ?? 0) > 0
                    ? match.incomingThreat?.intent === "PASS"
                      ? "ULT INTERCEPT →"
                      : match.incomingThreat?.intent === "DRIBBLE"
                      ? "ULT TACKLE →"
                      : "ULT BLOCK →"
                    : match.incomingThreat?.intent === "PASS"
                    ? "INTERCEPT →"
                    : match.incomingThreat?.intent === "DRIBBLE"
                    ? "TACKLE →"
                    : "BLOCK →"}
                </button>
              </div>
            </>
          )
        ) : (
          /* POST-MATCH COMPACT BAR ON MOBILE LANDSCAPE */
          <>
            <span className="font-impact text-lg uppercase text-ego-cyan">
              FT {match.homeScore} — {match.awayScore}
            </span>
            <div className="flex items-center gap-1.5">
              {endModalDismissed && (
                <button
                  type="button"
                  onClick={() => setEndModalDismissed(false)}
                  className="h-[30px] px-2.5 border border-amber-400/70 text-amber-300 text-[9.5px] font-bold uppercase"
                >
                  RESULT
                </button>
              )}
              <button
                type="button"
                onClick={() => startStage(match.stage)}
                className="manga-cut-badge h-[30px] px-3 bg-ego-cyan text-pitch text-[9.5px] font-black uppercase"
              >
                REMATCH
              </button>
              <button
                type="button"
                onClick={exitMatch}
                className="h-[30px] px-2.5 border border-manga-white/25 text-manga-white text-[9.5px] font-bold uppercase"
              >
                {exitShortLabel ?? "EXIT"}
              </button>
            </div>
          </>
        )}
      </div>

      {/* DESKTOP TACTICAL COMMAND CONSOLE (hidden on mobile landscape where direct-pitch + mobile dock is active) */}
      <div className="match-console-col">
      {!match.isFinished ? (
        isAttack && carrierActor ? (
          /* ================= ATTACK COMMAND CONSOLE (PA RANGE, PASS/DRIBBLE/SHOOT & 3-ULT CHAIN) ================= */
          <div className="border border-manga-white/20 bg-pitch/95 p-4 space-y-3">
            {/* Extra-Time Final Attack Banner */}
            {match.extraTimeFinalAttack && (
              <div className="border-2 border-amber-300 bg-amber-400/20 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs shadow-[0_0_24px_rgba(245,196,81,0.35)]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 bg-amber-400 text-pitch font-black uppercase animate-pulse">
                    🔥 FINAL ATTACK
                  </span>
                </div>
              </div>
            )}

            {/* Active 3-Ult Chain Banner */}
            {match.activeChain && (
              <div className="border-2 border-amber-400 bg-amber-400/15 px-4 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 bg-amber-400 text-pitch font-black uppercase">
                    ⚡ {chainSteps.length}/{MAX_CHAIN_ULTS} CHAIN (+
                    {Math.round(match.activeChain.chainBonusPct * 100)}%)
                  </span>
                  <span className="text-amber-100 font-bold">
                    {chainSteps.map((s) => s.actor.card.shortName).join(" → ")}{" "}
                    → <strong className="text-ego-cyan">{carrierActor.card.shortName}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMatch((prev) => (prev ? endAttackChain(prev) : prev))}
                  className="px-2.5 py-1 border border-manga-white/30 text-[10px] uppercase text-manga-white/80 hover:border-rose-400 hover:text-rose-300"
                >
                  END
                </button>
              </div>
            )}

            {/* Ball Carrier Status + PA Distance Meter + Normal Actions */}
            <div className="border border-ego-cyan/40 bg-pitch/90 p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full border-2 border-emerald-400 overflow-hidden bg-pitch shrink-0">
                  {carrierActor.card.cutoutImage || carrierActor.card.thumbImage ? (
                    <img
                      src={carrierActor.card.cutoutImage || carrierActor.card.thumbImage}
                      alt={carrierActor.card.shortName}
                      className="w-full h-full object-cover object-top"
                    />
                  ) : null}
                </div>
                <div className="font-mono">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] text-emerald-300 font-bold uppercase tracking-widest">
                      ⚽
                    </span>
                    <span
                      className={`px-2 py-0.5 text-[9px] font-black uppercase ${
                        carrierPaInfo?.zone === "INSIDE_PA"
                          ? "bg-emerald-400 text-pitch"
                          : carrierPaInfo?.zone === "EDGE_PA"
                          ? "bg-amber-400 text-pitch"
                          : carrierPaInfo?.zone === "MIDFIELD"
                          ? "bg-orange-500/30 border border-orange-400 text-orange-200"
                          : "bg-rose-500/30 border border-rose-400 text-rose-200"
                      }`}
                    >
                      {carrierPaInfo?.label}
                    </span>
                    {carrierStrikerPaMult > 1 ? (
                      <span className="px-2 py-0.5 text-[9px] font-black uppercase bg-amber-400 text-pitch animate-pulse">
                        🔥 {carrierActor.slotLabel} ×{carrierStrikerPaMult.toFixed(2)}
                      </span>
                    ) : null}
                    {onlyGkInRivalPa && carrierPaInfo?.isNearPa && (
                      <span className="px-2 py-0.5 text-[9px] font-black uppercase bg-emerald-400 text-pitch">
                        ⚡ 1v1 VS GK
                      </span>
                    )}
                  </div>
                  <div className="font-impact text-2xl font-black uppercase text-manga-white leading-tight mt-0.5">
                    {carrierActor.card.name}{" "}
                    <span className="font-mono text-xs text-manga-white/55 font-normal">
                      ({carrierActor.card.rarity} · {carrierActor.slotLabel})
                    </span>
                  </div>
                </div>
              </div>

              {/* Normal Football Actions (locked during mandatory Kickoff Pass) */}
              {match.isKickoffPass ? (
                <div className="px-3.5 py-2 border border-emerald-400/75 bg-emerald-400/15 font-mono text-[11px] font-black uppercase tracking-wider text-emerald-300">
                  KICKOFF &rarr; MF
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isInputLocked}
                    onClick={() => {
                      setArmedPassUltId(null);
                      setPassMode((v) => !v);
                    }}
                    className={`min-h-[44px] sm:min-h-0 px-3.5 py-2 border font-mono text-[11px] font-bold uppercase transition-colors inline-flex items-center gap-1.5 ${
                      passMode && !armedPassUltId
                        ? "bg-emerald-400 text-pitch border-emerald-300"
                        : "border-emerald-400/70 text-emerald-300 hover:bg-emerald-400/15"
                    }`}
                  >
                    <IconPass className="w-3.5 h-3.5" />
                    <span>
                      {passMode && !armedPassUltId
                        ? "CANCEL"
                        : `PASS ${PASS_DRIBBLE_MINUTES}'`}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isInputLocked}
                    onClick={() => executeDribble(null)}
                    className={`min-h-[44px] sm:min-h-0 px-3.5 py-2 border font-mono text-[11px] font-bold uppercase transition-colors inline-flex items-center gap-1.5 ${
                      dribbleEval?.threatLevel === "HEAVY"
                        ? "border-rose-400/80 text-rose-300 hover:bg-rose-500/15"
                        : dribbleEval?.threatLevel === "GUARDED"
                        ? "border-amber-400/75 text-amber-300 hover:bg-amber-400/15"
                        : "border-sky-400/70 text-sky-300 hover:bg-sky-400/15"
                    }`}
                  >
                    <IconDribble className="w-3.5 h-3.5" />
                    <span>
                      DRIBBLE {PASS_DRIBBLE_MINUTES}&apos;
                      {dribbleEval ? ` · ${dribbleEval.normalSuccessPct}%` : ""}
                    </span>
                    {dribbleEval?.ultDefenseSkill && (
                      <IconShield className="w-3.5 h-3.5 text-rose-400" />
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isInputLocked}
                    onClick={() => executeShoot(null)}
                    className={`min-h-[44px] sm:min-h-0 px-3.5 py-2 border font-mono text-[11px] font-bold uppercase transition-colors inline-flex items-center gap-1.5 ${
                      carrierPaInfo?.isNearPa
                        ? "border-ego-cyan bg-ego-cyan/20 text-ego-cyan hover:bg-ego-cyan hover:text-pitch"
                        : "border-manga-white/25 text-manga-white/65 hover:border-rose-400 hover:text-rose-300"
                    }`}
                  >
                    <IconTarget className="w-3.5 h-3.5" />
                    <span>SHOT {Math.round((carrierPaInfo?.distanceMult ?? 0.5) * 100)}%</span>
                  </button>
                </div>
              )}
            </div>

            {/* Ball Carrier's Signature Ults (disabled/hidden during mandatory 100% Kickoff Pass!) */}
            {!match.isKickoffPass && (
            <div className="match-console-grid-1 grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {carrierActor.card.ults.map((ult) => {
                const unused = isUltAvailableThisHalf(
                  match,
                  "HOME",
                  carrierActor.slotIndex,
                  ult.id
                );
                const isAttackCategory = ult.category !== "DEFENSE";
                const canUse =
                  unused &&
                  isAttackCategory &&
                  canChainMoreUlts &&
                  !isInputLocked;
                const isArmedPass = armedPassUltId === ult.id;
                const chainBoost = match.activeChain?.chainBonusPct ?? 0;
                const rawUltPower = computeUltActionPower(
                  carrierActor,
                  ult,
                  chainBoost + match.dribbleBonusPct + match.counterBonusPct
                );
                const effectivePower =
                  ult.category === "SHOOT"
                    ? Math.round(
                        rawUltPower *
                          (carrierPaInfo?.distanceMult ?? 0.5) *
                          carrierStrikerPaMult
                      )
                    : rawUltPower;

                const catColors =
                  ult.category === "SHOOT"
                    ? "border-amber-400/80 bg-amber-400/10 text-amber-300"
                    : ult.category === "PASS"
                    ? "border-purple-400/80 bg-purple-400/10 text-purple-300"
                    : ult.category === "DRIBBLE"
                    ? "border-emerald-400/80 bg-emerald-400/10 text-emerald-300"
                    : "border-slate-600/60 bg-slate-900/40 text-slate-400";

                return (
                  <button
                    key={ult.id}
                    type="button"
                    disabled={!canUse}
                    onClick={() => {
                      if (!canUse) return;
                      if (ult.category === "PASS") {
                        setPassMode(true);
                        setArmedPassUltId((prev) => {
                          const next = prev === ult.id ? null : ult.id;
                          if (next) {
                            arenaAudio.ensureUnlocked();
                            arenaAudio.playUltArm();
                          }
                          return next;
                        });
                      } else if (ult.category === "DRIBBLE") {
                        executeDribble(ult.id);
                      } else if (ult.category === "SHOOT") {
                        executeShoot(ult.id);
                      }
                    }}
                    className={`border-2 p-3 text-left transition-all font-mono flex items-center justify-between gap-3 ${
                      isArmedPass
                        ? "border-amber-300 bg-amber-400/25 shadow-[0_0_24px_rgba(245,196,81,0.5)] cursor-pointer"
                        : canUse
                        ? `${catColors} hover:scale-[1.01] cursor-pointer`
                        : "border-manga-white/10 bg-pitch/60 opacity-45 cursor-not-allowed"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[9.5px] font-black uppercase tracking-wider">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-pitch border border-current">
                          <IconBolt className="w-3 h-3" />
                          {ult.category}
                        </span>
                        <span>x{ult.multiplier.toFixed(2)}</span>
                        {!unused && (
                          <span className="px-1.5 py-0.5 bg-rose-500/25 text-rose-300">
                            USED
                          </span>
                        )}
                        {unused && !isAttackCategory && (
                          <span className="text-slate-400">DEF ONLY</span>
                        )}
                        {unused && ult.category === "SHOOT" && !carrierPaInfo?.isNearPa && (
                          <span className="text-rose-300">FAR</span>
                        )}
                        {isArmedPass && (
                          <span className="text-amber-200 animate-pulse">
                            PICK TARGET &darr;
                          </span>
                        )}
                      </div>
                      <div className="font-impact text-xl text-manga-white uppercase tracking-wide mt-0.5 truncate">
                        {ult.name}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-impact text-3xl text-manga-white leading-none">
                        {effectivePower}
                      </div>
                      <div className="text-[9px] text-manga-white/55 uppercase">
                        PWR
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            )}

            {/* Pass Target Selector Strip (during mandatory Kickoff, ONLY own Midfielders are selectable!) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em]">
                <span
                  className={
                    match.isKickoffPass
                      ? "text-emerald-300 font-bold"
                      : armedPassUltId
                      ? "text-amber-300 font-bold"
                      : passMode
                      ? "text-emerald-300 font-bold"
                      : "text-manga-white/60"
                  }
                >
                  {match.isKickoffPass
                    ? "⚽ KICKOFF → MF"
                    : armedPassUltId
                    ? "⚡ PASS ULT TARGET"
                    : "PASS"}
                </span>
              </div>

              <div className="match-console-grid-2 grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[...passTargets]
                  .filter((pt) => !match.isKickoffPass || Boolean(pt.isKickoffTarget))
                  .sort((a, b) => {
                    if (Boolean(a.isKickoffTarget) !== Boolean(b.isKickoffTarget)) {
                      return a.isKickoffTarget ? -1 : 1;
                    }
                    const scoreA =
                      (a.paInfo.isNearPa ? 35 : 0) +
                      (armedPassUltId ? a.ultSuccessPct : a.normalSuccessPct);
                    const scoreB =
                      (b.paInfo.isNearPa ? 35 : 0) +
                      (armedPassUltId ? b.ultSuccessPct : b.normalSuccessPct);
                    return scoreB - scoreA;
                  })
                  .map((pt) => {
                    const pct = armedPassUltId ? pt.ultSuccessPct : pt.normalSuccessPct;
                    const readyUlts = getAvailableUltsForActor(match, pt.targetActor, [
                      "SHOOT",
                      "PASS",
                      "DRIBBLE",
                    ]);
                    return (
                      <button
                        key={`pt-${pt.targetSlot}`}
                        type="button"
                        disabled={isInputLocked}
                        onClick={() => executePass(pt.targetSlot, armedPassUltId)}
                        className={`border p-2 text-left font-mono transition-all cursor-pointer ${
                          armedPassUltId
                            ? "border-amber-400/75 bg-amber-400/10 hover:bg-amber-400/20"
                            : pt.threatLevel === "OPEN"
                            ? "border-emerald-400/50 bg-emerald-400/5 hover:border-emerald-300"
                            : pt.threatLevel === "GUARDED"
                            ? "border-amber-400/40 bg-pitch hover:border-amber-300"
                            : "border-rose-500/45 bg-rose-500/5 hover:border-rose-400"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-impact text-base text-manga-white truncate">
                            {pt.targetActor.card.shortName}
                          </span>
                          <span
                            className={`text-[9px] font-black px-1 ${
                              pt.threatLevel === "OPEN" || armedPassUltId
                                ? "bg-emerald-400 text-pitch"
                                : pt.threatLevel === "GUARDED"
                                ? "bg-amber-400 text-pitch"
                                : "bg-rose-500 text-manga-white"
                            }`}
                          >
                            {pct}%
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 mt-1 text-[8.5px]">
                          <span className="text-manga-white/65">
                            <span
                              className={
                                pt.distanceLabel === "LONG"
                                  ? "text-rose-300 font-bold"
                                  : pt.distanceLabel === "MID"
                                  ? "text-amber-300"
                                  : "text-emerald-300"
                              }
                            >
                              {pt.distanceLabel}
                            </span>{" "}
                            ·{" "}
                            {pt.nearbyDefenders.length === 0
                              ? "OPEN"
                              : `${pt.nearbyDefenders.length} MARKER${
                                  pt.nearbyDefenders.length === 1 ? "" : "S"
                                }`}
                          </span>
                          {pt.paInfo.isNearPa && (
                            <span className="text-emerald-300 font-bold">★PA</span>
                          )}
                        </div>
                        {readyUlts.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {readyUlts.map((ru) => (
                              <span
                                key={ru.id}
                                className="px-1 py-[0.5px] bg-ego-cyan/20 border border-ego-cyan/50 text-ego-cyan text-[7.5px] font-bold uppercase"
                              >
                                {ru.category} ULT
                              </span>
                            ))}
                          </div>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          </div>
        ) : match.incomingThreat?.isKickoffPass ? (
          /* ================= MANDATORY RIVAL KICKOFF PASS (100% SAFE — ZERO ULT SPENT) ================= */
          <div className="border border-emerald-400/50 bg-pitch/95 p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="font-mono space-y-1">
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-emerald-300">
                RIVAL KICKOFF
              </div>
              <div className="text-xs text-manga-white/80">
                <strong className="text-manga-white">
                  {match.incomingThreat.card.shortName}
                </strong>{" "}
                &rarr;{" "}
                <strong className="text-rose-300">
                  {match.incomingThreat.targetShortName}
                </strong>
              </div>
            </div>
            <button
              type="button"
              disabled={isInputLocked}
              onClick={() => executeDefense([0], null, false)}
              className="manga-cut-badge px-6 py-2.5 bg-ego-cyan text-pitch font-mono text-xs font-black uppercase tracking-[0.18em] hover:bg-manga-white shadow-[0_0_20px_rgba(0,209,255,0.45)]"
            >
              PLAY KICKOFF &rarr;
            </button>
          </div>
        ) : (
          /* ================= DEFENSE COMMAND CONSOLE (1–3 DEFENDERS + ONCE-PER-HALF DEFENSE ULTS) ================= */
          <div className="border border-manga-white/20 bg-pitch/95 p-4 space-y-3">
            {match.extraTimeFinalAttack && (
              <div className="border-2 border-rose-400 bg-rose-500/20 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 bg-rose-500 text-manga-white font-black uppercase animate-pulse">
                    ⚠️ FINAL ATTACK
                  </span>
                </div>
              </div>
            )}
            <div className="border border-rose-500/40 bg-pitch/90 p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.18em] text-amber-300 font-bold mr-1">
                  <IconShield className="w-3.5 h-3.5" />
                  DEF ({selectedSlots.length}/{MAX_COMBO_SIZE})
                </span>

                {liveEval && liveEval.entries.length > 0 ? (
                  liveEval.entries.map((entry, idx) => (
                    <button
                      key={entry.actor.slotIndex}
                      type="button"
                      onClick={() => togglePlayerSelection(entry.actor.slotIndex)}
                      className={`px-2.5 py-1 border flex items-center gap-1.5 uppercase text-[10px] font-bold transition-colors ${
                        entry.usedUlt
                          ? "border-emerald-400/80 bg-emerald-400/15 text-manga-white hover:border-rose-400"
                          : "border-slate-500/70 bg-slate-800/50 text-slate-300 hover:border-rose-400"
                      }`}
                    >
                      <span className="text-amber-300">#{idx + 1}</span>
                      <span>{entry.actor.card.shortName}</span>
                      <span
                        className={`text-[8px] px-1 ${
                          entry.usedUlt
                            ? "bg-emerald-400 text-pitch"
                            : "bg-slate-600 text-slate-100"
                        }`}
                      >
                        {entry.usedUlt
                          ? "ULT"
                          : entry.ultStatus === "USED_HALF"
                          ? "USED"
                          : "NRM"}
                      </span>
                      <span className="text-manga-white/50">×</span>
                    </button>
                  ))
                ) : (
                  <span className="text-manga-white/50 text-[11px] uppercase">
                    PICK 1–3
                  </span>
                )}
              </div>

              <div className="match-defense-actions flex items-center gap-2">
                {selectedSlots.length > 0 && (
                  <>
                    <div className="px-3 py-1.5 border border-manga-white/20 bg-pitch font-mono text-xs flex items-baseline gap-2">
                      <span className="text-[10px] text-manga-white/55">
                        DEF
                        {liveEval && liveEval.defenseComboMult < 1
                          ? ` ×${liveEval.defenseComboMult.toFixed(2)}`
                          : ""}
                      </span>
                      <span className="font-impact text-2xl leading-none text-emerald-300">
                        {liveEval?.totalPower ?? 0}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedSlots([])}
                      aria-label="Clear selection"
                      title="Clear"
                      className="p-2 border border-manga-white/20 text-manga-white/60 hover:text-rose-300 hover:border-rose-400"
                    >
                      <IconClose className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={selectedSlots.length === 0 || isInputLocked}
                  onClick={() => executeDefense()}
                  className={`manga-cut-badge px-5 py-2 font-mono text-xs font-bold uppercase tracking-[0.16em] transition-all whitespace-nowrap ${
                    selectedSlots.length === 0 || isInputLocked
                      ? "bg-manga-white/10 text-manga-white/35 cursor-not-allowed"
                      : (liveEval?.ultEntries.length ?? 0) > 0
                      ? "bg-emerald-400 text-pitch hover:bg-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.5)]"
                      : "bg-ego-cyan text-pitch hover:bg-manga-white"
                  }`}
                >
                  {selectedSlots.length === 0
                    ? "DEFEND"
                    : (liveEval?.ultEntries.length ?? 0) > 0
                    ? match.incomingThreat?.intent === "PASS"
                      ? "ULT INTERCEPT →"
                      : match.incomingThreat?.intent === "DRIBBLE"
                      ? "ULT TACKLE →"
                      : "ULT BLOCK →"
                    : match.incomingThreat?.intent === "PASS"
                    ? "INTERCEPT →"
                    : match.incomingThreat?.intent === "DRIBBLE"
                    ? "TACKLE →"
                    : "BLOCK →"}
                </button>
              </div>
            </div>

            {/* Defender Pick Grid */}
            <div className="match-console-grid-2 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {dockOptions.map((opt) => {
                const { actor } = opt;
                const order = selectedSlots.indexOf(actor.slotIndex);
                const isSelected = order !== -1;
                const isExhausted = Boolean(opt.isExhaustedDefender);
                const isOutOfRange = !opt.isAvailable && !isExhausted;
                const disabled = isInputLocked || isExhausted || isOutOfRange;

                return (
                  <button
                    key={actor.slotIndex}
                    type="button"
                    disabled={disabled}
                    onClick={() => togglePlayerSelection(actor.slotIndex)}
                    className={`defender-card relative border p-2 text-left transition-all flex flex-col justify-between gap-1.5 ${
                      disabled
                        ? "border-manga-white/10 bg-pitch/50 opacity-40 cursor-not-allowed"
                        : isSelected
                        ? "border-emerald-300 bg-emerald-400/15 -translate-y-1 shadow-[0_0_16px_rgba(52,211,153,0.45)] cursor-pointer"
                        : "border-manga-white/20 bg-pitch hover:border-emerald-400 hover:-translate-y-0.5 cursor-pointer"
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute -top-2 right-1 px-1.5 py-[1px] bg-emerald-400 text-pitch font-mono text-[8px] font-black uppercase">
                        #{order + 1}
                      </span>
                    )}
                    {isExhausted ? (
                      <span className="absolute -top-2 left-1 px-1.5 py-[1px] bg-slate-700 text-slate-200 font-mono text-[7.5px] font-black uppercase">
                        BEAT
                      </span>
                    ) : isOutOfRange ? (
                      <span className="absolute -top-2 left-1 px-1.5 py-[1px] bg-slate-700 text-slate-300 font-mono text-[7px] font-black uppercase">
                        FAR
                      </span>
                    ) : opt.isNearBall ? (
                      <span className="absolute -top-2 left-1 px-1.5 py-[1px] bg-amber-300 text-pitch font-mono text-[7.5px] font-black uppercase">
                        ⚡ {opt.proximityMult && opt.proximityMult >= 1.18 ? "+20%" : "+10%"}
                      </span>
                    ) : opt.proximityMult && opt.proximityMult < 0.85 ? (
                      <span className="absolute -top-2 left-1 px-1 py-[1px] bg-slate-700 text-slate-300 font-mono text-[7px] uppercase">
                        -24%
                      </span>
                    ) : null}
                    <div className="flex items-center gap-1.5">
                      <div
                        className="defender-card-portrait w-8 h-8 rounded-full border overflow-hidden shrink-0 bg-pitch flex items-center justify-center"
                        style={{
                          borderColor: opt.ultReady ? "#34D399" : "#475569",
                        }}
                      >
                        {actor.card.cutoutImage || actor.card.thumbImage ? (
                          <img
                            src={actor.card.cutoutImage || actor.card.thumbImage}
                            alt={actor.card.shortName}
                            className={`w-full h-full object-cover object-top ${
                              opt.ultReady ? "" : "opacity-70"
                            }`}
                          />
                        ) : (
                          <span className="font-impact text-[10px] text-ego-cyan">
                            {actor.slotLabel}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="defender-card-name font-impact text-base font-black uppercase leading-none truncate">
                          {actor.card.shortName}
                        </div>
                        <div className="defender-card-meta font-mono text-[8px] text-manga-white/55 uppercase">
                          {actor.card.bestPosition} // {actor.card.rarity}
                        </div>
                      </div>
                    </div>
                    <div>
                      <div
                        className="defender-card-ult font-mono text-[9px] truncate font-bold"
                        style={{ color: opt.ultReady ? "#34D399" : "#94A3B8" }}
                      >
                        {opt.ultName}
                      </div>
                      <div className="defender-card-footer flex items-center justify-between mt-0.5 font-mono text-[10px]">
                        <span
                          className={`text-[8px] font-bold px-1 uppercase ${
                            opt.ultStatus === "ULT"
                              ? "bg-emerald-400/20 text-emerald-300"
                              : opt.ultStatus === "USED_HALF"
                              ? "bg-amber-400/20 text-amber-300"
                              : "bg-slate-700/60 text-slate-300"
                          }`}
                        >
                          {opt.ultStatus === "ULT"
                            ? `ULT ×${opt.availableUlts.length}`
                            : opt.ultStatus === "USED_HALF"
                            ? "USED"
                            : "NRM"}
                        </span>
                        <span
                          className={`font-impact text-xl leading-none ${
                            opt.ultReady ? "text-emerald-300" : "text-slate-300"
                          }`}
                        >
                          {opt.projectedPower}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )
      ) : (
        /* POST-MATCH REAL-MATCH FULL TIME SCOREBOARD */
        <div className="border-2 border-ego-cyan bg-pitch/95 p-6 md:p-8 space-y-5">
          {/* Score Header */}
          <div className="text-center space-y-1">
            <div className="font-mono text-[10px] tracking-[0.26em] uppercase text-amber-300 font-bold">
              FT · 90&apos; // {match.stage.name}
            </div>
            <h2
              className={`font-impact text-3xl md:text-4xl font-black uppercase tracking-wide ${
                claimedReward?.result === "WIN"
                  ? "text-emerald-300"
                  : claimedReward?.result === "DRAW"
                  ? "text-amber-300"
                  : "text-rose-400"
              }`}
            >
              {claimedReward?.result === "WIN"
                ? "WIN"
                : claimedReward?.result === "DRAW"
                ? "DRAW"
                : "LOSS"}
            </h2>
          </div>

          {/* Football Match Score & Scorers Columns */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start border-y border-manga-white/15 py-5">
            {/* Home Team & Scorers */}
            <div className="text-center md:text-right space-y-2">
              <div className="font-mono text-[11px] font-bold tracking-[0.18em] text-ego-cyan uppercase">
                BLUE LOCK XI
              </div>
              {homeGoals.length > 0 ? (
                <ul className="space-y-1 font-mono text-xs text-manga-white">
                  {homeGoals.map((g, idx) => (
                    <li key={`ft-h-${idx}`}>
                      <span>{g.scorerShortName}</span>{" "}
                      <span className="text-amber-300 font-bold">
                        {g.minute}&apos;
                      </span>{" "}
                      <span aria-hidden="true">⚽</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="font-mono text-[11px] text-manga-white/35">—</div>
              )}
            </div>

            {/* Center Scoreline */}
            <div className="flex items-center justify-center gap-3 font-impact text-6xl md:text-7xl font-black tracking-wider leading-none self-center">
              <span className="text-ego-cyan">{match.homeScore}</span>
              <span className="text-manga-white/30 text-5xl">-</span>
              <span className="text-rose-400">{match.awayScore}</span>
            </div>

            {/* Away Team & Scorers */}
            <div className="text-center md:text-left space-y-2">
              <div className="font-mono text-[11px] font-bold tracking-[0.18em] text-rose-400 uppercase">
                {match.stage.name}
              </div>
              {awayGoals.length > 0 ? (
                <ul className="space-y-1 font-mono text-xs text-rose-100">
                  {awayGoals.map((g, idx) => (
                    <li key={`ft-a-${idx}`}>
                      <span aria-hidden="true">⚽</span>{" "}
                      <span className="text-amber-300 font-bold">
                        {g.minute}&apos;
                      </span>{" "}
                      <span>{g.scorerShortName}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="font-mono text-[11px] text-manga-white/35">—</div>
              )}
            </div>
          </div>

          {/* Story Victory Manga Line (only shown on Story Mode win) */}
          {storyContext && claimedReward?.result === "WIN" && (
            <div
              className="max-w-xl mx-auto border-l-4 border border-manga-white/15 bg-pitch/85 p-3 font-mono text-xs text-left"
              style={{ borderLeftColor: storyContext.victoryQuote.accentColor }}
            >
              <div
                className="text-[10px] font-bold uppercase tracking-wider"
                style={{ color: storyContext.victoryQuote.accentColor }}
              >
                {storyContext.victoryQuote.speaker}{" "}
                <span className="text-manga-white/45">
                  // {storyContext.victoryQuote.role}
                </span>
              </div>
              <p className="mt-1 italic text-manga-white/90">
                &ldquo;{storyContext.victoryQuote.line}&rdquo;
              </p>
            </div>
          )}

          {/* Rewards Summary Strip */}
          {claimedReward && (
            <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-xs">
              <div className="px-4 py-2 border border-ego-cyan/45 bg-ego-cyan/10 flex items-center gap-2">
                <span className="text-ego-cyan font-bold">
                  +◆ {claimedReward.gems.toLocaleString()} EGO GEMS
                </span>
                {claimedReward.isFirstClear && (
                  <span className="px-1.5 py-0.5 bg-amber-400 text-pitch text-[9px] font-black uppercase">
                    1ST CLEAR
                  </span>
                )}
              </div>
              {pvpSettlement && (
                <div className="px-4 py-2 border border-emerald-400/50 bg-emerald-500/15 flex items-center gap-2">
                  <span className="text-emerald-300 font-bold">
                    PVP ELO {pvpSettlement.ratingDelta >= 0 ? `+${pvpSettlement.ratingDelta}` : pvpSettlement.ratingDelta} (NOW {pvpSettlement.newRating})
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            {endModalDismissed && (
              <button
                type="button"
                onClick={() => setEndModalDismissed(false)}
                className="px-5 py-2.5 border border-amber-400/70 text-amber-300 font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-400/15"
              >
                SHOW RESULT POPUP
              </button>
            )}
            {onPlayNextStory && claimedReward?.result === "WIN" && (
              <button
                type="button"
                onClick={onPlayNextStory}
                className="manga-cut-badge px-6 py-2.5 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300"
              >
                {nextButtonLabel ?? "NEXT CHAPTER"} &rarr;
              </button>
            )}
            <button
              type="button"
              onClick={() => startStage(match.stage)}
              className="manga-cut-badge px-6 py-2.5 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-manga-white"
            >
              REMATCH
            </button>
            <button
              type="button"
              onClick={exitMatch}
              className="px-5 py-2.5 border border-manga-white/25 font-mono text-xs uppercase tracking-wider hover:border-ego-cyan hover:text-ego-cyan"
            >
              {exitButtonLabel ?? (onExitToStory ? "STORY MAP" : "STAGE SELECT")}
            </button>
            <button
              type="button"
              onClick={() => {
                clearTimers();
                setMatch(null);
                onAuraOverride?.(null);
                onGoToScout();
              }}
              className="manga-cut-badge px-6 py-2.5 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300"
            >
              SCOUT &rarr;
            </button>
          </div>
        </div>
      )}
      </div>
      </div>

      {/* HALFTIME SUBSTITUTION MODAL (waits until Goal Celebration finishes!) */}
      {match.isHalftime && !activeCutIn && !goalCelebration && !isShotAnimating && (
        <div className="ovl-backdrop fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="ovl-dialog w-full max-w-4xl max-h-[94dvh] overflow-y-auto border-2 border-amber-400 bg-pitch p-5 md:p-6 space-y-4 shadow-[0_0_60px_rgba(245,196,81,0.35)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-manga-white/15 pb-3">
              <div>
                <div className="font-mono text-[10px] tracking-[0.22em] text-amber-300 uppercase">
                  HALF TIME // 45&apos; WHISTLE
                </div>
                <h2 className="font-impact text-3xl md:text-4xl font-black uppercase">
                  {match.homeScore} — {match.awayScore} // SUBS
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHtBenchIdx(null);
                  const resumed = resumeSecondHalf(match);
                  setMatch(resumed);
                  triggerKickoffIntro(2, resumed.phase);
                }}
                className="manga-cut-badge px-5 py-2.5 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-[0.18em] hover:bg-amber-300"
              >
                2ND HALF &rarr;
              </button>
            </div>

            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-amber-300 uppercase">
              <IconSwap className="w-3.5 h-3.5" />
              <span>
                {htBenchIdx !== null && match.benchActors[htBenchIdx]
                  ? `SWAP IN ${match.benchActors[htBenchIdx].card.shortName} → CLICK XI`
                  : "PICK SUB → CLICK XI"}
              </span>
            </div>

            {/* Backup Bench Players */}
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300 font-bold">
                BACKUP BENCH ({match.benchActors.length}) · SUBS MADE: {match.subsUsed}
              </div>
              {match.benchActors.length > 0 ? (
                <div className="match-console-grid-2 grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {match.benchActors.map((sub, bIdx) => {
                    const active = htBenchIdx === bIdx;
                    return (
                      <button
                        key={`ht-sub-${sub.card.id}-${bIdx}`}
                        type="button"
                        onClick={() =>
                          setHtBenchIdx((prev) => (prev === bIdx ? null : bIdx))
                        }
                        className={`border p-2 flex flex-col items-center gap-1 transition-all ${
                          active
                            ? "border-amber-300 bg-amber-400/20 scale-105"
                            : "border-manga-white/20 bg-pitch/80 hover:border-amber-300/70"
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          {sub.card.cutoutImage && (
                            <img
                              src={sub.card.cutoutImage}
                              alt={sub.card.shortName}
                              className="w-8 h-8 object-contain object-bottom"
                            />
                          )}
                          <div className="text-left leading-tight">
                            <div className="font-impact text-lg text-manga-white">
                              {sub.computed.ovr}
                            </div>
                            <div className="font-mono text-[8px] text-ego-cyan">
                              {sub.card.bestPosition}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono text-[9px] font-bold uppercase truncate w-full text-center">
                          {sub.card.shortName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="font-mono text-xs text-manga-white/45 border border-manga-white/15 p-3">
                  No backup players assigned. Add up to 5 backups in SQUAD XI!
                </div>
              )}
            </div>

            {/* Starting XI Targets */}
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-ego-cyan font-bold">
                CURRENT XI (CLICK TO SWAP OUT)
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2 max-h-56 overflow-y-auto">
                {match.homeActors.map((actor) => (
                  <button
                    key={`ht-xi-${actor.slotIndex}`}
                    type="button"
                    disabled={htBenchIdx === null}
                    onClick={() => {
                      if (htBenchIdx === null) return;
                      setMatch((prev) =>
                        prev
                          ? applyHalftimeSubstitution(
                              prev,
                              actor.slotIndex,
                              htBenchIdx,
                              state.ownedCards
                            )
                          : prev
                      );
                      setHtBenchIdx(null);
                      arenaAudio.playKick("normal");
                    }}
                    className={`border p-2 flex flex-col items-center gap-0.5 transition-all ${
                      htBenchIdx !== null
                        ? "border-ego-cyan/60 hover:bg-ego-cyan/15 hover:border-ego-cyan cursor-pointer"
                        : "border-manga-white/15 opacity-75 cursor-default"
                    }`}
                  >
                    <span className="font-mono text-[8px] text-ego-cyan font-bold">
                      {actor.slotLabel} ({actor.role})
                    </span>
                    <div className="flex items-center justify-center gap-1.5">
                      <div className="w-8 h-8 shrink-0 overflow-hidden">
                        {actor.card.cutoutImage || actor.card.thumbImage ? (
                          <img
                            src={actor.card.cutoutImage || actor.card.thumbImage}
                            alt={actor.card.shortName}
                            className="w-full h-full object-contain object-bottom"
                          />
                        ) : (
                          <FacilityPortrait card={actor.card} />
                        )}
                      </div>
                      <div className="min-w-0 text-left">
                        <div className="font-impact text-sm text-manga-white leading-tight truncate">
                          {actor.card.shortName}
                        </div>
                        <div className="font-mono text-[9px] text-emerald-300">
                          OVR {actor.computed.ovr}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* KICKOFF / GAME START TRANSITION ANIME */}
      {kickoffBanner && (
        <div
          key={`ko-${kickoffBanner.key}`}
          onClick={() => setKickoffBanner(null)}
          className="fixed inset-0 z-50 pointer-events-auto cursor-pointer flex items-center justify-center bg-pitch/80 backdrop-blur-sm animate-kickoff-fade overflow-hidden"
        >
          <div className="absolute inset-0 speed-lines-bg opacity-65 pointer-events-none" />
          <div
            className="absolute left-0 right-0 h-44 md:h-52 border-y-4 border-amber-300 bg-gradient-to-r from-ego-cyan/25 via-pitch/95 to-rose-500/25 flex items-center justify-center shadow-[0_0_90px_rgba(0,209,255,0.45)] animate-kickoff-sweep"
          >
            <div className="text-center animate-kickoff-slam px-4">
              <div className="font-mono text-xs md:text-sm font-bold tracking-[0.34em] uppercase text-amber-300">
                {kickoffBanner.half === 1 ? "00'" : "45'"} ·{" "}
                {kickoffBanner.phase === "ATTACK" ? "BLUE LOCK" : "RIVAL"}
              </div>
              <div
                className="font-impact text-6xl md:text-8xl font-black uppercase text-manga-white mt-1 leading-none"
                style={{ textShadow: "0 0 36px rgba(0,209,255,0.85)" }}
              >
                KICK OFF!!
              </div>
              <div className="font-mono text-[10px] tracking-[0.26em] uppercase text-manga-white/75 mt-2">
                {kickoffBanner.phase === "ATTACK" ? "ATTACK" : "DEFENSE"}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FULL-TIME MATCH END POPUP MODAL (waits until Goal Celebration finishes!) */}
      {match.isFinished &&
        !activeCutIn &&
        !goalCelebration &&
        !isShotAnimating &&
        !endModalDismissed && (
        <div
          className="ovl-backdrop fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setEndModalDismissed(true)}
        >
          <div
            className={`ovl-dialog relative w-full max-w-3xl max-h-[94dvh] overflow-y-auto border-2 bg-pitch p-6 md:p-8 space-y-6 my-auto shadow-[0_0_90px_rgba(0,209,255,0.35)] ${
              claimedReward?.result === "WIN"
                ? "border-emerald-400 shadow-[0_0_90px_rgba(52,211,153,0.4)]"
                : claimedReward?.result === "DRAW"
                ? "border-amber-400 shadow-[0_0_90px_rgba(245,196,81,0.35)]"
                : "border-rose-500 shadow-[0_0_90px_rgba(244,63,94,0.35)]"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setEndModalDismissed(true)}
              aria-label="Close"
              className="absolute top-4 right-4 p-2 border border-manga-white/25 text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan"
            >
              <IconClose className="w-4 h-4" />
            </button>

            {/* Full-Time Banner */}
            <div className="text-center space-y-1">
              <div className="font-mono text-[11px] tracking-[0.28em] uppercase text-amber-300 font-bold">
                FULL TIME · 90&apos; // {match.stage.name}
              </div>
              <h2
                className={`font-impact text-5xl md:text-6xl font-black uppercase tracking-wide leading-none ${
                  claimedReward?.result === "WIN"
                    ? "text-emerald-300"
                    : claimedReward?.result === "DRAW"
                    ? "text-amber-300"
                    : "text-rose-400"
                }`}
              >
                {claimedReward?.result === "WIN"
                  ? "VICTORY!!"
                  : claimedReward?.result === "DRAW"
                  ? "FULL TIME — DRAW"
                  : "DEFEAT"}
              </h2>
            </div>

            {/* Scoreline + Who Scored */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center border-y border-manga-white/15 py-5">
              {/* Home Scorers */}
              <div className="text-center sm:text-right space-y-2">
                <div className="font-mono text-xs font-bold tracking-[0.18em] text-ego-cyan uppercase">
                  BLUE LOCK XI
                </div>
                {homeGoals.length > 0 ? (
                  <ul className="space-y-1.5 font-mono text-xs text-manga-white">
                    {homeGoals.map((g, idx) => (
                      <li key={`pop-h-${idx}`}>
                        <span className="font-bold">{g.scorerShortName}</span>{" "}
                        <span className="text-amber-300 font-bold">
                          {formatMatchMinute(g.minute, g.addedMinute)}
                        </span>{" "}
                        <span aria-hidden="true">⚽</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="font-mono text-xs text-manga-white/35">—</div>
                )}
              </div>

              {/* Big Center Score */}
              <div className="flex items-center justify-center gap-3 font-impact text-7xl md:text-8xl font-black tracking-wider leading-none">
                <span className="text-ego-cyan">{match.homeScore}</span>
                <span className="text-manga-white/30 text-5xl">-</span>
                <span className="text-rose-400">{match.awayScore}</span>
              </div>

              {/* Away Scorers */}
              <div className="text-center sm:text-left space-y-2">
                <div className="font-mono text-xs font-bold tracking-[0.18em] text-rose-400 uppercase truncate">
                  {match.stage.name}
                </div>
                {awayGoals.length > 0 ? (
                  <ul className="space-y-1.5 font-mono text-xs text-rose-100">
                    {awayGoals.map((g, idx) => (
                      <li key={`pop-a-${idx}`}>
                        <span aria-hidden="true">⚽</span>{" "}
                        <span className="text-amber-300 font-bold">
                          {formatMatchMinute(g.minute, g.addedMinute)}
                        </span>{" "}
                        <span className="font-bold">{g.scorerShortName}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="font-mono text-xs text-manga-white/35">—</div>
                )}
              </div>
            </div>

            {/* Match Rewards Box */}
            {claimedReward && (
              <div className="space-y-2.5">
                <div className="text-center font-mono text-[10px] tracking-[0.24em] uppercase text-manga-white/60">
                  REWARDS
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono">
                  <div className="border border-ego-cyan/55 bg-ego-cyan/10 p-3.5 flex items-center justify-between sm:col-span-2">
                    <div>
                      <div className="text-[10px] text-ego-cyan uppercase tracking-widest">
                        EGO GEMS
                      </div>
                      <div className="font-impact text-3xl text-manga-white leading-none mt-1">
                        +◆ {claimedReward.gems.toLocaleString()}
                      </div>
                    </div>
                    {claimedReward.isFirstClear && (
                      <span className="manga-cut-badge px-2.5 py-1 bg-amber-400 text-pitch text-[10px] font-black uppercase tracking-wider">
                        1ST CLEAR BONUS!
                      </span>
                    )}
                    {pvpSettlement && (
                      <span className="manga-cut-badge px-2.5 py-1 bg-emerald-400 text-pitch text-[10px] font-black uppercase tracking-wider">
                        ELO {pvpSettlement.ratingDelta >= 0 ? `+${pvpSettlement.ratingDelta}` : pvpSettlement.ratingDelta} · {pvpSettlement.newRating}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Story Mode Victory Quote */}
            {storyContext && claimedReward?.result === "WIN" && (
              <div
                className="border-l-4 border border-manga-white/15 bg-pitch/85 p-3.5 font-mono text-xs text-left"
                style={{ borderLeftColor: storyContext.victoryQuote.accentColor }}
              >
                <div
                  className="text-[10px] font-bold uppercase tracking-wider"
                  style={{ color: storyContext.victoryQuote.accentColor }}
                >
                  {storyContext.victoryQuote.speaker}{" "}
                  <span className="text-manga-white/45">
                    // {storyContext.victoryQuote.role}
                  </span>
                </div>
                <p className="mt-1 italic text-manga-white/90">
                  &ldquo;{storyContext.victoryQuote.line}&rdquo;
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {onPlayNextStory && claimedReward?.result === "WIN" && (
                <button
                  type="button"
                  onClick={onPlayNextStory}
                  className="manga-cut-badge px-6 py-3 bg-emerald-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-emerald-300"
                >
                  {nextButtonLabel ?? "NEXT CHAPTER"} &rarr;
                </button>
              )}
              <button
                type="button"
                onClick={() => startStage(match.stage)}
                className="manga-cut-badge px-6 py-3 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-manga-white"
              >
                REMATCH
              </button>
              <button
                type="button"
                onClick={exitMatch}
                className="px-5 py-3 border border-manga-white/25 font-mono text-xs uppercase tracking-wider hover:border-ego-cyan hover:text-ego-cyan"
              >
                {exitButtonLabel ?? (onExitToStory ? "STORY MAP" : "STAGE SELECT")}
              </button>
              <button
                type="button"
                onClick={() => {
                  clearTimers();
                  setMatch(null);
                  onAuraOverride?.(null);
                  onGoToScout();
                }}
                className="manga-cut-badge px-6 py-3 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-amber-300"
              >
                SCOUT &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 1: PRE-FLIGHT ULT / ULT-VS-ULT / RIVAL ULT ANIME (plays BEFORE ball flight!) */}
      {activeCutIn && activeCutIn.ultVsClash ? (
        <UltVsClashOverlay
          resolution={activeCutIn}
          clash={activeCutIn.ultVsClash}
          deferGoalCelebration={true}
          gameSpeed={gameSpeed}
          onDismiss={handleDismissPreFlightUlt}
        />
      ) : activeCutIn && activeCutIn.rivalUltShowcase?.isUlt ? (
        <RivalUltOverlay
          resolution={activeCutIn}
          rivalUlt={activeCutIn.rivalUltShowcase}
          deferGoalCelebration={true}
          gameSpeed={gameSpeed}
          onDismiss={handleDismissPreFlightUlt}
        />
      ) : activeCutIn && activeCutIn.shouldShowCutIn ? (
        <UltCutInOverlay
          resolution={activeCutIn}
          preFlight={true}
          gameSpeed={gameSpeed}
          onDismiss={handleDismissPreFlightUlt}
        />
      ) : null}

      {/* STEP 3: POST-IMPACT GOAL CELEBRATION (BIG animated center score — user clicks to continue!) */}
      {goalCelebration && (
        <GoalCelebrationOverlay
          resolution={goalCelebration.res}
          prevHomeScore={goalCelebration.prevHomeScore}
          prevAwayScore={goalCelebration.prevAwayScore}
          nextHomeScore={goalCelebration.nextHomeScore}
          nextAwayScore={goalCelebration.nextAwayScore}
          rivalTeamName={goalCelebration.rivalTeamName}
          onDismiss={handleDismissGoalCelebration}
        />
      )}

      {/* FOURTH OFFICIAL'S ADDED TIME / EXTRA TIME POPUP BOARD */}
      {addedTimePopup && (
        <div
          role="dialog"
          aria-label="Added Time Announcement"
          onClick={handleDismissAddedTime}
          className="ovl-backdrop fixed inset-0 z-50 bg-pitch/85 backdrop-blur-md flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            className="ovl-dialog relative w-full max-w-lg max-h-[94dvh] overflow-y-auto border-2 border-emerald-400 bg-pitch p-6 sm:p-8 text-center space-y-5 animate-cutin-slam shadow-[0_0_85px_rgba(52,211,153,0.45)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="font-mono text-[10px] tracking-[0.28em] uppercase text-emerald-300 font-bold">
              FOURTH OFFICIAL // {addedTimePopup.half === 1 ? "45' FIRST HALF" : "90' SECOND HALF"}
            </div>

            <h2 className="font-impact text-4xl sm:text-5xl font-black uppercase tracking-wider text-manga-white leading-none">
              {addedTimePopup.half === 1 ? "ADDED TIME" : "EXTRA / ADDED TIME!!"}
            </h2>

            {/* Stadium Digital LED Stoppage Board */}
            <div className="mx-auto max-w-xs border-2 border-emerald-400/75 bg-black py-5 px-6 shadow-[inset_0_0_32px_rgba(16,185,129,0.28)]">
              <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-emerald-300/80">
                ADDED TIME
              </div>
              <div
                className="font-impact text-7xl sm:text-8xl font-black text-emerald-400 leading-none mt-1 animate-score-flip"
                style={{ textShadow: "0 0 30px rgba(52,211,153,0.85)" }}
              >
                +{addedTimePopup.minutes}&apos;
              </div>
            </div>

            <button
              type="button"
              onClick={handleDismissAddedTime}
              className="manga-cut-badge px-7 py-2.5 bg-emerald-400 text-pitch font-mono text-xs font-black uppercase tracking-[0.2em] hover:bg-emerald-300 transition-colors"
            >
              PLAY &rarr;
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
