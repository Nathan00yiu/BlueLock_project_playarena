import {
  CARD_BY_ID,
  findComboSynergy,
  hasPhaseUlt,
  pickRandomUltPanel,
  type CharacterCard,
  type CharacterUlt,
  type ComboSynergy,
  type Position,
  type UltCategory,
  type UltShotTier,
} from "../data/characters.ts";
import { FORMATIONS, type FormationId } from "../data/formations.ts";
import type { RivalStage } from "../data/stages.ts";
import {
  computeCardStats,
  type ComputedCardStats,
  type OwnedCardState,
} from "./stats.ts";

export type MatchPhase = "ATTACK" | "DEFENSE";

export type RivalIntent = "PASS" | "DRIBBLE" | "SHOOT";

export type MatchActionType =
  | "SHOT_COMBO"
  | "PASS"
  | "DRIBBLE"
  | "DEFENSE"
  | "PASS_ULT"
  | "DRIBBLE_ULT"
  | "SHOOT_ULT";

export type ClashOutcome =
  | "HOME_GOAL"
  | "HOME_CLOSE_MISS"
  | "HOME_SAVED"
  | "HOME_DEFENSE_SAVE"
  | "AWAY_GOAL"
  | "RIVAL_PASS"
  | "RIVAL_DRIBBLE"
  | "GOOD_PASS"
  | "NORMAL_PASS"
  | "PASS_FAIL"
  | "GOOD_DRIBBLE"
  | "NORMAL_DRIBBLE"
  | "DRIBBLE_FAIL";

export type PaZone = "INSIDE_PA" | "EDGE_PA" | "MIDFIELD" | "OWN_HALF";

export interface PaShotInfo {
  zone: PaZone;
  label: string;
  /** Shot multiplier from PA proximity (1.05..1.20 inside PA -> 0.14..0.24 from own half) */
  distanceMult: number;
  /** True when inside or right at the edge of the Penalty Area */
  isNearPa: boolean;
  distToGoal: number;
}

export interface MatchActor {
  slotIndex: number;
  side: "HOME" | "AWAY";
  role: Position;
  slotLabel: string;
  card: CharacterCard;
  computed: ComputedCardStats;
  /** Live pitch coordinate X (0..100, Home attacks right toward x=97) */
  pitchX: number;
  /** Live pitch coordinate Y (0..100) */
  pitchY: number;
  /** Legacy cooldown indicator (0 when available, 1 when all phase Ults used this half) */
  cooldown: number;
  goalsScored: number;
  savesMade: number;
}

export interface IncomingThreat {
  awayActorSlot: number;
  card: CharacterCard;
  /** Symmetrical Rival AI plan: PASS/DRIBBLE to reach Home's PA (x <= 32), then SHOOT! */
  intent: RivalIntent;
  targetSlot: number | null;
  targetShortName: string | null;
  targetX: number;
  targetY: number;
  paInfo: PaShotInfo;
  /** Closest 1..3 active (non-exhausted) Home players near the ball / passing lane who press to steal! */
  nearbyHomeDefenders: number[];
  /** True when Rival deploys a PASS ULT or DRIBBLE ULT specifically to suppress Home's defense! */
  suppressesDefense: boolean;
  /** True on the opening kickoff pass (guaranteed completion back to own Midfield like real football!) */
  isKickoffPass?: boolean;
  ultName: string;
  ultId: string | null;
  ultCategory: UltCategory;
  ultPanelImage: string;
  threatAttackPower: number;
  /** Number of rival attackers involved in this PC attack (1..3) */
  comboCount: number;
  /** True when Rival activates Flow (awayFlowGauge >= 100) on this attack */
  usedFlow?: boolean;
  /** Match minutes consumed by this rival action: 3' pass/dribble/normal shot, 8' shoot ult */
  timeCost: number;
}

export interface GoalEvent {
  side: "HOME" | "AWAY";
  minute: number;
  addedMinute?: number;
  half: 1 | 2;
  scorerName: string;
  scorerShortName: string;
  cardId: string;
  actionName: string;
  shotTier: UltShotTier;
}

/** Formats match minute cleanly, e.g. "45+3'" or "90+4'" during stoppage time, or "34'" in regulation. */
export function formatMatchMinute(minute: number, addedMinute?: number): string {
  return addedMinute && addedMinute > 0 ? `${minute}+${addedMinute}'` : `${minute}'`;
}

export interface ActionParticipant {
  actor: MatchActor;
  isLead: boolean;
  /** True ONLY for the single player who gets credited as the scorer */
  isScorer: boolean;
  hasMatchingUlt: boolean;
  /** True ONLY when this player actually fired an Ult */
  usedUlt: boolean;
  /** "ULT" | "USED_HALF" | "COOLDOWN" | "NO_ULT" | "HALF_LIMIT" */
  ultStatus: "ULT" | "USED_HALF" | "COOLDOWN" | "NO_ULT" | "HALF_LIMIT";
  actionName: string;
  ultCategory?: UltCategory;
  contribution: number;
  panelImage: string;
}

export interface ChainStepRecord {
  slotIndex: number;
  actor: MatchActor;
  ult: CharacterUlt;
  panelImage: string;
  power: number;
}

export interface AttackChainState {
  /** 1..3 Ults chained sequentially in this single attack round (e.g. Sae Pass -> Isagi Pass -> Rin Shoot) */
  steps: ChainStepRecord[];
  /** Cumulative multiplier bonus added to the next chained Ult (+0.24 after 1st, +0.54 after 2nd!) */
  chainBonusPct: number;
  /** Minutes already consumed by this attack chain */
  minutesBilled: number;
}

export interface PassTargetEvaluation {
  targetSlot: number;
  targetActor: MatchActor;
  nearbyDefenders: MatchActor[];
  bestInterceptor: MatchActor | null;
  defenseThreat: number;
  /** Pitch distance of this pass (longer passes have higher failure chance!) */
  passDistance: number;
  distancePenaltyPct: number;
  distanceLabel: "SHORT" | "MID" | "LONG";
  threatLevel: "OPEN" | "GUARDED" | "HEAVY";
  normalSuccessPct: number;
  ultSuccessPct: number;
  paInfo: PaShotInfo;
  canRivalCounterUlt: boolean;
  /** True when this target is an own Midfielder during kickoff (100% guaranteed opening pass!) */
  isKickoffTarget?: boolean;
}

export interface UltVsClashData {
  clashType:
    | "SHOOT_VS_DEFENSE"
    | "PASS_VS_DEFENSE"
    | "DRIBBLE_VS_DEFENSE"
    | "DEFENSE_VS_SHOOT";
  winner: "HOME" | "AWAY";
  homeSide: {
    actor: MatchActor;
    ultName: string;
    ultCategory: UltCategory;
    impactWord: string;
    power: number;
    panelImage: string;
    chainNames: string[];
  };
  awaySide: {
    actor: MatchActor;
    ultName: string;
    ultCategory: UltCategory;
    impactWord: string;
    power: number;
    panelImage: string;
  };
}

export interface SelectionEvaluation {
  entries: ActionParticipant[];
  ultEntries: ActionParticipant[];
  rawPower: number;
  synergy: ComboSynergy | null;
  synergyBonusPct: number;
  synergyLabel: string | null;
  synergyPlayline: string | null;
  counterBonusPct: number;
  dribbleBonusPct: number;
  flowActive: boolean;
  /** Multi-defender scaling applied to summed defense power (1 -> 1.0, 2 -> 0.75, 3 -> 0.55) */
  defenseComboMult: number;
  totalPower: number;
  timeCost: number;
  scorerSlotIndex: number | null;
}

export interface RivalUltShowcaseData {
  actor: MatchActor;
  ultName: string;
  ultCategory: UltCategory;
  power: number;
  panelImage: string;
  scored: boolean;
  isUlt: boolean;
}

export interface RoundResolution {
  round: number;
  actionType: MatchActionType;
  phase: MatchPhase;
  outcome: ClashOutcome;
  shotTier: UltShotTier;
  matchMinute: number;
  matchAddedMinute?: number;
  minutesElapsed: number;
  ultPanelImage: string;
  participants: ActionParticipant[];
  ultParticipants: ActionParticipant[];
  shouldShowCutIn: boolean;
  /** Present when BOTH Home and Rival fire an Ult in the same play -> pops UltVsClashOverlay! */
  ultVsClash?: UltVsClashData | null;
  /** Present when Rival fires an uncontested Ult or scores a Goal -> pops RivalUltOverlay & Goal Celebration! */
  rivalUltShowcase?: RivalUltShowcaseData | null;
  scorerName: string | null;
  scorerShortName: string | null;
  synergyTitle: string | null;
  synergyPlayline: string | null;
  ballRecovered: boolean | null;
  homeActor: MatchActor;
  awayActor: MatchActor;
  homePower: number;
  awayPower: number;
  usedFlow: boolean;
  headline: string;
  subline: string;
  ballStartX?: number;
  ballStartY?: number;
  ballEndX: number;
  ballEndY: number;
}

export interface MatchState {
  stage: RivalStage;
  homeFormation: FormationId;
  awayFormation: FormationId;
  homeActors: MatchActor[];
  awayActors: MatchActor[];
  benchActors: MatchActor[];
  subsUsed: number;
  round: number;
  minute: number;
  maxMinutes: number;
  half: 1 | 2;
  /** True once 45' (1st half) or 90' (2nd half) is reached and stoppage time is active */
  inAddedTime: boolean;
  /** Total added minutes shown on the Fourth Official's board (+1..+8 min) */
  addedTimeMinutes: number;
  /** Minutes elapsed inside added time (displays as 45+2' / 90+4') */
  addedTimeElapsed: number;
  /** Set on the exact turn Added Time begins so the UI pops up the Added Time window! */
  addedTimeJustAnnounced: { half: 1 | 2; minutes: number } | null;
  /** Tracks every individual Ult used in this half ("HOME:<slot>:<ultId>" / "AWAY:<slot>:<ultId>"). Resets at Halftime! */
  usedUltKeysThisHalf: string[];
  /** Total home Ults fired this half (telemetry) */
  ultsUsedThisHalf: number;
  /** Active sequential Ult chain (1..2 Ults completed, ready for immediate 2nd/3rd chained Ult!) */
  activeChain: AttackChainState | null;
  /**
   * True when extra/added time has run out while an attacker is in the Penalty Area:
   * - Grants a final attack chance so the half/match does NOT end while passes/dribbles keep succeeding in the PA!
   * - Ends the half (1st half) or match (2nd half) immediately once a dribble, pass, or shot fails (or a goal is scored)!
   */
  extraTimeFinalAttack?: boolean;
  isHalftime: boolean;
  kickoffSide: "HOME" | "AWAY";
  /** True on the very first turn of kickoff (1st pass to own Midfield is 100% guaranteed!) */
  isKickoffPass?: boolean;
  phase: MatchPhase;
  homeScore: number;
  awayScore: number;
  flowGauge: number;
  /** Symmetric Rival Flow gauge (0..100, triggers ×1.32 Flow identically to Home) */
  awayFlowGauge: number;
  counterBonusPct: number;
  /** Symmetric Rival counter-attack bonus after a clean defensive stop */
  awayCounterBonusPct: number;
  dribbleBonusPct: number;
  ballCarrierSlot: number;
  /** Current Rival ball carrier slot (starts at center on kickoff and passes/dribbles into Home's PA!) */
  awayBallCarrierSlot: number;
  /** Rival build-up boost accumulated from successful passes/dribbles toward Home's PA (max MAX_DRIBBLE_BONUS) */
  awayBuildUpBonusPct: number;
  /** Symmetric Rival active sequential Ult chain (1..3 Ults, +26% / +56% bonus & Synergy!) */
  awayActiveChain: AttackChainState | null;
  /**
   * Home slot indices that already used NORMAL defense (non-Ult) during this Rival attack.
   * They cannot defend again until the Rival scores or gets blocked/intercepted!
   */
  exhaustedDefendersThisPossession: number[];
  /**
   * Away slot indices that already used NORMAL defense (non-Ult) during this Home attack.
   * Mirrors `exhaustedDefendersThisPossession` identically!
   */
  awayExhaustedDefendersThisPossession: number[];
  lastPanels: Record<string, string>;
  incomingThreat: IncomingThreat | null;
  goalEvents: GoalEvent[];
  ballX: number;
  ballY: number;
  lastResolution: RoundResolution | null;
  history: RoundResolution[];
  isFinished: boolean;
}

export interface SelectableOption {
  actor: MatchActor;
  projectedPower: number;
  supportPower: number;
  ultReady: boolean;
  hasMatchingUlt: boolean;
  ultStatus: "ULT" | "USED_HALF" | "COOLDOWN" | "NO_ULT" | "HALF_LIMIT";
  isAvailable: boolean;
  ultName: string;
  ultSubtitle: string;
  availableUlts: CharacterUlt[];
  /** On DEFENSE: true when this Home defender is positioned near the ball / passing lane */
  isNearBall?: boolean;
  /** On DEFENSE: distance to the Rival ball carrier / pass lane */
  distToBall?: number;
  /** On DEFENSE: proximity multiplier (+20% close mark, +10% nearby support, -24% far away) */
  proximityMult?: number;
  /** On DEFENSE: true if this player already used non-Ult defense during the current Rival attack */
  isExhaustedDefender?: boolean;
}

export const MATCH_MINUTES = 90;
export const HALF_TIME_MINUTE = 45;
export const PASS_DRIBBLE_MINUTES = 3;
export const ULT_BASE_MINUTES = 8;
export const ULT_EXTRA_PLAYER_MINUTES = 3;
export const MAX_COMBO_SIZE = 3;
export const MAX_CHAIN_ULTS = 3;
export const FLOW_MULTIPLIER = 1.32;
export const MAX_DRIBBLE_BONUS = 0.48;
const DRIBBLE_ULT_ADVANCE = 22;
const GOOD_DRIBBLE_ADVANCE = 14;
const NORMAL_DRIBBLE_ADVANCE = 10;
export const SUPER_GOAL_RATIO = 1.24;
export const STEAL_RATIO = 1.32;
const PASS_OUTSIDE_PA_BONUS_PCT = 8;
const PASS_TO_PA_PENALTY_PCT = 8;
const PASS_RECEIVER_GUARDED_DISTANCE = 18;
const PASS_RECEIVER_HEAVY_DISTANCE = 8;
const PASS_RECEIVER_DOUBLE_MARK_DISTANCE = 12;
const MAX_PASS_INTERCEPTION_DISTANCE = 22;
const MAX_DRIBBLE_DEFENSE_DISTANCE = 22;
const OPEN_RECEIVER_BONUS_PCT = 10;

/**
 * Softens large stat gaps so higher-rated players still hold a clear advantage
 * without turning every pass, dribble, block, or shot into an automatic 100% crush.
 * Returns win probability in [minChance, maxChance] for `offPower` vs `defPower`.
 */
export function computeSoftClashWinChance(
  offPower: number,
  defPower: number,
  offenseEdge = 1.0,
  minChance = 0.2,
  maxChance = 0.88
): number {
  const safeOff = Math.max(1, offPower * offenseEdge);
  const safeDef = Math.max(1, defPower);
  const statGap = safeOff - safeDef;
  const ratio = Math.pow(safeOff / safeDef, 0.65);
  let rawProb = ratio / (ratio + 1);

  // Once the attacking/defending power gap exceeds 80, favor the stronger
  // side much more heavily while retaining a non-zero chance for the underdog.
  if (statGap > 80) {
    const extremeGapFloor = 0.82 + 0.06 * clamp((statGap - 80) / 120, 0, 1);
    rawProb = Math.max(rawProb, extremeGapFloor);
  } else if (statGap < -80) {
    const extremeGapCeiling = 0.18 - 0.06 * clamp((-statGap - 80) / 120, 0, 1);
    rawProb = Math.min(rawProb, extremeGapCeiling);
  }

  return clamp(rawProb, minChance, maxChance);
}
/** Center Strikers (ST / LST / RST) inside the Penalty Area gain a lethal ×2.0 shooting boost! */
export const ST_INSIDE_PA_MULT = 2.0;
export const FW_WING_INSIDE_PA_MULT = 1.45;
/** Shots taken outside the Penalty Area suffer a ×0.8 stat multiplier! */
export const OUTSIDE_PA_SHOT_MULT = 0.8;
/** Extra goal probability bonus when only the GK is defending inside the Penalty Area (no outfield defenders in PA). */
export const ONLY_GK_IN_PA_GOAL_BONUS = 0.16;
/** Extra goal probability bonus when firing a Shooting Ult from INSIDE the Penalty Area. */
export const INSIDE_PA_SHOOT_ULT_GOAL_BONUS = 0.16;
/** Symmetric GK in-match defense balance scale (offsets 2.5x GK squad affinity to 1.55x equally for BOTH Home & Away GKs). */
export const GK_DEFENSE_BALANCE_MULT = 0.62;
/** If attackPower <= defensePower * 0.78 on a blocked shot, it is a PERFECT BLOCK (ball goes cleanly to GK); otherwise a deflected rebound bounces randomly to any nearby player! */
export const PERFECT_BLOCK_ATTACK_RATIO = 0.78;
/** GK distribution passing accuracy boost. */
export const GK_PASS_SUCCESS_BONUS = 14;

/**
 * Computes progressive distance penalty for passes:
 * - Short passes (<= 20): 0% penalty
 * - Mid passes (21..42): 0.72% per unit
 * - Far / long passes (> 42): steep +1.35% per extra unit so far-away passes have much lower success rate!
 * - GK short/mid distribution (<= 44) keeps a softer 0.55x penalty; far GK bombs (> 44) take full long-pass decay.
 */
export function computePassDistancePenalty(
  passDistance: number,
  isGkCarrier: boolean,
  paTightPenalty = 0
): number {
  const midUnits = Math.max(0, Math.min(passDistance, 42) - 20);
  const farUnits = Math.max(0, passDistance - 42);
  const baseMidPenalty = midUnits * 0.72;
  const baseFarPenalty = farUnits * 1.35;

  if (isGkCarrier && passDistance <= 44) {
    return Math.round((baseMidPenalty + baseFarPenalty) * 0.55) + paTightPenalty;
  }
  const gkMidRelief = isGkCarrier ? baseMidPenalty * 0.55 : baseMidPenalty;
  return Math.round(gkMidRelief + baseFarPenalty) + paTightPenalty;
}

/**
 * Returns true when NO outfield (non-GK) defenders are positioned inside the defending Penalty Area
 * (Away PA: x >= 82, y in [18..82]; Home PA: x <= 18, y in [18..82]) — i.e., only the GK is defending in the PA!
 */
export function isOnlyGkInPa(
  defendingActors: MatchActor[],
  defendingSide: "HOME" | "AWAY"
): boolean {
  const outfieldInPa = defendingActors.filter((a) => {
    if (a.role === "GK") return false;
    if (defendingSide === "AWAY") {
      return a.pitchX >= 82 && a.pitchY >= 18 && a.pitchY <= 82;
    }
    return a.pitchX <= 18 && a.pitchY >= 18 && a.pitchY <= 82;
  });
  return outfieldInPa.length === 0;
}

/**
 * Computes shooting success probability inside/near the Penalty Area.
 * Identical formula for BOTH Home (User) and Away (Computer AI)!
 * When only the GK is defending in the PA (no outfield defenders inside PA), or when unleashing
 * a Shooting Ult from INSIDE the PA, shooting success rate increases identically for both sides.
 */
export function computePaShotGoalChance(
  attackPower: number,
  defensePower: number,
  onlyGkInPa: boolean,
  _isHomeAttack = true,
  isInsidePaShootUlt = false
): number {
  const baseEdge = 1.12;
  const baseMin = 0.22;
  const baseMax = 0.9;
  const edge =
    baseEdge *
    (onlyGkInPa ? 1.25 : 1.0) *
    (isInsidePaShootUlt ? 1.24 : 1.0);
  const baseChance = computeSoftClashWinChance(
    attackPower,
    defensePower,
    edge,
    baseMin,
    baseMax
  );
  let bonus = 0;
  if (onlyGkInPa) bonus += ONLY_GK_IN_PA_GOAL_BONUS;
  if (isInsidePaShootUlt) {
    const heavilyOutmatched = attackPower <= defensePower * 0.5;
    bonus += heavilyOutmatched ? 0.06 : INSIDE_PA_SHOOT_ULT_GOAL_BONUS;
  }
  if (bonus === 0) return baseChance;
  const maxCap = isInsidePaShootUlt ? 0.97 : 0.96;
  const minFloor = onlyGkInPa ? 0.36 : 0.34;
  return clamp(baseChance + bonus, minFloor, maxCap);
}

/**
 * Shared pass completion probability calculator used identically by BOTH Home (User) and Away (Computer AI).
 */
export function computePassCompletionRates(params: {
  carrierPassSkill: number;
  passDistance: number;
  isGkCarrier: boolean;
  targetRole: Position;
  targetPitchX: number;
  targetPaInfo: PaShotInfo;
  defenseThreat: number;
  receiverMarked?: boolean;
  attackingSide: "HOME" | "AWAY";
}): {
  distancePenaltyPct: number;
  distanceLabel: "SHORT" | "MID" | "LONG";
  normalSuccessPct: number;
  ultSuccessPct: number;
} {
  const {
    carrierPassSkill,
    passDistance,
    isGkCarrier,
    targetRole,
    targetPitchX,
    targetPaInfo,
    defenseThreat,
    receiverMarked = false,
    attackingSide,
  } = params;
  const isLongPass = passDistance > 42;
  const paTightPenalty = targetPaInfo.zone === "INSIDE_PA" ? 5 : 0;
  const distancePenaltyPct = computePassDistancePenalty(
    passDistance,
    isGkCarrier,
    paTightPenalty
  );
  const distanceLabel: "SHORT" | "MID" | "LONG" =
    passDistance <= 22 ? "SHORT" : passDistance <= 42 ? "MID" : "LONG";

  const baseOpenPct = clamp(
    Math.round(
      86 + (carrierPassSkill - 70) * 0.25 + (isGkCarrier ? GK_PASS_SUCCESS_BONUS : 0)
    ),
    isGkCarrier ? 88 : 76,
    isGkCarrier ? 98 : 96
  );
  const rawThreatRatio =
    defenseThreat / Math.max(55, carrierPassSkill * 1.25);
  const rawDefenderDrop = Math.min(
    28,
    Math.round(Math.pow(Math.max(0, rawThreatRatio), 0.72) * 24)
  );
  const defenderDropPct =
    isGkCarrier && !isLongPass
      ? Math.round(rawDefenderDrop * 0.65)
      : rawDefenderDrop;

  const isInMidfieldZone =
    attackingSide === "HOME" ? targetPitchX <= 72 : targetPitchX >= 28;
  const isMidfieldPass =
    !isLongPass &&
    (targetRole === "MF" || (!targetPaInfo.isNearPa && isInMidfieldZone));
  const isGkSafeOutlet =
    isGkCarrier && passDistance <= 44 && (targetRole === "DF" || targetRole === "MF");
  const normalFloor = isGkSafeOutlet
    ? 76
    : isLongPass
    ? 14
    : isMidfieldPass
    ? 50
    : 28;
  const ultFloor = isGkSafeOutlet
    ? 86
    : isLongPass
    ? 34
    : isMidfieldPass
    ? 72
    : 50;

  const receiverAdjustmentPct =
    targetPaInfo.zone === "INSIDE_PA"
      ? -PASS_TO_PA_PENALTY_PCT
      : PASS_OUTSIDE_PA_BONUS_PCT;
  const openReceiverBonusPct =
    !receiverMarked && targetPaInfo.zone !== "INSIDE_PA"
      ? OPEN_RECEIVER_BONUS_PCT
      : 0;
  const normalPowerGapCap =
    defenseThreat - carrierPassSkill > 80
      ? Math.round(
          computeSoftClashWinChance(
            carrierPassSkill,
            defenseThreat,
            1,
            0.2,
            0.9
          ) * 100
        )
      : isGkCarrier
      ? 98
      : 96;
  const ultPowerGapCap =
    defenseThreat - (carrierPassSkill + 12) > 80
      ? Math.round(
          computeSoftClashWinChance(
            carrierPassSkill + 12,
            defenseThreat,
            1,
            0.2,
            0.99
          ) * 100
        )
      : 99;
  const normalSuccessPct = Math.min(
    clamp(
      clamp(
        baseOpenPct - distancePenaltyPct - defenderDropPct,
        normalFloor,
        isGkCarrier ? 98 : 96
      ) +
        receiverAdjustmentPct +
        openReceiverBonusPct,
      0,
      isGkCarrier ? 98 : 96
    ),
    normalPowerGapCap
  );
  const ultDistMult = isLongPass ? 0.62 : 0.42;
  const ultSuccessPct = Math.min(
    clamp(
      clamp(
        Math.round(
          baseOpenPct +
            12 -
            distancePenaltyPct * ultDistMult -
            defenderDropPct * 0.48
        ),
        ultFloor,
        99
      ) +
        receiverAdjustmentPct +
        openReceiverBonusPct,
      0,
      99
    ),
    ultPowerGapCap
  );

  return {
    distancePenaltyPct,
    distanceLabel,
    normalSuccessPct,
    ultSuccessPct,
  };
}

/** Symmetric GK defense balance factor (applied equally to BOTH Home and Away GKs). */
export function getGkDefenseBalanceMult(actor: Pick<MatchActor, "card">): number {
  return actor.card.bestPosition === "GK" ? GK_DEFENSE_BALANCE_MULT : 1.0;
}

/** Shared single-defender power formula used identically by BOTH Home and Away defense. */
export function computeSingleDefenderPower(
  actor: MatchActor,
  firedUlt: CharacterUlt | null,
  proxMult: number
): number {
  const gkBal = getGkDefenseBalanceMult(actor);
  if (firedUlt) {
    return Math.round(computeUltActionPower(actor, firedUlt) * proxMult * gkBal);
  }
  const baseDef =
    actor.computed.baseDefensePower * actor.computed.affinityMultiplier;
  return Math.round(baseDef * proxMult * NORMAL_LEAD_MULT * gkBal);
}

/** Shared shot base attack power (before RNG variance) used identically by BOTH Home and Away. */
export function computeShotBaseAttackPower(
  shooter: MatchActor,
  chosenUlt: CharacterUlt | null,
  chainActors: MatchActor[],
  chainBonusPct: number,
  buildUpBonusPct: number,
  counterBonusPct: number,
  flowUsed: boolean,
  paInfo: PaShotInfo
): {
  power: number;
  synergy: ComboSynergy | null;
  strikerPaMult: number;
} {
  const allActorsInChain = [...chainActors, shooter];
  const synergy = findComboSynergy(
    allActorsInChain.map((a) => a.card.characterKey)
  );
  const synergyBonus = synergy ? synergy.bonusPct : 0;
  const baseShotPower = chosenUlt
    ? computeUltActionPower(shooter, chosenUlt)
    : Math.round(
        shooter.computed.baseAttackPower *
          shooter.computed.affinityMultiplier *
          NORMAL_LEAD_MULT
      );
  const totalBonus =
    1 + chainBonusPct + synergyBonus + buildUpBonusPct + counterBonusPct;
  const flowMult = flowUsed ? FLOW_MULTIPLIER : 1.0;
  const strikerPaMult = getStrikerPaShotMult(shooter, paInfo);
  const power = Math.round(
    baseShotPower * totalBonus * flowMult * paInfo.distanceMult * strikerPaMult
  );
  return { power, synergy, strikerPaMult };
}

export type PaShotBlockType = "PERFECT_BLOCK_TO_GK" | "DEFLECTED_REBOUND";

