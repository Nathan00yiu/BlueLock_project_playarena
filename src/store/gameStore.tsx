"use client";

import React, { createContext, useContext, useEffect, useReducer, useRef } from "react";
import {
  CARD_BY_ID,
  COLLECTIBLE_CARDS,
  STARTER_CARD_IDS,
  type CharacterCard,
} from "@/data/characters";
import {
  DEFAULT_STARTER_LINEUP,
  FORMATIONS,
  type FormationId,
} from "@/data/formations";
import {
  buildAutoBench,
  buildAutoBestLineup,
  getMaxLevel,
  getUpgradeCost,
  type OwnedCardState,
} from "@/engine/stats";
import {
  rollScout,
  SINGLE_PULL_COST,
  TEN_PULL_COST,
  type BannerId,
  type ScoutPullResult,
} from "@/engine/gacha";

export const STORAGE_KEY = "bluelock_ego_arena_save_v1";
export const DEFAULT_TESTING_GEMS = 30000;

/** Reads the persisted skipImpactTransition flag synchronously before React state hydrates */
export function readSavedSkipImpactTransition(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<GameSaveState>;
    return Boolean(parsed?.skipImpactTransition);
  } catch {
    return false;
  }
}

export const MAX_BENCH_SIZE = 5;
export const MAX_TEAMS = 5;

export interface TeamPreset {
  id: number;
  name: string;
  formation: FormationId;
  lineup: string[];
  bench: string[];
}

const DEFAULT_TEAM_NAMES = [
  "TEAM 1 // MAIN XI",
  "TEAM 2",
  "TEAM 3",
  "TEAM 4",
  "TEAM 5",
];

const DEFAULT_TEAM_FORMATIONS: FormationId[] = [
  "3-4-3",
  "4-3-3",
  "4-4-2",
  "3-5-2",
  "3-4-3",
];

export interface GameSaveState {
  gems: number;
  trainingData: number;
  pityCount: number;
  ownedCards: Record<string, OwnedCardState>;
  /** 5 editable squad presets; formation/lineup/bench below always mirror teams[activeTeamIndex] */
  teams: TeamPreset[];
  activeTeamIndex: number;
  formation: FormationId;
  lineup: string[];
  /** Up to 5 backup substitute players available at Halftime */
  bench: string[];
  clearedStages: string[];
  matchesWon: number;
  totalPulls: number;
  /** Ensures pre-existing local saves automatically receive the 30,000 testing gems upgrade once */
  testingGemsSeeded?: boolean;
  /** Developer mode: infinite Ego Gems & Training Data + unlock/max any player */
  devMode?: boolean;
  /** User setting: skip the Blue Lock Impact Loader transition on load, navigation, and kickoff */
  skipImpactTransition?: boolean;
}

export interface PullHistoryEntry {
  card: CharacterCard;
  isNew: boolean;
  newStars: number;
}

function buildDefaultTeams(
  ownedCards: Record<string, OwnedCardState>,
  primaryFormation: FormationId = "3-4-3",
  primaryLineup: string[] = [...DEFAULT_STARTER_LINEUP],
  primaryBench?: string[]
): TeamPreset[] {
  const firstBench =
    primaryBench ?? buildAutoBench(ownedCards, primaryLineup, MAX_BENCH_SIZE);

  return Array.from({ length: MAX_TEAMS }, (_, idx) => {
    if (idx === 0) {
      return {
        id: 0,
        name: DEFAULT_TEAM_NAMES[0],
        formation: primaryFormation,
        lineup: [...primaryLineup],
        bench: [...firstBench],
      };
    }
    const form = DEFAULT_TEAM_FORMATIONS[idx] ?? "3-4-3";
    const lineup = [...DEFAULT_STARTER_LINEUP];
    return {
      id: idx,
      name: DEFAULT_TEAM_NAMES[idx],
      formation: form,
      lineup,
      bench: buildAutoBench(ownedCards, lineup, MAX_BENCH_SIZE),
    };
  });
}

