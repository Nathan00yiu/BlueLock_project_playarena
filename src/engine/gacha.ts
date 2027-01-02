import {
  COLLECTIBLE_CARDS,
  type CharacterCard,
  type Rarity,
} from "../data/characters.ts";

export type BannerId =
  | "isagi_gamble_up"
  | "world_five"
  | "world_masters"
  | "new_gen_xi"
  | "nel_stars"
  | "all_star";

export interface ScoutBanner {
  id: BannerId;
  tag: string;
  name: string;
  subtitle: string;
  accentColor: string;
  featuredCardIds: string[];
  /** Extra weight multiplier for featured cards within their rarity pool */
  featuredBoost: number;
}

export const SCOUT_BANNERS: Record<BannerId, ScoutBanner> = {
  isagi_gamble_up: {
    id: "isagi_gamble_up",
    tag: "SINGLE UP · UR",
    name: "SINGLE PICK-UP // ISAGI (GAMBLE)",
    subtitle: "Solo UR Rate-Up Spotlight: Demon King Isagi Yoichi (Gamble Version) — Huge Single UR Boost!",
    accentColor: "#00FFA3",
    featuredCardIds: ["isagi_ur"],
    featuredBoost: 8.0,
  },
  world_five: {
    id: "world_five",
    tag: "WORLD FIVE · UR",
    name: "WORLD FIVE UR POOL",
    subtitle: "Rate-Up Team World Five URs: Julian Loki, Leonardo Luna, Adam Blake, Pablo Cavasoz & Dada Silva",
    accentColor: "#38BDF8",
    featuredCardIds: ["loki_ur", "luna_ur", "blake_ur", "cavasoz_ur", "silva_ur"],
    featuredBoost: 4.5,
  },
  world_masters: {
    id: "world_masters",
    tag: "WORLD MASTERS · UR",
    name: "WORLD MASTERS UR POOL",
    subtitle: "Rate-Up UR Master Strikers: World #1 Noel Noa, Julian Loki, Lavinho, Chris Prince & Marc Snuffy",
    accentColor: "#F5C451",
    featuredCardIds: ["noa_ur", "loki_ur", "lavinho_ur", "chris_prince_ur", "snuffy_ur"],
    featuredBoost: 4.5,
  },
  new_gen_xi: {
    id: "new_gen_xi",
    tag: "NEW GEN XI · UR",
    name: "NEW GEN XI UR POOL",
    subtitle: "Rate-Up New Gen World XI URs: Michael Kaiser, Sae Itoshi, Don Lorenzo, Vivien Hugo, Bunny & Teddy Knight",
    accentColor: "#FF3B7F",
    featuredCardIds: ["kaiser_ur", "sae_ur", "lorenzo_ur", "hugo_ur", "bunny_ur", "teddy_ur"],
    featuredBoost: 4.5,
  },
  nel_stars: {
    id: "nel_stars",
    tag: "NEL & WORLD · SSR",
    name: "NEL RISING STARS SSR POOL",
    subtitle: "Rate-Up SSR Focus: Charles Chevalier, Alexis Ness, Yo Hiori, Ranze Kurona, Tabito Karasu & Onazi",
    accentColor: "#C084FC",
    featuredCardIds: ["charles_ssr", "ness_ssr", "hiori_ssr", "kurona_ssr", "karasu_ssr", "onazi_ssr"],
    featuredBoost: 3.5,
  },
  all_star: {
    id: "all_star",
    tag: "EGOIST · SSR",
    name: "BLUE LOCK EGOIST SCOUT",
    subtitle: `Rate-Up SSR Focus: Isagi Yoichi, Rin Itoshi & Nagi Seishiro (All ${COLLECTIBLE_CARDS.length} Cards)`,
    accentColor: "#00D1FF",
    featuredCardIds: ["isagi_ssr", "rin_ssr", "nagi_ssr"],
    featuredBoost: 2.5,
  },
};

export const SINGLE_PULL_COST = 300;
export const TEN_PULL_COST = 2700;
export const SSR_PITY_THRESHOLD = 50;

