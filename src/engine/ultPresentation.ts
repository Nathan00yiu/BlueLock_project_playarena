import type { CharacterCard, UltCategory } from "../data/characters.ts";
import type {
  ActionParticipant,
  RivalUltShowcaseData,
  RoundResolution,
  UltVsClashData,
} from "./matchEngine.ts";

export type GameSpeed = 0.5 | 1 | 2;

export const GAME_SPEED_OPTIONS: readonly GameSpeed[] = [0.5, 1, 2];

/** Scales a base 1x duration (ms or seconds) inversely by match playback speed (0.5x -> 2x duration, 2x -> 0.5x duration). */
export function scaleByGameSpeed(baseValue: number, speed: GameSpeed): number {
  return baseValue / speed;
}

export interface UltTypeMeta {
  category: UltCategory;
  /** Human-readable Ult type label shown in activation & result screens */
  label: string;
  /** Short badge label */
  shortLabel: string;
  /** Tactical role tagline */
  tagline: string;
  /** Primary theme color for this Ult category */
  color: string;
}

export const ULT_TYPE_META: Record<UltCategory, UltTypeMeta> = {
  PASS: {
    category: "PASS",
    label: "PASS ULT",
    shortLabel: "PASS",
    tagline: "PLAYMAKER // PASSING ULTIMATE",
    color: "#A855F7",
  },
  DRIBBLE: {
    category: "DRIBBLE",
    label: "DRIBBLE ULT",
    shortLabel: "DRIBBLE",
    tagline: "BREAKTHROUGH // DRIBBLING ULTIMATE",
    color: "#34D399",
  },
  DEFENSE: {
    category: "DEFENSE",
    label: "DEFENSE ULT",
    shortLabel: "DEFENSE",
    tagline: "LOCKDOWN // DEFENSIVE ULTIMATE",
    color: "#38BDF8",
  },
  SHOOT: {
    category: "SHOOT",
    label: "SHOOTING ULT",
    shortLabel: "SHOOTING",
    tagline: "FINISHER // SHOOTING ULTIMATE",
    color: "#F5C451",
  },
};

export interface UltVerdict {
  succeeded: boolean;
  /** Big unmistakable verdict headline ("SUCCESS!!" | "FAILED!!") */
  statusLabel: "SUCCESS!!" | "FAILED!!";
  /** Action-specific Ult verdict headline (e.g. "ULT PASS SUCCESS!!", "ULT SHOOTING FAILED!!") */
  stampLabel: string;
  /** Concise short tag ("SUCCESS" | "FAILED") */
  shortStatus: "SUCCESS" | "FAILED";
  /** Football-specific outcome detail (e.g. "SUPER GOAL!!", "PASS COMPLETED", "INTERCEPTED") */
  detailLabel: string;
  /** Accent color for the verdict stamp & border */
  accentColor: string;
}

/**
 * Formats the action-specific Ult verdict stamp wording:
 * - Home: "ULT PASS SUCCESS!!", "ULT DRIBBLE SUCCESS!!", "ULT SHOOTING SUCCESS!!", "ULT DEFENSE SUCCESS!!" (or FAILED!!)
 * - Rival: "RIVAL ULT PASS SUCCESS!!", etc.
 */
export function formatUltVerdictStamp(
  category: UltCategory,
  succeeded: boolean,
  isRival = false
): string {
  const actionWord = ULT_TYPE_META[category].shortLabel;
  const outcomeWord = succeeded ? "SUCCESS!!" : "FAILED!!";
  return isRival
    ? `RIVAL ULT ${actionWord} ${outcomeWord}`
    : `ULT ${actionWord} ${outcomeWord}`;
}

export interface ActivatedUltPresentation {
  playerCard: CharacterCard;
  playerName: string;
  playerShortName: string;
  playerJapaneseName: string;
  playerPosition: string;
  playerRarity: string;
  playerJerseyNumber: string;
  /** Primary recognizable player portrait/cutout image for the activation screen */
  playerImage: string;
  ultName: string;
  ultCategory: UltCategory;
  ultTypeMeta: UltTypeMeta;
  impactWord: string;
  panelImage: string;
  fallbackPortrait: string;
  actorAccentColor: string;
  verdict: UltVerdict;
}

/** Returns the sharpest recognizable player portrait/cutout image for a card. */
export function getPlayerPortraitImage(card: CharacterCard): string {
  return card.cutoutImage || card.thumbImage || card.panelImage || "";
}

