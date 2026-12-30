import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CARD_BY_ID,
  CHARACTER_ULT_PANELS,
  COLLECTIBLE_CARDS,
  findComboSynergy,
  getCharacterUltPanel,
  hasAttackUlt,
  hasDefenseUlt,
  pickRandomUltPanel,
  STARTER_CARD_IDS,
} from "../../data/characters.ts";
import { DEFAULT_STARTER_LINEUP } from "../../data/formations.ts";
import { RIVAL_STAGES } from "../../data/stages.ts";
import { STORY_CHAPTERS } from "../../data/story.ts";
import {
  buildAutoBestLineup,
  computeCardStats,
  getPositionAffinity,
  GK_BEST_AFFINITY_MULTIPLIER,
  GK_OUT_AFFINITY_MULTIPLIER,
  STAT_CAP,
  type OwnedCardState,
} from "../stats.ts";
import {
  getBannerDropRates,
  rarityToShotOutcome,
  rollScout,
  SCOUT_BANNERS,
  SSR_PITY_THRESHOLD,
  type BannerId,
} from "../gacha.ts";
import {
  applyHalftimeSubstitution,
  chooseSmartAutoPassTarget,
  computeSoftClashWinChance,
  createMatchState,
  evaluateDribbleThreat,
  evaluateHomeDefenderProximity,
  evaluatePassTarget,
  evaluateSelection,
  getAttackTimeCost,
  getAvailableUltsForActor,
  getAwayPaShotInfo,
  getDefenseComboMultiplier,
  getPaShotInfo,
  getSelectablePlayers,
  getStrikerPaShotMult,
  getUltsRemaining,
  pickAwayThreat,
  HALF_TIME_MINUTE,
  isUltAvailableThisHalf,
  MATCH_MINUTES,
  MAX_CHAIN_ULTS,
  OUTSIDE_PA_SHOT_MULT,
  PASS_DRIBBLE_MINUTES,
  pickLooseBallRecipient,
  ST_INSIDE_PA_MULT,
  resolveDribbleAction,
  resolvePassAction,
  resolveRoundAction,
  resolveTacticalDefense,
  resolveTacticalDribble,
  resolveTacticalPass,
  resolveTacticalShoot,
  resumeSecondHalf,
} from "../matchEngine.ts";
import {
  computeDeoverlappedPositions,
  createPitchFxState,
  stepPitchFx,
  triggerShotFx,
} from "../pitchMotion.ts";
import { FORMATIONS } from "../../data/formations.ts";
import { withBasePath } from "../../lib/assetPath.ts";

describe("Blue Lock 87-Card Rarity Roster & Best Positions", () => {
  it("contains exact requested rarity tiers for all 41 Blue Lock characters (87 collectible cards)", () => {
    assert.equal(COLLECTIBLE_CARDS.length, 87);

    const byChar = (key: string) =>
      COLLECTIBLE_CARDS.filter((c) => c.characterKey === key)
        .map((c) => c.rarity)
        .sort();

    assert.deepEqual(byChar("isagi"), ["N", "R", "SR", "SSR", "UR"]);

    for (const key of [
      "barou",
      "nagi",
      "bachira",
      "chigiri",
      "kunigami",
      "reo",
      "gagamaru",
      "niko",
    ]) {
      assert.deepEqual(byChar(key), ["N", "R", "SR", "SSR"]);
    }

    for (const key of ["raichi", "tsurugi"]) {
      assert.deepEqual(byChar(key), ["N", "R", "SR"]);
    }

    for (const key of ["igarashi", "kuon"]) {
      assert.deepEqual(byChar(key), ["N", "R"]);
    }

    assert.deepEqual(byChar("naruhaya"), ["N"]);

    for (const key of ["tokimitsu", "nanase"]) {
      assert.deepEqual(byChar(key), ["R", "SR"]);
    }

    for (const key of ["kiyora", "sendou"]) {
      assert.deepEqual(byChar(key), ["SR"]);
    }

    for (const key of [
      "rin",
      "shidou",
      "aiku",
      "aryu",
      "kurona",
      "otoya",
      "yukimiya",
      "karasu",
      "hiori",
    ]) {
      assert.deepEqual(byChar(key), ["SR", "SSR"]);
    }

    for (const key of ["ness", "agi", "onazi", "charles"]) {
      assert.deepEqual(byChar(key), ["SSR"]);
    }

    for (const key of [
      "kaiser",
      "sae",
      "loki",
      "lavinho",
      "chris_prince",
      "snuffy",
      "lorenzo",
      "hugo",
      "bunny",
      "noa",
      "teddy",
    ]) {
      assert.deepEqual(byChar(key), ["UR"]);
    }

    // Verify N/R/SR cards have 1 Ult, while SSR/UR cards have 2 Ults (SHOOT / PASS / DRIBBLE / DEFENSE)
    for (const card of COLLECTIBLE_CARDS) {
      if (card.rarity === "SSR" || card.rarity === "UR") {
        assert.equal(card.ults.length, 2, `${card.id} (${card.rarity}) should have 2 Ults`);
      } else {
        assert.equal(card.ults.length, 1, `${card.id} (${card.rarity}) should have 1 Ult`);
      }
    }
    assert.equal(CARD_BY_ID["sae_ur"].ults.some((u) => u.category === "PASS"), true);
    assert.equal(CARD_BY_ID["isagi_ur"].ults.some((u) => u.category === "PASS"), true);
    assert.equal(CARD_BY_ID["isagi_ur"].ults.some((u) => u.category === "SHOOT"), true);
    assert.equal(CARD_BY_ID["kaiser_ur"].ults.every((u) => u.category === "SHOOT"), true);
    assert.equal(CARD_BY_ID["rin_ssr"].ults.some((u) => u.category === "DRIBBLE"), true);
    assert.equal(CARD_BY_ID["rin_ssr"].ults.some((u) => u.category === "SHOOT"), true);
    assert.equal(CARD_BY_ID["karasu_ssr"].ults.some((u) => u.category === "DEFENSE"), true);

    // Verify Isagi Gamble UR uses its dedicated ult panel set
    const isagiUr = CARD_BY_ID["isagi_ur"];
    assert.ok(isagiUr);
    assert.ok(pickRandomUltPanel(isagiUr).includes("/isagi_gamble/"));
  });

  it("assigns canonical Best Positions (Isagi FW, Sae MF, Aiku DF) and computes +20% / +5% / -15% affinity", () => {
    const isagi = CARD_BY_ID["isagi_ssr"];
    const sae = CARD_BY_ID["sae_ur"];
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
      "sae_ur",
      "aiku_ssr",
      "kaiser_ur",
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
    assert.ok(xi.includes("sae_ur"));

    // GK specialist rule: +150% (2.5x) bonus for true GKs & -50% (0.5x) for non-GKs;
    // even with a maxed Lv.60 ★5 UR defender (Don Lorenzo), Auto Best XI MUST keep a real GK in goal!
    const ownedWithMaxLorenzo: Record<string, OwnedCardState> = {
      ...owned,
      lorenzo_ur: { cardId: "lorenzo_ur", level: 60, stars: 5, copies: 6, obtainedAt: 0 },
    };
    const xiWithLorenzo = buildAutoBestLineup(ownedWithMaxLorenzo, "3-4-3");
    assert.equal(CARD_BY_ID[xiWithLorenzo[0]].bestPosition, "GK");

    const gkInGoal = computeCardStats(CARD_BY_ID["gagamaru_ssr"], { level: 1, stars: 0 }, "GK");
    const nonGkInGoal = computeCardStats(CARD_BY_ID["lorenzo_ur"], { level: 1, stars: 0 }, "GK");
    assert.equal(gkInGoal.affinityMultiplier, GK_BEST_AFFINITY_MULTIPLIER);
    assert.equal(nonGkInGoal.affinityMultiplier, GK_OUT_AFFINITY_MULTIPLIER);
    assert.ok(gkInGoal.defenseUltPower > nonGkInGoal.defenseUltPower * 2);
  });

  it("caps stats and OVR at 110 so base URs stay well below cap and maxed URs preserve distinct stat profiles", () => {
    assert.equal(STAT_CAP, 110);

    const kaiser = CARD_BY_ID["kaiser_ur"];
    const baseKaiser = computeCardStats(kaiser, { level: 1, stars: 0 }, "FW");
    const maxKaiser = computeCardStats(kaiser, { level: 60, stars: 5 }, "FW");

    assert.ok(baseKaiser.ovr < 96, `Base Kaiser OVR too high: ${baseKaiser.ovr}`);
    assert.ok(baseKaiser.stats.sho < 100, `Base Kaiser SHO too high: ${baseKaiser.stats.sho}`);
    assert.equal(maxKaiser.stats.sho, 110);
    assert.ok(maxKaiser.stats.def < 100, `Secondary DEF should stay differentiated: ${maxKaiser.stats.def}`);
    assert.ok(maxKaiser.ovr <= 110 && maxKaiser.ovr >= 106);

    // Non-SSR/UR cards should never hit the 110 stat cap even when fully maxed
    const isagiSr = CARD_BY_ID["isagi_sr"];
    const maxIsagiSr = computeCardStats(isagiSr, { level: 1, stars: 5 }, "FW");
    assert.ok(Math.max(...Object.values(maxIsagiSr.stats)) < 110);
    assert.ok(maxIsagiSr.ovr < maxKaiser.ovr);

    // No level-up progression: changing `level` alone has zero effect; only Limit Break `stars` (duplicate pulls) raises power!
    const kaiserLvl1 = computeCardStats(kaiser, { level: 1, stars: 2 }, "FW");
    const kaiserLvl60 = computeCardStats(kaiser, { level: 60, stars: 2 }, "FW");
    assert.deepEqual(kaiserLvl1.stats, kaiserLvl60.stats);
    assert.equal(kaiserLvl1.attackUltPower, kaiserLvl60.attackUltPower);

    const kaiserStar3 = computeCardStats(kaiser, { level: 1, stars: 3 }, "FW");
    assert.ok(kaiserStar3.attackUltPower > kaiserLvl1.attackUltPower);
  });

  it("assigns unique per-card colored portrait cutouts to all 87 collectible cards and avoids duplicate named rivals in stages", () => {
    const seenCutouts = new Set<string>();
    for (const card of COLLECTIBLE_CARDS) {
      assert.equal(
        card.cutoutImage,
        `/panels/optimized/cards/${card.id}.webp`
      );
      assert.ok(
        !seenCutouts.has(card.cutoutImage!),
        `Duplicate cutout image found for ${card.id}`
      );
      seenCutouts.add(card.cutoutImage!);
    }
    assert.equal(seenCutouts.size, 87);

    for (const stage of RIVAL_STAGES) {
      assert.equal(stage.opponentLineup.length, 11);
      const namedKeys = stage.opponentLineup
        .map((id) => CARD_BY_ID[id])
        .filter((c) => c && !c.isStarterFacility)
        .map((c) => c.characterKey);
      assert.equal(
        new Set(namedKeys).size,
        namedKeys.length,
        `Stage ${stage.id} should not field duplicate named Blue Lock players`
      );
    }
  });
});

