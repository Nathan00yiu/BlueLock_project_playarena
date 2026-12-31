import {
  CARD_BY_ID,
  RARITY_META,
  RARITY_ORDER,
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

function getBestUniqueOwnedCards(
  ownedCards: Record<string, OwnedCardState>
): CharacterCard[] {
  const bestByChar = new Map<string, CharacterCard>();
  for (const id of Object.keys(ownedCards)) {
    const card = CARD_BY_ID[id];
    if (!card) continue;
    const prev = bestByChar.get(card.characterKey);
    if (!prev) {
      bestByChar.set(card.characterKey, card);
      continue;
    }
    const sNew = computeCardStats(card, ownedCards[card.id]);
    const sPrev = computeCardStats(prev, ownedCards[prev.id]);
    const newTotal = sNew.attackUltPower + sNew.defenseUltPower;
    const prevTotal = sPrev.attackUltPower + sPrev.defenseUltPower;
    const isBetter =
      sNew.ovr !== sPrev.ovr
        ? sNew.ovr > sPrev.ovr
        : newTotal !== prevTotal
        ? newTotal > prevTotal
        : RARITY_ORDER.indexOf(card.rarity) < RARITY_ORDER.indexOf(prev.rarity);
    if (isBetter) {
      bestByChar.set(card.characterKey, card);
    }
  }
  return Array.from(bestByChar.values());
}

function getSlotFitScore(
  card: CharacterCard,
  owned: OwnedCardState | undefined,
  role: Position
): number {
  const computed = computeCardStats(card, owned, role);
  const primaryPower =
    role === "DF" || role === "GK"
      ? computed.defenseUltPower
      : role === "FW"
      ? computed.attackUltPower
      : (computed.attackUltPower + computed.defenseUltPower) * 0.55;
  const affinityTiebreak =
    computed.affinity === "BEST" ? 20 : computed.affinity === "SECONDARY" ? 8 : -15;
  return primaryPower + affinityTiebreak;
}

/**
 * Automatically builds the highest-value legal 11-player lineup for a given formation:
 * - Enforces at most 1 variant per characterKey on the pitch.
 * - Keeps the best owned true GK in goal whenever any GK is owned.
 * - Puts the highest-OVR owned players onto the Starting XI first (so stronger cards are never
 *   left on the subs bench behind weaker starters), then assigns them to their optimal formation
 *   positions using exact dynamic programming over DF / MF / FW slots.
 */
export function buildAutoBestLineup(
  ownedCards: Record<string, OwnedCardState>,
  formationId: FormationId
): string[] {
  const formation = FORMATIONS[formationId];
  const uniqueCards = getBestUniqueOwnedCards(ownedCards);

  const gkSlot = formation.slots.find((s) => s.role === "GK");
  const outfieldSlots = formation.slots.filter((s) => s.role !== "GK");

  // 1. Specialist GK slot: strictly prioritize true Goalkeepers whenever any GK is owned
  const trueGks = uniqueCards.filter((c) => c.bestPosition === "GK");
  const gkPool = [...(trueGks.length > 0 ? trueGks : uniqueCards)].sort((a, b) => {
    const sa = computeCardStats(a, ownedCards[a.id], "GK");
    const sb = computeCardStats(b, ownedCards[b.id], "GK");
    if (sb.defenseUltPower !== sa.defenseUltPower) {
      return sb.defenseUltPower - sa.defenseUltPower;
    }
    if (sb.ovr !== sa.ovr) return sb.ovr - sa.ovr;
    return RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity);
  });
  const chosenGk = gkPool[0];

  // 2. Remaining unique characters sorted deterministically by OVR & total combat power
  const pool = uniqueCards
    .filter((c) => !chosenGk || c.characterKey !== chosenGk.characterKey)
    .sort((a, b) => {
      const sa = computeCardStats(a, ownedCards[a.id]);
      const sb = computeCardStats(b, ownedCards[b.id]);
      if (sb.ovr !== sa.ovr) return sb.ovr - sa.ovr;
      const powerDiff =
        sb.attackUltPower + sb.defenseUltPower - (sa.attackUltPower + sa.defenseUltPower);
      if (powerDiff !== 0) return powerDiff;
      const rDiff = RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity);
      if (rDiff !== 0) return rDiff;
      return a.id.localeCompare(b.id);
    });

  const dfSlots = outfieldSlots.filter((s) => s.role === "DF");
  const mfSlots = outfieldSlots.filter((s) => s.role === "MF");
  const fwSlots = outfieldSlots.filter((s) => s.role === "FW");
  const n = pool.length;
  const nDF = dfSlots.length;
  const nMF = mfSlots.length;
  const nFW = fwSlots.length;

  // Lexicographic weight: OVR dominates so the strongest players ALWAYS start on the team first,
  // while slot fit score breaks OVR ties and places every starter in their optimal role.
  const OVR_PRIORITY_WEIGHT = 100000;
  const scoresDF = new Float64Array(n);
  const scoresMF = new Float64Array(n);
  const scoresFW = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const card = pool[i];
    const owned = ownedCards[card.id];
    const base = computeCardStats(card, owned).ovr * OVR_PRIORITY_WEIGHT;
    scoresDF[i] = base + getSlotFitScore(card, owned, "DF");
    scoresMF[i] = base + getSlotFitScore(card, owned, "MF");
    scoresFW[i] = base + getSlotFitScore(card, owned, "FW");
  }

  const strideF = nFW + 1;
  const strideM = (nMF + 1) * strideF;
  const strideD = (nDF + 1) * strideM;
  const totalStates = (n + 1) * strideD;
  const dp = new Float64Array(totalStates).fill(-1e18);
  // 0 = skip, 1 = DF, 2 = MF, 3 = FW
  const choice = new Uint8Array(totalStates);

  const maxPick = Math.min(n, nDF + nMF + nFW);
  for (let d = 0; d <= nDF; d++) {
    for (let m = 0; m <= nMF; m++) {
      for (let f = 0; f <= nFW; f++) {
        if (d + m + f === maxPick) {
          dp[n * strideD + d * strideM + m * strideF + f] = 0;
        }
      }
    }
  }

  for (let i = n - 1; i >= 0; i--) {
    const iOff = i * strideD;
    const nextOff = (i + 1) * strideD;
    for (let d = 0; d <= nDF; d++) {
      const dOff = d * strideM;
      for (let m = 0; m <= nMF; m++) {
        const mOff = m * strideF;
        for (let f = 0; f <= nFW; f++) {
          const idx = iOff + dOff + mOff + f;
          let best = dp[nextOff + dOff + mOff + f];
          let bestAct = 0;

          if (d < nDF) {
            const val = scoresDF[i] + dp[nextOff + (d + 1) * strideM + mOff + f];
            if (val > best) {
              best = val;
              bestAct = 1;
            }
          }
          if (m < nMF) {
            const val = scoresMF[i] + dp[nextOff + dOff + (m + 1) * strideF + f];
            if (val > best) {
              best = val;
              bestAct = 2;
            }
          }
          if (f < nFW) {
            const val = scoresFW[i] + dp[nextOff + dOff + mOff + (f + 1)];
            if (val > best) {
              best = val;
              bestAct = 3;
            }
          }

          dp[idx] = best;
          choice[idx] = bestAct;
        }
      }
    }
  }

  const roleBuckets: Record<"DF" | "MF" | "FW", CharacterCard[]> = {
    DF: [],
    MF: [],
    FW: [],
  };
  let d = 0;
  let m = 0;
  let f = 0;
  for (let i = 0; i < n; i++) {
    const act = choice[i * strideD + d * strideM + m * strideF + f];
    if (act === 1) {
      roleBuckets.DF.push(pool[i]);
      d += 1;
    } else if (act === 2) {
      roleBuckets.MF.push(pool[i]);
      m += 1;
    } else if (act === 3) {
      roleBuckets.FW.push(pool[i]);
      f += 1;
    }
  }

  const assigned: (string | null)[] = Array(11).fill(null);
  if (gkSlot && chosenGk) {
    assigned[gkSlot.slotIndex] = chosenGk.id;
  }

  const roleAssignments: Array<["DF" | "MF" | "FW", typeof dfSlots]> = [
    ["DF", dfSlots],
    ["MF", mfSlots],
    ["FW", fwSlots],
  ];
  for (const [role, roleSlots] of roleAssignments) {
    const sortedCards = roleBuckets[role].sort(
      (a, b) =>
        getSlotFitScore(b, ownedCards[b.id], role) -
        getSlotFitScore(a, ownedCards[a.id], role)
    );
    const orderedSlots = [...roleSlots].sort(
      (a, b) => Math.abs(a.y - 50) - Math.abs(b.y - 50)
    );
    orderedSlots.forEach((slot, idx) => {
      const card = sortedCards[idx];
      if (card) {
        assigned[slot.slotIndex] = card.id;
      }
    });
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

  const candidates = getBestUniqueOwnedCards(ownedCards)
    .filter((c) => !usedChars.has(c.characterKey))
    .sort((a, b) => {
      const sa = computeCardStats(a, ownedCards[a.id]);
      const sb = computeCardStats(b, ownedCards[b.id]);
      if (sb.ovr !== sa.ovr) return sb.ovr - sa.ovr;
      const powerDiff =
        sb.attackUltPower + sb.defenseUltPower - (sa.attackUltPower + sa.defenseUltPower);
      if (powerDiff !== 0) return powerDiff;
      const rDiff = RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity);
      if (rDiff !== 0) return rDiff;
      return a.id.localeCompare(b.id);
    });

  return candidates.slice(0, count).map((c) => c.id);
}