/**
 * Resolves the canonical UltCategory for a participant or resolution.
 */
export function resolveUltCategory(
  resolution: RoundResolution,
  participant?: ActionParticipant | null
): UltCategory {
  if (participant?.ultCategory) return participant.ultCategory;
  if (resolution.actionType === "PASS_ULT") return "PASS";
  if (resolution.actionType === "DRIBBLE_ULT") return "DRIBBLE";
  if (resolution.actionType === "SHOOT_ULT") return "SHOOT";
  if (resolution.phase === "DEFENSE" || resolution.actionType === "DEFENSE") {
    return "DEFENSE";
  }
  return "SHOOT";
}

/**
 * Picks the primary newly-activated Ult participant (lead defender on DEFENSE,
 * finishing/current attacker on ATTACK).
 */
export function getPrimaryUltParticipant(
  resolution: RoundResolution
): ActionParticipant | null {
  const ultPlayers = resolution.ultParticipants;
  if (ultPlayers.length === 0) return null;
  return (
    ultPlayers.find((p) => p.isLead) ?? ultPlayers[ultPlayers.length - 1]
  );
}

/**
 * Finds the exact impact word for an activated Ult skill on the actor's card.
 */
export function findUltImpactWord(
  participant: ActionParticipant,
  category: UltCategory
): string {
  const matched =
    participant.actor.card.ults.find(
      (u) => u.name === participant.actionName
    ) ?? participant.actor.card.ults.find((u) => u.category === category);
  if (matched?.impactWord) return matched.impactWord;
  return category === "DEFENSE"
    ? participant.actor.card.defenseUlt.impactWord
    : participant.actor.card.attackUlt.impactWord;
}

/**
 * Computes whether a Home Ult succeeded or failed across all 4 Ult types:
 * PASS, DRIBBLE, DEFENSE, and SHOOT.
 */
export function evaluateHomeUltVerdict(
  resolution: RoundResolution,
  category: UltCategory
): UltVerdict {
  const { outcome, shotTier, ballRecovered } = resolution;

  if (category === "PASS" && resolution.actionType === "PASS_ULT") {
    const succeeded = outcome === "GOOD_PASS" || outcome === "NORMAL_PASS";
    return succeeded
      ? {
          succeeded: true,
          statusLabel: "SUCCESS!!",
          stampLabel: formatUltVerdictStamp("PASS", true),
          shortStatus: "SUCCESS",
          detailLabel: "PASS COMPLETED — CHAIN READY",
          accentColor: "#00FFA3",
        }
      : {
          succeeded: false,
          statusLabel: "FAILED!!",
          stampLabel: formatUltVerdictStamp("PASS", false),
          shortStatus: "FAILED",
          detailLabel: ballRecovered ? "PASS DEFLECTED (LOOSE BALL)" : "PASS INTERCEPTED",
          accentColor: "#FF1E56",
        };
  }

  if (category === "DRIBBLE" && resolution.actionType === "DRIBBLE_ULT") {
    const succeeded = outcome === "GOOD_DRIBBLE" || outcome === "NORMAL_DRIBBLE";
    return succeeded
      ? {
          succeeded: true,
          statusLabel: "SUCCESS!!",
          stampLabel: formatUltVerdictStamp("DRIBBLE", true),
          shortStatus: "SUCCESS",
          detailLabel: "DRIBBLE BREAKTHROUGH",
          accentColor: "#00FFA3",
        }
      : {
          succeeded: false,
          statusLabel: "FAILED!!",
          stampLabel: formatUltVerdictStamp("DRIBBLE", false),
          shortStatus: "FAILED",
          detailLabel: ballRecovered ? "DRIBBLE DEFLECTED (LOOSE BALL)" : "DRIBBLE STOPPED",
          accentColor: "#FF1E56",
        };
  }

  if (category === "DEFENSE" || resolution.phase === "DEFENSE") {
    const succeeded = outcome === "HOME_DEFENSE_SAVE";
    if (succeeded) {
      const detailLabel =
        shotTier === "STEAL"
          ? "CLEAN STEAL!!"
          : shotTier === "SUPER_CLEAR"
          ? "SUPER CLEAR!!"
          : "BLOCKED / INTERCEPTED";
      return {
        succeeded: true,
        statusLabel: "SUCCESS!!",
        stampLabel: formatUltVerdictStamp("DEFENSE", true),
        shortStatus: "SUCCESS",
        detailLabel,
        accentColor: "#00FFA3",
      };
    }
    const detailLabel =
      outcome === "AWAY_GOAL"
        ? "SHOT CONCEDED"
        : outcome === "RIVAL_PASS"
        ? "RIVAL PASS THROUGH"
        : outcome === "RIVAL_DRIBBLE"
        ? "RIVAL BROKE PAST"
        : "DEFENSE BROKEN";
    return {
      succeeded: false,
      statusLabel: "FAILED!!",
      stampLabel: formatUltVerdictStamp("DEFENSE", false),
      shortStatus: "FAILED",
      detailLabel,
      accentColor: "#FF1E56",
    };
  }

  // SHOOTING ULT (or chained shot finisher)
  const succeeded = outcome === "HOME_GOAL";
  if (succeeded) {
    return {
      succeeded: true,
      statusLabel: "SUCCESS!!",
      stampLabel: formatUltVerdictStamp("SHOOT", true),
      shortStatus: "SUCCESS",
      detailLabel: shotTier === "SUPER_GOAL" ? "SUPER GOAL!!" : "GOAL!!",
      accentColor: shotTier === "SUPER_GOAL" ? "#F5C451" : "#00FFA3",
    };
  }

  return {
    succeeded: false,
    statusLabel: "FAILED!!",
    stampLabel: formatUltVerdictStamp("SHOOT", false),
    shortStatus: "FAILED",
    detailLabel:
      outcome === "HOME_CLOSE_MISS"
        ? "CROSSBAR // CLOSE MISS"
        : "SHOT SAVED / BLOCKED",
    accentColor: "#FF1E56",
  };
}

