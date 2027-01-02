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
import {
  DEFAULT_STARTER_FORMATION,
  DEFAULT_STARTER_LINEUP,
} from "../../data/formations.ts";
import {
  accountNoToEmail,
  normalizeAccountNo,
  resolveAuthEmail,
  validateAccountNo,
  validateEmail,
  validatePassword,
} from "../../lib/accountHelpers.ts";
import { RIVAL_STAGES, STAGE_CATEGORIES } from "../../data/stages.ts";
import { STORY_CHAPTERS } from "../../data/story.ts";
import {
  buildAutoBench,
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
  STANDARD_RARITY_RATES,
  type BannerId,
} from "../gacha.ts";
import {
  formatResetCountdown,
  generateInfinityTower,
  getInfinityResetStatus,
  INFINITY_RESET_COOLDOWN_MS,
  INFINITY_TOTAL_FLOORS,
} from "../infinityTower.ts";
import {
  advancePitchMovement,
  applyHalftimeSubstitution,
  chooseSmartAutoPassTarget,
  classifyPassDribbleBlock,
  classifyPaShotBlock,
  computePaShotGoalChance,
  computePassCompletionRates,
  computeShotBaseAttackPower,
  computeSingleDefenderPower,
  computeSoftClashWinChance,
  createMatchState,
  evaluateDefenderProximity,
  evaluateDribbleThreat,
  evaluateHomeDefenderProximity,
  evaluatePassTarget,
  evaluateSelection,
  GK_DEFENSE_BALANCE_MULT,
  getAttackTimeCost,
  getAvailableUltsForActor,
  getAwayPaShotInfo,
  getDefenseComboMultiplier,
  getGkDefenseBalanceMult,
  getPaShotInfo,
  getSelectablePlayers,
  getStrikerPaShotMult,
  getUltsRemaining,
  isOnlyGkInPa,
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
import {
  buildClashUltSummary,
  buildHomeUltPresentation,
  evaluateRivalUltVerdict,
  GAME_SPEED_OPTIONS,
  scaleByGameSpeed,
  ULT_TYPE_META,
} from "../ultPresentation.ts";

describe("Blue Lock 112-Card Rarity Roster & Best Positions", () => {
  it("contains exact requested rarity tiers for all 65 Blue Lock characters (112 collectible cards)", () => {
    assert.equal(COLLECTIBLE_CARDS.length, 112);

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
      "tsurugi",
    ]) {
      assert.deepEqual(byChar(key), ["N", "R", "SR", "SSR"]);
    }

    assert.deepEqual(byChar("raichi"), ["N", "R", "SR"]);

    for (const key of ["igarashi", "kuon", "bluelockman"]) {
      assert.deepEqual(byChar(key), ["N", "R"]);
    }

    for (const key of ["naruhaya", "iemon", "imamura"]) {
      assert.deepEqual(byChar(key), ["N"]);
    }

    for (const key of ["bello", "oboabona", "keisuke_wanima", "okawa", "junichi_wanima"]) {
      assert.deepEqual(byChar(key), ["R"]);
    }

    for (const key of ["tokimitsu", "nanase"]) {
      assert.deepEqual(byChar(key), ["R", "SR"]);
    }

    for (const key of [
      "kiyora",
      "sendou",
      "fukaku",
      "nio",
      "darai",
      "neru",
      "leyden",
      "exum",
      "grim",
      "gesner",
      "kuso",
      "kira",
    ]) {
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

    for (const key of ["ness", "agi", "onazi", "charles", "lockhart"]) {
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
      "blake",
      "silva",
      "luna",
      "cavasoz",
    ]) {
      assert.deepEqual(byChar(key), ["UR"]);
    }

    // Verify Agi was updated to MF and newly added characters match requested positions
    assert.equal(CARD_BY_ID["agi_ssr"].bestPosition, "MF");
    assert.equal(CARD_BY_ID["bluelockman_n"].bestPosition, "GK");
    assert.equal(CARD_BY_ID["bluelockman_r"].bestPosition, "GK");
    assert.equal(CARD_BY_ID["iemon_n"].bestPosition, "GK");
    assert.equal(CARD_BY_ID["fukaku_sr"].bestPosition, "GK");
    for (const id of ["blake_ur", "silva_ur", "nio_sr", "darai_sr", "neru_sr", "bello_r", "oboabona_r", "leyden_sr", "exum_sr"]) {
      assert.equal(CARD_BY_ID[id].bestPosition, "DF", `${id} should be DF`);
    }
    for (const id of ["imamura_n", "keisuke_wanima_r", "luna_ur", "cavasoz_ur", "grim_sr", "gesner_sr", "kuso_sr", "lockhart_ssr"]) {
      assert.equal(CARD_BY_ID[id].bestPosition, "MF", `${id} should be MF`);
    }
    for (const id of ["kira_sr", "okawa_r", "junichi_wanima_r", "tsurugi_ssr"]) {
      assert.equal(CARD_BY_ID[id].bestPosition, "FW", `${id} should be FW/ST`);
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

  it("selects the best role-fit players for the Starting XI, then places remaining players on subs", () => {
    const allOwned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      allOwned[id] = { cardId: id, level: 1, stars: 0, copies: 1, obtainedAt: 0 };
    }
    for (const card of COLLECTIBLE_CARDS) {
      allOwned[card.id] = { cardId: card.id, level: 1, stars: 0, copies: 1, obtainedAt: 0 };
    }

    for (const formId of ["3-4-3", "4-3-3", "4-4-2", "3-5-2"] as const) {
      const xi = buildAutoBestLineup(allOwned, formId);
      const bench = buildAutoBench(allOwned, xi, 5);
      assert.equal(xi.length, 11);
      assert.equal(bench.length, 5);

      // No duplicate characterKey across Starting XI + Subs
      const allKeys = [...xi, ...bench].map((id) => CARD_BY_ID[id].characterKey);
      assert.equal(new Set(allKeys).size, 16);

      // Best GK stays in goal
      assert.equal(xi[0], "gagamaru_ssr");

      const roleFitScore = (cardId: string, role: "DF" | "MF" | "FW") => {
        const stats = computeCardStats(CARD_BY_ID[cardId], allOwned[cardId], role);
        const primaryPower =
          role === "DF"
            ? stats.defenseUltPower
            : role === "FW"
              ? stats.attackUltPower
              : (stats.attackUltPower + stats.defenseUltPower) * 0.55;
        const affinityTiebreak =
          stats.affinity === "BEST" ? 20 : stats.affinity === "SECONDARY" ? 8 : -15;
        return primaryPower + affinityTiebreak;
      };
      for (const subId of bench) {
        for (const [slotIndex, slot] of FORMATIONS[formId].slots.entries()) {
          if (slot.role === "GK") continue;
          const starterId = xi[slotIndex];
          assert.ok(
            roleFitScore(starterId, slot.role) >= roleFitScore(subId, slot.role),
            `${formId}: ${subId} is a better ${slot.role} fit than ${starterId}`
          );
        }
      }
    }

    // Partial roster with 5 UR FWs + starter N cards: all 5 URs must start and FW slots must be filled by URs (not N cards)
    const partialOwned: Record<string, OwnedCardState> = {};
    for (const id of [
      ...STARTER_CARD_IDS,
      "isagi_ur",
      "kaiser_ur",
      "noa_ur",
      "snuffy_ur",
      "loki_ur",
      "reo_sr",
      "chigiri_r",
    ]) {
      partialOwned[id] = { cardId: id, level: 1, stars: 0, copies: 1, obtainedAt: 0 };
    }
    const partialXi = buildAutoBestLineup(partialOwned, "3-4-3");
    const partialBench = buildAutoBench(partialOwned, partialXi, 5);
    for (const urId of ["isagi_ur", "kaiser_ur", "noa_ur", "snuffy_ur", "loki_ur"]) {
      assert.ok(partialXi.includes(urId), `Expected ${urId} on Starting XI`);
      assert.ok(!partialBench.includes(urId), `Expected ${urId} not to be benched`);
    }
    // FW slots (8, 9, 10 in 3-4-3) must hold UR strikers instead of starter N cards
    for (const fwIdx of [8, 9, 10]) {
      assert.equal(CARD_BY_ID[partialXi[fwIdx]].rarity, "UR");
    }
  });

  it("balances all SSR cards to 101–105 ★5 OVR and all UR cards to 111–115 ★5 OVR by canon strength", () => {
    assert.equal(STAT_CAP, 120);

    for (const card of COLLECTIBLE_CARDS) {
      const maxStats = computeCardStats(card, { level: 1, stars: 5 });
      assert.ok(maxStats.ovr <= STAT_CAP);
      if (card.rarity === "SSR") {
        assert.ok(
          maxStats.ovr >= 101 && maxStats.ovr <= 105,
          `SSR ${card.id} ★5 OVR should be 101..105, got ${maxStats.ovr}`
        );
      } else if (card.rarity === "UR") {
        assert.ok(
          maxStats.ovr >= 111 && maxStats.ovr <= 115,
          `UR ${card.id} ★5 OVR should be 111..115, got ${maxStats.ovr}`
        );
      }
    }

    const noa = computeCardStats(CARD_BY_ID["noa_ur"], { level: 1, stars: 5 }, "FW");
    const kaiser = CARD_BY_ID["kaiser_ur"];
    const maxKaiser = computeCardStats(kaiser, { level: 60, stars: 5 }, "FW");
    const maxIsagiUr = computeCardStats(CARD_BY_ID["isagi_ur"], { level: 1, stars: 5 }, "FW");
    const maxAiku = computeCardStats(CARD_BY_ID["aiku_ssr"], { level: 1, stars: 5 }, "DF");
    const maxKunigami = computeCardStats(CARD_BY_ID["kunigami_ssr"], { level: 1, stars: 5 }, "FW");

    assert.equal(noa.ovr, 115);
    assert.equal(maxKaiser.ovr, 113);
    assert.equal(maxIsagiUr.ovr, 111);
    assert.equal(maxAiku.ovr, 105);
    assert.equal(maxKunigami.ovr, 103);
    assert.ok(maxKaiser.stats.def < 105, `Secondary DEF should stay differentiated: ${maxKaiser.stats.def}`);

    // Non-UR cards should remain cleanly below UR tier.
    const isagiSr = CARD_BY_ID["isagi_sr"];
    const maxIsagiSr = computeCardStats(isagiSr, { level: 1, stars: 5 }, "FW");
    assert.ok(maxIsagiSr.ovr < maxKunigami.ovr);
    assert.ok(maxAiku.ovr < maxIsagiUr.ovr);

    // No level-up progression: changing `level` alone has zero effect; only Limit Break `stars` (duplicate pulls) raises power!
    const kaiserLvl1 = computeCardStats(kaiser, { level: 1, stars: 2 }, "FW");
    const kaiserLvl60 = computeCardStats(kaiser, { level: 60, stars: 2 }, "FW");
    assert.deepEqual(kaiserLvl1.stats, kaiserLvl60.stats);
    assert.equal(kaiserLvl1.attackUltPower, kaiserLvl60.attackUltPower);

    const kaiserStar3 = computeCardStats(kaiser, { level: 1, stars: 3 }, "FW");
    assert.ok(kaiserStar3.attackUltPower > kaiserLvl1.attackUltPower);
  });

  it("assigns unique per-card colored portrait cutouts to all 112 collectible cards and avoids duplicate named rivals in stages", () => {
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
    assert.equal(seenCutouts.size, 112);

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

  it("provides 15 categorized 11v11 Arena stages (5 EASY, 5 MEDIUM, 5 HARD) with canon teams", () => {
    assert.equal(
      RIVAL_STAGES.length,
      15,
      `Expected 15 11v11 rival stages, got ${RIVAL_STAGES.length}`
    );
    assert.deepEqual(
      STAGE_CATEGORIES.map((c) => c.id),
      ["EASY", "MEDIUM", "HARD"]
    );

    const ids = new Set<string>();
    const counts: Record<string, number> = { EASY: 0, MEDIUM: 0, HARD: 0 };
    let prevOvr = 0;

    RIVAL_STAGES.forEach((stage, index) => {
      assert.equal(stage.order, index + 1);
      assert.ok(!ids.has(stage.id), `Duplicate stage id ${stage.id}`);
      ids.add(stage.id);
      assert.ok(
        stage.category === "EASY" ||
          stage.category === "MEDIUM" ||
          stage.category === "HARD",
        `Stage ${stage.id} must have an EASY/MEDIUM/HARD category`
      );
      assert.equal(stage.difficulty, stage.category);
      counts[stage.category] += 1;

      assert.equal(stage.opponentLineup.length, 11);
      for (const id of stage.opponentLineup) {
        assert.ok(CARD_BY_ID[id], `Unknown card ${id} in stage ${stage.id}`);
      }
      assert.ok(
        CARD_BY_ID[stage.featuredCardId],
        `Unknown featuredCardId ${stage.featuredCardId} in stage ${stage.id}`
      );
      assert.ok(
        stage.recommendedOvr >= prevOvr,
        `Stage ${stage.id} OVR (${stage.recommendedOvr}) dropped below previous (${prevOvr})`
      );
      prevOvr = stage.recommendedOvr;
    });

    assert.equal(counts.EASY, 5);
    assert.equal(counts.MEDIUM, 5);
    assert.equal(counts.HARD, 5);

    // Verify canon Manshine City includes Nagi, Reo, Chigiri, Agi (MF), Chris Prince & Kazuma Nio
    const manshineStage = RIVAL_STAGES.find((s) => s.id === "stage_8_manshine_city");
    assert.ok(manshineStage);
    for (const id of ["nagi_ssr", "reo_ssr", "chigiri_ssr", "agi_ssr", "chris_prince_ur", "nio_sr"]) {
      assert.ok(manshineStage.opponentLineup.includes(id), `Manshine City should include ${id}`);
    }

    // Verify Team World Five stage includes all 5 World Five URs
    const worldFiveStage = RIVAL_STAGES.find((s) => s.id === "stage_14_world_five");
    assert.ok(worldFiveStage);
    for (const id of ["loki_ur", "luna_ur", "blake_ur", "cavasoz_ur", "silva_ur"]) {
      assert.ok(worldFiveStage.opponentLineup.includes(id), `Team World Five stage should include ${id}`);
    }
  });
});

describe("Infinity Mode — 40-Floor Climb Tower & Weekly Reset Cooldown", () => {
  it("generates 40 progressively stronger random 11v11 teams with valid GKs and zero duplicate characters", () => {
    const towerA = generateInfinityTower(123456);
    const towerB = generateInfinityTower(987654);

    assert.equal(towerA.length, INFINITY_TOTAL_FLOORS);
    assert.equal(INFINITY_TOTAL_FLOORS, 40);

    let prevOvr = 0;
    for (const fl of towerA) {
      assert.equal(fl.stage.opponentLineup.length, 11);
      // Slot 0 must always be a real GK
      const gkCard = CARD_BY_ID[fl.stage.opponentLineup[0]];
      assert.ok(gkCard);
      assert.equal(gkCard.bestPosition, "GK", `Floor ${fl.floor} GK must be a real GK`);

      // All 11 players must exist and have unique characterKeys
      const keys = fl.stage.opponentLineup.map((id) => {
        assert.ok(CARD_BY_ID[id], `Unknown card ${id} on floor ${fl.floor}`);
        return CARD_BY_ID[id].characterKey;
      });
      assert.equal(new Set(keys).size, 11, `Floor ${fl.floor} must not contain duplicate characters`);

      assert.ok(
        fl.stage.recommendedOvr >= prevOvr,
        `Floor ${fl.floor} OVR (${fl.stage.recommendedOvr}) dropped below previous (${prevOvr})`
      );
      prevOvr = fl.stage.recommendedOvr;
    }

    // Floor 40 must be much stronger than Floor 1
    assert.ok(towerA[39].stage.recommendedOvr > towerA[0].stage.recommendedOvr + 50);
    assert.ok(towerA[39].stage.opponentStars > towerA[0].stage.opponentStars);

    // Regenerating with a new seed produces different randomized computer teams
    const diffs = towerA.filter(
      (fl, i) => fl.stage.opponentLineup.join(",") !== towerB[i].stage.opponentLineup.join(",")
    ).length;
    assert.ok(diffs >= 35, `Expected regenerated tower to randomize teams, got ${diffs}/40 diffs`);
  });

  it("enforces a 7-day weekly reset timer for normal users and allows unlimited resets in Dev Mode", () => {
    const t0 = 1_800_000_000_000;

    // Never reset before -> ready for normal user
    const initial = getInfinityResetStatus(null, t0, false);
    assert.equal(initial.canReset, true);
    assert.equal(initial.remainingMs, 0);

    // 1 hour after reset -> locked for normal user, unlocked for dev mode!
    const oneHourLater = t0 + 3600_000;
    const lockedNormal = getInfinityResetStatus(t0, oneHourLater, false);
    assert.equal(lockedNormal.canReset, false);
    assert.equal(lockedNormal.remainingMs, INFINITY_RESET_COOLDOWN_MS - 3600_000);
    assert.equal(formatResetCountdown(lockedNormal.remainingMs), "6d 23h 00m 00s");

    const unlockedDev = getInfinityResetStatus(t0, oneHourLater, true);
    assert.equal(unlockedDev.canReset, true);
    assert.equal(unlockedDev.remainingMs, 0);

    // Exactly 7 days later -> unlocked for normal user again
    const oneWeekLater = t0 + INFINITY_RESET_COOLDOWN_MS;
    const readyAgain = getInfinityResetStatus(t0, oneWeekLater, false);
    assert.equal(readyAgain.canReset, true);
    assert.equal(readyAgain.remainingMs, 0);
    assert.equal(formatResetCountdown(0), "READY");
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

  it("uses the standard rarity rates across every banner", () => {
    assert.deepEqual(STANDARD_RARITY_RATES, {
      UR: 0.6,
      SSR: 2.2,
      SR: 10,
      R: 40,
      N: 47.2,
    });

    for (const bannerId of Object.keys(SCOUT_BANNERS) as BannerId[]) {
      const groups = getBannerDropRates(bannerId);
      const stdTotal = groups.reduce(
        (s, g) => s + g.entries.reduce((es, e) => es + e.standardPct, 0),
        0
      );
      assert.ok(Math.abs(stdTotal - 100) < 1e-6);
    }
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

    // Verify World Five UR banner features all 5 Team World Five URs with rate-up boost
    assert.deepEqual(SCOUT_BANNERS.world_five.featuredCardIds, [
      "loki_ur",
      "luna_ur",
      "blake_ur",
      "cavasoz_ur",
      "silva_ur",
    ]);
    const w5Banner = getBannerDropRates("world_five");
    const w5Urs = w5Banner.find((g) => g.rarity === "UR")!.entries;
    const featuredIds = w5Urs.filter((e) => e.isFeatured).map((e) => e.card.id).sort();
    assert.deepEqual(featuredIds, ["blake_ur", "cavasoz_ur", "loki_ur", "luna_ur", "silva_ur"]);
    assert.ok(w5Urs[0].standardPct > w5Urs[5].standardPct * 4);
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
    assert.equal(shortOpenEval.threatLevel, "OPEN");
    assert.equal(longOpenEval.threatLevel, "OPEN");
    assert.equal(shortOpenEval.nearbyDefenders.length, 0);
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
    assert.equal(guardedShortEval.threatLevel, "HEAVY");
    assert.equal(guardedShortEval.nearbyDefenders.length, 1);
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

    // 1. Dribble Ult is shorter from the defensive third (x=20 -> x=42).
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
      afterDeepDribble.homeActors[9].pitchX >= 40 && afterDeepDribble.homeActors[9].pitchX <= 44,
      `Dribble Ult should advance 22 yards from own box, got x=${afterDeepDribble.homeActors[9].pitchX}`
    );

    // Nearby high-DEF stopper with Defense Ult blocks/steals a Normal Dribble!
    const eliteDefStopper = CARD_BY_ID["aiku_ssr"];
    const dangerousDribbleState: typeof state = {
      ...state,
      phase: "ATTACK",
      ballCarrierSlot: 9,
      homeActors: state.homeActors.map((a) =>
        a.slotIndex === 9
          ? { ...a, pitchX: 52, pitchY: 50 }
          : a.slotIndex === 8
          ? { ...a, pitchX: 72, pitchY: 20 }
          : a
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
          : idx === 2
          ? { ...a, pitchX: 43, pitchY: 20 }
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
    assert.ok(
      Math.abs(blockedDrib.homeActors[8].pitchX - dangerousDribbleState.homeActors[8].pitchX) <= 12,
      "A dribble steal should keep nearby Home players in their current area"
    );
    assert.ok(
      Math.abs(blockedDrib.awayActors[2].pitchX - dangerousDribbleState.awayActors[2].pitchX) <= 12,
      "A dribble steal should keep nearby Away players in their current area"
    );

    const openNormalDribbleState: typeof state = {
      ...state,
      ballCarrierSlot: 9,
      homeActors: state.homeActors.map((a) =>
        a.slotIndex === 9 ? { ...a, pitchX: 52, pitchY: 50 } : a
      ),
      awayActors: state.awayActors.map((a) => ({ ...a, pitchX: 8, pitchY: 50 })),
    };
    const afterNormalDribble = resolveTacticalDribble(
      openNormalDribbleState,
      null,
      false,
      () => 0.5
    );
    assert.equal(afterNormalDribble.lastResolution?.outcome, "NORMAL_DRIBBLE");
    assert.equal(afterNormalDribble.homeActors[9].pitchX, 62);

    // - From midfield (x=52), a Dribble Ult advances 22 yards without reaching the PA immediately.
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
    assert.ok(
      state.homeActors[9].pitchX >= 74 && state.homeActors[9].pitchX < 84,
      `Expected the shorter Dribble Ult advance near the PA, got x=${state.homeActors[9].pitchX}`
    );
    assert.ok(state.homeActors[5].pitchX > prevSaeX, "Attacking teammates should move forward after dribble!");
    const closestAwayAfter = state.awayActors[closestAwayBefore.slotIndex];
    const distAwayAfter = Math.hypot(closestAwayAfter.pitchX - state.ballX, closestAwayAfter.pitchY - state.ballY);
    assert.ok(
      distAwayAfter <= distAwayBefore,
      "Nearby defenders should close down the ball after dribble!"
    );
    assert.equal(state.activeChain?.steps.length, 1);

    // Added Time Final Attack Chance:
    // +6' added time: Pass at 90+0' -> 90+3' (still playing!), Pass to LW in PA at 90+6' -> Final Attack stays alive,
    // and match ends cleanly once a dribble/pass/shoot fails (or play leaves PA)!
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
    const afterFinalAttackPass = resolveTacticalPass(afterFirstStoppagePlay, 8, null, false, () => 0.01);
    assert.equal(afterFinalAttackPass.addedTimeElapsed, 6);
    assert.equal(afterFinalAttackPass.extraTimeFinalAttack, true, "Attacker in PA gets a final attack chance!");
    assert.equal(afterFinalAttackPass.isFinished, false, "Game does not end while PA final attack succeeds!");
    const afterAddedTimeEnds = resolveTacticalPass(afterFinalAttackPass, 9, null, false, () => 0.999);
    assert.equal(afterAddedTimeEnds.isFinished, true, "Match ends cleanly once a pass/dribble/shoot fails!");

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
  it("contains 18 sequential chapters including full U-20 World Cup arc with valid lineups and ascending OVR", () => {
    assert.equal(STORY_CHAPTERS.length, 18);

    const storyManshine = STORY_CHAPTERS.find((c) => c.id === "story_ch10_manshine");
    assert.ok(storyManshine);
    for (const id of ["nagi_ssr", "reo_ssr", "chigiri_ssr", "agi_ssr", "chris_prince_ur", "nio_sr"]) {
      assert.ok(storyManshine.stage.opponentLineup.includes(id), `Story Manshine City should include ${id}`);
    }
    const storyU20 = STORY_CHAPTERS.find((c) => c.id === "story_ch08_u20_japan");
    assert.ok(storyU20);
    for (const id of ["fukaku_sr", "darai_sr", "aiku_ssr", "nio_sr", "neru_sr"]) {
      assert.ok(storyU20.stage.opponentLineup.includes(id), `Story U-20 Japan should include ${id}`);
    }
    const worldCupChapters = STORY_CHAPTERS.filter((c) => c.arcId === "world_cup");
    assert.equal(worldCupChapters.length, 5);
    assert.ok(STORY_CHAPTERS.find((c) => c.id === "story_ch14_nigeria_u20")?.stage.opponentLineup.includes("onazi_ssr"));
    assert.ok(STORY_CHAPTERS.find((c) => c.id === "story_ch15_france_u20")?.stage.opponentLineup.includes("hugo_ur"));
    assert.ok(STORY_CHAPTERS.find((c) => c.id === "story_ch16_england_u20")?.stage.opponentLineup.includes("lockhart_ssr"));
    assert.ok(STORY_CHAPTERS.find((c) => c.id === "story_ch17_spain_newgen")?.stage.opponentLineup.includes("bunny_ur"));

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

  it("Rival defenders pass when an outlet exists, even when every receiver is tightly marked", () => {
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
      () => 0.9
    );
    const receivers = base.awayActors.filter(
      (actor) => actor.slotIndex !== 2 && actor.role !== "GK"
    );
    const pressuredHome = base.homeActors.map((actor, idx) => {
      const receiver = receivers[idx % receivers.length];
      return {
        ...actor,
        pitchX: receiver.pitchX,
        pitchY: receiver.pitchY,
        computed: { ...actor.computed, baseDefensePower: 999 },
      };
    });
    const weakPassActors = base.awayActors.map((actor) =>
      actor.slotIndex === 2
        ? {
            ...actor,
            computed: {
              ...actor.computed,
              stats: { ...actor.computed.stats, pas: 1 },
            },
          }
        : actor
    );

    const threat = pickAwayThreat(
      weakPassActors,
      pressuredHome,
      2,
      0,
      [],
      1,
      () => 0.5
    );

    assert.equal(threat.intent, "PASS");
    assert.ok(threat.targetSlot !== null);
  });
});

describe("Pass Matchup Thresholds, Reduced Steals/Stat-Gap Compression & Guaranteed Kickoff Pass", () => {
  it("lets overwhelming defenders beat the midfield pass-success floor", () => {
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
    assert.ok(mfEval.normalSuccessPct <= 20);
    assert.ok(mfEval.ultSuccessPct <= 20);
  });

  it("compresses large stat gaps so weaker players aren't 100% crushed by steals or blocks", () => {
    // Even with a 2.5x stat deficit, offense still retains a non-zero fighting chance (>= 20%)
    const underdogChance = computeSoftClashWinChance(100, 250, 1.12, 0.2, 0.9);
    assert.ok(underdogChance >= 0.2 && underdogChance < 0.45);
    // Favorite still clearly favored, capped below 100% auto-crush
    const favoriteChance = computeSoftClashWinChance(250, 100, 1.12, 0.2, 0.9);
    assert.ok(favoriteChance > 0.6 && favoriteChance <= 0.9);
  });

  it("heavily favors the stronger side when attack and defense power differ by more than 80", () => {
    const strongerOffense = computeSoftClashWinChance(250, 100, 1.0, 0.2, 0.88);
    const strongerDefense = computeSoftClashWinChance(100, 250, 1.0, 0.2, 0.88);

    assert.ok(strongerOffense >= 0.82);
    assert.ok(strongerDefense <= 0.2);
    assert.ok(strongerDefense >= 0.2);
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

  it("presents player name, exact ult name, ult type, ult image, and success/fail verdict for Pass, Dribble, Defense, and Shooting ults", () => {
    const lineup = Array(11).fill("facility_dfc_n");
    lineup[0] = "aiku_ssr";     // DEFENSE
    lineup[5] = "sae_ur";       // PASS + SHOOT
    lineup[8] = "isagi_ur";     // SHOOT + PASS
    lineup[9] = "rin_ssr";      // SHOOT + DRIBBLE
    const owned: Record<string, OwnedCardState> = {
      aiku_ssr: { cardId: "aiku_ssr", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      sae_ur: { cardId: "sae_ur", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      isagi_ur: { cardId: "isagi_ur", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      rin_ssr: { cardId: "rin_ssr", level: 30, stars: 3, copies: 4, obtainedAt: 0 },
      facility_dfc_n: { cardId: "facility_dfc_n", level: 1, stars: 0, copies: 1, obtainedAt: 0 },
    };

    const baseState = {
      ...createMatchState(RIVAL_STAGES[0], lineup, owned, "3-4-3", [], () => 0.1),
      isKickoffPass: false,
    };

    // 1. PASS ULT (Success & Fail) — verifies Isagi's 2nd Ult shows exact Pass Ult name (not Direct Shot!)
    const isagiPassUlt = getAvailableUltsForActor(baseState, baseState.homeActors[8], ["PASS"])[0];
    assert.ok(isagiPassUlt);
    const passSuccessState = resolveTacticalPass(
      { ...baseState, ballCarrierSlot: 8 },
      9,
      isagiPassUlt.id,
      false,
      () => 0.01
    );
    const passSuccessPres = buildHomeUltPresentation(passSuccessState.lastResolution!)!;
    assert.equal(passSuccessPres.playerName, baseState.homeActors[8].card.name);
    assert.equal(passSuccessPres.ultName, isagiPassUlt.name);
    assert.equal(passSuccessPres.ultCategory, "PASS");
    assert.equal(passSuccessPres.ultTypeMeta.label, "PASS ULT");
    assert.ok(passSuccessPres.playerImage.includes("/cards/isagi_ur.webp"));
    assert.ok(passSuccessPres.panelImage.length > 0);
    assert.equal(passSuccessPres.verdict.succeeded, true);
    assert.equal(passSuccessPres.verdict.shortStatus, "SUCCESS");
    assert.equal(passSuccessPres.verdict.stampLabel, "ULT PASS SUCCESS!!");

    const passFailState = resolveTacticalPass(
      { ...baseState, ballCarrierSlot: 8 },
      9,
      isagiPassUlt.id,
      false,
      () => 0.999
    );
    const passFailPres = buildHomeUltPresentation(passFailState.lastResolution!)!;
    assert.equal(passFailPres.ultCategory, "PASS");
    assert.equal(passFailPres.verdict.succeeded, false);
    assert.equal(passFailPres.verdict.shortStatus, "FAILED");
    assert.equal(passFailPres.verdict.stampLabel, "ULT PASS FAILED!!");

    // 2. DRIBBLE ULT (Success & Fail)
    const rinDribbleUlt = getAvailableUltsForActor(baseState, baseState.homeActors[9], ["DRIBBLE"])[0];
    assert.ok(rinDribbleUlt);
    const dribbleSuccessState = resolveTacticalDribble(
      { ...baseState, ballCarrierSlot: 9 },
      rinDribbleUlt.id,
      false,
      () => 0.01
    );
    const dribbleSuccessPres = buildHomeUltPresentation(dribbleSuccessState.lastResolution!)!;
    assert.equal(dribbleSuccessPres.playerName, baseState.homeActors[9].card.name);
    assert.equal(dribbleSuccessPres.ultName, rinDribbleUlt.name);
    assert.equal(dribbleSuccessPres.ultCategory, "DRIBBLE");
    assert.equal(dribbleSuccessPres.ultTypeMeta.label, "DRIBBLE ULT");
    assert.ok(dribbleSuccessPres.panelImage.length > 0);
    assert.equal(dribbleSuccessPres.verdict.succeeded, true);
    assert.equal(dribbleSuccessPres.verdict.stampLabel, "ULT DRIBBLE SUCCESS!!");

    const dribbleFailState = resolveTacticalDribble(
      { ...baseState, ballCarrierSlot: 9 },
      rinDribbleUlt.id,
      false,
      () => 0.999
    );
    const dribbleFailPres = buildHomeUltPresentation(dribbleFailState.lastResolution!)!;
    assert.equal(dribbleFailPres.ultCategory, "DRIBBLE");
    assert.equal(dribbleFailPres.verdict.succeeded, false);
    assert.equal(dribbleFailPres.verdict.stampLabel, "ULT DRIBBLE FAILED!!");

    // 3. SHOOTING ULT (Success & Fail) + Clash summary
    const rinShootUlt = getAvailableUltsForActor(baseState, baseState.homeActors[9], ["SHOOT"])[0];
    assert.ok(rinShootUlt);
    const shootReady = {
      ...baseState,
      ballCarrierSlot: 9,
      homeActors: baseState.homeActors.map((a) =>
        a.slotIndex === 9 ? { ...a, pitchX: 88, pitchY: 50 } : a
      ),
    };
    const shootGoalState = resolveTacticalShoot(shootReady, rinShootUlt.id, false, () => 0.01);
    const shootGoalPres = buildHomeUltPresentation(shootGoalState.lastResolution!)!;
    assert.equal(shootGoalPres.playerName, baseState.homeActors[9].card.name);
    assert.equal(shootGoalPres.ultName, rinShootUlt.name);
    assert.equal(shootGoalPres.ultCategory, "SHOOT");
    assert.equal(shootGoalPres.ultTypeMeta.label, "SHOOTING ULT");
    assert.ok(shootGoalPres.panelImage.length > 0);
    assert.equal(shootGoalPres.verdict.succeeded, true);
    assert.equal(shootGoalPres.verdict.stampLabel, "ULT SHOOTING SUCCESS!!");

    if (shootGoalState.lastResolution?.ultVsClash) {
      const clashSummary = buildClashUltSummary(
        shootGoalState.lastResolution,
        shootGoalState.lastResolution.ultVsClash
      );
      assert.equal(clashSummary.homeMeta.label, "SHOOTING ULT");
      assert.equal(clashSummary.awayMeta.label, "DEFENSE ULT");
      assert.ok(clashSummary.homePlayerImage.includes("/cards/rin_ssr.webp"));
      assert.equal(clashSummary.homeVerdict.succeeded, true);
      assert.equal(clashSummary.homeVerdict.stampLabel, "ULT SHOOTING SUCCESS!!");
      assert.equal(clashSummary.awayVerdict.succeeded, false);
      assert.equal(clashSummary.awayVerdict.stampLabel, "ULT DEFENSE FAILED!!");
    }

    const shootSavedState = resolveTacticalShoot(shootReady, rinShootUlt.id, false, () => 0.999);
    const shootSavedPres = buildHomeUltPresentation(shootSavedState.lastResolution!)!;
    assert.equal(shootSavedPres.ultCategory, "SHOOT");
    assert.equal(shootSavedPres.verdict.succeeded, false);
    assert.equal(shootSavedPres.verdict.shortStatus, "FAILED");
    assert.equal(shootSavedPres.verdict.stampLabel, "ULT SHOOTING FAILED!!");

    // 4. DEFENSE ULT (Success & Fail) + Rival Ult verdict
    const rivalShotState = {
      ...createMatchState(RIVAL_STAGES[0], lineup, owned, "3-4-3", [], () => 0.9),
      isKickoffPass: false,
    };
    const awayShooter = rivalShotState.awayActors[9];
    const defenseThreatState = {
      ...rivalShotState,
      incomingThreat: {
        ...rivalShotState.incomingThreat!,
        awayActorSlot: 9,
        card: awayShooter.card,
        intent: "SHOOT" as const,
        isKickoffPass: false,
        ultId: awayShooter.card.ults[0]?.id ?? "ult1",
        ultCategory: "SHOOT" as const,
        ultName: awayShooter.card.ults[0]?.name ?? "Rival Shot",
        threatAttackPower: 220,
      },
    };
    const defSuccessState = resolveTacticalDefense(defenseThreatState, [0], null, false, () => 0.99);
    const defSuccessPres = buildHomeUltPresentation(defSuccessState.lastResolution!)!;
    assert.equal(defSuccessPres.playerName, defenseThreatState.homeActors[0].card.name);
    assert.equal(defSuccessPres.ultCategory, "DEFENSE");
    assert.equal(defSuccessPres.ultTypeMeta.label, "DEFENSE ULT");
    assert.ok(defSuccessPres.panelImage.length > 0);
    assert.equal(defSuccessPres.verdict.succeeded, true);
    assert.equal(defSuccessPres.verdict.stampLabel, "ULT DEFENSE SUCCESS!!");

    const defFailState = resolveTacticalDefense(defenseThreatState, [0], null, false, () => 0.001);
    const defFailPres = buildHomeUltPresentation(defFailState.lastResolution!)!;
    assert.equal(defFailPres.ultCategory, "DEFENSE");
    assert.equal(defFailPres.verdict.succeeded, false);
    assert.equal(defFailPres.verdict.shortStatus, "FAILED");
    assert.equal(defFailPres.verdict.stampLabel, "ULT DEFENSE FAILED!!");

    // Rival uncontested Shoot Ult verdict (when Home uses non-Ult defender slot 8)
    const rivalUncontestedGoal = resolveTacticalDefense(
      defenseThreatState,
      [8],
      null,
      false,
      () => 0.001
    );
    assert.ok(rivalUncontestedGoal.lastResolution?.rivalUltShowcase);
    const rivalVerdict = evaluateRivalUltVerdict(
      rivalUncontestedGoal.lastResolution!,
      rivalUncontestedGoal.lastResolution!.rivalUltShowcase!
    );
    assert.equal(rivalVerdict.succeeded, true);
    assert.equal(rivalVerdict.stampLabel, "RIVAL ULT SHOOTING SUCCESS!!");
    assert.equal(ULT_TYPE_META["SHOOT"].label, "SHOOTING ULT");
    assert.deepEqual([...GAME_SPEED_OPTIONS], [0.5, 1, 2]);
    assert.equal(scaleByGameSpeed(1000, 0.5), 2000);
    assert.equal(scaleByGameSpeed(1000, 1), 1000);
    assert.equal(scaleByGameSpeed(1000, 2), 500);
  });

  it("ends the 1st half or 2nd half immediately when a goal is scored during extra/added time", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of [...STARTER_CARD_IDS, "kaiser_ur"]) {
      owned[id] = { cardId: id, level: 1, stars: 5, copies: 6, obtainedAt: 0 };
    }
    const lineup = [...DEFAULT_STARTER_LINEUP];
    lineup[9] = "kaiser_ur";

    const baseHomeAtk = createMatchState(RIVAL_STAGES[0], lineup, owned, "3-4-3", [], () => 0.1);
    const homePaShooter = {
      ...baseHomeAtk,
      isKickoffPass: false,
      ballCarrierSlot: 9,
      homeActors: baseHomeAtk.homeActors.map((a) =>
        a.slotIndex === 9 ? { ...a, pitchX: 88, pitchY: 50 } : a
      ),
    };

    // 1. 1st half extra time (45+0' of +8') + HOME GOAL -> ends 1st half (isHalftime=true) immediately!
    const h1HomeGoal = resolveTacticalShoot(
      { ...homePaShooter, half: 1, minute: HALF_TIME_MINUTE, inAddedTime: true, addedTimeMinutes: 8, addedTimeElapsed: 0 },
      null,
      false,
      () => 0.01
    );
    assert.equal(h1HomeGoal.lastResolution?.outcome, "HOME_GOAL");
    assert.equal(h1HomeGoal.isHalftime, true);
    assert.equal(h1HomeGoal.isFinished, false);
    assert.equal(h1HomeGoal.isKickoffPass, false);

    // 2. 1st half extra time (45+0' of +8') + HOME SAVED (no goal) -> 1st half continues!
    const h1NoGoal = resolveTacticalShoot(
      { ...homePaShooter, half: 1, minute: HALF_TIME_MINUTE, inAddedTime: true, addedTimeMinutes: 8, addedTimeElapsed: 0 },
      null,
      false,
      () => 0.999
    );
    assert.notEqual(h1NoGoal.lastResolution?.outcome, "HOME_GOAL");
    assert.equal(h1NoGoal.isHalftime, false);
    assert.equal(h1NoGoal.addedTimeElapsed, 3);

    // 3. 2nd half extra time (90+0' of +8') + HOME GOAL -> ends match (isFinished=true) immediately!
    const h2HomeGoal = resolveTacticalShoot(
      { ...homePaShooter, half: 2, minute: MATCH_MINUTES, inAddedTime: true, addedTimeMinutes: 8, addedTimeElapsed: 0 },
      null,
      false,
      () => 0.01
    );
    assert.equal(h2HomeGoal.lastResolution?.outcome, "HOME_GOAL");
    assert.equal(h2HomeGoal.isFinished, true);
    assert.equal(h2HomeGoal.isKickoffPass, false);

    // 4. 1st half & 2nd half extra time + RIVAL GOAL -> ends that half immediately!
    const baseDef = createMatchState(RIVAL_STAGES[RIVAL_STAGES.length - 1], lineup, owned, "3-4-3", [], () => 0.9);
    const awayShooter = baseDef.awayActors[9];
    const rivalShotBase = {
      ...baseDef,
      isKickoffPass: false,
      inAddedTime: true,
      addedTimeMinutes: 8,
      addedTimeElapsed: 0,
      incomingThreat: {
        ...baseDef.incomingThreat!,
        awayActorSlot: 9,
        card: awayShooter.card,
        intent: "SHOOT" as const,
        isKickoffPass: false,
        timeCost: 3,
        threatAttackPower: 500,
      },
    };

    const h1RivalGoal = resolveTacticalDefense(
      { ...rivalShotBase, half: 1, minute: HALF_TIME_MINUTE },
      [0],
      null,
      false,
      () => 0.01
    );
    assert.equal(h1RivalGoal.lastResolution?.outcome, "AWAY_GOAL");
    assert.equal(h1RivalGoal.isHalftime, true);
    assert.equal(h1RivalGoal.isFinished, false);

    const h2RivalGoal = resolveTacticalDefense(
      { ...rivalShotBase, half: 2, minute: MATCH_MINUTES },
      [0],
      null,
      false,
      () => 0.01
    );
    assert.equal(h2RivalGoal.lastResolution?.outcome, "AWAY_GOAL");
    assert.equal(h2RivalGoal.isFinished, true);
  });

  it("boosts GK passing accuracy, increases PA shooting rate vs GK-only PA, and separates perfect GK blocks from deflected random rebounds", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of [...STARTER_CARD_IDS, "kaiser_ur", "aiku_ssr", "gagamaru_ssr"]) {
      owned[id] = { cardId: id, level: 1, stars: 3, copies: 4, obtainedAt: 0 };
    }
    const lineup = [...DEFAULT_STARTER_LINEUP];
    lineup[0] = "gagamaru_ssr";
    lineup[9] = "kaiser_ur";

    const base = {
      ...createMatchState(RIVAL_STAGES[0], lineup, owned, "3-4-3", [], () => 0.1),
      isKickoffPass: false,
    };

    // 1. GK passing success rate is boosted (>= 76% to DF/MF outlets)
    const gkPassState = { ...base, phase: "ATTACK" as const, ballCarrierSlot: 0 };
    const gkToDf = evaluatePassTarget(gkPassState, 2)!;
    const gkToMf = evaluatePassTarget(gkPassState, 5)!;
    assert.ok(gkToDf.normalSuccessPct >= 76, `Expected GK->DF >= 76%, got ${gkToDf.normalSuccessPct}%`);
    assert.ok(gkToMf.normalSuccessPct >= 76, `Expected GK->MF >= 76%, got ${gkToMf.normalSuccessPct}%`);

    // 2. Shooting success rate increases significantly when ONLY the GK is defending inside the PA
    //    AND when unleashing a Shooting Ult inside the PA!
    const normalChance = computePaShotGoalChance(100, 100, false, true, false);
    const onlyGkChance = computePaShotGoalChance(100, 100, true, true, false);
    const insidePaUltChance = computePaShotGoalChance(100, 100, false, true, true);
    const insidePaUltVsGkOnlyChance = computePaShotGoalChance(100, 100, true, true, true);
    assert.ok(
      onlyGkChance >= normalChance + 0.15,
      `Expected 1v1 GK-only PA chance (${onlyGkChance}) to exceed normal (${normalChance}) by >= 15%`
    );
    assert.ok(
      insidePaUltChance >= normalChance + 0.15,
      `Expected inside-PA Shooting Ult chance (${insidePaUltChance}) to exceed normal (${normalChance}) by >= 15%`
    );
    assert.ok(
      insidePaUltVsGkOnlyChance > insidePaUltChance && insidePaUltVsGkOnlyChance >= 0.88,
      `Expected inside-PA Shooting Ult vs GK-only (${insidePaUltVsGkOnlyChance}) to be very high (>= 88%)`
    );

    const awayOnlyGkActors = base.awayActors.map((a) =>
      a.role === "GK" ? { ...a, pitchX: 94, pitchY: 50 } : { ...a, pitchX: 60, pitchY: 50 }
    );
    assert.equal(isOnlyGkInPa(awayOnlyGkActors, "AWAY"), true);
    const awayWithCbInPa = base.awayActors.map((a) =>
      a.slotIndex === 2 ? { ...a, pitchX: 88, pitchY: 50 } : a
    );
    assert.equal(isOnlyGkInPa(awayWithCbInPa, "AWAY"), false);

    // 3. PA Shot Outcomes:
    //    (a) attack << defense -> PERFECT_BLOCK_TO_GK -> ball goes cleanly to defending GK!
    assert.equal(classifyPaShotBlock(60, 120), "PERFECT_BLOCK_TO_GK");
    assert.equal(classifyPaShotBlock(100, 105), "DEFLECTED_REBOUND");

    const weakShooterPaState = {
      ...base,
      ballCarrierSlot: 2, // Weak N-rarity CB shooting vs strong Rival stopper
      homeActors: base.homeActors.map((a) =>
        a.slotIndex === 2
          ? {
              ...a,
              pitchX: 86,
              pitchY: 50,
              computed: { ...a.computed, baseAttackPower: 40 },
            }
          : a
      ),
      awayActors: base.awayActors.map((a) =>
        a.role === "DF" || a.role === "GK"
          ? { ...a, computed: { ...a.computed, baseDefensePower: 220 } }
          : a
      ),
    };
    const perfectBlockRes = resolveTacticalShoot(weakShooterPaState, null, false, () => 0.999);
    assert.equal(perfectBlockRes.lastResolution?.outcome, "HOME_SAVED");
    assert.equal(perfectBlockRes.phase, "DEFENSE");
    const awayGkSlot = perfectBlockRes.awayActors.find((a) => a.role === "GK")!.slotIndex;
    assert.equal(
      perfectBlockRes.awayBallCarrierSlot,
      awayGkSlot,
      "Perfect block (attack << defense) must send the ball cleanly to the defending GK!"
    );

    //    (b) attack similar to defense -> DEFLECTED_REBOUND -> loose ball randomly goes to nearby outfield players around the PA!
    const evenMatchPaState = {
      ...base,
      ballCarrierSlot: 9,
      homeActors: base.homeActors.map((a) =>
        a.slotIndex === 9
          ? {
              ...a,
              pitchX: 86,
              pitchY: 50,
              computed: { ...a.computed, baseAttackPower: 110 },
            }
          : a.slotIndex === 8
          ? { ...a, pitchX: 84, pitchY: 42 }
          : a
      ),
      awayActors: base.awayActors.map((a) =>
        a.role === "DF" || a.role === "GK"
          ? { ...a, computed: { ...a.computed, baseDefensePower: 150 } }
          : a
      ),
    };
    const deflectedRes = resolveTacticalShoot(evenMatchPaState, null, false, () => 0.999);
    assert.equal(deflectedRes.lastResolution?.outcome, "HOME_CLOSE_MISS");
    assert.notEqual(
      deflectedRes.awayActors[deflectedRes.awayBallCarrierSlot]?.role === "GK" &&
        deflectedRes.phase === "DEFENSE",
      true,
      "Deflected block (attack similar to defense) should bounce to a nearby outfield player rather than clean GK catch!"
    );

    //    (c) Goal scored -> HOME_GOAL!
    const goalRes = resolveTacticalShoot(evenMatchPaState, null, false, () => 0.01);
    assert.equal(goalRes.lastResolution?.outcome, "HOME_GOAL");

    // 4. Far-away passes drop sharply in success rate compared to short/mid passes
    const farPassState = {
      ...base,
      ballCarrierSlot: 2,
      homeActors: base.homeActors.map((a) =>
        a.slotIndex === 2
          ? { ...a, pitchX: 18, pitchY: 50 }
          : a.slotIndex === 5
          ? { ...a, pitchX: 36, pitchY: 50 } // short pass (dist 18)
          : a.slotIndex === 9
          ? { ...a, pitchX: 88, pitchY: 50 } // far pass (dist 70)
          : a
      ),
      awayActors: base.awayActors.map((a) => ({ ...a, pitchX: 95, pitchY: 10 })),
    };
    const shortPassEval = evaluatePassTarget(farPassState, 5)!;
    const farPassEval = evaluatePassTarget(farPassState, 9)!;
    assert.equal(farPassEval.distanceLabel, "LONG");
    assert.ok(
      farPassEval.normalSuccessPct <= 38,
      `Expected far-away pass (dist 70) to have low success rate (<= 38%), got ${farPassEval.normalSuccessPct}%`
    );
    assert.ok(
      shortPassEval.normalSuccessPct - farPassEval.normalSuccessPct >= 40,
      `Expected short pass (${shortPassEval.normalSuccessPct}%) to vastly beat far pass (${farPassEval.normalSuccessPct}%)`
    );

    // 5. Blocked Pass & Dribble with similar offense vs defense can bounce loose to ANY nearby player
    //    (not 100% to the defender), whereas offense << defense is a clean steal to the defender!
    assert.equal(classifyPassDribbleBlock(50, 120), "CLEAN_STEAL");
    assert.equal(classifyPassDribbleBlock(95, 100), "LOOSE_DEFLECTION");

    // Similar stats on a failed Pass -> across RNG samples, both Home and Away nearby players can grab the loose ball!
    const evenPassFailState = {
      ...base,
      ballCarrierSlot: 5,
      homeActors: base.homeActors.map((a) =>
        a.slotIndex === 5
          ? { ...a, pitchX: 50, pitchY: 50, computed: { ...a.computed, stats: { ...a.computed.stats, pas: 80, dri: 80 } } }
          : a.slotIndex === 8
          ? { ...a, pitchX: 65, pitchY: 48 }
          : a
      ),
      awayActors: base.awayActors.map((a, idx) =>
        idx === 5
          ? {
              ...a,
              pitchX: 64,
              pitchY: 50,
              computed: { ...a.computed, baseDefensePower: 80, stats: { ...a.computed.stats, def: 80 } },
            }
          : a
      ),
    };
    let passLooseHomeHits = 0;
    let passLooseAwayHits = 0;
    for (let i = 0; i < 40; i++) {
      const sample = (i + 0.5) / 40;
      let calls = 0;
      const rng = () => {
        calls += 1;
        // Force pass failure on the success roll (3rd rng call in normal pass), then sweep loose-ball roll!
        return calls <= 3 ? 0.99 : sample;
      };
      const res = resolveTacticalPass(evenPassFailState, 8, null, false, rng);
      assert.equal(res.lastResolution?.outcome, "PASS_FAIL");
      if (res.phase === "ATTACK") passLooseHomeHits += 1;
      else passLooseAwayHits += 1;
    }
    assert.ok(passLooseHomeHits > 0, "Blocked pass with similar stats should sometimes bounce loose to a nearby Home player!");
    assert.ok(passLooseAwayHits > 0, "Blocked pass with similar stats should also sometimes bounce loose to an Away player!");

    // Similar stats on a failed Dribble -> across RNG samples, both Home and Away nearby players can grab the loose ball!
    const evenDribbleFailState = {
      ...base,
      ballCarrierSlot: 5,
      usedUltKeysThisHalf: base.awayActors.flatMap((a) =>
        a.card.ults.map((u) => `AWAY:${a.slotIndex}:${u.id}`)
      ),
      homeActors: base.homeActors.map((a) =>
        a.slotIndex === 5
          ? { ...a, pitchX: 50, pitchY: 50, computed: { ...a.computed, stats: { ...a.computed.stats, dri: 82, pac: 82, phy: 80 } } }
          : a.slotIndex === 6
          ? { ...a, pitchX: 53, pitchY: 52 }
          : a
      ),
      awayActors: base.awayActors.map((a, idx) =>
        idx === 5
          ? {
              ...a,
              pitchX: 54,
              pitchY: 50,
              computed: { ...a.computed, baseDefensePower: 82, stats: { ...a.computed.stats, def: 82, phy: 80 } },
            }
          : { ...a, pitchX: 90, pitchY: 10 }
      ),
    };
    let dribLooseHomeHits = 0;
    let dribLooseAwayHits = 0;
    for (let i = 0; i < 40; i++) {
      const sample = (i + 0.5) / 40;
      let calls = 0;
      const rng = () => {
        calls += 1;
        return calls <= 3 ? 0.99 : sample;
      };
      const res = resolveTacticalDribble(evenDribbleFailState, null, false, rng);
      assert.equal(res.lastResolution?.outcome, "DRIBBLE_FAIL");
      if (res.phase === "ATTACK") dribLooseHomeHits += 1;
      else dribLooseAwayHits += 1;
    }
    assert.ok(dribLooseHomeHits > 0, "Blocked dribble with similar stats should sometimes bounce loose to a nearby Home player!");
    assert.ok(dribLooseAwayHits > 0, "Blocked dribble with similar stats should also sometimes bounce loose to an Away player!");
  });

  it("grants a final attack chance in extra time whenever any attacker is in PA, continuing until a dribble, pass, or shoot fails (or a goal is scored)", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of [...STARTER_CARD_IDS, "sae_ur", "kaiser_ur", "rin_ssr"]) {
      owned[id] = { cardId: id, level: 30, stars: 3, copies: 4, obtainedAt: 0 };
    }
    const lineup = [...DEFAULT_STARTER_LINEUP];
    lineup[5] = "sae_ur";     // MF with PASS Ult
    lineup[8] = "rin_ssr";    // LW with DRIBBLE + SHOOT Ult
    lineup[9] = "kaiser_ur";  // ST with SHOOT Ult

    const base = createMatchState(RIVAL_STAGES[0], lineup, owned, "3-4-3", [], () => 0.1);
    const saePassUlt = getAvailableUltsForActor(base, base.homeActors[5], ["PASS"])[0];
    const rinDribbleUlt = getAvailableUltsForActor(base, base.homeActors[8], ["DRIBBLE"])[0];
    const kaiserShootUlt = getAvailableUltsForActor(base, base.homeActors[9], ["SHOOT"])[0];
    assert.ok(saePassUlt);
    assert.ok(rinDribbleUlt);
    assert.ok(kaiserShootUlt);

    // 2nd half Extra Time (90+3' of +4'): time runs out on the next 3' action!
    const extraTimeState = {
      ...base,
      half: 2 as const,
      minute: MATCH_MINUTES,
      inAddedTime: true,
      addedTimeMinutes: 4,
      addedTimeElapsed: 3,
      isKickoffPass: false,
      ballCarrierSlot: 5,
      homeActors: base.homeActors.map((a) =>
        a.slotIndex === 5
          ? { ...a, pitchX: 64, pitchY: 46 }
          : a.slotIndex === 6
          ? { ...a, pitchX: 54, pitchY: 60 } // MF outside PA
          : a.slotIndex === 8
          ? { ...a, pitchX: 80, pitchY: 26 } // LW at PA (non-ST attacker!)
          : a.slotIndex === 9
          ? { ...a, pitchX: 84, pitchY: 50 } // ST inside PA
          : a
      ),
    };

    // 1. Pass (normal OR Ult) to ANY attacker in PA (LW slot 8!) when time's up -> DOES NOT end match; grants final attack!
    const afterPassToLw = resolveTacticalPass(
      extraTimeState,
      8,
      saePassUlt.id,
      false,
      () => 0.01
    );
    assert.equal(afterPassToLw.isFinished, false);
    assert.equal(afterPassToLw.isHalftime, false);
    assert.equal(afterPassToLw.extraTimeFinalAttack, true);
    assert.equal(afterPassToLw.ballCarrierSlot, 8);
    assert.ok(afterPassToLw.activeChain, "Pass Ult chain must stay alive during final attack!");

    // 2. From PA during final attack, LW dribbles (Dribble Ult) and SUCCEEDS -> STILL alive!
    const afterDribbleInPa = resolveTacticalDribble(
      afterPassToLw,
      rinDribbleUlt.id,
      false,
      () => 0.01
    );
    assert.equal(afterDribbleInPa.isFinished, false);
    assert.equal(afterDribbleInPa.extraTimeFinalAttack, true);

    // 3. LW passes to ST in PA and SUCCEEDS -> STILL alive!
    const afterPassToSt = resolveTacticalPass(
      afterDribbleInPa,
      9,
      null,
      false,
      () => 0.01
    );
    assert.equal(afterPassToSt.isFinished, false);
    assert.equal(afterPassToSt.extraTimeFinalAttack, true);
    assert.equal(afterPassToSt.ballCarrierSlot, 9);

    // 4. If a DRIBBLE fails during final attack -> match ends immediately!
    const afterDribbleFail = resolveTacticalDribble(
      afterPassToLw,
      null,
      false,
      () => 0.999
    );
    assert.equal(afterDribbleFail.lastResolution?.outcome, "DRIBBLE_FAIL");
    assert.equal(afterDribbleFail.isFinished, true);
    assert.equal(afterDribbleFail.extraTimeFinalAttack, false);

    // 5. If a PASS fails during final attack -> match ends immediately!
    const afterPassFail = resolveTacticalPass(
      afterPassToLw,
      9,
      null,
      false,
      () => 0.999
    );
    assert.equal(afterPassFail.lastResolution?.outcome, "PASS_FAIL");
    assert.equal(afterPassFail.isFinished, true);
    assert.equal(afterPassFail.extraTimeFinalAttack, false);

    // 6. If a SHOOT succeeds (GOAL) -> goal counts & match ends immediately!
    const afterShootGoal = resolveTacticalShoot(
      afterPassToSt,
      kaiserShootUlt.id,
      false,
      () => 0.01
    );
    assert.equal(afterShootGoal.lastResolution?.outcome, "HOME_GOAL");
    assert.equal(afterShootGoal.homeScore, extraTimeState.homeScore + 1);
    assert.equal(afterShootGoal.isFinished, true);
    assert.equal(afterShootGoal.extraTimeFinalAttack, false);

    // 7. If a SHOOT fails (saved/blocked/deflected) -> match ends immediately!
    const afterShootFail = resolveTacticalShoot(
      afterPassToSt,
      kaiserShootUlt.id,
      false,
      () => 0.999
    );
    assert.notEqual(afterShootFail.lastResolution?.outcome, "HOME_GOAL");
    assert.equal(afterShootFail.isFinished, true);
    assert.equal(afterShootFail.extraTimeFinalAttack, false);
    assert.equal(afterShootFail.incomingThreat, null);

    // 8. Normal pass to an attacker in PA when time's up also grants final attack; normal pass to MF outside PA ends match!
    const normalPassToPa = resolveTacticalPass(extraTimeState, 9, null, false, () => 0.01);
    assert.equal(normalPassToPa.isFinished, false);
    assert.equal(normalPassToPa.extraTimeFinalAttack, true);

    const passOutsidePa = resolveTacticalPass(extraTimeState, 6, null, false, () => 0.01);
    assert.equal(passOutsidePa.isFinished, true);
    assert.equal(passOutsidePa.extraTimeFinalAttack, false);

    // 9. 1st half Extra Time (45+3' of +4'): final attack holds Halftime until a play fails!
    const h1Pass = resolveTacticalPass(
      { ...extraTimeState, half: 1 as const, minute: HALF_TIME_MINUTE },
      8,
      null,
      false,
      () => 0.01
    );
    assert.equal(h1Pass.isHalftime, false);
    assert.equal(h1Pass.extraTimeFinalAttack, true);
    const h1Fail = resolveTacticalShoot(h1Pass, null, false, () => 0.999);
    assert.equal(h1Fail.isHalftime, true);
    assert.equal(h1Fail.isFinished, false);
    assert.equal(h1Fail.extraTimeFinalAttack, false);

    // 10. Rival attacker in Home PA during extra time also gets final attack until Home stops pass/dribble/shot!
    const baseDef = createMatchState(RIVAL_STAGES[RIVAL_STAGES.length - 1], lineup, owned, "3-4-3", [], () => 0.9);
    const awayCarrier = baseDef.awayActors[9];
    const rivalExtraTimeDribble = {
      ...baseDef,
      half: 2 as const,
      minute: MATCH_MINUTES,
      inAddedTime: true,
      addedTimeMinutes: 4,
      addedTimeElapsed: 3,
      isKickoffPass: false,
      awayBallCarrierSlot: 9,
      awayActors: baseDef.awayActors.map((a) =>
        a.slotIndex === 9 ? { ...a, pitchX: 24, pitchY: 50 } : a
      ),
      homeActors: baseDef.homeActors.map((a) =>
        a.slotIndex === 8 ? { ...a, pitchX: 22, pitchY: 50 } : a
      ),
      incomingThreat: {
        ...baseDef.incomingThreat!,
        awayActorSlot: 9,
        card: awayCarrier.card,
        intent: "DRIBBLE" as const,
        isKickoffPass: false,
        targetSlot: null,
        targetX: 16, // Inside Home PA!
        targetY: 50,
        timeCost: 3,
        threatAttackPower: 600,
      },
    };
    const afterRivalDribbleInPa = resolveTacticalDefense(rivalExtraTimeDribble, [8], null, false, () => 0.01);
    assert.equal(afterRivalDribbleInPa.lastResolution?.outcome, "RIVAL_DRIBBLE");
    assert.equal(afterRivalDribbleInPa.isFinished, false);
    assert.equal(afterRivalDribbleInPa.extraTimeFinalAttack, true);
    assert.ok(afterRivalDribbleInPa.incomingThreat, "Rival should get their follow-up action in Home PA!");
  });
});

describe("Symmetric User (HOME) vs Computer AI (AWAY) Attack & Defense Logic", () => {
  it("uses identical goal chance, PA shot multipliers, GK balance, pass completion rates, and proximity math for Home and Away", () => {
    // 1. Goal chance is 100% identical regardless of attacking side
    for (const onlyGk of [false, true]) {
      for (const insidePaUlt of [false, true]) {
        for (const [atk, def] of [
          [100, 100],
          [180, 120],
          [80, 180],
        ]) {
          const homeChance = computePaShotGoalChance(atk, def, onlyGk, true, insidePaUlt);
          const awayChance = computePaShotGoalChance(atk, def, onlyGk, false, insidePaUlt);
          assert.equal(
            homeChance,
            awayChance,
            `Expected identical goal chance for Home and Away (onlyGk=${onlyGk}, ult=${insidePaUlt}, ${atk}v${def})`
          );
        }
      }
    }

    // 2. Pass completion rates are 100% identical on mirrored pitch coordinates (including long passes)
    const homeShort = computePassCompletionRates({
      carrierPassSkill: 85,
      passDistance: 18,
      isGkCarrier: false,
      targetRole: "MF",
      targetPitchX: 60,
      targetPaInfo: getPaShotInfo(60, 50),
      defenseThreat: 70,
      attackingSide: "HOME",
    });
    const awayShort = computePassCompletionRates({
      carrierPassSkill: 85,
      passDistance: 18,
      isGkCarrier: false,
      targetRole: "MF",
      targetPitchX: 40,
      targetPaInfo: getAwayPaShotInfo(40, 50),
      defenseThreat: 70,
      attackingSide: "AWAY",
    });
    assert.deepEqual(homeShort, awayShort);

    const homeLong = computePassCompletionRates({
      carrierPassSkill: 85,
      passDistance: 65,
      isGkCarrier: false,
      targetRole: "FW",
      targetPitchX: 88,
      targetPaInfo: getPaShotInfo(88, 50),
      defenseThreat: 60,
      attackingSide: "HOME",
    });
    const awayLong = computePassCompletionRates({
      carrierPassSkill: 85,
      passDistance: 65,
      isGkCarrier: false,
      targetRole: "FW",
      targetPitchX: 12,
      targetPaInfo: getAwayPaShotInfo(12, 50),
      defenseThreat: 60,
      attackingSide: "AWAY",
    });
    assert.deepEqual(homeLong, awayLong);
    assert.ok(awayLong.normalSuccessPct < 50, "AI long passes must drop below 50% just like Home long passes!");

    const openReceiverPass = computePassCompletionRates({
      carrierPassSkill: 50,
      passDistance: 35,
      isGkCarrier: false,
      targetRole: "FW",
      targetPitchX: 60,
      targetPaInfo: getPaShotInfo(60, 50),
      defenseThreat: 0,
      receiverMarked: false,
      attackingSide: "HOME",
    });
    const markedReceiverPass = computePassCompletionRates({
      carrierPassSkill: 50,
      passDistance: 35,
      isGkCarrier: false,
      targetRole: "FW",
      targetPitchX: 60,
      targetPaInfo: getPaShotInfo(60, 50),
      defenseThreat: 0,
      receiverMarked: true,
      attackingSide: "HOME",
    });
    assert.equal(
      openReceiverPass.normalSuccessPct,
      markedReceiverPass.normalSuccessPct + 10,
      "An unmarked receiver should receive a 10-point pass-success bonus"
    );

    const outmatchedPass = computePassCompletionRates({
      carrierPassSkill: 55,
      passDistance: 18,
      isGkCarrier: false,
      targetRole: "MF",
      targetPitchX: 60,
      targetPaInfo: getPaShotInfo(60, 50),
      defenseThreat: 188,
      receiverMarked: true,
      attackingSide: "HOME",
    });
    assert.equal(outmatchedPass.normalSuccessPct, 20);
    assert.equal(outmatchedPass.ultSuccessPct, 20);

    const openPassOutsidePa = computePassCompletionRates({
      carrierPassSkill: 85,
      passDistance: 18,
      isGkCarrier: false,
      targetRole: "FW",
      targetPitchX: 60,
      targetPaInfo: getPaShotInfo(60, 50),
      defenseThreat: 0,
      attackingSide: "HOME",
    });
    const openPassIntoPa = computePassCompletionRates({
      carrierPassSkill: 85,
      passDistance: 18,
      isGkCarrier: false,
      targetRole: "FW",
      targetPitchX: 88,
      targetPaInfo: getPaShotInfo(88, 50),
      defenseThreat: 0,
      attackingSide: "HOME",
    });
    const awayOpenPassIntoPa = computePassCompletionRates({
      carrierPassSkill: 85,
      passDistance: 18,
      isGkCarrier: false,
      targetRole: "FW",
      targetPitchX: 12,
      targetPaInfo: getAwayPaShotInfo(12, 50),
      defenseThreat: 0,
      attackingSide: "AWAY",
    });
    assert.deepEqual(awayOpenPassIntoPa, openPassIntoPa);
    assert.ok(
      openPassOutsidePa.normalSuccessPct > openPassIntoPa.normalSuccessPct + 15,
      `Passing to a player in the PA should be harder than a regular pass (outside=${openPassOutsidePa.normalSuccessPct}%, inside=${openPassIntoPa.normalSuccessPct}%)`
    );
    assert.ok(openPassOutsidePa.ultSuccessPct > openPassIntoPa.ultSuccessPct);

    // 3. Mirrored squads produce identical attack power, GK defense balance, and proximity multipliers!
    const stage = RIVAL_STAGES[0];
    const owned: Record<string, OwnedCardState> = {};
    for (const id of stage.opponentLineup) {
      owned[id] = {
        cardId: id,
        level: stage.opponentLevel,
        stars: stage.opponentStars,
        copies: 1,
        obtainedAt: 0,
      };
    }
    const mirrorMatch = createMatchState(
      stage,
      stage.opponentLineup,
      owned,
      stage.formation,
      [],
      () => 0.1
    );

    // Identical GK defense balance applied to both Home GK and Away GK
    const homeGk = mirrorMatch.homeActors[0];
    const awayGk = mirrorMatch.awayActors[0];
    assert.equal(getGkDefenseBalanceMult(homeGk), GK_DEFENSE_BALANCE_MULT);
    assert.equal(getGkDefenseBalanceMult(awayGk), GK_DEFENSE_BALANCE_MULT);
    assert.equal(
      computeSingleDefenderPower(homeGk, null, 1.2),
      computeSingleDefenderPower(awayGk, null, 1.2)
    );

    // Identical shot power inside PA for mirrored ST (Home at x=88 vs Away at x=12)
    const homeSt = { ...mirrorMatch.homeActors[9], pitchX: 88, pitchY: 50 };
    const awaySt = { ...mirrorMatch.awayActors[9], pitchX: 12, pitchY: 50 };
    const homeShot = computeShotBaseAttackPower(
      homeSt,
      homeSt.card.ults.find((u) => u.category === "SHOOT") ?? null,
      [],
      0.26,
      0.18,
      0.12,
      true,
      getPaShotInfo(88, 50)
    );
    const awayShot = computeShotBaseAttackPower(
      awaySt,
      awaySt.card.ults.find((u) => u.category === "SHOOT") ?? null,
      [],
      0.26,
      0.18,
      0.12,
      true,
      getAwayPaShotInfo(12, 50)
    );
    assert.equal(homeShot.power, awayShot.power);
    assert.equal(homeShot.strikerPaMult, awayShot.strikerPaMult);

    // Identical proximity evaluation when Home vs Away defenders are mirrored
    const mirroredHome = mirrorMatch.homeActors.map((a, idx) => ({
      ...a,
      pitchX: 100 - mirrorMatch.awayActors[idx].pitchX,
      pitchY: mirrorMatch.awayActors[idx].pitchY,
    }));
    const homeProx = evaluateDefenderProximity(mirroredHome, 14, 50, "SHOOT", 4, 50, "HOME");
    const awayProx = evaluateDefenderProximity(mirrorMatch.awayActors, 86, 50, "SHOOT", 96, 50, "AWAY");
    for (let i = 0; i < 11; i++) {
      assert.equal(homeProx[i].proximityMult, awayProx[i].proximityMult);
      assert.equal(homeProx[i].isNearBall, awayProx[i].isNearBall);
    }
    assert.ok(
      Object.values(homeProx).filter((p) => p.isNearBall).length <= 3,
      "Only the three closest defenders within range should be marked as pressing"
    );
  });

  it("does not allow defenders beyond the pass-interception range to press or intercept", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      owned[id] = { cardId: id, level: 1, stars: 0, copies: 1, obtainedAt: 0 };
    }
    const base = createMatchState(
      RIVAL_STAGES[0],
      DEFAULT_STARTER_LINEUP,
      owned,
      "3-4-3",
      [],
      () => 0.9
    );
    const farPassState = {
      ...base,
      phase: "DEFENSE" as const,
      incomingThreat: {
        ...base.incomingThreat!,
        intent: "PASS" as const,
        awayActorSlot: 9,
        targetX: 80,
        targetY: 50,
        isKickoffPass: false,
      },
      awayActors: base.awayActors.map((actor, idx) =>
        idx === 9 ? { ...actor, pitchX: 90, pitchY: 50 } : actor
      ),
      homeActors: base.homeActors.map((actor, idx) =>
        idx === 5 ? { ...actor, pitchX: 40, pitchY: 50 } : actor
      ),
    };

    const options = getSelectablePlayers(farPassState, false);
    assert.equal(
      options.find((option) => option.actor.slotIndex === 5)?.isAvailable,
      false,
      "A defender far beyond both endpoints of the pass lane must be unavailable"
    );
    assert.equal(
      resolveTacticalDefense(farPassState, 5, null, false, () => 0.5),
      farPassState,
      "A far defender alone cannot resolve an interception"
    );
  });

  it("keeps distant defenders out of rival dribble challenges and active pressing", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      owned[id] = { cardId: id, level: 1, stars: 0, copies: 1, obtainedAt: 0 };
    }
    const base = createMatchState(
      RIVAL_STAGES[0],
      DEFAULT_STARTER_LINEUP,
      owned,
      "3-4-3",
      [],
      () => 0.9
    );
    const farDribbleState = {
      ...base,
      phase: "DEFENSE" as const,
      incomingThreat: {
        ...base.incomingThreat!,
        intent: "DRIBBLE" as const,
        awayActorSlot: 9,
        targetX: 80,
        targetY: 50,
        isKickoffPass: false,
      },
      awayActors: base.awayActors.map((actor, idx) =>
        idx === 9 ? { ...actor, pitchX: 90, pitchY: 50 } : actor
      ),
      homeActors: base.homeActors.map((actor, idx) =>
        idx === 5 ? { ...actor, pitchX: 40, pitchY: 50 } : actor
      ),
    };

    assert.equal(
      getSelectablePlayers(farDribbleState, false).find(
        (option) => option.actor.slotIndex === 5
      )?.isAvailable,
      false,
      "A defender beyond the dribble-support range must be unavailable"
    );
    assert.equal(
      resolveTacticalDefense(farDribbleState, 5, null, false, () => 0.5),
      farDribbleState,
      "A distant defender cannot resolve a dribble challenge"
    );

    const pressingLineup = base.homeActors.map((actor, idx) => {
      if (idx < 3) return { ...actor, pitchX: 75, pitchY: 50 };
      if (idx === 5) return { ...actor, pitchX: 50, pitchY: 50 };
      return { ...actor, pitchX: 10 + idx * 2, pitchY: 10 };
    });
    const moved = advancePitchMovement(
      pressingLineup,
      base.awayActors,
      "AWAY",
      80,
      50,
      9
    );
    assert.equal(
      moved.homeActors[5].pitchX,
      56,
      "A defender more than 22 units away should hold its compact defensive line instead of pressing"
    );
  });

  it("gives Computer AI real Ult Chains, Flow Gauge, Counter Bonus, and Defender Exhaustion identical to User", () => {
    const lineup = Array(11).fill("facility_dfc_n");
    lineup[0] = "gagamaru_ssr";
    lineup[5] = "sae_ur";     // PASS + SHOOT
    lineup[9] = "rin_ssr";    // SHOOT + DRIBBLE
    const owned: Record<string, OwnedCardState> = {
      gagamaru_ssr: { cardId: "gagamaru_ssr", level: 1, stars: 2, copies: 3, obtainedAt: 0 },
      sae_ur: { cardId: "sae_ur", level: 1, stars: 2, copies: 3, obtainedAt: 0 },
      rin_ssr: { cardId: "rin_ssr", level: 1, stars: 2, copies: 3, obtainedAt: 0 },
      facility_dfc_n: { cardId: "facility_dfc_n", level: 1, stars: 0, copies: 1, obtainedAt: 0 },
    };

    const customStage = {
      ...RIVAL_STAGES[0],
      formation: "3-4-3" as const,
      opponentLineup: lineup,
      opponentLevel: 1,
      opponentStars: 2,
    };

    const base = createMatchState(customStage, lineup, owned, "3-4-3", [], () => 0.9);
    assert.equal(base.flowGauge, 25);
    assert.equal(base.awayFlowGauge, 25);
    assert.equal(base.awayActiveChain, null);
    assert.deepEqual(base.awayExhaustedDefendersThisPossession, []);

    // 1. Rival completes a PASS ULT -> creates real `awayActiveChain` (+26% bonus) and charges `awayFlowGauge` (+16) identically to Home!
    const saePassUlt = base.awayActors[5].card.ults.find((u) => u.category === "PASS")!;
    const rivalPassUltState = {
      ...base,
      isKickoffPass: false,
      awayBallCarrierSlot: 5,
      awayActors: base.awayActors.map((a) =>
        a.slotIndex === 5
          ? { ...a, pitchX: 40, pitchY: 50 }
          : a.slotIndex === 9
          ? { ...a, pitchX: 20, pitchY: 50 }
          : a
      ),
      incomingThreat: {
        ...base.incomingThreat!,
        awayActorSlot: 5,
        card: base.awayActors[5].card,
        intent: "PASS" as const,
        isKickoffPass: false,
        targetSlot: 9,
        targetShortName: base.awayActors[9].card.shortName,
        targetX: 20,
        targetY: 50,
        suppressesDefense: true,
        ultId: saePassUlt.id,
        ultName: saePassUlt.name,
        ultCategory: "PASS" as const,
        threatAttackPower: 260,
        usedFlow: false,
        timeCost: PASS_DRIBBLE_MINUTES,
      },
    };
    const nearbyPress = getSelectablePlayers(rivalPassUltState, false).find(
      (option) => option.isAvailable
    );
    assert.ok(nearbyPress, "A defender within pass-interception range should be selectable");
    const afterRivalPassUlt = resolveTacticalDefense(
      rivalPassUltState,
      [nearbyPress.actor.slotIndex],
      null,
      false,
      () => 0.05
    );
    assert.equal(afterRivalPassUlt.lastResolution?.outcome, "RIVAL_PASS");
    assert.equal(afterRivalPassUlt.awayActiveChain?.steps.length, 1);
    assert.equal(afterRivalPassUlt.awayActiveChain?.chainBonusPct, 0.26);
    assert.equal(afterRivalPassUlt.awayFlowGauge, 25 + 16);
    assert.equal(afterRivalPassUlt.awayBuildUpBonusPct, 0.18);

    // Next threat is Rin shooting inside Home PA with chain bonus + Sae-Rin combo synergy!
    assert.equal(afterRivalPassUlt.incomingThreat?.intent, "SHOOT");
    assert.equal(afterRivalPassUlt.incomingThreat?.comboCount, 2);

    // 2. Rival Flow >= 100 triggers `usedFlow = true` (×1.32) identically to Home!
    const awayWithFlow = pickAwayThreat(
      afterRivalPassUlt.awayActors,
      afterRivalPassUlt.homeActors,
      afterRivalPassUlt.awayBallCarrierSlot,
      afterRivalPassUlt.awayBuildUpBonusPct,
      afterRivalPassUlt.usedUltKeysThisHalf,
      afterRivalPassUlt.round,
      () => 0.5,
      [],
      false,
      afterRivalPassUlt.awayActiveChain,
      0,
      100
    );
    const awayNoFlow = pickAwayThreat(
      afterRivalPassUlt.awayActors,
      afterRivalPassUlt.homeActors,
      afterRivalPassUlt.awayBallCarrierSlot,
      afterRivalPassUlt.awayBuildUpBonusPct,
      afterRivalPassUlt.usedUltKeysThisHalf,
      afterRivalPassUlt.round,
      () => 0.5,
      [],
      false,
      afterRivalPassUlt.awayActiveChain,
      0,
      0
    );
    assert.equal(awayWithFlow.usedFlow, true);
    assert.equal(awayNoFlow.usedFlow, false);
    assert.ok(
      awayWithFlow.threatAttackPower > Math.round(awayNoFlow.threatAttackPower * 1.28),
      `Expected Rival Flow to boost shot by ×1.32 (${awayWithFlow.threatAttackPower} vs ${awayNoFlow.threatAttackPower})`
    );

    // 3. Home normal pass beating an Away non-Ult defender exhausts that Away defender in `awayExhaustedDefendersThisPossession`!
    const homeAtkBase = {
      ...createMatchState(customStage, lineup, owned, "3-4-3", [], () => 0.1),
      isKickoffPass: false,
      ballCarrierSlot: 5,
      homeActors: base.homeActors.map((a) =>
        a.slotIndex === 5
          ? { ...a, pitchX: 48, pitchY: 50 }
          : a.slotIndex === 9
          ? { ...a, pitchX: 64, pitchY: 50 }
          : a
      ),
      awayActors: base.awayActors.map((a) =>
        a.slotIndex === 2 ? { ...a, pitchX: 63, pitchY: 51 } : a
      ),
    };
    const afterHomePass = resolveTacticalPass(homeAtkBase, 9, null, false, () => 0.05);
    assert.equal(afterHomePass.phase, "ATTACK");
    assert.ok(
      afterHomePass.awayExhaustedDefendersThisPossession.includes(2),
      "Away non-Ult defender who failed to intercept must be exhausted for the rest of Home's possession!"
    );
  });

  it("distributes midfielder passes across multiple open attackers (LW / ST / RW) for both Computer AI and User AUTO", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      owned[id] = { cardId: id, level: 10, stars: 1, copies: 2, obtainedAt: 0 };
    }
    const base = createMatchState(
      RIVAL_STAGES[0], // 4-3-3: slot 6 CDM at center, slots 8 LW / 9 ST / 10 RW
      DEFAULT_STARTER_LINEUP,
      owned,
      "3-4-3",
      [],
      () => 0.9
    );

    // 1. Computer AI central midfielder (slot 5 Reo) with LW(8), ST(9), RW(10) open near PA -> spreads across all 3!
    const aiMidActors = base.awayActors.map((a) =>
      a.slotIndex === 5
        ? { ...a, pitchX: 48, pitchY: 50 }
        : a.slotIndex === 8
        ? { ...a, pitchX: 22, pitchY: 24 }
        : a.slotIndex === 9
        ? { ...a, pitchX: 18, pitchY: 50 }
        : a.slotIndex === 10
        ? { ...a, pitchX: 22, pitchY: 76 }
        : a
    );
    const farHomeDefenders = base.homeActors.map((h) => ({
      ...h,
      pitchX: h.role === "GK" ? 6 : 8,
      pitchY: 5,
    }));

    const aiTargets = new Set<number>();
    for (let i = 0; i < 30; i++) {
      const sample = (i + 0.5) / 30;
      const threat = pickAwayThreat(
        aiMidActors,
        farHomeDefenders,
        5,
        0,
        [],
        1,
        () => sample
      );
      if (threat.intent === "PASS" && threat.targetSlot !== null) {
        aiTargets.add(threat.targetSlot);
      }
    }
    assert.ok(
      aiTargets.size >= 3,
      `Expected AI midfielder to distribute passes across >= 3 attackers, got slots [${Array.from(aiTargets).join(", ")}]`
    );

    // 2. User AUTO central midfielder (slot 5) with LW(8), ST(9), RW(10) open near PA -> also spreads across all 3!
    const homeMidState = {
      ...base,
      phase: "ATTACK" as const,
      isKickoffPass: false,
      ballCarrierSlot: 5,
      homeActors: base.homeActors.map((a) =>
        a.slotIndex === 5
          ? { ...a, pitchX: 52, pitchY: 50 }
          : a.slotIndex === 8
          ? { ...a, pitchX: 78, pitchY: 24 }
          : a.slotIndex === 9
          ? { ...a, pitchX: 82, pitchY: 50 }
          : a.slotIndex === 10
          ? { ...a, pitchX: 78, pitchY: 76 }
          : a
      ),
      awayActors: base.awayActors.map((a) => ({
        ...a,
        pitchX: a.role === "GK" ? 94 : 92,
        pitchY: 5,
      })),
    };

    const autoTargets = new Set<number>();
    for (let i = 0; i < 30; i++) {
      const sample = (i + 0.5) / 30;
      const choice = chooseSmartAutoPassTarget(homeMidState, false, () => sample);
      if (choice) autoTargets.add(choice.targetSlot);
    }
    assert.ok(
      autoTargets.size >= 2,
      `Expected User AUTO midfielder to distribute passes across multiple attackers, got slots [${Array.from(autoTargets).join(", ")}]`
    );
  });
});

describe("Multi-Account, Team Z Starters & Async PvP Support", () => {
  it("uses all 11 canonical Team Z N cards in a 4-3-3 default starter lineup with zero out-of-position players", () => {
    const expectedTeamZ = [
      "iemon_n",
      "gagamaru_n",
      "raichi_n",
      "kuon_n",
      "igarashi_n",
      "chigiri_n",
      "imamura_n",
      "bachira_n",
      "naruhaya_n",
      "isagi_n",
      "kunigami_n",
    ];
    assert.equal(STARTER_CARD_IDS.length, 11);
    assert.deepEqual([...STARTER_CARD_IDS].sort(), [...expectedTeamZ].sort());
    assert.equal(DEFAULT_STARTER_FORMATION, "4-3-3");
    assert.equal(DEFAULT_STARTER_LINEUP.length, 11);

    for (const id of STARTER_CARD_IDS) {
      const card = CARD_BY_ID[id];
      assert.ok(card, `Starter card ${id} must exist`);
      assert.equal(card.rarity, "N", `Starter card ${id} must be rarity N`);
    }

    const owned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      owned[id] = { cardId: id, level: 1, stars: 0, copies: 1, obtainedAt: 0 };
    }
    // Every starter in DEFAULT_STARTER_LINEUP must be BEST or FIT in 4-3-3 (never OUT)
    const match = createMatchState(
      RIVAL_STAGES[0],
      DEFAULT_STARTER_LINEUP,
      owned,
      DEFAULT_STARTER_FORMATION,
      [],
      () => 0.1
    );
    const outOfPos = match.homeActors.filter((a) => a.computed.affinity === "OUT");
    assert.equal(outOfPos.length, 0, "Team Z 4-3-3 starter XI must have 0 out-of-position players");
  });

  it("validates and normalizes Account No. and Password rules cleanly", () => {
    assert.equal(normalizeAccountNo("  bl-10001 "), "BL-10001");
    assert.equal(validateAccountNo("isagi_11").valid, true);
    assert.equal(validateAccountNo("BL-10001").normalized, "BL-10001");
    assert.equal(validateAccountNo("ab").valid, false);
    assert.equal(validateAccountNo("bad space!").valid, false);
    assert.equal(
      accountNoToEmail("BL-10001"),
      "bl-10001@accounts.bluelock-arena.local"
    );
    assert.equal(validatePassword("12345").valid, false);
    assert.equal(validatePassword("egoist11").valid, true);
    assert.equal(validateEmail("Isagi@BlueLock.jp").normalized, "isagi@bluelock.jp");
    assert.equal(validateEmail("not-an-email").valid, false);
    assert.deepEqual(resolveAuthEmail("  Player@Example.com "), {
      valid: true,
      email: "player@example.com",
      isRealEmail: true,
      error: undefined,
    });
    assert.deepEqual(resolveAuthEmail("BL-10001"), {
      valid: true,
      email: "bl-10001@accounts.bluelock-arena.local",
      isRealEmail: false,
      error: undefined,
    });
  });

  it("applies per-card opponentCardStates in createMatchState for Async PvP squads", () => {
    const owned: Record<string, OwnedCardState> = {};
    for (const id of STARTER_CARD_IDS) {
      owned[id] = { cardId: id, level: 1, stars: 0, copies: 1, obtainedAt: 0 };
    }

    const basePvpStage = {
      ...RIVAL_STAGES[0],
      id: "pvp_test_user",
      opponentLevel: 1,
      opponentStars: 0,
      opponentLineup: [...DEFAULT_STARTER_LINEUP],
      formation: "4-3-3" as const,
      opponentCardStates: {
        isagi_n: { level: 1, stars: 5 },
        iemon_n: { level: 1, stars: 0 },
      },
    };

    const match = createMatchState(
      basePvpStage,
      DEFAULT_STARTER_LINEUP,
      owned,
      "4-3-3",
      [],
      () => 0.1
    );

    const awaySt = match.awayActors[9]; // isagi_n with ★5 override
    const homeSt = match.homeActors[9]; // isagi_n with ★0
    const awayGk = match.awayActors[0]; // iemon_n with ★0 override
    const homeGk = match.homeActors[0]; // iemon_n with ★0

    assert.equal(awaySt.card.id, "isagi_n");
    assert.ok(
      awaySt.computed.ovr > homeSt.computed.ovr,
      `Expected ★5 Async PvP opponent ST (${awaySt.computed.ovr}) > ★0 home ST (${homeSt.computed.ovr})`
    );
    assert.equal(awayGk.computed.ovr, homeGk.computed.ovr);
  });
});
