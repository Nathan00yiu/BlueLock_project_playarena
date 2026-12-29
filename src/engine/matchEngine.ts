import { CARD_BY_ID, type CharacterCard, type Position } from "../data/characters.ts";
import { FORMATIONS, type FormationId } from "../data/formations.ts";
import type { RivalStage } from "../data/stages.ts";
import {
  computeCardStats,
  type ComputedCardStats,
  type OwnedCardState,
} from "./stats.ts";

export type MatchPhase = "ATTACK" | "DEFENSE";

export type ClashOutcome =
  | "HOME_GOAL"
  | "HOME_CLOSE_MISS"
  | "HOME_SAVED"
  | "HOME_DEFENSE_SAVE"
  | "AWAY_GOAL";

export interface MatchActor {
  slotIndex: number;
  side: "HOME" | "AWAY";
  role: Position;
  slotLabel: string;
  card: CharacterCard;
  computed: ComputedCardStats;
  /** Number of rounds remaining before this player's Ult can be used again */
  cooldown: number;
  goalsScored: number;
  savesMade: number;
}

export interface IncomingThreat {
  awayActorSlot: number;
  card: CharacterCard;
  ultName: string;
  threatAttackPower: number;
}

export interface RoundResolution {
  round: number;
  phase: MatchPhase;
  outcome: ClashOutcome;
  homeActor: MatchActor;
  awayActor: MatchActor;
  homePower: number;
  awayPower: number;
  usedFlow: boolean;
  headline: string;
  subline: string;
  ballEndX: number;
  ballEndY: number;
}

export interface MatchState {
  stage: RivalStage;
  homeFormation: FormationId;
  awayFormation: FormationId;
  homeActors: MatchActor[];
  awayActors: MatchActor[];
  round: number;
  maxRounds: number;
  phase: MatchPhase;
  homeScore: number;
  awayScore: number;
  /** 0..100 Team Flow Gauge; at 100%, player can trigger FLOW (+35% Ult & ignore cooldown) */
  flowGauge: number;
  /** On DEFENSE rounds, pre-selected rival striker & incoming Attack Data */
  incomingThreat: IncomingThreat | null;
  /** Ball coords on 0..100 pitch */
  ballX: number;
  ballY: number;
  lastResolution: RoundResolution | null;
  history: RoundResolution[];
  isFinished: boolean;
}

export interface SelectableOption {
  actor: MatchActor;
  projectedPower: number;
  isAvailable: boolean;
  ultName: string;
  ultSubtitle: string;
}

export const TOTAL_MATCH_ROUNDS = 10;
export const FLOW_MULTIPLIER = 1.35;

function pickAwayThreat(awayActors: MatchActor[], round: number): IncomingThreat {
  // Prefer FW / MF attackers on opponent team, rotating across rounds
  const attackers = awayActors.filter((a) => a.role === "FW" || a.role === "MF");
  const sorted = [...attackers].sort(
    (a, b) => b.computed.attackUltPower - a.computed.attackUltPower
  );
  const chosen = sorted[round % Math.min(4, sorted.length)] ?? awayActors[9];
  return {
    awayActorSlot: chosen.slotIndex,
    card: chosen.card,
    ultName: chosen.card.attackUlt.name,
    threatAttackPower: chosen.computed.attackUltPower,
  };
}

function pickAwayDefender(awayActors: MatchActor[], round: number): MatchActor {
  const defenders = awayActors.filter((a) => a.role === "DF" || a.role === "GK");
  const sorted = [...defenders].sort(
    (a, b) => b.computed.defenseUltPower - a.computed.defenseUltPower
  );
  return sorted[round % Math.min(3, sorted.length)] ?? awayActors[0];
}

export function createMatchState(
  stage: RivalStage,
  playerLineup: string[],
  ownedCards: Record<string, OwnedCardState>,
  homeFormation: FormationId
): MatchState {
  const homeForm = FORMATIONS[homeFormation];
  const awayForm = FORMATIONS[stage.formation];

  const homeActors: MatchActor[] = homeForm.slots.map((slot, idx) => {
    const cardId = playerLineup[idx] ?? "facility_dfc_n";
    const card = CARD_BY_ID[cardId] ?? CARD_BY_ID["facility_dfc_n"];
    const computed = computeCardStats(card, ownedCards[cardId], slot.role);
    return {
      slotIndex: idx,
      side: "HOME",
      role: slot.role,
      slotLabel: slot.label,
      card,
      computed,
      cooldown: 0,
      goalsScored: 0,
      savesMade: 0,
    };
  });

  const awayActors: MatchActor[] = awayForm.slots.map((slot, idx) => {
    const cardId = stage.opponentLineup[idx] ?? "facility_dfc_n";
    const card = CARD_BY_ID[cardId] ?? CARD_BY_ID["facility_dfc_n"];
    const computed = computeCardStats(
      card,
      { level: stage.opponentLevel, stars: stage.opponentStars },
      slot.role
    );
    return {
      slotIndex: idx,
      side: "AWAY",
      role: slot.role,
      slotLabel: slot.label,
      card,
      computed,
      cooldown: 0,
      goalsScored: 0,
      savesMade: 0,
    };
  });

  return {
    stage,
    homeFormation,
    awayFormation: stage.formation,
    homeActors,
    awayActors,
    round: 1,
    maxRounds: TOTAL_MATCH_ROUNDS,
    phase: "ATTACK",
    homeScore: 0,
    awayScore: 0,
    flowGauge: 25,
    incomingThreat: null,
    ballX: 52,
    ballY: 50,
    lastResolution: null,
    history: [],
    isFinished: false,
  };
}