/**
 * Computes whether an uncontested Rival Ult succeeded or failed across all 4 Ult types.
 */
export function evaluateRivalUltVerdict(
  resolution: RoundResolution,
  rivalUlt: RivalUltShowcaseData
): UltVerdict {
  const { outcome } = resolution;
  const category = rivalUlt.ultCategory;

  if (category === "PASS") {
    const succeeded = outcome === "RIVAL_PASS";
    return succeeded
      ? {
          succeeded: true,
          statusLabel: "SUCCESS!!",
          stampLabel: formatUltVerdictStamp("PASS", true, true),
          shortStatus: "SUCCESS",
          detailLabel: "RIVAL PASS COMPLETED",
          accentColor: "#FF1E56",
        }
      : {
          succeeded: false,
          statusLabel: "FAILED!!",
          stampLabel: formatUltVerdictStamp("PASS", false, true),
          shortStatus: "FAILED",
          detailLabel: "INTERCEPTED BY BLUE LOCK",
          accentColor: "#00FFA3",
        };
  }

  if (category === "DRIBBLE") {
    const succeeded = outcome === "RIVAL_DRIBBLE";
    return succeeded
      ? {
          succeeded: true,
          statusLabel: "SUCCESS!!",
          stampLabel: formatUltVerdictStamp("DRIBBLE", true, true),
          shortStatus: "SUCCESS",
          detailLabel: "RIVAL BREAKTHROUGH",
          accentColor: "#FF1E56",
        }
      : {
          succeeded: false,
          statusLabel: "FAILED!!",
          stampLabel: formatUltVerdictStamp("DRIBBLE", false, true),
          shortStatus: "FAILED",
          detailLabel: "STOPPED BY BLUE LOCK",
          accentColor: "#00FFA3",
        };
  }

  if (category === "DEFENSE") {
    const succeeded =
      outcome === "DRIBBLE_FAIL" ||
      outcome === "PASS_FAIL" ||
      outcome === "HOME_SAVED" ||
      outcome === "HOME_CLOSE_MISS";
    return succeeded
      ? {
          succeeded: true,
          statusLabel: "SUCCESS!!",
          stampLabel: formatUltVerdictStamp("DEFENSE", true, true),
          shortStatus: "SUCCESS",
          detailLabel: "RIVAL STOPPED YOUR PLAY",
          accentColor: "#FF1E56",
        }
      : {
          succeeded: false,
          statusLabel: "FAILED!!",
          stampLabel: formatUltVerdictStamp("DEFENSE", false, true),
          shortStatus: "FAILED",
          detailLabel: "BLUE LOCK BROKE THROUGH",
          accentColor: "#00FFA3",
        };
  }

  // RIVAL SHOOTING ULT
  const succeeded = outcome === "AWAY_GOAL" || rivalUlt.scored;
  return succeeded
    ? {
        succeeded: true,
        statusLabel: "SUCCESS!!",
        stampLabel: formatUltVerdictStamp("SHOOT", true, true),
        shortStatus: "SUCCESS",
        detailLabel: "RIVAL GOAL!!",
        accentColor: "#FF1E56",
      }
    : {
        succeeded: false,
        statusLabel: "FAILED!!",
        stampLabel: formatUltVerdictStamp("SHOOT", false, true),
        shortStatus: "FAILED",
        detailLabel: "SAVED BY BLUE LOCK!!",
        accentColor: "#00FFA3",
      };
}

