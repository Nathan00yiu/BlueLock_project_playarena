import type { Position } from "./characters";

export type FormationId = "4-3-3" | "3-4-3" | "4-4-2" | "3-5-2";

export interface FormationSlot {
  slotIndex: number;
  role: Position;
  label: string;
  /** Pitch coords in % (x: 0 left .. 100 right, y: 0 away goal .. 100 home goal) for vertical/horizontal views */
  /** Horizontal tactical pitch: x = 0 (Home Goal Left) -> 100 (Away Goal Right), y = 0 (Top) -> 100 (Bottom) */
  x: number;
  y: number;
  /** Shifted coords during Home Attack phase */
  attackX: number;
  attackY: number;
  /** Shifted coords during Home Defense phase */
  defenseX: number;
  defenseY: number;
}

export interface FormationDef {
  id: FormationId;
  name: string;
  tagline: string;
  slots: FormationSlot[];
}

export const FORMATIONS: Record<FormationId, FormationDef> = {
  "3-4-3": {
    id: "3-4-3",
    name: "3-4-3 BLUE LOCK",
    tagline: "Ultra-aggressive 3-striker egoist wing assault",
    slots: [
      { slotIndex: 0, role: "GK", label: "GK", x: 7, y: 50, attackX: 11, attackY: 50, defenseX: 6, defenseY: 50 },
      { slotIndex: 1, role: "DF", label: "LCB", x: 22, y: 24, attackX: 33, attackY: 26, defenseX: 17, defenseY: 24 },
      { slotIndex: 2, role: "DF", label: "CB", x: 20, y: 50, attackX: 31, attackY: 50, defenseX: 15, defenseY: 50 },
      { slotIndex: 3, role: "DF", label: "RCB", x: 22, y: 76, attackX: 33, attackY: 74, defenseX: 17, defenseY: 76 },
      { slotIndex: 4, role: "MF", label: "LM", x: 42, y: 15, attackX: 58, attackY: 16, defenseX: 31, defenseY: 19 },
      { slotIndex: 5, role: "MF", label: "LCM", x: 39, y: 38, attackX: 54, attackY: 38, defenseX: 30, defenseY: 40 },
      { slotIndex: 6, role: "MF", label: "RCM", x: 39, y: 62, attackX: 54, attackY: 62, defenseX: 30, defenseY: 60 },
      { slotIndex: 7, role: "MF", label: "RM", x: 42, y: 85, attackX: 58, attackY: 84, defenseX: 31, defenseY: 81 },
      { slotIndex: 8, role: "FW", label: "LW", x: 64, y: 22, attackX: 79, attackY: 22, defenseX: 48, defenseY: 27 },
      { slotIndex: 9, role: "FW", label: "ST", x: 68, y: 50, attackX: 84, attackY: 50, defenseX: 52, defenseY: 50 },
      { slotIndex: 10, role: "FW", label: "RW", x: 64, y: 78, attackX: 79, attackY: 78, defenseX: 48, defenseY: 73 },
    ],
  },
  "4-3-3": {
    id: "4-3-3",
    name: "4-3-3 EGOIST",
    tagline: "Balanced back four feeding a lethal front three",
    slots: [
      { slotIndex: 0, role: "GK", label: "GK", x: 7, y: 50, attackX: 11, attackY: 50, defenseX: 6, defenseY: 50 },
      { slotIndex: 1, role: "DF", label: "LB", x: 23, y: 16, attackX: 38, attackY: 16, defenseX: 18, defenseY: 18 },
      { slotIndex: 2, role: "DF", label: "LCB", x: 20, y: 39, attackX: 31, attackY: 40, defenseX: 15, defenseY: 39 },
      { slotIndex: 3, role: "DF", label: "RCB", x: 20, y: 61, attackX: 31, attackY: 60, defenseX: 15, defenseY: 61 },
      { slotIndex: 4, role: "DF", label: "RB", x: 23, y: 84, attackX: 38, attackY: 84, defenseX: 18, defenseY: 82 },
      { slotIndex: 5, role: "MF", label: "LCM", x: 42, y: 27, attackX: 58, attackY: 28, defenseX: 32, defenseY: 30 },
      { slotIndex: 6, role: "MF", label: "CDM", x: 37, y: 50, attackX: 51, attackY: 50, defenseX: 28, defenseY: 50 },
      { slotIndex: 7, role: "MF", label: "RCM", x: 42, y: 73, attackX: 58, attackY: 72, defenseX: 32, defenseY: 70 },
      { slotIndex: 8, role: "FW", label: "LW", x: 63, y: 20, attackX: 79, attackY: 20, defenseX: 48, defenseY: 24 },
      { slotIndex: 9, role: "FW", label: "ST", x: 68, y: 50, attackX: 84, attackY: 50, defenseX: 53, defenseY: 50 },
      { slotIndex: 10, role: "FW", label: "RW", x: 63, y: 80, attackX: 79, attackY: 80, defenseX: 48, defenseY: 76 },
    ],
  },
  "4-4-2": {
    id: "4-4-2",
    name: "4-4-2 METAVISION",
    tagline: "Dual-striker chemical reaction with solid midfield grid",
    slots: [
      { slotIndex: 0, role: "GK", label: "GK", x: 7, y: 50, attackX: 11, attackY: 50, defenseX: 6, defenseY: 50 },
      { slotIndex: 1, role: "DF", label: "LB", x: 22, y: 16, attackX: 36, attackY: 16, defenseX: 17, defenseY: 18 },
      { slotIndex: 2, role: "DF", label: "LCB", x: 19, y: 39, attackX: 30, attackY: 40, defenseX: 15, defenseY: 39 },
      { slotIndex: 3, role: "DF", label: "RCB", x: 19, y: 61, attackX: 30, attackY: 60, defenseX: 15, defenseY: 61 },
      { slotIndex: 4, role: "DF", label: "RB", x: 22, y: 84, attackX: 36, attackY: 84, defenseX: 17, defenseY: 82 },
      { slotIndex: 5, role: "MF", label: "LM", x: 43, y: 15, attackX: 60, attackY: 16, defenseX: 32, defenseY: 18 },
      { slotIndex: 6, role: "MF", label: "LCM", x: 40, y: 39, attackX: 55, attackY: 40, defenseX: 30, defenseY: 40 },
      { slotIndex: 7, role: "MF", label: "RCM", x: 40, y: 61, attackX: 55, attackY: 60, defenseX: 30, defenseY: 60 },
      { slotIndex: 8, role: "MF", label: "RM", x: 43, y: 85, attackX: 60, attackY: 84, defenseX: 32, defenseY: 82 },
      { slotIndex: 9, role: "FW", label: "LST", x: 66, y: 36, attackX: 82, attackY: 35, defenseX: 50, defenseY: 38 },
      { slotIndex: 10, role: "FW", label: "RST", x: 66, y: 64, attackX: 82, attackY: 65, defenseX: 50, defenseY: 62 },
    ],
  },
  "3-5-2": {
    id: "3-5-2",
    name: "3-5-2 FLOW",
    tagline: "Midfield overload built for maestro playmakers",
    slots: [
      { slotIndex: 0, role: "GK", label: "GK", x: 7, y: 50, attackX: 11, attackY: 50, defenseX: 6, defenseY: 50 },
      { slotIndex: 1, role: "DF", label: "LCB", x: 21, y: 24, attackX: 32, attackY: 26, defenseX: 16, defenseY: 24 },
      { slotIndex: 2, role: "DF", label: "CB", x: 19, y: 50, attackX: 30, attackY: 50, defenseX: 15, defenseY: 50 },
      { slotIndex: 3, role: "DF", label: "RCB", x: 21, y: 76, attackX: 32, attackY: 74, defenseX: 16, defenseY: 76 },
      { slotIndex: 4, role: "MF", label: "LWB", x: 41, y: 14, attackX: 59, attackY: 15, defenseX: 29, defenseY: 16 },
      { slotIndex: 5, role: "MF", label: "CDM", x: 36, y: 38, attackX: 49, attackY: 38, defenseX: 28, defenseY: 39 },
      { slotIndex: 6, role: "MF", label: "CAM", x: 49, y: 50, attackX: 67, attackY: 50, defenseX: 38, defenseY: 50 },
      { slotIndex: 7, role: "MF", label: "CDM", x: 36, y: 62, attackX: 49, attackY: 62, defenseX: 28, defenseY: 61 },
      { slotIndex: 8, role: "MF", label: "RWB", x: 41, y: 86, attackX: 59, attackY: 85, defenseX: 29, defenseY: 84 },
      { slotIndex: 9, role: "FW", label: "LST", x: 67, y: 35, attackX: 83, attackY: 35, defenseX: 52, defenseY: 38 },
      { slotIndex: 10, role: "FW", label: "RST", x: 67, y: 65, attackX: 83, attackY: 65, defenseX: 52, defenseY: 62 },
    ],
  },
};

export const FORMATION_LIST: FormationDef[] = Object.values(FORMATIONS);

export const DEFAULT_STARTER_FORMATION: FormationId = "4-3-3";

/** Default starter lineup in 4-3-3 featuring all 11 canonical Team Z N cards */
export const DEFAULT_STARTER_LINEUP: string[] = [
  "iemon_n", // 0: GK (GK best)
  "gagamaru_n", // 1: LB (GK best / DF fit)
  "raichi_n", // 2: LCB (DF best)
  "kuon_n", // 3: RCB (DF best)
  "igarashi_n", // 4: RB (DF best)
  "chigiri_n", // 5: LCM (MF best)
  "imamura_n", // 6: CDM (MF best)
  "bachira_n", // 7: RCM (MF best)
  "naruhaya_n", // 8: LW (FW best)
  "isagi_n", // 9: ST (FW best)
  "kunigami_n", // 10: RW (FW best)
];
