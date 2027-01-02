import type { CharacterKey, Position, Rarity, UltSkill } from "./characters";

export type UltCategory = "SHOOT" | "PASS" | "DRIBBLE" | "DEFENSE";

export interface CharacterUlt {
  /** Unique slot key on this card ("ult1" | "ult2") so each Ult can be used once per half */
  id: string;
  category: UltCategory;
  name: string;
  subtitle: string;
  impactWord: string;
  multiplier: number;
  description: string;
}

interface SecondaryUltSeed {
  category: UltCategory;
  name: string;
  subtitle: string;
  impactWord: string;
  /** Offset added to base ult multiplier (e.g. -0.04 or +0.02) */
  multiplier: number;
  description: string;
}

/**
 * Primary Ult category for each character's base Ult1:
 * - Pure playmakers default to PASS (can chain into a teammate's Pass/Shoot Ult!)
 * - Pure defenders/GKs/CDM default to DEFENSE
 * - Pure strikers default to SHOOT
 */
const PRIMARY_ULT_CATEGORY: Partial<Record<CharacterKey, UltCategory>> = {
  sae: "PASS",
  hiori: "PASS",
  charles: "PASS",
  ness: "PASS",
  kurona: "PASS",
  reo: "PASS",
  nanase: "PASS",
  kiyora: "PASS",
  hugo: "PASS",
  snuffy: "PASS",
  cavasoz: "PASS",
  keisuke_wanima: "PASS",
  kuso: "PASS",
  grim: "PASS",
  gesner: "PASS",
  // Dribble specialists on lower rarities still get DRIBBLE or SHOOT
  bachira: "DRIBBLE",
  chigiri: "DRIBBLE",
  tsurugi: "DRIBBLE",
  luna: "DRIBBLE",
  imamura: "DRIBBLE",
  // Defense specialists
  aiku: "DEFENSE",
  niko: "DEFENSE",
  aryu: "DEFENSE",
  gagamaru: "DEFENSE",
  raichi: "DEFENSE",
  tokimitsu: "DEFENSE",
  lorenzo: "DEFENSE",
  karasu: "DEFENSE",
  kuon: "DEFENSE",
  igarashi: "DEFENSE",
  bluelockman: "DEFENSE",
  iemon: "DEFENSE",
  fukaku: "DEFENSE",
  blake: "DEFENSE",
  silva: "DEFENSE",
  nio: "DEFENSE",
  darai: "DEFENSE",
  neru: "DEFENSE",
  bello: "DEFENSE",
  oboabona: "DEFENSE",
  leyden: "DEFENSE",
  exum: "DEFENSE",
  facility_dfl: "DEFENSE",
  facility_dfc: "DEFENSE",
  facility_dfr: "DEFENSE",
};

/**
 * Second Ult unlocked exclusively for SSR and UR cards (N / R / SR have 1 Ult; SSR / UR have 2 Ults!).
 * Supports PASS + SHOOT, DRIBBLE + SHOOT, BOTH SHOOT, DEFENSE + DRIBBLE/PASS, or BOTH DEFENSE.
 */
