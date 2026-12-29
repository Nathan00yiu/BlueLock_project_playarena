"use client";

import React, { createContext, useContext, useEffect, useReducer, useRef } from "react";
import {
  CARD_BY_ID,
  STARTER_CARD_IDS,
  type CharacterCard,
} from "@/data/characters";
import {
  DEFAULT_STARTER_LINEUP,
  type FormationId,
} from "@/data/formations";
import {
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

const STORAGE_KEY = "bluelock_ego_arena_save_v1";

export interface GameSaveState {
  gems: number;
  trainingData: number;
  pityCount: number;
  ownedCards: Record<string, OwnedCardState>;
  formation: FormationId;
  lineup: string[];
  clearedStages: string[];
  matchesWon: number;
  totalPulls: number;
}

export interface PullHistoryEntry {
  card: CharacterCard;
  isNew: boolean;
  newStars: number;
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
  return {
    gems: 3000, // Welcome bonus: immediate 10x Scout Pull!
    trainingData: 1500,
    pityCount: 0,
    ownedCards,
    formation: "3-4-3",
    lineup: [...DEFAULT_STARTER_LINEUP],
    clearedStages: [],
    matchesWon: 0,
    totalPulls: 0,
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
  | { type: "SET_FORMATION"; formation: FormationId }
  | { type: "ASSIGN_SLOT"; slotIndex: number; cardId: string }
  | { type: "AUTO_BEST_XI" }
  | {
      type: "CLAIM_MATCH_REWARDS";
      stageId: string;
      won: boolean;
      gems: number;
      trainingData: number;
    }
  | { type: "RESET_SAVE" };

function reducer(state: GameSaveState, action: Action): GameSaveState {
  switch (action.type) {
    case "HYDRATE":
      return action.payload;

    case "APPLY_SCOUT": {
      const nextOwned = { ...state.ownedCards };
      let bonusTraining = 0;
      const now = Date.now();

      for (const card of action.result.cards) {
        const existing = nextOwned[card.id];
        if (existing) {
          const nextStars = Math.min(5, existing.stars + 1);
          nextOwned[card.id] = {
            ...existing,
            stars: nextStars,
            copies: existing.copies + 1,
          };
          // Duplicate bonus Training Data
          bonusTraining +=
            card.rarity === "SSR"
              ? 600
              : card.rarity === "SR"
              ? 250
              : card.rarity === "R"
              ? 120
              : 60;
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
        gems: Math.max(0, state.gems - action.cost),
        trainingData: state.trainingData + bonusTraining,
        pityCount: action.result.newPityCount,
        ownedCards: nextOwned,
        totalPulls: state.totalPulls + action.result.cards.length,
      };
    }

    case "LEVEL_UP_CARD": {
      const owned = state.ownedCards[action.cardId];
      const card = CARD_BY_ID[action.cardId];
      if (!owned || !card) return state;

      const maxLvl = getMaxLevel(card);
      const count = action.levels ?? 1;
      let curLvl = owned.level;
      let curTraining = state.trainingData;

      for (let i = 0; i < count; i++) {
        if (curLvl >= maxLvl) break;
        const cost = getUpgradeCost(curLvl);
        if (curTraining < cost) break;
        curTraining -= cost;
        curLvl += 1;
      }

      if (curLvl === owned.level) return state;

      return {
        ...state,
        trainingData: curTraining,
        ownedCards: {
          ...state.ownedCards,
          [action.cardId]: { ...owned, level: curLvl },
        },
      };
    }

    case "SET_FORMATION":
      return { ...state, formation: action.formation };

    case "ASSIGN_SLOT": {
      const incomingCard = CARD_BY_ID[action.cardId];
      if (!incomingCard || !state.ownedCards[action.cardId]) return state;

      const nextLineup = [...state.lineup];
      const previousCardId = nextLineup[action.slotIndex];

      // Prevent duplicate characterKey on pitch: if another slot holds the same character (same or diff rarity), swap!
      const conflictIndex = nextLineup.findIndex((id, idx) => {
        if (idx === action.slotIndex) return false;
        const c = CARD_BY_ID[id];
        return c && c.characterKey === incomingCard.characterKey;
      });

      if (conflictIndex !== -1) {
        if (nextLineup[conflictIndex] === action.cardId) {
          // Exact same card moved -> simple swap
          nextLineup[conflictIndex] = previousCardId;
        } else {
          // Different rarity of same character -> replace conflict with previous slot's card if legal, else fallback facility
          const prevCard = CARD_BY_ID[previousCardId];
          const prevIsSameChar =
            prevCard && prevCard.characterKey === incomingCard.characterKey;
          nextLineup[conflictIndex] = prevIsSameChar
            ? "facility_dfc_n"
            : previousCardId;
        }
      }

      nextLineup[action.slotIndex] = action.cardId;
      return { ...state, lineup: nextLineup };
    }

    case "AUTO_BEST_XI": {
      const bestLineup = buildAutoBestLineup(state.ownedCards, state.formation);
      return { ...state, lineup: bestLineup };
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
  setFormation: (formation: FormationId) => void;
  assignSlot: (slotIndex: number, cardId: string) => void;
  autoBestXI: () => void;
  claimMatchRewards: (
    stageId: string,
    won: boolean,
    gems: number,
    trainingData: number
  ) => void;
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
    if (state.gems < cost) return null;

    const result = rollScout(bannerId, count, state.pityCount);
    // Track new vs duplicate across the batch in order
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
    setFormation: (formation) =>
      dispatch({ type: "SET_FORMATION", formation }),
    assignSlot: (slotIndex, cardId) =>
      dispatch({ type: "ASSIGN_SLOT", slotIndex, cardId }),
    autoBestXI: () => dispatch({ type: "AUTO_BEST_XI" }),
    claimMatchRewards: (stageId, won, gems, trainingData) =>
      dispatch({
        type: "CLAIM_MATCH_REWARDS",
        stageId,
        won,
        gems,
        trainingData,
      }),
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