function syncActiveTeam(
  state: GameSaveState,
  nextTeams: TeamPreset[],
  nextActiveIdx: number = state.activeTeamIndex
): GameSaveState {
  const clampedIdx = Math.max(0, Math.min(MAX_TEAMS - 1, nextActiveIdx));
  const active = nextTeams[clampedIdx] ?? nextTeams[0];
  return {
    ...state,
    teams: nextTeams,
    activeTeamIndex: clampedIdx,
    formation: active.formation,
    lineup: active.lineup,
    bench: active.bench,
  };
}

function createInitialSave(): GameSaveState {
  const now = Date.now();
  const ownedCards: Record<string, OwnedCardState> = {};
  for (const id of STARTER_CARD_IDS) {
    ownedCards[id] = {
      cardId: id,
      level: 1,
      stars: 0,
      copies: 1,
      obtainedAt: now,
    };
  }
  const teams = buildDefaultTeams(ownedCards);
  return {
    gems: DEFAULT_TESTING_GEMS, // 30,000 Ego Gems for immediate Scout testing!
    trainingData: 2500,
    pityCount: 0,
    ownedCards,
    teams,
    activeTeamIndex: 0,
    formation: teams[0].formation,
    lineup: teams[0].lineup,
    bench: teams[0].bench,
    clearedStages: [],
    matchesWon: 0,
    totalPulls: 0,
    testingGemsSeeded: true,
    devMode: false,
    skipImpactTransition: false,
  };
}

type Action =
  | { type: "HYDRATE"; payload: GameSaveState }
  | {
      type: "APPLY_SCOUT";
      cost: number;
      result: ScoutPullResult;
    }
  | { type: "LEVEL_UP_CARD"; cardId: string; levels?: number }
  | { type: "SELECT_TEAM"; teamIndex: number }
  | { type: "RENAME_TEAM"; teamIndex: number; name: string }
  | { type: "SET_FORMATION"; formation: FormationId }
  | { type: "ASSIGN_SLOT"; slotIndex: number; cardId: string }
  | { type: "ASSIGN_BENCH"; benchIndex: number; cardId: string }
  | { type: "REMOVE_BENCH"; benchIndex: number }
  | { type: "SWAP_SLOTS"; fromSlot: number; toSlot: number }
  | { type: "AUTO_BEST_XI" }
  | {
      type: "CLAIM_MATCH_REWARDS";
      stageId: string;
      won: boolean;
      gems: number;
      trainingData: number;
    }
  | { type: "ADD_TEST_GEMS"; amount: number }
  | { type: "TOGGLE_DEV_MODE" }
  | { type: "SET_SKIP_IMPACT_TRANSITION"; skip: boolean }
  | { type: "UNLOCK_CARD"; cardId: string }
  | { type: "UNLOCK_ALL_CARDS" }
  | { type: "MAX_CARD"; cardId: string }
  | { type: "ADJUST_CARD_STARS"; cardId: string; delta: number }
  | { type: "RESET_SAVE" };

const LEGACY_CARD_ID_MIGRATION: Record<string, string> = {
  kaiser_ssr: "kaiser_ur",
  sae_ssr: "sae_ur",
  charles_ur: "charles_ssr",
};

function migrateCardId(id: string): string {
  return LEGACY_CARD_ID_MIGRATION[id] ?? id;
}

