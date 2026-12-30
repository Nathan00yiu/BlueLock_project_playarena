import {
  CARD_BY_ID,
  RARITY_META,
  type CharacterCard,
  type FifaBaseStats,
  type Position,
} from "../data/characters.ts";
import { FORMATIONS, type FormationId } from "../data/formations.ts";

export interface OwnedCardState {
  cardId: string;
  level: number;
  /** Limit break stars: 0..5 (duplicates grant +1 star up to 5) */
  stars: number;
  copies: number;
  obtainedAt: number;
}

export type PositionAffinity = "BEST" | "SECONDARY" | "OUT";

export interface ComputedCardStats {
  stats: FifaBaseStats;
  ovr: number;
  /** Raw offensive clash power before Ult multiplier & Flow */
  baseAttackPower: number;
  /** Raw defensive clash power before Ult multiplier & Flow */
  baseDefensePower: number;
  /** Projected Attack Ult power including Ult multiplier & Position affinity */
  attackUltPower: number;
  /** Projected Defense Ult power including Ult multiplier & Position affinity */
  defenseUltPower: number;
  affinity: PositionAffinity;
  affinityMultiplier: number;
}

export const STAT_CAP = 110;

export const POSITION_AFFINITY_MULTIPLIER: Record<PositionAffinity, number> = {
  BEST: 1.2,
  SECONDARY: 1.05,
  OUT: 0.85,
};

/** Specialist Goalkeeper slot multipliers: true GKs gain +150% (2.5x); non-GKs suffer -50% (0.5x) */
export const GK_BEST_AFFINITY_MULTIPLIER = 2.5;
export const GK_OUT_AFFINITY_MULTIPLIER = 0.5;

export function getPositionAffinity(
  card: CharacterCard,
  assignedRole?: Position
): PositionAffinity {
  if (!assignedRole) return "BEST";
  if (card.bestPosition === assignedRole) return "BEST";
  if (card.secondaryPosition === assignedRole) return "SECONDARY";
  return "OUT";
}

export function getAffinityMultiplier(
  card: CharacterCard,
  assignedRole?: Position
): number {
  if (!assignedRole) return 1.0;
  const affinity = getPositionAffinity(card, assignedRole);
  if (assignedRole === "GK") {
    if (affinity === "BEST") return GK_BEST_AFFINITY_MULTIPLIER;
    if (affinity === "SECONDARY") return POSITION_AFFINITY_MULTIPLIER.SECONDARY;
    return GK_OUT_AFFINITY_MULTIPLIER;
  }
  return POSITION_AFFINITY_MULTIPLIER[affinity];
}

export function getMaxLevel(card: CharacterCard): number {
  return RARITY_META[card.rarity].maxLevel;
}

export function getUpgradeCost(level: number): number {
  return 120 + (level - 1) * 85;
}

export function computeCardStats(
  card: CharacterCard,
  owned?: Pick<OwnedCardState, "level" | "stars">,
  assignedRole?: Position
): ComputedCardStats {
  // No character leveling — power grows exclusively by pulling duplicate copies (Limit Break ★0 -> ★5)!
  const stars = Math.max(0, Math.min(5, owned?.stars ?? 0));

  // Pure Limit Break progression curve tuned for the 110 stat cap:
  // ★0 URs start at ~92–95 OVR; each duplicate pull grants +2.4 base & +1.8% scaling so ★5 URs peak at 110.
  const starFlatBonus = stars * 2.4;
  const starMul = 1 + stars * 0.018;

  const scaleStat = (base: number) =>
    Math.min(STAT_CAP, Math.round((base + starFlatBonus) * starMul));

  const stats: FifaBaseStats = {
    pac: scaleStat(card.baseStats.pac),
    sho: scaleStat(card.baseStats.sho),
    pas: scaleStat(card.baseStats.pas),
    dri: scaleStat(card.baseStats.dri),
    def: scaleStat(card.baseStats.def),
    phy: scaleStat(card.baseStats.phy),
  };

  // Role-weighted FIFA OVR calculation
  let ovrRaw: number;
  if (card.bestPosition === "FW") {
    ovrRaw =
      stats.sho * 0.34 +
      stats.dri * 0.24 +
      stats.pac * 0.2 +
      stats.pas * 0.1 +
      stats.phy * 0.12;
  } else if (card.bestPosition === "MF") {
    ovrRaw =
      stats.pas * 0.28 +
      stats.dri * 0.26 +
      stats.pac * 0.16 +
      stats.sho * 0.14 +
      stats.def * 0.1 +
      stats.phy * 0.06;
  } else if (card.bestPosition === "DF") {
    ovrRaw =
      stats.def * 0.4 +
      stats.phy * 0.26 +
      stats.pac * 0.16 +
      stats.pas * 0.12 +
      stats.dri * 0.06;
  } else {
    // GK
    ovrRaw =
      stats.def * 0.46 +
      stats.phy * 0.28 +
      stats.pac * 0.14 +
      stats.pas * 0.12;
  }

  const ovr = Math.min(STAT_CAP, Math.round(ovrRaw));

  const affinity = getPositionAffinity(card, assignedRole);
  const affinityMultiplier = getAffinityMultiplier(card, assignedRole);

  // Uncapped internal combat ratings scaled purely by Limit Break stars (★0..★5)
  const uncappedScale = (base: number) =>
    (base + stars * 6.8) * (1 + stars * 0.045);
  const uPac = uncappedScale(card.baseStats.pac);
  const uSho = uncappedScale(card.baseStats.sho);
  const uPas = uncappedScale(card.baseStats.pas);
  const uDri = uncappedScale(card.baseStats.dri);
  const uDef = uncappedScale(card.baseStats.def);
  const uPhy = uncappedScale(card.baseStats.phy);

  const baseAttackPower = Math.round(
    uSho * 0.5 + uDri * 0.25 + uPac * 0.15 + uPas * 0.1
  );
  const baseDefensePower = Math.round(
    uDef * 0.55 + uPhy * 0.3 + uPac * 0.1 + uPas * 0.05
  );

  const attackUltPower = Math.round(
    baseAttackPower * card.attackUlt.multiplier * affinityMultiplier
  );
  const defenseUltPower = Math.round(
    baseDefensePower * card.defenseUlt.multiplier * affinityMultiplier
  );

  return {
    stats,
    ovr,
    baseAttackPower,
    baseDefensePower,
    attackUltPower,
    defenseUltPower,
    affinity,
    affinityMultiplier,
  };
}

