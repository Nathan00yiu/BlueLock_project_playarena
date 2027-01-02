import {
  COLLECTIBLE_CARDS,
  type CharacterCard,
  type Position,
  type Rarity,
} from "../data/characters.ts";
import { FORMATIONS, type FormationId } from "../data/formations.ts";
import type { RivalStage, StageDifficulty } from "../data/stages.ts";

export const INFINITY_TOTAL_FLOORS = 40;
/** Normal users can reset & regenerate Infinity Tower once every 7 days */
export const INFINITY_RESET_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export type InfinityTierId = "stratum" | "selection" | "u20" | "nel" | "apex";

export interface InfinityFloor {
  floor: number;
  tierId: InfinityTierId;
  tierLabel: string;
  tierColor: string;
  isBoss: boolean;
  stage: RivalStage;
}

export interface InfinityResetStatus {
  canReset: boolean;
  remainingMs: number;
  nextResetAt: number | null;
}

export const INFINITY_TIERS: Array<{
  id: InfinityTierId;
  label: string;
  floorRange: string;
  minFloor: number;
  maxFloor: number;
  accentColor: string;
}> = [
  { id: "stratum", label: "STRATUM FLOOR", floorRange: "F01 – F08", minFloor: 1, maxFloor: 8, accentColor: "#34D399" },
  { id: "selection", label: "RIVALRY FLOOR", floorRange: "F09 – F16", minFloor: 9, maxFloor: 16, accentColor: "#38BDF8" },
  { id: "u20", label: "U-20 ELITE FLOOR", floorRange: "F17 – F24", minFloor: 17, maxFloor: 24, accentColor: "#C084FC" },
  { id: "nel", label: "NEL MASTER FLOOR", floorRange: "F25 – F32", minFloor: 25, maxFloor: 32, accentColor: "#F59E0B" },
  { id: "apex", label: "WORLD APEX FLOOR", floorRange: "F33 – F40", minFloor: 33, maxFloor: 40, accentColor: "#FF3B7F" },
];

const FORMATION_POOL: FormationId[] = ["3-4-3", "4-3-3", "4-4-2", "3-5-2"];

const TEAM_ADJECTIVES = [
  "BLUE",
  "CRIMSON",
  "PHANTOM",
  "IRON",
  "LIGHTNING",
  "SHADOW",
  "VORTEX",
  "SAVAGE",
  "ROYAL",
  "ECLIPSE",
  "APEX",
  "ZERO-POINT",
  "METAVISION",
  "DESTROYER",
  "CHAOS",
  "SOVEREIGN",
];

const TEAM_NOUNS = [
  "EGOISTS",
  "STRIKERS",
  "VANGUARD",
  "PREDATORS",
  "TITANS",
  "WOLVES",
  "MONSTERS",
  "LEGION",
  "KNIGHTS",
  "EMPERORS",
  "PANTHEON",
  "MAESTROS",
];

const RARITY_RANK: Record<Rarity, number> = {
  N: 0,
  R: 1,
  SR: 2,
  SSR: 3,
  UR: 4,
};

/** Deterministic Mulberry32 PRNG so a tower seed cleanly reproduces all 40 random teams */
export function createSeededRng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRandomTowerSeed(excludeSeed?: number): number {
  let next = Math.floor(Math.random() * 899_999_999) + 100_000_000;
  if (excludeSeed !== undefined && next === excludeSeed) {
    next = ((next + 1337) % 899_999_999) + 100_000_000;
  }
  return next;
}

export function getInfinityResetStatus(
  lastResetAt: number | null,
  nowMs: number,
  devMode: boolean
): InfinityResetStatus {
  if (devMode) {
    return { canReset: true, remainingMs: 0, nextResetAt: null };
  }
  if (lastResetAt === null || !Number.isFinite(lastResetAt)) {
    return { canReset: true, remainingMs: 0, nextResetAt: null };
  }
  const nextResetAt = lastResetAt + INFINITY_RESET_COOLDOWN_MS;
  const remainingMs = Math.max(0, nextResetAt - nowMs);
  return {
    canReset: remainingMs === 0,
    remainingMs,
    nextResetAt: remainingMs > 0 ? nextResetAt : null,
  };
}