describe("Blue Lock Man Shoot-to-Pull Gacha Engine", () => {
  it("maps rarities to Blue Lock Man shot outcomes cleanly", () => {
    assert.equal(rarityToShotOutcome("UR"), "super_goal");
    assert.equal(rarityToShotOutcome("SSR"), "super_goal");
    assert.equal(rarityToShotOutcome("SR"), "goal");
    assert.equal(rarityToShotOutcome("R"), "deflected");
    assert.equal(rarityToShotOutcome("N"), "blocked");
  });

  it("guarantees SR or higher on a 10x pull even with worst-case RNG", () => {
    const res = rollScout("all_star", 10, 0, () => 0.99);
    assert.equal(res.cards.length, 10);
    assert.ok(
      res.highestRarity === "SR" ||
        res.highestRarity === "SSR" ||
        res.highestRarity === "UR"
    );
    assert.ok(res.shotOutcome === "goal" || res.shotOutcome === "super_goal");
  });

  it("enforces hard SSR/UR pity at 50 pulls and resets pity counter", () => {
    const res = rollScout("new_gen_xi", 1, SSR_PITY_THRESHOLD - 1, () => 0.99);
    assert.ok(res.cards[0].rarity === "SSR" || res.cards[0].rarity === "UR");
    assert.equal(res.shotOutcome, "super_goal");
    assert.equal(res.newPityCount, 0);
  });

  it("computes exact per-character banner drop percentages summing to 100% with featured rate-up boost", () => {
    for (const bannerId of Object.keys(SCOUT_BANNERS) as BannerId[]) {
      const groups = getBannerDropRates(bannerId);
      const stdTotal = groups.reduce(
        (s, g) => s + g.entries.reduce((es, e) => es + e.standardPct, 0),
        0
      );
      const srPlusTotal = groups.reduce(
        (s, g) => s + g.entries.reduce((es, e) => es + e.srPlusPct, 0),
        0
      );
      const pityTotal = groups.reduce(
        (s, g) => s + g.entries.reduce((es, e) => es + e.pityPct, 0),
        0
      );
      assert.ok(Math.abs(stdTotal - 100) < 1e-6);
      assert.ok(Math.abs(srPlusTotal - 100) < 1e-6);
      assert.ok(Math.abs(pityTotal - 100) < 1e-6);
    }

    // Verify Single Pick-Up Isagi (UR) strictly outranks non-featured URs on isagi_gamble_up
    const isagiBanner = getBannerDropRates("isagi_gamble_up");
    const urEntries = isagiBanner.find((g) => g.rarity === "UR")!.entries;
    assert.equal(urEntries[0].card.id, "isagi_ur");
    assert.equal(urEntries[0].isFeatured, true);
    assert.ok(urEntries[0].standardPct > urEntries[1].standardPct * 5);
  });
});