/**
 * Classifies a blocked PA shot:
 * - attack << defense (attackPower <= defensePower * PERFECT_BLOCK_ATTACK_RATIO):
 *   PERFECT BLOCK by GK or defender -> ball goes cleanly to the defending GK.
 * - attack similar to (or stronger than) defense:
 *   DEFLECTED REBOUND -> loose ball bounces randomly to any nearby player around the PA!
 */
export function classifyPaShotBlock(
  attackPower: number,
  defensePower: number
): PaShotBlockType {
  return attackPower <= Math.round(defensePower * PERFECT_BLOCK_ATTACK_RATIO)
    ? "PERFECT_BLOCK_TO_GK"
    : "DEFLECTED_REBOUND";
}

export type PassDribbleBlockType = "CLEAN_STEAL" | "LOOSE_DEFLECTION";

/**
 * Classifies a blocked/unsuccessful Pass or Dribble:
 * - offense << defense (offensePower <= defensePower * PERFECT_BLOCK_ATTACK_RATIO):
 *   CLEAN_STEAL -> ball goes cleanly to the defender.
 * - offense similar to (or stronger than) defense:
 *   LOOSE_DEFLECTION -> ball does NOT 100% go to the defender; it randomly bounces loose to any nearby player!
 */
export function classifyPassDribbleBlock(
  offensePower: number,
  defensePower: number
): PassDribbleBlockType {
  return offensePower <= Math.round(defensePower * PERFECT_BLOCK_ATTACK_RATIO)
    ? "CLEAN_STEAL"
    : "LOOSE_DEFLECTION";
}

export function isCenterStrikerSlot(slotLabel: string): boolean {
  return slotLabel === "ST" || slotLabel === "LST" || slotLabel === "RST";
}

/**
 * PA Shooting Modifier:
 * - ST / LST / RST inside the Penalty Area -> ×2.0 (so even 3 defenders might not stop them!)
 * - Other FW (LW / RW) inside the PA -> ×1.45
 * - Non-FW inside the PA -> ×1.0
 * - Outside the PA -> ×0.8
 */
export function getStrikerPaShotMult(
  actor: Pick<MatchActor, "slotLabel" | "role">,
  paInfo: PaShotInfo
): number {
  if (paInfo.zone !== "INSIDE_PA") return OUTSIDE_PA_SHOT_MULT;
  if (isCenterStrikerSlot(actor.slotLabel)) return ST_INSIDE_PA_MULT;
  if (actor.role === "FW") return FW_WING_INSIDE_PA_MULT;
  return 1.0;
}

/** Multi-defender diminishing returns: sum all selected defenders, then ×1.0 (1), ×0.75 (2), ×0.55 (3) */
export function getDefenseComboMultiplier(defenderCount: number): number {
  if (defenderCount <= 1) return 1.0;
  if (defenderCount === 2) return 0.75;
  return 0.55;
}

const NORMAL_LEAD_MULT = 0.72;
const ULT_SUPPORT_MULT = 0.42;
const NORMAL_SUPPORT_MULT = 0.22;
const RIVAL_SUPPRESS_NON_ULT_MULT = 0.84;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Attack timer cost: 1 action = 5 mins, each additional chained Ult = +3 mins
 * (1 -> 5', 2 -> 8', 3 -> 11').
 */
export function getAttackTimeCost(playerCount: number): number {
  const clamped = Math.max(1, Math.min(MAX_COMBO_SIZE, Math.round(playerCount)));
  return ULT_BASE_MINUTES + (clamped - 1) * ULT_EXTRA_PLAYER_MINUTES;
}

// ============================================================================
// PER-ULT ONCE-PER-HALF USAGE HELPERS
// ============================================================================

export function makeUltUsageKey(
  side: "HOME" | "AWAY",
  slotIndex: number,
  ultId: string
): string {
  return `${side}:${slotIndex}:${ultId}`;
}

export function isUltAvailableThisHalf(
  state: Pick<MatchState, "usedUltKeysThisHalf">,
  side: "HOME" | "AWAY",
  slotIndex: number,
  ultId: string
): boolean {
  return !state.usedUltKeysThisHalf.includes(
    makeUltUsageKey(side, slotIndex, ultId)
  );
}

export function getAvailableUltsForActor(
  state: Pick<MatchState, "usedUltKeysThisHalf">,
  actor: MatchActor,
  categories?: UltCategory[]
): CharacterUlt[] {
  return actor.card.ults.filter((u) => {
    if (categories && !categories.includes(u.category)) return false;
    return isUltAvailableThisHalf(state, actor.side, actor.slotIndex, u.id);
  });
}

/** Returns total remaining unused Home Ults across the Starting XI for this half. */
export function getUltsRemaining(state: MatchState): number {
  let count = 0;
  for (const actor of state.homeActors) {
    if (actor.card.isStarterFacility) continue;
    for (const u of actor.card.ults) {
      if (isUltAvailableThisHalf(state, "HOME", actor.slotIndex, u.id)) {
        count += 1;
      }
    }
  }
  return count;
}

/** Total Home Ults available at the start of a half across the Starting XI. */
export function getTotalHomeUltsCapacity(state: MatchState): number {
  let count = 0;
  for (const actor of state.homeActors) {
    if (actor.card.isStarterFacility) continue;
    count += actor.card.ults.length;
  }
  return count;
}

// ============================================================================
// PENALTY AREA (PA) DISTANCE SCORING PHYSICS
// ============================================================================

/**
 * Evaluates shooting distance to the Rival Penalty Area (x >= 82, goal mouth at 97, 50).
 * - Inside PA (x >= 82): HIGH goal chance (1.06x..1.22x)
 * - Edge of PA (x 68..81): Solid chance (0.74x..1.00x)
 * - Midfield (x 50..67): Low chance (0.34x..0.58x)
 * - Own half (x < 50): Nearly impossible (0.14x..0.26x)
 */
export function getPaShotInfo(x: number, y: number): PaShotInfo {
  const dx = Math.max(0, 97 - x);
  const dy = Math.abs(50 - y) * 0.72;
  const distToGoal = Math.hypot(dx, dy);

  if (x >= 82 && y >= 18 && y <= 82) {
    const closeness = clamp((x - 82) / 14, 0, 1);
    const centerBonus = clamp(1 - Math.abs(50 - y) / 40, 0, 1) * 0.08;
    const distanceMult = Number((1.06 + closeness * 0.1 + centerBonus).toFixed(2));
    return {
      zone: "INSIDE_PA",
      label: "INSIDE PA",
      distanceMult,
      isNearPa: true,
      distToGoal: Math.round(distToGoal),
    };
  }

  if (x >= 68) {
    const t = clamp((x - 68) / 14, 0, 1);
    const distanceMult = Number((0.72 + t * 0.26).toFixed(2));
    return {
      zone: "EDGE_PA",
      label: "EDGE OF PA",
      distanceMult,
      isNearPa: true,
      distToGoal: Math.round(distToGoal),
    };
  }

  if (x >= 50) {
    const t = clamp((x - 50) / 18, 0, 1);
    const distanceMult = Number((0.32 + t * 0.26).toFixed(2));
    return {
      zone: "MIDFIELD",
      label: "MIDFIELD",
      distanceMult,
      isNearPa: false,
      distToGoal: Math.round(distToGoal),
    };
  }

  const t = clamp(x / 50, 0, 1);
  const distanceMult = Number((0.12 + t * 0.14).toFixed(2));
  return {
    zone: "OWN_HALF",
    label: "OWN HALF",
    distanceMult,
    isNearPa: false,
    distToGoal: Math.round(distToGoal),
  };
}

/**
 * Mirrored PA scoring physics for the Rival (PC) team attacking LEFT toward Home's goal (x=3, y=50).
 * - Inside Home PA (x <= 18): HIGH goal chance (1.06x..1.20x)
 * - Edge of Home PA (x 19..32): Good range (0.72x..0.98x)
 * - Midfield (x 33..50): Low chance (0.32x..0.58x) — Rival must pass/dribble closer!
 * - Rival's own half (x > 50): Nearly impossible (0.12x..0.26x)
 */
export function getAwayPaShotInfo(x: number, y: number): PaShotInfo {
  return getPaShotInfo(100 - x, y);
}

export interface HomeDefenderProximity {
  slotIndex: number;
  dist: number;
  isNearBall: boolean;
  proximityMult: number;
}

/**
 * Side-agnostic defender proximity evaluator used identically by BOTH Home Defense and Away Defense.
 * The closest three defenders within range can press/support; distant players receive no proximity bonus.
 */
export function evaluateDefenderProximity(
  defendingActors: MatchActor[],
  ballX: number,
  ballY: number,
  intent: RivalIntent = "SHOOT",
  targetX?: number,
  targetY?: number,
  defendingSide: "HOME" | "AWAY" = "HOME"
): Record<number, HomeDefenderProximity> {
  const scored = defendingActors.map((h) => {
    const distToBall = Math.hypot(h.pitchX - ballX, h.pitchY - ballY);
    let effectiveDist = distToBall;
    if (intent === "PASS" && targetX !== undefined && targetY !== undefined) {
      const distToTarget = Math.hypot(h.pitchX - targetX, h.pitchY - targetY);
      const distToLane = pointToSegmentDist(
        h.pitchX,
        h.pitchY,
        ballX,
        ballY,
        targetX,
        targetY
      );
      const laneEndpointDistance = Math.min(distToBall, distToTarget);
      effectiveDist = Math.min(
        distToBall,
        distToTarget * 0.92,
        laneEndpointDistance <= MAX_PASS_INTERCEPTION_DISTANCE
          ? distToLane * 1.05
          : Number.POSITIVE_INFINITY
      );
    } else if (intent === "SHOOT" && h.role === "GK") {
      // Keeper is always right in front of the goal mouth on shots!
      effectiveDist = Math.min(effectiveDist, 14);
    }
    // GK shouldn't leave the box to press midfield passes/dribbles
    const ballOutsideOwnBox =
      defendingSide === "HOME" ? ballX > 22 : ballX < 78;
    const gkPenalty =
      intent !== "SHOOT" && h.role === "GK" && ballOutsideOwnBox ? 60 : 0;
    return {
      slotIndex: h.slotIndex,
      dist: Math.round(effectiveDist + gkPenalty),
      defPower: h.computed.baseDefensePower,
    };
  });

  const ranked = [...scored].sort((a, b) => {
    if (Math.abs(a.dist - b.dist) <= 5) return b.defPower - a.defPower;
    return a.dist - b.dist;
  });

  const result: Record<number, HomeDefenderProximity> = {};
  ranked.forEach((item, rankIdx) => {
    const isClose = rankIdx === 0 && item.dist <= 12;
    const isSupportNear =
      !isClose && rankIdx <= 2 && item.dist <= 22;
    const isNearBall = isClose || isSupportNear;
    const proximityMult = isClose
      ? 1.2
      : isSupportNear
      ? 1.1
      : item.dist <= 42
      ? 0.96
      : 0.76;
    result[item.slotIndex] = {
      slotIndex: item.slotIndex,
      dist: item.dist,
      isNearBall,
      proximityMult,
    };
  });

  return result;
}

/**
 * Evaluates how close each Home player is to the Rival ball carrier (and passing lane when Rival passes).
 * Delegates directly to the shared `evaluateDefenderProximity` used by both sides.
 */
export function evaluateHomeDefenderProximity(
  homeActors: MatchActor[],
  ballX: number,
  ballY: number,
  intent: RivalIntent = "SHOOT",
  targetX?: number,
  targetY?: number
): Record<number, HomeDefenderProximity> {
  return evaluateDefenderProximity(
    homeActors,
    ballX,
    ballY,
    intent,
    targetX,
    targetY,
    "HOME"
  );
}

export interface LooseBallRecipient {
  side: "HOME" | "AWAY";
  actor: MatchActor;
  distance: number;
}

/**
 * Distance-weighted loose-ball / rebound recovery after a block:
 * - Players closer to `(blockX, blockY)` have a MUCH higher probability of picking up the ball.
 * - Every player on the field still has a non-zero chance so wild deflections can fall anywhere!
 */
export function pickLooseBallRecipient(
  homeActors: MatchActor[],
  awayActors: MatchActor[],
  blockX: number,
  blockY: number,
  rng: () => number = Math.random,
  homeWeightBias = 1.0,
  excludeGks = false
): LooseBallRecipient {
  const candidates: {
    side: "HOME" | "AWAY";
    actor: MatchActor;
    distance: number;
    weight: number;
  }[] = [];

  for (const actor of homeActors) {
    if (excludeGks && actor.role === "GK") continue;
    const dist = Math.hypot(actor.pitchX - blockX, actor.pitchY - blockY);
    const gkFactor = actor.role === "GK" && dist > 18 ? 0.14 : 1.0;
    const weight = (1 / Math.pow(dist + 8, 1.85)) * gkFactor * homeWeightBias;
    candidates.push({ side: "HOME", actor, distance: Math.round(dist), weight });
  }
  for (const actor of awayActors) {
    if (excludeGks && actor.role === "GK") continue;
    const dist = Math.hypot(actor.pitchX - blockX, actor.pitchY - blockY);
    const gkFactor = actor.role === "GK" && dist > 18 ? 0.14 : 1.0;
    const weight = (1 / Math.pow(dist + 8, 1.85)) * gkFactor;
    candidates.push({ side: "AWAY", actor, distance: Math.round(dist), weight });
  }

  const totalWeight = candidates.reduce((sum, c) => sum + c.weight, 0);
  let target = rng() * totalWeight;
  for (const c of candidates) {
    target -= c.weight;
    if (target <= 0) {
      return { side: c.side, actor: c.actor, distance: c.distance };
    }
  }
  const fallback = candidates[0];
  return { side: fallback.side, actor: fallback.actor, distance: fallback.distance };
}

// ============================================================================
// DEFENDER PROXIMITY & PASS LANE INTERCEPTION MATH
// ============================================================================

function pointToSegmentDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): number {
  const vx = bx - ax;
  const vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-4) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / lenSq, 0, 1);
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function isReceiverMarked(
  defenders: MatchActor[],
  receiverX: number,
  receiverY: number,
  defendingSide: "HOME" | "AWAY"
): boolean {
  return defenders.some(
    (defender) =>
      (defender.role !== "GK" ||
        (defendingSide === "AWAY" ? receiverX >= 86 : receiverX <= 14)) &&
      Math.hypot(
        defender.pitchX - receiverX,
        defender.pitchY - receiverY
      ) <= PASS_RECEIVER_GUARDED_DISTANCE
  );
}

export function computeUltActionPower(
  actor: MatchActor,
  ult: CharacterUlt,
  extraBonusPct = 0
): number {
  const aff = actor.computed.affinityMultiplier;
  let base: number;
  if (ult.category === "DEFENSE") {
    base = actor.computed.baseDefensePower;
  } else if (ult.category === "PASS") {
    base =
      actor.computed.stats.pas * 0.6 +
      actor.computed.stats.dri * 0.25 +
      actor.computed.stats.pac * 0.15;
    // Scale proportionally to level/stars like baseAttackPower
    base = Math.max(base, actor.computed.baseAttackPower * 0.92);
  } else if (ult.category === "DRIBBLE") {
    base =
      actor.computed.stats.dri * 0.55 +
      actor.computed.stats.pac * 0.3 +
      actor.computed.stats.phy * 0.15;
    base = Math.max(base, actor.computed.baseAttackPower * 0.94);
  } else {
    base = actor.computed.baseAttackPower;
  }
  return Math.round(base * ult.multiplier * aff * (1 + extraBonusPct));
}

/**
 * Evaluates passing from the current ball carrier to `targetSlot`.
 * - Longer pass distance steadily increases failure/interception chance.
 * - High-DEF defenders near the receiver or in the passing lane sharply reduce pass success rate!
 */
export function evaluatePassTarget(
  state: MatchState,
  targetSlot: number
): PassTargetEvaluation | null {
  const carrier = state.homeActors[state.ballCarrierSlot];
  const target = state.homeActors[targetSlot];
  if (!carrier || !target || targetSlot === state.ballCarrierSlot) return null;

  const awayExhaustedSet = new Set(state.awayExhaustedDefendersThisPossession ?? []);
  const allAwayExhausted = awayExhaustedSet.size >= state.awayActors.length;
  const activeAwayActors = state.awayActors.filter(
    (d) => allAwayExhausted || !awayExhaustedSet.has(d.slotIndex)
  );

  const defendersWithDist = activeAwayActors
    .filter((d) => d.role !== "GK" || target.pitchX >= 86)
    .map((d) => {
      const distToCarrier = Math.hypot(
        d.pitchX - carrier.pitchX,
        d.pitchY - carrier.pitchY
      );
      const distToReceiver = Math.hypot(
        d.pitchX - target.pitchX,
        d.pitchY - target.pitchY
      );
      const laneDist = pointToSegmentDist(
        d.pitchX,
        d.pitchY,
        carrier.pitchX,
        carrier.pitchY,
        target.pitchX,
        target.pitchY
      );
      const proximity =
        distToReceiver <= 22
          ? (1 - distToReceiver / 24) * 1.25
          : laneDist <= 11 &&
            Math.min(distToCarrier, distToReceiver) <=
              MAX_PASS_INTERCEPTION_DISTANCE
          ? (1 - laneDist / 13) * 0.9
          : 0;
      // High-DEF stat defenders exert much stronger interception threat around the receiver!
      const defStatFactor = 0.65 + (d.computed.stats.def / 100) * 0.75;
      const threat =
        proximity > 0
          ? d.computed.baseDefensePower * proximity * defStatFactor
          : 0;
      return { defender: d, distToReceiver, laneDist, threat };
    })
    .filter((x) => x.threat > 0)
    .sort((a, b) => b.threat - a.threat);

  const receiverMarkers = defendersWithDist.filter(
    (x) => x.distToReceiver <= PASS_RECEIVER_GUARDED_DISTANCE
  );
  const nearbyDefenders = receiverMarkers.map((x) => x.defender);
  const bestInterceptor = defendersWithDist[0]?.defender ?? null;

  // Combine up to top 3 nearby high-DEF markers' steal pressure
  const rawThreat = defendersWithDist
    .slice(0, 3)
    .reduce(
      (sum, x, idx) =>
        sum + x.threat * (idx === 0 ? 1.0 : idx === 1 ? 0.55 : 0.3),
      0
    );
  const defenseThreat = Math.round(rawThreat);

  const carrierPassSkill =
    carrier.computed.stats.pas * 0.7 + carrier.computed.stats.dri * 0.3;
  const passDistance = Math.round(
    Math.hypot(target.pitchX - carrier.pitchX, target.pitchY - carrier.pitchY)
  );
  const paInfo = getPaShotInfo(target.pitchX, target.pitchY);

  // Real-football kickoff rule: the opening pass of the match/half/post-goal restart MUST tap back to own Midfield (100% guaranteed)!
  const hasOtherHomeMid = state.homeActors.some(
    (a) => a.slotIndex !== state.ballCarrierSlot && a.role === "MF"
  );
  const isKickoffTarget = Boolean(
    state.isKickoffPass &&
      (hasOtherHomeMid ? target.role === "MF" : target.role === "DF")
  );
  if (isKickoffTarget) {
    return {
      targetSlot,
      targetActor: target,
      nearbyDefenders: [],
      bestInterceptor: null,
      defenseThreat: 0,
      passDistance,
      distancePenaltyPct: 0,
      distanceLabel: passDistance <= 22 ? "SHORT" : "MID",
      threatLevel: "OPEN",
      normalSuccessPct: 100,
      ultSuccessPct: 100,
      paInfo,
      canRivalCounterUlt: false,
      isKickoffTarget: true,
    };
  }

  // Progressive distance decay & compressed defender drop via shared formula (identical for Home & Away!)
  const isGkCarrier = carrier.role === "GK";
  const {
    distancePenaltyPct,
    distanceLabel,
    normalSuccessPct,
    ultSuccessPct,
  } = computePassCompletionRates({
    carrierPassSkill,
    passDistance,
    isGkCarrier,
    targetRole: target.role,
    targetPitchX: target.pitchX,
    targetPaInfo: paInfo,
    defenseThreat,
    receiverMarked: receiverMarkers.length > 0,
    attackingSide: "HOME",
  });

  const nearestMarkerDistance = receiverMarkers.reduce(
    (nearest, marker) => Math.min(nearest, marker.distToReceiver),
    Number.POSITIVE_INFINITY
  );
  const closeMarkerCount = receiverMarkers.filter(
    (marker) => marker.distToReceiver <= PASS_RECEIVER_DOUBLE_MARK_DISTANCE
  ).length;
  const threatLevel: "OPEN" | "GUARDED" | "HEAVY" =
    nearestMarkerDistance <= PASS_RECEIVER_HEAVY_DISTANCE ||
    closeMarkerCount >= 2
      ? "HEAVY"
      : receiverMarkers.length > 0
      ? "GUARDED"
      : "OPEN";

  const canRivalCounterUlt = Boolean(
    bestInterceptor &&
      getAvailableUltsForActor(state, bestInterceptor, ["DEFENSE"]).length > 0
  );

  return {
    targetSlot,
    targetActor: target,
    nearbyDefenders,
    bestInterceptor,
    defenseThreat,
    passDistance,
    distancePenaltyPct,
    distanceLabel,
    threatLevel,
    normalSuccessPct,
    ultSuccessPct,
    paInfo,
    canRivalCounterUlt,
    isKickoffTarget: false,
  };
}

export interface DribbleThreatEvaluation {
  nearbyDefenders: MatchActor[];
  bestMarker: MatchActor;
  ultDefender: MatchActor | null;
  ultDefenseSkill: CharacterUlt | null;
  defenseThreat: number;
  threatLevel: "OPEN" | "GUARDED" | "HEAVY";
  normalSuccessPct: number;
  ultSuccessPct: number;
}

/**
 * Evaluates dribbling risk for the current Home ball carrier:
 * - High-DEF/PHY defenders near the carrier or in the dribble lane sharply increase block/steal risk!
 * - Nearby Rival defenders with an unused DEFENSE Ult can fire it to block/steal even a Normal Dribble!
 */
export function evaluateDribbleThreat(
  state: MatchState
): DribbleThreatEvaluation | null {
  const carrier = state.homeActors[state.ballCarrierSlot];
  if (!carrier) return null;

  const laneEndX = clamp(carrier.pitchX + GOOD_DRIBBLE_ADVANCE, 24, 90);
  const laneEndY = carrier.pitchY;

  const awayExhaustedSet = new Set(state.awayExhaustedDefendersThisPossession ?? []);
  const allAwayExhausted = awayExhaustedSet.size >= state.awayActors.length;
  const activeAwayActors = state.awayActors.filter(
    (d) => allAwayExhausted || !awayExhaustedSet.has(d.slotIndex)
  );

  const defendersWithThreat = activeAwayActors
    .filter((d) => d.role !== "GK")
    .map((d) => {
      const distToCarrier = Math.hypot(
        d.pitchX - carrier.pitchX,
        d.pitchY - carrier.pitchY
      );
      const laneDist = pointToSegmentDist(
        d.pitchX,
        d.pitchY,
        carrier.pitchX,
        carrier.pitchY,
        laneEndX,
        laneEndY
      );
      const isNear = distToCarrier <= 22 || laneDist <= 12;
      const proximity =
        distToCarrier <= 22
          ? (1 - distToCarrier / 25) * 1.25
          : laneDist <= 12
          ? (1 - laneDist / 14) * 0.95
          : 0;
      const defStatFactor = 0.72 + (d.computed.stats.def / 100) * 0.78;
      const threat = isNear
        ? d.computed.baseDefensePower * proximity * defStatFactor
        : 0;
      return { defender: d, distToCarrier, laneDist, isNear, threat };
    })
    .sort((a, b) => b.threat - a.threat || a.distToCarrier - b.distToCarrier);

  const nearbyEntries = defendersWithThreat.filter((x) => x.isNear);
  const nearbyDefenders = nearbyEntries.map((x) => x.defender);
  const bestMarker =
    nearbyDefenders[0] ??
    pickAwayDefenderNear(
      state.awayActors,
      Math.min(90, carrier.pitchX + 10),
      carrier.pitchY,
      false
    );

  // Check if any nearby defender has an unused DEFENSE Ult ready to block/steal the dribble!
  let ultDefender: MatchActor | null = null;
  let ultDefenseSkill: CharacterUlt | null = null;
  for (const d of nearbyDefenders) {
    const availDef = getAvailableUltsForActor(state, d, ["DEFENSE"]);
    if (availDef.length > 0) {
      ultDefender = d;
      ultDefenseSkill = availDef[0];
      break;
    }
  }

  const rawThreat = nearbyEntries
    .slice(0, 2)
    .reduce((sum, x, idx) => sum + x.threat * (idx === 0 ? 1.0 : 0.48), 0);
  const defenseThreat = Math.round(rawThreat);

  const carrierDribbleSkill =
    carrier.computed.stats.dri * 0.55 +
    carrier.computed.stats.pac * 0.3 +
    carrier.computed.stats.phy * 0.15;
  const baseOpenPct = clamp(
    Math.round(77 + (carrierDribbleSkill - 70) * 0.25),
    68,
    88
  );
  // Compressed defender pressure so dribbles aren't stolen effortlessly when stat gaps exist
  const rawDribRatio = defenseThreat / Math.max(52, carrierDribbleSkill * 1.2);
  const markerDrop = Math.min(
    28,
    Math.round(Math.pow(Math.max(0, rawDribRatio), 0.72) * 26)
  );
  const ultPenalty = ultDefenseSkill ? 16 : 0;

  const normalSuccessPct = clamp(
    baseOpenPct - markerDrop - ultPenalty,
    32,
    94
  );
  const ultSuccessPct = clamp(
    Math.round(baseOpenPct + 7 - markerDrop * 0.48 - (ultDefenseSkill ? 10 : 0)),
    48,
    90
  );

  const threatLevel: "OPEN" | "GUARDED" | "HEAVY" =
    normalSuccessPct >= 72
      ? "OPEN"
      : normalSuccessPct >= 50
      ? "GUARDED"
      : "HEAVY";

  return {
    nearbyDefenders,
    bestMarker,
    ultDefender,
    ultDefenseSkill,
    defenseThreat,
    threatLevel,
    normalSuccessPct,
    ultSuccessPct,
  };
}

export function getAllPassTargets(state: MatchState): PassTargetEvaluation[] {
  const list: PassTargetEvaluation[] = [];
  for (const actor of state.homeActors) {
    if (actor.slotIndex === state.ballCarrierSlot) continue;
    const ev = evaluatePassTarget(state, actor.slotIndex);
    if (ev) list.push(ev);
  }
  return list;
}

/**
 * Selects a pass target from score-ranked candidates using temperature-scaled softmax
 * sampling among viable top options so midfielders distribute plays across ALL open
 * attackers (LW / ST / RW / cutting MFs) instead of always passing to the exact same slot.
 */
function pickWeightedPassCandidate<T extends { score: number }>(
  ranked: T[],
  rng: () => number,
  options: { maxScoreGap: number; temperature: number; maxPool?: number }
): T | null {
  if (ranked.length === 0) return null;
  if (ranked.length === 1) return ranked[0];

  const topScore = ranked[0].score;
  const maxPool = options.maxPool ?? 4;
  const pool = ranked
    .filter((c) => topScore - c.score <= options.maxScoreGap)
    .slice(0, maxPool);

  if (pool.length <= 1) return ranked[0];

  const weights = pool.map((c) =>
    Math.exp((c.score - topScore) / Math.max(1, options.temperature))
  );
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let r = clamp(rng(), 0, 0.999999) * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[0];
}

/**
 * Smart AUTO-PLAY pass target selector:
 * - When GK or DF has the ball, prioritizes high pass-success probability and progressive
 *   build-up into Midfielders (MF) instead of blindly bombing low-chance long balls to ST!
 * - When MF or FW has the ball, uses softmax weighted selection among viable open attackers
 *   so passes naturally spread across LW / ST / RW instead of repeating the same target.
 */