export const STANDARD_RARITY_RATES: Record<Rarity, number> = {
  UR: 0.6,
  SSR: 2.2,
  SR: 10.0,
  R: 40.0,
  N: 47.2,
};

export const SR_PLUS_RARITY_RATES: Record<Rarity, number> = {
  UR: 4.0,
  SSR: 16.0,
  SR: 80.0,
  R: 0,
  N: 0,
};

export const PITY_RARITY_RATES: Record<Rarity, number> = {
  UR: 25.0,
  SSR: 75.0,
  SR: 0,
  R: 0,
  N: 0,
};

export interface CardDropRateEntry {
  card: CharacterCard;
  isFeatured: boolean;
  weight: number;
  standardPct: number;
  srPlusPct: number;
  pityPct: number;
}

export interface RarityDropRateGroup {
  rarity: Rarity;
  standardPoolPct: number;
  srPlusPoolPct: number;
  pityPoolPct: number;
  entries: CardDropRateEntry[];
}

const RATE_GROUP_ORDER: Rarity[] = ["UR", "SSR", "SR", "R", "N"];

/**
 * Computes exact per-character drop percentages for a Scout banner,
 * matching `rollScout` weights 1:1 across Standard, 10th-slot SR+, and 50-pull Pity pools.
 */
export function getBannerDropRates(bannerId: BannerId): RarityDropRateGroup[] {
  const banner = SCOUT_BANNERS[bannerId];
  const featuredSet = new Set(banner.featuredCardIds);

  return RATE_GROUP_ORDER.map((rarity) => {
    const pool = COLLECTIBLE_CARDS.filter((c) => c.rarity === rarity);
    const weights = pool.map((card) =>
      featuredSet.has(card.id) ? banner.featuredBoost : 1.0
    );
    const totalWeight = weights.reduce((sum, w) => sum + w, 0);

    const standardPoolPct = STANDARD_RARITY_RATES[rarity];
    const srPlusPoolPct = SR_PLUS_RARITY_RATES[rarity];
    const pityPoolPct = PITY_RARITY_RATES[rarity];

    const entries: CardDropRateEntry[] = pool
      .map((card, i) => {
        const w = weights[i];
        const share = totalWeight > 0 ? w / totalWeight : 0;
        return {
          card,
          isFeatured: featuredSet.has(card.id),
          weight: w,
          standardPct: standardPoolPct * share,
          srPlusPct: srPlusPoolPct * share,
          pityPct: pityPoolPct * share,
        };
      })
      .sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        if (b.standardPct !== a.standardPct) return b.standardPct - a.standardPct;
        return a.card.name.localeCompare(b.card.name);
      });

    return {
      rarity,
      standardPoolPct,
      srPlusPoolPct,
      pityPoolPct,
      entries,
    };
  });
}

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

const RARITY_RANK: Record<Rarity, number> = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4 };

export function rarityToShotOutcome(rarity: Rarity): PullShotOutcome {
  switch (rarity) {
    case "UR":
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

function rollRarity(guaranteeSrPlus: boolean, forceSsrOrUr: boolean, rng: () => number): Rarity {
  if (forceSsrOrUr) {
    return rng() < 0.25 ? "UR" : "SSR";
  }
  const r = rng();
  if (guaranteeSrPlus) {
    // 4% UR, 16% SSR, 80% SR on guaranteed 10th slot
    if (r < 0.04) return "UR";
    if (r < 0.2) return "SSR";
    return "SR";
  }
  // Standard rates: UR 0.6%, SSR 2.2%, SR 10%, R 40%, N 47.2%
  if (r < 0.006) return "UR";
  if (r < 0.028) return "SSR";
  if (r < 0.128) return "SR";
  if (r < 0.528) return "R";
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

    if (rarity === "UR" || rarity === "SSR") {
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
  // Dramatic fake-out hologram shatter when UR (25%) or SSR (18%) is hit!
  const isFakeoutBreakthrough =
    (highestRarity === "UR" && rng() < 0.25) ||
    (highestRarity === "SSR" && rng() < 0.18);

  return {
    cards,
    highestRarity,
    shotOutcome,
    isFakeoutBreakthrough,
    newPityCount: pity,
  };
}
