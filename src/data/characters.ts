export type Rarity = "N" | "R" | "SR" | "SSR";

export type Position = "FW" | "MF" | "DF" | "GK";

export type CharacterKey =
  | "isagi"
  | "barou"
  | "nagi"
  | "bachira"
  | "chigiri"
  | "kunigami"
  | "reo"
  | "rin"
  | "shidou"
  | "aiku"
  | "kaiser"
  | "sae"
  | "bluelockman"
  | "facility_dfl"
  | "facility_dfc"
  | "facility_dfr";

export interface AuraShaderPreset {
  primaryColor: string;
  secondaryColor: string;
  turbulence: number;
  speed: number;
  vortexStrength: number;
  curlScale: number;
  emberIntensity: number;
}

export interface FifaBaseStats {
  pac: number;
  sho: number;
  pas: number;
  dri: number;
  def: number;
  phy: number;
}

export interface UltSkill {
  name: string;
  subtitle: string;
  impactWord: string;
  multiplier: number;
  description: string;
}

export interface CharacterCard {
  id: string;
  characterKey: CharacterKey;
  name: string;
  shortName: string;
  japaneseName: string;
  jerseyNumber: string;
  epithet: string;
  rarity: Rarity;
  bestPosition: Position;
  positionLabel: string;
  secondaryPosition?: Position;
  accentColor: string;
  secondaryColor: string;
  baseStats: FifaBaseStats;
  attackUlt: UltSkill;
  defenseUlt: UltSkill;
  /** Edited 16:9 manga panel used in Ult Cut-Ins & Card details */
  panelImage: string;
  /** Lightweight thumbnail for 2D pitch tokens & lists */
  thumbImage: string;
  /** Optional transparent character cutout for FIFA card pop-out & cut-ins */
  cutoutImage?: string;
  shader: AuraShaderPreset;
  /** True for non-gacha Blue Lock Facility starter units (Blue Lock Man GK & Facility DFs) */
  isStarterFacility?: boolean;
}

export interface CharacterMeta {
  key: CharacterKey;
  index: string;
  name: string;
  shortName: string;
  japaneseName: string;
  jerseyNumber: string;
  bestPosition: Position;
  positionLabel: string;
  secondaryPosition?: Position;
  accentColor: string;
  secondaryColor: string;
  availableRarities: Rarity[];
}

export const RARITY_ORDER: Rarity[] = ["SSR", "SR", "R", "N"];

export const RARITY_META: Record<
  Rarity,
  {
    label: string;
    fullName: string;
    color: string;
    borderColor: string;
    bgFrom: string;
    bgTo: string;
    maxLevel: number;
    pullRate: number;
  }
> = {
  N: {
    label: "N",
    fullName: "NORMAL",
    color: "#B4BDC9",
    borderColor: "#788496",
    bgFrom: "#1E222B",
    bgTo: "#0D0F14",
    maxLevel: 20,
    pullRate: 0.4,
  },
  R: {
    label: "R",
    fullName: "RARE",
    color: "#38BDF8",
    borderColor: "#38BDF8",
    bgFrom: "#0E294D",
    bgTo: "#071326",
    maxLevel: 30,
    pullRate: 0.35,
  },
  SR: {
    label: "SR",
    fullName: "SUPER RARE",
    color: "#C084FC",
    borderColor: "#C084FC",
    bgFrom: "#2B134A",
    bgTo: "#100720",
    maxLevel: 40,
    pullRate: 0.2,
  },
  SSR: {
    label: "SSR",
    fullName: "SUPER SUPER RARE",
    color: "#F5C451",
    borderColor: "#F5C451",
    bgFrom: "#0E1D59",
    bgTo: "#050A24",
    maxLevel: 50,
    pullRate: 0.05,
  },
};

export const HERO_AURA_PRESET: AuraShaderPreset = {
  primaryColor: "#00D1FF",
  secondaryColor: "#0066FF",
  turbulence: 1.0,
  speed: 1.0,
  vortexStrength: 1.15,
  curlScale: 0.72,
  emberIntensity: 1.0,
};

interface Blueprint {
  key: CharacterKey;
  index: string;
  name: string;
  shortName: string;
  japaneseName: string;
  jerseyNumber: string;
  bestPosition: Position;
  positionLabel: string;
  secondaryPosition?: Position;
  accentColor: string;
  secondaryColor: string;
  shader: AuraShaderPreset;
  /** Normalized 0-100 profile at SSR baseline; scaled cleanly for N / R / SR / SSR */
  ssrProfile: FifaBaseStats;
  rarities: Rarity[];
  variants: Partial<
    Record<
      Rarity,
      {
        epithet: string;
        panelNum: number;
        cutoutNum?: 1 | 2;
        attackUlt: UltSkill;
        defenseUlt: UltSkill;
      }
    >
  >;
}

const RARITY_STAT_SCALE: Record<Rarity, number> = {
  N: 0.68,
  R: 0.79,
  SR: 0.89,
  SSR: 1.0,
};

function scaleProfile(profile: FifaBaseStats, rarity: Rarity): FifaBaseStats {
  const m = RARITY_STAT_SCALE[rarity];
  const clamp = (v: number) => Math.max(42, Math.min(99, Math.round(v * m)));
  return {
    pac: clamp(profile.pac),
    sho: clamp(profile.sho),
    pas: clamp(profile.pas),
    dri: clamp(profile.dri),
    def: clamp(profile.def),
    phy: clamp(profile.phy),
  };
}