function sanitizeHydratedSave(raw: GameSaveState): GameSaveState {
  const fallback = createInitialSave();
  const validOwned: Record<string, OwnedCardState> = { ...fallback.ownedCards };
  if (raw.ownedCards && typeof raw.ownedCards === "object") {
    for (const [rawId, entry] of Object.entries(raw.ownedCards)) {
      const id = migrateCardId(rawId);
      if (CARD_BY_ID[id] && entry && typeof entry.level === "number") {
        validOwned[id] = {
          cardId: id,
          level: Math.max(1, Math.min(getMaxLevel(CARD_BY_ID[id]), Math.round(entry.level))),
          stars: Math.max(0, Math.min(5, Math.round(entry.stars ?? 0))),
          copies: Math.max(1, Math.round(entry.copies ?? 1)),
          obtainedAt: typeof entry.obtainedAt === "number" ? entry.obtainedAt : Date.now(),
        };
      }
    }
  }

  const validFormation: FormationId =
    raw.formation && raw.formation in FORMATIONS ? raw.formation : "3-4-3";

  const rawLineup = Array.isArray(raw.lineup) && raw.lineup.length === 11
    ? raw.lineup.map(migrateCardId)
    : fallback.lineup;
  const validLineup = rawLineup.map((id, idx) =>
    CARD_BY_ID[id] && validOwned[id] ? id : fallback.lineup[idx]
  );

  const rawGems = typeof raw.gems === "number" && Number.isFinite(raw.gems) ? Math.max(0, Math.round(raw.gems)) : DEFAULT_TESTING_GEMS;

  const rawBench = Array.isArray(raw.bench) ? raw.bench.map(migrateCardId) : [];
  const usedInLineup = new Set(
    validLineup.map((id) => CARD_BY_ID[id]?.characterKey).filter(Boolean)
  );
  const validBench: string[] = [];
  for (const id of rawBench) {
    if (validBench.length >= MAX_BENCH_SIZE) break;
    const card = CARD_BY_ID[id];
    if (card && validOwned[id] && !usedInLineup.has(card.characterKey)) {
      validBench.push(id);
      usedInLineup.add(card.characterKey);
    }
  }
  // Auto-seed remaining empty bench slots for pre-existing saves that don't have `bench` yet
  if (!Array.isArray(raw.bench) && validBench.length < MAX_BENCH_SIZE) {
    const auto = buildAutoBench(validOwned, validLineup, MAX_BENCH_SIZE);
    for (const id of auto) {
      if (validBench.length >= MAX_BENCH_SIZE) break;
      const key = CARD_BY_ID[id]?.characterKey;
      if (key && !usedInLineup.has(key)) {
        validBench.push(id);
        usedInLineup.add(key);
      }
    }
  }

  const sanitizeTeamPreset = (
    rawTeam: Partial<TeamPreset> | undefined,
    idx: number,
    fallbackTeam: TeamPreset
  ): TeamPreset => {
    const form: FormationId =
      rawTeam?.formation && rawTeam.formation in FORMATIONS
        ? rawTeam.formation
        : fallbackTeam.formation;
    const rawL =
      Array.isArray(rawTeam?.lineup) && rawTeam.lineup.length === 11
        ? rawTeam.lineup.map(migrateCardId)
        : fallbackTeam.lineup;
    const lineup = rawL.map((id, slotIdx) =>
      CARD_BY_ID[id] && validOwned[id] ? id : fallbackTeam.lineup[slotIdx]
    );
    const usedKeys = new Set(
      lineup.map((id) => CARD_BY_ID[id]?.characterKey).filter(Boolean)
    );
    const rawB = Array.isArray(rawTeam?.bench)
      ? rawTeam.bench.map(migrateCardId)
      : fallbackTeam.bench;
    const bench: string[] = [];
    for (const id of rawB) {
      if (bench.length >= MAX_BENCH_SIZE) break;
      const c = CARD_BY_ID[id];
      if (c && validOwned[id] && !usedKeys.has(c.characterKey)) {
        bench.push(id);
        usedKeys.add(c.characterKey);
      }
    }
    const trimmedName =
      typeof rawTeam?.name === "string" && rawTeam.name.trim().length > 0
        ? rawTeam.name.trim().slice(0, 22)
        : fallbackTeam.name;

    return {
      id: idx,
      name: trimmedName,
      formation: form,
      lineup,
      bench,
    };
  };

  const defaultTeams = buildDefaultTeams(
    validOwned,
    validFormation,
    validLineup,
    validBench
  );
  const validTeams: TeamPreset[] =
    Array.isArray(raw.teams) && raw.teams.length > 0
      ? Array.from({ length: MAX_TEAMS }, (_, idx) =>
          sanitizeTeamPreset(raw.teams[idx], idx, defaultTeams[idx])
        )
      : defaultTeams;

  const validActiveTeamIndex =
    typeof raw.activeTeamIndex === "number" &&
    Number.isFinite(raw.activeTeamIndex)
      ? Math.max(0, Math.min(MAX_TEAMS - 1, Math.round(raw.activeTeamIndex)))
      : 0;
  const activeTeam = validTeams[validActiveTeamIndex] ?? validTeams[0];

  return {
    gems: raw.testingGemsSeeded ? rawGems : Math.max(rawGems, DEFAULT_TESTING_GEMS),
    trainingData: typeof raw.trainingData === "number" && Number.isFinite(raw.trainingData) ? Math.max(0, Math.round(raw.trainingData)) : fallback.trainingData,
    pityCount: typeof raw.pityCount === "number" && Number.isFinite(raw.pityCount) ? Math.max(0, Math.round(raw.pityCount)) : 0,
    ownedCards: validOwned,
    teams: validTeams,
    activeTeamIndex: validActiveTeamIndex,
    formation: activeTeam.formation,
    lineup: activeTeam.lineup,
    bench: activeTeam.bench,
    clearedStages: Array.isArray(raw.clearedStages) ? raw.clearedStages.filter((s): s is string => typeof s === "string") : [],
    matchesWon: typeof raw.matchesWon === "number" && Number.isFinite(raw.matchesWon) ? Math.max(0, Math.round(raw.matchesWon)) : 0,
    totalPulls: typeof raw.totalPulls === "number" && Number.isFinite(raw.totalPulls) ? Math.max(0, Math.round(raw.totalPulls)) : 0,
    testingGemsSeeded: true,
    devMode: Boolean(raw.devMode),
    skipImpactTransition: Boolean(raw.skipImpactTransition),
  };
}