const SECOND_ULT_SEEDS: Partial<Record<CharacterKey, SecondaryUltSeed>> = {
  // Tactical Striker (SHOOT + PASS -> enables Sae Pass -> Isagi Pass -> Rin Shoot 3-Ult chains!)
  isagi: {
    category: "PASS",
    name: "Metavision Blindspot Feed",
    subtitle: "4D LINK-UP",
    impactWord: "DIRECT LINK!!",
    multiplier: 1.58,
    description: "Reads the rival backline and threads an instant one-touch pass to an open striker in the PA.",
  },
  // Dual-Shoot Pure Finishers (2 SHOOT ULTS)
  kaiser: {
    category: "SHOOT",
    name: "Kaiser Impact: Beinschuss",
    subtitle: "WORLD #1 SWING",
    impactWord: "BEINSCHUSS!!",
    multiplier: 1.74,
    description: "Blasts an impossible zero-windup straight rocket straight through the needle's eye.",
  },
  noa: {
    category: "SHOOT",
    name: "Left-Foot Logical Cannon",
    subtitle: "100% AMBIDEXTROUS",
    impactWord: "ZERO LOGIC!!",
    multiplier: 1.78,
    description: "Fires an identically lethal weak-foot laser with mathematical perfection.",
  },
  barou: {
    category: "SHOOT",
    name: "King's Chop Thunderbolt",
    subtitle: "28M GOLDEN ZONE",
    impactWord: "BOW DOWN!!",
    multiplier: 1.58,
    description: "Bludgeons a ferocious dipping knuckle drive from the edge of his kingdom.",
  },
  nagi: {
    category: "SHOOT",
    name: "Zero-Spin Black Hole Volley",
    subtitle: "MIRACLE TRAP",
    impactWord: "DEAD STOP!!",
    multiplier: 1.6,
    description: "Kills every ounce of spin mid-air and whips an impossible rising volley.",
  },
  shidou: {
    category: "SHOOT",
    name: "Dragon Header Overdrive",
    subtitle: "PENALTY BOX DEMON",
    impactWord: "EXPLODE!!",
    multiplier: 1.62,
    description: "Contorts mid-air inside the box to detonate an unstoppable diving strike.",
  },
  kunigami: {
    category: "SHOOT",
    name: "Ambidextrous Left Hammer",
    subtitle: "WILD CARD POWER",
    impactWord: "SMASH!!",
    multiplier: 1.56,
    description: "Unleashes a bone-rattling left-foot power shot built in the Wild Card chamber.",
  },
  chris_prince: {
    category: "SHOOT",
    name: "Perfect Hero Thunder Drive",
    subtitle: "WORLD #2 POWER",
    impactWord: "PERFECT!!",
    multiplier: 1.74,
    description: "Launches a blistering full-power volley backed by peak athletic physique.",
  },
  bunny: {
    category: "SHOOT",
    name: "Sky-Hopper Meteor Header",
    subtitle: "HIGHEST POINT",
    impactWord: "METEOR!!",
    multiplier: 1.74,
    description: "Hangs above the entire defense to hammer a downward aerial missile.",
  },
  // Dribble + Shoot Demons
  rin: {
    category: "DRIBBLE",
    name: "Destroyer Puppeteer Break",
    subtitle: "FLOW DRIBBLE",
    impactWord: "DESTROY!!",
    multiplier: 1.62,
    description: "Slices straight past markers in Destroyer Flow, surging right up to the Penalty Area.",
  },
  bachira: {
    category: "SHOOT",
    name: "Bee Shot: Monster Spin",
    subtitle: "FC BARCHA FINISHER",
    impactWord: "BEE SHOT!!",
    multiplier: 1.62,
    description: "Curves a wicked Ginga-spun strike around the keeper's fingertips.",
  },
  chigiri: {
    category: "SHOOT",
    name: "44° Panther Snipe",
    subtitle: "GOLDEN FORMULA",
    impactWord: "44° SNIPE!!",
    multiplier: 1.62,
    description: "Cuts inside to his exact 44-degree sweet spot and whips a laser top-corner.",
  },
  yukimiya: {
    category: "DRIBBLE",
    name: "1v1 Street Emperor Break",
    subtitle: "UNSTOPPABLE ISO",
    impactWord: "EMPEROR!!",
    multiplier: 1.6,
    description: "Rips past the defender in a blinding 1v1 street dribble straight into the PA.",
  },
  otoya: {
    category: "DRIBBLE",
    name: "Shadow Ninja Ghost Step",
    subtitle: "ZERO PRESENCE",
    impactWord: "GHOSTED!!",
    multiplier: 1.58,
    description: "Vanishes out of the defender's vision to glide directly into the penalty box.",
  },
  lavinho: {
    category: "DRIBBLE",
    name: "Brazilian Ginga Butterfly",
    subtitle: "PURE RHYTHM",
    impactWord: "GINGA!!",
    multiplier: 1.76,
    description: "Dances effortlessly past multiple defenders to arrive unchallenged at the PA.",
  },
  loki: {
    category: "DRIBBLE",
    name: "Godspeed: Light-Break Surge",
    subtitle: "WORLD FIVE SPEED",
    impactWord: "LIGHTSPEED!!",
    multiplier: 1.76,
    description: "Blurs past the entire backline in two strides, teleporting right in front of goal.",
  },
  teddy: {
    category: "DRIBBLE",
    name: "Hyper-Agility Wing Surge",
    subtitle: "CHELBLUE BLUR",
    impactWord: "BLITZ!!",
    multiplier: 1.74,
    description: "Snaps impossible high-speed cuts along the flank to breach the Penalty Area.",
  },
  // Playmaker MFs (PASS + SHOOT / DRIBBLE / DEFENSE)
  sae: {
    category: "SHOOT",
    name: "Beautiful Destruction",
    subtitle: "ZERO-ANGLE CURVER",
    impactWord: "BEAUTIFUL!!",
    multiplier: 1.74,
    description: "Curls an algebraically impossible outside-foot finisher inside the far post.",
  },
  reo: {
    category: "SHOOT",
    name: "Chameleon Gyro Strike",
    subtitle: "99% COPY FINISH",
    impactWord: "CHAMELEON!!",
    multiplier: 1.58,
    description: "Replicates elite strikers' shooting form to curl a sudden finish on target.",
  },
  hiori: {
    category: "DRIBBLE",
    name: "Ice-Cold Velvet Cut",
    subtitle: "ULTRA-SADIST FLOW",
    impactWord: "SILKY!!",
    multiplier: 1.58,
    description: "Glides past aggressive presses with ice-cold feints to open the PA passing lane.",
  },
  charles: {
    category: "DRIBBLE",
    name: "Imp Contrarian Feint",
    subtitle: "UNREADABLE RHYTHM",
    impactWord: "TRICKED!!",
    multiplier: 1.6,
    description: "Fakes the logical pass and slips right past the marker into dangerous space.",
  },
  ness: {
    category: "DRIBBLE",
    name: "Phantom Ankle Turn",
    subtitle: "FLEXIBLE MAGIC",
    impactWord: "SPELLBOUND!!",
    multiplier: 1.58,
    description: "Twists on flexible ankles to spin past defenders and open a magical through lane.",
  },
  kurona: {
    category: "DRIBBLE",
    name: "Shark-Speed Orbit Cut",
    subtitle: "SHORT-BURST TURN",
    impactWord: "SHARK TURN!!",
    multiplier: 1.56,
    description: "Explodes on a dime to shake off tight marking and surge beside the striker.",
  },
  snuffy: {
    category: "SHOOT",
    name: "Crown Messenger: Checkmate",
    subtitle: "ALL-ROUND MASTER",
    impactWord: "CHECKMATE!!",
    multiplier: 1.75,
    description: "Executes the final winning move of his tactical blueprint with a clinical finish.",
  },
  hugo: {
    category: "DEFENSE",
    name: "Center-of-Gravity Steal",
    subtitle: "NEW GEN XI ANCHOR",
    impactWord: "OFF-BALANCE!!",
    multiplier: 1.68,
    description: "Collapses the attacker's balance at the tipping point to strip possession cleanly.",
  },
  agi: {
    category: "PASS",
    name: "Doctor's Aerial Flick-On",
    subtitle: "MANSHINE LINK",
    impactWord: "DIAGNOSED!!",
    multiplier: 1.58,
    description: "Uses towering height to nod a surgical flick pass straight into a striker's stride.",
  },
  onazi: {
    category: "DEFENSE",
    name: "Acrobatic Goal-Line Rescue",
    subtitle: "SKY EAGLE TRACKBACK",
    impactWord: "RESCUED!!",
    multiplier: 1.54,
    description: "Flies back at full sprint to clear a lethal shot right off the goal line.",
  },
  // Defenders & GKs (SSR / UR)
  lorenzo: {
    category: "DRIBBLE",
    name: "Zombie Dribble Counter",
    subtitle: "UNREADABLE JOINT-LOCK",
    impactWord: "ZOMBIE!!",
    multiplier: 1.68,
    description: "Twists his frame like a puppet to glide past midfield straight toward the Penalty Area.",
  },
  aiku: {
    category: "DEFENSE",
    name: "Serpent Aerial Lockdown",
    subtitle: "IRON CAPTAIN",
    impactWord: "DENIED!!",
    multiplier: 1.66,
    description: "Coils upward to intercept high crosses and crush aerial strikers.",
  },
  niko: {
    category: "PASS",
    name: "Watchtower Counter-Launch",
    subtitle: "METAVISION OUTLET",
    impactWord: "COUNTER!!",
    multiplier: 1.55,
    description: "Turns an interception into a razor-sharp long pass straight behind the rival defense.",
  },
  aryu: {
    category: "DEFENSE",
    name: "Glamorous Reach Block",
    subtitle: "195CM EXTENSION",
    impactWord: "OSHA!!",
    multiplier: 1.64,
    description: "Stretches impossibly far to swat away a top-corner drive in style.",
  },
  karasu: {
    category: "PASS",
    name: "Assassin Weak-Link Feed",
    subtitle: "ANALYTICAL RELEASE",
    impactWord: "TARGETED!!",
    multiplier: 1.56,
    description: "Exploits the rival's weakest defender to thread a lethal counter pass forward.",
  },
  gagamaru: {
    category: "DEFENSE",
    name: "Bear-Claw Reflex Grab",
    subtitle: "WILD INSTINCT GK",
    impactWord: "CAUGHT!!",
    multiplier: 1.66,
    description: "Snatches a blistering point-blank volley straight out of mid-air.",
  },
  // Newly added SSR & UR Second Ults
  tsurugi: {
    category: "SHOOT",
    name: "Golden Zone: Left-Foot Cannon",
    subtitle: "PXG FINISHER",
    impactWord: "GOLDEN ZONE!!",
    multiplier: 1.64,
    description: "Cuts inside from the right touchline into his Golden Zone and whips a ferocious left-foot curler.",
  },
  lockhart: {
    category: "DEFENSE",
    name: "Iron Bastion: Warhorse Tackle",
    subtitle: "BERSERK DORTMUND",
    impactWord: "UNBROKEN!!",
    multiplier: 1.58,
    description: "Shatters the opposing buildup with armored physical force to reclaim midfield control.",
  },
  blake: {
    category: "SHOOT",
    name: "Goal Junkie: Premier Cannon",
    subtitle: "WORLD FIVE STRIKE",
    impactWord: "JUNKIE!!",
    multiplier: 1.76,
    description: "Surges forward off a tackle and hammers an unstoppable Premier League rocket.",
  },
  silva: {
    category: "SHOOT",
    name: "Blitz Diving Header",
    subtitle: "WORLD FIVE AERIAL",
    impactWord: "HEAVY TANK!!",
    multiplier: 1.76,
    description: "Launches into the sky above every defender to smash a thunderous diving header.",
  },
  luna: {
    category: "SHOOT",
    name: "Royal Scion: Velvet Finish",
    subtitle: "RE AL ACE",
    impactWord: "ROYAL!!",
    multiplier: 1.78,
    description: "Leaves the keeper frozen with effortless Re Al class and bends an untouchable strike.",
  },
  cavasoz: {
    category: "SHOOT",
    name: "Zero-Error Golden Free-Kick",
    subtitle: "WORLD FIVE ACCURACY",
    impactWord: "ABSOLUTE!!",
    multiplier: 1.77,
    description: "Whips a razor-sharp curling laser into the exact millimeter of the top corner.",
  },
};