const BLUEPRINTS: Blueprint[] = [
  // 01. ISAGI YOICHI — N / R / SR / SSR (Best: FW)
  {
    key: "isagi",
    index: "01",
    name: "ISAGI YOICHI",
    shortName: "ISAGI",
    japaneseName: "潔 世一",
    jerseyNumber: "#11",
    bestPosition: "FW",
    positionLabel: "ST",
    secondaryPosition: "MF",
    accentColor: "#00D1FF",
    secondaryColor: "#0066FF",
    shader: {
      primaryColor: "#00D1FF",
      secondaryColor: "#0066FF",
      turbulence: 1.15,
      speed: 1.25,
      vortexStrength: 1.3,
      curlScale: 0.85,
      emberIntensity: 1.15,
    },
    ssrProfile: { pac: 90, sho: 96, pas: 93, dri: 91, def: 78, phy: 82 },
    rarities: ["N", "R", "SR", "SSR"],
    variants: {
      N: {
        epithet: "SPATIAL STRIKER",
        panelNum: 5,
        attackUlt: {
          name: "Direct Volley",
          subtitle: "FIRST SELECTION",
          impactWord: "DIRECT SHOT",
          multiplier: 1.18,
          description: "Zero-touch volley reading the loose pocket in the box.",
        },
        defenseUlt: {
          name: "Lane Read",
          subtitle: "SPATIAL PRESS",
          impactWord: "READ!",
          multiplier: 1.12,
          description: "Closes down the rival passing lane early.",
        },
      },
      R: {
        epithet: "LUCK DETONATOR",
        panelNum: 4,
        attackUlt: {
          name: "Left-Foot Feint Shot",
          subtitle: "U-20 CLUTCH",
          impactWord: "LUCK STRIKE",
          multiplier: 1.3,
          description: "Instantaneous off-ball cut into the blind spot for a lethal volley.",
        },
        defenseUlt: {
          name: "Blindspot Steal",
          subtitle: "TACTICAL PRESS",
          impactWord: "INTERCEPT",
          multiplier: 1.22,
          description: "Jumps the rival midfielder's touch from the blind side.",
        },
      },
      SR: {
        epithet: "METAVISION ARCHITECT",
        panelNum: 1,
        cutoutNum: 1,
        attackUlt: {
          name: "Metavision Direct Shot",
          subtitle: "4D PITCH WIREFRAME",
          impactWord: "METAVISION",
          multiplier: 1.44,
          description: "Maps all 22 players in real time to detonate an unstoppable volley.",
        },
        defenseUlt: {
          name: "Metavision Interception",
          subtitle: "FUTURE PREDICTION",
          impactWord: "CHECKMATE",
          multiplier: 1.36,
          description: "Reads the striker's final formula two touches ahead.",
        },
      },
      SSR: {
        epithet: "DEMON KING // TWO-GUN",
        panelNum: 3,
        cutoutNum: 2,
        attackUlt: {
          name: "Two-Gun Volley",
          subtitle: "ZERO-TOUCH DETONATION",
          impactWord: "TWO-GUN VOLLEY",
          multiplier: 1.62,
          description: "Fakes left mid-air and detonates a razor-sharp right volley past every block.",
        },
        defenseUlt: {
          name: "Metavision Zero-Point Cut",
          subtitle: "ADAPTIVE EGOIST",
          impactWord: "DEVOUR",
          multiplier: 1.46,
          description: "Shatters the rival striker's play before the swing completes.",
        },
      },
    },
  },

  // 02. BAROU SHOEI — N / R / SR / SSR (Best: FW)
  {
    key: "barou",
    index: "02",
    name: "BAROU SHOEI",
    shortName: "BAROU",
    japaneseName: "馬狼 照英",
    jerseyNumber: "#13",
    bestPosition: "FW",
    positionLabel: "ST",
    accentColor: "#B026FF",
    secondaryColor: "#5E00B8",
    shader: {
      primaryColor: "#B026FF",
      secondaryColor: "#5E00B8",
      turbulence: 1.9,
      speed: 1.65,
      vortexStrength: 1.45,
      curlScale: 1.45,
      emberIntensity: 1.4,
    },
    ssrProfile: { pac: 89, sho: 97, pas: 74, dri: 92, def: 72, phy: 95 },
    rarities: ["N", "R", "SR", "SSR"],
    variants: {
      N: {
        epithet: "KING'S CHOP",
        panelNum: 5,
        attackUlt: {
          name: "28m Middle Drive",
          subtitle: "KING'S ZONE",
          impactWord: "CANNON",
          multiplier: 1.2,
          description: "Bludgeons a violent dipping drive from his golden zone.",
        },
        defenseUlt: {
          name: "Heavy Shoulder Check",
          subtitle: "BRUTE FORCE",
          impactWord: "CRUSH",
          multiplier: 1.1,
          description: "Uses overwhelming frame to force the attacker wide.",
        },
      },
      R: {
        epithet: "VILLAIN HIJACKER",
        panelNum: 4,
        attackUlt: {
          name: "Chop Dribble Blast",
          subtitle: "74° ANGLE CUT",
          impactWord: "CHOP!",
          multiplier: 1.32,
          description: "Violent chop feint into an immediate top-corner thunderbolt.",
        },
        defenseUlt: {
          name: "Villain Ambush",
          subtitle: "CHAOS STEAL",
          impactWord: "HIJACK",
          multiplier: 1.2,
          description: "Crashes into the passing channel to bully possession away.",
        },
      },
      SR: {
        epithet: "PREDATOR EYE",
        panelNum: 3,
        cutoutNum: 2,
        attackUlt: {
          name: "Predator Eye Stealth Shot",
          subtitle: "UBERS THRONE",
          impactWord: "PREDATOR",
          multiplier: 1.46,
          description: "Threads a blinding rocket between defenders the instant the keeper blinks.",
        },
        defenseUlt: {
          name: "Tyrant Body Block",
          subtitle: "LION PRESSURE",
          impactWord: "KNEEL",
          multiplier: 1.3,
          description: "Stands unmoved like an iron pillar to absorb the shot.",
        },
      },
      SSR: {
        epithet: "LION SOVEREIGN",
        panelNum: 1,
        cutoutNum: 1,
        attackUlt: {
          name: "Lion Sovereign Detonation",
          subtitle: "KING'S AWAKENING",
          impactWord: "KING!",
          multiplier: 1.64,
          description: "Dark-violet lightning & spectral lion charge obliterating the goalmouth.",
        },
        defenseUlt: {
          name: "Sovereign Roar Denial",
          subtitle: "VILLAIN DOMINION",
          impactWord: "DEVOUR",
          multiplier: 1.38,
          description: "Overwhelms the rival striker in a brutal physical clash.",
        },
      },
    },
  },

  // 03. NAGI SEISHIRO — N / R / SR / SSR (Best: FW)
  {
    key: "nagi",
    index: "03",
    name: "NAGI SEISHIRO",
    shortName: "NAGI",
    japaneseName: "凪 誠士郎",
    jerseyNumber: "#07",
    bestPosition: "FW",
    positionLabel: "CF",
    accentColor: "#A8D8FF",
    secondaryColor: "#4F83B8",
    shader: {
      primaryColor: "#A8D8FF",
      secondaryColor: "#4F83B8",
      turbulence: 0.72,
      speed: 0.78,
      vortexStrength: 0.85,
      curlScale: 0.58,
      emberIntensity: 1.05,
    },
    ssrProfile: { pac: 86, sho: 95, pas: 86, dri: 97, def: 66, phy: 84 },
    rarities: ["N", "R", "SR", "SSR"],
    variants: {
      N: {
        epithet: "DEAD-STOP TRAP",
        panelNum: 5,
        attackUlt: {
          name: "Zero-Drift Trap Shot",
          subtitle: "FIRST TOUCH",
          impactWord: "DEAD STOP",
          multiplier: 1.19,
          description: "Kills all spin on impact and slots home effortlessly.",
        },
        defenseUlt: {
          name: "Lazy Reach Clear",
          subtitle: "LONG STRIDE",
          impactWord: "STOP",
          multiplier: 1.08,
          description: "Hooks a high aerial pass dead out of the air.",
        },
      },
      R: {
        epithet: "ZERO-RESET GENIUS",
        panelNum: 3,
        attackUlt: {
          name: "Zero-Reset Mid-Air Turn",
          subtitle: "INSTANT PIVOT",
          impactWord: "ZERO RESET",
          multiplier: 1.31,
          description: "Freezes defenders mid-lunge with an impossible airborne trap turn.",
        },
        defenseUlt: {
          name: "Cushion Trap Steal",
          subtitle: "ABSOLUTE ZERO",
          impactWord: "FROZEN",
          multiplier: 1.18,
          description: "Absorbs the rival's driven pass dead onto his boot.",
        },
      },
      SR: {
        epithet: "PHANTOM VOLLEY",
        panelNum: 2,
        cutoutNum: 2,
        attackUlt: {
          name: "Two-Stage Fake Volley",
          subtitle: "U-20 EQUALIZER",
          impactWord: "FAKE VOLLEY",
          multiplier: 1.45,
          description: "Lifts past the diving tackle and lashes an icy volley roofward.",
        },
        defenseUlt: {
          name: "Zero-Gravity Intercept",
          subtitle: "ICE CONTROL",
          impactWord: "STILL",
          multiplier: 1.28,
          description: "Suspends mid-air to pluck a cross right off the striker's foot.",
        },
      },
      SSR: {
        epithet: "FIVE-STAGE MIRACLE",
        panelNum: 1,
        cutoutNum: 1,
        attackUlt: {
          name: "Five-Stage Revolver Volley",
          subtitle: "ABSOLUTE ZERO MIRACLE",
          impactWord: "PHANTOM",
          multiplier: 1.63,
          description: "Five consecutive mid-air feints freezing the entire defense in ice.",
        },
        defenseUlt: {
          name: "Phantom Skull Counter-Trap",
          subtitle: "MIRACLE TOUCH",
          impactWord: "DEAD STOP",
          multiplier: 1.36,
          description: "Kills a blistering shot cold with an impossible mid-air cushion.",
        },
      },
    },
  },

  // 04. MEGURU BACHIRA — N / R / SR / SSR (Best: MF)
  {
    key: "bachira",
    index: "04",
    name: "MEGURU BACHIRA",
    shortName: "BACHIRA",
    japaneseName: "蜂楽 廻",
    jerseyNumber: "#08",
    bestPosition: "MF",
    positionLabel: "LM",
    secondaryPosition: "FW",
    accentColor: "#FFD600",
    secondaryColor: "#FF8A00",
    shader: {
      primaryColor: "#FFD600",
      secondaryColor: "#FF8A00",
      turbulence: 1.85,
      speed: 1.55,
      vortexStrength: 1.6,
      curlScale: 1.3,
      emberIntensity: 1.3,
    },
    ssrProfile: { pac: 92, sho: 88, pas: 92, dri: 98, def: 74, phy: 76 },
    rarities: ["N", "R", "SR", "SSR"],
    variants: {
      N: {
        epithet: "MONSTER FEINT",
        panelNum: 4,
        attackUlt: {
          name: "Elastic Stepover Drive",
          subtitle: "FREEFORM RHYTHM",
          impactWord: "DANCE!",
          multiplier: 1.18,
          description: "Dances around the first marker and clips a cheeky finish.",
        },
        defenseUlt: {
          name: "Swarming Press",
          subtitle: "QUICK FEET",
          impactWord: "BUZZ!",
          multiplier: 1.15,
          description: "Flicks the ball away with unpredictable footwork.",
        },
      },
      R: {
        epithet: "GINGA TRICKSTER",
        panelNum: 3,
        attackUlt: {
          name: "Double Elastico Curver",
          subtitle: "CHAOS FLOW",
          impactWord: "GINGA",
          multiplier: 1.3,
          description: "Snaps ankles with a rapid elastico into a whipping corner curler.",
        },
        defenseUlt: {
          name: "Backheel Snatch",
          subtitle: "TRICK STEAL",
          impactWord: "SNATCH!",
          multiplier: 1.24,
          description: "Steals possession mid-stride with an acrobatic heel hook.",
        },
      },
      SR: {
        epithet: "MONSTER TRANCE",
        panelNum: 2,
        cutoutNum: 2,
        attackUlt: {
          name: "Ginga x Monster Slalom",
          subtitle: "1v3 BREAKTHROUGH",
          impactWord: "MONSTER",
          multiplier: 1.44,
          description: "Carves through a triple-team in erratic yellow ink streaks.",
        },
        defenseUlt: {
          name: "Monster Shadow Press",
          subtitle: "CREATIVE COUNTER",
          impactWord: "GOTCHA!",
          multiplier: 1.34,
          description: "Matches the attacker's rhythm step-for-step to strip the ball.",
        },
      },
      SSR: {
        epithet: "FC BARCHA ACE",
        panelNum: 5,
        cutoutNum: 1,
        attackUlt: {
          name: "Winning Bee Shot",
          subtitle: "GINGA x MONSTER APEX",
          impactWord: "BEE SHOT!",
          multiplier: 1.6,
          description: "Unreadable solo trance dribble capped by a stinging golden volley.",
        },
        defenseUlt: {
          name: "Chaotic Ink Interception",
          subtitle: "FREEFORM COUNTER",
          impactWord: "MONSTER CUT",
          multiplier: 1.44,
          description: "Explodes out of nowhere to steal the ball and spark a counter.",
        },
      },
    },
  },

  // 05. HYOMA CHIGIRI — N / R / SR / SSR (Best: MF)
  {
    key: "chigiri",
    index: "05",
    name: "HYOMA CHIGIRI",
    shortName: "CHIGIRI",
    japaneseName: "千切 豹馬",
    jerseyNumber: "#44",
    bestPosition: "MF",
    positionLabel: "LW",
    secondaryPosition: "FW",
    accentColor: "#FF3B5C",
    secondaryColor: "#FF7096",
    shader: {
      primaryColor: "#FF3B5C",
      secondaryColor: "#FF7096",
      turbulence: 1.35,
      speed: 2.1,
      vortexStrength: 1.35,
      curlScale: 1.05,
      emberIntensity: 1.35,
    },
    ssrProfile: { pac: 99, sho: 91, pas: 87, dri: 94, def: 77, phy: 80 },
    rarities: ["N", "R", "SR", "SSR"],
    variants: {
      N: {
        epithet: "CHAIN BREAKER",
        panelNum: 3,
        attackUlt: {
          name: "Breakaway Sprint",
          subtitle: "FIRST GEAR",
          impactWord: "IGNITE",
          multiplier: 1.18,
          description: "Knocks the ball into space and outruns the fullback to score.",
        },
        defenseUlt: {
          name: "Recovery Chase",
          subtitle: "HIGH SPEED",
          impactWord: "CAUGHT!",
          multiplier: 1.16,
          description: "Uses blistering pace to catch up and poke the ball clear.",
        },
      },
      R: {
        epithet: "FLANK ACCELERATOR",
        panelNum: 4,
        attackUlt: {
          name: "Left Flank Cut-In",
          subtitle: "SCARLET BLUR",
          impactWord: "MACH!",
          multiplier: 1.31,
          description: "Blurs past the defender on the touchline and whips a near-post strike.",
        },
        defenseUlt: {
          name: "Red Blur Slide",
          subtitle: "TRACK BACK",
          impactWord: "FLASH CUT",
          multiplier: 1.26,
          description: "Streaks back across 30 meters to dispossess the rival striker.",
        },
      },
      SR: {
        epithet: "RED PANTHER",
        panelNum: 1,
        cutoutNum: 1,
        attackUlt: {
          name: "Golden Zone Entry",
          subtitle: "FULL THROTTLE",
          impactWord: "PANTHER",
          multiplier: 1.45,
          description: "Hits top gear at Mach velocity, leaving static ink smears behind.",
        },
        defenseUlt: {
          name: "Mach Recovery Tackle",
          subtitle: "SCARLET LOCK",
          impactWord: "ZERO GAP",
          multiplier: 1.36,
          description: "Closes the shooting window in a fraction of a second.",
        },
      },
      SSR: {
        epithet: "44° PANTHER SNIPE",
        panelNum: 2,
        cutoutNum: 2,
        attackUlt: {
          name: "44° Panther Snipe",
          subtitle: "GOLDEN ZONE COORDINATE",
          impactWord: "44° SNIPE",
          multiplier: 1.61,
          description: "Locks onto the exact 44° diagonal coordinate and fires a scarlet missile.",
        },
        defenseUlt: {
          name: "Red Panther Blitz Interception",
          subtitle: "TOP-GEAR DEFENSE",
          impactWord: "MACH BLOCK",
          multiplier: 1.46,
          description: "Outspeeds the counter-attack itself to wipe out the rival threat.",
        },
      },
    },
  },

  // 06. RENSUKE KUNIGAMI — N / R / SR / SSR (Best: FW, Secondary: DF)
  {
    key: "kunigami",
    index: "06",
    name: "RENSUKE KUNIGAMI",
    shortName: "KUNIGAMI",
    japaneseName: "國神 錬介",
    jerseyNumber: "#50",
    bestPosition: "FW",
    positionLabel: "ST",
    secondaryPosition: "DF",
    accentColor: "#FF6B00",
    secondaryColor: "#C2410C",
    shader: {
      primaryColor: "#FF6B00",
      secondaryColor: "#C2410C",
      turbulence: 1.95,
      speed: 1.6,
      vortexStrength: 1.5,
      curlScale: 1.32,
      emberIntensity: 1.5,
    },
    ssrProfile: { pac: 87, sho: 96, pas: 76, dri: 84, def: 86, phy: 98 },
    rarities: ["N", "R", "SR", "SSR"],
    variants: {
      N: {
        epithet: "HERO'S LEFT",
        panelNum: 5,
        attackUlt: {
          name: "40m Left Cannon",
          subtitle: "POWER STRIKE",
          impactWord: "BLAST",
          multiplier: 1.2,
          description: "Hammers a blistering long-range left-footed shot.",
        },
        defenseUlt: {
          name: "Iron Shoulder Block",
          subtitle: "PHYSICAL DUEL",
          impactWord: "WALL",
          multiplier: 1.18,
          description: "Shuts down the attacker with sheer core strength.",
        },
      },
      R: {
        epithet: "KNUCKLE CANNON",
        panelNum: 4,
        attackUlt: {
          name: "Knuckleball Drop",
          subtitle: "AMBIDEXTROUS",
          impactWord: "KNUCKLE",
          multiplier: 1.32,
          description: "Zero-spin knuckleball that swerves violently in mid-air.",
        },
        defenseUlt: {
          name: "Furnace Clamp",
          subtitle: "MAN-MARKING",
          impactWord: "CLAMP!",
          multiplier: 1.28,
          description: "Locks onto the rival ace and denies them any space to turn.",
        },
      },
      SR: {
        epithet: "CYBORG STOPPER",
        panelNum: 2,
        cutoutNum: 2,
        attackUlt: {
          name: "Dual-Foot Power Volley",
          subtitle: "NOEL NOA SPEC",
          impactWord: "FORGE",
          multiplier: 1.46,
          description: "Blasts a rebound with either foot at ferocious exit velocity.",
        },
        defenseUlt: {
          name: "Mid-Air Demon Shutdown",
          subtitle: "TOTAL LOCKDOWN",
          impactWord: "SHUTDOWN",
          multiplier: 1.44,
          description: "Out-muscles even elite aerial strikers to crush the threat mid-air.",
        },
      },
      SSR: {
        epithet: "WILD CARD FURNACE",
        panelNum: 1,
        cutoutNum: 1,
        attackUlt: {
          name: "Wild Card Detonation",
          subtitle: "AMBIDEXTROUS CANNON",
          impactWord: "WILD CARD",
          multiplier: 1.62,
          description: "Hijacks the loose ball mid-air and blows the net off its hinges.",
        },
        defenseUlt: {
          name: "Physical Furnace Wall",
          subtitle: "CYBORG PHYSIQUE",
          impactWord: "UNBREAKABLE",
          multiplier: 1.54,
          description: "Impenetrable physical barrier forged in the Wild Card abyss.",
        },
      },
    },
  },

  // 07. REO MIKAGE — N / R / SR / SSR (Best: MF, Secondary: DF)
  {
    key: "reo",
    index: "07",
    name: "REO MIKAGE",
    shortName: "REO",
    japaneseName: "御影 玲王",
    jerseyNumber: "#14",
    bestPosition: "MF",
    positionLabel: "CM",
    secondaryPosition: "DF",
    accentColor: "#C084FC",
    secondaryColor: "#7E22CE",
    shader: {
      primaryColor: "#C084FC",
      secondaryColor: "#7E22CE",
      turbulence: 1.3,
      speed: 1.35,
      vortexStrength: 1.4,
      curlScale: 0.96,
      emberIntensity: 1.22,
    },
    ssrProfile: { pac: 88, sho: 89, pas: 95, dri: 92, def: 91, phy: 88 },
    rarities: ["N", "R", "SR", "SSR"],
    variants: {
      N: {
        epithet: "ALL-ROUNDER",
        panelNum: 5,
        attackUlt: {
          name: "Balanced Drive",
          subtitle: "MIKAGE VISION",
          impactWord: "CLEAN",
          multiplier: 1.17,
          description: "Crisp placed finish off a sharp midfield run.",
        },
        defenseUlt: {
          name: "Composed Tackle",
          subtitle: "VERSATILE",
          impactWord: "CLEAN CUT",
          multiplier: 1.18,
          description: "Times a textbook standing tackle to win clean possession.",
        },
      },
      R: {
        epithet: "PLAYMAKER SYNC",
        panelNum: 4,
        attackUlt: {
          name: "Mimic Gyro Shot",
          subtitle: "COPY STYLE",
          impactWord: "SYNC!",
          multiplier: 1.3,
          description: "Mirrors a curling striker trajectory straight into the side netting.",
        },
        defenseUlt: {
          name: "Chameleon Shadow Block",
          subtitle: "MIRROR DEFENSE",
          impactWord: "MIRROR",
          multiplier: 1.3,
          description: "Copies elite defensive footwork to cut out the final pass.",
        },
      },
      SR: {
        epithet: "CHAMELEON COPY",
        panelNum: 3,
        cutoutNum: 1,
        attackUlt: {
          name: "99% Copy Phantom Volley",
          subtitle: "U-20 RECREATION",
          impactWord: "99% SYNC",
          multiplier: 1.44,
          description: "Synthesizes a genius mid-air trap-and-volley at 99% fidelity.",
        },
        defenseUlt: {
          name: "Chameleon Aiku-Style Block",
          subtitle: "DEFENSIVE COPY",
          impactWord: "LOCKED",
          multiplier: 1.44,
          description: "Replicates top-tier center-back positioning to snuff out the shot.",
        },
      },
      SSR: {
        epithet: "CHAMELEON // 99% MAX",
        panelNum: 2,
        cutoutNum: 2,
        attackUlt: {
          name: "Chameleon Trivela Copy",
          subtitle: "RIN x SAE WIREFRAME",
          impactWord: "CHAMELEON",
          multiplier: 1.58,
          description: "Overlays Rin & Sae's biomechanics to whip an unstoppable amethyst trivela.",
        },
        defenseUlt: {
          name: "99% Metavision Lockdown",
          subtitle: "TOTAL ADAPTATION",
          impactWord: "99% DENIAL",
          multiplier: 1.56,
          description: "Dissects the rival striker's weapon and counters it at 99% purity.",
        },
      },
    },
  },

  // 08. RIN ITOSHI — SR / SSR only (Best: FW, Secondary: MF)
  {
    key: "rin",
    index: "08",
    name: "RIN ITOSHI",
    shortName: "RIN",
    japaneseName: "糸師 凛",
    jerseyNumber: "#10",
    bestPosition: "FW",
    positionLabel: "ST",
    secondaryPosition: "MF",
    accentColor: "#00FFA3",
    secondaryColor: "#009E6D",
    shader: {
      primaryColor: "#00FFA3",
      secondaryColor: "#009E6D",
      turbulence: 1.65,
      speed: 1.45,
      vortexStrength: 1.55,
      curlScale: 1.1,
      emberIntensity: 1.25,
    },
    ssrProfile: { pac: 93, sho: 98, pas: 93, dri: 96, def: 85, phy: 90 },
    rarities: ["SR", "SSR"],
    variants: {
      SR: {
        epithet: "PUPPETEER ACE",
        panelNum: 4,
        cutoutNum: 1,
        attackUlt: {
          name: "Outside-Foot Trivela",
          subtitle: "PINPOINT CURVE",
          impactWord: "PUPPETEER",
          multiplier: 1.48,
          description: "Bends a cold, razor-accurate curler around the entire back line.",
        },
        defenseUlt: {
          name: "Puppeteer String Cut",
          subtitle: "DUEL CONTROL",
          impactWord: "SEVER",
          multiplier: 1.4,
          description: "Manipulates the attacker's stride and strips the ball cleanly.",
        },
      },
      SSR: {
        epithet: "DESTROYER FLOW",
        panelNum: 2,
        cutoutNum: 2,
        attackUlt: {
          name: "Destroyer Crash Shot",
          subtitle: "HIDEOUSLY BEAUTIFUL",
          impactWord: "DESTROYER",
          multiplier: 1.67,
          description: "Sheds all puppet strings and bends body & ball through contact into the top corner.",
        },
        defenseUlt: {
          name: "Destroyer 1v1 Crush",
          subtitle: "100% DUEL WIN",
          impactWord: "CRUSH",
          multiplier: 1.52,
          description: "Drags out the opponent's strongest weapon and crushes it head-on.",
        },
      },
    },
  },

  // 09. SHIDOU RYUSEI — SR / SSR only (Best: FW)
  {
    key: "shidou",
    index: "09",
    name: "SHIDOU RYUSEI",
    shortName: "SHIDOU",
    japaneseName: "士道 龍聖",
    jerseyNumber: "#13",
    bestPosition: "FW",
    positionLabel: "ST",
    accentColor: "#FF1E56",
    secondaryColor: "#FF5E1E",
    shader: {
      primaryColor: "#FF1E56",
      secondaryColor: "#FF5E1E",
      turbulence: 2.05,
      speed: 1.8,
      vortexStrength: 1.75,
      curlScale: 1.35,
      emberIntensity: 1.45,
    },
    ssrProfile: { pac: 93, sho: 98, pas: 79, dri: 91, def: 75, phy: 94 },
    rarities: ["SR", "SSR"],
    variants: {
      SR: {
        epithet: "DRAGON DRIVE",
        panelNum: 4,
        cutoutNum: 1,
        attackUlt: {
          name: "Dragon Drive Overhead",
          subtitle: "PENALTY-BOX DEMON",
          impactWord: "DRAGON DRIVE",
          multiplier: 1.49,
          description: "Zero-look diving strike igniting pure instinct inside the box.",
        },
        defenseUlt: {
          name: "Demon Reflex Clear",
          subtitle: "AERIAL INSTINCT",
          impactWord: "EXPLODE",
          multiplier: 1.32,
          description: "Acrobatic mid-air clearance blasting danger away.",
        },
      },
      SSR: {
        epithet: "BIG BANG DEMON",
        panelNum: 2,
        cutoutNum: 2,
        attackUlt: {
          name: "U-20 Big Bang Drive",
          subtitle: "30M OVERHEAD VOLLEY",
          impactWord: "BIG BANG",
          multiplier: 1.68,
          description: "Suspends upside down 30m out and detonates a crimson shockwave into the roof.",
        },
        defenseUlt: {
          name: "Demon Wings Counter-Intercept",
          subtitle: "BIOLOGICAL INSTINCT",
          impactWord: "BOOM!",
          multiplier: 1.4,
          description: "Launches horizontally to swat the rival's attack out of mid-air.",
        },
      },
    },
  },

  // 10. OLIVER AIKU — SR / SSR only (Best: DF, Secondary: GK)
  {
    key: "aiku",
    index: "10",
    name: "OLIVER AIKU",
    shortName: "AIKU",
    japaneseName: "オリヴァ・愛空",
    jerseyNumber: "#02",
    bestPosition: "DF",
    positionLabel: "CB",
    secondaryPosition: "GK",
    accentColor: "#10B981",
    secondaryColor: "#047857",
    shader: {
      primaryColor: "#10B981",
      secondaryColor: "#047857",
      turbulence: 1.1,
      speed: 1.1,
      vortexStrength: 1.05,
      curlScale: 0.9,
      emberIntensity: 1.18,
    },
    ssrProfile: { pac: 90, sho: 76, pas: 86, dri: 82, def: 99, phy: 97 },
    rarities: ["SR", "SSR"],
    variants: {
      SR: {
        epithet: "SERPENT CAPTAIN",
        panelNum: 3,
        cutoutNum: 1,
        attackUlt: {
          name: "Set-Piece Serpent Header",
          subtitle: "AERIAL DOMINANCE",
          impactWord: "VIPER STRIKE",
          multiplier: 1.36,
          description: "Towers above the box to thunder home a towering header.",
        },
        defenseUlt: {
          name: "Serpent Data Deflection",
          subtitle: "THREAT HUD",
          impactWord: "DENIED",
          multiplier: 1.54,
          description: "Reads the striker's data and leaps full-extension to deflect the shot.",
        },
      },
      SSR: {
        epithet: "FINAL WALL // FLOW",
        panelNum: 2,
        cutoutNum: 2,
        attackUlt: {
          name: "Emerald Counter-Surge",
          subtitle: "CAPTAIN'S DRIVE",
          impactWord: "SERPENT",
          multiplier: 1.46,
          description: "Carries the ball coast-to-coast after a stop to hammer a fierce finish.",
        },
        defenseUlt: {
          name: "Final Wall: 0% Lockdown",
          subtitle: "DEFENSIVE FLOW STATE",
          impactWord: "LOCKDOWN",
          multiplier: 1.72,
          description: "Drops every striker's goal probability to 0% with a lethal emerald viper block.",
        },
      },
    },
  },

  // 11. MICHAEL KAISER — SSR ONLY (Best: FW)
  {
    key: "kaiser",
    index: "11",
    name: "MICHAEL KAISER",
    shortName: "KAISER",
    japaneseName: "ミヒャエル・カイザー",
    jerseyNumber: "#10",
    bestPosition: "FW",
    positionLabel: "ST",
    accentColor: "#2979FF",
    secondaryColor: "#F5C451",
    shader: {
      primaryColor: "#2979FF",
      secondaryColor: "#F5C451",
      turbulence: 1.45,
      speed: 1.95,
      vortexStrength: 1.65,
      curlScale: 1.2,
      emberIntensity: 1.38,
    },
    ssrProfile: { pac: 95, sho: 99, pas: 90, dri: 95, def: 82, phy: 91 },
    rarities: ["SSR"],
    variants: {
      SSR: {
        epithet: "GOD'S CHOSEN EMPEROR",
        panelNum: 2,
        cutoutNum: 1,
        attackUlt: {
          name: "Kaiser Impact: Beinschuss",
          subtitle: "WORLD #1 SWING SPEED",
          impactWord: "KAISER IMPACT",
          multiplier: 1.72,
          description: "Threads an impossible royal-blue & gold overhead rocket through the needle's eye.",
        },
        defenseUlt: {
          name: "Emperor Metavision Intercept",
          subtitle: "NEW GEN XI",
          impactWord: "KNEEL",
          multiplier: 1.48,
          description: "Cuts off the rival counter with cold New Gen XI anticipation.",
        },
      },
    },
  },

  // 12. SAE ITOSHI — SSR ONLY (Best: MF)
  {
    key: "sae",
    index: "12",
    name: "SAE ITOSHI",
    shortName: "SAE",
    japaneseName: "糸師 冴",
    jerseyNumber: "#10",
    bestPosition: "MF",
    positionLabel: "CAM",
    accentColor: "#FF2A6D",
    secondaryColor: "#8A0E3F",
    shader: {
      primaryColor: "#FF2A6D",
      secondaryColor: "#8A0E3F",
      turbulence: 0.95,
      speed: 1.15,
      vortexStrength: 1.25,
      curlScale: 0.78,
      emberIntensity: 1.2,
    },
    ssrProfile: { pac: 92, sho: 94, pas: 99, dri: 98, def: 88, phy: 84 },
    rarities: ["SSR"],
    variants: {
      SSR: {
        epithet: "NEW GEN XI MAESTRO",
        panelNum: 1,
        cutoutNum: 1,
        attackUlt: {
          name: "Beautiful Destruction",
          subtitle: "IMPOSSIBLE-ANGLE FINISHER",
          impactWord: "MAESTRO",
          multiplier: 1.68,
          description: "Floats past slide tackles in numerical flow and curls an impossible-angle goal.",
        },
        defenseUlt: {
          name: "Surgical Counter-Steal",
          subtitle: "0.01° ERROR",
          impactWord: "DISSECTED",
          multiplier: 1.6,
          description: "Reads the attacker's center of gravity and steals the ball with zero wasted motion.",
        },
      },
    },
  },
];

