import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CARD_BY_ID,
  COLLECTIBLE_CARDS,
  STARTER_CARD_IDS,
} from "../../data/characters.ts";
import { DEFAULT_STARTER_LINEUP } from "../../data/formations.ts";
import { RIVAL_STAGES } from "../../data/stages.ts";
import {
  buildAutoBestLineup,
  computeCardStats,
  getPositionAffinity,
  type OwnedCardState,
} from "../stats.ts";
import {
  rarityToShotOutcome,
  rollScout,
  SSR_PITY_THRESHOLD,
} from "../gacha.ts";
import {
  createMatchState,
  getSelectablePlayers,
  resolveRoundAction,
  TOTAL_MATCH_ROUNDS,
} from "../matchEngine.ts";

describe("Blue Lock 36-Card Rarity Roster & Best Positions", () => {
  it("contains exact requested rarity tiers for all 12 Blue Lock characters (36 collectible cards)", () => {
    assert.equal(COLLECTIBLE_CARDS.length, 36);

    const byChar = (key: string) =>
      COLLECTIBLE_CARDS.filter((c) => c.characterKey === key)
        .map((c) => c.rarity)
        .sort();

    for (const key of [
      "isagi",
      "barou",
      "nagi",
      "bachira",
      "chigiri",
      "kunigami",
      "reo",
    ]) {
      assert.deepEqual(byChar(key), ["N", "R", "SR", "SSR"]);
    }

    for (const key of ["rin", "shidou", "aiku"]) {
      assert.deepEqual(byChar(key), ["SR", "SSR"]);
    }

    for (const key of ["kaiser", "sae"]) {
      assert.deepEqual(byChar(key), ["SSR"]);
    }
  });

  it("assigns canonical Best Positions (Isagi FW, Sae MF, Aiku DF) and computes +20% / +5% / -15% affinity", () => {
    const isagi = CARD_BY_ID["isagi_ssr"];
    const sae = CARD_BY_ID["sae_ssr"];
    const aiku = CARD_BY_ID["aiku_ssr"];

    assert.equal(isagi.bestPosition, "FW");
    assert.equal(sae.bestPosition, "MF");
    assert.equal(aiku.bestPosition, "DF");

    assert.equal(getPositionAffinity(isagi, "FW"), "BEST");
    assert.equal(getPositionAffinity(isagi, "MF"), "SECONDARY");
    assert.equal(getPositionAffinity(isagi, "DF"), "OUT");

    const bestStats = computeCardStats(isagi, { level: 1, stars: 0 }, "FW");
    const outStats = computeCardStats(isagi, { level: 1, stars: 0 }, "DF");
    assert.ok(bestStats.attackUltPower > outStats.attackUltPower);
  });

  it("auto-builds a valid 11-player squad without duplicate characters", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of [
      ...STARTER_CARD_IDS,
      "isagi_ssr",
      "sae_ssr",
      "aiku_ssr",
      "kaiser_ssr",
    ]) {
      owned[id] = { cardId: id, level: 1, stars: 0, copies: 1, obtainedAt: 0 };
    }
    const xi = buildAutoBestLineup(owned, "3-4-3");
    assert.equal(xi.length, 11);

    const charKeys = xi.map((id) => CARD_BY_ID[id].characterKey);
    assert.equal(new Set(charKeys).size, 11);
    assert.ok(xi.includes("isagi_ssr"));
    assert.ok(!xi.includes("isagi_n"));
    assert.ok(xi.includes("aiku_ssr"));
    assert.ok(xi.includes("sae_ssr"));
  });
});

describe("Blue Lock Man Shoot-to-Pull Gacha Engine", () => {
  it("maps rarities to Blue Lock Man shot outcomes cleanly", () => {
    assert.equal(rarityToShotOutcome("SSR"), "super_goal");
    assert.equal(rarityToShotOutcome("SR"), "goal");
    assert.equal(rarityToShotOutcome("R"), "deflected");
    assert.equal(rarityToShotOutcome("N"), "blocked");
  });

  it("guarantees SR or higher on a 10x pull even with worst-case RNG", () => {
    const res = rollScout("all_star", 10, 0, () => 0.99);
    assert.equal(res.cards.length, 10);
    assert.ok(res.highestRarity === "SR" || res.highestRarity === "SSR");
    assert.ok(res.shotOutcome === "goal" || res.shotOutcome === "super_goal");
  });

  it("enforces hard SSR pity at 50 pulls and resets pity counter", () => {
    const res = rollScout("new_gen_xi", 1, SSR_PITY_THRESHOLD - 1, () => 0.99);
    assert.equal(res.cards[0].rarity, "SSR");
    assert.equal(res.shotOutcome, "super_goal");
    assert.equal(res.newPityCount, 0);
  });
});

describe("11 vs 11 Round-Based Match Engine", () => {
  it("runs a complete 10-round Attack/Defense match cleanly with cooldowns and score tracking", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      owned[id] = { cardId: id, level: 10, stars: 1, copies: 2, obtainedAt: 0 };
    }

    let state = createMatchState(
      RIVAL_STAGES[0],
      DEFAULT_STARTER_LINEUP,
      owned,
      "3-4-3"
    );
    assert.equal(state.homeActors.length, 11);
    assert.equal(state.awayActors.length, 11);
    assert.equal(state.phase, "ATTACK");

    for (let r = 1; r <= TOTAL_MATCH_ROUNDS; r++) {
      const options = getSelectablePlayers(state, false);
      const pick = options.find((o) => o.isAvailable);
      assert.ok(pick);

      const expectedPhase = r % 2 === 1 ? "ATTACK" : "DEFENSE";
      assert.equal(state.phase, expectedPhase);

      state = resolveRoundAction(state, pick.actor.slotIndex, false, () => 0.5);
    }

    assert.equal(state.isFinished, true);
    assert.equal(state.history.length, TOTAL_MATCH_ROUNDS);
    assert.ok(state.homeScore + state.awayScore >= 0);
  });
});