export function chooseSmartAutoPassTarget(
  state: MatchState,
  useUltRates = false,
  rng: () => number = Math.random
): PassTargetEvaluation | null {
  const carrier = state.homeActors[state.ballCarrierSlot];
  if (!carrier) return null;

  const allTargets = getAllPassTargets(state);
  if (allTargets.length === 0) return null;

  // Opening kickoff: ALWAYS tap back to one of your own Midfielders (weighted by PAS so play varies left/center/right!)
  if (state.isKickoffPass) {
    const kickoffMids = allTargets
      .filter((t) => t.targetActor.role === "MF")
      .map((t) => ({ evaluation: t, score: t.targetActor.computed.stats.pas }))
      .sort((a, b) => b.score - a.score);
    const pickedKickoff = pickWeightedPassCandidate(kickoffMids, rng, {
      maxScoreGap: 25,
      temperature: 14,
      maxPool: 4,
    });
    if (pickedKickoff) return pickedKickoff.evaluation;
  }

  const isBackline = carrier.role === "GK" || carrier.role === "DF";

  // Prefer forward/progressive options (GK & DF never pass backward to GK)
  const forwardPool = allTargets.filter(
    (t) =>
      t.targetActor.role !== "GK" &&
      (carrier.role === "GK" || t.targetActor.pitchX >= carrier.pitchX - 4)
  );
  const pool = forwardPool.length > 0 ? forwardPool : allTargets;

  const scored = pool.map((t) => {
    const pct = useUltRates ? t.ultSuccessPct : t.normalSuccessPct;
    const advanceX = clamp(t.targetActor.pitchX - carrier.pitchX, -15, 36);
    const candHasShoot =
      getAvailableUltsForActor(state, t.targetActor, ["SHOOT"]).length > 0;
    const candHasBuildUlt =
      getAvailableUltsForActor(state, t.targetActor, ["PASS", "DRIBBLE"]).length > 0;

    let score: number;
    if (isBackline) {
      // Backline build-up (GK / DF):
      // Smoothly prioritize the highest pass-success-chance progressive outlet (especially MF!),
      // avoiding both sideways DF<->DF loops and low-percentage long bombs straight to ST.
      const roleBonus =
        t.targetActor.role === "MF"
          ? 34
          : t.targetActor.role === "DF"
          ? carrier.role === "GK"
            ? 14
            : -48
          : // Only favor direct GK/DF -> FW if it's truly high-percentage and not a long bomb
          pct >= 72 && t.passDistance <= 36
          ? 12
          : -36;

      const distancePenalty = Math.round(Math.max(0, t.passDistance - 24) * 0.9);
      const threatPenalty =
        t.threatLevel === "HEAVY" ? -18 : t.threatLevel === "GUARDED" ? -4 : 8;

      score =
        pct * 2.5 +
        roleBonus +
        advanceX * 0.35 +
        (candHasBuildUlt ? 8 : 0) -
        distancePenalty +
        threatPenalty;
    } else {
      // Midfield / Forward build-up: identical weights to Computer AI `pickAwayThreat`!
      const safePaBonus = t.paInfo.isNearPa && pct >= 58 ? 38 : 0;
      const lowChancePenalty = pct < 55 ? -55 : pct < 66 ? -18 : 0;
      const distancePenalty = t.distanceLabel === "LONG" ? -22 : 0;
      const threatPenalty = t.threatLevel === "HEAVY" ? -16 : 0;

      score =
        pct * 1.9 +
        safePaBonus +
        advanceX * 0.65 +
        (candHasShoot && pct >= 58 ? 16 : 0) +
        (candHasBuildUlt ? 10 : 0) +
        (t.targetActor.role === "FW" && pct >= 60 ? 12 : 0) +
        distancePenalty +
        lowChancePenalty +
        threatPenalty;
    }

    return { evaluation: t, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const picked = pickWeightedPassCandidate(scored, rng, {
    maxScoreGap: isBackline ? 20 : 42,
    temperature: isBackline ? 14 : 22,
    maxPool: isBackline ? 3 : 4,
  });
  return picked?.evaluation ?? scored[0]?.evaluation ?? null;
}

// ============================================================================
// FORMATION & KICKOFF POSITIONING (BALL STARTS AT MIDDLE 50, 50!)
// ============================================================================

function getKickoffCarrierSlot(homeActors: MatchActor[]): number {
  // Prefer central midfielder or striker to kick off from center circle (50, 50)
  const centerMids = homeActors
    .filter((a) => a.role === "MF")
    .sort((a, b) => b.computed.stats.pas - a.computed.stats.pas);
  if (centerMids.length > 0) return centerMids[0].slotIndex;
  const forwards = homeActors
    .filter((a) => a.role === "FW")
    .sort((a, b) => b.computed.attackUltPower - a.computed.attackUltPower);
  return forwards[0]?.slotIndex ?? homeActors[9]?.slotIndex ?? 0;
}

function resetPitchPositions(
  homeActors: MatchActor[],
  awayActors: MatchActor[],
  homeFormation: FormationId,
  awayFormation: FormationId,
  phase: MatchPhase,
  carrierSlot: number,
  isKickoffCenter: boolean,
  awayCarrierSlotInput?: number,
  turnoverPos?: { x: number; y: number }
): {
  homeActors: MatchActor[];
  awayActors: MatchActor[];
  ballX: number;
  ballY: number;
  awayCarrierSlot: number;
} {
  const hSlots = FORMATIONS[homeFormation].slots;
  const aSlots = FORMATIONS[awayFormation].slots;
  const awayCarrierSlot =
    awayCarrierSlotInput !== undefined
      ? awayCarrierSlotInput
      : getKickoffCarrierSlot(awayActors);

  const nextHome = homeActors.map((a) => {
    const slot = hSlots[a.slotIndex];
    let x = slot ? (phase === "ATTACK" ? slot.attackX : slot.defenseX) : 50;
    let y = slot ? (phase === "ATTACK" ? slot.attackY : slot.defenseY) : 50;
    if (isKickoffCenter && phase === "ATTACK") {
      // Spread teammates cleanly across attacking & midfield lanes; kickoff carrier at (50, 50)
      if (a.slotIndex === carrierSlot) {
        x = 50;
        y = 50;
      } else if (a.role === "MF") {
        // Keep own midfield teammates ready on Home's side of midfield for the real kickoff tap-back!
        x = clamp(x, 34, 46);
      } else if (a.role === "FW") {
        // Keep forwards near the attacking edge ready to receive passes toward PA
        x = clamp(x + 8, 66, 86);
      }
    } else if (phase === "DEFENSE" && isKickoffCenter) {
      // Compact defensive shape ready to press Rival kickoff & passing lanes
      if (a.role === "MF") {
        x = clamp(x + 6, 36, 48);
      } else if (a.role === "FW") {
        x = clamp(x, 48, 62);
      }
    }
    return { ...a, pitchX: x, pitchY: y };
  });

  const nextAway = awayActors.map((a) => {
    const slot = aSlots[a.slotIndex];
    const baseX = slot ? (phase === "ATTACK" ? slot.defenseX : slot.attackX) : 50;
    const baseY = slot ? (phase === "ATTACK" ? slot.defenseY : slot.attackY) : 50;
    let x = 100 - baseX;
    let y = baseY;
    if (phase === "DEFENSE") {
      if (isKickoffCenter) {
        if (a.slotIndex === awayCarrierSlot) {
          // Rival kickoff starts right at center circle (50, 50) — must pass/dribble into Home's PA!
          x = 50;
          y = 50;
        } else if (a.role === "FW") {
          // Rival forwards wait near attacking third / edge of Home's PA (x ~ 22..36) for passes
          x = clamp(x - 6, 20, 38);
        } else if (a.role === "MF") {
          x = clamp(x, 42, 62);
        }
      } else if (a.slotIndex === awayCarrierSlot && turnoverPos) {
        // After stealing/saving, Rival builds up from midfield/transition zone (not teleported into PA!)
        x = clamp(turnoverPos.x, 40, 74);
        y = clamp(turnoverPos.y, 18, 82);
      } else if (a.role === "FW") {
        x = clamp(x, 22, 42);
      }
    }
    return { ...a, pitchX: x, pitchY: y };
  });

  const homeCarrier = nextHome[carrierSlot];
  const awayCarrier = nextAway[awayCarrierSlot];
  const ballX = isKickoffCenter
    ? 50
    : phase === "ATTACK"
    ? homeCarrier?.pitchX ?? 50
    : awayCarrier?.pitchX ?? 52;
  const ballY = isKickoffCenter
    ? 50
    : phase === "ATTACK"
    ? homeCarrier?.pitchY ?? 50
    : awayCarrier?.pitchY ?? 50;

  return {
    homeActors: nextHome,
    awayActors: nextAway,
    ballX,
    ballY,
    awayCarrierSlot,
  };
}

/**
 * Living-Pitch 22-Player Tactical Movement after EVERY Pass, Dribble, or Ult:
 * - Attacking teammates move forward into prime shooting placements around/inside the Penalty Area.
 * - Defending players close down the ball (closest 3 pressers move directly toward the ball to steal/intercept),
 *   while remaining defenders drop compactly to protect their Penalty Area!
 */
export function advancePitchMovement(
  homeActors: MatchActor[],
  awayActors: MatchActor[],
  attackingSide: "HOME" | "AWAY",
  ballX: number,
  ballY: number,
  carrierSlotIndex: number
): { homeActors: MatchActor[]; awayActors: MatchActor[] } {
  const moveSide = (
    actors: MatchActor[],
    isAttacking: boolean,
    side: "HOME" | "AWAY"
  ): MatchActor[] => {
    const dir = side === "HOME" ? 1 : -1; // HOME attacks +X (toward 97), AWAY attacks -X (toward 3)

    // For defending side, pick closest 3 outfielders to the ball to actively press & try to steal!
    const presserSlots = new Set<number>();
    if (!isAttacking) {
      actors
        .filter((a) => a.role !== "GK")
        .map((a) => ({
          slot: a.slotIndex,
          d: Math.hypot(a.pitchX - ballX, a.pitchY - ballY),
        }))
        .filter((item) => item.d <= MAX_DRIBBLE_DEFENSE_DISTANCE)
        .sort((a, b) => a.d - b.d)
        .slice(0, 3)
        .forEach((item) => presserSlots.add(item.slot));
    }

    return actors.map((actor) => {
      // Ball carrier holds the exact new ball coordinate from the pass/dribble!
      if (isAttacking && actor.slotIndex === carrierSlotIndex) {
        return { ...actor, pitchX: ballX, pitchY: ballY };
      }

      // Goalkeeper stays in the goal box & tracks ball Y angle
      if (actor.role === "GK") {
        const homeGkX = side === "HOME" ? (isAttacking ? 11 : 7) : isAttacking ? 89 : 93;
        const targetY = clamp(50 + (ballY - 50) * 0.24, 42, 58);
        return {
          ...actor,
          pitchX: homeGkX,
          pitchY: Math.round(actor.pitchY + (targetY - actor.pitchY) * 0.45),
        };
      }

      if (isAttacking) {
        // ATTACKING MOVEMENT: push forward until reaching prime shooting placement inside/near PA!
        let targetX: number;
        let stepX: number;
        let targetY = actor.pitchY;

        if (actor.role === "FW") {
          const isSt = isCenterStrikerSlot(actor.slotLabel);
          // Strikers hunt the lethal Inside-PA shooting sweet spot (x=86..90 / x=10..14)!
          const goalSweetX = side === "HOME" ? (isSt ? 88 : 84) : isSt ? 12 : 16;
          targetX = goalSweetX;
          stepX = isSt ? 10 : 8;
          // Strikers drift slightly toward the central shooting corridor; wingers hold width near PA edge
          if (isSt) {
            targetY = clamp(actor.pitchY * 0.65 + 50 * 0.35, 34, 66);
          } else {
            const laneY = actor.pitchY < 50 ? 27 : 73;
            targetY = clamp(actor.pitchY * 0.7 + laneY * 0.3, 18, 82);
          }
        } else if (actor.role === "MF") {
          // Midfielders push into attacking support lanes to feed the strikers or threaten edge of PA
          const idealSupportX =
            side === "HOME"
              ? clamp(Math.max(actor.pitchX + 7, ballX + 4), 48, 76)
              : clamp(Math.min(actor.pitchX - 7, ballX - 4), 24, 52);
          targetX = idealSupportX;
          stepX = 8;
          targetY = clamp(actor.pitchY + (ballY - actor.pitchY) * 0.16, 15, 85);
        } else {
          // Defenders step up compactly to support midfield & prevent counter gaps
          const idealLineX =
            side === "HOME"
              ? clamp(ballX - 24, 24, 50)
              : clamp(ballX + 24, 50, 76);
          targetX = idealLineX;
          stepX = 6;
          targetY = clamp(actor.pitchY + (ballY - actor.pitchY) * 0.12, 18, 82);
        }

        const dx = targetX - actor.pitchX;
        const moveX = clamp(dx, -stepX, stepX);
        // Ensure attackers genuinely step forward if not yet in their target zone
        const forwardBias =
          (dir === 1 && actor.pitchX < targetX - 2) ||
          (dir === -1 && actor.pitchX > targetX + 2)
            ? moveX
            : moveX * 0.5;
        const nextX = clamp(Math.round(actor.pitchX + forwardBias), 10, 91);
        const nextY = clamp(
          Math.round(actor.pitchY + clamp(targetY - actor.pitchY, -7, 7)),
          14,
          86
        );
        return { ...actor, pitchX: nextX, pitchY: nextY };
      }

      // DEFENDING MOVEMENT: nearby defenders close down the ball to steal; others protect PA & lanes!
      if (presserSlots.has(actor.slotIndex)) {
        // Active ball pressers sprint directly toward the ball to contest & steal!
        const dx = ballX - actor.pitchX;
        const dy = ballY - actor.pitchY;
        const dist = Math.hypot(dx, dy);
        // Stop just in front of the ball carrier (dist ~ 6..9) so they visibly mark tightly!
        if (dist > 7) {
          const step = Math.min(12, Math.max(5, dist * 0.44));
          const ratio = step / dist;
          const nextX = clamp(Math.round(actor.pitchX + dx * ratio), 10, 90);
          const nextY = clamp(Math.round(actor.pitchY + dy * ratio), 14, 86);
          return { ...actor, pitchX: nextX, pitchY: nextY };
        }
        return actor;
      }

      // Remaining defenders & midfielders compact toward their own PA + ball Y-side
      let targetX: number;
      let stepX: number;
      if (actor.role === "DF") {
        targetX =
          side === "HOME"
            ? clamp(Math.min(actor.pitchX, ballX - 10), 14, 34)
            : clamp(Math.max(actor.pitchX, ballX + 10), 66, 86);
        stepX = 9;
      } else if (actor.role === "MF") {
        targetX =
          side === "HOME"
            ? clamp(ballX - 6, 22, 56)
            : clamp(ballX + 6, 44, 78);
        stepX = 8;
      } else {
        targetX =
          side === "HOME"
            ? clamp(ballX + 10, 34, 68)
            : clamp(ballX - 10, 32, 66);
        stepX = 7;
      }

      const nextX = clamp(
        Math.round(actor.pitchX + clamp(targetX - actor.pitchX, -stepX, stepX)),
        10,
        90
      );
      const nextY = clamp(
        Math.round(actor.pitchY + clamp((ballY - actor.pitchY) * 0.24, -7, 7)),
        14,
        86
      );
      return { ...actor, pitchX: nextX, pitchY: nextY };
    });
  };

  return {
    homeActors: moveSide(homeActors, attackingSide === "HOME", "HOME"),
    awayActors: moveSide(awayActors, attackingSide === "AWAY", "AWAY"),
  };
}

/**
 * Symmetrical Rival AI Tactical Planner:
 * - Rival MUST advance into or right at the edge of Home's PA (x <= 32) via PASS or DRIBBLE to score effectively!
 * - Far from PA -> Rival evaluates forward teammates (avoiding high-DEF Home markers!) to PASS or DRIBBLE closer to PA.
 * - Inside/Edge of Home PA (x <= 32) -> Rival goes for SHOOT / SHOOT ULT!
 * - Also identifies the closest 1..3 Home defenders near the ball / passing lane who press to steal!
 */
export function pickAwayThreat(
  awayActors: MatchActor[],
  homeActors: MatchActor[],
  awayCarrierSlot: number,
  awayBuildUpBonusPct: number,
  usedUltKeysThisHalf: string[],
  round: number,
  rng: () => number = Math.random,
  exhaustedHomeDefenders: number[] = [],
  isKickoffPass = false,
  awayActiveChain: AttackChainState | null = null,
  awayCounterBonusPct = 0,
  awayFlowGauge = 0
): IncomingThreat {
  const carrier =
    awayActors[awayCarrierSlot] ??
    awayActors.find((a) => a.role === "MF") ??
    awayActors[9];

  // Opening Kickoff: Rival passes cleanly back to one of their own Midfielders (weighted by PAS so play varies left/center/right!)
  if (isKickoffPass) {
    const kickoffMidCandidates = awayActors
      .filter((a) => a.slotIndex !== carrier.slotIndex && a.role === "MF")
      .map((a) => ({ actor: a, score: a.computed.stats.pas }))
      .sort((a, b) => b.score - a.score);
    const kickoffMid =
      pickWeightedPassCandidate(kickoffMidCandidates, rng, {
        maxScoreGap: 25,
        temperature: 14,
        maxPool: 4,
      })?.actor ??
      awayActors.find(
        (a) => a.slotIndex !== carrier.slotIndex && a.role === "DF"
      ) ??
      awayActors[5];

    if (kickoffMid) {
      const paInfo = getAwayPaShotInfo(carrier.pitchX, carrier.pitchY);
      const prox = evaluateHomeDefenderProximity(
        homeActors,
        carrier.pitchX,
        carrier.pitchY,
        "PASS",
        kickoffMid.pitchX,
        kickoffMid.pitchY
      );
      const nearbyHomeDefenders = Object.values(prox)
        .filter((p) => p.isNearBall)
        .sort((a, b) => a.dist - b.dist)
        .slice(0, 3)
        .map((p) => p.slotIndex);

      return {
        awayActorSlot: carrier.slotIndex,
        card: carrier.card,
        intent: "PASS",
        targetSlot: kickoffMid.slotIndex,
        targetShortName: kickoffMid.card.shortName,
        targetX: kickoffMid.pitchX,
        targetY: kickoffMid.pitchY,
        paInfo,
        nearbyHomeDefenders,
        suppressesDefense: false,
        isKickoffPass: true,
        ultName: `Kickoff Pass → ${kickoffMid.card.shortName}`,
        ultId: null,
        ultCategory: "PASS",
        ultPanelImage: "",
        threatAttackPower: Math.round(
          (carrier.computed.stats.pas * 0.65 + carrier.computed.stats.dri * 0.35) *
            1.2
        ),
        comboCount: 1,
        timeCost: PASS_DRIBBLE_MINUTES,
      };
    }
  }
  const paInfo = getAwayPaShotInfo(carrier.pitchX, carrier.pitchY);
  const activeHomeActors = homeActors.filter(
    (h) => !exhaustedHomeDefenders.includes(h.slotIndex)
  );
  const homePool = activeHomeActors.length > 0 ? activeHomeActors : homeActors;

  const unusedUlts = carrier.card.ults.filter(
    (u) =>
      !usedUltKeysThisHalf.includes(
        makeUltUsageKey("AWAY", carrier.slotIndex, u.id)
      )
  );
  const unusedShootUlt = unusedUlts.find((u) => u.category === "SHOOT") ?? null;
  const unusedPassUlt = unusedUlts.find((u) => u.category === "PASS") ?? null;
  const unusedDribbleUlt = unusedUlts.find((u) => u.category === "DRIBBLE") ?? null;

  // Measure active Home defense pressure right around the carrier
  const carrierProx = evaluateHomeDefenderProximity(
    homePool,
    carrier.pitchX,
    carrier.pitchY,
    "DRIBBLE",
    Math.max(12, carrier.pitchX - 18),
    carrier.pitchY
  );
  const nearbyDefendersNow = Object.values(carrierProx)
    .filter((p) => p.isNearBall)
    .map((p) => homePool.find((h) => h.slotIndex === p.slotIndex))
    .filter((h): h is MatchActor => Boolean(h));
  const heavyHomePress =
    nearbyDefendersNow.length >= 2 ||
    nearbyDefendersNow.some(
      (h) =>
        h.computed.baseDefensePower >= carrier.computed.baseAttackPower * 0.85 ||
        h.card.ults.some(
          (u) =>
            u.category === "DEFENSE" &&
            !usedUltKeysThisHalf.includes(makeUltUsageKey("HOME", h.slotIndex, u.id))
        )
    );

  // Evaluate forward Away teammates (for PASS / PASS ULT build-up or suppressing Edge-PA defense!)
  // Uses the EXACT same pass-completion math as Home (`computePassCompletionRates`)!
  const isRivalBackline = carrier.role === "GK" || carrier.role === "DF";
  const isRivalGk = carrier.role === "GK";
  const carrierPassSkill =
    carrier.computed.stats.pas * 0.7 + carrier.computed.stats.dri * 0.3;

  const rawPassPool = awayActors.filter(
    (cand) =>
      cand.slotIndex !== carrier.slotIndex &&
      cand.role !== "GK" &&
      (carrier.role === "GK" || cand.pitchX < carrier.pitchX + 4)
  );
  const forwardOnly = rawPassPool.filter((c) => c.pitchX < carrier.pitchX - 4);
  const candidatePool = forwardOnly.length > 0 ? forwardOnly : rawPassPool;

  const forwardCandidates = candidatePool
    .map((cand) => {
      const candPa = getAwayPaShotInfo(cand.pitchX, cand.pitchY);
      const passDist = Math.round(
        Math.hypot(cand.pitchX - carrier.pitchX, cand.pitchY - carrier.pitchY)
      );
      const isLongPass = passDist > 42;

      const homeThreats = homePool
        .filter((h) => h.role !== "GK" || cand.pitchX <= 14)
        .map((h) => {
          const dCarrier = Math.hypot(
            h.pitchX - carrier.pitchX,
            h.pitchY - carrier.pitchY
          );
          const dRec = Math.hypot(h.pitchX - cand.pitchX, h.pitchY - cand.pitchY);
          const dLane = pointToSegmentDist(
            h.pitchX,
            h.pitchY,
            carrier.pitchX,
            carrier.pitchY,
            cand.pitchX,
            cand.pitchY
          );
          const nearFactor =
            dRec <= 22
              ? (1 - dRec / 24) * 1.25
              : dLane <= 11 &&
                Math.min(dCarrier, dRec) <= MAX_PASS_INTERCEPTION_DISTANCE
              ? (1 - dLane / 13) * 0.9
              : 0;
          const defStatFactor = 0.65 + (h.computed.stats.def / 100) * 0.75;
          return nearFactor > 0
            ? h.computed.baseDefensePower * nearFactor * defStatFactor
            : 0;
        })
        .filter((t) => t > 0)
        .sort((a, b) => b - a);

      const homePressure = Math.round(
        homeThreats
          .slice(0, 3)
          .reduce(
            (sum, t, idx) =>
              sum + t * (idx === 0 ? 1.0 : idx === 1 ? 0.55 : 0.3),
            0
          )
      );

      const { normalSuccessPct: estNormalPct, ultSuccessPct: estUltPct } =
        computePassCompletionRates({
          carrierPassSkill,
          passDistance: passDist,
          isGkCarrier: isRivalGk,
          targetRole: cand.role,
          targetPitchX: cand.pitchX,
          targetPaInfo: candPa,
          defenseThreat: homePressure,
          receiverMarked: isReceiverMarked(
            homePool,
            cand.pitchX,
            cand.pitchY,
            "HOME"
          ),
          attackingSide: "AWAY",
        });
      const effectivePct = unusedPassUlt ? estUltPct : estNormalPct;

      const candHasShoot = cand.card.ults.some(
        (u) =>
          u.category === "SHOOT" &&
          !usedUltKeysThisHalf.includes(makeUltUsageKey("AWAY", cand.slotIndex, u.id))
      );
      const candHasBuildUlt = cand.card.ults.some(
        (u) =>
          (u.category === "PASS" || u.category === "DRIBBLE") &&
          !usedUltKeysThisHalf.includes(makeUltUsageKey("AWAY", cand.slotIndex, u.id))
      );

      const advanceX = clamp(carrier.pitchX - cand.pitchX, -12, 36);

      let score: number;
      if (isRivalBackline) {
        // Rival GK / DF build-up:
        // Smoothly prioritize the highest pass-success-chance outlet (especially MF!),
        // avoiding both sideways DF<->DF loops and low-percentage long bombs straight to ST.
        const roleBonus =
          cand.role === "MF"
            ? 34
            : cand.role === "DF"
            ? carrier.role === "GK"
              ? 14
              : -48
            : effectivePct >= 72 && passDist <= 36
            ? 12
            : -36;
        const distPen = Math.round(Math.max(0, passDist - 24) * 0.9);

        score =
          effectivePct * 2.5 +
          roleBonus +
          advanceX * 0.35 +
          (candHasBuildUlt ? 8 : 0) -
          distPen;
      } else {
        // Rival MF / FW attack: thread high-percentage balls into open PA finishers!
        const safePaBonus = candPa.isNearPa && effectivePct >= 58 ? 38 : 0;
        const lowChancePen =
          effectivePct < 55 ? -55 : effectivePct < 66 ? -18 : 0;
        const distPen = isLongPass ? -22 : 0;
        const threatPen = estNormalPct < 54 ? -16 : 0;

        score =
          effectivePct * 1.9 +
          safePaBonus +
          advanceX * 0.65 +
          (candHasShoot && effectivePct >= 58 ? 16 : 0) +
          (candHasBuildUlt ? 10 : 0) +
          (cand.role === "FW" && effectivePct >= 60 ? 12 : 0) +
          distPen +
          lowChancePen +
          threatPen;
      }

      return { cand, candPa, homePressure, estNormalPct, effectivePct, score };
    })
    .sort((a, b) => b.score - a.score);

  const bestPass =
    pickWeightedPassCandidate(forwardCandidates, rng, {
      maxScoreGap: isRivalBackline ? 20 : 42,
      temperature: isRivalBackline ? 14 : 22,
      maxPool: isRivalBackline ? 3 : 4,
    }) ?? forwardCandidates[0] ?? null;

  const awayExistingSteps = awayActiveChain?.steps ?? [];
  const awayChainBonus = awayActiveChain?.chainBonusPct ?? 0;
  const canChainMoreUlts = awayExistingSteps.length < MAX_CHAIN_ULTS;

  // Smart PC Suppression Check: Even at EDGE_PA (x 19..32), if facing strong Home defense and carrier has an unused
  // DRIBBLE ULT (to break directly into INSIDE_PA!) or PASS ULT (to feed a striker inside PA), deploy it first!
  const suppressWithEdgeBuildUlt =
    canChainMoreUlts &&
    paInfo.zone === "EDGE_PA" &&
    heavyHomePress &&
    (Boolean(unusedDribbleUlt) || (Boolean(unusedPassUlt) && Boolean(bestPass)));

  // 1. INSIDE HOME PA (or EDGE_PA when ready to shoot) -> SHOOT!
  // Uses the EXACT same shot power formula (`computeShotBaseAttackPower`), chain bonus, synergy, Flow, and clock cost as Home!
  if (paInfo.isNearPa && !suppressWithEdgeBuildUlt) {
    const chosenUlt = canChainMoreUlts ? unusedShootUlt : null;
    const awayFlowUsed = awayFlowGauge >= 100;
    const comboCount = Math.max(1, awayExistingSteps.length + (chosenUlt ? 1 : 0));
    const timeCost = chosenUlt ? ULT_BASE_MINUTES : PASS_DRIBBLE_MINUTES;

    const { power: threatAttackPower } = computeShotBaseAttackPower(
      carrier,
      chosenUlt,
      awayExistingSteps.map((s) => s.actor),
      awayChainBonus,
      awayBuildUpBonusPct,
      awayCounterBonusPct,
      awayFlowUsed,
      paInfo
    );

    const prox = evaluateHomeDefenderProximity(
      homePool,
      carrier.pitchX,
      carrier.pitchY,
      "SHOOT",
      4,
      50
    );
    const nearbyHomeDefenders = Object.values(prox)
      .filter((p) => p.isNearBall)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 3)
      .map((p) => p.slotIndex);

    return {
      awayActorSlot: carrier.slotIndex,
      card: carrier.card,
      intent: "SHOOT",
      targetSlot: null,
      targetShortName: null,
      targetX: 4,
      targetY: 50,
      paInfo,
      nearbyHomeDefenders,
      suppressesDefense: false,
      ultName: chosenUlt
        ? comboCount > 1
          ? `${comboCount}× CHAIN: ${chosenUlt.name}`
          : chosenUlt.name
        : "Rival PA Shot",
      ultId: chosenUlt?.id ?? null,
      ultCategory: chosenUlt?.category ?? "SHOOT",
      ultPanelImage: chosenUlt ? pickRandomUltPanel(carrier.card, undefined, rng) : "",
      threatAttackPower,
      comboCount,
      usedFlow: awayFlowUsed,
      timeCost,
    };
  }

  // 2. BUILD-UP / DEFENSE SUPPRESSION (PASS ULT or DRIBBLE ULT when facing strong press!)
  // Goalkeepers and defenders pass out from the back whenever an outlet exists.
  const preferDribble =
    carrier.role !== "GK" &&
    carrier.role !== "DF" &&
    (!bestPass ||
      bestPass.effectivePct < 48 ||
      ((Boolean(unusedDribbleUlt) &&
        canChainMoreUlts &&
        (!unusedPassUlt || (heavyHomePress && rng() < 0.6))) ||
        (!unusedPassUlt &&
          carrier.computed.stats.dri >= carrier.computed.stats.pas + 8 &&
          rng() < 0.45)));

  if (!preferDribble && bestPass) {
    const target = bestPass.cand;
    // Smart AI: fires PASS ULT to suppress tight Home defense or thread into Home's PA!
    const usePassUlt =
      canChainMoreUlts &&
      Boolean(unusedPassUlt) &&
      (heavyHomePress || bestPass.candPa.isNearPa || bestPass.homePressure > 45 || rng() < 0.65);
    const chosenUlt = usePassUlt ? unusedPassUlt : null;
    const awayFlowUsed = Boolean(chosenUlt && awayFlowGauge >= 100);
    const awayFlowMult = awayFlowUsed ? FLOW_MULTIPLIER : 1.0;

    // Identical pass power formula to Home `resolveTacticalPass`!
    const threatAttackPower = chosenUlt
      ? Math.round(
          computeUltActionPower(
            carrier,
            chosenUlt,
            awayChainBonus + awayCounterBonusPct
          ) * awayFlowMult
        )
      : Math.round(
          (carrier.computed.stats.pas * 0.65 + carrier.computed.stats.dri * 0.35) *
            carrier.computed.affinityMultiplier *
            (1 + awayCounterBonusPct)
        );

    const prox = evaluateHomeDefenderProximity(
      homePool,
      carrier.pitchX,
      carrier.pitchY,
      "PASS",
      target.pitchX,
      target.pitchY
    );
    const nearbyHomeDefenders = Object.values(prox)
      .filter((p) => p.isNearBall)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 3)
      .map((p) => p.slotIndex);

    return {
      awayActorSlot: carrier.slotIndex,
      card: carrier.card,
      intent: "PASS",
      targetSlot: target.slotIndex,
      targetShortName: target.card.shortName,
      targetX: target.pitchX,
      targetY: target.pitchY,
      paInfo,
      nearbyHomeDefenders,
      suppressesDefense: Boolean(chosenUlt),
      ultName: chosenUlt ? chosenUlt.name : `Pass → ${target.card.shortName}`,
      ultId: chosenUlt?.id ?? null,
      ultCategory: "PASS",
      ultPanelImage: chosenUlt ? pickRandomUltPanel(carrier.card, undefined, rng) : "",
      threatAttackPower,
      comboCount: Math.max(1, awayExistingSteps.length + (chosenUlt ? 1 : 0)),
      usedFlow: awayFlowUsed,
      timeCost: PASS_DRIBBLE_MINUTES,
    };
  }

  // DRIBBLE / DRIBBLE ULT toward Home's PA (identical distance & power formula to Home `resolveTacticalDribble`!)
  const useDribbleUlt =
    canChainMoreUlts &&
    Boolean(unusedDribbleUlt) &&
    (heavyHomePress || paInfo.zone !== "OWN_HALF" || rng() < 0.7);
  const chosenUlt = useDribbleUlt ? unusedDribbleUlt : null;
  const awayFlowUsed = Boolean(chosenUlt && awayFlowGauge >= 100);
  const awayFlowMult = awayFlowUsed ? FLOW_MULTIPLIER : 1.0;

  const dribbleDestX = chosenUlt
    ? clamp(carrier.pitchX - DRIBBLE_ULT_ADVANCE, 12, 76)
    : clamp(carrier.pitchX - NORMAL_DRIBBLE_ADVANCE, 14, 76);
  const dribbleDestY = chosenUlt
    ? clamp(carrier.pitchY * 0.55 + 50 * 0.45, 28, 72)
    : clamp(carrier.pitchY + (carrier.pitchY < 50 ? 4 : -4), 20, 80);

  const threatAttackPower = chosenUlt
    ? Math.round(
        computeUltActionPower(
          carrier,
          chosenUlt,
          awayChainBonus + awayCounterBonusPct
        ) *
          awayFlowMult *
          0.9
      )
    : Math.round(
        (carrier.computed.stats.dri * 0.55 +
          carrier.computed.stats.pac * 0.3 +
          carrier.computed.stats.phy * 0.15) *
          carrier.computed.affinityMultiplier *
          (1 + awayCounterBonusPct) *
          0.92
      );

  const prox = evaluateHomeDefenderProximity(
    homePool,
    carrier.pitchX,
    carrier.pitchY,
    "DRIBBLE",
    dribbleDestX,
    dribbleDestY
  );
  const nearbyHomeDefenders = Object.values(prox)
    .filter((p) => p.isNearBall)
    .sort((a, b) => a.dist - b.dist)
    .slice(0, 3)
    .map((p) => p.slotIndex);

  return {
    awayActorSlot: carrier.slotIndex,
    card: carrier.card,
    intent: "DRIBBLE",
    targetSlot: null,
    targetShortName: null,
    targetX: dribbleDestX,
    targetY: dribbleDestY,
    paInfo,
    nearbyHomeDefenders,
    suppressesDefense: Boolean(chosenUlt),
    ultName: chosenUlt ? chosenUlt.name : "Rival Dribble",
    ultId: chosenUlt?.id ?? null,
    ultCategory: "DRIBBLE",
    ultPanelImage: chosenUlt ? pickRandomUltPanel(carrier.card, undefined, rng) : "",
    threatAttackPower,
    comboCount: Math.max(1, awayExistingSteps.length + (chosenUlt ? 1 : 0)),
    usedFlow: awayFlowUsed,
    timeCost: PASS_DRIBBLE_MINUTES,
  };
}

function pickAwayDefenderNear(
  awayActors: MatchActor[],
  x: number,
  y: number,
  includeGk: boolean
): MatchActor {
  const pool = includeGk
    ? awayActors
    : awayActors.filter((a) => a.role !== "GK");
  const sorted = [...pool].sort((a, b) => {
    const da = Math.hypot(a.pitchX - x, a.pitchY - y);
    const db = Math.hypot(b.pitchX - x, b.pitchY - y);
    return da - db;
  });
  return sorted[0] ?? awayActors[0];
}

function pickAwayShotDefenders(
  awayActors: MatchActor[],
  shooterX: number,
  shooterY: number,
  usedUltKeysThisHalf: string[],
  exhaustedAwayDefenders: number[],
  onlyGkInPa: boolean,
  allowDefenseUlt: boolean,
  awayFlowGauge: number,
  rng: () => number
): {
  stopper: MatchActor;
  defenders: MatchActor[];
  defenseUlt: CharacterUlt | null;
  usedUltKeys: string[];
  nonUltSlots: number[];
  awayPower: number;
  usedFlow: boolean;
} {
  const proxMap = evaluateDefenderProximity(
    awayActors,
    shooterX,
    shooterY,
    "SHOOT",
    96,
    50,
    "AWAY"
  );
  const exhaustedSet = new Set(exhaustedAwayDefenders);
  const allExhausted = exhaustedSet.size >= awayActors.length;
  const availablePool = awayActors.filter(
    (a) => allExhausted || !exhaustedSet.has(a.slotIndex)
  );
  const pool = availablePool.length > 0 ? availablePool : awayActors;
  const gk = pool.find((a) => a.role === "GK") ?? awayActors.find((a) => a.role === "GK");

  let selected: MatchActor[];
  if (onlyGkInPa && gk) {
    selected = [gk];
  } else {
    const ranked = [...pool]
      .filter((a) => a.role === "GK" || a.role === "DF" || proxMap[a.slotIndex]?.isNearBall)
      .sort((a, b) => {
        const pa = proxMap[a.slotIndex];
        const pb = proxMap[b.slotIndex];
        if (Boolean(pa?.isNearBall) !== Boolean(pb?.isNearBall)) {
          return pa?.isNearBall ? -1 : 1;
        }
        const aHasUlt =
          allowDefenseUlt &&
          a.card.ults.some(
            (u) =>
              u.category === "DEFENSE" &&
              !usedUltKeysThisHalf.includes(makeUltUsageKey("AWAY", a.slotIndex, u.id))
          );
        const bHasUlt =
          allowDefenseUlt &&
          b.card.ults.some(
            (u) =>
              u.category === "DEFENSE" &&
              !usedUltKeysThisHalf.includes(makeUltUsageKey("AWAY", b.slotIndex, u.id))
          );
        if (aHasUlt !== bHasUlt) return aHasUlt ? -1 : 1;
        const powA = computeSingleDefenderPower(a, null, pa?.proximityMult ?? 1.0);
        const powB = computeSingleDefenderPower(b, null, pb?.proximityMult ?? 1.0);
        return powB - powA;
      });
    // Mirror Home AUTO defense (1..2 defenders, up to 2 on shots)
    selected = ranked.slice(0, Math.min(2, ranked.length));
    if (selected.length === 0) selected = [awayActors[0]];
  }

  const usedUltKeys: string[] = [];
  const nonUltSlots: number[] = [];
  let sumDef = 0;
  let leadStopper = selected[0];
  let leadDefenseUlt: CharacterUlt | null = null;

  for (const actor of selected) {
    const proxMult = proxMap[actor.slotIndex]?.proximityMult ?? 1.0;
    const unusedDef = allowDefenseUlt
      ? actor.card.ults.find(
          (u) =>
            u.category === "DEFENSE" &&
            !usedUltKeysThisHalf.includes(
              makeUltUsageKey("AWAY", actor.slotIndex, u.id)
            )
        ) ?? null
      : null;

    if (unusedDef) {
      usedUltKeys.push(makeUltUsageKey("AWAY", actor.slotIndex, unusedDef.id));
      if (!leadDefenseUlt) {
        leadStopper = actor;
        leadDefenseUlt = unusedDef;
      }
    } else {
      nonUltSlots.push(actor.slotIndex);
    }

    sumDef += computeSingleDefenderPower(actor, unusedDef, proxMult);
  }

  const defenseComboMult = getDefenseComboMultiplier(selected.length);
  const synergy = findComboSynergy(selected.map((a) => a.card.characterKey));
  const synergyBonus = synergy ? synergy.bonusPct : 0;
  const usedFlow = awayFlowGauge >= 100;
  const flowMult = usedFlow ? FLOW_MULTIPLIER : 1.0;
  const awayPower = Math.round(
    sumDef *
      defenseComboMult *
      (1 + synergyBonus) *
      flowMult *
      (0.94 + rng() * 0.12)
  );

  return {
    stopper: leadStopper,
    defenders: selected,
    defenseUlt: leadDefenseUlt,
    usedUltKeys,
    nonUltSlots,
    awayPower,
    usedFlow,
  };
}

function advanceClock(
  state: MatchState,
  minutesElapsed: number,
  _isAttackContinuing: boolean,
  rng: () => number = Math.random,
  goalScored = false
): {
  nextMinute: number;
  eventMinute: number;
  eventAddedMinute?: number;
  nextHalf: 1 | 2;
  inAddedTime: boolean;
  addedTimeMinutes: number;
  addedTimeElapsed: number;
  addedTimeJustAnnounced: { half: 1 | 2; minutes: number } | null;
  enterHalftime: boolean;
  isFinished: boolean;
} {
  const limit = state.half === 1 ? HALF_TIME_MINUTE : state.maxMinutes;
  const delta = Math.max(0, minutesElapsed);

  // Already in Added / Extra Time:
  // If a goal is scored OR once added minutes are used up, blow the whistle immediately to end the half!
  if (state.inAddedTime) {
    const nextAddedElapsed = state.addedTimeElapsed + Math.max(1, delta);
    const reachedStoppageEnd =
      goalScored || nextAddedElapsed >= state.addedTimeMinutes;
    const displayAdded = Math.min(nextAddedElapsed, state.addedTimeMinutes);

    if (reachedStoppageEnd) {
      return {
        nextMinute: limit,
        eventMinute: limit,
        eventAddedMinute: displayAdded,
        nextHalf: state.half,
        inAddedTime: true,
        addedTimeMinutes: state.addedTimeMinutes,
        addedTimeElapsed: displayAdded,
        addedTimeJustAnnounced: null,
        enterHalftime: state.half === 1,
        isFinished: state.half === 2,
      };
    }

    return {
      nextMinute: limit,
      eventMinute: limit,
      eventAddedMinute: nextAddedElapsed,
      nextHalf: state.half,
      inAddedTime: true,
      addedTimeMinutes: state.addedTimeMinutes,
      addedTimeElapsed: nextAddedElapsed,
      addedTimeJustAnnounced: null,
      enterHalftime: false,
      isFinished: false,
    };
  }

  const rawNext = state.minute + delta;

  // Crossing 45' (1st half) or 90' (2nd half) -> Announce real-football Added Time (+1'..+8') instead of ending immediately!
  if (rawNext >= limit) {
    const addedMinutes = clamp(1 + Math.floor(rng() * 8), 1, 8);

    return {
      nextMinute: limit,
      eventMinute: limit,
      nextHalf: state.half,
      inAddedTime: true,
      addedTimeMinutes: addedMinutes,
      addedTimeElapsed: 0,
      addedTimeJustAnnounced: { half: state.half, minutes: addedMinutes },
      enterHalftime: false,
      isFinished: false,
    };
  }

  return {
    nextMinute: rawNext,
    eventMinute: rawNext,
    nextHalf: state.half,
    inAddedTime: false,
    addedTimeMinutes: 0,
    addedTimeElapsed: 0,
    addedTimeJustAnnounced: null,
    enterHalftime: false,
    isFinished: false,
  };
}

function syncActorCooldownFlags(
  actors: MatchActor[],
  usedUltKeys: string[],
  phase: MatchPhase
): MatchActor[] {
  return actors.map((a) => {
    const phaseUlts = a.card.ults.filter((u) =>
      phase === "ATTACK" ? u.category !== "DEFENSE" : u.category === "DEFENSE"
    );
    const anyReady = phaseUlts.some(
      (u) => !usedUltKeys.includes(makeUltUsageKey(a.side, a.slotIndex, u.id))
    );
    return { ...a, cooldown: phaseUlts.length > 0 && !anyReady ? 1 : 0 };
  });
}

// ============================================================================
// CREATE MATCH STATE (STARTS AT CENTER 50, 50!)
// ============================================================================

export function createMatchState(
  stage: RivalStage,
  playerLineup: string[],
  ownedCards: Record<string, OwnedCardState>,
  homeFormation: FormationId,
  benchCardIds: string[] = [],
  rng: () => number = Math.random
): MatchState {
  const homeForm = FORMATIONS[homeFormation];
  const awayForm = FORMATIONS[stage.formation];

  const baseHome: MatchActor[] = homeForm.slots.map((slot, idx) => {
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
      pitchX: slot.attackX,
      pitchY: slot.attackY,
      cooldown: 0,
      goalsScored: 0,
      savesMade: 0,
    };
  });

  const usedCharKeys = new Set(baseHome.map((a) => a.card.characterKey));
  const benchActors: MatchActor[] = [];
  for (const id of benchCardIds) {
    if (benchActors.length >= 5) break;
    const card = CARD_BY_ID[id];
    if (!card || usedCharKeys.has(card.characterKey)) continue;
    const computed = computeCardStats(card, ownedCards[id]);
    benchActors.push({
      slotIndex: benchActors.length,
      side: "HOME",
      role: card.bestPosition,
      slotLabel: `SUB ${benchActors.length + 1}`,
      card,
      computed,
      pitchX: 50,
      pitchY: 50,
      cooldown: 0,
      goalsScored: 0,
      savesMade: 0,
    });
    usedCharKeys.add(card.characterKey);
  }

  const baseAway: MatchActor[] = awayForm.slots.map((slot, idx) => {
    const cardId = stage.opponentLineup[idx] ?? "facility_dfc_n";
    const card = CARD_BY_ID[cardId] ?? CARD_BY_ID["facility_dfc_n"];
    const cardOverride = stage.opponentCardStates?.[cardId];
    const computed = computeCardStats(
      card,
      cardOverride ?? { level: stage.opponentLevel, stars: stage.opponentStars },
      slot.role
    );
    return {
      slotIndex: idx,
      side: "AWAY",
      role: slot.role,
      slotLabel: slot.label,
      card,
      computed,
      pitchX: 100 - slot.defenseX,
      pitchY: slot.defenseY,
      cooldown: 0,
      goalsScored: 0,
      savesMade: 0,
    };
  });

  const kickoffSide: "HOME" | "AWAY" = rng() < 0.5 ? "HOME" : "AWAY";
  const initialPhase: MatchPhase = kickoffSide === "HOME" ? "ATTACK" : "DEFENSE";
  const initialCarrier = getKickoffCarrierSlot(baseHome);
  const initialAwayCarrier = getKickoffCarrierSlot(baseAway);

  const positioned = resetPitchPositions(
    baseHome,
    baseAway,
    homeFormation,
    stage.formation,
    initialPhase,
    initialCarrier,
    true,
    initialAwayCarrier
  );

  const initialThreat =
    initialPhase === "DEFENSE"
      ? pickAwayThreat(
          positioned.awayActors,
          positioned.homeActors,
          positioned.awayCarrierSlot,
          0,
          [],
          1,
          rng,
          [],
          true
        )
      : null;

  return {
    stage,
    homeFormation,
    awayFormation: stage.formation,
    homeActors: positioned.homeActors,
    awayActors: positioned.awayActors,
    benchActors,
    subsUsed: 0,
    round: 1,
    minute: 0,
    maxMinutes: MATCH_MINUTES,
    half: 1,
    inAddedTime: false,
    addedTimeMinutes: 0,
    addedTimeElapsed: 0,
    addedTimeJustAnnounced: null,
    usedUltKeysThisHalf: [],
    ultsUsedThisHalf: 0,
    activeChain: null,
    extraTimeFinalAttack: false,
    isHalftime: false,
    kickoffSide,
    isKickoffPass: true,
    phase: initialPhase,
    homeScore: 0,
    awayScore: 0,
    flowGauge: 25,
    awayFlowGauge: 25,
    counterBonusPct: 0,
    awayCounterBonusPct: 0,
    dribbleBonusPct: 0,
    ballCarrierSlot: initialCarrier,
    awayBallCarrierSlot: positioned.awayCarrierSlot,
    awayBuildUpBonusPct: 0,
    awayActiveChain: null,
    exhaustedDefendersThisPossession: [],
    awayExhaustedDefendersThisPossession: [],
    lastPanels: {},
    incomingThreat: initialThreat,
    goalEvents: [],
    ballX: 50,
    ballY: 50,
    lastResolution: null,
    history: [],
    isFinished: false,
  };
}