// Build all 36 collectible Blue Lock character cards
export const COLLECTIBLE_CARDS: CharacterCard[] = BLUEPRINTS.flatMap((bp) =>
  bp.rarities.map((rarity) => {
    const v = bp.variants[rarity]!;
    return {
      id: `${bp.key}_${rarity.toLowerCase()}`,
      characterKey: bp.key,
      name: bp.name,
      shortName: bp.shortName,
      japaneseName: bp.japaneseName,
      jerseyNumber: bp.jerseyNumber,
      epithet: v.epithet,
      rarity,
      bestPosition: bp.bestPosition,
      positionLabel: bp.positionLabel,
      secondaryPosition: bp.secondaryPosition,
      accentColor: bp.accentColor,
      secondaryColor: bp.secondaryColor,
      baseStats: scaleProfile(bp.ssrProfile, rarity),
      attackUlt: v.attackUlt,
      defenseUlt: v.defenseUlt,
      panelImage: `/panels/optimized/edited/${bp.key}/${bp.key}-${v.panelNum}.webp`,
      thumbImage: `/panels/optimized/thumbs/${bp.key}/${bp.key}-${v.panelNum}.webp`,
      cutoutImage: v.cutoutNum
        ? `/panels/optimized/cutouts/${bp.key}/${bp.key}-${v.cutoutNum}-cutout.webp`
        : undefined,
      shader: bp.shader,
    };
  })
);