describe("90-Minute 11 vs 11 Football Match Engine", () => {
  it("randomly picks kickoff side (ATTACK or DEFENSE) and runs 0' -> 45' HT -> 90' FT with halftime substitutions", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of [...STARTER_CARD_IDS, "shidou_ssr", "sae_ur", "rin_ssr", "aiku_ssr", "kaiser_ur", "isagi_ssr"]) {
      owned[id] = { cardId: id, level: 10, stars: 1, copies: 2, obtainedAt: 0 };
    }
    // Includes 5 unique backup characters not in DEFAULT_STARTER_LINEUP
    const bench = ["shidou_ssr", "sae_ur", "rin_ssr", "aiku_ssr", "kaiser_ur"];

    // Deterministic coin-flip checks
    const startAtk = createMatchState(RIVAL_STAGES[0], DEFAULT_STARTER_LINEUP, owned, "3-4-3", bench, () => 0.1);
    assert.equal(startAtk.phase, "ATTACK");
    assert.equal(startAtk.kickoffSide, "HOME");
    assert.equal(startAtk.minute, 0);
    assert.equal(startAtk.half, 1);
    assert.equal(startAtk.benchActors.length, 5);

    // Duplicate characterKey already in lineup (isagi_ssr vs isagi_n) is filtered out cleanly
    const dupCheck = createMatchState(RIVAL_STAGES[0], DEFAULT_STARTER_LINEUP, owned, "3-4-3", ["isagi_ssr", "sae_ur"], () => 0.1);
    assert.equal(dupCheck.benchActors.length, 1);
    assert.equal(dupCheck.benchActors[0].card.id, "sae_ur");

    const startDef = createMatchState(RIVAL_STAGES[0], DEFAULT_STARTER_LINEUP, owned, "3-4-3", bench, () => 0.9);
    assert.equal(startDef.phase, "DEFENSE");
    assert.equal(startDef.kickoffSide, "AWAY");
    assert.ok(startDef.incomingThreat);
    assert.ok([3, 8, 11, 14].includes(startDef.incomingThreat!.timeCost));

    // Play full 1st half -> enters Added Time at 45', then halftime pause after added time finishes!
    let state = startAtk;
    let sawFirstHalfAddedTime = false;
    let guard = 0;
    while (!state.isHalftime && !state.isFinished && guard < 60) {
      const options = getSelectablePlayers(state, false);
      state = resolveRoundAction(state, options[0].actor.slotIndex, false, () => 0.5);
      if (state.addedTimeJustAnnounced?.half === 1) sawFirstHalfAddedTime = true;
      guard += 1;
    }

    assert.equal(sawFirstHalfAddedTime, true, "Crossing 45' must announce 1st-half Added Time!");
    assert.equal(state.isHalftime, true);
    assert.equal(state.minute, HALF_TIME_MINUTE);
    assert.equal(state.half, 1);

    // Substitute a backup bench player into pitch slot 9 without duplicate characterKey
    const subCardId = state.benchActors[0].card.id;
    state = applyHalftimeSubstitution(state, 9, 0, owned);
    assert.equal(state.subsUsed, 1);
    assert.equal(state.homeActors[9].card.id, subCardId);
    const pitchCharKeys = state.homeActors.map((a) => a.card.characterKey);
    assert.equal(new Set(pitchCharKeys).size, 11);

    // Resume 2nd half -> kickoff swaps to AWAY (DEFENSE) and resets Added Time
    state = resumeSecondHalf(state, () => 0.5);
    assert.equal(state.isHalftime, false);
    assert.equal(state.inAddedTime, false);
    assert.equal(state.half, 2);
    assert.equal(state.phase, "DEFENSE");

    // Play out 2nd half -> enters Added Time at 90', then full time!
    let sawSecondHalfAddedTime = false;
    guard = 0;
    while (!state.isFinished && guard < 60) {
      const options = getSelectablePlayers(state, false);
      state = resolveRoundAction(state, options[0].actor.slotIndex, false, () => 0.5);
      if (state.addedTimeJustAnnounced?.half === 2) sawSecondHalfAddedTime = true;
      guard += 1;
    }

    assert.equal(sawSecondHalfAddedTime, true, "Crossing 90' must announce 2nd-half Added Time!");

    assert.equal(state.isFinished, true);
    assert.equal(state.minute, MATCH_MINUTES);
    assert.equal(state.goalEvents.length, state.homeScore + state.awayScore);
    for (const ev of state.goalEvents) {
      assert.ok(ev.minute >= 0 && ev.minute <= 90);
      assert.ok(ev.scorerName.length > 0);
    }
  });

  it("starts at center (50,50), enforces PA distance scoring, defender-proximity passing, Dribble Ult to PA, and 3-Ult sequential chains (Sae -> Isagi -> Rin)", () => {
    assert.equal(getAttackTimeCost(1), 8);
    assert.equal(getAttackTimeCost(2), 11);
    assert.equal(getAttackTimeCost(3), 14);
    assert.equal(PASS_DRIBBLE_MINUTES, 3);
    assert.equal(MAX_CHAIN_ULTS, 3);

    // 1. PA Distance scoring physics: inside PA >> midfield >> own half + ST inside PA ×2.0!
    const insidePa = getPaShotInfo(88, 50);
    const edgePa = getPaShotInfo(74, 50);
    const midfield = getPaShotInfo(52, 50);
    const ownHalf = getPaShotInfo(24, 50);
    assert.equal(insidePa.zone, "INSIDE_PA");
    assert.equal(insidePa.isNearPa, true);
    assert.equal(ownHalf.zone, "OWN_HALF");
    assert.equal(ownHalf.isNearPa, false);
    assert.ok(insidePa.distanceMult >= 1.05);
    assert.ok(insidePa.distanceMult > edgePa.distanceMult);
    assert.ok(edgePa.distanceMult > midfield.distanceMult);
    assert.ok(ownHalf.distanceMult <= 0.25);
    assert.equal(ST_INSIDE_PA_MULT, 2.0);
    assert.equal(OUTSIDE_PA_SHOT_MULT, 0.8);
    assert.equal(getStrikerPaShotMult({ slotLabel: "ST", role: "FW" }, insidePa), 2.0);
    assert.equal(getStrikerPaShotMult({ slotLabel: "LST", role: "FW" }, insidePa), 2.0);
    assert.equal(getStrikerPaShotMult({ slotLabel: "ST", role: "FW" }, edgePa), 0.8);
    assert.equal(getStrikerPaShotMult({ slotLabel: "ST", role: "FW" }, midfield), 0.8);
    assert.equal(getStrikerPaShotMult({ slotLabel: "LCM", role: "MF" }, insidePa), 1.0);

    const lineup = Array(11).fill("facility_dfc_n");
    lineup[0] = "aiku_ssr";
    lineup[5] = "sae_ur";     // PASS + SHOOT
    lineup[8] = "isagi_ur";   // SHOOT + PASS
    lineup[9] = "rin_ssr";    // SHOOT + DRIBBLE
    const owned: Record<string, OwnedCardState> = {
      aiku_ssr: { cardId: "aiku_ssr", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      sae_ur: { cardId: "sae_ur", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      isagi_ur: { cardId: "isagi_ur", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      rin_ssr: { cardId: "rin_ssr", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      facility_dfc_n: { cardId: "facility_dfc_n", level: 1, stars: 0, copies: 1, obtainedAt: 0 },
    };

    // Ball starts at center circle (50, 50)
    let state = createMatchState(RIVAL_STAGES[0], lineup, owned, "3-4-3", [], () => 0.1);
    assert.equal(state.phase, "ATTACK");
    assert.equal(state.ballX, 50);
    assert.equal(state.ballY, 50);
    assert.equal(state.ballCarrierSlot, 5); // Sae (highest PAS MF) kicks off at center!

    // 2. Shooting from own half is nearly impossible even for a strong striker
    const farState: typeof state = {
      ...state,
      isKickoffPass: false,
      ballCarrierSlot: 9,
      homeActors: state.homeActors.map((a) =>
        a.slotIndex === 9 ? { ...a, pitchX: 20, pitchY: 50 } : a
      ),
    };
    const farShot = resolveTacticalShoot(farState, null, false, () => 0.5);
    assert.notEqual(farShot.lastResolution?.outcome, "HOME_GOAL");

    // Disable mandatory kickoff flag for mid-match passing & 3-Ult chain assertions below
    state = { ...state, isKickoffPass: false };

    // 3. Distance-decay & high-DEF receiver marking passing evaluation:
    // - Longer pass distance lowers completion %
    // - High-DEF defenders standing near receiver drop pass success rate sharply!
    const evalIsagi = evaluatePassTarget(state, 8);
    assert.ok(evalIsagi);
    assert.ok(evalIsagi.ultSuccessPct >= evalIsagi.normalSuccessPct);

    const shortOpenState: typeof state = {
      ...state,
      ballCarrierSlot: 5,
      homeActors: state.homeActors.map((a) =>
        a.slotIndex === 5
          ? { ...a, pitchX: 40, pitchY: 50 }
          : a.slotIndex === 8
          ? { ...a, pitchX: 54, pitchY: 50 }
          : a.slotIndex === 9
          ? { ...a, pitchX: 88, pitchY: 50 }
          : a
      ),
      awayActors: state.awayActors.map((a) => ({ ...a, pitchX: 92, pitchY: 10 })),
    };
    const shortOpenEval = evaluatePassTarget(shortOpenState, 8)!;
    const longOpenEval = evaluatePassTarget(shortOpenState, 9)!;
    assert.ok(
      shortOpenEval.normalSuccessPct > longOpenEval.normalSuccessPct + 15,
      `Longer pass must have lower success % (short=${shortOpenEval.normalSuccessPct}% vs long=${longOpenEval.normalSuccessPct}%)`
    );

    // Put a high-DEF rival right next to receiver slot 8 -> success % drops sharply!
    const guardedShortState: typeof state = {
      ...shortOpenState,
      awayActors: shortOpenState.awayActors.map((a, idx) =>
        idx === 1
          ? {
              ...a,
              pitchX: 55,
              pitchY: 51,
              computed: {
                ...a.computed,
                baseDefensePower: 120,
                stats: { ...a.computed.stats, def: 105 },
              },
            }
          : a
      ),
    };
    const guardedShortEval = evaluatePassTarget(guardedShortState, 8)!;
    assert.ok(
      guardedShortEval.normalSuccessPct < shortOpenEval.normalSuccessPct - 15,
      `High-DEF marker near receiver must drop pass success % (open=${shortOpenEval.normalSuccessPct}% vs guarded=${guardedShortEval.normalSuccessPct}%)`
    );

    // 4. 3-ULT SEQUENTIAL CHAIN: Sae PASS ULT (3') -> Isagi PASS ULT (3') -> Rin SHOOT ULT (8') = 14'!
    const saePassUlt = getAvailableUltsForActor(state, state.homeActors[5], ["PASS"])[0];
    assert.ok(saePassUlt, "Sae UR must have a PASS Ult");
    state = resolveTacticalPass(state, 8, saePassUlt.id, false, () => 0.5);
    assert.equal(state.phase, "ATTACK");
    assert.equal(state.ballCarrierSlot, 8);
    assert.equal(state.activeChain?.steps.length, 1);
    assert.equal(state.minute, 3); // Pass Ult = 3'!
    assert.equal(isUltAvailableThisHalf(state, "HOME", 5, saePassUlt.id), false);

    // Step 2: Isagi immediately chains his PASS ULT to Rin!
    const isagiPassUlt = getAvailableUltsForActor(state, state.homeActors[8], ["PASS"])[0];
    assert.ok(isagiPassUlt, "Isagi UR must have a PASS Ult");
    state = resolveTacticalPass(state, 9, isagiPassUlt.id, false, () => 0.5);
    assert.equal(state.phase, "ATTACK");
    assert.equal(state.ballCarrierSlot, 9);
    assert.equal(state.activeChain?.steps.length, 2);
    assert.equal(state.minute, 6); // 3' + 3'

    // Step 3: Rin inside/near PA fires his SHOOT ULT to complete the 3-Ult chain!
    const rinShootUlt = getAvailableUltsForActor(state, state.homeActors[9], ["SHOOT"])[0];
    assert.ok(rinShootUlt, "Rin SSR must have a SHOOT Ult");
    state = resolveTacticalShoot(state, rinShootUlt.id, false, () => 0.5);
    assert.equal(state.minute, 14); // 3' + 3' + 8' = 14'
    assert.equal(state.activeChain, null);
    assert.equal(state.lastResolution?.outcome, "HOME_GOAL");
    assert.equal(state.lastResolution?.scorerShortName, "RIN");
    assert.equal(state.lastResolution?.ultParticipants.length, 3);
    assert.ok(state.lastResolution?.ultVsClash, "Rival Defense Ult triggers ULT vs ULT clash window!");
    assert.equal(state.lastResolution?.ultVsClash?.winner, "HOME");
  });

  it("supports Dribble Ult surging in front of PA, Ult-vs-Ult Defense clash, and once-per-half per-Ult limit resetting at Halftime", () => {
    const lineup = Array(11).fill("facility_dfc_n");
    lineup[0] = "aiku_ssr";   // 2 Defense Ults
    lineup[5] = "sae_ur";     // PASS + SHOOT
    lineup[9] = "rin_ssr";    // SHOOT + DRIBBLE
    lineup[10] = "isagi_ssr"; // SHOOT + PASS
    const owned: Record<string, OwnedCardState> = {
      aiku_ssr: { cardId: "aiku_ssr", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      sae_ur: { cardId: "sae_ur", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      rin_ssr: { cardId: "rin_ssr", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      isagi_ssr: { cardId: "isagi_ssr", level: 25, stars: 2, copies: 3, obtainedAt: 0 },
      facility_dfc_n: { cardId: "facility_dfc_n", level: 1, stars: 0, copies: 1, obtainedAt: 0 },
    };

    let state = createMatchState(RIVAL_STAGES[0], lineup, owned, "3-4-3", [], () => 0.1);
    const initialRemaining = getUltsRemaining(state);
    assert.ok(initialRemaining >= 8);
    // Clear kickoff pass flag to test mid-match Dribble Ults & Defense clashes
    state = { ...state, isKickoffPass: false };

    // 1. Realistic Dribble Ult distance:
    // - From own defensive third (x=20), Dribble Ult advances to midfield (x=52) — does NOT teleport straight to PA!
    const deepDribbleState: typeof state = {
      ...state,
      ballCarrierSlot: 9,
      homeActors: state.homeActors.map((a) =>
        a.slotIndex === 9 ? { ...a, pitchX: 20, pitchY: 50 } : a
      ),
    };
    const rinDribbleUlt = getAvailableUltsForActor(state, state.homeActors[9], ["DRIBBLE"])[0];
    assert.ok(rinDribbleUlt);
    const afterDeepDribble = resolveTacticalDribble(deepDribbleState, rinDribbleUlt.id, false, () => 0.5);
    assert.equal(afterDeepDribble.phase, "ATTACK");
    assert.ok(
      afterDeepDribble.homeActors[9].pitchX >= 48 && afterDeepDribble.homeActors[9].pitchX <= 58,
      `Dribble Ult from own box should reach midfield (not teleport to PA), got x=${afterDeepDribble.homeActors[9].pitchX}`
    );

    // Nearby high-DEF stopper with Defense Ult blocks/steals a Normal Dribble!
    const eliteDefStopper = CARD_BY_ID["aiku_ssr"];
    const dangerousDribbleState: typeof state = {
      ...state,
      phase: "ATTACK",
      ballCarrierSlot: 9,
      homeActors: state.homeActors.map((a) =>
        a.slotIndex === 9 ? { ...a, pitchX: 52, pitchY: 50 } : a
      ),
      awayActors: state.awayActors.map((a, idx) =>
        idx === 1
          ? {
              ...a,
              card: eliteDefStopper,
              pitchX: 56,
              pitchY: 50,
              computed: {
                ...a.computed,
                baseDefensePower: 150,
                defenseUltPower: 260,
                stats: { ...a.computed.stats, def: 108, phy: 102 },
              },
            }
          : a
      ),
    };
    const dribThreat = evaluateDribbleThreat(dangerousDribbleState)!;
    assert.ok(dribThreat.ultDefenseSkill, "Nearby Aiku with Defense Ult must threaten dribble!");
    assert.ok(dribThreat.normalSuccessPct < 55, `Expected low dribble % vs elite marker, got ${dribThreat.normalSuccessPct}%`);
    const blockedDrib = resolveTacticalDribble(dangerousDribbleState, null, false, () => 0.5);
    assert.equal(blockedDrib.lastResolution?.outcome, "DRIBBLE_FAIL");
    assert.equal(blockedDrib.phase, "DEFENSE");
    assert.ok(blockedDrib.lastResolution?.rivalUltShowcase?.isUlt, "Rival Defense Ult should cut in when stealing normal dribble!");

    // - From midfield (x=52) against open defenders, Dribble Ult reaches straight into the PA (x >= 84) & all 22 players move dynamically!
    state = {
      ...state,
      ballCarrierSlot: 9,
      homeActors: state.homeActors.map((a) =>
        a.slotIndex === 9 ? { ...a, pitchX: 52, pitchY: 50 } : a
      ),
    };
    const prevSaeX = state.homeActors[5].pitchX;
    const closestAwayBefore = state.awayActors
      .filter((a) => a.role !== "GK")
      .sort((a, b) => Math.hypot(a.pitchX - 84, a.pitchY - 50) - Math.hypot(b.pitchX - 84, b.pitchY - 50))[0];
    const distAwayBefore = Math.hypot(closestAwayBefore.pitchX - 84, closestAwayBefore.pitchY - 50);

    state = resolveTacticalDribble(state, rinDribbleUlt.id, false, () => 0.5);
    assert.equal(state.phase, "ATTACK");
    assert.equal(state.minute, 3); // Dribble Ult = 3'!
    assert.ok(state.homeActors[9].pitchX >= 84, `Expected Rin near PA, got x=${state.homeActors[9].pitchX}`);
    assert.ok(state.homeActors[5].pitchX > prevSaeX, "Attacking teammates should move forward after dribble!");
    const closestAwayAfter = state.awayActors[closestAwayBefore.slotIndex];
    const distAwayAfter = Math.hypot(closestAwayAfter.pitchX - state.ballX, closestAwayAfter.pitchY - state.ballY);
    assert.ok(
      distAwayAfter <= distAwayBefore,
      "Nearby defenders should close down the ball after dribble!"
    );
    assert.equal(state.activeChain?.steps.length, 1);

    // Added Time ends strictly once extra time runs out:
    // +6' added time: Pass at 90+0' -> 90+3' (still playing!), next action -> 90+6' (match ends cleanly!)
    const addedTimeState: typeof state = {
      ...state,
      half: 2,
      minute: 90,
      inAddedTime: true,
      addedTimeMinutes: 6,
      addedTimeElapsed: 0,
      phase: "ATTACK",
      ballCarrierSlot: 5,
    };
    const afterFirstStoppagePlay = resolveTacticalPass(addedTimeState, 9, null, false, () => 0.01);
    assert.equal(afterFirstStoppagePlay.addedTimeElapsed, 3);
    assert.equal(afterFirstStoppagePlay.isFinished, false, "Match continues while added time remains!");
    const afterAddedTimeEnds = resolveTacticalPass(afterFirstStoppagePlay, 8, null, false, () => 0.01);
    assert.equal(afterAddedTimeEnds.addedTimeElapsed, 6);
    assert.equal(afterAddedTimeEnds.isFinished, true, "Match ends cleanly once added time finishes!");

    // Rin's Dribble Ult is now used once this half, while Rin's 2nd Ult (SHOOT) is STILL available!
    assert.equal(isUltAvailableThisHalf(state, "HOME", 9, rinDribbleUlt.id), false);
    const rinShootUlt = getAvailableUltsForActor(state, state.homeActors[9], ["SHOOT"])[0];
    assert.ok(rinShootUlt, "2nd Ult on SSR should still be available after using 1st Ult!");

    // Fire Rin's 2nd Ult (SHOOT) right from the PA -> scores & transitions to DEFENSE!
    state = resolveTacticalShoot(state, rinShootUlt.id, false, () => 0.5);
    assert.equal(isUltAvailableThisHalf(state, "HOME", 9, rinShootUlt.id), false);
    assert.equal(getAvailableUltsForActor(state, state.homeActors[9]).length, 0);
    assert.equal(state.phase, "DEFENSE");

    // 2. Rival PA Build-Up & Nearby Home Defender Press:
    // After Home scores, Rival kicks off at center (50, 50) -> must PASS or DRIBBLE toward Home's PA (x <= 32) first!
    assert.equal(state.ballX, 50);
    assert.equal(state.ballY, 50);
    assert.ok(state.incomingThreat);
    assert.notEqual(
      state.incomingThreat!.intent,
      "SHOOT",
      "Rival must build up via PASS/DRIBBLE from center instead of shooting from midfield!"
    );
    assert.ok(
      state.incomingThreat!.nearbyHomeDefenders.length > 0,
      "Nearby Home defenders around the ball must be identified to press & intercept!"
    );

    // Mirrored Away PA scoring physics
    assert.equal(getAwayPaShotInfo(12, 50).zone, "INSIDE_PA");
    assert.ok(getAwayPaShotInfo(12, 50).distanceMult >= 1.05);
    assert.equal(getAwayPaShotInfo(55, 50).zone, "OWN_HALF");
    assert.ok(getAwayPaShotInfo(55, 50).distanceMult <= 0.25);

    // Nearby Home defenders get +20% / +10% proximity bonus while far-away players take -24%!
    const prox = evaluateHomeDefenderProximity(state.homeActors, 50, 50, "PASS", 26, 48);
    const nearCount = Object.values(prox).filter((p) => p.isNearBall).length;
    assert.ok(nearCount >= 2, "At least 2 nearby Home defenders should press the ball/lane");

    // On DEFENSE against a Rival inside Home's PA with a Shoot Ult -> Aiku Defense Ult triggers DEFENSE_VS_SHOOT clash!
    const rivalCarrierSlot = state.awayBallCarrierSlot;
    const rivalInsidePa: typeof state = {
      ...state,
      awayActors: state.awayActors.map((a) =>
        a.slotIndex === rivalCarrierSlot ? { ...a, pitchX: 14, pitchY: 50 } : a
      ),
      incomingThreat: {
        ...state.incomingThreat!,
        intent: "SHOOT",
        isKickoffPass: false,
        targetSlot: null,
        targetShortName: null,
        targetX: 4,
        targetY: 50,
        paInfo: getAwayPaShotInfo(14, 50),
        ultId: state.awayActors[rivalCarrierSlot].card.ults[0]?.id ?? "rival_shoot",
        ultCategory: "SHOOT",
      },
    };
    const defState = resolveTacticalDefense(rivalInsidePa, [0], null, false, () => 0.5);
    assert.ok(defState.lastResolution?.shouldShowCutIn);
    assert.ok(defState.lastResolution?.ultVsClash);
    assert.equal(defState.lastResolution?.ultVsClash?.clashType, "DEFENSE_VS_SHOOT");
    // When Home GK (slot 0) blocks the shot, GK keeps the ball in the goal box (NOT teleported upfield!)
    assert.equal(defState.phase, "ATTACK");
    assert.equal(defState.ballCarrierSlot, 0);
    assert.ok(defState.ballX <= 15, `Expected ball held by GK near goal, got x=${defState.ballX}`);

    // 3. Normal Block (Isagi has no Defense Ult) -> NO Ult cut-in popup!
    const noUltDef = resolveTacticalDefense(rivalInsidePa, [10], null, false, () => 0.5);
    assert.equal(noUltDef.lastResolution?.shouldShowCutIn, false);
    assert.equal(noUltDef.lastResolution?.ultParticipants.length, 0);

    // 4. Multi-defender diminishing returns: 1->1.0, 2->0.75, 3->0.55 (not simple stacking!)
    assert.equal(getDefenseComboMultiplier(1), 1.0);
    assert.equal(getDefenseComboMultiplier(2), 0.75);
    assert.equal(getDefenseComboMultiplier(3), 0.55);
    const eval1 = evaluateSelection(rivalInsidePa, [1], false);
    const eval2 = evaluateSelection(rivalInsidePa, [1, 2], false);
    const eval3 = evaluateSelection(rivalInsidePa, [1, 2, 3], false);
    assert.equal(eval1.defenseComboMult, 1.0);
    assert.equal(eval2.defenseComboMult, 0.75);
    assert.equal(eval3.defenseComboMult, 0.55);
    assert.equal(eval2.totalPower, Math.round(eval2.rawPower * 0.75));
    assert.equal(eval3.totalPower, Math.round(eval3.rawPower * 0.55));

    // 5. When Rival completes a PASS from midfield (weak non-Ult home defender slot 10 fails to intercept):
    // - possession STAYS on DEFENSE and Rival advances closer to Home's PA
    // - slot 10 (used NORMAL defense, not Ult!) is locked out in exhaustedDefendersThisPossession until score/block!
    const weakDefenseState: typeof state = {
      ...state,
      incomingThreat: {
        ...state.incomingThreat!,
        intent: "PASS",
        isKickoffPass: false,
        threatAttackPower: 9999, // guarantee rival pass succeeds
      },
    };
    const afterRivalPass = resolveTacticalDefense(weakDefenseState, [10], null, false, () => 0.5);
    assert.equal(afterRivalPass.lastResolution?.outcome, "RIVAL_PASS");
    assert.equal(afterRivalPass.phase, "DEFENSE");
    assert.ok(
      afterRivalPass.ballX < 50,
      `Rival pass should advance ball toward Home PA (x < 50), got ${afterRivalPass.ballX}`
    );
    assert.ok(
      afterRivalPass.exhaustedDefendersThisPossession.includes(10),
      "Non-Ult defender slot 10 must be locked out for the rest of this Rival attack!"
    );
    const opt10 = getSelectablePlayers(afterRivalPass, false).find(
      (o) => o.actor.slotIndex === 10
    );
    assert.equal(opt10?.isExhaustedDefender, true);
    assert.equal(opt10?.isAvailable, false);
    // Attempting to defend again with ONLY the exhausted slot 10 must be rejected (state unchanged)!
    assert.equal(
      resolveTacticalDefense(afterRivalPass, [10], null, false, () => 0.5),
      afterRivalPass
    );

    // 6. Distance-weighted loose ball recovery: closer players have much higher probability,
    // while every player on the field still has a non-zero chance!
    let nearHits = 0;
    let farHits = 0;
    const blockX = 14;
    const blockY = 50;
    for (let i = 0; i < 200; i++) {
      const rec = pickLooseBallRecipient(
        rivalInsidePa.homeActors,
        rivalInsidePa.awayActors,
        blockX,
        blockY,
        () => i / 200,
        1.0
      );
      if (rec.distance <= 30) nearHits += 1;
      else farHits += 1;
    }
    assert.ok(nearHits > farHits, `Closer players should recover loose ball much more often (${nearHits} vs ${farHits})`);
    assert.ok(farHits > 0, "Farther players on the field must still have a non-zero chance to recover loose ball!");

    // 7. Random panel selection still avoids repeating previous spread
    const sae = CARD_BY_ID["sae_ur"];
    const p1 = pickRandomUltPanel(sae, undefined, () => 0.0);
    const p2 = pickRandomUltPanel(sae, p1, () => 0.0);
    assert.notEqual(p2, p1);

    // 8. Resuming 2nd half resets EVERY Ult so all Ults are usable once again!
    const htState: typeof state = { ...defState, isHalftime: true, minute: HALF_TIME_MINUTE };
    const secondHalf = resumeSecondHalf(htState, () => 0.5);
    assert.equal(secondHalf.half, 2);
    assert.equal(secondHalf.usedUltKeysThisHalf.length, 0);
    assert.equal(isUltAvailableThisHalf(secondHalf, "HOME", 9, rinDribbleUlt.id), true);
    assert.equal(isUltAvailableThisHalf(secondHalf, "HOME", 9, rinShootUlt.id), true);
  });
});

describe("2D Pitch De-Overlap & Frame-Rate Independent Shot FX Engine", () => {
  it("separates overlapping 22-player pitch nodes while keeping every player inside touchlines", () => {
    const homeForm = FORMATIONS["3-4-3"];
    const awayForm = FORMATIONS["4-3-3"];

    for (const isAttack of [true, false]) {
      const nodes = [
        ...homeForm.slots.map((s) => ({
          id: `home-${s.slotIndex}`,
          x: isAttack ? s.attackX : s.defenseX,
          y: isAttack ? s.attackY : s.defenseY,
        })),
        ...awayForm.slots.map((s) => ({
          id: `away-${s.slotIndex}`,
          x: 100 - (isAttack ? s.defenseX : s.attackX),
          y: isAttack ? s.defenseY : s.attackY,
        })),
      ];

      const resolved = computeDeoverlappedPositions(nodes);
      const pts = Object.values(resolved);
      assert.equal(pts.length, 22);

      for (const p of pts) {
        assert.ok(p.x >= 5.5 && p.x <= 94.5, `x out of bounds: ${p.x}`);
        assert.ok(p.y >= 13.5 && p.y <= 89.5, `y out of bounds: ${p.y}`);
      }

      // Ensure no two players end up stacked directly on top of one another
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dist = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
          assert.ok(
            dist >= 5.5,
            `Nodes ${pts[i].id} and ${pts[j].id} remained too close (${dist.toFixed(2)})`
          );
        }
      }
    }
  });

  it("completes curved ball flight, hit-stop, and impact settle consistently across 60fps and 30fps dt", () => {
    const runSim = (dt: number) => {
      const fx = createPitchFxState(50, 50);
      triggerShotFx(fx, {
        startX: 68,
        startY: 50,
        endX: 96,
        endY: 46,
        curveBend: -12,
        duration: 0.4,
        color: "#00D1FF",
        impactIntensity: 0.9,
        hitStopDuration: 0.075,
      });

      let sawHitStop = false;
      let sawImpactRing = false;
      let steps = 0;
      while (stepPitchFx(fx, dt) && steps < 400) {
        if (!fx.flightActive && fx.hitStopRemaining > 0) sawHitStop = true;
        if (fx.ringAlpha > 0.1) sawImpactRing = true;
        steps += 1;
      }

      return { fx, sawHitStop, sawImpactRing, totalTime: steps * dt };
    };

    const sim60 = runSim(1 / 60);
    const sim30 = runSim(1 / 30);

    assert.equal(sim60.fx.active, false);
    assert.equal(sim30.fx.active, false);
    assert.equal(sim60.fx.ballX, 96);
    assert.equal(sim30.fx.ballX, 96);
    assert.equal(sim60.sawHitStop, true);
    assert.equal(sim30.sawHitStop, true);
    assert.equal(sim60.sawImpactRing, true);
    assert.equal(sim30.sawImpactRing, true);
    // Total settled time should stay frame-rate independent within ~0.08s
    assert.ok(Math.abs(sim60.totalTime - sim30.totalTime) < 0.08);
  });
});

describe("Story Mode (Blue Lock Ch. 1 to Latest — 11v11 Saga)", () => {
  it("contains 15 sequential chapters with valid 11-player lineups, no duplicate named rivals, and ascending OVR", () => {
    assert.equal(STORY_CHAPTERS.length, 15);

    let prevOvr = 0;
    const seenIds = new Set<string>();
    STORY_CHAPTERS.forEach((ch, idx) => {
      assert.equal(ch.chapterNumber, idx + 1);
      assert.ok(!seenIds.has(ch.id), `Duplicate chapter id: ${ch.id}`);
      seenIds.add(ch.id);

      assert.equal(ch.stage.opponentLineup.length, 11);
      for (const id of ch.stage.opponentLineup) {
        assert.ok(CARD_BY_ID[id], `Unknown card id ${id} in ${ch.id}`);
      }
      assert.ok(
        CARD_BY_ID[ch.stage.featuredCardId],
        `Unknown featuredCardId ${ch.stage.featuredCardId} in ${ch.id}`
      );

      const namedKeys = ch.stage.opponentLineup
        .map((id) => CARD_BY_ID[id])
        .filter((c) => c && !c.isStarterFacility)
        .map((c) => c.characterKey);
      assert.equal(
        new Set(namedKeys).size,
        namedKeys.length,
        `Story chapter ${ch.id} should not field duplicate named Blue Lock players`
      );

      assert.ok(
        ch.stage.recommendedOvr >= prevOvr,
        `Chapter ${ch.id} OVR (${ch.stage.recommendedOvr}) dropped below previous (${prevOvr})`
      );
      prevOvr = ch.stage.recommendedOvr;
    });
  });

  it("prefixes public asset paths with NEXT_PUBLIC_BASE_PATH without double-prefixing", () => {
    assert.equal(withBasePath("/panels/optimized/cards/isagi_ur.webp", ""), "/panels/optimized/cards/isagi_ur.webp");
    assert.equal(
      withBasePath("/panels/optimized/cards/isagi_ur.webp", "/BlueLock_project_playarena"),
      "/BlueLock_project_playarena/panels/optimized/cards/isagi_ur.webp"
    );
    assert.equal(
      withBasePath("/BlueLock_project_playarena/panels/optimized/cards/isagi_ur.webp", "/BlueLock_project_playarena/"),
      "/BlueLock_project_playarena/panels/optimized/cards/isagi_ur.webp"
    );
    assert.equal(
      withBasePath("https://example.com/img.webp", "/BlueLock_project_playarena"),
      "https://example.com/img.webp"
    );
    assert.equal(withBasePath("", "/BlueLock_project_playarena"), "");
  });
});

describe("Backline GK / DF Smart Progressive Passing (Home AUTO & Rival AI)", () => {
  it("Home AUTO chooses a high-success Midfielder pass when GK or DF holds the ball instead of bombing to ST", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      owned[id] = { cardId: id, level: 10, stars: 1, copies: 2, obtainedAt: 0 };
    }
    const base = createMatchState(
      RIVAL_STAGES[0],
      DEFAULT_STARTER_LINEUP,
      owned,
      "3-4-3",
      [],
      () => 0.1 // Home ATTACK kickoff
    );

    // Test GK (slot 0) holding ball at own box -> safe DF or MF outlet (never risky ST bomb)
    const gkState = { ...base, phase: "ATTACK" as const, ballCarrierSlot: 0 };
    const gkChoice = chooseSmartAutoPassTarget(gkState, false);
    const stFromGk = evaluatePassTarget(gkState, 9)!;
    assert.ok(gkChoice);
    assert.ok(
      gkChoice.targetActor.role === "MF" || gkChoice.targetActor.role === "DF"
    );
    assert.ok(gkChoice.normalSuccessPct > stFromGk.normalSuccessPct);

    // Test CB (slot 2) holding ball at backline -> progresses forward into MF (not sideways DF or risky ST)
    const dfState = { ...base, phase: "ATTACK" as const, ballCarrierSlot: 2 };
    const dfChoice = chooseSmartAutoPassTarget(dfState, false);
    const stFromDf = evaluatePassTarget(dfState, 9)!;
    assert.ok(dfChoice);
    assert.equal(dfChoice.targetActor.role, "MF");
    assert.ok(dfChoice.normalSuccessPct > stFromDf.normalSuccessPct);
  });

  it("Rival AI chooses a high-success Midfielder pass when Rival GK or DF holds the ball instead of bombing to ST", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      owned[id] = { cardId: id, level: 10, stars: 1, copies: 2, obtainedAt: 0 };
    }
    const base = createMatchState(
      RIVAL_STAGES[1],
      DEFAULT_STARTER_LINEUP,
      owned,
      "3-4-3",
      [],
      () => 0.9 // Rival DEFENSE kickoff
    );

    // Rival GK (slot 0) holding ball in own box -> safe DF or MF outlet (never risky ST bomb)
    const gkThreat = pickAwayThreat(
      base.awayActors,
      base.homeActors,
      0,
      0,
      [],
      1,
      () => 0.5
    );
    assert.equal(gkThreat.intent, "PASS");
    assert.ok(gkThreat.targetSlot !== null);
    const gkTargetRole = base.awayActors[gkThreat.targetSlot!].role;
    assert.ok(gkTargetRole === "MF" || gkTargetRole === "DF");

    // Rival CB (slot 2) holding ball in own half -> progresses directly into MF
    const dfThreat = pickAwayThreat(
      base.awayActors,
      base.homeActors,
      2,
      0,
      [],
      1,
      () => 0.5
    );
    assert.equal(dfThreat.intent, "PASS");
    assert.ok(dfThreat.targetSlot !== null);
    assert.equal(base.awayActors[dfThreat.targetSlot!].role, "MF");
  });
});