// ============================================================================
// TACTICAL PASS (NORMAL PASS OR PASS ULT -> STARTS/EXTENDS 3-ULT CHAIN!)
// ============================================================================

export function resolveTacticalPass(
  state: MatchState,
  targetSlot: number,
  ultId: string | null = null,
  flowArmed = false,
  rng: () => number = Math.random
): MatchState {
  if (state.isFinished || state.isHalftime || state.phase !== "ATTACK") {
    return state;
  }
  const carrier = state.homeActors[state.ballCarrierSlot];
  const target = state.homeActors[targetSlot];
  if (!carrier || !target || targetSlot === state.ballCarrierSlot) return state;

  const passEval = evaluatePassTarget(state, targetSlot);
  if (!passEval) return state;

  // Mandatory Kickoff Pass rule (match start, after every goal, and 2nd-half start):
  // You MUST execute the 100% kickoff pass back to your own Midfielder — no other pass targets or Ults allowed!
  if (state.isKickoffPass && !passEval.isKickoffTarget) {
    return state;
  }

  // Validate requested PASS ULT (must exist, be PASS category, unused this half, and chain < MAX_CHAIN_ULTS; blocked during mandatory kickoff!)
  const existingSteps = state.activeChain?.steps ?? [];
  let chosenUlt: CharacterUlt | null = null;
  if (!state.isKickoffPass && ultId && existingSteps.length < MAX_CHAIN_ULTS) {
    const found = carrier.card.ults.find(
      (u) =>
        u.id === ultId &&
        u.category === "PASS" &&
        isUltAvailableThisHalf(state, "HOME", carrier.slotIndex, u.id)
    );
    if (found) chosenUlt = found;
  }

  // Both normal Pass and Pass Ult take 3 minutes!
  const minutesElapsed = PASS_DRIBBLE_MINUTES;

  const flowUsed = Boolean(chosenUlt && flowArmed && state.flowGauge >= 100);
  const nextUsedUltKeys = [...state.usedUltKeysThisHalf];
  const nextLastPanels = { ...state.lastPanels };
  let nextUltsUsedCount = state.ultsUsedThisHalf;

  let carrierPanel = "";
  if (chosenUlt) {
    nextUsedUltKeys.push(makeUltUsageKey("HOME", carrier.slotIndex, chosenUlt.id));
    nextUltsUsedCount += 1;
    carrierPanel = pickRandomUltPanel(
      carrier.card,
      nextLastPanels[carrier.card.characterKey],
      rng
    );
    if (carrierPanel) nextLastPanels[carrier.card.characterKey] = carrierPanel;
  }

  // Check if nearby rival interceptor counters with an unused DEFENSE ULT (ULT vs ULT!)
  const interceptor =
    passEval.bestInterceptor ??
    pickAwayDefenderNear(state.awayActors, target.pitchX, target.pitchY, false);

  let rivalDefenseUlt: CharacterUlt | null = null;
  if (!passEval.isKickoffTarget && chosenUlt && passEval.bestInterceptor) {
    const availDef = getAvailableUltsForActor(state, passEval.bestInterceptor, ["DEFENSE"]);
    if (availDef.length > 0) {
      rivalDefenseUlt = availDef[0];
      nextUsedUltKeys.push(
        makeUltUsageKey("AWAY", passEval.bestInterceptor.slotIndex, rivalDefenseUlt.id)
      );
    }
  }

  const chainBonus = state.activeChain?.chainBonusPct ?? 0;
  const flowMult = flowUsed ? FLOW_MULTIPLIER : 1.0;
  const awayPassProx = evaluateDefenderProximity(
    state.awayActors,
    carrier.pitchX,
    carrier.pitchY,
    "PASS",
    target.pitchX,
    target.pitchY,
    "AWAY"
  );
  const awayFlowUsed = Boolean(rivalDefenseUlt && (state.awayFlowGauge ?? 25) >= 100);
  const awayFlowMult = awayFlowUsed ? FLOW_MULTIPLIER : 1.0;

  let homePower: number;
  let awayPower: number;
  let success: boolean;
  let isGood: boolean;
  let ultVsClash: UltVsClashData | null = null;

  if (passEval.isKickoffTarget && !chosenUlt) {
    // Guaranteed real-football kickoff pass back to your own Midfield!
    homePower = Math.round(
      carrier.computed.stats.pas * 0.7 + carrier.computed.stats.dri * 0.3
    );
    awayPower = 0;
    success = true;
    isGood = false;
  } else if (chosenUlt) {
    homePower = Math.round(
      computeUltActionPower(carrier, chosenUlt, chainBonus + state.counterBonusPct) *
        flowMult
    );
    if (rivalDefenseUlt) {
      const interceptorProx = awayPassProx[interceptor.slotIndex]?.proximityMult ?? 1.0;
      awayPower = Math.round(
        computeSingleDefenderPower(interceptor, rivalDefenseUlt, interceptorProx) *
          awayFlowMult *
          (0.94 + rng() * 0.12)
      );
      const winChance = computeSoftClashWinChance(
        homePower,
        awayPower,
        1.14,
        0.24,
        0.9
      );
      success = rng() < winChance;
      isGood = success;
      const awayPanel = pickRandomUltPanel(interceptor.card, undefined, rng);
      ultVsClash = {
        clashType: "PASS_VS_DEFENSE",
        winner: success ? "HOME" : "AWAY",
        homeSide: {
          actor: carrier,
          ultName: chosenUlt.name,
          ultCategory: "PASS",
          impactWord: chosenUlt.impactWord,
          power: homePower,
          panelImage: carrierPanel,
          chainNames: [...existingSteps.map((s) => s.actor.card.shortName), carrier.card.shortName],
        },
        awaySide: {
          actor: interceptor,
          ultName: rivalDefenseUlt.name,
          ultCategory: "DEFENSE",
          impactWord: rivalDefenseUlt.impactWord,
          power: awayPower,
          panelImage: awayPanel,
        },
      };
    } else {
      awayPower = Math.max(
        30,
        Math.round(
          (passEval.defenseThreat * RIVAL_SUPPRESS_NON_ULT_MULT +
            passEval.distancePenaltyPct * 2.2) *
            (0.94 + rng() * 0.12)
        )
      );
      success = passEval.isKickoffTarget ? true : rng() * 100 < passEval.ultSuccessPct;
      isGood = success;
    }
  } else {
    // Normal Pass (midfield floor >= 50%, compressed defender threat!)
    homePower = Math.round(
      (carrier.computed.stats.pas * 0.65 + carrier.computed.stats.dri * 0.35) *
        carrier.computed.affinityMultiplier *
        (1 + state.counterBonusPct) *
        (0.94 + rng() * 0.12)
    );
    awayPower = Math.max(
      20,
      Math.round(passEval.defenseThreat * 0.85 * (0.94 + rng() * 0.12))
    );
    const rollPct = rng() * 100;
    success = rollPct < passEval.normalSuccessPct;
    isGood = success && rollPct < passEval.normalSuccessPct * 0.55;
  }

  // Build updated home positions: on Pass Ult / Good Pass, receiver pushes closer to PA!
  const nextTargetX = success
    ? clamp(target.pitchX + (chosenUlt ? 7 : isGood ? 4 : 1), 16, 89)
    : target.pitchX;
  const nextTargetY = target.pitchY;

  const updatedHomeBase = state.homeActors.map((a) =>
    a.slotIndex === targetSlot
      ? { ...a, pitchX: nextTargetX, pitchY: nextTargetY }
      : a
  );

  // Advance match clock; if time is up in Extra Time while a successful pass puts an attacker in the PA,
  // hold the whistle and grant a Final Attack Chance until a dribble, pass, or shot fails (or a goal is scored)!
  const clock = advanceClock(
    state,
    minutesElapsed,
    success,
    rng,
    !success && Boolean(state.extraTimeFinalAttack)
  );

  const receiverInPa = getPaShotInfo(nextTargetX, nextTargetY).isNearPa;
  const grantsExtraTimeFinalAttack =
    success &&
    state.inAddedTime &&
    (clock.enterHalftime || clock.isFinished) &&
    receiverInPa;

  const effectiveEnterHalftime = grantsExtraTimeFinalAttack
    ? false
    : clock.enterHalftime;
  const effectiveIsFinished = grantsExtraTimeFinalAttack
    ? false
    : clock.isFinished;

  // Build chain state when Pass Ult succeeds & match didn't end/halftime
  let nextActiveChain: AttackChainState | null = null;
  if (chosenUlt && success && !effectiveEnterHalftime && !effectiveIsFinished) {
    const newSteps: ChainStepRecord[] = [
      ...existingSteps,
      {
        slotIndex: carrier.slotIndex,
        actor: carrier,
        ult: chosenUlt,
        panelImage: carrierPanel,
        power: homePower,
      },
    ];
    if (newSteps.length < MAX_CHAIN_ULTS || grantsExtraTimeFinalAttack) {
      nextActiveChain = {
        steps: newSteps,
        chainBonusPct: newSteps.length === 1 ? 0.26 : 0.56,
        minutesBilled: (state.activeChain?.minutesBilled ?? 0) + minutesElapsed,
      };
    }
  }

  // When pass fails/is blocked:
  // - offense << defense -> CLEAN_STEAL directly to interceptor
  // - offense similar to defense -> LOOSE_DEFLECTION bouncing randomly to any nearby player (Home or Away)!
  const passBlockType = !success
    ? classifyPassDribbleBlock(homePower, awayPower)
    : null;
  const passLooseRecipient =
    !success && passBlockType === "LOOSE_DEFLECTION"
      ? pickLooseBallRecipient(
          updatedHomeBase,
          state.awayActors,
          interceptor.pitchX,
          interceptor.pitchY,
          rng,
          0.91,
          true
        )
      : null;

  const looseRecoveredByHome = passLooseRecipient?.side === "HOME";
  const nextPhase: MatchPhase =
    success || looseRecoveredByHome ? "ATTACK" : "DEFENSE";
  const nextDribbleBonus = success
    ? Math.min(
        MAX_DRIBBLE_BONUS,
        state.dribbleBonusPct + (chosenUlt ? 0.18 : isGood ? 0.12 : 0.05)
      )
    : 0;
  const nextFlow = clamp(
    (flowUsed ? 0 : state.flowGauge) + (chosenUlt ? 16 : success ? 10 : 6),
    0,
    100
  );
  const nextAwayFlow = clamp(
    (awayFlowUsed ? 0 : state.awayFlowGauge ?? 25) + (!success ? 18 : 10),
    0,
    100
  );
  const nextAwayCounterBonus =
    !success && !looseRecoveredByHome ? (passLooseRecipient ? 0.08 : 0.12) : 0;
  const combinedAwayExhausted =
    success && !passEval.isKickoffTarget && !rivalDefenseUlt && passEval.bestInterceptor
      ? Array.from(
          new Set([
            ...(state.awayExhaustedDefendersThisPossession ?? []),
            passEval.bestInterceptor.slotIndex,
          ])
        )
      : [];
  const nextAwayExhausted =
    nextPhase === "ATTACK" && combinedAwayExhausted.length < state.awayActors.length
      ? combinedAwayExhausted
      : [];

  const outcome: ClashOutcome = success
    ? isGood
      ? "GOOD_PASS"
      : "NORMAL_PASS"
    : "PASS_FAIL";

  const participants: ActionParticipant[] = [
    ...existingSteps.map((s) => ({
      actor: s.actor,
      isLead: false,
      isScorer: false,
      hasMatchingUlt: true,
      usedUlt: true,
      ultStatus: "ULT" as const,
      actionName: s.ult.name,
      ultCategory: s.ult.category,
      contribution: s.power,
      panelImage: s.panelImage,
    })),
    {
      actor: carrier,
      isLead: true,
      isScorer: false,
      hasMatchingUlt: Boolean(chosenUlt),
      usedUlt: Boolean(chosenUlt),
      ultStatus: chosenUlt ? "ULT" : "NO_ULT",
      actionName: chosenUlt ? chosenUlt.name : isGood ? "Killer Pass" : "Normal Pass",
      ultCategory: chosenUlt?.category,
      contribution: homePower,
      panelImage: carrierPanel,
    },
  ];
  const ultParticipants = participants.filter((p) => p.usedUlt);

  const headline = passEval.isKickoffTarget
    ? `KICKOFF PASS!! ${carrier.card.shortName} → ${target.card.shortName}`
    : chosenUlt
    ? success
      ? grantsExtraTimeFinalAttack
        ? `FINAL ATTACK!! ${carrier.card.shortName} → ${target.card.shortName} (${
            existingSteps.length + 1
          }× CHAIN READY!)`
        : `PASS ULT!! ${carrier.card.shortName} → ${target.card.shortName} (${
            existingSteps.length + 1
          }× CHAIN READY!)`
      : passLooseRecipient
      ? `PASS ULT DEFLECTED!! LOOSE BALL → ${passLooseRecipient.actor.card.shortName}`
      : `PASS ULT INTERCEPTED BY ${interceptor.card.shortName}!!`
    : success
    ? grantsExtraTimeFinalAttack
      ? `FINAL ATTACK!! ${carrier.card.shortName} → ${target.card.shortName}`
      : isGood
      ? `GOOD PASS!! ${carrier.card.shortName} → ${target.card.shortName}`
      : `PASS → ${target.card.shortName}`
    : passLooseRecipient
    ? `PASS BLOCKED — LOOSE BALL → ${passLooseRecipient.actor.card.shortName}!!`
    : `PASS STOLEN BY ${interceptor.card.shortName}!!`;

  const subline = chosenUlt
    ? success
      ? grantsExtraTimeFinalAttack
        ? `${chosenUlt.name} finds ${target.card.shortName} in the PA! Extra-time final attack continues until a play fails or you score!`
        : `${chosenUlt.name} threads straight to ${target.card.shortName}! Chain another Pass/Dribble/Shoot Ult immediately!`
      : passLooseRecipient
      ? `${interceptor.card.shortName} deflected ${chosenUlt.name} (${homePower} vs ${awayPower}) — loose ball bounces to ${passLooseRecipient.actor.card.shortName} (${
          looseRecoveredByHome ? "YOUR BALL!" : "Rival ball!"
        })`
      : `${interceptor.card.shortName} read ${chosenUlt.name} and stole possession (${homePower} vs ${awayPower}).`
    : success
    ? `${target.card.shortName} receives the pass (+${Math.round(
        nextDribbleBonus * 100
      )}%).`
    : passLooseRecipient
    ? `${interceptor.card.shortName} blocked the pass (${homePower} vs ${awayPower}) — loose ball bounces to ${passLooseRecipient.actor.card.shortName} (${
        looseRecoveredByHome ? "YOUR BALL!" : "Rival ball!"
      })`
    : `Heavy marking around ${target.card.shortName} allowed ${interceptor.card.shortName} to cleanly steal the pass (${homePower} vs ${awayPower})!`;

  const resolvedBallEndX = success
    ? nextTargetX
    : passLooseRecipient
    ? passLooseRecipient.actor.pitchX
    : interceptor.pitchX;
  const resolvedBallEndY = success
    ? nextTargetY
    : passLooseRecipient
    ? passLooseRecipient.actor.pitchY
    : interceptor.pitchY;

  const resolution: RoundResolution = {
    round: state.round,
    actionType: chosenUlt ? "PASS_ULT" : "PASS",
    phase: "ATTACK",
    outcome,
    shotTier: success ? "GOAL" : "BLOCKED",
    matchMinute: clock.eventMinute,
    matchAddedMinute: clock.eventAddedMinute,
    minutesElapsed,
    ultPanelImage: carrierPanel,
    participants,
    ultParticipants,
    shouldShowCutIn: Boolean(chosenUlt),
    ultVsClash,
    scorerName: null,
    scorerShortName: null,
    synergyTitle: null,
    synergyPlayline: null,
    ballRecovered: success || looseRecoveredByHome,
    homeActor: carrier,
    awayActor: interceptor,
    homePower,
    awayPower,
    usedFlow: flowUsed,
    headline,
    subline,
    ballStartX: carrier.pitchX,
    ballStartY: carrier.pitchY,
    ballEndX: resolvedBallEndX,
    ballEndY: resolvedBallEndY,
  };

  let nextHomeActors = syncActorCooldownFlags(
    updatedHomeBase,
    nextUsedUltKeys,
    nextPhase
  );
  let nextAwayActors = syncActorCooldownFlags(
    state.awayActors,
    nextUsedUltKeys,
    nextPhase === "ATTACK" ? "DEFENSE" : "ATTACK"
  );
  let nextBallX = resolution.ballEndX;
  let nextBallY = resolution.ballEndY;
  let nextHomeCarrier = success ? targetSlot : state.ballCarrierSlot;
  let nextAwayCarrier = state.awayBallCarrierSlot;

  if (success) {
    // Living pitch: Home attackers run forward into PA shooting spots & Away defenders close down the ball!
    const moved = advancePitchMovement(
      nextHomeActors,
      nextAwayActors,
      "HOME",
      nextTargetX,
      nextTargetY,
      targetSlot
    );
    nextHomeActors = moved.homeActors;
    nextAwayActors = moved.awayActors;
  } else if (passLooseRecipient) {
    // Deflected loose ball stays right where the random nearby player picks it up!
    if (looseRecoveredByHome) {
      nextHomeCarrier = passLooseRecipient.actor.slotIndex;
    } else {
      nextAwayCarrier = passLooseRecipient.actor.slotIndex;
    }
    const movedLoose = advancePitchMovement(
      nextHomeActors,
      nextAwayActors,
      passLooseRecipient.side,
      passLooseRecipient.actor.pitchX,
      passLooseRecipient.actor.pitchY,
      passLooseRecipient.actor.slotIndex
    );
    nextHomeActors = movedLoose.homeActors;
    nextAwayActors = movedLoose.awayActors;
    nextBallX = passLooseRecipient.actor.pitchX;
    nextBallY = passLooseRecipient.actor.pitchY;
  } else {
    const stealAwaySlot =
      interceptor.role === "GK"
        ? getKickoffCarrierSlot(nextAwayActors)
        : interceptor.slotIndex;
    const stealCarrier = nextAwayActors[stealAwaySlot];
    const movedOnSteal = advancePitchMovement(
      nextHomeActors,
      nextAwayActors,
      "AWAY",
      stealCarrier.pitchX,
      stealCarrier.pitchY,
      stealAwaySlot
    );
    nextHomeActors = movedOnSteal.homeActors;
    nextAwayActors = movedOnSteal.awayActors;
    nextBallX = stealCarrier.pitchX;
    nextBallY = stealCarrier.pitchY;
    nextAwayCarrier = stealAwaySlot;
  }

  const nextThreat =
    !effectiveIsFinished && !effectiveEnterHalftime && nextPhase === "DEFENSE"
      ? pickAwayThreat(
          nextAwayActors,
          nextHomeActors,
          nextAwayCarrier,
          0,
          nextUsedUltKeys,
          state.round + 1,
          rng,
          [],
          false,
          null,
          nextAwayCounterBonus,
          nextAwayFlow
        )
      : null;

  return {
    ...state,
    homeActors: nextHomeActors,
    awayActors: nextAwayActors,
    round: state.round + 1,
    isKickoffPass: false,
    minute: clock.nextMinute,
    half: clock.nextHalf,
    inAddedTime: clock.inAddedTime,
    addedTimeMinutes: clock.addedTimeMinutes,
    addedTimeElapsed: clock.addedTimeElapsed,
    addedTimeJustAnnounced: clock.addedTimeJustAnnounced,
    usedUltKeysThisHalf: nextUsedUltKeys,
    ultsUsedThisHalf: nextUltsUsedCount,
    activeChain: nextActiveChain,
    extraTimeFinalAttack: grantsExtraTimeFinalAttack,
    isHalftime: effectiveEnterHalftime,
    phase: nextPhase,
    flowGauge: nextFlow,
    awayFlowGauge: nextAwayFlow,
    counterBonusPct: 0,
    awayCounterBonusPct: nextAwayCounterBonus,
    dribbleBonusPct: nextDribbleBonus,
    ballCarrierSlot: nextHomeCarrier,
    awayBallCarrierSlot: nextAwayCarrier,
    awayBuildUpBonusPct: 0,
    awayActiveChain: null,
    exhaustedDefendersThisPossession: [],
    awayExhaustedDefendersThisPossession: nextAwayExhausted,
    lastPanels: nextLastPanels,
    incomingThreat: nextThreat,
    ballX: nextBallX,
    ballY: nextBallY,
    lastResolution: resolution,
    history: [...state.history, resolution],
    isFinished: effectiveIsFinished,
  };
}

