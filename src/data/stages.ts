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
    tagline: "BUILDING 5, NIGERIA U-20 & SECOND SELECTION (5 MATCHES)",
    ovrRange: "REC OVR 50 – 66",
    accentColor: "#34D399",
  },
  {
    id: "MEDIUM",
    label: "MEDIUM",
    tagline: "TRYOUTS, U-20 JAPAN & NEL CLUBS: BARCHA · MANSHINE · BM (5 MATCHES)",
    ovrRange: "REC OVR 72 – 88",
    accentColor: "#F59E0B",
  },
  {
    id: "HARD",
    label: "HARD",
    tagline: "UBERS, PXG, ENGLAND U-20, WORLD FIVE & WORLD APEX (5 MATCHES)",
    ovrRange: "REC OVR 91 – 103",
    accentColor: "#F43F5E",
  },
];

export interface PvpStageMeta {
  defenderId: string;
  accountNo: string;
  displayName: string;
  pvpRating: number;
  isDev: boolean;
}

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
  /** Optional per-card opponent state overrides (used by Async PvP real-player squads) */
  opponentCardStates?: Record<string, { level: number; stars: number }>;
  /** Optional Async PvP opponent metadata for post-match ELO settlement */
  pvpMeta?: PvpStageMeta;
  firstClearGems: number;
  repeatGems: number;
  trainingReward: number;
  featuredCardId: string;
}