function reducer(state: GameSaveState, action: Action): GameSaveState {
  switch (action.type) {
    case "HYDRATE":
      return sanitizeHydratedSave(action.payload);

    case "APPLY_SCOUT": {
      const nextOwned = { ...state.ownedCards };
      let gemRefund = 0;
      const now = Date.now();

      for (const card of action.result.cards) {
        const existing = nextOwned[card.id];
        if (existing) {
          const alreadyMaxed = existing.stars >= 5;
          const nextStars = Math.min(5, existing.stars + 1);
          nextOwned[card.id] = {
            ...existing,
            level: 1,
            stars: nextStars,
            copies: existing.copies + 1,
          };
          // Duplicates of an already ★5 maxed card refund bonus Ego Gems!
          if (alreadyMaxed) {
            gemRefund +=
              card.rarity === "UR"
                ? 300
                : card.rarity === "SSR"
                ? 150
                : card.rarity === "SR"
                ? 75
                : card.rarity === "R"
                ? 40
                : 20;
          }
        } else {
          nextOwned[card.id] = {
            cardId: card.id,
            level: 1,
            stars: 0,
            copies: 1,
            obtainedAt: now,
          };
        }
      }

      return {
        ...state,
        gems: state.devMode
          ? state.gems
          : Math.max(0, state.gems - action.cost) + gemRefund,
        pityCount: action.result.newPityCount,
        ownedCards: nextOwned,
        totalPulls: state.totalPulls + action.result.cards.length,
      };
    }

    case "LEVEL_UP_CARD":
      // Leveling removed — character power increases exclusively via duplicate Scout Limit Breaks (★0..★5).
      return state;

    case "SELECT_TEAM": {
      if (action.teamIndex < 0 || action.teamIndex >= state.teams.length) {
        return state;
      }
      return syncActiveTeam(state, state.teams, action.teamIndex);
    }

    case "RENAME_TEAM": {
      if (action.teamIndex < 0 || action.teamIndex >= state.teams.length) {
        return state;
      }
      const cleaned =
        action.name.trim().slice(0, 22) || `TEAM ${action.teamIndex + 1}`;
      const nextTeams = state.teams.map((t, idx) =>
        idx === action.teamIndex ? { ...t, name: cleaned } : t
      );
      return syncActiveTeam(state, nextTeams);
    }

    case "SET_FORMATION": {
      const nextTeams = state.teams.map((t, idx) =>
        idx === state.activeTeamIndex
          ? { ...t, formation: action.formation }
          : t
      );
      return syncActiveTeam(state, nextTeams);
    }

    case "ASSIGN_SLOT": {
      if (action.slotIndex < 0 || action.slotIndex >= state.lineup.length) {
        return state;
      }
      const incomingCard = CARD_BY_ID[action.cardId];
      if (!incomingCard || !state.ownedCards[action.cardId]) return state;

      const nextLineup = [...state.lineup];
      const previousCardId = nextLineup[action.slotIndex];

      // Prevent duplicate characterKey on pitch: if another slot holds the same character, swap cleanly!
      const conflictIndex = nextLineup.findIndex((id, idx) => {
        if (idx === action.slotIndex) return false;
        const c = CARD_BY_ID[id];
        return c && c.characterKey === incomingCard.characterKey;
      });

      if (conflictIndex !== -1) {
        if (nextLineup[conflictIndex] === action.cardId) {
          nextLineup[conflictIndex] = previousCardId;
        } else {
          const prevCard = CARD_BY_ID[previousCardId];
          const prevIsSameChar =
            prevCard && prevCard.characterKey === incomingCard.characterKey;
          nextLineup[conflictIndex] = prevIsSameChar
            ? "facility_dfc_n"
            : previousCardId;
        }
      }

      nextLineup[action.slotIndex] = action.cardId;
      // Remove incoming character from backup bench if it was sitting there
      const nextBench = state.bench.filter((bid) => {
        const bc = CARD_BY_ID[bid];
        return bc && bc.characterKey !== incomingCard.characterKey;
      });
      const nextTeams = state.teams.map((t, idx) =>
        idx === state.activeTeamIndex
          ? { ...t, lineup: nextLineup, bench: nextBench }
          : t
      );
      return syncActiveTeam(state, nextTeams);
    }

    case "ASSIGN_BENCH": {
      if (action.benchIndex < 0 || action.benchIndex >= MAX_BENCH_SIZE) {
        return state;
      }
      const incoming = CARD_BY_ID[action.cardId];
      if (!incoming || !state.ownedCards[action.cardId]) return state;

      // Disallow putting a character already on the Starting XI into the backup bench
      const onPitch = state.lineup.some(
        (id) => CARD_BY_ID[id]?.characterKey === incoming.characterKey
      );
      if (onPitch) return state;

      const nextBench = [...state.bench];
      const existingIdx = nextBench.findIndex(
        (id) => CARD_BY_ID[id]?.characterKey === incoming.characterKey
      );
      if (existingIdx !== -1 && existingIdx !== action.benchIndex) {
        const displaced = nextBench[action.benchIndex];
        if (displaced) {
          nextBench[existingIdx] = displaced;
        } else {
          nextBench.splice(existingIdx, 1);
        }
      }
      if (action.benchIndex < nextBench.length) {
        nextBench[action.benchIndex] = action.cardId;
      } else {
        nextBench.push(action.cardId);
      }
      const slicedBench = nextBench.slice(0, MAX_BENCH_SIZE);
      const nextTeams = state.teams.map((t, idx) =>
        idx === state.activeTeamIndex ? { ...t, bench: slicedBench } : t
      );
      return syncActiveTeam(state, nextTeams);
    }

    case "REMOVE_BENCH": {
      if (action.benchIndex < 0 || action.benchIndex >= state.bench.length) {
        return state;
      }
      const nextBench = state.bench.filter((_, i) => i !== action.benchIndex);
      const nextTeams = state.teams.map((t, idx) =>
        idx === state.activeTeamIndex ? { ...t, bench: nextBench } : t
      );
      return syncActiveTeam(state, nextTeams);
    }

    case "SWAP_SLOTS": {
      const { fromSlot, toSlot } = action;
      if (
        fromSlot === toSlot ||
        fromSlot < 0 ||
        fromSlot >= state.lineup.length ||
        toSlot < 0 ||
        toSlot >= state.lineup.length
      ) {
        return state;
      }
      const nextLineup = [...state.lineup];
      const temp = nextLineup[fromSlot];
      nextLineup[fromSlot] = nextLineup[toSlot];
      nextLineup[toSlot] = temp;
      const nextTeams = state.teams.map((t, idx) =>
        idx === state.activeTeamIndex ? { ...t, lineup: nextLineup } : t
      );
      return syncActiveTeam(state, nextTeams);
    }

    case "AUTO_BEST_XI": {
      const bestLineup = buildAutoBestLineup(state.ownedCards, state.formation);
      const bestBench = buildAutoBench(state.ownedCards, bestLineup, MAX_BENCH_SIZE);
      const nextTeams = state.teams.map((t, idx) =>
        idx === state.activeTeamIndex
          ? { ...t, lineup: bestLineup, bench: bestBench }
          : t
      );
      return syncActiveTeam(state, nextTeams);
    }

    case "CLAIM_MATCH_REWARDS": {
      const nextCleared =
        action.won && !state.clearedStages.includes(action.stageId)
          ? [...state.clearedStages, action.stageId]
          : state.clearedStages;

      return {
        ...state,
        gems: state.gems + action.gems,
        trainingData: state.trainingData + action.trainingData,
        clearedStages: nextCleared,
        matchesWon: state.matchesWon + (action.won ? 1 : 0),
      };
    }

    case "ADD_TEST_GEMS":
      return {
        ...state,
        gems: state.gems + Math.max(0, action.amount),
      };

    case "TOGGLE_DEV_MODE":
      return {
        ...state,
        devMode: !state.devMode,
      };

    case "SET_SKIP_IMPACT_TRANSITION":
      return {
        ...state,
        skipImpactTransition: action.skip,
      };

    case "UNLOCK_CARD": {
      const card = CARD_BY_ID[action.cardId];
      if (!card) return state;
      if (state.ownedCards[action.cardId]) return state;
      return {
        ...state,
        ownedCards: {
          ...state.ownedCards,
          [action.cardId]: {
            cardId: action.cardId,
            level: 1,
            stars: 0,
            copies: 1,
            obtainedAt: Date.now(),
          },
        },
      };
    }

    case "UNLOCK_ALL_CARDS": {
      const now = Date.now();
      const nextOwned = { ...state.ownedCards };
      for (const card of COLLECTIBLE_CARDS) {
        if (!nextOwned[card.id]) {
          nextOwned[card.id] = {
            cardId: card.id,
            level: 1,
            stars: 0,
            copies: 1,
            obtainedAt: now,
          };
        }
      }
      return {
        ...state,
        ownedCards: nextOwned,
      };
    }

    case "MAX_CARD": {
      const card = CARD_BY_ID[action.cardId];
      if (!card) return state;
      const existing = state.ownedCards[action.cardId];
      return {
        ...state,
        ownedCards: {
          ...state.ownedCards,
          [action.cardId]: {
            cardId: action.cardId,
            level: 1,
            stars: 5,
            copies: Math.max(6, existing?.copies ?? 6),
            obtainedAt: existing?.obtainedAt ?? Date.now(),
          },
        },
      };
    }

    case "ADJUST_CARD_STARS": {
      const card = CARD_BY_ID[action.cardId];
      const existing = state.ownedCards[action.cardId];
      if (!card || !existing) return state;
      const nextStars = Math.max(0, Math.min(5, existing.stars + action.delta));
      if (nextStars === existing.stars) return state;
      return {
        ...state,
        ownedCards: {
          ...state.ownedCards,
          [action.cardId]: {
            ...existing,
            level: 1,
            stars: nextStars,
            copies: Math.max(1, nextStars + 1),
          },
        },
      };
    }

    case "RESET_SAVE":
      return createInitialSave();

    default:
      return state;
  }
}