export function buildCardUlts(
  key: CharacterKey,
  rarity: Rarity,
  bestPosition: Position,
  attackUlt: UltSkill,
  defenseUlt: UltSkill
): CharacterUlt[] {
  const primaryCat: UltCategory =
    PRIMARY_ULT_CATEGORY[key] ??
    (bestPosition === "DF" || bestPosition === "GK" ? "DEFENSE" : "SHOOT");

  const primarySkill = primaryCat === "DEFENSE" ? defenseUlt : attackUlt;
  const isSaePass = key === "sae" && primaryCat === "PASS";
  const ult1: CharacterUlt = {
    id: "ult1",
    category: primaryCat,
    name: isSaePass ? "Maestro Super Pass: 0.01°" : primarySkill.name,
    subtitle: isSaePass ? "NEW GEN XI MAESTRO" : primarySkill.subtitle,
    impactWord: isSaePass ? "SUPER PASS!!" : primarySkill.impactWord,
    multiplier: primarySkill.multiplier,
    description: isSaePass
      ? "Slices a mathematically flawless razor pass through three markers directly to an attacking striker."
      : primarySkill.description,
  };

  // Only SSR & UR cards unlock 2 Ults (N / R / SR have 1 Ult)
  if (rarity !== "SSR" && rarity !== "UR") {
    return [ult1];
  }

  const seed = SECOND_ULT_SEEDS[key];
  if (!seed) {
    return [ult1];
  }

  // UR Isagi (Gamble) gets boosted Pass Ult multiplier to match UR tier
  const mult =
    key === "isagi" && rarity === "UR"
      ? Math.max(seed.multiplier, 1.72)
      : seed.multiplier;

  const ult2: CharacterUlt = {
    id: "ult2",
    category: seed.category,
    name: seed.name,
    subtitle: seed.subtitle,
    impactWord: seed.impactWord,
    multiplier: mult,
    description: seed.description,
  };

  return [ult1, ult2];
}