// ============================================================================
// TACTICAL DRIBBLE (NORMAL DRIBBLE OR DRIBBLE ULT -> SURGES TO PA!)
// ============================================================================

export function resolveTacticalDribble(
  state: MatchState,
  ultId: string | null = null,
  flowArmed = false,
  rng: () => number = Math.random
): MatchState {
  // Mandatory Kickoff Pass rule: cannot dribble until the 100% kickoff pass to own Midfield is played!
  if (
    state.isFinished ||
    state.isHalftime ||
    state.phase !== "ATTACK" ||
    state.isKickoffPass
  ) {
    return state;
  }
  const carrier = state.homeActors[state.ballCarrierSlot];
  if (!carrier) return state;

  const existingSteps = state.activeChain?.steps ?? [];
  let chosenUlt: CharacterUlt | null = null;
  if (ultId && existingSteps.length < MAX_CHAIN_ULTS) {
    const found = carrier.card.ults.find(
      (u) =>
        u.id === ultId &&
        u.category === "DRIBBLE" &&
        isUltAvailableThisHalf(state, "HOME", carrier.slotIndex, u.id)
    );
    if (found) chosenUlt = found;
  }

  // Both normal Pass and Pass Ult take 3 minutes!
  const minutesElapsed = PASS_DRIBBLE_MINUTES;

  const flowUsed = Boolean(chosenUlt && flowArmed && state.flowGauge >= 100);
  const nextUsedUltKeys = [...state.usedUltKeysThisHalf];
  const nextLastPanels = { ...state.lastPanels };
  let nextUltsUsedCount = state.ultsUsedThisHalf;

  let carrierPanel = "";
  if (chosenUlt) {
    nextUsedUltKeys.push(makeUltUsageKey("HOME", carrier.slotIndex, chosenUlt.id));
    nextUltsUsedCount += 1;
    carrierPanel = pickRandomUltPanel(
      carrier.card,
      nextLastPanels[carrier.card.characterKey],
      rng
    );
    if (carrierPanel) nextLastPanels[carrier.card.characterKey] = carrierPanel;
  }

  const dribbleEval = evaluateDribbleThreat(state);
  const marker =
    dribbleEval?.ultDefender ??
    dribbleEval?.bestMarker ??
    pickAwayDefenderNear(
      state.awayActors,
      Math.min(90, carrier.pitchX + 10),
      carrier.pitchY,
      false
    );

  // Nearby Rival defender with an unused DEFENSE Ult can fire it to block/steal BOTH Dribble Ult AND Normal Dribble!
  let rivalDefenseUlt: CharacterUlt | null = null;
  if (dribbleEval?.ultDefender && dribbleEval.ultDefenseSkill) {
    // Always counter a Dribble Ult; against Normal Dribble, only fire Defense Ult under heavy close pressure (>= 52)!
    if (chosenUlt || dribbleEval.defenseThreat >= 52) {
      rivalDefenseUlt = dribbleEval.ultDefenseSkill;
      nextUsedUltKeys.push(
        makeUltUsageKey(
          "AWAY",
          dribbleEval.ultDefender.slotIndex,
          rivalDefenseUlt.id
        )
      );
    }
  } else if (chosenUlt) {
    const availDef = getAvailableUltsForActor(state, marker, ["DEFENSE"]);
    if (availDef.length > 0) {
      rivalDefenseUlt = availDef[0];
      nextUsedUltKeys.push(
        makeUltUsageKey("AWAY", marker.slotIndex, rivalDefenseUlt.id)
      );
    }
  }

  const chainBonus = state.activeChain?.chainBonusPct ?? 0;
  const flowMult = flowUsed ? FLOW_MULTIPLIER : 1.0;
  const awayDribProx = evaluateDefenderProximity(
    state.awayActors,
    carrier.pitchX,
    carrier.pitchY,
    "DRIBBLE",
    clamp(
      carrier.pitchX +
        (chosenUlt ? DRIBBLE_ULT_ADVANCE : GOOD_DRIBBLE_ADVANCE),
      24,
      88
    ),
    carrier.pitchY,
    "AWAY"
  );
  const awayFlowUsed = Boolean(rivalDefenseUlt && (state.awayFlowGauge ?? 25) >= 100);
  const awayFlowMult = awayFlowUsed ? FLOW_MULTIPLIER : 1.0;

  let homePower: number;
  let awayPower: number;
  let success: boolean;
  let isGood: boolean;
  let ultVsClash: UltVsClashData | null = null;
  let rivalUltShowcase: RivalUltShowcaseData | null = null;

  if (chosenUlt) {
    homePower = Math.round(
      computeUltActionPower(carrier, chosenUlt, chainBonus + state.counterBonusPct) *
        flowMult *
        0.9
    );
    if (rivalDefenseUlt) {
      const markerProx = awayDribProx[marker.slotIndex]?.proximityMult ?? 1.0;
      awayPower = Math.round(
        computeSingleDefenderPower(marker, rivalDefenseUlt, markerProx) *
          awayFlowMult *
          (0.94 + rng() * 0.12)
      );
      const winChance = computeSoftClashWinChance(
        homePower,
        awayPower,
        1.04,
        0.24,
        0.9
      );
      success = rng() < winChance;
      isGood = success;
      const awayPanel = pickRandomUltPanel(marker.card, undefined, rng);
      ultVsClash = {
        clashType: "DRIBBLE_VS_DEFENSE",
        winner: success ? "HOME" : "AWAY",
        homeSide: {
          actor: carrier,
          ultName: chosenUlt.name,
          ultCategory: "DRIBBLE",
          impactWord: chosenUlt.impactWord,
          power: homePower,
          panelImage: carrierPanel,
          chainNames: [
            ...existingSteps.map((s) => s.actor.card.shortName),
            carrier.card.shortName,
          ],
        },
        awaySide: {
          actor: marker,
          ultName: rivalDefenseUlt.name,
          ultCategory: "DEFENSE",
          impactWord: rivalDefenseUlt.impactWord,
          power: awayPower,
          panelImage: awayPanel,
        },
      };
    } else {
      const nearbyWall = Math.max(
        marker.computed.baseDefensePower,
        dribbleEval?.defenseThreat ?? 0
      );
      awayPower = Math.round(
        nearbyWall * RIVAL_SUPPRESS_NON_ULT_MULT * (0.94 + rng() * 0.12)
      );
      const winChance = computeSoftClashWinChance(
        homePower,
        awayPower,
        1.12,
        0.28,
        0.94
      );
      success = rng() < winChance;
      isGood = success;
    }
  } else {
    // Normal Dribble: softened steal % & compressed stat gap so dribbles aren't stolen effortlessly!
    const baseDribblePower = Math.round(
      (carrier.computed.stats.dri * 0.55 +
        carrier.computed.stats.pac * 0.3 +
        carrier.computed.stats.phy * 0.15) *
        carrier.computed.affinityMultiplier *
        (1 + state.counterBonusPct) *
        0.92
    );
    homePower = Math.round(baseDribblePower * (0.94 + rng() * 0.12));

    if (rivalDefenseUlt) {
      const markerProx = awayDribProx[marker.slotIndex]?.proximityMult ?? 1.0;
      awayPower = Math.round(
        computeSingleDefenderPower(marker, rivalDefenseUlt, markerProx) *
          awayFlowMult *
          (0.94 + rng() * 0.12)
      );
      const winChance = computeSoftClashWinChance(
        homePower,
        awayPower,
        0.88,
        0.18,
        0.84
      );
      success = rng() < winChance;
      isGood = false;
      rivalUltShowcase = {
        actor: marker,
        ultName: rivalDefenseUlt.name,
        ultCategory: "DEFENSE",
        power: awayPower,
        panelImage: pickRandomUltPanel(marker.card, undefined, rng),
        scored: false,
        isUlt: true,
      };
    } else {
      const nearbyWall = Math.max(
        Math.round(
          (marker.computed.stats.def * 0.65 + marker.computed.stats.phy * 0.35) *
            0.85
        ),
        Math.round((dribbleEval?.defenseThreat ?? 0) * 0.85)
      );
      awayPower = Math.round(nearbyWall * (0.94 + rng() * 0.12));
      const clashChance = computeSoftClashWinChance(
        homePower,
        awayPower,
        1.12,
        0.3,
        0.9
      );
      const evalChance = (dribbleEval?.normalSuccessPct ?? 68) / 100;
      const blendedChance = clamp(clashChance * 0.55 + evalChance * 0.45, 0.34, 0.92);
      const roll = rng();
      success = roll < blendedChance;
      isGood = success && roll < blendedChance * 0.55;
    }
  }

  // Shorter advances keep dribbles from skipping too much of the pitch at once.
  const nextX = success
    ? chosenUlt
      ? clamp(carrier.pitchX + DRIBBLE_ULT_ADVANCE, 24, 88)
      : clamp(
          carrier.pitchX +
            (isGood ? GOOD_DRIBBLE_ADVANCE : NORMAL_DRIBBLE_ADVANCE),
          24,
          86
        )
    : carrier.pitchX;
  const nextY = success
    ? chosenUlt
      ? clamp(carrier.pitchY * 0.55 + 50 * 0.45, 28, 72)
      : clamp(carrier.pitchY + (carrier.pitchY < 50 ? 4 : -4), 20, 80)
    : carrier.pitchY;

  const updatedHomeBase = state.homeActors.map((a) =>
    a.slotIndex === carrier.slotIndex ? { ...a, pitchX: nextX, pitchY: nextY } : a
  );

  // Advance match clock; if time is up in Extra Time while a successful dribble keeps/brings an attacker in the PA,
  // hold the whistle and grant a Final Attack Chance until a dribble, pass, or shot fails (or a goal is scored)!
  const clock = advanceClock(
    state,
    minutesElapsed,
    success,
    rng,
    !success && Boolean(state.extraTimeFinalAttack)
  );

  const dribblerInPa = getPaShotInfo(nextX, nextY).isNearPa;
  const grantsExtraTimeFinalAttack =
    success &&
    state.inAddedTime &&
    (clock.enterHalftime || clock.isFinished) &&
    dribblerInPa;

  const effectiveEnterHalftime = grantsExtraTimeFinalAttack
    ? false
    : clock.enterHalftime;
  const effectiveIsFinished = grantsExtraTimeFinalAttack
    ? false
    : clock.isFinished;

  let nextActiveChain: AttackChainState | null = null;
  if (chosenUlt && success && !effectiveEnterHalftime && !effectiveIsFinished) {
    const newSteps: ChainStepRecord[] = [
      ...existingSteps,
      {
        slotIndex: carrier.slotIndex,
        actor: { ...carrier, pitchX: nextX, pitchY: nextY },
        ult: chosenUlt,
        panelImage: carrierPanel,
        power: homePower,
      },
    ];
    if (newSteps.length < MAX_CHAIN_ULTS || grantsExtraTimeFinalAttack) {
      nextActiveChain = {
        steps: newSteps,
        chainBonusPct: newSteps.length === 1 ? 0.26 : 0.56,
        minutesBilled: (state.activeChain?.minutesBilled ?? 0) + minutesElapsed,
      };
    }
  }

  // When dribble fails/is blocked:
  // - offense << defense -> CLEAN_STEAL directly to marker
  // - offense similar to defense -> LOOSE_DEFLECTION bouncing randomly to any nearby player (Home or Away)!
  const dribbleBlockType = !success
    ? classifyPassDribbleBlock(homePower, awayPower)
    : null;
  const dribbleLooseRecipient =
    !success && dribbleBlockType === "LOOSE_DEFLECTION"
      ? pickLooseBallRecipient(
          updatedHomeBase,
          state.awayActors,
          marker.pitchX,
          marker.pitchY,
          rng,
          0.91,
          true
        )
      : null;

  const looseRecoveredByHome = dribbleLooseRecipient?.side === "HOME";
  const nextPhase: MatchPhase =
    success || looseRecoveredByHome ? "ATTACK" : "DEFENSE";
  const nextDribbleBonus = success
    ? Math.min(
        MAX_DRIBBLE_BONUS,
        state.dribbleBonusPct + (chosenUlt ? 0.15 : isGood ? 0.1 : 0.05)
      )
    : 0;
  const nextFlow = clamp(
    (flowUsed ? 0 : state.flowGauge) + (chosenUlt ? 16 : success ? 12 : 6),
    0,
    100
  );
  const nextAwayFlow = clamp(
    (awayFlowUsed ? 0 : state.awayFlowGauge ?? 25) + (!success ? 18 : 10),
    0,
    100
  );
  const nextAwayCounterBonus =
    !success && !looseRecoveredByHome ? (dribbleLooseRecipient ? 0.08 : 0.12) : 0;
  const combinedAwayExhausted =
    success && !rivalDefenseUlt
      ? Array.from(
          new Set([
            ...(state.awayExhaustedDefendersThisPossession ?? []),
            marker.slotIndex,
          ])
        )
      : [];
  const nextAwayExhausted =
    nextPhase === "ATTACK" && combinedAwayExhausted.length < state.awayActors.length
      ? combinedAwayExhausted
      : [];

  const outcome: ClashOutcome = success
    ? isGood
      ? "GOOD_DRIBBLE"
      : "NORMAL_DRIBBLE"
    : "DRIBBLE_FAIL";

  const participants: ActionParticipant[] = [
    ...existingSteps.map((s) => ({
      actor: s.actor,
      isLead: false,
      isScorer: false,
      hasMatchingUlt: true,
      usedUlt: true,
      ultStatus: "ULT" as const,
      actionName: s.ult.name,
      ultCategory: s.ult.category,
      contribution: s.power,
      panelImage: s.panelImage,
    })),
    {
      actor: { ...carrier, pitchX: nextX, pitchY: nextY },
      isLead: true,
      isScorer: false,
      hasMatchingUlt: Boolean(chosenUlt),
      usedUlt: Boolean(chosenUlt),
      ultStatus: chosenUlt ? "ULT" : "NO_ULT",
      actionName: chosenUlt ? chosenUlt.name : isGood ? "Ankle-Breaker" : "Dribble",
      ultCategory: chosenUlt?.category,
      contribution: homePower,
      panelImage: carrierPanel,
    },
  ];
  const ultParticipants = participants.filter((p) => p.usedUlt);

  const headline = chosenUlt
    ? success
      ? `DRIBBLE ULT!! ${carrier.card.shortName} SURGES FORWARD!!`
      : dribbleLooseRecipient
      ? `DRIBBLE ULT DEFLECTED!! LOOSE BALL → ${dribbleLooseRecipient.actor.card.shortName}`
      : `DRIBBLE ULT STOLEN BY ${marker.card.shortName}!!`
    : success
    ? isGood
      ? `GOOD DRIBBLE!! ${carrier.card.shortName} ADVANCES`
      : `DRIBBLE ADVANCE — ${carrier.card.shortName}`
    : dribbleLooseRecipient
    ? `DRIBBLE BLOCKED — LOOSE BALL → ${dribbleLooseRecipient.actor.card.shortName}!!`
    : rivalDefenseUlt
    ? `DEFENSE ULT STEAL!! ${marker.card.shortName} (${rivalDefenseUlt.name})`
    : awayPower >= homePower * 1.15
    ? `STOLEN BY ${marker.card.shortName}!!`
    : `DRIBBLE BLOCKED BY ${marker.card.shortName}!!`;

  const subline = chosenUlt
    ? success
      ? `${chosenUlt.name} beats ${marker.card.shortName}! Chain Shoot/Pass Ult now!`
      : dribbleLooseRecipient
      ? `${marker.card.shortName} poked ${chosenUlt.name} loose (${homePower} vs ${awayPower}) — ${dribbleLooseRecipient.actor.card.shortName} grabs it (${
          looseRecoveredByHome ? "YOUR BALL!" : "Rival ball!"
        })`
      : `${marker.card.shortName} cleanly shut down ${chosenUlt.name} (${homePower} vs ${awayPower}).`
    : success
    ? `${carrier.card.shortName} dribbles forward (+${Math.round(
        nextDribbleBonus * 100
      )}%).`
    : dribbleLooseRecipient
    ? `${marker.card.shortName} deflected the dribble (${homePower} vs ${awayPower}) — loose ball bounces to ${dribbleLooseRecipient.actor.card.shortName} (${
        looseRecoveredByHome ? "YOUR BALL!" : "Rival ball!"
      })`
    : rivalDefenseUlt
    ? `${marker.card.shortName} fired ${rivalDefenseUlt.name} to cleanly steal the ball (${awayPower} vs ${homePower})!`
    : `High-DEF marker ${marker.card.shortName} (DEF ${marker.computed.stats.def}) cleanly blocked & stole the dribble (${awayPower} vs ${homePower})!`;

  const resolvedBallEndX = success
    ? nextX
    : dribbleLooseRecipient
    ? dribbleLooseRecipient.actor.pitchX
    : marker.pitchX;
  const resolvedBallEndY = success
    ? nextY
    : dribbleLooseRecipient
    ? dribbleLooseRecipient.actor.pitchY
    : marker.pitchY;

  const resolution: RoundResolution = {
    round: state.round,
    actionType: chosenUlt ? "DRIBBLE_ULT" : "DRIBBLE",
    phase: "ATTACK",
    outcome,
    shotTier: success ? "GOAL" : "BLOCKED",
    matchMinute: clock.eventMinute,
    matchAddedMinute: clock.eventAddedMinute,
    minutesElapsed,
    ultPanelImage: carrierPanel,
    participants,
    ultParticipants,
    shouldShowCutIn: Boolean(chosenUlt),
    ultVsClash,
    rivalUltShowcase,
    scorerName: null,
    scorerShortName: null,
    synergyTitle: null,
    synergyPlayline: null,
    ballRecovered: success || looseRecoveredByHome,
    homeActor: carrier,
    awayActor: marker,
    homePower,
    awayPower,
    usedFlow: flowUsed,
    headline,
    subline,
    ballStartX: carrier.pitchX,
    ballStartY: carrier.pitchY,
    ballEndX: resolvedBallEndX,
    ballEndY: resolvedBallEndY,
  };

  let nextHomeActors = syncActorCooldownFlags(
    updatedHomeBase,
    nextUsedUltKeys,
    nextPhase
  );
  let nextAwayActors = syncActorCooldownFlags(
    state.awayActors,
    nextUsedUltKeys,
    nextPhase === "ATTACK" ? "DEFENSE" : "ATTACK"
  );
  let nextBallX = resolution.ballEndX;
  let nextBallY = resolution.ballEndY;
  let nextHomeCarrier = carrier.slotIndex;
  let nextAwayCarrier = state.awayBallCarrierSlot;

  if (success) {
    // Living pitch: Home attackers push into shooting spots inside PA & Away defenders sprint to press the dribbler!
    const moved = advancePitchMovement(
      nextHomeActors,
      nextAwayActors,
      "HOME",
      nextX,
      nextY,
      carrier.slotIndex
    );
    nextHomeActors = moved.homeActors;
    nextAwayActors = moved.awayActors;
  } else if (dribbleLooseRecipient) {
    if (looseRecoveredByHome) {
      nextHomeCarrier = dribbleLooseRecipient.actor.slotIndex;
    } else {
      nextAwayCarrier = dribbleLooseRecipient.actor.slotIndex;
    }
    const movedLoose = advancePitchMovement(
      nextHomeActors,
      nextAwayActors,
      dribbleLooseRecipient.side,
      dribbleLooseRecipient.actor.pitchX,
      dribbleLooseRecipient.actor.pitchY,
      dribbleLooseRecipient.actor.slotIndex
    );
    nextHomeActors = movedLoose.homeActors;
    nextAwayActors = movedLoose.awayActors;
    nextBallX = dribbleLooseRecipient.actor.pitchX;
    nextBallY = dribbleLooseRecipient.actor.pitchY;
  } else {
    const tackleAwaySlot =
      marker.role === "GK"
        ? getKickoffCarrierSlot(nextAwayActors)
        : marker.slotIndex;
    const stealCarrier = nextAwayActors[tackleAwaySlot];
    const movedOnSteal = advancePitchMovement(
      nextHomeActors,
      nextAwayActors,
      "AWAY",
      stealCarrier.pitchX,
      stealCarrier.pitchY,
      tackleAwaySlot
    );
    nextHomeActors = movedOnSteal.homeActors;
    nextAwayActors = movedOnSteal.awayActors;
    nextBallX = stealCarrier.pitchX;
    nextBallY = stealCarrier.pitchY;
    nextAwayCarrier = tackleAwaySlot;
  }

  const nextThreat =
    !effectiveIsFinished && !effectiveEnterHalftime && nextPhase === "DEFENSE"
      ? pickAwayThreat(
          nextAwayActors,
          nextHomeActors,
          nextAwayCarrier,
          0,
          nextUsedUltKeys,
          state.round + 1,
          rng,
          [],
          false,
          null,
          nextAwayCounterBonus,
          nextAwayFlow
        )
      : null;

  return {
    ...state,
    homeActors: nextHomeActors,
    awayActors: nextAwayActors,
    round: state.round + 1,
    isKickoffPass: false,
    minute: clock.nextMinute,
    half: clock.nextHalf,
    inAddedTime: clock.inAddedTime,
    addedTimeMinutes: clock.addedTimeMinutes,
    addedTimeElapsed: clock.addedTimeElapsed,
    addedTimeJustAnnounced: clock.addedTimeJustAnnounced,
    usedUltKeysThisHalf: nextUsedUltKeys,
    ultsUsedThisHalf: nextUltsUsedCount,
    activeChain: nextActiveChain,
    extraTimeFinalAttack: grantsExtraTimeFinalAttack,
    isHalftime: effectiveEnterHalftime,
    phase: nextPhase,
    flowGauge: nextFlow,
    awayFlowGauge: nextAwayFlow,
    counterBonusPct: 0,
    awayCounterBonusPct: nextAwayCounterBonus,
    dribbleBonusPct: nextDribbleBonus,
    ballCarrierSlot: nextHomeCarrier,
    awayBallCarrierSlot: nextAwayCarrier,
    awayBuildUpBonusPct: 0,
    awayActiveChain: null,
    exhaustedDefendersThisPossession: [],
    awayExhaustedDefendersThisPossession: nextAwayExhausted,
    lastPanels: nextLastPanels,
    incomingThreat: nextThreat,
    ballX: nextBallX,
    ballY: nextBallY,
    lastResolution: resolution,
    history: [...state.history, resolution],
    isFinished: effectiveIsFinished,
  };
}