/**
 * Returns the clickable Home players for the current round:
 * - ATTACK phase: FW & MF (all 11 allowed to click on pitch, sorted by Attack Ult power)
 * - DEFENSE phase: DF, GK & MF (all 11 allowed, sorted by Defense Ult power)
 */
export function getSelectablePlayers(
  state: MatchState,
  flowArmed: boolean
): SelectableOption[] {
  const canUseFlow = flowArmed && state.flowGauge >= 100;

  return state.homeActors
    .map((actor) => {
      const baseUlt =
        state.phase === "ATTACK"
          ? actor.computed.attackUltPower
          : actor.computed.defenseUltPower;
      const projectedPower = Math.round(
        canUseFlow ? baseUlt * FLOW_MULTIPLIER : baseUlt
      );
      const isAvailable = canUseFlow || actor.cooldown === 0;
      const ult =
        state.phase === "ATTACK" ? actor.card.attackUlt : actor.card.defenseUlt;

      return {
        actor,
        projectedPower,
        isAvailable,
        ultName: ult.name,
        ultSubtitle: ult.subtitle,
      };
    })
    .sort((a, b) => b.projectedPower - a.projectedPower);
}

export function resolveRoundAction(
  state: MatchState,
  selectedHomeSlot: number,
  useFlow: boolean,
  rng: () => number = Math.random
): MatchState {
  if (state.isFinished) return state;

  const homeActor = state.homeActors[selectedHomeSlot];
  if (!homeActor) return state;

  const flowTriggered = useFlow && state.flowGauge >= 100;
  const flowMul = flowTriggered ? FLOW_MULTIPLIER : 1.0;
  // Tight ±5% tactical variance so player Attack/Defense stats strongly decide outcomes
  const homeVar = 0.95 + rng() * 0.1;
  const awayVar = 0.95 + rng() * 0.1;

  let outcome: ClashOutcome;
  let awayActor: MatchActor;
  let homePower: number;
  let awayPower: number;
  let headline: string;
  let subline: string;
  let ballEndX: number;
  let ballEndY: number;
  let nextHomeScore = state.homeScore;
  let nextAwayScore = state.awayScore;
  let flowGain = 0;

  if (state.phase === "ATTACK") {
    awayActor = pickAwayDefender(state.awayActors, state.round);
    homePower = Math.round(homeActor.computed.attackUltPower * flowMul * homeVar);
    // Away defense combines active defender + slight GK support
    const awayGk = state.awayActors[0];
    const gkAssist = awayActor.slotIndex === 0 ? 1.0 : 1.06;
    const rawAwayDef =
      awayActor.slotIndex === 0
        ? awayGk.computed.defenseUltPower
        : awayActor.computed.defenseUltPower * gkAssist;
    awayPower = Math.round(rawAwayDef * awayVar);

    if (homePower >= awayPower) {
      outcome = "HOME_GOAL";
      nextHomeScore += 1;
      flowGain = 26;
      headline = `GOAL!! ${homeActor.card.shortName}`;
      subline = `${homeActor.card.attackUlt.name} overwhelms ${awayActor.card.shortName} (${homePower} vs ${awayPower})`;
      ballEndX = 96;
      ballEndY = 44 + Math.round(rng() * 12);
    } else if (homePower >= awayPower * 0.9) {
      outcome = "HOME_CLOSE_MISS";
      flowGain = 22;
      headline = `CROSSBAR! SO CLOSE!`;
      subline = `${homeActor.card.shortName}'s strike clips the frame (${homePower} vs ${awayPower})`;
      ballEndX = 92;
      ballEndY = 34 + Math.round(rng() * 32);
    } else {
      outcome = "HOME_SAVED";
      flowGain = 18;
      headline = `BLOCKED BY ${awayActor.card.shortName}`;
      subline = `Defense held firm (${homePower} ATK vs ${awayPower} DEF)`;
      ballEndX = 84;
      ballEndY = 50;
    }
  } else {
    // DEFENSE PHASE
    const threat = state.incomingThreat ?? pickAwayThreat(state.awayActors, state.round);
    awayActor = state.awayActors[threat.awayActorSlot] ?? state.awayActors[9];

    homePower = Math.round(homeActor.computed.defenseUltPower * flowMul * homeVar);
    awayPower = Math.round(threat.threatAttackPower * awayVar);

    if (homePower >= awayPower) {
      outcome = "HOME_DEFENSE_SAVE";
      flowGain = 30;
      headline = `LOCKDOWN!! ${homeActor.card.shortName}`;
      subline = `${homeActor.card.defenseUlt.name} crushes ${awayActor.card.shortName}'s strike (${homePower} DEF vs ${awayPower} ATK)`;
      ballEndX = 24;
      ballEndY = 42 + Math.round(rng() * 16);
    } else {
      outcome = "AWAY_GOAL";
      nextAwayScore += 1;
      flowGain = 25;
      headline = `RIVAL GOAL // ${awayActor.card.shortName}`;
      subline = `${awayActor.card.attackUlt.name} broke through (${awayPower} ATK vs ${homePower} DEF)`;
      ballEndX = 4;
      ballEndY = 45 + Math.round(rng() * 10);
    }
  }

  // Update actor stats & 1-round cooldowns
  const nextHomeActors = state.homeActors.map((a) => {
    const decCd = Math.max(0, a.cooldown - 1);
    if (a.slotIndex === homeActor.slotIndex) {
      return {
        ...a,
        cooldown: flowTriggered ? 0 : 1,
        goalsScored: a.goalsScored + (outcome === "HOME_GOAL" ? 1 : 0),
        savesMade: a.savesMade + (outcome === "HOME_DEFENSE_SAVE" ? 1 : 0),
      };
    }
    return { ...a, cooldown: decCd };
  });

  const nextAwayActors = state.awayActors.map((a) => {
    if (a.slotIndex === awayActor.slotIndex) {
      return {
        ...a,
        goalsScored: a.goalsScored + (outcome === "AWAY_GOAL" ? 1 : 0),
        savesMade: a.savesMade + (outcome === "HOME_SAVED" ? 1 : 0),
      };
    }
    return a;
  });

  const resolution: RoundResolution = {
    round: state.round,
    phase: state.phase,
    outcome,
    homeActor: nextHomeActors[homeActor.slotIndex],
    awayActor: nextAwayActors[awayActor.slotIndex],
    homePower,
    awayPower,
    usedFlow: flowTriggered,
    headline,
    subline,
    ballEndX,
    ballEndY,
  };

  const nextRound = state.round + 1;
  const isFinished = nextRound > state.maxRounds;
  const nextPhase: MatchPhase = state.phase === "ATTACK" ? "DEFENSE" : "ATTACK";
  const nextFlow = flowTriggered
    ? Math.min(100, flowGain)
    : Math.min(100, state.flowGauge + flowGain);

  const nextThreat =
    !isFinished && nextPhase === "DEFENSE"
      ? pickAwayThreat(nextAwayActors, nextRound)
      : null;

  return {
    ...state,
    homeActors: nextHomeActors,
    awayActors: nextAwayActors,
    round: isFinished ? state.maxRounds : nextRound,
    phase: nextPhase,
    homeScore: nextHomeScore,
    awayScore: nextAwayScore,
    flowGauge: nextFlow,
    incomingThreat: nextThreat,
    ballX: ballEndX,
    ballY: ballEndY,
    lastResolution: resolution,
    history: [...state.history, resolution],
    isFinished,
  };
}

export function getMatchRewards(
  state: MatchState,
  alreadyCleared: boolean
): {
  result: "WIN" | "DRAW" | "LOSS";
  gems: number;
  trainingData: number;
  isFirstClear: boolean;
} {
  const result =
    state.homeScore > state.awayScore
      ? "WIN"
      : state.homeScore === state.awayScore
      ? "DRAW"
      : "LOSS";

  if (result === "WIN") {
    const isFirstClear = !alreadyCleared;
    return {
      result,
      gems: isFirstClear ? state.stage.firstClearGems : state.stage.repeatGems,
      trainingData: state.stage.trainingReward + state.homeScore * 60,
      isFirstClear,
    };
  }
  if (result === "DRAW") {
    return {
      result,
      gems: Math.round(state.stage.repeatGems * 0.55),
      trainingData: Math.round(state.stage.trainingReward * 0.65),
      isFirstClear: false,
    };
  }
  return {
    result,
    gems: Math.round(state.stage.repeatGems * 0.3),
    trainingData: Math.round(state.stage.trainingReward * 0.4),
    isFirstClear: false,
  };
}
