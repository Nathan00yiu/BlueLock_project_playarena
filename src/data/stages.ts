import type { FormationId } from "./formations";

export type StageCategory = "EASY" | "MEDIUM" | "HARD";

export type StageDifficulty =
  | "EASY"
  | "MEDIUM"
  | "NORMAL"
  | "HARD"
  | "EXTREME"
  | "APEX";

export interface StageCategoryMeta {
  id: StageCategory;
  label: string;
  tagline: string;
  ovrRange: string;
  accentColor: string;
}

export const STAGE_CATEGORIES: StageCategoryMeta[] = [
  {
    id: "EASY",
    label: "EASY",
    tagline: "FIRST & SECOND SELECTION // BUILDING 5 TO TOP 6",
    ovrRange: "REC OVR 52 – 66",
    accentColor: "#34D399",
  },
  {
    id: "MEDIUM",
    label: "MEDIUM",
    tagline: "THIRD SELECTION, U-20 JAPAN & NEL PROVING GROUNDS",
    ovrRange: "REC OVR 73 – 87",
    accentColor: "#F59E0B",
  },
  {
    id: "HARD",
    label: "HARD",
    tagline: "UBERS × PXG, NEW GEN XI & WORLD MASTERS APEX",
    ovrRange: "REC OVR 91 – 102",
    accentColor: "#F43F5E",
  },
];

export interface RivalStage {
  id: string;
  order: number;
  arcTag: string;
  name: string;
  subtitle: string;
  difficulty: StageDifficulty;
  /** Arena category bucket (EASY / MEDIUM / HARD) */
  category?: StageCategory;
  recommendedOvr: number;
  accentColor: string;
  formation: FormationId;
  /** 11 card IDs for the opponent XI */
  opponentLineup: string[];
  /** Uniform opponent card level */
  opponentLevel: number;
  /** Opponent Limit Break star tier (0-4) */
  opponentStars: number;
  firstClearGems: number;
  repeatGems: number;
  trainingReward: number;
  featuredCardId: string;
}