// ============================================================================
// TACTICAL SHOOT (PA-DISTANCE SCORING + 1/2/3-ULT CHAIN FINISHER + ULT vs ULT!)
// ============================================================================

export function resolveTacticalShoot(
  state: MatchState,
  ultId: string | null = null,
  flowArmed = false,
  rng: () => number = Math.random
): MatchState {
  // Mandatory Kickoff Pass rule: cannot shoot until the 100% kickoff pass to own Midfield is played!
  if (
    state.isFinished ||
    state.isHalftime ||
    state.phase !== "ATTACK" ||
    state.isKickoffPass
  ) {
    return state;
  }
  const shooter = state.homeActors[state.ballCarrierSlot];
  if (!shooter) return state;

  const existingSteps = state.activeChain?.steps ?? [];
  let chosenUlt: CharacterUlt | null = null;
  if (
    ultId &&
    (existingSteps.length < MAX_CHAIN_ULTS || Boolean(state.extraTimeFinalAttack))
  ) {
    const found = shooter.card.ults.find(
      (u) =>
        u.id === ultId &&
        u.category === "SHOOT" &&
        isUltAvailableThisHalf(state, "HOME", shooter.slotIndex, u.id)
    );
    if (found) chosenUlt = found;
  }

  // Shoot Ult = 8', Normal Shot = 3' (Pass/Dribble Ult already took 3' each!)
  const minutesElapsed = chosenUlt ? ULT_BASE_MINUTES : PASS_DRIBBLE_MINUTES;

  const flowUsed = Boolean(flowArmed && state.flowGauge >= 100);
  const nextUsedUltKeys = [...state.usedUltKeysThisHalf];
  const nextLastPanels = { ...state.lastPanels };
  let nextUltsUsedCount = state.ultsUsedThisHalf;

  let shooterPanel = "";
  if (chosenUlt) {
    nextUsedUltKeys.push(makeUltUsageKey("HOME", shooter.slotIndex, chosenUlt.id));
    nextUltsUsedCount += 1;
    shooterPanel = pickRandomUltPanel(
      shooter.card,
      nextLastPanels[shooter.card.characterKey],
      rng
    );
    if (shooterPanel) nextLastPanels[shooter.card.characterKey] = shooterPanel;
  }

  const paInfo = getPaShotInfo(shooter.pitchX, shooter.pitchY);
  const chainActors = existingSteps.map((s) => s.actor);
  const allActorsInChain = [...chainActors, shooter];
  const chainBonus = state.activeChain?.chainBonusPct ?? 0;

  // Shared shot attack power (chain + synergy + dribble/counter + Flow + PA distance + ST Inside-PA ×2.0!)
  const { power: baseShotTotal, synergy } = computeShotBaseAttackPower(
    shooter,
    chosenUlt,
    chainActors,
    chainBonus,
    state.dribbleBonusPct,
    state.counterBonusPct,
    flowUsed,
    paInfo
  );
  const homePower = Math.round(baseShotTotal * (0.94 + rng() * 0.12));

  // Symmetric Rival Defense: 1..2 active (non-exhausted) defenders with identical proximity,
  // multi-defender scaling (1->1.0, 2->0.75, 3->0.55), Synergy, GK balance, and Flow!
  const onlyGkInAwayPa = isOnlyGkInPa(state.awayActors, "AWAY");
  const totalUltsInPlay = existingSteps.length + (chosenUlt ? 1 : 0);
  const awayDef = pickAwayShotDefenders(
    state.awayActors,
    shooter.pitchX,
    shooter.pitchY,
    nextUsedUltKeys,
    state.awayExhaustedDefendersThisPossession ?? [],
    onlyGkInAwayPa,
    totalUltsInPlay > 0,
    state.awayFlowGauge ?? 25,
    rng
  );
  const stopper = awayDef.stopper;
  const awayUsedDefenseUlt = awayDef.defenseUlt;
  for (const k of awayDef.usedUltKeys) {
    if (!nextUsedUltKeys.includes(k)) nextUsedUltKeys.push(k);
  }
  const awayPower = awayDef.awayPower;
  const awayDefFlowUsed = awayDef.usedFlow;

  // Hard PA rule: from OWN_HALF (x < 50), nearly impossible unless overwhelming power gap!
  // Inside/near PA: shooting success rate increases significantly when ONLY the GK is defending in the PA
  // AND when unleashing a SHOOTING ULT from INSIDE the PA!
  const isInsidePaShootUlt =
    paInfo.zone === "INSIDE_PA" && Boolean(chosenUlt);
  const goalChance = computePaShotGoalChance(
    homePower,
    awayPower,
    paInfo.isNearPa && onlyGkInAwayPa,
    true,
    isInsidePaShootUlt
  );
  const scored =
    paInfo.zone === "OWN_HALF"
      ? homePower >= awayPower * 1.35
      : rng() < goalChance;
  // On an Extra-Time Final Attack (time already up), a shot (goal OR fail) ends the half/match immediately!
  const clock = advanceClock(
    state,
    minutesElapsed,
    false,
    rng,
    scored || Boolean(state.extraTimeFinalAttack)
  );

  const isSuperGoal =
    scored &&
    (totalUltsInPlay >= 2 ||
      flowUsed ||
      Boolean(synergy) ||
      homePower >= Math.round(awayPower * SUPER_GOAL_RATIO));

  let ultVsClash: UltVsClashData | null = null;
  if (totalUltsInPlay > 0 && awayUsedDefenseUlt) {
    const awayPanel = pickRandomUltPanel(stopper.card, undefined, rng);
    const leadUltName = chosenUlt
      ? totalUltsInPlay > 1
        ? `${totalUltsInPlay}× CHAIN: ${chosenUlt.name}`
        : chosenUlt.name
      : `${existingSteps.length}× CHAIN SHOT`;
    ultVsClash = {
      clashType: "SHOOT_VS_DEFENSE",
      winner: scored ? "HOME" : "AWAY",
      homeSide: {
        actor: shooter,
        ultName: leadUltName,
        ultCategory: "SHOOT",
        impactWord: chosenUlt?.impactWord ?? "CHAIN SHOT!!",
        power: homePower,
        panelImage: shooterPanel || existingSteps[existingSteps.length - 1]?.panelImage || "",
        chainNames: allActorsInChain.map((a) => a.card.shortName),
      },
      awaySide: {
        actor: stopper,
        ultName: awayUsedDefenseUlt.name,
        ultCategory: "DEFENSE",
        impactWord: awayUsedDefenseUlt.impactWord,
        power: awayPower,
        panelImage: awayPanel,
      },
    };
  }

  const participants: ActionParticipant[] = [
    ...existingSteps.map((s) => ({
      actor: s.actor,
      isLead: false,
      isScorer: false,
      hasMatchingUlt: true,
      usedUlt: true,
      ultStatus: "ULT" as const,
      actionName: s.ult.name,
      ultCategory: s.ult.category,
      contribution: s.power,
      panelImage: s.panelImage,
    })),
    {
      actor: shooter,
      isLead: true,
      isScorer: true,
      hasMatchingUlt: Boolean(chosenUlt),
      usedUlt: Boolean(chosenUlt),
      ultStatus: chosenUlt ? "ULT" : "NO_ULT",
      actionName: chosenUlt ? chosenUlt.name : "Normal Shot",
      ultCategory: chosenUlt?.category,
      contribution: homePower,
      panelImage: shooterPanel,
    },
  ];
  const ultParticipants = participants.filter((p) => p.usedUlt);

  const nextGoalEvents = [...state.goalEvents];
  let nextHomeScore = state.homeScore;
  if (scored) {
    nextHomeScore += 1;
    nextGoalEvents.push({
      side: "HOME",
      minute: clock.eventMinute,
      addedMinute: clock.eventAddedMinute,
      half: clock.nextHalf,
      scorerName: shooter.card.name,
      scorerShortName: shooter.card.shortName,
      cardId: shooter.card.id,
      actionName: chosenUlt ? chosenUlt.name : "Normal Shot",
      shotTier: isSuperGoal ? "SUPER_GOAL" : "GOAL",
    });
  }

  const outcome: ClashOutcome = scored
    ? "HOME_GOAL"
    : homePower >= Math.round(awayPower * 0.85)
    ? "HOME_CLOSE_MISS"
    : "HOME_SAVED";

  const chainLabel =
    totalUltsInPlay >= 2 ? `${totalUltsInPlay}× ULT CHAIN ` : "";
  const timeStamp = formatMatchMinute(clock.eventMinute, clock.eventAddedMinute);
  const headline = scored
    ? isSuperGoal
      ? `${chainLabel}SUPER GOAL ${timeStamp}!! ${shooter.card.shortName}`
      : `${chainLabel}GOAL ${timeStamp}!! ${shooter.card.shortName}`
    : !paInfo.isNearPa
    ? `TOO FAR FROM PA!! SAVED BY ${stopper.card.shortName}`
    : `SAVED BY ${stopper.card.shortName}!!`;

  const subline = scored
    ? `${allActorsInChain.map((a) => a.card.shortName).join(" → ")} · ${homePower} vs ${awayPower}`
    : `${stopper.card.shortName} stopped ${shooter.card.shortName} (${homePower} vs ${awayPower})`;

  const resolution: RoundResolution = {
    round: state.round,
    actionType: chosenUlt ? "SHOOT_ULT" : "SHOT_COMBO",
    phase: "ATTACK",
    outcome,
    shotTier: scored ? (isSuperGoal ? "SUPER_GOAL" : "GOAL") : "BLOCKED",
    matchMinute: clock.eventMinute,
    matchAddedMinute: clock.eventAddedMinute,
    minutesElapsed,
    ultPanelImage: shooterPanel || ultParticipants[ultParticipants.length - 1]?.panelImage || "",
    participants,
    ultParticipants,
    shouldShowCutIn: ultParticipants.length > 0,
    ultVsClash,
    scorerName: scored ? shooter.card.name : null,
    scorerShortName: scored ? shooter.card.shortName : null,
    synergyTitle: synergy?.title ?? null,
    synergyPlayline: synergy?.playline ?? null,
    ballRecovered: null,
    homeActor: shooter,
    awayActor: stopper,
    homePower,
    awayPower,
    usedFlow: flowUsed,
    headline,
    subline,
    ballStartX: shooter.pitchX,
    ballStartY: shooter.pitchY,
    ballEndX: scored ? 97 : 91,
    ballEndY: scored ? 46 + Math.round((rng() - 0.5) * 14) : 50,
  };

  const scoredHomeActors = state.homeActors.map((a) =>
    a.slotIndex === shooter.slotIndex && scored
      ? { ...a, goalsScored: a.goalsScored + 1 }
      : a
  );
  const nextAwayWithSaves = state.awayActors.map((a) =>
    a.slotIndex === stopper.slotIndex && !scored
      ? { ...a, savesMade: a.savesMade + 1 }
      : a
  );

  // If Home's shot was BLOCKED/SAVED:
  // - attack << defense (PERFECT_BLOCK_TO_GK): cleanly blocked by GK or defender -> ball goes straight to Rival GK!
  // - attack similar to defense (DEFLECTED_REBOUND): parried/blocked -> loose ball bounces randomly to any nearby player around the PA!
  if (!scored) {
    const blockType = classifyPaShotBlock(homePower, awayPower);
    const isPerfectBlockToGk = blockType === "PERFECT_BLOCK_TO_GK";
    const awayGk =
      nextAwayWithSaves.find((a) => a.role === "GK") ?? stopper;
    const loose = isPerfectBlockToGk
      ? { side: "AWAY" as const, actor: awayGk, distance: 0 }
      : pickLooseBallRecipient(
          scoredHomeActors,
          nextAwayWithSaves,
          88,
          50,
          rng,
          0.91,
          true
        );
    const reboundToHome = loose.side === "HOME";
    const nextPhaseAfterBlock: MatchPhase = reboundToHome ? "ATTACK" : "DEFENSE";
    const movedOnBlock = advancePitchMovement(
      scoredHomeActors,
      nextAwayWithSaves,
      reboundToHome ? "HOME" : "AWAY",
      loose.actor.pitchX,
      loose.actor.pitchY,
      loose.actor.slotIndex
    );
    const nextHomeSynced = syncActorCooldownFlags(
      movedOnBlock.homeActors,
      nextUsedUltKeys,
      nextPhaseAfterBlock
    );
    const nextAwaySynced = syncActorCooldownFlags(
      movedOnBlock.awayActors,
      nextUsedUltKeys,
      reboundToHome ? "DEFENSE" : "ATTACK"
    );

    const reboundResolution: RoundResolution = {
      ...resolution,
      outcome: isPerfectBlockToGk ? "HOME_SAVED" : "HOME_CLOSE_MISS",
      headline: !paInfo.isNearPa
        ? `TOO FAR FROM PA!! SAVED BY ${stopper.card.shortName}`
        : isPerfectBlockToGk
        ? stopper.role === "GK"
          ? `PERFECT SAVE!! GK ${awayGk.card.shortName} CLAIMS IT!`
          : `PERFECT BLOCK BY ${stopper.card.shortName}!! BALL TO GK ${awayGk.card.shortName}`
        : `BLOCKED — LOOSE REBOUND!! (${loose.actor.card.shortName})`,
      ballRecovered: reboundToHome,
      subline: isPerfectBlockToGk
        ? `Perfect block (${homePower} ATK vs ${awayPower} DEF) — ${stopper.card.shortName} stopped ${shooter.card.shortName}, ball safely claimed by GK ${awayGk.card.shortName}!`
        : `Deflected block (${homePower} ATK vs ${awayPower} DEF) — loose ball randomly bounces to ${loose.actor.card.shortName} (${
            reboundToHome ? "REBOUND ATTACK!" : "Rival recovers!"
          })`,
      ballEndX: loose.actor.pitchX,
      ballEndY: loose.actor.pitchY,
    };

    const nextAwayFlowAfterBlock = clamp(
      (awayDefFlowUsed ? 0 : state.awayFlowGauge ?? 25) + 22,
      0,
      100
    );
    const nextAwayCounterAfterBlock = !reboundToHome ? 0.12 : 0;
    const reboundAwayCarrier = reboundToHome
      ? getKickoffCarrierSlot(nextAwaySynced)
      : loose.actor.slotIndex;
    const nextThreatAfterBlock =
      !clock.isFinished && !clock.enterHalftime && !reboundToHome
        ? pickAwayThreat(
            nextAwaySynced,
            nextHomeSynced,
            reboundAwayCarrier,
            0,
            nextUsedUltKeys,
            state.round + 1,
            rng,
            [],
            false,
            null,
            nextAwayCounterAfterBlock,
            nextAwayFlowAfterBlock
          )
        : null;

    return {
      ...state,
      homeActors: nextHomeSynced,
      awayActors: nextAwaySynced,
      round: state.round + 1,
      isKickoffPass: false,
      minute: clock.nextMinute,
      half: clock.nextHalf,
      inAddedTime: clock.inAddedTime,
      addedTimeMinutes: clock.addedTimeMinutes,
      addedTimeElapsed: clock.addedTimeElapsed,
      addedTimeJustAnnounced: clock.addedTimeJustAnnounced,
      usedUltKeysThisHalf: nextUsedUltKeys,
      ultsUsedThisHalf: nextUltsUsedCount,
      activeChain: null,
      extraTimeFinalAttack: false,
      isHalftime: clock.enterHalftime,
      phase: nextPhaseAfterBlock,
      homeScore: nextHomeScore,
      flowGauge: clamp((flowUsed ? 0 : state.flowGauge) + 14, 0, 100),
      awayFlowGauge: nextAwayFlowAfterBlock,
      counterBonusPct: 0,
      awayCounterBonusPct: nextAwayCounterAfterBlock,
      dribbleBonusPct: 0,
      ballCarrierSlot: reboundToHome
        ? loose.actor.slotIndex
        : getKickoffCarrierSlot(nextHomeSynced),
      awayBallCarrierSlot: reboundAwayCarrier,
      awayBuildUpBonusPct: 0,
      awayActiveChain: null,
      exhaustedDefendersThisPossession: [],
      awayExhaustedDefendersThisPossession: [],
      lastPanels: nextLastPanels,
      incomingThreat: nextThreatAfterBlock,
      goalEvents: nextGoalEvents,
      ballX: loose.actor.pitchX,
      ballY: loose.actor.pitchY,
      lastResolution: reboundResolution,
      history: [...state.history, reboundResolution],
      isFinished: clock.isFinished,
    };
  }

  // Goal scored -> Rival kicks off at center (50, 50)
  const nextAwayStartSlot = getKickoffCarrierSlot(nextAwayWithSaves);
  const reset = resetPitchPositions(
    syncActorCooldownFlags(scoredHomeActors, nextUsedUltKeys, "DEFENSE"),
    syncActorCooldownFlags(nextAwayWithSaves, nextUsedUltKeys, "ATTACK"),
    state.homeFormation,
    state.awayFormation,
    "DEFENSE",
    getKickoffCarrierSlot(scoredHomeActors),
    true,
    nextAwayStartSlot
  );

  const nextAwayFlowAfterGoal = clamp(
    (awayDefFlowUsed ? 0 : state.awayFlowGauge ?? 25) + 16,
    0,
    100
  );
  const nextThreat =
    !clock.isFinished && !clock.enterHalftime
      ? pickAwayThreat(
          reset.awayActors,
          reset.homeActors,
          reset.awayCarrierSlot,
          0,
          nextUsedUltKeys,
          state.round + 1,
          rng,
          [],
          true,
          null,
          0,
          nextAwayFlowAfterGoal
        )
      : null;

  return {
    ...state,
    homeActors: reset.homeActors,
    awayActors: reset.awayActors,
    round: state.round + 1,
    isKickoffPass: !clock.isFinished && !clock.enterHalftime,
    minute: clock.nextMinute,
    half: clock.nextHalf,
    inAddedTime: clock.inAddedTime,
    addedTimeMinutes: clock.addedTimeMinutes,
    addedTimeElapsed: clock.addedTimeElapsed,
    addedTimeJustAnnounced: clock.addedTimeJustAnnounced,
    usedUltKeysThisHalf: nextUsedUltKeys,
    ultsUsedThisHalf: nextUltsUsedCount,
    activeChain: null,
    extraTimeFinalAttack: false,
    isHalftime: clock.enterHalftime,
    phase: "DEFENSE",
    homeScore: nextHomeScore,
    flowGauge: clamp((flowUsed ? 0 : state.flowGauge) + 26, 0, 100),
    awayFlowGauge: nextAwayFlowAfterGoal,
    counterBonusPct: 0,
    awayCounterBonusPct: 0,
    dribbleBonusPct: 0,
    ballCarrierSlot: getKickoffCarrierSlot(reset.homeActors),
    awayBallCarrierSlot: reset.awayCarrierSlot,
    awayBuildUpBonusPct: 0,
    awayActiveChain: null,
    exhaustedDefendersThisPossession: [],
    awayExhaustedDefendersThisPossession: [],
    lastPanels: nextLastPanels,
    incomingThreat: nextThreat,
    goalEvents: nextGoalEvents,
    ballX: reset.ballX,
    ballY: reset.ballY,
    lastResolution: resolution,
    history: [...state.history, resolution],
    isFinished: clock.isFinished,
  };
}

/** Ends an active Pass/Dribble Ult chain cleanly while keeping possession at the new carrier. */
export function endAttackChain(state: MatchState): MatchState {
  if (!state.activeChain) return state;
  return { ...state, activeChain: null };
}

// ============================================================================
// TACTICAL DEFENSE (1..3 DEFENDERS + ONCE-PER-HALF DEFENSE ULT + ULT vs ULT!)
// ============================================================================

