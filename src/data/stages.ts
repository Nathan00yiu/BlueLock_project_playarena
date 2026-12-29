import type { FormationId } from "./formations";

export interface RivalStage {
  id: string;
  order: number;
  arcTag: string;
  name: string;
  subtitle: string;
  difficulty: "EASY" | "NORMAL" | "HARD" | "EXTREME" | "APEX";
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
  {
    id: "stage_1_stratum",
    order: 1,
    arcTag: "FIRST SELECTION // BUILDING 5",
    name: "TEAM V — STRATUM TRIAL",
    subtitle: "Nagi & Reo lead the undefeated Stratum 5 front line.",
    difficulty: "EASY",
    recommendedOvr: 65,
    accentColor: "#A8D8FF",
    formation: "4-3-3",
    opponentLineup: [
      "bluelockman_n",
      "facility_dfl_n",
      "facility_dfc_n",
      "facility_dfr_n",
      "facility_dfl_n",
      "reo_n",
      "bachira_n",
      "chigiri_n",
      "barou_n",
      "nagi_n",
      "kunigami_n",
    ],
    opponentLevel: 2,
    opponentStars: 0,
    firstClearGems: 1200,
    repeatGems: 450,
    trainingReward: 600,
    featuredCardId: "nagi_r",
  },
  {
    id: "stage_2_selection",
    order: 2,
    arcTag: "SECOND SELECTION // RIVALRY",
    name: "TOP 3 — RIVALRY BATTLE",
    subtitle: "Rin, Barou, and Bachira test your tactical chemistry.",
    difficulty: "NORMAL",
    recommendedOvr: 74,
    accentColor: "#B026FF",
    formation: "3-4-3",
    opponentLineup: [
      "bluelockman_n",
      "facility_dfl_n",
      "kunigami_r",
      "facility_dfr_n",
      "chigiri_r",
      "reo_r",
      "bachira_r",
      "isagi_r",
      "nagi_r",
      "rin_sr",
      "barou_r",
    ],
    opponentLevel: 8,
    opponentStars: 1,
    firstClearGems: 1800,
    repeatGems: 650,
    trainingReward: 1100,
    featuredCardId: "barou_sr",
  },
  {
    id: "stage_3_u20",
    order: 3,
    arcTag: "U-20 JAPAN NATIONAL MATCH",
    name: "U-20 JAPAN XI",
    subtitle: "Sae Itoshi, Shidou Ryusei & Final Wall Oliver Aiku.",
    difficulty: "HARD",
    recommendedOvr: 83,
    accentColor: "#10B981",
    formation: "4-4-2",
    opponentLineup: [
      "bluelockman_n",
      "facility_dfl_n",
      "aiku_ssr",
      "aiku_sr",
      "facility_dfr_n",
      "chigiri_sr",
      "sae_ssr",
      "reo_sr",
      "bachira_sr",
      "shidou_ssr",
      "rin_sr",
    ],
    opponentLevel: 15,
    opponentStars: 1,
    firstClearGems: 2700,
    repeatGems: 950,
    trainingReward: 1800,
    featuredCardId: "aiku_ssr",
  },
  {
    id: "stage_4_nel",
    order: 4,
    arcTag: "NEO EGOIST LEAGUE // FINAL",
    name: "BASTARD x PXG ALL-STARS",
    subtitle: "Kaiser, Isagi, Destroyer Rin & Shidou collide at peak Flow.",
    difficulty: "EXTREME",
    recommendedOvr: 91,
    accentColor: "#2979FF",
    formation: "3-4-3",
    opponentLineup: [
      "aiku_sr",
      "kunigami_sr",
      "aiku_ssr",
      "reo_sr",
      "chigiri_sr",
      "sae_ssr",
      "bachira_sr",
      "reo_ssr",
      "isagi_ssr",
      "kaiser_ssr",
      "rin_ssr",
    ],
    opponentLevel: 24,
    opponentStars: 2,
    firstClearGems: 3600,
    repeatGems: 1300,
    trainingReward: 2600,
    featuredCardId: "kaiser_ssr",
  },
  {
    id: "stage_5_apex",
    order: 5,
    arcTag: "WORLD XI // EGOIST APEX",
    name: "BLUE LOCK APEX XI",
    subtitle: "All 11 full-SSR awakenings at maximum Ego resonance.",
    difficulty: "APEX",
    recommendedOvr: 97,
    accentColor: "#F5C451",
    formation: "3-5-2",
    opponentLineup: [
      "aiku_ssr",
      "kunigami_ssr",
      "aiku_ssr",
      "reo_ssr",
      "chigiri_ssr",
      "bachira_ssr",
      "sae_ssr",
      "isagi_ssr",
      "nagi_ssr",
      "kaiser_ssr",
      "rin_ssr",
    ],
    opponentLevel: 35,
    opponentStars: 3,
    firstClearGems: 5400,
    repeatGems: 1800,
    trainingReward: 4000,
    featuredCardId: "sae_ssr",
  },
];