export const RIVAL_STAGES: RivalStage[] = [
  // =========================================================================
  // EASY CATEGORY (STAGES 01 – 04)
  // =========================================================================
  {
    id: "stage_1_stratum",
    order: 1,
    arcTag: "FIRST SELECTION // BUILDING 5",
    name: "TEAM V & Z — STRATUM TRIAL",
    subtitle: "Nagi, Reo, Zantetsu & Naruhaya lead the Building 5 gauntlet.",
    difficulty: "EASY",
    category: "EASY",
    recommendedOvr: 52,
    accentColor: "#A8D8FF",
    formation: "4-3-3",
    opponentLineup: [
      "bluelockman_n",
      "facility_dfl_n",
      "niko_n",
      "facility_dfr_n",
      "raichi_n",
      "reo_n",
      "bachira_n",
      "chigiri_n",
      "naruhaya_n",
      "nagi_n",
      "tsurugi_n",
    ],
    opponentLevel: 2,
    opponentStars: 0,
    firstClearGems: 1200,
    repeatGems: 450,
    trainingReward: 600,
    featuredCardId: "naruhaya_n",
  },
  {
    id: "stage_2_team_x_y",
    order: 2,
    arcTag: "FIRST SELECTION // KING & WATCHTOWER",
    name: "TEAM X & Y — BAROU'S DOMAIN",
    subtitle:
      "King Barou's solitary tyranny backed by Niko's watchtower vision, Kuon & Kunigami.",
    difficulty: "EASY",
    category: "EASY",
    recommendedOvr: 56,
    accentColor: "#38BDF8",
    formation: "4-4-2",
    opponentLineup: [
      "gagamaru_n",
      "igarashi_n",
      "kuon_n",
      "niko_r",
      "raichi_n",
      "chigiri_n",
      "reo_n",
      "bachira_r",
      "tsurugi_n",
      "barou_r",
      "kunigami_r",
    ],
    opponentLevel: 5,
    opponentStars: 0,
    firstClearGems: 1450,
    repeatGems: 520,
    trainingReward: 750,
    featuredCardId: "barou_r",
  },
  {
    id: "stage_3_building5_elites",
    order: 3,
    arcTag: "FIRST SELECTION FINALE // BUILDING 5 XI",
    name: "BUILDING 5 ALL-STARS — SPEED & GENIUS",
    subtitle:
      "Awakened Team V trio Nagi, Reo & Zantetsu unite with Red Panther Chigiri and Isagi.",
    difficulty: "EASY",
    category: "EASY",
    recommendedOvr: 60,
    accentColor: "#22D3EE",
    formation: "3-4-3",
    opponentLineup: [
      "gagamaru_r",
      "raichi_r",
      "niko_r",
      "kuon_r",
      "chigiri_r",
      "reo_r",
      "bachira_r",
      "nanase_r",
      "nagi_r",
      "isagi_r",
      "tsurugi_r",
    ],
    opponentLevel: 7,
    opponentStars: 0,
    firstClearGems: 1650,
    repeatGems: 600,
    trainingReward: 950,
    featuredCardId: "nagi_r",
  },
  {
    id: "stage_2_selection",
    order: 4,
    arcTag: "SECOND & THIRD SELECTION // TOP 6",
    name: "TOP 6 — RIVALRY BATTLE",
    subtitle: "Rin, Tokimitsu, Karasu, Otoya, Yukimiya, Hiori & Nanase collide.",
    difficulty: "EASY",
    category: "EASY",
    recommendedOvr: 66,
    accentColor: "#34D399",
    formation: "3-4-3",
    opponentLineup: [
      "gagamaru_r",
      "tokimitsu_r",
      "aryu_sr",
      "niko_r",
      "nanase_r",
      "karasu_sr",
      "hiori_sr",
      "reo_r",
      "yukimiya_sr",
      "rin_sr",
      "otoya_sr",
    ],
    opponentLevel: 9,
    opponentStars: 1,
    firstClearGems: 1900,
    repeatGems: 680,
    trainingReward: 1150,
    featuredCardId: "karasu_sr",
  },

  // =========================================================================
  // MEDIUM CATEGORY (STAGES 05 – 08)
  // =========================================================================
  {
    id: "stage_5_third_selection_tryout",
    order: 5,
    arcTag: "THIRD SELECTION // TEAM A & B TRYOUTS",
    name: "BLUE LOCK TRYOUT XI — RIN & SHIDOU",
    subtitle:
      "The volatile Top-2 axis of Rin & Shidou backed by Karasu, Hiori, Bachira & Chigiri.",
    difficulty: "MEDIUM",
    category: "MEDIUM",
    recommendedOvr: 73,
    accentColor: "#F59E0B",
    formation: "3-5-2",
    opponentLineup: [
      "gagamaru_sr",
      "aryu_sr",
      "tokimitsu_sr",
      "niko_sr",
      "chigiri_sr",
      "karasu_sr",
      "hiori_sr",
      "reo_sr",
      "bachira_sr",
      "rin_sr",
      "shidou_sr",
    ],
    opponentLevel: 13,
    opponentStars: 1,
    firstClearGems: 2300,
    repeatGems: 820,
    trainingReward: 1450,
    featuredCardId: "shidou_sr",
  },
  {
    id: "stage_3_u20",
    order: 6,
    arcTag: "U-20 JAPAN NATIONAL MATCH",
    name: "U-20 JAPAN XI — SAE & AIKU",
    subtitle: "Sae Itoshi, Shidou Ryusei, Shuto Sendo & Final Wall Oliver Aiku.",
    difficulty: "MEDIUM",
    category: "MEDIUM",
    recommendedOvr: 78,
    accentColor: "#10B981",
    formation: "4-4-2",
    opponentLineup: [
      "gagamaru_sr",
      "tokimitsu_sr",
      "aiku_ssr",
      "aryu_sr",
      "niko_sr",
      "otoya_sr",
      "sae_ur",
      "karasu_sr",
      "yukimiya_sr",
      "shidou_ssr",
      "sendou_sr",
    ],
    opponentLevel: 16,
    opponentStars: 1,
    firstClearGems: 2700,
    repeatGems: 950,
    trainingReward: 1800,
    featuredCardId: "sendou_sr",
  },
  {
    id: "stage_7_barcha_manshine",
    order: 7,
    arcTag: "NEO EGOIST LEAGUE // BARCHA × MANSHINE",
    name: "BARCHA × MANSHINE — GINGA & SPEED",
    subtitle:
      "Bachira, Otoya, Nagi, Reo, Chigiri & Manshine's Agi ignite a dazzling freestyle storm.",
    difficulty: "MEDIUM",
    category: "MEDIUM",
    recommendedOvr: 82,
    accentColor: "#F97316",
    formation: "4-3-3",
    opponentLineup: [
      "gagamaru_sr",
      "tokimitsu_sr",
      "raichi_sr",
      "niko_sr",
      "aryu_sr",
      "reo_ssr",
      "bachira_ssr",
      "chigiri_ssr",
      "otoya_ssr",
      "nagi_ssr",
      "agi_ssr",
    ],
    opponentLevel: 20,
    opponentStars: 1,
    firstClearGems: 3150,
    repeatGems: 1120,
    trainingReward: 2200,
    featuredCardId: "bachira_ssr",
  },
  {
    id: "stage_4_nel",
    order: 8,
    arcTag: "NEO EGOIST LEAGUE // BASTARD & MANSHINE",
    name: "NEL ALL-STARS — KAISER · NESS · AGI",
    subtitle: "Kaiser, Ness, Kurona, Hiori, Kiyora, Yukimiya & Manshine's Agi.",
    difficulty: "MEDIUM",
    category: "MEDIUM",
    recommendedOvr: 87,
    accentColor: "#2979FF",
    formation: "3-4-3",
    opponentLineup: [
      "gagamaru_ssr",
      "raichi_sr",
      "aiku_ssr",
      "niko_ssr",
      "kurona_ssr",
      "ness_ssr",
      "hiori_ssr",
      "kiyora_sr",
      "yukimiya_ssr",
      "kaiser_ur",
      "agi_ssr",
    ],
    opponentLevel: 24,
    opponentStars: 2,
    firstClearGems: 3600,
    repeatGems: 1300,
    trainingReward: 2600,
    featuredCardId: "ness_ssr",
  },

  // =========================================================================
  // HARD CATEGORY (STAGES 09 – 12)
  // =========================================================================
  {
    id: "stage_5_ubers_pxg",
    order: 9,
    arcTag: "NEO EGOIST LEAGUE // UBERS × PXG",
    name: "UBERS × PXG — MASTER & ACE EATER",
    subtitle:
      "Marc Snuffy, Don Lorenzo, Julian Loki, Charles Chevalier & Destroyer Rin.",
    difficulty: "HARD",
    category: "HARD",
    recommendedOvr: 91,
    accentColor: "#A855F7",
    formation: "3-5-2",
    opponentLineup: [
      "gagamaru_ssr",
      "aryu_ssr",
      "lorenzo_ur",
      "aiku_ssr",
      "karasu_ssr",
      "charles_ssr",
      "snuffy_ur",
      "nanase_sr",
      "otoya_ssr",
      "loki_ur",
      "rin_ssr",
    ],
    opponentLevel: 32,
    opponentStars: 2,
    firstClearGems: 4600,
    repeatGems: 1650,
    trainingReward: 3400,
    featuredCardId: "lorenzo_ur",
  },
  {
    id: "stage_10_blue_lock_apex_xi",
    order: 10,
    arcTag: "NEO EGOIST LEAGUE FINALE // JAPAN PEAK XI",
    name: "BLUE LOCK APEX XI — DEMON KING & KING",
    subtitle:
      "Gamble Isagi, Destroyer Rin, King Barou, Sae Itoshi, Hiori & Aiku at peak Flow.",
    difficulty: "HARD",
    category: "HARD",
    recommendedOvr: 94,
    accentColor: "#00FFA3",
    formation: "3-4-3",
    opponentLineup: [
      "gagamaru_ssr",
      "niko_ssr",
      "aiku_ssr",
      "aryu_ssr",
      "chigiri_ssr",
      "sae_ur",
      "hiori_ssr",
      "bachira_ssr",
      "barou_ssr",
      "isagi_ur",
      "rin_ssr",
    ],
    opponentLevel: 35,
    opponentStars: 3,
    firstClearGems: 5100,
    repeatGems: 1800,
    trainingReward: 3900,
    featuredCardId: "isagi_ur",
  },
  {
    id: "stage_6_new_gen_xi",
    order: 11,
    arcTag: "NEW GENERATION WORLD XI",
    name: "NEW GEN XI — GLOBAL TITANS",
    subtitle:
      "Kaiser, Sae, Don Lorenzo, Vivien Hugo, Bunny, Teddy Knight & Nigeria's Onazi.",
    difficulty: "HARD",
    category: "HARD",
    recommendedOvr: 97,
    accentColor: "#FF3B7F",
    formation: "4-3-3",
    opponentLineup: [
      "gagamaru_ssr",
      "aiku_ssr",
      "lorenzo_ur",
      "onazi_ssr",
      "kurona_ssr",
      "hugo_ur",
      "sae_ur",
      "charles_ssr",
      "teddy_ur",
      "bunny_ur",
      "kaiser_ur",
    ],
    opponentLevel: 38,
    opponentStars: 3,
    firstClearGems: 5600,
    repeatGems: 1950,
    trainingReward: 4400,
    featuredCardId: "hugo_ur",
  },
  {
    id: "stage_7_apex",
    order: 12,
    arcTag: "WORLD MASTERS // ULTIMATE UR APEX",
    name: "WORLD MASTERS XI — NOEL NOA & GODS",
    subtitle:
      "World #1 Noel Noa, Gamble Isagi, Loki, Lavinho, Chris Prince & Snuffy at peak Flow.",
    difficulty: "HARD",
    category: "HARD",
    recommendedOvr: 102,
    accentColor: "#F5C451",
    formation: "3-4-3",
    opponentLineup: [
      "gagamaru_ssr",
      "lorenzo_ur",
      "hugo_ur",
      "snuffy_ur",
      "charles_ssr",
      "sae_ur",
      "lavinho_ur",
      "chris_prince_ur",
      "isagi_ur",
      "noa_ur",
      "loki_ur",
    ],
    opponentLevel: 46,
    opponentStars: 4,
    firstClearGems: 7200,
    repeatGems: 2500,
    trainingReward: 5600,
    featuredCardId: "noa_ur",
  },
];