export interface TeamSummary {
  avgOvr: number;
  totalAttack: number;
  totalDefense: number;
  bestPosCount: number;
}

export function computeTeamSummary(
  lineup: string[],
  ownedCards: Record<string, OwnedCardState>,
  formationId: FormationId
): TeamSummary {
  const formation = FORMATIONS[formationId];
  let ovrSum = 0;
  let totalAttack = 0;
  let totalDefense = 0;
  let bestPosCount = 0;

  formation.slots.forEach((slot, idx) => {
    const cardId = lineup[idx];
    const card = CARD_BY_ID[cardId];
    if (!card) return;
    const computed = computeCardStats(card, ownedCards[cardId], slot.role);
    ovrSum += computed.ovr;
    totalAttack += computed.attackUltPower;
    totalDefense += computed.defenseUltPower;
    if (computed.affinity === "BEST") bestPosCount += 1;
  });

  return {
    avgOvr: Math.round(ovrSum / 11),
    totalAttack,
    totalDefense,
    bestPosCount,
  };
}

/**
 * Automatically builds the highest-value legal 11-player lineup for a given formation:
 * - Enforces at most 1 variant per characterKey on the pitch.
 * - Strongly prioritizes Best Position (+20%) and Secondary Position (+5%) matches.
 */
export function buildAutoBestLineup(
  ownedCards: Record<string, OwnedCardState>,
  formationId: FormationId
): string[] {
  const formation = FORMATIONS[formationId];
  const ownedList = Object.keys(ownedCards)
    .map((id) => CARD_BY_ID[id])
    .filter((c): c is CharacterCard => Boolean(c));

  const assigned: (string | null)[] = Array(11).fill(null);
  const usedCharacters = new Set<string>();

  // Fill order: GK first, then DF, then MF, then FW so specialized positions get their stars
  const rolePriority: Record<Position, number> = { GK: 0, DF: 1, MF: 2, FW: 3 };
  const orderedSlots = [...formation.slots].sort(
    (a, b) => rolePriority[a.role] - rolePriority[b.role]
  );

  for (const slot of orderedSlots) {
    let bestCard: CharacterCard | null = null;
    let bestScore = -1;

    // For the GK slot, strictly prioritize true Goalkeepers whenever any GK is owned
    const hasAvailableGk =
      slot.role === "GK" &&
      ownedList.some(
        (c) => !usedCharacters.has(c.characterKey) && c.bestPosition === "GK"
      );

    for (const card of ownedList) {
      if (usedCharacters.has(card.characterKey)) continue;
      if (hasAvailableGk && card.bestPosition !== "GK") continue;
      const computed = computeCardStats(card, ownedCards[card.id], slot.role);
      const primaryPower =
        slot.role === "DF" || slot.role === "GK"
          ? computed.defenseUltPower
          : slot.role === "FW"
          ? computed.attackUltPower
          : (computed.attackUltPower + computed.defenseUltPower) * 0.55;

      // Slight extra weight for true best-position match so Aiku lands at DF, Sae at MF, Isagi at FW
      const affinityTiebreak =
        computed.affinity === "BEST" ? 28 : computed.affinity === "SECONDARY" ? 8 : -20;

      const score = primaryPower + affinityTiebreak;
      if (score > bestScore) {
        bestScore = score;
        bestCard = card;
      }
    }

    if (bestCard) {
      assigned[slot.slotIndex] = bestCard.id;
      usedCharacters.add(bestCard.characterKey);
    }
  }

  return assigned.map((id) => id ?? "facility_dfc_n");
}

/**
 * Picks up to `count` best owned backup players whose characterKey is NOT already in `lineup`.
 */
export function buildAutoBench(
  ownedCards: Record<string, OwnedCardState>,
  lineup: string[],
  count = 5
): string[] {
  const usedChars = new Set<string>();
  for (const id of lineup) {
    const c = CARD_BY_ID[id];
    if (c) usedChars.add(c.characterKey);
  }

  const candidates = Object.keys(ownedCards)
    .map((id) => CARD_BY_ID[id])
    .filter((c): c is CharacterCard => Boolean(c) && !usedChars.has(c.characterKey))
    .sort((a, b) => {
      const sa = computeCardStats(a, ownedCards[a.id]);
      const sb = computeCardStats(b, ownedCards[b.id]);
      if (sb.ovr !== sa.ovr) return sb.ovr - sa.ovr;
      return sb.attackUltPower + sb.defenseUltPower - (sa.attackUltPower + sa.defenseUltPower);
    });

  const picked: string[] = [];
  for (const card of candidates) {
    if (picked.length >= count) break;
    if (usedChars.has(card.characterKey)) continue;
    picked.push(card.id);
    usedChars.add(card.characterKey);
  }
  return picked;
}