export const RIVAL_STAGES: RivalStage[] = [
  // =========================================================================
  // EASY CATEGORY (STAGES 01 – 05)
  // =========================================================================
  {
    id: "stage_1_stratum",
    order: 1,
    arcTag: "FIRST SELECTION // BUILDING 5",
    name: "TEAM Z & X — BUILDING 5 TRIAL",
    subtitle: "Okuhito Iemon, Yudai Imamura, Naruhaya & King Barou open Building 5.",
    difficulty: "EASY",
    category: "EASY",
    recommendedOvr: 50,
    accentColor: "#A8D8FF",
    formation: "4-3-3",
    opponentLineup: [
      "iemon_n",
      "facility_dfl_n",
      "raichi_n",
      "igarashi_n",
      "kuon_n",
      "reo_n",
      "imamura_n",
      "bachira_n",
      "naruhaya_n",
      "barou_n",
      "kunigami_n",
    ],
    opponentLevel: 2,
    opponentStars: 0,
    firstClearGems: 1200,
    repeatGems: 450,
    trainingReward: 600,
    featuredCardId: "iemon_n",
  },
  {
    id: "stage_2_team_x_y",
    order: 2,
    arcTag: "FIRST SELECTION // TEAM Y & TEAM W",
    name: "TEAM Y & W — OKAWA & WANIMA TWINS",
    subtitle:
      "Ikki Niko feeds Hibiki Okawa while Junichi & Keisuke Wanima unleash Eye Contact.",
    difficulty: "EASY",
    category: "EASY",
    recommendedOvr: 55,
    accentColor: "#FBBF24",
    formation: "4-4-2",
    opponentLineup: [
      "bluelockman_n",
      "facility_dfl_n",
      "niko_r",
      "kuon_r",
      "raichi_n",
      "imamura_n",
      "keisuke_wanima_r",
      "igarashi_r",
      "chigiri_n",
      "okawa_r",
      "junichi_wanima_r",
    ],
    opponentLevel: 4,
    opponentStars: 0,
    firstClearGems: 1400,
    repeatGems: 500,
    trainingReward: 720,
    featuredCardId: "junichi_wanima_r",
  },
  {
    id: "stage_3_building5_elites",
    order: 3,
    arcTag: "FIRST SELECTION FINALE // TEAM V",
    name: "TEAM V — NAGI · REO · ZANTETSU",
    subtitle:
      "Undefeated Stratum leaders Nagi, Reo & Zantetsu backed by Active Blue Lock Man GK.",
    difficulty: "EASY",
    category: "EASY",
    recommendedOvr: 60,
    accentColor: "#22D3EE",
    formation: "3-4-3",
    opponentLineup: [
      "bluelockman_r",
      "raichi_r",
      "niko_r",
      "kuon_r",
      "chigiri_r",
      "reo_r",
      "bachira_r",
      "keisuke_wanima_r",
      "nagi_r",
      "barou_r",
      "tsurugi_r",
    ],
    opponentLevel: 7,
    opponentStars: 0,
    firstClearGems: 1650,
    repeatGems: 600,
    trainingReward: 920,
    featuredCardId: "nagi_r",
  },
  {
    id: "stage_4_nigeria_u20",
    order: 4,
    arcTag: "U-20 WORLD CUP // GROUP STAGE",
    name: "NIGERIA U-20 — SKY EAGLES",
    subtitle:
      "Innocent Onazi, Godwin Kuso, Bello & Oboabona bring Lagos rhythm and aerial flair.",
    difficulty: "EASY",
    category: "EASY",
    recommendedOvr: 63,
    accentColor: "#22C55E",
    formation: "4-3-3",
    opponentLineup: [
      "bluelockman_r",
      "bello_r",
      "oboabona_r",
      "tokimitsu_r",
      "raichi_r",
      "kuso_sr",
      "nanase_r",
      "keisuke_wanima_r",
      "junichi_wanima_r",
      "onazi_ssr",
      "okawa_r",
    ],
    opponentLevel: 8,
    opponentStars: 0,
    firstClearGems: 1800,
    repeatGems: 650,
    trainingReward: 1050,
    featuredCardId: "onazi_ssr",
  },
  {
    id: "stage_2_selection",
    order: 5,
    arcTag: "SECOND SELECTION & SIDE-B // RIVALRY",
    name: "RIVALRY BATTLE — TOP 6 & KIRA",
    subtitle:
      "Rin, Tokimitsu, Aryu, Karasu, Otoya, Yukimiya & Side-B challenger Ryosuke Kira.",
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
      "kira_sr",
    ],
    opponentLevel: 10,
    opponentStars: 1,
    firstClearGems: 1950,
    repeatGems: 700,
    trainingReward: 1200,
    featuredCardId: "kira_sr",
  },

  // =========================================================================
  // MEDIUM CATEGORY (STAGES 06 – 10)
  // =========================================================================
  {
    id: "stage_5_third_selection_tryout",
    order: 6,
    arcTag: "THIRD SELECTION // TEAM A & B TRYOUTS",
    name: "BLUE LOCK TRYOUT XI — RIN & SHIDOU",
    subtitle:
      "The volatile Top-2 axis of Rin & Shidou backed by Karasu, Hiori, Otoya & Yukimiya.",
    difficulty: "MEDIUM",
    category: "MEDIUM",
    recommendedOvr: 72,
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
      "kiyora_sr",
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
    order: 7,
    arcTag: "U-20 JAPAN NATIONAL MATCH",
    name: "JAPAN U-20 — IRON QUARTET & SAE",
    subtitle:
      "Canon U-20 wall: Gen Fukaku, Aiku, Kazuma Nio, Miroku Darai & Teppei Neru feeding Sae & Shidou.",
    difficulty: "MEDIUM",
    category: "MEDIUM",
    recommendedOvr: 77,
    accentColor: "#10B981",
    formation: "4-4-2",
    opponentLineup: [
      "fukaku_sr",
      "darai_sr",
      "aiku_ssr",
      "nio_sr",
      "neru_sr",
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
    featuredCardId: "fukaku_sr",
  },
  {
    id: "stage_7_fc_barcha",
    order: 8,
    arcTag: "NEO EGOIST LEAGUE // SPAIN",
    name: "FC BARCHA — LAVINHO · BACHIRA · OTOYA",
    subtitle:
      "Master Lavinho leads FC Barcha's carnival with Bachira, Otoya & Miroku Darai.",
    difficulty: "MEDIUM",
    category: "MEDIUM",
    recommendedOvr: 81,
    accentColor: "#FACC15",
    formation: "4-3-3",
    opponentLineup: [
      "bluelockman_r",
      "darai_sr",
      "aryu_sr",
      "niko_sr",
      "bello_r",
      "hiori_sr",
      "kuso_sr",
      "kiyora_sr",
      "otoya_ssr",
      "lavinho_ur",
      "bachira_ssr",
    ],
    opponentLevel: 19,
    opponentStars: 1,
    firstClearGems: 3050,
    repeatGems: 1080,
    trainingReward: 2100,
    featuredCardId: "lavinho_ur",
  },
  {
    id: "stage_8_manshine_city",
    order: 9,
    arcTag: "NEO EGOIST LEAGUE // ENGLAND",
    name: "MANSHINE CITY — CHRIS PRINCE · NAGI · AGI",
    subtitle:
      "Canon Manshine City: Chris Prince, Nagi, Reo, Chigiri, Agi (MF), Kazuma Nio & Junichi Wanima.",
    difficulty: "MEDIUM",
    category: "MEDIUM",
    recommendedOvr: 85,
    accentColor: "#F43F5E",
    formation: "4-3-3",
    opponentLineup: [
      "bluelockman_r",
      "darai_sr",
      "nio_sr",
      "aryu_sr",
      "neru_sr",
      "reo_ssr",
      "agi_ssr",
      "junichi_wanima_r",
      "chigiri_ssr",
      "chris_prince_ur",
      "nagi_ssr",
    ],
    opponentLevel: 22,
    opponentStars: 2,
    firstClearGems: 3400,
    repeatGems: 1200,
    trainingReward: 2400,
    featuredCardId: "nagi_ssr",
  },
  {
    id: "stage_4_nel",
    order: 10,
    arcTag: "NEO EGOIST LEAGUE // GERMANY",
    name: "BASTARD MÜNCHEN — KAISER · NESS · GRIM · GESNER",
    subtitle:
      "100% Bastard München squad: Kaiser, Ness, Grim, Gesner, Hiori, Kurona, Raichi, Neru & Gagamaru.",
    difficulty: "MEDIUM",
    category: "MEDIUM",
    recommendedOvr: 88,
    accentColor: "#2979FF",
    formation: "4-4-2",
    opponentLineup: [
      "gagamaru_ssr",
      "kiyora_sr",
      "raichi_sr",
      "neru_sr",
      "kurona_ssr",
      "grim_sr",
      "ness_ssr",
      "hiori_ssr",
      "gesner_sr",
      "kaiser_ur",
      "yukimiya_ssr",
    ],
    opponentLevel: 25,
    opponentStars: 2,
    firstClearGems: 3750,
    repeatGems: 1350,
    trainingReward: 2700,
    featuredCardId: "ness_ssr",
  },

  // =========================================================================
  // HARD CATEGORY (STAGES 11 – 15)
  // =========================================================================
  {
    id: "stage_5_ubers_pxg",
    order: 11,
    arcTag: "NEO EGOIST LEAGUE // ITALY",
    name: "UBERS — SNUFFY · LORENZO · BAROU · FUKAKU",
    subtitle:
      "Italian Catenaccio fortress: Gen Fukaku, Don Lorenzo, Aiku, Aryu, Niko, Snuffy, Sendo & King Barou.",
    difficulty: "HARD",
    category: "HARD",
    recommendedOvr: 91,
    accentColor: "#A855F7",
    formation: "4-4-2",
    opponentLineup: [
      "fukaku_sr",
      "niko_ssr",
      "lorenzo_ur",
      "aiku_ssr",
      "aryu_ssr",
      "hiori_ssr",
      "snuffy_ur",
      "karasu_ssr",
      "kurona_ssr",
      "barou_ssr",
      "sendou_sr",
    ],
    opponentLevel: 30,
    opponentStars: 2,
    firstClearGems: 4400,
    repeatGems: 1580,
    trainingReward: 3250,
    featuredCardId: "lorenzo_ur",
  },
  {
    id: "stage_12_pxg_france",
    order: 12,
    arcTag: "NEL & U-20 WORLD CUP // FRANCE",
    name: "PXG × FRANCE U-20 — LOKI · HUGO · LEYDEN · CHARLES",
    subtitle:
      "Julian Loki, Vivien Hugo, Leyden, Charles Chevalier, Rin, Shidou, Karasu & SSR Zantetsu.",
    difficulty: "HARD",
    category: "HARD",
    recommendedOvr: 94,
    accentColor: "#38BDF8",
    formation: "3-4-3",
    opponentLineup: [
      "gagamaru_ssr",
      "leyden_sr",
      "tokimitsu_sr",
      "aiku_ssr",
      "karasu_ssr",
      "hugo_ur",
      "charles_ssr",
      "tsurugi_ssr",
      "shidou_ssr",
      "loki_ur",
      "rin_ssr",
    ],
    opponentLevel: 34,
    opponentStars: 3,
    firstClearGems: 4950,
    repeatGems: 1750,
    trainingReward: 3750,
    featuredCardId: "tsurugi_ssr",
  },
  {
    id: "stage_13_england_newgen",
    order: 13,
    arcTag: "U-20 WORLD CUP // ENGLAND & NEW GEN XI",
    name: "ENGLAND U-20 × NEW GEN XI — TEDDY · LOCKHART · EXUM",
    subtitle:
      "Teddy Knight, Iron Man Robin Lockhart, Exum, Agi & New Gen XI titans Bunny, Kaiser & Sae.",
    difficulty: "HARD",
    category: "HARD",
    recommendedOvr: 97,
    accentColor: "#E11D48",
    formation: "4-3-3",
    opponentLineup: [
      "gagamaru_ssr",
      "darai_sr",
      "lorenzo_ur",
      "exum_sr",
      "nio_sr",
      "lockhart_ssr",
      "sae_ur",
      "agi_ssr",
      "teddy_ur",
      "bunny_ur",
      "kaiser_ur",
    ],
    opponentLevel: 38,
    opponentStars: 3,
    firstClearGems: 5500,
    repeatGems: 1950,
    trainingReward: 4300,
    featuredCardId: "lockhart_ssr",
  },
  {
    id: "stage_14_world_five",
    order: 14,
    arcTag: "THIRD SELECTION // TEAM WORLD FIVE",
    name: "TEAM WORLD FIVE — LOKI · LUNA · BLAKE · CAVASOZ · SILVA",
    subtitle:
      "All 5 World Five legends united with New Gen XI & Master Striker reinforcements!",
    difficulty: "HARD",
    category: "HARD",
    recommendedOvr: 100,
    accentColor: "#00D1FF",
    formation: "3-4-3",
    opponentLineup: [
      "gagamaru_ssr",
      "blake_ur",
      "lorenzo_ur",
      "silva_ur",
      "luna_ur",
      "cavasoz_ur",
      "hugo_ur",
      "sae_ur",
      "lavinho_ur",
      "loki_ur",
      "chris_prince_ur",
    ],
    opponentLevel: 42,
    opponentStars: 3,
    firstClearGems: 6300,
    repeatGems: 2200,
    trainingReward: 4950,
    featuredCardId: "luna_ur",
  },
  {
    id: "stage_7_apex",
    order: 15,
    arcTag: "WORLD MASTERS // ULTIMATE UR APEX",
    name: "WORLD APEX XI — NOEL NOA & WORLD GODS",
    subtitle:
      "World #1 Noel Noa, Gamble Isagi, Team World Five & World Masters at maximum Flow.",
    difficulty: "HARD",
    category: "HARD",
    recommendedOvr: 103,
    accentColor: "#F5C451",
    formation: "3-4-3",
    opponentLineup: [
      "gagamaru_ssr",
      "blake_ur",
      "lorenzo_ur",
      "silva_ur",
      "luna_ur",
      "sae_ur",
      "cavasoz_ur",
      "hugo_ur",
      "isagi_ur",
      "noa_ur",
      "loki_ur",
    ],
    opponentLevel: 47,
    opponentStars: 4,
    firstClearGems: 7500,
    repeatGems: 2600,
    trainingReward: 5800,
    featuredCardId: "noa_ur",
  },
];