export function formatResetCountdown(remainingMs: number): string {
  if (remainingMs <= 0) return "READY";
  const totalSec = Math.ceil(remainingMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }
  return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

function getFloorTier(floor: number) {
  return (
    INFINITY_TIERS.find((t) => floor >= t.minFloor && floor <= t.maxFloor) ??
    INFINITY_TIERS[INFINITY_TIERS.length - 1]
  );
}

/** Rarity mix progresses smoothly from N/R on F01 up to full UR/SSR on F40 */
function getFloorRarityWeights(floor: number, isBoss: boolean): Record<Rarity, number> {
  const b = isBoss ? 1 : 0;
  if (floor <= 4) {
    return { N: 0.72 - b * 0.12, R: 0.28 + b * 0.12, SR: 0, SSR: 0, UR: 0 };
  }
  if (floor <= 8) {
    return { N: 0.35, R: 0.55 - b * 0.1, SR: 0.10 + b * 0.1, SSR: 0, UR: 0 };
  }
  if (floor <= 12) {
    return { N: 0.08, R: 0.52, SR: 0.38, SSR: 0.02 + b * 0.08, UR: 0 };
  }
  if (floor <= 16) {
    return { N: 0, R: 0.25, SR: 0.62 - b * 0.1, SSR: 0.13 + b * 0.1, UR: 0 };
  }
  if (floor <= 20) {
    return { N: 0, R: 0.05, SR: 0.58 - b * 0.1, SSR: 0.34 + b * 0.08, UR: 0.03 + b * 0.02 };
  }
  if (floor <= 24) {
    return { N: 0, R: 0, SR: 0.35 - b * 0.08, SSR: 0.55, UR: 0.10 + b * 0.08 };
  }
  if (floor <= 28) {
    return { N: 0, R: 0, SR: 0.14, SSR: 0.62 - b * 0.1, UR: 0.24 + b * 0.1 };
  }
  if (floor <= 32) {
    return { N: 0, R: 0, SR: 0.04, SSR: 0.52 - b * 0.1, UR: 0.44 + b * 0.1 };
  }
  if (floor <= 36) {
    return { N: 0, R: 0, SR: 0, SSR: 0.34 - b * 0.08, UR: 0.66 + b * 0.08 };
  }
  // F37–F40: World Apex Gauntlet
  return { N: 0, R: 0, SR: 0, SSR: 0.16 - b * 0.06, UR: 0.84 + b * 0.06 };
}

function rollWeightedRarity(weights: Record<Rarity, number>, rng: () => number): Rarity {
  const entries: Array<[Rarity, number]> = [
    ["UR", weights.UR],
    ["SSR", weights.SSR],
    ["SR", weights.SR],
    ["R", weights.R],
    ["N", weights.N],
  ];
  const total = entries.reduce((sum, [, w]) => sum + Math.max(0, w), 0);
  let cursor = rng() * total;
  for (const [r, w] of entries) {
    cursor -= Math.max(0, w);
    if (cursor <= 0) return r;
  }
  return "SR";
}

function pickRandom<T>(items: T[], rng: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
}

function pickCardForSlot(
  role: Position,
  targetRarity: Rarity,
  usedKeys: Set<string>,
  rng: () => number
): CharacterCard {
  const targetRank = RARITY_RANK[targetRarity];

  // For GK, strictly prefer true GKs first (never duplicate characterKey)
  if (role === "GK") {
    const allGks = COLLECTIBLE_CARDS.filter(
      (c) => c.bestPosition === "GK" && !usedKeys.has(c.characterKey)
    );
    const exact = allGks.filter((c) => c.rarity === targetRarity);
    if (exact.length > 0) return pickRandom(exact, rng);
    // Find nearest rarity rank among true GKs (prefer <= targetRank, otherwise highest available GK)
    const sorted = [...allGks].sort((a, b) => {
      const da = Math.abs(RARITY_RANK[a.rarity] - targetRank);
      const db = Math.abs(RARITY_RANK[b.rarity] - targetRank);
      if (da !== db) return da - db;
      return RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity];
    });
    const bestDist = Math.abs(RARITY_RANK[sorted[0].rarity] - targetRank);
    const closestPool = sorted.filter(
      (c) => Math.abs(RARITY_RANK[c.rarity] - targetRank) === bestDist
    );
    return pickRandom(closestPool, rng);
  }

  // Outfield slots: prefer exact rarity + bestPosition, then exact rarity + secondaryPosition,
  // then nearest rarity + bestPosition, then nearest rarity + secondaryPosition, then any unused outfield card
  const unusedOutfield = COLLECTIBLE_CARDS.filter(
    (c) => c.bestPosition !== "GK" && !usedKeys.has(c.characterKey)
  );

  const exactBest = unusedOutfield.filter(
    (c) => c.rarity === targetRarity && c.bestPosition === role
  );
  if (exactBest.length > 0) return pickRandom(exactBest, rng);

  const exactSecondary = unusedOutfield.filter(
    (c) => c.rarity === targetRarity && c.secondaryPosition === role
  );
  if (exactSecondary.length > 0) return pickRandom(exactSecondary, rng);

  // Relax rarity by +-1 while keeping bestPosition
  const nearBest = unusedOutfield.filter(
    (c) =>
      c.bestPosition === role &&
      Math.abs(RARITY_RANK[c.rarity] - targetRank) <= 1
  );
  if (nearBest.length > 0) return pickRandom(nearBest, rng);

  // Relax to any unused card of exact targetRarity
  const exactAny = unusedOutfield.filter((c) => c.rarity === targetRarity);
  if (exactAny.length > 0) return pickRandom(exactAny, rng);

  // Nearest rarity with role fit
  const byFit = [...unusedOutfield].sort((a, b) => {
    const fitA = a.bestPosition === role ? 0 : a.secondaryPosition === role ? 1 : 2;
    const fitB = b.bestPosition === role ? 0 : b.secondaryPosition === role ? 1 : 2;
    if (fitA !== fitB) return fitA - fitB;
    return (
      Math.abs(RARITY_RANK[a.rarity] - targetRank) -
      Math.abs(RARITY_RANK[b.rarity] - targetRank)
    );
  });
  return byFit[0];
}