export function resolveTacticalDefense(
  state: MatchState,
  selectedSlotsInput: number | number[],
  chosenUltId: string | null = null,
  flowArmed = false,
  rng: () => number = Math.random
): MatchState {
  if (state.isFinished || state.isHalftime || state.phase !== "DEFENSE") {
    return state;
  }

  const slots = Array.isArray(selectedSlotsInput)
    ? selectedSlotsInput
    : [selectedSlotsInput];
  const exhaustedSet = new Set(state.exhaustedDefendersThisPossession);
  const allExhausted = exhaustedSet.size >= state.homeActors.length;
  const requestedSlots = Array.from(new Set(slots))
    .filter(
      (s) => Boolean(state.homeActors[s]) && (allExhausted || !exhaustedSet.has(s))
    );
  if (requestedSlots.length === 0) return state;

  const threat =
    state.incomingThreat ??
    pickAwayThreat(
      state.awayActors,
      state.homeActors,
      state.awayBallCarrierSlot,
      state.awayBuildUpBonusPct,
      state.usedUltKeysThisHalf,
      state.round,
      rng,
      state.exhaustedDefendersThisPossession,
      false,
      state.awayActiveChain ?? null,
      state.awayCounterBonusPct ?? 0,
      state.awayFlowGauge ?? 25
    );
  const awayActor = state.awayActors[threat.awayActorSlot] ?? state.awayActors[9];

  // Nearby Home defenders press with +20% / +10% bonus; distant defenders cannot join a pass or dribble defense.
  const proxMap = evaluateHomeDefenderProximity(
    state.homeActors,
    awayActor.pitchX,
    awayActor.pitchY,
    threat.intent,
    threat.targetX,
    threat.targetY
  );
  const uniqueSlots = requestedSlots
    .filter(
      (slotIdx) =>
        threat.intent === "PASS"
          ? threat.isKickoffPass ||
            (proxMap[slotIdx]?.dist ?? Number.POSITIVE_INFINITY) <=
              MAX_PASS_INTERCEPTION_DISTANCE
          : threat.intent !== "DRIBBLE" ||
            (proxMap[slotIdx]?.dist ?? Number.POSITIVE_INFINITY) <=
              MAX_DRIBBLE_DEFENSE_DISTANCE
    )
    .slice(0, MAX_COMBO_SIZE);
  if (uniqueSlots.length === 0) return state;

  const minutesElapsed = threat.timeCost;

  const flowUsed = Boolean(flowArmed && state.flowGauge >= 100);
  const nextUsedUltKeys = [...state.usedUltKeysThisHalf];
  const nextLastPanels = { ...state.lastPanels };
  let nextUltsUsedCount = state.ultsUsedThisHalf;

  // Mark rival's incoming Ult used this half if they fired one
  if (threat.ultId) {
    nextUsedUltKeys.push(
      makeUltUsageKey("AWAY", awayActor.slotIndex, threat.ultId)
    );
  }

  const participants: ActionParticipant[] = [];
  let sumHomeDef = 0;

  // On Rival's mandatory 100% kickoff pass, do NOT spend any Home Defense Ults or exhaust defenders!
  const isRivalKickoff = Boolean(threat.isKickoffPass && threat.intent === "PASS");

  uniqueSlots.forEach((slotIdx, idx) => {
    const actor = state.homeActors[slotIdx];
    const isLead = idx === 0;
    const proxMult = proxMap[slotIdx]?.proximityMult ?? 1.0;
    const availDefUlts = isRivalKickoff
      ? []
      : getAvailableUltsForActor(state, actor, ["DEFENSE"]);
    let firedUlt: CharacterUlt | null = null;
    if (availDefUlts.length > 0) {
      firedUlt =
        isLead && chosenUltId
          ? availDefUlts.find((u) => u.id === chosenUltId) ?? availDefUlts[0]
          : availDefUlts[0];
    }

    let panelImage = "";
    if (firedUlt) {
      nextUsedUltKeys.push(makeUltUsageKey("HOME", actor.slotIndex, firedUlt.id));
      nextUltsUsedCount += 1;
      panelImage = pickRandomUltPanel(
        actor.card,
        nextLastPanels[actor.card.characterKey],
        rng
      );
      if (panelImage) nextLastPanels[actor.card.characterKey] = panelImage;
    }

    // Sum every defender's individual stat via shared `computeSingleDefenderPower` (identical to Away Defense!)
    const indivPower = computeSingleDefenderPower(actor, firedUlt, proxMult);

    sumHomeDef += indivPower;
    const hasAnyDef = actor.card.ults.some((u) => u.category === "DEFENSE");
    participants.push({
      actor,
      isLead,
      isScorer: false,
      hasMatchingUlt: hasAnyDef,
      usedUlt: Boolean(firedUlt),
      ultStatus: firedUlt ? "ULT" : hasAnyDef ? "USED_HALF" : "NO_ULT",
      actionName: firedUlt
        ? firedUlt.name
        : threat.intent === "PASS"
        ? "Intercept Press"
        : threat.intent === "DRIBBLE"
        ? "Standing Tackle"
        : "Normal Block",
      ultCategory: firedUlt?.category,
      contribution: indivPower,
      panelImage,
    });
  });

  const ultParticipants = participants.filter((p) => p.usedUlt);
  const nonUltDefenderSlots = isRivalKickoff
    ? []
    : participants
        .filter((p) => !p.usedUlt)
        .map((p) => p.actor.slotIndex);
  const synergy = findComboSynergy(participants.map((p) => p.actor.card.characterKey));
  const synergyBonus = synergy ? synergy.bonusPct : 0;
  const flowMult = flowUsed ? FLOW_MULTIPLIER : 1.0;
  const defenseComboMult = getDefenseComboMultiplier(uniqueSlots.length);
  // PC Pass Ult / Dribble Ult suppresses non-Ult defense!
  const suppressMult =
    threat.suppressesDefense && ultParticipants.length === 0
      ? RIVAL_SUPPRESS_NON_ULT_MULT
      : 1.0;

  const homePower = Math.round(
    sumHomeDef *
      defenseComboMult *
      suppressMult *
      (1 + synergyBonus) *
      flowMult *
      (0.94 + rng() * 0.12)
  );
  const awayPower = Math.round(threat.threatAttackPower * (0.94 + rng() * 0.12));
  const leadHome = participants[0].actor;

  // =========================================================================
  // BRANCH A: RIVAL BUILD-UP (PASS OR DRIBBLE TOWARD HOME'S PENALTY AREA!)
  // Uses the EXACT same pass & dribble probability formulas as Home Attack!
  // =========================================================================
  if (threat.intent === "PASS" || threat.intent === "DRIBBLE") {
    const isPass = threat.intent === "PASS";
    let intercepted: boolean;
    let isGood = false;

    if (threat.isKickoffPass) {
      intercepted = false;
      isGood = false;
    } else if (isPass) {
      if (threat.ultId && ultParticipants.length > 0) {
        // Pass Ult vs Defense Ult (identical to Home `resolveTacticalPass`!)
        const winChance = computeSoftClashWinChance(
          awayPower,
          homePower,
          1.14,
          0.24,
          0.9
        );
        intercepted = rng() >= winChance;
        isGood = !intercepted;
      } else if (!threat.ultId && ultParticipants.length > 0) {
        // Normal Pass vs Defense Ult (identical to Normal Dribble vs Defense Ult!)
        const winChance = computeSoftClashWinChance(
          awayPower,
          homePower,
          0.95,
          0.18,
          0.84
        );
        intercepted = rng() >= winChance;
        isGood = false;
      } else {
        // Normal Pass or Pass Ult vs Normal Defense -> shared `computePassCompletionRates`!
        const passDist = Math.round(
          Math.hypot(
            threat.targetX - awayActor.pitchX,
            threat.targetY - awayActor.pitchY
          )
        );
        const targetActor =
          threat.targetSlot !== null ? state.awayActors[threat.targetSlot] : null;
        const targetPaInfo = getAwayPaShotInfo(threat.targetX, threat.targetY);
        const naturalPassSkill =
          awayActor.computed.stats.pas * 0.7 + awayActor.computed.stats.dri * 0.3;
        const effectivePassSkill = Math.max(
          naturalPassSkill,
          Math.round(
            awayPower / Math.max(0.5, awayActor.computed.affinityMultiplier)
          )
        );
        const passRates = computePassCompletionRates({
          carrierPassSkill: effectivePassSkill,
          passDistance: passDist,
          isGkCarrier: awayActor.role === "GK",
          targetRole: targetActor?.role ?? "MF",
          targetPitchX: threat.targetX,
          targetPaInfo,
          defenseThreat: homePower,
          receiverMarked: isReceiverMarked(
            state.homeActors.filter(
              (defender) =>
                allExhausted || !exhaustedSet.has(defender.slotIndex)
            ),
            threat.targetX,
            threat.targetY,
            "HOME"
          ),
          attackingSide: "AWAY",
        });
        const targetPct = threat.ultId
          ? passRates.ultSuccessPct
          : passRates.normalSuccessPct;
        const rollPct = rng() * 100;
        intercepted = rollPct >= targetPct;
        isGood =
          !intercepted &&
          (Boolean(threat.ultId) || rollPct < targetPct * 0.55);
      }
    } else {
      // DRIBBLE / DRIBBLE ULT -> identical 4-way clash formulas as Home `resolveTacticalDribble`!
      let winChance: number;
      if (threat.ultId && ultParticipants.length > 0) {
        winChance = computeSoftClashWinChance(awayPower, homePower, 1.04, 0.24, 0.9);
      } else if (threat.ultId) {
        winChance = computeSoftClashWinChance(awayPower, homePower, 1.12, 0.28, 0.94);
      } else if (ultParticipants.length > 0) {
        winChance = computeSoftClashWinChance(awayPower, homePower, 0.88, 0.18, 0.84);
      } else {
        winChance = computeSoftClashWinChance(awayPower, homePower, 1.12, 0.3, 0.9);
      }
      const roll = rng();
      intercepted = roll >= winChance;
      isGood =
        !intercepted &&
        (Boolean(threat.ultId) ||
          (ultParticipants.length === 0 && roll < winChance * 0.55));
    }
    // If Rival completes their Pass/Dribble, their attack is still alive -> let the last attack play out!
    const clock = advanceClock(
      state,
      minutesElapsed,
      !intercepted,
      rng,
      intercepted && Boolean(state.extraTimeFinalAttack)
    );

    let ultVsClash: UltVsClashData | null = null;
    if (ultParticipants.length > 0 && threat.ultId) {
      const leadDef = ultParticipants[0];
      ultVsClash = {
        clashType: isPass ? "PASS_VS_DEFENSE" : "DRIBBLE_VS_DEFENSE",
        winner: intercepted ? "HOME" : "AWAY",
        homeSide: {
          actor: leadDef.actor,
          ultName: leadDef.actionName,
          ultCategory: "DEFENSE",
          impactWord: isPass ? "INTERCEPT!!" : "SHUTDOWN!!",
          power: homePower,
          panelImage: leadDef.panelImage,
          chainNames: ultParticipants.map((p) => p.actor.card.shortName),
        },
        awaySide: {
          actor: awayActor,
          ultName: threat.ultName,
          ultCategory: threat.ultCategory,
          impactWord: isPass ? "THREAD PASS!!" : "BREAKTHROUGH!!",
          power: awayPower,
          panelImage: threat.ultPanelImage,
        },
      };
    }

    const rivalUltShowcase: RivalUltShowcaseData | null =
      !ultVsClash && Boolean(threat.ultId)
        ? {
            actor: awayActor,
            ultName: threat.ultName,
            ultCategory: threat.ultCategory,
            power: awayPower,
            panelImage:
              threat.ultPanelImage ||
              pickRandomUltPanel(awayActor.card, undefined, rng),
            scored: false,
            isUlt: true,
          }
        : null;

    if (intercepted) {
      // Blocked/intercepted Rival pass or dribble:
      // - away << home -> CLEAN_STEAL directly to Home defender
      // - away similar to home -> LOOSE_DEFLECTION bouncing randomly to any nearby player (Home or Rival)!
      const updatedHome = state.homeActors.map((a) =>
        a.slotIndex === leadHome.slotIndex
          ? { ...a, savesMade: a.savesMade + 1 }
          : a
      );
      const duelBlockType = classifyPassDribbleBlock(awayPower, homePower);
      const looseRec =
        duelBlockType === "LOOSE_DEFLECTION"
          ? pickLooseBallRecipient(
              updatedHome,
              state.awayActors,
              leadHome.pitchX,
              leadHome.pitchY,
              rng,
              1.1,
              true
            )
          : null;

      const recoveredByHome = !looseRec || looseRec.side === "HOME";
      const nextPhaseAfterBlock: MatchPhase = recoveredByHome ? "ATTACK" : "DEFENSE";

      let nextHomeActors: MatchActor[];
      let nextAwayActors: MatchActor[];
      let nextBallX: number;
      let nextBallY: number;
      let nextHomeCarrier: number;
      let nextAwayCarrier: number;

      if (looseRec) {
        const movedLoose = advancePitchMovement(
          updatedHome,
          state.awayActors,
          looseRec.side,
          looseRec.actor.pitchX,
          looseRec.actor.pitchY,
          looseRec.actor.slotIndex
        );
        nextHomeActors = syncActorCooldownFlags(
          movedLoose.homeActors,
          nextUsedUltKeys,
          nextPhaseAfterBlock
        );
        nextAwayActors = syncActorCooldownFlags(
          movedLoose.awayActors,
          nextUsedUltKeys,
          recoveredByHome ? "DEFENSE" : "ATTACK"
        );
        nextBallX = looseRec.actor.pitchX;
        nextBallY = looseRec.actor.pitchY;
        nextHomeCarrier = recoveredByHome
          ? looseRec.actor.slotIndex
          : state.ballCarrierSlot;
        nextAwayCarrier = recoveredByHome
          ? getKickoffCarrierSlot(nextAwayActors)
          : looseRec.actor.slotIndex;
      } else {
        const stealHomeActors = syncActorCooldownFlags(
          updatedHome,
          nextUsedUltKeys,
          "ATTACK"
        );
        const stealAwayActors = syncActorCooldownFlags(
          state.awayActors,
          nextUsedUltKeys,
          "DEFENSE"
        );
        nextHomeCarrier =
          leadHome.role === "GK"
            ? getKickoffCarrierSlot(stealHomeActors)
            : leadHome.slotIndex;
        const stealCarrier = stealHomeActors[nextHomeCarrier];
        const movedOnSteal = advancePitchMovement(
          stealHomeActors,
          stealAwayActors,
          "HOME",
          stealCarrier.pitchX,
          stealCarrier.pitchY,
          nextHomeCarrier
        );
        nextHomeActors = movedOnSteal.homeActors;
        nextAwayActors = movedOnSteal.awayActors;
        nextBallX = stealCarrier.pitchX;
        nextBallY = stealCarrier.pitchY;
        nextAwayCarrier = getKickoffCarrierSlot(movedOnSteal.awayActors);
      }

      const nextAwayFlowOnIntercept = clamp(
        (threat.usedFlow ? 0 : state.awayFlowGauge ?? 25) + 6,
        0,
        100
      );
      const nextThreatAfterLoose =
        !clock.isFinished && !clock.enterHalftime && !recoveredByHome
          ? pickAwayThreat(
              nextAwayActors,
              nextHomeActors,
              nextAwayCarrier,
              0,
              nextUsedUltKeys,
              state.round + 1,
              rng,
              [],
              false,
              null,
              0,
              nextAwayFlowOnIntercept
            )
          : null;

      const shotTier: UltShotTier =
        ultParticipants.length > 0 ? "STEAL" : "NORMAL_BLOCK";

      const resolution: RoundResolution = {
        round: state.round,
        actionType: "DEFENSE",
        phase: "DEFENSE",
        outcome: "HOME_DEFENSE_SAVE",
        shotTier,
        matchMinute: clock.eventMinute,
        matchAddedMinute: clock.eventAddedMinute,
        minutesElapsed,
        ultPanelImage: ultParticipants[0]?.panelImage ?? "",
        participants,
        ultParticipants,
        shouldShowCutIn: ultParticipants.length > 0,
        ultVsClash,
        rivalUltShowcase,
        scorerName: null,
        scorerShortName: null,
        synergyTitle: synergy?.title ?? null,
        synergyPlayline: synergy?.playline ?? null,
        ballRecovered: recoveredByHome,
        homeActor: leadHome,
        awayActor,
        homePower,
        awayPower,
        usedFlow: flowUsed,
        headline: looseRec
          ? `${isPass ? "PASS" : "DRIBBLE"} BLOCKED — LOOSE BALL → ${looseRec.actor.card.shortName}!!`
          : isPass
          ? `PASS INTERCEPTED!! ${leadHome.card.shortName} STEALS IT!`
          : `TACKLE STEAL!! ${leadHome.card.shortName} STOPS ${awayActor.card.shortName}!`,
        subline: looseRec
          ? `${leadHome.card.shortName} deflected ${threat.ultName} (${homePower} vs ${awayPower}) — loose ball bounces to ${looseRec.actor.card.shortName} (${
              recoveredByHome ? "YOUR BALL!" : "Rival recovers!"
            })`
          : `Nearby defender ${leadHome.card.shortName} cleanly stole ${threat.ultName} (${homePower} vs ${awayPower}) — Counter-attack!`,
        ballStartX: awayActor.pitchX,
        ballStartY: awayActor.pitchY,
        ballEndX: nextBallX,
        ballEndY: nextBallY,
      };

      return {
        ...state,
        homeActors: nextHomeActors,
        awayActors: nextAwayActors,
        round: state.round + 1,
        isKickoffPass: false,
        minute: clock.nextMinute,
        half: clock.nextHalf,
        inAddedTime: clock.inAddedTime,
        addedTimeMinutes: clock.addedTimeMinutes,
        addedTimeElapsed: clock.addedTimeElapsed,
        addedTimeJustAnnounced: clock.addedTimeJustAnnounced,
        usedUltKeysThisHalf: nextUsedUltKeys,
        ultsUsedThisHalf: nextUltsUsedCount,
        activeChain: null,
        extraTimeFinalAttack: false,
        isHalftime: clock.enterHalftime,
        phase: nextPhaseAfterBlock,
        flowGauge: clamp((flowUsed ? 0 : state.flowGauge) + 18, 0, 100),
        awayFlowGauge: nextAwayFlowOnIntercept,
        counterBonusPct: recoveredByHome ? (looseRec ? 0.08 : 0.12) : 0,
        awayCounterBonusPct: 0,
        dribbleBonusPct: 0,
        ballCarrierSlot: nextHomeCarrier,
        awayBallCarrierSlot: nextAwayCarrier,
        awayBuildUpBonusPct: 0,
        awayActiveChain: null,
        exhaustedDefendersThisPossession: [],
        awayExhaustedDefendersThisPossession: [],
        lastPanels: nextLastPanels,
        incomingThreat: nextThreatAfterLoose,
        ballX: nextBallX,
        ballY: nextBallY,
        lastResolution: resolution,
        history: [...state.history, resolution],
        isFinished: clock.isFinished,
      };
    }

    // Rival completed the PASS or DRIBBLE closer to Home's PA!
    const nextAwayCarrier =
      isPass && threat.targetSlot !== null
        ? threat.targetSlot
        : awayActor.slotIndex;

    let ballEndX: number;
    let ballEndY: number;

    const advancedAwayActors = state.awayActors.map((a) => {
      if (isPass && a.slotIndex === nextAwayCarrier) {
        // Receiver pushes closer to/into Home's PA identically to Home Pass (+7 Ult / +4 Good / +1 Normal)!
        const push = threat.ultId ? 7 : isGood ? 4 : 1;
        const nx = clamp(a.pitchX - push, 11, 84);
        return { ...a, pitchX: nx };
      }
      if (!isPass && a.slotIndex === awayActor.slotIndex) {
        const nextDribX = threat.ultId
          ? threat.targetX
          : isGood
          ? clamp(
              Math.min(
                threat.targetX,
                awayActor.pitchX - GOOD_DRIBBLE_ADVANCE
              ),
              14,
              76
            )
          : threat.targetX;
        return { ...a, pitchX: nextDribX, pitchY: threat.targetY };
      }
      return a;
    });

    const newCarrier = advancedAwayActors[nextAwayCarrier] ?? awayActor;
    ballEndX = newCarrier.pitchX;
    ballEndY = newCarrier.pitchY;

    // Living pitch: Rival attackers push forward into shooting spots near Home's PA,
    // while nearby Home defenders actively sprint toward the ball to press & steal!
    const moved = advancePitchMovement(
      state.homeActors,
      advancedAwayActors,
      "AWAY",
      ballEndX,
      ballEndY,
      nextAwayCarrier
    );

    const buildUpDelta = isPass
      ? threat.ultId
        ? 0.18
        : isGood
        ? 0.12
        : 0.05
      : threat.ultId
      ? 0.15
      : isGood
      ? 0.1
      : 0.05;
    const nextBuildUp = Math.min(
      MAX_DRIBBLE_BONUS,
      state.awayBuildUpBonusPct + buildUpDelta
    );
    const nextAwayFlow = clamp(
      (threat.usedFlow ? 0 : state.awayFlowGauge ?? 25) +
        (threat.ultId ? 16 : isPass ? 10 : 12),
      0,
      100
    );
    const nextHomeSynced = syncActorCooldownFlags(
      moved.homeActors,
      nextUsedUltKeys,
      "DEFENSE"
    );
    const nextAwaySynced = syncActorCooldownFlags(
      moved.awayActors,
      nextUsedUltKeys,
      "ATTACK"
    );

    // Non-Ult defenders used during this Rival attack cannot defend again until score or block!
    const combinedExhausted = Array.from(
      new Set([...state.exhaustedDefendersThisPossession, ...nonUltDefenderSlots])
    );
    const nextExhaustedDefenders =
      combinedExhausted.length >= nextHomeSynced.length ? [] : combinedExhausted;

    const newPaInfo = getAwayPaShotInfo(ballEndX, ballEndY);
    const grantsRivalFinalAttack =
      state.inAddedTime &&
      (clock.enterHalftime || clock.isFinished) &&
      newPaInfo.isNearPa;
    const effectiveEnterHalftime = grantsRivalFinalAttack
      ? false
      : clock.enterHalftime;
    const effectiveIsFinished = grantsRivalFinalAttack
      ? false
      : clock.isFinished;

    // Symmetric Rival Ult Chain (1..3 Ults, +26% / +56% bonus!) identically to Home `activeChain`!
    const prevAwaySteps = state.awayActiveChain?.steps ?? [];
    let nextAwayChain: AttackChainState | null = null;
    if (threat.ultId && !effectiveEnterHalftime && !effectiveIsFinished) {
      const firedAwayUlt =
        awayActor.card.ults.find((u) => u.id === threat.ultId) ?? null;
      if (firedAwayUlt) {
        const newSteps: ChainStepRecord[] = [
          ...prevAwaySteps,
          {
            slotIndex: awayActor.slotIndex,
            actor: isPass ? awayActor : newCarrier,
            ult: firedAwayUlt,
            panelImage: threat.ultPanelImage,
            power: awayPower,
          },
        ];
        if (newSteps.length < MAX_CHAIN_ULTS || grantsRivalFinalAttack) {
          nextAwayChain = {
            steps: newSteps,
            chainBonusPct: newSteps.length === 1 ? 0.26 : 0.56,
            minutesBilled:
              (state.awayActiveChain?.minutesBilled ?? 0) + minutesElapsed,
          };
        }
      }
    }

    const nextThreat =
      !effectiveIsFinished && !effectiveEnterHalftime
        ? pickAwayThreat(
            nextAwaySynced,
            nextHomeSynced,
            nextAwayCarrier,
            nextBuildUp,
            nextUsedUltKeys,
            state.round + 1,
            rng,
            nextExhaustedDefenders,
            false,
            nextAwayChain,
            0,
            nextAwayFlow
          )
        : null;

    const resolution: RoundResolution = {
      round: state.round,
      actionType: "DEFENSE",
      phase: "DEFENSE",
      outcome: isPass ? "RIVAL_PASS" : "RIVAL_DRIBBLE",
      shotTier: "NORMAL_BLOCK",
      matchMinute: clock.eventMinute,
      matchAddedMinute: clock.eventAddedMinute,
      minutesElapsed,
      ultPanelImage: ultParticipants[0]?.panelImage ?? "",
      participants,
      ultParticipants,
      shouldShowCutIn: ultParticipants.length > 0,
      ultVsClash,
      rivalUltShowcase,
      scorerName: null,
      scorerShortName: null,
      synergyTitle: synergy?.title ?? null,
      synergyPlayline: synergy?.playline ?? null,
      ballRecovered: false,
      homeActor: leadHome,
      awayActor,
      homePower,
      awayPower,
      usedFlow: flowUsed,
      headline: isRivalKickoff
        ? `RIVAL KICKOFF → ${newCarrier.card.shortName}`
        : isPass
        ? `RIVAL PASS → ${newCarrier.card.shortName} (${newPaInfo.isNearPa ? "IN PA RANGE!!" : "ADVANCING"})`
        : `RIVAL DRIBBLE!! ${awayActor.card.shortName} PUSHES TO ${newPaInfo.isNearPa ? "YOUR PA!!" : "MIDFIELD"}`,
      subline: isRivalKickoff
        ? `${awayActor.card.shortName} tapped the kickoff pass cleanly to ${newCarrier.card.shortName}`
        : isPass
        ? `${awayActor.card.shortName} ${
            threat.suppressesDefense && ultParticipants.length === 0
              ? "suppressed your defense"
              : `beat ${leadHome.card.shortName}'s press`
          } (${awayPower} vs ${homePower}) → ${newCarrier.card.shortName}`
        : `${awayActor.card.shortName} ${
            threat.suppressesDefense && ultParticipants.length === 0
              ? "suppressed your defense"
              : `dribbled past ${leadHome.card.shortName}`
          } (${awayPower} vs ${homePower})`,
      ballStartX: awayActor.pitchX,
      ballStartY: awayActor.pitchY,
      ballEndX,
      ballEndY,
    };

    return {
      ...state,
      homeActors: nextHomeSynced,
      awayActors: nextAwaySynced,
      round: state.round + 1,
    isKickoffPass: false,
      minute: clock.nextMinute,
      half: clock.nextHalf,
      inAddedTime: clock.inAddedTime,
      addedTimeMinutes: clock.addedTimeMinutes,
      addedTimeElapsed: clock.addedTimeElapsed,
      addedTimeJustAnnounced: clock.addedTimeJustAnnounced,
      usedUltKeysThisHalf: nextUsedUltKeys,
      ultsUsedThisHalf: nextUltsUsedCount,
      activeChain: null,
      extraTimeFinalAttack: grantsRivalFinalAttack,
      isHalftime: effectiveEnterHalftime,
      phase: "DEFENSE",
      flowGauge: clamp((flowUsed ? 0 : state.flowGauge) + 10, 0, 100),
      awayFlowGauge: nextAwayFlow,
      counterBonusPct: 0,
      awayCounterBonusPct: 0,
      dribbleBonusPct: 0,
      awayBallCarrierSlot: nextAwayCarrier,
      awayBuildUpBonusPct: nextBuildUp,
      awayActiveChain: nextAwayChain,
      exhaustedDefendersThisPossession: nextExhaustedDefenders,
      awayExhaustedDefendersThisPossession: [],
      lastPanels: nextLastPanels,
      incomingThreat: nextThreat,
      ballX: ballEndX,
      ballY: ballEndY,
      lastResolution: resolution,
      history: [...state.history, resolution],
      isFinished: effectiveIsFinished,
    };
  }

  // =========================================================================
  // BRANCH B: RIVAL SHOT (INSIDE / EDGE OF HOME PA!)
  // =========================================================================
  // Higher shooting success rate when ONLY the Home GK is defending in Home's PA
  // or when Rival fires a Shooting Ult from INSIDE Home's PA!
  const onlyGkInHomePa =
    threat.paInfo.isNearPa && isOnlyGkInPa(state.homeActors, "HOME");
  const isRivalInsidePaShootUlt =
    threat.paInfo.zone === "INSIDE_PA" &&
    Boolean(threat.ultId) &&
    threat.ultCategory === "SHOOT";
  const rivalGoalChance = computePaShotGoalChance(
    awayPower,
    homePower,
    onlyGkInHomePa,
    false,
    isRivalInsidePaShootUlt
  );
  // Exact same OWN_HALF rule as Home `resolveTacticalShoot`!
  const saved =
    threat.paInfo.zone === "OWN_HALF"
      ? awayPower < homePower * 1.35
      : rng() >= rivalGoalChance;
  const clock = advanceClock(
    state,
    minutesElapsed,
    false,
    rng,
    !saved || Boolean(state.extraTimeFinalAttack)
  );

  let ultVsClash: UltVsClashData | null = null;
  if (ultParticipants.length > 0 && threat.ultId) {
    const leadDef = ultParticipants[0];
    ultVsClash = {
      clashType: "DEFENSE_VS_SHOOT",
      winner: saved ? "HOME" : "AWAY",
      homeSide: {
        actor: leadDef.actor,
        ultName: leadDef.actionName,
        ultCategory: "DEFENSE",
        impactWord: "LOCKDOWN!!",
        power: homePower,
        panelImage: leadDef.panelImage,
        chainNames: ultParticipants.map((p) => p.actor.card.shortName),
      },
      awaySide: {
        actor: awayActor,
        ultName: threat.ultName,
        ultCategory: threat.ultCategory,
        impactWord: "STRIKE!!",
        power: awayPower,
        panelImage: threat.ultPanelImage,
      },
    };
  }

  let shotTier: UltShotTier;
  let ballRecovered: boolean;
  let looseRecipient: LooseBallRecipient | null = null;
  let nextAwayScore = state.awayScore;
  const nextGoalEvents = [...state.goalEvents];

  const gkParticipant = participants.find((p) => p.actor.role === "GK") ?? null;
  const homeGkActor =
    gkParticipant?.actor ??
    state.homeActors.find((a) => a.role === "GK") ??
    leadHome;
  const defBlockType = saved
    ? classifyPaShotBlock(awayPower, homePower)
    : null;
  const isPerfectHomeBlockToGk = defBlockType === "PERFECT_BLOCK_TO_GK";

  const blockX = gkParticipant
    ? gkParticipant.actor.pitchX
    : Math.max(8, leadHome.pitchX);
  const blockY = gkParticipant ? gkParticipant.actor.pitchY : leadHome.pitchY;

  if (saved) {
    const isSteal =
      ultParticipants.length > 0 &&
      (flowUsed || homePower >= Math.round(awayPower * STEAL_RATIO));
    const isSuperClear = ultParticipants.length > 0 && !isSteal;
    if (isPerfectHomeBlockToGk) {
      // attack << defense: PERFECT BLOCK by GK or defender -> ball goes cleanly to Home GK!
      shotTier = isSteal
        ? "STEAL"
        : isSuperClear
        ? "SUPER_CLEAR"
        : "NORMAL_BLOCK";
      looseRecipient = {
        side: "HOME",
        actor: homeGkActor,
        distance: 0,
      };
      ballRecovered = true;
    } else {
      // attack similar to defense: DEFLECTED BLOCK -> loose ball randomly bounces to any player around the PA!
      shotTier = isSteal
        ? "STEAL"
        : isSuperClear
        ? "SUPER_CLEAR"
        : "NORMAL_BLOCK";
      looseRecipient = pickLooseBallRecipient(
        state.homeActors,
        state.awayActors,
        12,
        50,
        rng,
        1.1,
        true
      );
      ballRecovered = looseRecipient.side === "HOME";
    }
  } else {
    shotTier = "CONCEDED";
    ballRecovered = true; // Kickoff from center after conceding!
    nextAwayScore += 1;
    nextGoalEvents.push({
      side: "AWAY",
      minute: clock.eventMinute,
      addedMinute: clock.eventAddedMinute,
      half: clock.nextHalf,
      scorerName: awayActor.card.name,
      scorerShortName: awayActor.card.shortName,
      cardId: awayActor.card.id,
      actionName: threat.ultName,
      shotTier: "CONCEDED",
    });
  }

  const nextPhase: MatchPhase = ballRecovered ? "ATTACK" : "DEFENSE";
  const nextCarrier = !saved
    ? getKickoffCarrierSlot(state.homeActors)
    : isPerfectHomeBlockToGk
    ? homeGkActor.slotIndex
    : looseRecipient && looseRecipient.side === "HOME"
    ? looseRecipient.actor.slotIndex
    : leadHome.slotIndex;

  const updatedHome = state.homeActors.map((a) =>
    a.slotIndex === leadHome.slotIndex && saved
      ? { ...a, savesMade: a.savesMade + 1 }
      : a
  );
  const updatedAway = state.awayActors.map((a) =>
    a.slotIndex === awayActor.slotIndex && !saved
      ? { ...a, goalsScored: a.goalsScored + 1 }
      : a
  );

  let nextHomeActors: MatchActor[];
  let nextAwayActors: MatchActor[];
  let nextBallX: number;
  let nextBallY: number;
  let nextAwayCarrier: number;

  if (!saved) {
    // Rival scored -> Kickoff at center (50, 50) for Home!
    const reset = resetPitchPositions(
      syncActorCooldownFlags(updatedHome, nextUsedUltKeys, "ATTACK"),
      syncActorCooldownFlags(updatedAway, nextUsedUltKeys, "DEFENSE"),
      state.homeFormation,
      state.awayFormation,
      "ATTACK",
      nextCarrier,
      true
    );
    nextHomeActors = reset.homeActors;
    nextAwayActors = reset.awayActors;
    nextBallX = reset.ballX;
    nextBallY = reset.ballY;
    nextAwayCarrier = reset.awayCarrierSlot;
  } else if (looseRecipient) {
    // Block deflection / GK hold -> ball stays at recipient while all 22 players dynamically react!
    const movedOnSave = advancePitchMovement(
      updatedHome,
      updatedAway,
      looseRecipient.side,
      looseRecipient.actor.pitchX,
      looseRecipient.actor.pitchY,
      looseRecipient.actor.slotIndex
    );
    nextHomeActors = syncActorCooldownFlags(
      movedOnSave.homeActors,
      nextUsedUltKeys,
      nextPhase
    );
    nextAwayActors = syncActorCooldownFlags(
      movedOnSave.awayActors,
      nextUsedUltKeys,
      nextPhase === "ATTACK" ? "DEFENSE" : "ATTACK"
    );
    nextBallX = looseRecipient.actor.pitchX;
    nextBallY = looseRecipient.actor.pitchY;
    nextAwayCarrier =
      looseRecipient.side === "AWAY"
        ? looseRecipient.actor.slotIndex
        : getKickoffCarrierSlot(nextAwayActors);
  } else {
    // Clean Steal -> Home transitions smoothly into attack!
    const stealHomeActors = syncActorCooldownFlags(
      updatedHome,
      nextUsedUltKeys,
      "ATTACK"
    );
    const stealAwayActors = syncActorCooldownFlags(
      updatedAway,
      nextUsedUltKeys,
      "DEFENSE"
    );
    const stealCarrier = stealHomeActors[nextCarrier];
    const movedOnSteal = advancePitchMovement(
      stealHomeActors,
      stealAwayActors,
      "HOME",
      stealCarrier.pitchX,
      stealCarrier.pitchY,
      nextCarrier
    );
    nextHomeActors = movedOnSteal.homeActors;
    nextAwayActors = movedOnSteal.awayActors;
    nextBallX = stealCarrier.pitchX;
    nextBallY = stealCarrier.pitchY;
    nextAwayCarrier = getKickoffCarrierSlot(movedOnSteal.awayActors);
  }

  const nextAwayFlowAfterShot = clamp(
    (threat.usedFlow ? 0 : state.awayFlowGauge ?? 25) + (!saved ? 26 : 14),
    0,
    100
  );

  // Block OR Score resets exhausted normal defenders!
  const nextThreat =
    !clock.isFinished && !clock.enterHalftime && nextPhase === "DEFENSE"
      ? pickAwayThreat(
          nextAwayActors,
          nextHomeActors,
          nextAwayCarrier,
          0,
          nextUsedUltKeys,
          state.round + 1,
          rng,
          [],
          false,
          null,
          0,
          nextAwayFlowAfterShot
        )
      : null;

  const rivalTimeStamp = formatMatchMinute(clock.eventMinute, clock.eventAddedMinute);
  const headline = saved
    ? isPerfectHomeBlockToGk
      ? leadHome.role === "GK"
        ? `PERFECT SAVE!! GK ${homeGkActor.card.shortName} CLAIMS IT!`
        : `PERFECT BLOCK!! ${leadHome.card.shortName} → GK ${homeGkActor.card.shortName}`
      : `BLOCKED — LOOSE REBOUND!! (${looseRecipient?.actor.card.shortName ?? leadHome.card.shortName})`
    : `RIVAL GOAL ${rivalTimeStamp} — ${awayActor.card.shortName}`;

  const subline = saved
    ? isPerfectHomeBlockToGk
      ? `Perfect block by ${leadHome.card.shortName} (${homePower} DEF vs ${awayPower} ATK) — ball safely claimed by GK ${homeGkActor.card.shortName}!`
      : `Deflected block by ${leadHome.card.shortName} (${homePower} DEF vs ${awayPower} ATK) — loose ball randomly bounces to ${looseRecipient?.actor.card.shortName} (${
          looseRecipient?.side === "HOME" ? "YOUR BALL!" : "Rival rebound!"
        })`
    : `${threat.ultName} broke through (${awayPower} vs ${homePower}).`;

  const rivalUltShowcase: RivalUltShowcaseData | null =
    !ultVsClash && (Boolean(threat.ultId) || !saved)
      ? {
          actor: awayActor,
          ultName: threat.ultName,
          ultCategory: threat.ultCategory,
          power: awayPower,
          panelImage:
            threat.ultPanelImage ||
            pickRandomUltPanel(awayActor.card, undefined, rng),
          scored: !saved,
          isUlt: Boolean(threat.ultId),
        }
      : null;

  const resolution: RoundResolution = {
    round: state.round,
    actionType: "DEFENSE",
    phase: "DEFENSE",
    outcome: saved ? "HOME_DEFENSE_SAVE" : "AWAY_GOAL",
    shotTier,
    matchMinute: clock.eventMinute,
    matchAddedMinute: clock.eventAddedMinute,
    minutesElapsed,
    ultPanelImage: ultParticipants[0]?.panelImage ?? "",
    participants,
    ultParticipants,
    shouldShowCutIn: ultParticipants.length > 0,
    ultVsClash,
    rivalUltShowcase,
    scorerName: saved ? null : awayActor.card.name,
    scorerShortName: saved ? null : awayActor.card.shortName,
    synergyTitle: synergy?.title ?? null,
    synergyPlayline: synergy?.playline ?? null,
    ballRecovered,
    homeActor: leadHome,
    awayActor,
    homePower,
    awayPower,
    usedFlow: flowUsed,
    headline,
    subline,
    ballStartX: awayActor.pitchX,
    ballStartY: awayActor.pitchY,
    ballEndX: saved
      ? looseRecipient
        ? looseRecipient.actor.pitchX
        : blockX
      : 4,
    ballEndY: saved
      ? looseRecipient
        ? looseRecipient.actor.pitchY
        : blockY
      : 50,
  };

  return {
    ...state,
    homeActors: nextHomeActors,
    awayActors: nextAwayActors,
    round: state.round + 1,
    isKickoffPass: !saved && !clock.isFinished && !clock.enterHalftime,
    minute: clock.nextMinute,
    half: clock.nextHalf,
    inAddedTime: clock.inAddedTime,
    addedTimeMinutes: clock.addedTimeMinutes,
    addedTimeElapsed: clock.addedTimeElapsed,
    addedTimeJustAnnounced: clock.addedTimeJustAnnounced,
    usedUltKeysThisHalf: nextUsedUltKeys,
    ultsUsedThisHalf: nextUltsUsedCount,
    activeChain: null,
    extraTimeFinalAttack: false,
    isHalftime: clock.enterHalftime,
    phase: nextPhase,
    awayScore: nextAwayScore,
    flowGauge: clamp((flowUsed ? 0 : state.flowGauge) + (saved ? 22 : 16), 0, 100),
    awayFlowGauge: nextAwayFlowAfterShot,
    counterBonusPct: saved && ballRecovered ? 0.12 : 0,
    awayCounterBonusPct: 0,
    dribbleBonusPct: 0,
    ballCarrierSlot: nextCarrier,
    awayBallCarrierSlot: nextAwayCarrier,
    awayBuildUpBonusPct: 0,
    awayActiveChain: null,
    exhaustedDefendersThisPossession: [],
    awayExhaustedDefendersThisPossession: [],
    lastPanels: nextLastPanels,
    incomingThreat: nextThreat,
    goalEvents: nextGoalEvents,
    ballX: nextBallX,
    ballY: nextBallY,
    lastResolution: resolution,
    history: [...state.history, resolution],
    isFinished: clock.isFinished,
  };
}

// ============================================================================
// LEGACY COMPATIBILITY WRAPPERS (for Defense multi-select & existing callers)
// ============================================================================

export function getSelectablePlayers(
  state: MatchState,
  _flowArmed: boolean
): SelectableOption[] {
  const categories: UltCategory[] =
    state.phase === "ATTACK" ? ["SHOOT", "PASS", "DRIBBLE"] : ["DEFENSE"];

  const threat = state.phase === "DEFENSE" ? state.incomingThreat : null;
  const awayCarrier = threat ? state.awayActors[threat.awayActorSlot] : null;
  const exhaustedSet = new Set(state.exhaustedDefendersThisPossession);
  const allExhausted = exhaustedSet.size >= state.homeActors.length;
  const proxMap =
    threat && awayCarrier
      ? evaluateHomeDefenderProximity(
          state.homeActors,
          awayCarrier.pitchX,
          awayCarrier.pitchY,
          threat.intent,
          threat.targetX,
          threat.targetY
        )
      : null;

  return state.homeActors
    .map((actor) => {
      const matchingAll = actor.card.ults.filter((u) =>
        categories.includes(u.category)
      );
      const availableUlts = getAvailableUltsForActor(state, actor, categories);
      const bestUlt = availableUlts[0] ?? null;
      const prox = proxMap ? proxMap[actor.slotIndex] : undefined;
      const proxMult = prox?.proximityMult ?? 1.0;
      const isExhaustedDefender =
        state.phase === "DEFENSE" &&
        !allExhausted &&
        exhaustedSet.has(actor.slotIndex);
      const isOutOfThreatRange = Boolean(
        state.phase === "DEFENSE" &&
          ((threat?.intent === "PASS" && !threat.isKickoffPass) ||
            threat?.intent === "DRIBBLE") &&
          prox &&
          prox.dist >
            (threat.intent === "DRIBBLE"
              ? MAX_DRIBBLE_DEFENSE_DISTANCE
              : MAX_PASS_INTERCEPTION_DISTANCE)
      );

      const gkBal =
        state.phase === "DEFENSE" ? getGkDefenseBalanceMult(actor) : 1.0;
      const baseRaw =
        state.phase === "ATTACK"
          ? actor.computed.baseAttackPower * actor.computed.affinityMultiplier
          : actor.computed.baseDefensePower *
            actor.computed.affinityMultiplier *
            proxMult *
            gkBal;
      const projectedPower =
        state.phase === "DEFENSE"
          ? computeSingleDefenderPower(actor, bestUlt, proxMult)
          : bestUlt
          ? Math.round(computeUltActionPower(actor, bestUlt) * proxMult)
          : Math.round(baseRaw * NORMAL_LEAD_MULT);
      const supportPower = bestUlt
        ? Math.round(
            computeUltActionPower(actor, bestUlt) * proxMult * gkBal * ULT_SUPPORT_MULT
          )
        : Math.round(baseRaw * NORMAL_SUPPORT_MULT);

      return {
        actor,
        projectedPower,
        supportPower,
        ultReady: Boolean(bestUlt),
        hasMatchingUlt: matchingAll.length > 0,
        ultStatus: (bestUlt
          ? "ULT"
          : matchingAll.length > 0
          ? "USED_HALF"
          : "NO_ULT") as SelectableOption["ultStatus"],
        isAvailable: !isExhaustedDefender && !isOutOfThreatRange,
        ultName: isExhaustedDefender
          ? "EXHAUSTED"
          : isOutOfThreatRange
          ? "OUT OF RANGE"
          : bestUlt
          ? bestUlt.name
          : state.phase === "ATTACK"
          ? "Normal Shot"
          : threat?.intent === "PASS"
          ? "Intercept Press"
          : threat?.intent === "DRIBBLE"
          ? "Standing Tackle"
          : "Normal Block",
        ultSubtitle: isExhaustedDefender
          ? "EXHAUSTED"
          : bestUlt
          ? `${bestUlt.category} ULT (x${bestUlt.multiplier.toFixed(2)})`
          : matchingAll.length > 0
          ? "USED"
          : "NORMAL",
        availableUlts,
        isNearBall: prox?.isNearBall,
        distToBall: prox?.dist,
        proximityMult: prox?.proximityMult,
        isExhaustedDefender,
      };
    })
    .sort((a, b) => {
      if (state.phase === "DEFENSE") {
        // Available defenders before exhausted defenders
        if (Boolean(a.isExhaustedDefender) !== Boolean(b.isExhaustedDefender)) {
          return a.isExhaustedDefender ? 1 : -1;
        }
        // Put defenders NEAR THE BALL first so the user sees who is pressing right on the ball!
        if (Boolean(a.isNearBall) !== Boolean(b.isNearBall)) {
          return a.isNearBall ? -1 : 1;
        }
      }
      if (a.ultReady !== b.ultReady) return a.ultReady ? -1 : 1;
      return b.projectedPower - a.projectedPower;
    });
}

export function evaluateSelection(
  state: MatchState,
  selectedSlots: number[],
  flowArmed: boolean
): SelectionEvaluation {
  const exhaustedSet = new Set(state.exhaustedDefendersThisPossession);
  const allExhausted = exhaustedSet.size >= state.homeActors.length;
  const uniqueSlots = Array.from(new Set(selectedSlots))
    .filter(
      (s) =>
        Boolean(state.homeActors[s]) &&
        (state.phase !== "DEFENSE" || allExhausted || !exhaustedSet.has(s))
    )
    .slice(0, MAX_COMBO_SIZE);
  const flowActive = flowArmed && state.flowGauge >= 100;
  const opts = getSelectablePlayers(state, flowArmed);
  const optMap = new Map(opts.map((o) => [o.actor.slotIndex, o]));

  let rawPower = 0;
  const entries: ActionParticipant[] = uniqueSlots.map((slotIdx, idx) => {
    const opt = optMap.get(slotIdx)!;
    // On DEFENSE: sum every defender's full individual power, then scale by 1.0 / 0.75 / 0.55!
    const contrib =
      state.phase === "DEFENSE"
        ? opt.projectedPower
        : idx === 0
        ? opt.projectedPower
        : opt.supportPower;
    rawPower += contrib;
    return {
      actor: opt.actor,
      isLead: idx === 0,
      isScorer: state.phase === "ATTACK" && idx === uniqueSlots.length - 1,
      hasMatchingUlt: opt.hasMatchingUlt,
      usedUlt: opt.ultReady,
      ultStatus: opt.ultStatus,
      actionName: opt.ultName,
      ultCategory: opt.availableUlts[0]?.category,
      contribution: contrib,
      panelImage: "",
    };
  });

  const ultEntries = entries.filter((e) => e.usedUlt);
  const synergy = findComboSynergy(entries.map((e) => e.actor.card.characterKey));
  const synergyBonusPct = synergy?.bonusPct ?? 0;
  const counterBonusPct = state.phase === "ATTACK" ? state.counterBonusPct : 0;
  const dribbleBonusPct = state.phase === "ATTACK" ? state.dribbleBonusPct : 0;
  const defenseComboMult =
    state.phase === "DEFENSE" ? getDefenseComboMultiplier(uniqueSlots.length) : 1.0;
  const suppressMult =
    state.phase === "DEFENSE" &&
    state.incomingThreat?.suppressesDefense &&
    ultEntries.length === 0
      ? RIVAL_SUPPRESS_NON_ULT_MULT
      : 1.0;

  const totalPower = Math.round(
    rawPower *
      defenseComboMult *
      suppressMult *
      (1 + synergyBonusPct + counterBonusPct + dribbleBonusPct) *
      (flowActive ? FLOW_MULTIPLIER : 1.0)
  );

  return {
    entries,
    ultEntries,
    rawPower,
    synergy,
    synergyBonusPct,
    synergyLabel: synergy?.title ?? null,
    synergyPlayline: synergy?.playline ?? null,
    counterBonusPct,
    dribbleBonusPct,
    flowActive,
    defenseComboMult,
    totalPower,
    timeCost:
      state.phase === "ATTACK"
        ? getAttackTimeCost(Math.max(1, uniqueSlots.length))
        : 0,
    scorerSlotIndex:
      state.phase === "ATTACK" && uniqueSlots.length > 0
        ? uniqueSlots[uniqueSlots.length - 1]
        : null,
  };
}

export function resolvePassAction(
  state: MatchState,
  targetSlot: number,
  rng: () => number = Math.random
): MatchState {
  return resolveTacticalPass(state, targetSlot, null, false, rng);
}

export function resolveDribbleAction(
  state: MatchState,
  rng: () => number = Math.random
): MatchState {
  return resolveTacticalDribble(state, null, false, rng);
}

export function resolveRoundAction(
  state: MatchState,
  selectedSlotsInput: number | number[],
  flowArmed: boolean,
  rng: () => number = Math.random
): MatchState {
  if (state.phase === "DEFENSE") {
    return resolveTacticalDefense(state, selectedSlotsInput, null, flowArmed, rng);
  }
  // Mandatory 100% Kickoff Pass to own Midfield on match start, after goals, and 2nd-half start
  if (state.isKickoffPass) {
    const kickoff = chooseSmartAutoPassTarget(state, false, rng);
    if (kickoff) {
      return resolveTacticalPass(state, kickoff.targetSlot, null, false, rng);
    }
  }
  const slots = Array.isArray(selectedSlotsInput)
    ? selectedSlotsInput
    : [selectedSlotsInput];
  const shooterSlot = slots[slots.length - 1] ?? state.ballCarrierSlot;
  const carrier = state.homeActors[shooterSlot] ?? state.homeActors[state.ballCarrierSlot];
  const shootUlt = getAvailableUltsForActor(state, carrier, ["SHOOT"])[0] ?? null;
  const nextState: MatchState = { ...state, ballCarrierSlot: carrier.slotIndex };
  return resolveTacticalShoot(nextState, shootUlt?.id ?? null, flowArmed, rng);
}

// ============================================================================
// HALFTIME SUBSTITUTIONS & 2ND HALF RESUME (RESETS EVERY ULT ONCE-PER-HALF!)
// ============================================================================

export function applyHalftimeSubstitution(
  state: MatchState,
  pitchSlotIndex: number,
  benchIndex: number,
  ownedCards: Record<string, OwnedCardState>
): MatchState {
  if (!state.isHalftime) return state;
  const currentStarter = state.homeActors[pitchSlotIndex];
  const subActor = state.benchActors[benchIndex];
  if (!currentStarter || !subActor) return state;

  const conflict = state.homeActors.some(
    (a) =>
      a.slotIndex !== pitchSlotIndex &&
      a.card.characterKey === subActor.card.characterKey
  );
  if (conflict) return state;

  const slotDef = FORMATIONS[state.homeFormation].slots[pitchSlotIndex];
  const newStarterComputed = computeCardStats(
    subActor.card,
    ownedCards[subActor.card.id],
    slotDef?.role ?? currentStarter.role
  );

  const incomingStarter: MatchActor = {
    slotIndex: pitchSlotIndex,
    side: "HOME",
    role: slotDef?.role ?? currentStarter.role,
    slotLabel: slotDef?.label ?? currentStarter.slotLabel,
    card: subActor.card,
    computed: newStarterComputed,
    pitchX: currentStarter.pitchX,
    pitchY: currentStarter.pitchY,
    cooldown: 0,
    goalsScored: subActor.goalsScored,
    savesMade: subActor.savesMade,
  };

  const outgoingBench: MatchActor = {
    slotIndex: benchIndex,
    side: "HOME",
    role: currentStarter.card.bestPosition,
    slotLabel: `SUB ${benchIndex + 1}`,
    card: currentStarter.card,
    computed: computeCardStats(
      currentStarter.card,
      ownedCards[currentStarter.card.id]
    ),
    pitchX: 50,
    pitchY: 50,
    cooldown: 0,
    goalsScored: currentStarter.goalsScored,
    savesMade: currentStarter.savesMade,
  };

  const nextHomeActors = state.homeActors.map((a) =>
    a.slotIndex === pitchSlotIndex ? incomingStarter : a
  );
  const nextBenchActors = state.benchActors.map((b, idx) =>
    idx === benchIndex ? outgoingBench : b
  );

  return {
    ...state,
    homeActors: nextHomeActors,
    benchActors: nextBenchActors,
    subsUsed: state.subsUsed + 1,
  };
}

export function resumeSecondHalf(
  state: MatchState,
  rng: () => number = Math.random
): MatchState {
  if (!state.isHalftime || state.isFinished) return state;

  const secondHalfPhase: MatchPhase =
    state.kickoffSide === "HOME" ? "DEFENSE" : "ATTACK";
  const freshHome = state.homeActors.map((a) => ({ ...a, cooldown: 0 }));
  const freshAway = state.awayActors.map((a) => ({ ...a, cooldown: 0 }));
  const nextCarrier = getKickoffCarrierSlot(freshHome);
  const nextAwayCarrier = getKickoffCarrierSlot(freshAway);

  const reset = resetPitchPositions(
    freshHome,
    freshAway,
    state.homeFormation,
    state.awayFormation,
    secondHalfPhase,
    nextCarrier,
    true,
    nextAwayCarrier
  );

  const nextThreat =
    secondHalfPhase === "DEFENSE"
      ? pickAwayThreat(
          reset.awayActors,
          reset.homeActors,
          reset.awayCarrierSlot,
          0,
          [],
          state.round,
          rng,
          [],
          true,
          null,
          0,
          state.awayFlowGauge ?? 25
        )
      : null;

  return {
    ...state,
    homeActors: reset.homeActors,
    awayActors: reset.awayActors,
    half: 2,
    minute: HALF_TIME_MINUTE,
    inAddedTime: false,
    addedTimeMinutes: 0,
    addedTimeElapsed: 0,
    addedTimeJustAnnounced: null,
    usedUltKeysThisHalf: [], // Every Ult resets once-per-half at Halftime!
    ultsUsedThisHalf: 0,
    activeChain: null,
    awayActiveChain: null,
    extraTimeFinalAttack: false,
    isHalftime: false,
    isKickoffPass: true,
    phase: secondHalfPhase,
    dribbleBonusPct: 0,
    counterBonusPct: 0,
    awayCounterBonusPct: 0,
    ballCarrierSlot: nextCarrier,
    awayBallCarrierSlot: reset.awayCarrierSlot,
    awayBuildUpBonusPct: 0,
    exhaustedDefendersThisPossession: [],
    awayExhaustedDefendersThisPossession: [],
    incomingThreat: nextThreat,
    ballX: 50,
    ballY: 50,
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
    gems: Math.round(state.stage.repeatGems * 0.25),
    trainingData: Math.round(state.stage.trainingReward * 0.35),
    isFirstClear: false,
  };
}
