import {
  COLLECTIBLE_CARDS,
  type CharacterCard,
  type Rarity,
} from "../data/characters.ts";

export type BannerId = "all_star" | "new_gen_xi";

export interface ScoutBanner {
  id: BannerId;
  name: string;
  subtitle: string;
  accentColor: string;
  featuredCardIds: string[];
  /** Extra weight multiplier for featured cards within their rarity pool */
  featuredBoost: number;
}

export const SCOUT_BANNERS: Record<BannerId, ScoutBanner> = {
  all_star: {
    id: "all_star",
    name: "BLUE LOCK EGOIST SCOUT",
    subtitle: "All 36 Blue Lock Cards — Isagi, Rin, Shidou, Kaiser, Sae & more",
    accentColor: "#00D1FF",
    featuredCardIds: ["isagi_ssr", "rin_ssr", "shidou_ssr", "aiku_ssr"],
    featuredBoost: 1.25,
  },
  new_gen_xi: {
    id: "new_gen_xi",
    name: "NEW GEN XI // EMPEROR & MAESTRO",
    subtitle: "Rate-Up SSR Focus: Michael Kaiser, Sae Itoshi, Destroyer Rin & Final Wall Aiku",
    accentColor: "#2979FF",
    featuredCardIds: ["kaiser_ssr", "sae_ssr", "rin_ssr", "aiku_ssr"],
    featuredBoost: 3.0,
  },
};

export const SINGLE_PULL_COST = 300;
export const TEN_PULL_COST = 2700;
export const SSR_PITY_THRESHOLD = 50;

/**
 * Blue Lock Man Shoot-to-Pull Gacha Visual Outcome:
 * - SSR -> "super_goal" (Jackpot hologram shatter!)
 * - SR  -> "goal"       (Normal goal past Blue Lock Man)
 * - R   -> "deflected"  (Active-mode glove parry block)
 * - N   -> "blocked"    (Defensive-mode solid save block)
 */
export type PullShotOutcome = "super_goal" | "goal" | "deflected" | "blocked";

export interface ScoutPullResult {
  cards: CharacterCard[];
  highestRarity: Rarity;
  shotOutcome: PullShotOutcome;
  /** Rare hype twist: Blue Lock Man fakes a block before the SSR shot shatters through */
  isFakeoutBreakthrough: boolean;
  newPityCount: number;
}

const RARITY_RANK: Record<Rarity, number> = { N: 0, R: 1, SR: 2, SSR: 3 };

export function rarityToShotOutcome(rarity: Rarity): PullShotOutcome {
  switch (rarity) {
    case "SSR":
      return "super_goal";
    case "SR":
      return "goal";
    case "R":
      return "deflected";
    case "N":
      return "blocked";
  }
}

function rollRarity(guaranteeSrPlus: boolean, forceSsr: boolean, rng: () => number): Rarity {
  if (forceSsr) return "SSR";
  const r = rng();
  if (guaranteeSrPlus) {
    // 20% SSR, 80% SR on guaranteed 10th slot
    return r < 0.2 ? "SSR" : "SR";
  }
  // Standard rates: SSR 5%, SR 20%, R 35%, N 40%
  if (r < 0.05) return "SSR";
  if (r < 0.25) return "SR";
  if (r < 0.6) return "R";
  return "N";
}

function pickCardFromRarity(
  rarity: Rarity,
  banner: ScoutBanner,
  rng: () => number
): CharacterCard {
  const pool = COLLECTIBLE_CARDS.filter((c) => c.rarity === rarity);
  const featuredSet = new Set(banner.featuredCardIds);

  const weights = pool.map((card) =>
    featuredSet.has(card.id) ? banner.featuredBoost : 1.0
  );
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);

  let cursor = rng() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    cursor -= weights[i];
    if (cursor <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

export function rollScout(
  bannerId: BannerId,
  count: 1 | 10,
  currentPity: number,
  rng: () => number = Math.random
): ScoutPullResult {
  const banner = SCOUT_BANNERS[bannerId];
  const cards: CharacterCard[] = [];
  let pity = currentPity;
  let gotSrOrHigher = false;

  for (let i = 0; i < count; i++) {
    pity += 1;
    const forceSsr = pity >= SSR_PITY_THRESHOLD;
    const isTenthGuarantee = count === 10 && i === 9 && !gotSrOrHigher;

    const rarity = rollRarity(isTenthGuarantee, forceSsr, rng);
    const card = pickCardFromRarity(rarity, banner, rng);
    cards.push(card);

    if (rarity === "SSR") {
      pity = 0;
      gotSrOrHigher = true;
    } else if (rarity === "SR") {
      gotSrOrHigher = true;
    }
  }

  let highestRarity: Rarity = "N";
  for (const card of cards) {
    if (RARITY_RANK[card.rarity] > RARITY_RANK[highestRarity]) {
      highestRarity = card.rarity;
    }
  }

  const shotOutcome = rarityToShotOutcome(highestRarity);
  // 18% chance of dramatic fake-out hologram shatter when SSR is hit!
  const isFakeoutBreakthrough = highestRarity === "SSR" && rng() < 0.18;

  return {
    cards,
    highestRarity,
    shotOutcome,
    isFakeoutBreakthrough,
    newPityCount: pity,
  };
}