export const CHARACTER_DIRECTORY: CharacterMeta[] = BLUEPRINTS.map((bp) => ({
  key: bp.key,
  index: bp.index,
  name: bp.name,
  shortName: bp.shortName,
  japaneseName: bp.japaneseName,
  jerseyNumber: bp.jerseyNumber,
  bestPosition: bp.bestPosition,
  positionLabel: bp.positionLabel,
  secondaryPosition: bp.secondaryPosition,
  accentColor: bp.accentColor,
  secondaryColor: bp.secondaryColor,
  availableRarities: bp.rarities,
}));

// 4 Blue Lock Facility starter units so Day-1 players always have a full 11-man squad (including GK)
export const STARTER_FACILITY_CARDS: CharacterCard[] = [
  {
    id: "bluelockman_n",
    characterKey: "bluelockman",
    name: "BLUE LOCK MAN",
    shortName: "BL MAN",
    japaneseName: "ブルーロックマン",
    jerseyNumber: "#01",
    epithet: "HOLOGRAM AI GK",
    rarity: "N",
    bestPosition: "GK",
    positionLabel: "GK",
    accentColor: "#00D1FF",
    secondaryColor: "#1E3A5F",
    baseStats: { pac: 60, sho: 42, pas: 58, dri: 46, def: 68, phy: 66 },
    attackUlt: {
      name: "Long Distribution",
      subtitle: "AI SENSOR KICK",
      impactWord: "LAUNCH",
      multiplier: 1.05,
      description: "Drives a flat restart downfield to spark an attack.",
    },
    defenseUlt: {
      name: "Active Mode Reflex Save",
      subtitle: "195CM HOLOGRAM AI",
      impactWord: "AI BLOCK",
      multiplier: 1.28,
      description: "Tracks ball chip telemetry to deflect incoming strikes.",
    },
    panelImage: "",
    thumbImage: "",
    shader: HERO_AURA_PRESET,
    isStarterFacility: true,
  },
  {
    id: "facility_dfl_n",
    characterKey: "facility_dfl",
    name: "STRATUM LB #03",
    shortName: "STRATUM LB",
    japaneseName: "施設ディフェンダー",
    jerseyNumber: "#03",
    epithet: "FACILITY DEFENDER",
    rarity: "N",
    bestPosition: "DF",
    positionLabel: "LB",
    accentColor: "#94A3B8",
    secondaryColor: "#334155",
    baseStats: { pac: 62, sho: 46, pas: 55, dri: 52, def: 64, phy: 63 },
    attackUlt: {
      name: "Overlap Cross",
      subtitle: "WING SUPPORT",
      impactWord: "CROSS",
      multiplier: 1.08,
      description: "Pushes up the left touchline to whip in a sharp cross.",
    },
    defenseUlt: {
      name: "Flank Containment",
      subtitle: "BLUE LOCK DRILL",
      impactWord: "CONTAIN",
      multiplier: 1.2,
      description: "Pins the rival winger toward the sideline.",
    },
    panelImage: "",
    thumbImage: "",
    shader: HERO_AURA_PRESET,
    isStarterFacility: true,
  },
  {
    id: "facility_dfc_n",
    characterKey: "facility_dfc",
    name: "STRATUM CB #04",
    shortName: "STRATUM CB",
    japaneseName: "施設センターバック",
    jerseyNumber: "#04",
    epithet: "FACILITY STOPPER",
    rarity: "N",
    bestPosition: "DF",
    positionLabel: "CB",
    accentColor: "#94A3B8",
    secondaryColor: "#334155",
    baseStats: { pac: 56, sho: 44, pas: 54, dri: 48, def: 66, phy: 67 },
    attackUlt: {
      name: "Corner Header",
      subtitle: "SET PIECE",
      impactWord: "HEADER",
      multiplier: 1.08,
      description: "Attacks the near post on a dead-ball delivery.",
    },
    defenseUlt: {
      name: "Box Clearance",
      subtitle: "BLUE LOCK DRILL",
      impactWord: "CLEAR",
      multiplier: 1.22,
      description: "Steps into the shooting lane to clear the danger.",
    },
    panelImage: "",
    thumbImage: "",
    shader: HERO_AURA_PRESET,
    isStarterFacility: true,
  },
  {
    id: "facility_dfr_n",
    characterKey: "facility_dfr",
    name: "STRATUM RB #05",
    shortName: "STRATUM RB",
    japaneseName: "施設ライトバック",
    jerseyNumber: "#05",
    epithet: "FACILITY DEFENDER",
    rarity: "N",
    bestPosition: "DF",
    positionLabel: "RB",
    accentColor: "#94A3B8",
    secondaryColor: "#334155",
    baseStats: { pac: 63, sho: 46, pas: 56, dri: 52, def: 64, phy: 62 },
    attackUlt: {
      name: "Right Touchline Drive",
      subtitle: "FLANK SURGE",
      impactWord: "DRIVE",
      multiplier: 1.08,
      description: "Overlaps down the right channel to test the keeper.",
    },
    defenseUlt: {
      name: "Slide Interception",
      subtitle: "BLUE LOCK DRILL",
      impactWord: "BLOCK",
      multiplier: 1.2,
      description: "Slides across the box to cut off the angled shot.",
    },
    panelImage: "",
    thumbImage: "",
    shader: HERO_AURA_PRESET,
    isStarterFacility: true,
  },
];

export const ALL_CARDS: CharacterCard[] = [
  ...COLLECTIBLE_CARDS,
  ...STARTER_FACILITY_CARDS,
];

export const CARD_BY_ID: Record<string, CharacterCard> = Object.fromEntries(
  ALL_CARDS.map((c) => [c.id, c])
);

export const STARTER_CARD_IDS: string[] = [
  "isagi_n",
  "barou_n",
  "nagi_n",
  "bachira_n",
  "chigiri_n",
  "kunigami_n",
  "reo_n",
  "bluelockman_n",
  "facility_dfl_n",
  "facility_dfc_n",
  "facility_dfr_n",
];