/**
 * Builds complete presentation data for a Home Ult Cut-In (Step 1 intro + Step 2 image & verdict).
 */
export function buildHomeUltPresentation(
  resolution: RoundResolution
): ActivatedUltPresentation | null {
  const lead = getPrimaryUltParticipant(resolution);
  if (!lead) return null;

  const ultCategory = resolveUltCategory(resolution, lead);
  const ultTypeMeta = ULT_TYPE_META[ultCategory];
  const verdict = evaluateHomeUltVerdict(resolution, ultCategory);
  const impactWord = findUltImpactWord(lead, ultCategory);
  const panelImage = lead.panelImage || lead.actor.card.panelImage || "";
  const playerImage = getPlayerPortraitImage(lead.actor.card);

  return {
    playerCard: lead.actor.card,
    playerName: lead.actor.card.name,
    playerShortName: lead.actor.card.shortName,
    playerJapaneseName: lead.actor.card.japaneseName,
    playerPosition: lead.actor.slotLabel || lead.actor.card.bestPosition,
    playerRarity: lead.actor.card.rarity,
    playerJerseyNumber: lead.actor.card.jerseyNumber,
    playerImage,
    ultName: lead.actionName,
    ultCategory,
    ultTypeMeta,
    impactWord,
    panelImage,
    fallbackPortrait: playerImage,
    actorAccentColor: lead.actor.card.accentColor,
    verdict,
  };
}

/**
 * Builds presentation metadata for both sides of an Ult-vs-Ult clash.
 */
export function buildClashUltSummary(
  resolution: RoundResolution,
  clash: UltVsClashData
): {
  homeMeta: UltTypeMeta;
  awayMeta: UltTypeMeta;
  homePlayerImage: string;
  awayPlayerImage: string;
  homeWon: boolean;
  homeVerdict: UltVerdict;
  awayVerdict: UltVerdict;
} {
  const homeMeta = ULT_TYPE_META[clash.homeSide.ultCategory];
  const awayMeta = ULT_TYPE_META[clash.awaySide.ultCategory];
  const homePlayerImage = getPlayerPortraitImage(clash.homeSide.actor.card);
  const awayPlayerImage = getPlayerPortraitImage(clash.awaySide.actor.card);
  const homeWon = clash.winner === "HOME";

  const homeVerdict = evaluateHomeUltVerdict(
    resolution,
    clash.homeSide.ultCategory
  );
  // Ensure clash winner is authoritative even if outcome labels vary
  const normalizedHomeVerdict: UltVerdict = {
    ...homeVerdict,
    succeeded: homeWon,
    statusLabel: homeWon ? "SUCCESS!!" : "FAILED!!",
    stampLabel: formatUltVerdictStamp(clash.homeSide.ultCategory, homeWon),
    shortStatus: homeWon ? "SUCCESS" : "FAILED",
    accentColor: homeWon ? "#00FFA3" : "#FF1E56",
  };

  const awayVerdict: UltVerdict = {
    succeeded: !homeWon,
    statusLabel: !homeWon ? "SUCCESS!!" : "FAILED!!",
    stampLabel: formatUltVerdictStamp(clash.awaySide.ultCategory, !homeWon),
    shortStatus: !homeWon ? "SUCCESS" : "FAILED",
    detailLabel: !homeWon
      ? `${awayMeta.label} WON CLASH`
      : `${awayMeta.label} OVERPOWERED`,
    accentColor: !homeWon ? "#FF1E56" : "#64748B",
  };

  return {
    homeMeta,
    awayMeta,
    homePlayerImage,
    awayPlayerImage,
    homeWon,
    homeVerdict: normalizedHomeVerdict,
    awayVerdict,
  };
}