describe("Midfield Passing Floor (>=50%), Reduced Steals/Stat-Gap Compression & Guaranteed Kickoff Pass", () => {
  it("keeps midfield passing success rate at least 50% even against vastly stronger high-DEF markers", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      owned[id] = { cardId: id, level: 1, stars: 0, copies: 1, obtainedAt: 0 };
    }
    const base = createMatchState(
      RIVAL_STAGES[RIVAL_STAGES.length - 1], // World XI Apex boss!
      DEFAULT_STARTER_LINEUP,
      owned,
      "3-4-3",
      [],
      () => 0.1
    );

    // Disable kickoff pass flag to test regular mid-match passing under heavy stat disparity
    const midMatchState = {
      ...base,
      isKickoffPass: false,
      ballCarrierSlot: 2, // Weak N-rarity CB
      awayActors: base.awayActors.map((a, idx) =>
        idx === 1 || idx === 2
          ? {
              ...a,
              pitchX: base.homeActors[5].pitchX + 1,
              pitchY: base.homeActors[5].pitchY,
              computed: {
                ...a.computed,
                baseDefensePower: 220,
                stats: { ...a.computed.stats, def: 110, phy: 110 },
              },
            }
          : a
      ),
    };

    const mfEval = evaluatePassTarget(midMatchState, 5)!;
    assert.ok(mfEval);
    assert.ok(
      mfEval.normalSuccessPct >= 50,
      `Midfield normal pass rate must stay >= 50%, got ${mfEval.normalSuccessPct}%`
    );
    assert.ok(
      mfEval.ultSuccessPct >= 72,
      `Midfield Ult pass rate must stay >= 72%, got ${mfEval.ultSuccessPct}%`
    );
  });

  it("compresses large stat gaps so weaker players aren't 100% crushed by steals or blocks", () => {
    // Even with a 2.5x stat deficit, offense still retains a non-zero fighting chance (>= 20%)
    const underdogChance = computeSoftClashWinChance(100, 250, 1.12, 0.2, 0.9);
    assert.ok(underdogChance >= 0.2 && underdogChance < 0.45);
    // Favorite still clearly favored, capped below 100% auto-crush
    const favoriteChance = computeSoftClashWinChance(250, 100, 1.12, 0.2, 0.9);
    assert.ok(favoriteChance > 0.6 && favoriteChance <= 0.9);
  });

  it("guarantees the opening kickoff pass to own Midfield succeeds (100%) for both Home and Rival", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      owned[id] = { cardId: id, level: 1, stars: 0, copies: 1, obtainedAt: 0 };
    }

    // 1. Home Kickoff -> MUST pass to own Midfielder (100% guaranteed); dribble/shoot/non-MF pass are strictly blocked!
    const homeKickoff = createMatchState(
      RIVAL_STAGES[RIVAL_STAGES.length - 1],
      DEFAULT_STARTER_LINEUP,
      owned,
      "3-4-3",
      [],
      () => 0.1
    );
    assert.equal(homeKickoff.isKickoffPass, true);
    // Cannot dribble, shoot, or pass to ST (slot 9) during mandatory kickoff!
    assert.equal(resolveTacticalDribble(homeKickoff, null, false, () => 0.5), homeKickoff);
    assert.equal(resolveTacticalShoot(homeKickoff, null, false, () => 0.5), homeKickoff);
    assert.equal(resolveTacticalPass(homeKickoff, 9, null, false, () => 0.5), homeKickoff);

    const autoTarget = chooseSmartAutoPassTarget(homeKickoff, false)!;
    assert.ok(autoTarget);
    assert.equal(autoTarget.targetActor.role, "MF");
    assert.equal(autoTarget.normalSuccessPct, 100);
    assert.equal(autoTarget.isKickoffTarget, true);

    const afterHomeKickoff = resolveTacticalPass(
      homeKickoff,
      autoTarget.targetSlot,
      null,
      false,
      () => 0.999
    );
    assert.equal(afterHomeKickoff.phase, "ATTACK");
    assert.equal(afterHomeKickoff.ballCarrierSlot, autoTarget.targetSlot);
    assert.equal(afterHomeKickoff.isKickoffPass, false);

    // 2. Rival Kickoff -> Rival passes back to own Midfielder (100% safe, zero Home Ult spent or defender exhausted!)
    const rivalKickoff = createMatchState(
      RIVAL_STAGES[0],
      DEFAULT_STARTER_LINEUP,
      owned,
      "3-4-3",
      [],
      () => 0.9
    );
    assert.equal(rivalKickoff.isKickoffPass, true);
    assert.equal(rivalKickoff.incomingThreat?.intent, "PASS");
    assert.equal(rivalKickoff.incomingThreat?.isKickoffPass, true);
    assert.equal(
      rivalKickoff.awayActors[rivalKickoff.incomingThreat!.targetSlot!].role,
      "MF"
    );

    const afterRivalKickoff = resolveTacticalDefense(
      rivalKickoff,
      [5, 6, 7],
      null,
      false,
      () => 0.999
    );
    assert.equal(afterRivalKickoff.lastResolution?.outcome, "RIVAL_PASS");
    assert.equal(afterRivalKickoff.isKickoffPass, false);
    assert.equal(afterRivalKickoff.ultsUsedThisHalf, 0);
    assert.equal(afterRivalKickoff.exhaustedDefendersThisPossession.length, 0);

    // 3. 2nd-Half Start -> ALSO sets mandatory 100% kickoff pass!
    const halftimeState = { ...afterHomeKickoff, isHalftime: true, minute: HALF_TIME_MINUTE };
    const secondHalfStart = resumeSecondHalf(halftimeState, () => 0.5);
    assert.equal(secondHalfStart.isKickoffPass, true);
    assert.equal(secondHalfStart.incomingThreat?.isKickoffPass, true);
  });

  it("triggers a 100% safe kickoff pass to own Midfield after EVERY goal (both Home goal and Rival goal)", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of [...STARTER_CARD_IDS, "kaiser_ur"]) {
      owned[id] = { cardId: id, level: 1, stars: 5, copies: 6, obtainedAt: 0 };
    }
    const lineup = [...DEFAULT_STARTER_LINEUP];
    lineup[9] = "kaiser_ur";

    // 1. After HOME scores -> Rival restarts at center with 100% guaranteed kickoff pass to Rival MF!
    const homeShootReady = createMatchState(
      RIVAL_STAGES[0],
      lineup,
      owned,
      "3-4-3",
      [],
      () => 0.1
    );
    const insidePaHome = {
      ...homeShootReady,
      isKickoffPass: false,
      ballCarrierSlot: 9,
      homeActors: homeShootReady.homeActors.map((a) =>
        a.slotIndex === 9 ? { ...a, pitchX: 88, pitchY: 50 } : a
      ),
    };
    const afterHomeGoal = resolveTacticalShoot(insidePaHome, null, false, () => 0.05);
    assert.equal(afterHomeGoal.lastResolution?.outcome, "HOME_GOAL");
    assert.equal(afterHomeGoal.isKickoffPass, true);
    assert.equal(afterHomeGoal.incomingThreat?.intent, "PASS");
    assert.equal(afterHomeGoal.incomingThreat?.isKickoffPass, true);
    assert.equal(
      afterHomeGoal.awayActors[afterHomeGoal.incomingThreat!.targetSlot!].role,
      "MF"
    );

    // 2. After RIVAL scores -> Home restarts at center with 100% guaranteed kickoff pass to Home MF!
    const rivalShotReady = createMatchState(
      RIVAL_STAGES[RIVAL_STAGES.length - 1],
      DEFAULT_STARTER_LINEUP,
      owned,
      "3-4-3",
      [],
      () => 0.9
    );
    const awayShooter = rivalShotReady.awayActors[9];
    const threatShotState = {
      ...rivalShotReady,
      isKickoffPass: false,
      incomingThreat: {
        ...rivalShotReady.incomingThreat!,
        awayActorSlot: 9,
        card: awayShooter.card,
        intent: "SHOOT" as const,
        isKickoffPass: false,
        threatAttackPower: 500,
      },
    };
    const afterAwayGoal = resolveTacticalDefense(threatShotState, [0], null, false, () => 0.05);
    assert.equal(afterAwayGoal.lastResolution?.outcome, "AWAY_GOAL");
    assert.equal(afterAwayGoal.phase, "ATTACK");
    assert.equal(afterAwayGoal.isKickoffPass, true);
    const homePostGoalTarget = chooseSmartAutoPassTarget(afterAwayGoal, false)!;
    assert.equal(homePostGoalTarget.targetActor.role, "MF");
    assert.equal(homePostGoalTarget.normalSuccessPct, 100);
    assert.equal(homePostGoalTarget.isKickoffTarget, true);
  });
});