function getFloorDifficulty(floor: number): StageDifficulty {
  if (floor <= 8) return "EASY";
  if (floor <= 16) return "NORMAL";
  if (floor <= 24) return "HARD";
  if (floor <= 32) return "EXTREME";
  return "APEX";
}

function getFloorStars(floor: number, isBoss: boolean): number {
  if (floor <= 10) return 0;
  if (floor <= 18) return 1;
  if (floor <= 25) return 2;
  if (floor <= 32) return 3;
  if (floor <= 38) return isBoss ? 5 : 4;
  return 5;
}

export function generateInfinityTower(seed: number): InfinityFloor[] {
  const floors: InfinityFloor[] = [];

  for (let floor = 1; floor <= INFINITY_TOTAL_FLOORS; floor += 1) {
    const rng = createSeededRng((seed ^ Math.imul(floor, 2654435761)) >>> 0);
    const tier = getFloorTier(floor);
    const isBoss = floor % 5 === 0;
    const formation = pickRandom(FORMATION_POOL, rng);
    const slots = FORMATIONS[formation].slots;
    const weights = getFloorRarityWeights(floor, isBoss);

    const usedKeys = new Set<string>();
    const lineupCards: CharacterCard[] = [];

    for (let i = 0; i < slots.length; i += 1) {
      const slot = slots[i];
      // Boss floors guarantee the lead striker (slot 9) is at the top rarity of that floor's band
      let targetRarity = rollWeightedRarity(weights, rng);
      if (isBoss && i === 9) {
        if (weights.UR > 0) targetRarity = "UR";
        else if (weights.SSR > 0) targetRarity = "SSR";
        else if (weights.SR > 0) targetRarity = "SR";
        else targetRarity = "R";
      }
      const picked = pickCardForSlot(slot.role, targetRarity, usedKeys, rng);
      usedKeys.add(picked.characterKey);
      lineupCards.push(picked);
    }

    // Featured ace = highest-rarity outfield star in this random XI
    const ace = [...lineupCards.slice(1)].sort(
      (a, b) => RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity]
    )[0];

    const adj = pickRandom(TEAM_ADJECTIVES, rng);
    const noun = pickRandom(TEAM_NOUNS, rng);
    const recommendedOvr = Math.round(48 + ((floor - 1) / (INFINITY_TOTAL_FLOORS - 1)) * 64);
    const opponentLevel = Math.round(1 + ((floor - 1) / (INFINITY_TOTAL_FLOORS - 1)) * 53);
    const opponentStars = getFloorStars(floor, isBoss);

    const baseFirstClear = Math.round(450 + floor * 75 + (isBoss ? 650 : 0));
    const firstClearGems = Math.round(baseFirstClear / 50) * 50;
    const repeatGems = Math.round((firstClearGems * 0.35) / 10) * 10;
    const trainingReward = Math.round((400 + floor * 90 + (isBoss ? 500 : 0)) / 50) * 50;

    const floorTag = `F${String(floor).padStart(2, "0")}`;
    const stage: RivalStage = {
      id: `infinity_s${seed}_f${floor}`,
      order: floor,
      arcTag: isBoss
        ? `INFINITY TOWER // ${floorTag} BOSS`
        : `INFINITY TOWER // ${floorTag} · ${tier.label}`,
      name: isBoss
        ? `${floorTag} BOSS — ${adj} ${noun}`
        : `${floorTag} — ${adj} ${noun}`,
      subtitle: `Random ${formation} Rival XI led by ${ace.name} (${ace.rarity}) · ★${opponentStars}`,
      difficulty: getFloorDifficulty(floor),
      recommendedOvr,
      accentColor: isBoss ? "#F5C451" : tier.accentColor,
      formation,
      opponentLineup: lineupCards.map((c) => c.id),
      opponentLevel,
      opponentStars,
      firstClearGems,
      repeatGems,
      trainingReward,
      featuredCardId: ace.id,
    };

    floors.push({
      floor,
      tierId: tier.id,
      tierLabel: tier.label,
      tierColor: tier.accentColor,
      isBoss,
      stage,
    });
  }

  return floors;
}