interface GameContextValue {
  state: GameSaveState;
  hydrated: boolean;
  executeScout: (
    bannerId: BannerId,
    count: 1 | 10
  ) => { result: ScoutPullResult; entries: PullHistoryEntry[] } | null;
  levelUpCard: (cardId: string, levels?: number) => void;
  selectTeam: (teamIndex: number) => void;
  renameTeam: (teamIndex: number, name: string) => void;
  setFormation: (formation: FormationId) => void;
  assignSlot: (slotIndex: number, cardId: string) => void;
  assignBench: (benchIndex: number, cardId: string) => void;
  removeBench: (benchIndex: number) => void;
  swapSlots: (fromSlot: number, toSlot: number) => void;
  autoBestXI: () => void;
  claimMatchRewards: (
    stageId: string,
    won: boolean,
    gems: number,
    trainingData: number
  ) => void;
  addTestGems: (amount?: number) => void;
  toggleDevMode: () => void;
  setSkipImpactTransition: (skip: boolean) => void;
  unlockCard: (cardId: string) => void;
  unlockAllCards: () => void;
  maxCard: (cardId: string) => void;
  adjustCardStars: (cardId: string, delta: number) => void;
  resetSave: () => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, createInitialSave);
  const hydratedRef = useRef(false);
  const [hydrated, setHydrated] = React.useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GameSaveState;
        if (parsed && parsed.ownedCards && Array.isArray(parsed.lineup) && parsed.lineup.length === 11) {
          dispatch({ type: "HYDRATE", payload: parsed });
        }
      }
    } catch {
      // Ignore corrupt storage
    } finally {
      hydratedRef.current = true;
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  const executeScout = (bannerId: BannerId, count: 1 | 10) => {
    const cost = count === 10 ? TEN_PULL_COST : SINGLE_PULL_COST;
    if (!state.devMode && state.gems < cost) return null;

    const result = rollScout(bannerId, count, state.pityCount);
    const seen = new Set<string>(Object.keys(state.ownedCards));
    const starTracker: Record<string, number> = {};
    for (const [id, owned] of Object.entries(state.ownedCards)) {
      starTracker[id] = owned.stars;
    }

    const entries: PullHistoryEntry[] = result.cards.map((card) => {
      const isNew = !seen.has(card.id);
      if (isNew) {
        seen.add(card.id);
        starTracker[card.id] = 0;
        return { card, isNew: true, newStars: 0 };
      } else {
        const nextStars = Math.min(5, (starTracker[card.id] ?? 0) + 1);
        starTracker[card.id] = nextStars;
        return { card, isNew: false, newStars: nextStars };
      }
    });

    dispatch({ type: "APPLY_SCOUT", cost, result });
    return { result, entries };
  };

  const value: GameContextValue = {
    state,
    hydrated,
    executeScout,
    levelUpCard: (cardId, levels = 1) =>
      dispatch({ type: "LEVEL_UP_CARD", cardId, levels }),
    selectTeam: (teamIndex) =>
      dispatch({ type: "SELECT_TEAM", teamIndex }),
    renameTeam: (teamIndex, name) =>
      dispatch({ type: "RENAME_TEAM", teamIndex, name }),
    setFormation: (formation) =>
      dispatch({ type: "SET_FORMATION", formation }),
    assignSlot: (slotIndex, cardId) =>
      dispatch({ type: "ASSIGN_SLOT", slotIndex, cardId }),
    assignBench: (benchIndex, cardId) =>
      dispatch({ type: "ASSIGN_BENCH", benchIndex, cardId }),
    removeBench: (benchIndex) =>
      dispatch({ type: "REMOVE_BENCH", benchIndex }),
    swapSlots: (fromSlot, toSlot) =>
      dispatch({ type: "SWAP_SLOTS", fromSlot, toSlot }),
    autoBestXI: () => dispatch({ type: "AUTO_BEST_XI" }),
    claimMatchRewards: (stageId, won, gems, trainingData) =>
      dispatch({
        type: "CLAIM_MATCH_REWARDS",
        stageId,
        won,
        gems,
        trainingData,
      }),
    addTestGems: (amount = DEFAULT_TESTING_GEMS) =>
      dispatch({ type: "ADD_TEST_GEMS", amount }),
    toggleDevMode: () => dispatch({ type: "TOGGLE_DEV_MODE" }),
    setSkipImpactTransition: (skip) =>
      dispatch({ type: "SET_SKIP_IMPACT_TRANSITION", skip }),
    unlockCard: (cardId) => dispatch({ type: "UNLOCK_CARD", cardId }),
    unlockAllCards: () => dispatch({ type: "UNLOCK_ALL_CARDS" }),
    maxCard: (cardId) => dispatch({ type: "MAX_CARD", cardId }),
    adjustCardStars: (cardId, delta) =>
      dispatch({ type: "ADJUST_CARD_STARS", cardId, delta }),
    resetSave: () => {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore
      }
      dispatch({ type: "RESET_SAVE" });
    },
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGameStore(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error("useGameStore must be used inside <GameProvider>");
  }
  return ctx;
}
