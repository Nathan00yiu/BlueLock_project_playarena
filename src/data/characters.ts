import { EXPANSION_BLUEPRINTS } from "./charactersExpansion.ts";
import { withBasePath } from "../lib/assetPath.ts";
import {
  buildCardUlts,
  type CharacterUlt,
  type UltCategory,
} from "./ultKits.ts";

export type { CharacterUlt, UltCategory };

export type Rarity = "N" | "R" | "SR" | "SSR" | "UR";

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
  | "gagamaru"
  | "igarashi"
  | "raichi"
  | "kuon"
  | "niko"
  | "tsurugi"
  | "aryu"
  | "naruhaya"
  | "tokimitsu"
  | "nanase"
  | "kurona"
  | "kiyora"
  | "otoya"
  | "yukimiya"
  | "karasu"
  | "hiori"
  | "sendou"
  | "ness"
  | "agi"
  | "loki"
  | "lavinho"
  | "chris_prince"
  | "snuffy"
  | "lorenzo"
  | "charles"
  | "hugo"
  | "bunny"
  | "noa"
  | "teddy"
  | "onazi"
  | "bluelockman"
  | "iemon"
  | "fukaku"
  | "blake"
  | "silva"
  | "nio"
  | "darai"
  | "neru"
  | "bello"
  | "oboabona"
  | "leyden"
  | "exum"
  | "imamura"
  | "keisuke_wanima"
  | "luna"
  | "cavasoz"
  | "grim"
  | "gesner"
  | "kuso"
  | "lockhart"
  | "kira"
  | "okawa"
  | "junichi_wanima"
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

export type UltShotTier =
  | "SUPER_GOAL"
  | "GOAL"
  | "BLOCKED"
  | "STEAL"
  | "SUPER_CLEAR"
  | "NORMAL_BLOCK"
  | "DEFENSE_SAVE"
  | "CONCEDED";

export interface ComboSynergy {
  id: string;
  members: [CharacterKey, CharacterKey];
  title: string;
  /** Short play-by-play template for the combo animation */
  playline: string;
  /** Multiplicative bonus percentage (e.g. 0.18 = +18%) */
  bonusPct: number;
  accentColor: string;
}

/**
 * Iconic Blue Lock duo synergies triggered when both characters join the same Attack/Defense combo.
 */
export const COMBO_SYNERGIES: ComboSynergy[] = [
  {
    id: "itoshi_brothers",
    members: ["sae", "rin"],
    title: "ITOSHI BROTHERS // SUPER PASS → DESTROYER",
    playline: "Sae threads a razor-sharp super pass straight to Rin for an unstoppable finish!",
    bonusPct: 0.18,
    accentColor: "#00FFA3",
  },
  {
    id: "demon_maestro",
    members: ["sae", "shidou"],
    title: "MAESTRO × DEMON // DRAGON BIG BANG",
    playline: "Sae launches an impossible aerial pass into Shidou's Big Bang Drive!",
    bonusPct: 0.18,
    accentColor: "#FF1E56",
  },
  {
    id: "nagi_reo",
    members: ["nagi", "reo"],
    title: "CHAMELEON × MIRACLE // SYNC VOLLEY",
    playline: "Reo mirrors the perfect assist and Nagi kills all spin into a Revolver Volley!",
    bonusPct: 0.16,
    accentColor: "#C084FC",
  },
  {
    id: "isagi_kaiser",
    members: ["isagi", "kaiser"],
    title: "EMPEROR × DEMON KING // DUAL IMPACT",
    playline: "Isagi and Kaiser devour the same lane to detonate a dual-vector strike!",
    bonusPct: 0.16,
    accentColor: "#2979FF",
  },
  {
    id: "isagi_bachira",
    members: ["isagi", "bachira"],
    title: "MONSTER × METAVISION // DIRECT LINK",
    playline: "Bachira dances past the line and feeds Isagi's zero-touch Direct Volley!",
    bonusPct: 0.15,
    accentColor: "#FFD600",
  },
  {
    id: "isagi_chigiri",
    members: ["isagi", "chigiri"],
    title: "PANTHER × METAVISION // 44° BREAK",
    playline: "Isagi unlocks the flank and Chigiri explodes into the 44° Panther Snipe!",
    bonusPct: 0.14,
    accentColor: "#FF3B5C",
  },
  {
    id: "barou_kunigami",
    members: ["barou", "kunigami"],
    title: "TYRANT × WILD CARD // TWIN CANNON",
    playline: "Dual powerhouse strikers shatter the defensive line with brutal exit velocity!",
    bonusPct: 0.14,
    accentColor: "#FF6B00",
  },
  {
    id: "aiku_niko",
    members: ["aiku", "niko"],
    title: "SERPENT × WATCHTOWER // UBERS LOCK",
    playline: "Niko reads the blind spot and Aiku closes the lane with zero error!",
    bonusPct: 0.16,
    accentColor: "#10B981",
  },
  {
    id: "aiku_aryu",
    members: ["aiku", "aryu"],
    title: "IRON WALL × SKYSCRAPER // NO-FLY ZONE",
    playline: "Twin U-20 titans dominate the sky to erase every aerial cross!",
    bonusPct: 0.15,
    accentColor: "#D4A8FF",
  },
  {
    id: "gagamaru_niko",
    members: ["gagamaru", "niko"],
    title: "BEAST × WATCHTOWER // LAST STAND",
    playline: "Niko forces the shot wide straight into Gagamaru's bear-claw reflex dive!",
    bonusPct: 0.14,
    accentColor: "#2EE8A8",
  },
  {
    id: "nagi_tsurugi",
    members: ["nagi", "tsurugi"],
    title: "TEAM V // GENIUS × ACCELERATION",
    playline: "Tsurugi explodes down the touchline and cuts back for Nagi's dead-stop volley!",
    bonusPct: 0.13,
    accentColor: "#A4FF3A",
  },
  {
    id: "isagi_kurona",
    members: ["isagi", "kurona"],
    title: "PLANET HOTLINE // ZERO-LAG ORBIT",
    playline: "Kurona snaps rapid wall-passes around Isagi to shatter the defensive line!",
    bonusPct: 0.16,
    accentColor: "#FB7185",
  },
  {
    id: "isagi_hiori",
    members: ["isagi", "hiori"],
    title: "REFLEX × METAVISION // NO-LOOK DIRECT",
    playline: "Hiori fires an impossible no-look curver straight onto Isagi's Direct Shot!",
    bonusPct: 0.18,
    accentColor: "#22D3EE",
  },
  {
    id: "karasu_otoya",
    members: ["karasu", "otoya"],
    title: "ASSASSIN × NINJA // SHADOW EXECUTION",
    playline: "Karasu draws the trap while Otoya ghosts behind the line for a stealth finish!",
    bonusPct: 0.15,
    accentColor: "#34D399",
  },
  {
    id: "kaiser_ness",
    members: ["kaiser", "ness"],
    title: "EMPEROR × MAGICIAN // BASTARD SPELL",
    playline: "Ness bends a magical assist straight onto Kaiser's world-fastest right swing!",
    bonusPct: 0.16,
    accentColor: "#D946EF",
  },
  {
    id: "loki_charles",
    members: ["loki", "charles"],
    title: "PXG MASTER × CONTRARIAN // GODSPEED IMP",
    playline: "Charles launches a contrarian rabona laser and Loki breaks the sound barrier to finish!",
    bonusPct: 0.2,
    accentColor: "#38BDF8",
  },
  {
    id: "snuffy_lorenzo",
    members: ["snuffy", "lorenzo"],
    title: "CROWN MESSENGER × ACE EATER // UBERS COFFIN",
    playline: "Snuffy designs the tactical trap and Don Lorenzo erases the rival ace completely!",
    bonusPct: 0.2,
    accentColor: "#A855F7",
  },
  {
    id: "lavinho_bunny",
    members: ["lavinho", "bunny"],
    title: "FC BARCHA // GINGA × SKY-HOPPER",
    playline: "Lavinho dances past two markers and floats a lofted chip for Bunny's stratospheric volley!",
    bonusPct: 0.2,
    accentColor: "#FACC15",
  },
  {
    id: "loki_hugo",
    members: ["loki", "hugo"],
    title: "FRANCE U-20 // GODSPEED × GRAVITY AXIS",
    playline: "Hugo collapses the midfield's balance and unleashes Loki into open space!",
    bonusPct: 0.2,
    accentColor: "#3B82F6",
  },
  {
    id: "noa_isagi",
    members: ["noa", "isagi"],
    title: "WORLD #1 × DEMON KING // LOGICAL AMBIDEXTERITY",
    playline: "Noel Noa draws three markers and tees up Isagi for a zero-error logical finish!",
    bonusPct: 0.2,
    accentColor: "#F5C451",
  },
  {
    id: "noa_kaiser",
    members: ["noa", "kaiser"],
    title: "BASTARD MÜNCHEN // MACHINE × EMPEROR",
    playline: "Noel Noa's logical break opens the needle's eye for Kaiser's thunderous impact!",
    bonusPct: 0.2,
    accentColor: "#2979FF",
  },
  {
    id: "noa_loki",
    members: ["noa", "loki"],
    title: "FRANCE WORLD FIVE // MACHINE × GODSPEED",
    playline: "Noel Noa and Julian Loki tear the pitch apart with terrifying world-champion speed!",
    bonusPct: 0.22,
    accentColor: "#38BDF8",
  },
  {
    id: "teddy_chris_prince",
    members: ["teddy", "chris_prince"],
    title: "ENGLAND // RAINBOW KNIGHT × PERFECT HERO",
    playline: "Teddy Knight slices inside with a Rainbow Cut-In and tees up Chris Prince's cannon!",
    bonusPct: 0.2,
    accentColor: "#38BDF8",
  },
  {
    id: "teddy_hugo",
    members: ["teddy", "hugo"],
    title: "NEW GEN XI // GRAVITY AXIS × RAINBOW CUT",
    playline: "Hugo tilts the midfield balance and unleashes Teddy Knight's unreadable wing cut-in!",
    bonusPct: 0.2,
    accentColor: "#60A5FA",
  },
  {
    id: "world_five_speed_scion",
    members: ["loki", "luna"],
    title: "WORLD FIVE // GODSPEED × ROYAL SCION",
    playline: "Leonardo Luna toys with the backline and slips a silky through-ball into Loki's supersonic lane!",
    bonusPct: 0.22,
    accentColor: "#38BDF8",
  },
  {
    id: "world_five_power_wall",
    members: ["blake", "silva"],
    title: "WORLD FIVE // GOAL JUNKIE × HEAVY TANK",
    playline: "Adam Blake and Dada Silva crush the striker's advance with terrifying world-class physique!",
    bonusPct: 0.21,
    accentColor: "#EF4444",
  },
  {
    id: "world_five_magic_axis",
    members: ["luna", "cavasoz"],
    title: "WORLD FIVE // RE AL SCION × ZERO-ERROR KICK",
    playline: "Pablo Cavasoz bends a pinpoint curler straight into Leonardo Luna's effortless stride!",
    bonusPct: 0.21,
    accentColor: "#E2E8F0",
  },
  {
    id: "wanima_twins",
    members: ["junichi_wanima", "keisuke_wanima"],
    title: "TEAM W // EYE CONTACT SYNCHRO",
    playline: "The Wanima twins lock eyes across the pitch to execute a zero-tell one-two ambush!",
    bonusPct: 0.14,
    accentColor: "#FBBF24",
  },
  {
    id: "nigeria_eagles",
    members: ["onazi", "kuso"],
    title: "NIGERIA U-20 // SKY EAGLE × PLAYMAKER",
    playline: "Godwin Kuso slices past the press and floats a pinpoint lob for Onazi's sky-high volley!",
    bonusPct: 0.17,
    accentColor: "#34D399",
  },
  {
    id: "england_u20_vanguard",
    members: ["teddy", "lockhart"],
    title: "ENGLAND U-20 // RAINBOW KNIGHT × IRON MAN",
    playline: "Robin Lockhart bulldozes through midfield and releases Teddy Knight down the open flank!",
    bonusPct: 0.19,
    accentColor: "#E11D48",
  },
  {
    id: "japan_u20_iron_wall",
    members: ["aiku", "nio"],
    title: "JAPAN U-20 // SERPENT × DOBERMAN",
    playline: "Kazuma Nio locks onto the runner's hip while Oliver Aiku slams the defensive cage shut!",
    bonusPct: 0.16,
    accentColor: "#FB923C",
  },
];

export function findComboSynergy(keys: CharacterKey[]): ComboSynergy | null {
  const keySet = new Set(keys);
  for (const syn of COMBO_SYNERGIES) {
    if (keySet.has(syn.members[0]) && keySet.has(syn.members[1])) {
      return syn;
    }
  }
  return null;
}

/**
 * Every player has strictly ONE Ult (either ATTACK ULT or DEFENSE ULT):
 * - Attack-Ult players (FW & attacking MF) have ATTACK ULT only (they defend with Normal Block — no Ult popup).
 * - Defense-Ult players (DF, GK & defensive anchors like Karasu) have DEFENSE ULT only (they attack with Normal Shot — no Ult popup).
 */
export type UltType = "ATTACK" | "DEFENSE";

export function getCardUltType(card: CharacterCard): UltType {
  if (card.ultType) return card.ultType;
  return card.bestPosition === "DF" || card.bestPosition === "GK"
    ? "DEFENSE"
    : "ATTACK";
}

export function getPrimaryUlt(card: CharacterCard): {
  type: UltType;
  skill: UltSkill;
} {
  const type = getCardUltType(card);
  return {
    type,
    skill: type === "ATTACK" ? card.attackUlt : card.defenseUlt,
  };
}

export function hasAttackUlt(card: CharacterCard): boolean {
  return card.ults.some(
    (u) => u.category === "SHOOT" || u.category === "PASS" || u.category === "DRIBBLE"
  );
}

export function hasDefenseUlt(card: CharacterCard): boolean {
  return card.ults.some((u) => u.category === "DEFENSE");
}

export function getUltsByCategory(
  card: CharacterCard,
  category: UltCategory
): CharacterUlt[] {
  return card.ults.filter((u) => u.category === category);
}

export function getAttackUlts(card: CharacterCard): CharacterUlt[] {
  return card.ults.filter(
    (u) => u.category === "SHOOT" || u.category === "PASS" || u.category === "DRIBBLE"
  );
}

export function getDefenseUlts(card: CharacterCard): CharacterUlt[] {
  return card.ults.filter((u) => u.category === "DEFENSE");
}

export function hasPhaseUlt(
  card: CharacterCard,
  phase: "ATTACK" | "DEFENSE"
): boolean {
  return phase === "ATTACK" ? hasAttackUlt(card) : hasDefenseUlt(card);
}

/**
 * Picks a RANDOM manga panel (1..5) for a character's Ult cut-in so consecutive Ults
 * never lock to the same image. Prefers avoiding `avoidUrl` when possible.
 */
export function pickRandomUltPanel(
  card: CharacterCard,
  avoidUrl?: string,
  rng: () => number = Math.random
): string {
  if (card.isStarterFacility) return "";
  const dir = card.ultPanelDir ?? card.characterKey;
  const candidates = [1, 2, 3, 4, 5].map((num) =>
    withBasePath(`/panels/optimized/edited/${dir}/${dir}-${num}.webp`)
  );
  const pool =
    avoidUrl && candidates.length > 1
      ? candidates.filter((u) => u !== avoidUrl)
      : candidates;
  const idx = Math.min(pool.length - 1, Math.max(0, Math.floor(rng() * pool.length)));
  return pool[idx];
}

export interface UltPanelSet {
  superGoal: number;
  goal: number;
  blocked: number;
  defenseSave: number;
  conceded: number;
}

/**
 * Reference manga panel index table (1..5 under /panels/optimized/edited/<char>/)
 * retained for deterministic lookups/tests alongside pickRandomUltPanel().
 */
export const CHARACTER_ULT_PANELS: Partial<Record<CharacterKey, UltPanelSet>> = {
  isagi:    { superGoal: 2, goal: 3, blocked: 4, defenseSave: 1, conceded: 5 },
  barou:    { superGoal: 3, goal: 1, blocked: 2, defenseSave: 5, conceded: 4 },
  nagi:     { superGoal: 1, goal: 4, blocked: 5, defenseSave: 3, conceded: 2 },
  bachira:  { superGoal: 5, goal: 1, blocked: 2, defenseSave: 3, conceded: 4 },
  chigiri:  { superGoal: 3, goal: 2, blocked: 5, defenseSave: 1, conceded: 4 },
  kunigami: { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  reo:      { superGoal: 2, goal: 4, blocked: 3, defenseSave: 5, conceded: 1 },
  rin:      { superGoal: 2, goal: 5, blocked: 1, defenseSave: 4, conceded: 3 },
  shidou:   { superGoal: 2, goal: 4, blocked: 5, defenseSave: 3, conceded: 1 },
  aiku:     { superGoal: 1, goal: 3, blocked: 5, defenseSave: 4, conceded: 2 },
  kaiser:   { superGoal: 1, goal: 3, blocked: 5, defenseSave: 4, conceded: 2 },
  sae:      { superGoal: 5, goal: 3, blocked: 2, defenseSave: 1, conceded: 4 },
  gagamaru: { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  igarashi: { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  raichi:   { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  kuon:     { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  niko:         { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  tsurugi:      { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  aryu:         { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  naruhaya:     { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  tokimitsu:    { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  nanase:       { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  kurona:       { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  kiyora:       { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  otoya:        { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  yukimiya:     { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  karasu:       { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  hiori:        { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  sendou:       { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  ness:         { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  agi:          { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  loki:         { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  lavinho:      { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  chris_prince: { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  snuffy:       { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  lorenzo:      { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  charles:      { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  hugo:         { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  bunny:        { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  noa:          { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  teddy:        { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  onazi:        { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  bluelockman:    { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  iemon:          { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  fukaku:         { superGoal: 1, goal: 2, blocked: 3, defenseSave: 2, conceded: 5 },
  blake:          { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  silva:          { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  nio:            { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  darai:          { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  neru:           { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  bello:          { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  oboabona:       { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  leyden:         { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  exum:           { superGoal: 1, goal: 2, blocked: 3, defenseSave: 1, conceded: 5 },
  imamura:        { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  keisuke_wanima: { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  luna:           { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  cavasoz:        { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  grim:           { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  gesner:         { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  kuso:           { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  lockhart:       { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  kira:           { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  okawa:          { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
  junichi_wanima: { superGoal: 1, goal: 2, blocked: 3, defenseSave: 4, conceded: 5 },
};

export function getCharacterUltPanel(
  card: CharacterCard,
  tier: UltShotTier
): string {
  const dir = card.ultPanelDir ?? card.characterKey;
  const set = CHARACTER_ULT_PANELS[card.characterKey];
  if (!set) return card.panelImage;

  const num =
    tier === "SUPER_GOAL"
      ? set.superGoal
      : tier === "GOAL"
      ? set.goal
      : tier === "BLOCKED"
      ? set.blocked
      : tier === "DEFENSE_SAVE" || tier === "STEAL" || tier === "SUPER_CLEAR"
      ? set.defenseSave
      : set.conceded;

  return withBasePath(`/panels/optimized/edited/${dir}/${dir}-${num}.webp`);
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
  /** Strictly ONE Ult type per card for legacy helpers */
  ultType: UltType;
  /** 1 Ult for N/R/SR; 2 Ults for SSR/UR (SHOOT, PASS, DRIBBLE, and/or DEFENSE) */
  ults: CharacterUlt[];
  attackUlt: UltSkill;
  defenseUlt: UltSkill;
  /** Edited 16:9 manga panel used in Ult Cut-Ins & Card details */
  panelImage: string;
  /** Lightweight thumbnail for 2D pitch tokens & lists */
  thumbImage: string;
  /** Optional transparent character cutout for FIFA card pop-out & cut-ins */
  cutoutImage?: string;
  /** Optional override folder under /panels/optimized/edited/<dir> for alternate UR forms (e.g. isagi_gamble) */
  ultPanelDir?: string;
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

export const RARITY_ORDER: Rarity[] = ["UR", "SSR", "SR", "R", "N"];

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
    fullName: "ROOKIE",
    color: "#B4BDC9",
    borderColor: "#788496",
    bgFrom: "#1E222B",
    bgTo: "#0D0F14",
    maxLevel: 20,
    pullRate: 0.472,
  },
  R: {
    label: "R",
    fullName: "STARTER",
    color: "#38BDF8",
    borderColor: "#38BDF8",
    bgFrom: "#0E294D",
    bgTo: "#071326",
    maxLevel: 30,
    pullRate: 0.4,
  },
  SR: {
    label: "SR",
    fullName: "ELITE",
    color: "#C084FC",
    borderColor: "#C084FC",
    bgFrom: "#2B134A",
    bgTo: "#100720",
    maxLevel: 40,
    pullRate: 0.1,
  },
  SSR: {
    label: "SSR",
    fullName: "ALL-STAR",
    color: "#F5C451",
    borderColor: "#F5C451",
    bgFrom: "#0E1D59",
    bgTo: "#050A24",
    maxLevel: 50,
    pullRate: 0.022,
  },
  UR: {
    label: "UR",
    fullName: "WORLD STAR",
    color: "#FF3B7F",
    borderColor: "#FF4D8D",
    bgFrom: "#2A0A26",
    bgTo: "#090414",
    maxLevel: 60,
    pullRate: 0.006,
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

export interface Blueprint {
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
  /** Normalized 0-100 profile at SSR/UR baseline; scaled cleanly for N / R / SR / SSR / UR */
  ssrProfile: FifaBaseStats;
  /** Optional explicit single-Ult type override (defaults to DEFENSE for DF/GK, ATTACK for FW/MF) */
  ultType?: UltType;
  rarities: Rarity[];
  variants: Partial<
    Record<
      Rarity,
      {
        epithet: string;
        panelNum: number;
        cutoutNum?: 1 | 2;
        nameOverride?: string;
        shortNameOverride?: string;
        accentColorOverride?: string;
        ultPanelDir?: string;
        baseStatsOverride?: FifaBaseStats;
        attackUlt: UltSkill;
        defenseUlt: UltSkill;
      }
    >
  >;
}

const RARITY_STAT_SCALE: Record<Rarity, number> = {
  N: 0.62,
  R: 0.73,
  SR: 0.85,
  SSR: 1.0,
  UR: 1.0,
};

export const STAT_CAP = 120;

/**
 * Canon-strength ★5 Max OVR targets so every card within a rarity tier stays tightly balanced:
 * - SSR: 101 – 105 (ranked by Blue Lock / NEL / U-20 World Cup canon strength)
 * - UR:  111 – 115 (World #1 & Masters 114–115, World Five & peak New Gen XI 112–113, Gamble Isagi 111)
 */
export const TARGET_STAR5_OVR: Partial<Record<string, number>> = {
  // UR (111 – 115)
  noa_ur: 115,
  snuffy_ur: 115,
  chris_prince_ur: 114,
  lavinho_ur: 114,
  loki_ur: 114,
  luna_ur: 114,
  blake_ur: 113,
  silva_ur: 113,
  cavasoz_ur: 113,
  kaiser_ur: 113,
  lorenzo_ur: 113,
  sae_ur: 112,
  hugo_ur: 112,
  bunny_ur: 112,
  teddy_ur: 112,
  isagi_ur: 111,

  // SSR (101 – 105)
  rin_ssr: 105,
  isagi_ssr: 105,
  barou_ssr: 105,
  shidou_ssr: 105,
  aiku_ssr: 105,
  gagamaru_ssr: 105,
  lockhart_ssr: 105,
  charles_ssr: 105,
  bachira_ssr: 104,
  chigiri_ssr: 104,
  nagi_ssr: 104,
  reo_ssr: 104,
  hiori_ssr: 104,
  karasu_ssr: 104,
  ness_ssr: 104,
  onazi_ssr: 104,
  kunigami_ssr: 103,
  yukimiya_ssr: 103,
  otoya_ssr: 103,
  agi_ssr: 103,
  niko_ssr: 103,
  aryu_ssr: 103,
  kurona_ssr: 102,
  tsurugi_ssr: 101,
};

function computeWeightedStar5Ovr(base: FifaBaseStats, pos: Position): number {
  const s5 = (v: number) => Math.min(STAT_CAP, Math.round((v + 12) * 1.09));
  const pac = s5(base.pac);
  const sho = s5(base.sho);
  const pas = s5(base.pas);
  const dri = s5(base.dri);
  const def = s5(base.def);
  const phy = s5(base.phy);
  let raw: number;
  if (pos === "FW") {
    raw = sho * 0.34 + dri * 0.24 + pac * 0.2 + pas * 0.1 + phy * 0.12;
  } else if (pos === "MF") {
    raw = pas * 0.28 + dri * 0.26 + pac * 0.16 + sho * 0.14 + def * 0.1 + phy * 0.06;
  } else if (pos === "DF") {
    raw = def * 0.4 + phy * 0.26 + pac * 0.16 + pas * 0.12 + dri * 0.06;
  } else {
    raw = def * 0.46 + phy * 0.28 + pac * 0.14 + pas * 0.12;
  }
  return Math.min(STAT_CAP, Math.round(raw));
}

function scaleProfile(
  profile: FifaBaseStats,
  rarity: Rarity,
  pos: Position,
  cardId: string
): FifaBaseStats {
  const clamp = (v: number) => Math.max(36, Math.min(STAT_CAP, Math.round(v)));
  const targetMaxOvr = TARGET_STAR5_OVR[cardId];

  if (targetMaxOvr !== undefined) {
    // Binary-search a uniform scale factor so the character's relative stat identity stays intact
    // while their ★5 OVR lands cleanly on their canon strength target.
    let lo = 0.7;
    let hi = 1.25;
    let best: FifaBaseStats = {
      pac: clamp(profile.pac),
      sho: clamp(profile.sho),
      pas: clamp(profile.pas),
      dri: clamp(profile.dri),
      def: clamp(profile.def),
      phy: clamp(profile.phy),
    };
    let bestDiff = Math.abs(computeWeightedStar5Ovr(best, pos) - targetMaxOvr);

    for (let iter = 0; iter < 24; iter += 1) {
      const mid = (lo + hi) / 2;
      const cand: FifaBaseStats = {
        pac: clamp(profile.pac * mid),
        sho: clamp(profile.sho * mid),
        pas: clamp(profile.pas * mid),
        dri: clamp(profile.dri * mid),
        def: clamp(profile.def * mid),
        phy: clamp(profile.phy * mid),
      };
      const ovr = computeWeightedStar5Ovr(cand, pos);
      const diff = Math.abs(ovr - targetMaxOvr);
      if (diff < bestDiff) {
        best = cand;
        bestDiff = diff;
      }
      if (ovr < targetMaxOvr) {
        lo = mid;
      } else if (ovr > targetMaxOvr) {
        hi = mid;
      } else {
        best = cand;
        break;
      }
    }
    return best;
  }

  const rarityScale = RARITY_STAT_SCALE[rarity];
  return {
    pac: clamp(profile.pac * rarityScale),
    sho: clamp(profile.sho * rarityScale),
    pas: clamp(profile.pas * rarityScale),
    dri: clamp(profile.dri * rarityScale),
    def: clamp(profile.def * rarityScale),
    phy: clamp(profile.phy * rarityScale),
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
    ssrProfile: { pac: 84, sho: 90, pas: 86, dri: 85, def: 70, phy: 74 },
    rarities: ["N", "R", "SR", "SSR", "UR"],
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
      UR: {
        nameOverride: "ISAGI YOICHI (GAMBLE)",
        shortNameOverride: "ISAGI [GAMBLE]",
        accentColorOverride: "#00FFA3",
        ultPanelDir: "isagi_gamble",
        epithet: "ALL-IN GAMBLE // DEMON KING",
        panelNum: 1,
        baseStatsOverride: { pac: 88, sho: 95, pas: 92, dri: 90, def: 77, phy: 80 },
        attackUlt: {
          name: "Demon King: All-In Luck Volley",
          subtitle: "CHAOS GAMBLE AWAKENING",
          impactWord: "ALL-IN GAMBLE!!",
          multiplier: 1.79,
          description: "Stakes his entire ego on the wildest 1% pocket of chaos and buries the game-winning direct shot.",
        },
        defenseUlt: {
          name: "White-Soul Zero Gamble Read",
          subtitle: "ULTIMATE METAVISION",
          impactWord: "CHECKMATE!!",
          multiplier: 1.6,
          description: "Bets everything on the sole winning line to erase the enemy's ultimate play.",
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
    ssrProfile: { pac: 83, sho: 91, pas: 66, dri: 86, def: 63, phy: 89 },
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
    ssrProfile: { pac: 79, sho: 89, pas: 79, dri: 91, def: 56, phy: 76 },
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
    ssrProfile: { pac: 86, sho: 81, pas: 86, dri: 93, def: 64, phy: 68 },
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
    ssrProfile: { pac: 94, sho: 84, pas: 80, dri: 88, def: 68, phy: 72 },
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
    ssrProfile: { pac: 80, sho: 90, pas: 68, dri: 76, def: 79, phy: 92 },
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
    ssrProfile: { pac: 82, sho: 82, pas: 89, dri: 86, def: 84, phy: 82 },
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
    ssrProfile: { pac: 87, sho: 92, pas: 86, dri: 90, def: 77, phy: 83 },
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
    ssrProfile: { pac: 87, sho: 92, pas: 71, dri: 84, def: 66, phy: 88 },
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
    ssrProfile: { pac: 83, sho: 67, pas: 79, dri: 74, def: 94, phy: 91 },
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
    ssrProfile: { pac: 90, sho: 96, pas: 85, dri: 91, def: 75, phy: 86 },
    rarities: ["UR"],
    variants: {
      UR: {
        epithet: "GOD'S CHOSEN EMPEROR",
        panelNum: 2,
        cutoutNum: 1,
        attackUlt: {
          name: "Kaiser Impact: Magnus",
          subtitle: "WORLD #1 SWING SPEED",
          impactWord: "KAISER IMPACT",
          multiplier: 1.78,
          description: "Threads an impossible royal-blue & gold curved rocket through the needle's eye.",
        },
        defenseUlt: {
          name: "Emperor Metavision Intercept",
          subtitle: "NEW GEN XI",
          impactWord: "KNEEL",
          multiplier: 1.56,
          description: "Cuts off the rival counter with cold New Gen XI anticipation.",
        },
      },
    },
  },

  // 12. SAE ITOSHI — UR ONLY (Best: MF)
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
    ssrProfile: { pac: 88, sho: 89, pas: 96, dri: 94, def: 82, phy: 78 },
    rarities: ["UR"],
    variants: {
      UR: {
        epithet: "NEW GEN XI MAESTRO",
        panelNum: 1,
        cutoutNum: 1,
        attackUlt: {
          name: "Beautiful Destruction",
          subtitle: "IMPOSSIBLE-ANGLE FINISHER",
          impactWord: "MAESTRO",
          multiplier: 1.76,
          description: "Floats past slide tackles in numerical flow and curls an impossible-angle goal.",
        },
        defenseUlt: {
          name: "Surgical Counter-Steal",
          subtitle: "0.01° ERROR",
          impactWord: "DISSECTED",
          multiplier: 1.65,
          description: "Reads the attacker's center of gravity and steals the ball with zero wasted motion.",
        },
      },
    },
  },

  // 13. GAGAMARU GIN — N / R / SR / SSR (Best: GK, Secondary: DF)
  {
    key: "gagamaru",
    index: "13",
    name: "GAGAMARU GIN",
    shortName: "GAGAMARU",
    japaneseName: "我牙丸 吟",
    jerseyNumber: "#06",
    bestPosition: "GK",
    positionLabel: "GK",
    secondaryPosition: "DF",
    accentColor: "#2EE8A8",
    secondaryColor: "#0E7C5B",
    shader: {
      primaryColor: "#2EE8A8",
      secondaryColor: "#0E7C5B",
      turbulence: 1.4,
      speed: 1.5,
      vortexStrength: 1.2,
      curlScale: 0.95,
      emberIntensity: 1.25,
    },
    ssrProfile: { pac: 82, sho: 72, pas: 74, dri: 70, def: 94, phy: 92 },
    rarities: ["N", "R", "SR", "SSR"],
    variants: {
      N: {
        epithet: "WILD REFLEX",
        panelNum: 1,
        attackUlt: {
          name: "Acrobatic Clear Kick",
          subtitle: "INSTINCT LAUNCH",
          impactWord: "WILD!",
          multiplier: 1.08,
          description: "Hurls a flat distribution forward from a diving stance.",
        },
        defenseUlt: {
          name: "Wild Dive Save",
          subtitle: "RAW INSTINCT",
          impactWord: "BLOCK!",
          multiplier: 1.24,
          description: "Throws his whole body horizontally to punch the ball wide.",
        },
      },
      R: {
        epithet: "BEAST DIVING",
        panelNum: 2,
        attackUlt: {
          name: "Scorpion Restart",
          subtitle: "FLEXIBLE BODY",
          impactWord: "SPRING!",
          multiplier: 1.15,
          description: "Launches an unexpected counter throw right past midfield.",
        },
        defenseUlt: {
          name: "Handstand Reflex Parry",
          subtitle: "ACROBAT GK",
          impactWord: "SAVED!",
          multiplier: 1.38,
          description: "Flips onto one hand to tip a top-corner shot over the bar.",
        },
      },
      SR: {
        epithet: "BEAR-SLAYER",
        panelNum: 3,
        attackUlt: {
          name: "Scorpion Box Volley",
          subtitle: "LAST-MINUTE RUSH",
          impactWord: "SCORPION",
          multiplier: 1.28,
          description: "Charges up for a corner kick and twists into a fierce header.",
        },
        defenseUlt: {
          name: "Bear-Claw Instinct Grab",
          subtitle: "U-20 GUARDIAN",
          impactWord: "CAUGHT!",
          multiplier: 1.54,
          description: "Snatches a blistering point-blank volley straight out of mid-air.",
        },
      },
      SSR: {
        epithet: "EGOIST GUARDIAN",
        panelNum: 4,
        attackUlt: {
          name: "Wild Counter-Rocket",
          subtitle: "APEX DISTRIBUTION",
          impactWord: "UNLEASH!",
          multiplier: 1.35,
          description: "Triggers a lethal instant counter straight to the striker line.",
        },
        defenseUlt: {
          name: "Beast God: Zero-Point Save",
          subtitle: "BLUE LOCK #1 GK",
          impactWord: "DENIED!!",
          multiplier: 1.72,
          description: "Twists in mid-air like a mountain beast to parry even Super-Goal trajectories.",
        },
      },
    },
  },

  // 14. IGARASHI GURIMU — N / R (Best: DF)
  {
    key: "igarashi",
    index: "14",
    name: "IGARASHI GURIMU",
    shortName: "IGARASHI",
    japaneseName: "五十嵐 栗夢",
    jerseyNumber: "#13",
    bestPosition: "DF",
    positionLabel: "CB",
    accentColor: "#F4B834",
    secondaryColor: "#92600A",
    shader: {
      primaryColor: "#F4B834",
      secondaryColor: "#92600A",
      turbulence: 1.0,
      speed: 1.05,
      vortexStrength: 0.9,
      curlScale: 0.75,
      emberIntensity: 1.0,
    },
    ssrProfile: { pac: 74, sho: 64, pas: 66, dri: 68, def: 78, phy: 76 },
    rarities: ["N", "R"],
    variants: {
      N: {
        epithet: "NAMUSAN BLOCK",
        panelNum: 1,
        attackUlt: {
          name: "Desperation Scramble",
          subtitle: "MONK GRIT",
          impactWord: "NAMUSAN!",
          multiplier: 1.06,
          description: "Throws himself forward praying for a lucky rebound.",
        },
        defenseUlt: {
          name: "Face-Block Sacrifice",
          subtitle: "ZERO SHAME",
          impactWord: "NAMUSAN!",
          multiplier: 1.22,
          description: "Stays on the goal line to absorb a shot with sheer survival instinct.",
        },
      },
      R: {
        epithet: "MALICIA FOUL",
        panelNum: 2,
        attackUlt: {
          name: "Penalty Box Dive",
          subtitle: "DARK ARTS",
          impactWord: "FOUL!!",
          multiplier: 1.14,
          description: "Draws desperate contact inside the crowded penalty area.",
        },
        defenseUlt: {
          name: "Malicia Stopper Trap",
          subtitle: "TACTICAL FOUL",
          impactWord: "WHISTLE!",
          multiplier: 1.36,
          description: "Baits the charging striker into an aggressive shoulder foul to kill the attack.",
        },
      },
    },
  },

  // 15. RAICHI JINGO — N / R / SR (Best: DF, Secondary: MF)
  {
    key: "raichi",
    index: "15",
    name: "RAICHI JINGO",
    shortName: "RAICHI",
    japaneseName: "雷市 陣吾",
    jerseyNumber: "#22",
    bestPosition: "DF",
    positionLabel: "CDM",
    secondaryPosition: "MF",
    accentColor: "#FF762A",
    secondaryColor: "#A63208",
    shader: {
      primaryColor: "#FF762A",
      secondaryColor: "#A63208",
      turbulence: 1.7,
      speed: 1.4,
      vortexStrength: 1.35,
      curlScale: 1.1,
      emberIntensity: 1.3,
    },
    ssrProfile: { pac: 83, sho: 74, pas: 75, dri: 74, def: 90, phy: 93 },
    rarities: ["N", "R", "SR"],
    variants: {
      N: {
        epithet: "STAMINA DOG",
        panelNum: 1,
        attackUlt: {
          name: "Overtime Power Strike",
          subtitle: "NO FATIGUE",
          impactWord: "ROAR!",
          multiplier: 1.1,
          description: "Hammers a raw physical drive through tired defenders.",
        },
        defenseUlt: {
          name: "Relentless Hound Press",
          subtitle: "INFINITE LUNGS",
          impactWord: "MINE!",
          multiplier: 1.24,
          description: "Stays glued to the ball carrier's heels until forced backward.",
        },
      },
      R: {
        epithet: "SEXY FOOTBALL",
        panelNum: 2,
        attackUlt: {
          name: "Sexy Knuckle Drive",
          subtitle: "PURE MUSCLE",
          impactWord: "SEXY!!",
          multiplier: 1.2,
          description: "Crashes straight up the spine and unleashes a blistering strike.",
        },
        defenseUlt: {
          name: "Sexy Man-Mark Clamp",
          subtitle: "1v1 LOCKDOWN",
          impactWord: "LOCKED!",
          multiplier: 1.39,
          description: "Cuts off every dribble angle with relentless physical pressure.",
        },
      },
      SR: {
        epithet: "MAN-MARK LOCK",
        panelNum: 3,
        attackUlt: {
          name: "Bulldog Breakaway",
          subtitle: "STAMINA MONSTER",
          impactWord: "CRUSH!",
          multiplier: 1.3,
          description: "Out-muscles midfielders late in the match to smash toward goal.",
        },
        defenseUlt: {
          name: "Sexy Football: Ace Prison",
          subtitle: "ANTI-SNUFFY PRESS",
          impactWord: "SHUTDOWN!",
          multiplier: 1.56,
          description: "Shackles the opposing ace in a suffocating 90-minute shadow mark.",
        },
      },
    },
  },

  // 16. KUON WATARU — N / R (Best: DF, Secondary: MF)
  {
    key: "kuon",
    index: "16",
    name: "KUON WATARU",
    shortName: "KUON",
    japaneseName: "久遠 渉",
    jerseyNumber: "#14",
    bestPosition: "DF",
    positionLabel: "CB",
    secondaryPosition: "MF",
    accentColor: "#7C9AFF",
    secondaryColor: "#2C4296",
    shader: {
      primaryColor: "#7C9AFF",
      secondaryColor: "#2C4296",
      turbulence: 1.05,
      speed: 1.2,
      vortexStrength: 1.0,
      curlScale: 0.85,
      emberIntensity: 1.05,
    },
    ssrProfile: { pac: 78, sho: 74, pas: 76, dri: 72, def: 82, phy: 84 },
    rarities: ["N", "R"],
    variants: {
      N: {
        epithet: "HIGH JUMP",
        panelNum: 1,
        attackUlt: {
          name: "Back-Post Header",
          subtitle: "VERTICAL LEAP",
          impactWord: "RISE!",
          multiplier: 1.12,
          description: "Hangs above markers to flick a sharp header toward goal.",
        },
        defenseUlt: {
          name: "Aerial Clearance Leap",
          subtitle: "AIR CONTROL",
          impactWord: "CLEAR!",
          multiplier: 1.22,
          description: "Out-jumps the forward to head away a dangerous cross.",
        },
      },
      R: {
        epithet: "DOUBLE AGENT",
        panelNum: 2,
        attackUlt: {
          name: "Hat-Trick Sky Hammer",
          subtitle: "PEAK VERTICAL",
          impactWord: "SOAR!",
          multiplier: 1.22,
          description: "Explodes upward for a clinical downward header.",
        },
        defenseUlt: {
          name: "Tactical Sacrifice Tackle",
          subtitle: "TEAM Z REDEMPTION",
          impactWord: "STOPPED!",
          multiplier: 1.38,
          description: "Lunges recklessly across the lane to kill a guaranteed counter.",
        },
      },
    },
  },

  // 17. NIKO IKKI — N / R / SR / SSR (Best: DF, Secondary: MF)
  {
    key: "niko",
    index: "17",
    name: "NIKO IKKI",
    shortName: "NIKO",
    japaneseName: "二子 一揮",
    jerseyNumber: "#03",
    bestPosition: "DF",
    positionLabel: "CB",
    secondaryPosition: "MF",
    accentColor: "#38D6FF",
    secondaryColor: "#0E5E82",
    shader: {
      primaryColor: "#38D6FF",
      secondaryColor: "#0E5E82",
      turbulence: 1.15,
      speed: 1.25,
      vortexStrength: 1.25,
      curlScale: 0.9,
      emberIntensity: 1.18,
    },
    ssrProfile: { pac: 81, sho: 70, pas: 88, dri: 80, def: 93, phy: 79 },
    rarities: ["N", "R", "SR", "SSR"],
    variants: {
      N: {
        epithet: "BLIND-SPOT",
        panelNum: 1,
        attackUlt: {
          name: "Vision Through-Pass",
          subtitle: "GAME READER",
          impactWord: "SEEN!",
          multiplier: 1.1,
          description: "Spots the unmarked lane to start a quick build-up.",
        },
        defenseUlt: {
          name: "Blind-Spot Interception",
          subtitle: "TACTICAL EYE",
          impactWord: "READ!",
          multiplier: 1.25,
          description: "Steals the ball from the blind side of the rushing winger.",
        },
      },
      R: {
        epithet: "SHADOW BRAIN",
        panelNum: 2,
        attackUlt: {
          name: "Switch-Field Ping",
          subtitle: "FIELD SCAN",
          impactWord: "SCAN!",
          multiplier: 1.18,
          description: "Bends an accurate diagonal pass to flip the attack.",
        },
        defenseUlt: {
          name: "Passing-Lane Eraser",
          subtitle: "PREDATOR VISION",
          impactWord: "CUT!",
          multiplier: 1.38,
          description: "Reads the pass two beats early and intercepts cleanly.",
        },
      },
      SR: {
        epithet: "WATCHTOWER",
        panelNum: 3,
        attackUlt: {
          name: "Counter-Trigger Lob",
          subtitle: "UBERS BRAIN",
          impactWord: "DIRECT!",
          multiplier: 1.26,
          description: "Turns a turnover into an immediate breakaway assist.",
        },
        defenseUlt: {
          name: "Watchtower Trap",
          subtitle: "U-20 DEFENDER",
          impactWord: "CAUGHT!",
          multiplier: 1.54,
          description: "Monitors all 22 players simultaneously to crush the killer pass.",
        },
      },
      SSR: {
        epithet: "METAVISION DFC",
        panelNum: 4,
        attackUlt: {
          name: "Metavision Launch Vector",
          subtitle: "TOTAL CONTROL",
          impactWord: "REWRITE!",
          multiplier: 1.36,
          description: "Unlocks a pitch-wide vision pass launching a deadly counter.",
        },
        defenseUlt: {
          name: "Metavision Watchtower: Zero",
          subtitle: "UBERS CORE",
          impactWord: "CHECKMATE",
          multiplier: 1.71,
          description: "Predicts the striker's exact shot vector and erases it before impact.",
        },
      },
    },
  },

  // 18. ZANTETSU TSURUGI — N / R / SR / SSR (Best: FW, Secondary: MF)
  {
    key: "tsurugi",
    index: "18",
    name: "ZANTETSU TSURUGI",
    shortName: "TSURUGI",
    japaneseName: "剣城 斬鉄",
    jerseyNumber: "#12",
    bestPosition: "FW",
    positionLabel: "RW",
    secondaryPosition: "MF",
    accentColor: "#A4FF3A",
    secondaryColor: "#3D8208",
    shader: {
      primaryColor: "#A4FF3A",
      secondaryColor: "#3D8208",
      turbulence: 1.5,
      speed: 2.05,
      vortexStrength: 1.4,
      curlScale: 1.15,
      emberIntensity: 1.32,
    },
    ssrProfile: { pac: 95, sho: 87, pas: 72, dri: 84, def: 64, phy: 80 },
    rarities: ["N", "R", "SR", "SSR"],
    variants: {
      N: {
        epithet: "ZERO-TO-MAX",
        panelNum: 1,
        attackUlt: {
          name: "First-Step Burst Shot",
          subtitle: "ACCELERATION",
          impactWord: "ZOOM!",
          multiplier: 1.18,
          description: "Blows past his marker in two strides and fires low.",
        },
        defenseUlt: {
          name: "Recovery Sprint",
          subtitle: "EXPLOSIVE START",
          impactWord: "FLASH!",
          multiplier: 1.12,
          description: "Closes down a wide winger with blistering initial acceleration.",
        },
      },
      R: {
        epithet: "GOLDEN ZONE",
        panelNum: 2,
        attackUlt: {
          name: "Golden Zone Curler",
          subtitle: "LEFT-FOOT SPECIAL",
          impactWord: "SWERVE!",
          multiplier: 1.32,
          description: "Cuts inside from the right wing and bends a trademark left-foot strike.",
        },
        defenseUlt: {
          name: "Lightning Back-Track",
          subtitle: "SPRINT PRESS",
          impactWord: "SNATCH!",
          multiplier: 1.2,
          description: "Overtakes the rival attacker over the first 10 meters.",
        },
      },
      SR: {
        epithet: "ROCKET LEFT",
        panelNum: 3,
        attackUlt: {
          name: "Ignition Golden Zone",
          subtitle: "EXPLOSIVE TOP SPEED",
          impactWord: "IGNITE!!",
          multiplier: 1.48,
          description: "Detonates from standstill past two defenders into a roaring far-post curler.",
        },
        defenseUlt: {
          name: "Turbo Sideline Cut",
          subtitle: "BLITZ PRESS",
          impactWord: "INTERCEPT",
          multiplier: 1.3,
          description: "Sprints straight through the passing triangle to regain possession.",
        },
      },
      SSR: {
        epithet: "PXG HYPER-ACCELERATION",
        panelNum: 4,
        attackUlt: {
          name: "Hyper-Speed Mach Blitz",
          subtitle: "ZERO-TO-TOP IN ONE STEP",
          impactWord: "HYPERSPEED!!",
          multiplier: 1.63,
          description: "Detonates instant PXG top-gear acceleration to blow past the backline straight into the box.",
        },
        defenseUlt: {
          name: "Mach-Zero Recovery Clamp",
          subtitle: "EXPLOSIVE TRACKBACK",
          impactWord: "BLITZED!",
          multiplier: 1.44,
          description: "Closes a massive counterattack gap in three explosive strides to strip the ball.",
        },
      },
    },
  },

  // 19. ARYU JYUBEI — SR / SSR (Best: DF, Secondary: GK)
  {
    key: "aryu",
    index: "19",
    name: "ARYU JYUBEI",
    shortName: "ARYU",
    japaneseName: "蟻生 十兵衛",
    jerseyNumber: "#02",
    bestPosition: "DF",
    positionLabel: "CB",
    secondaryPosition: "GK",
    accentColor: "#D4A8FF",
    secondaryColor: "#6B21A8",
    shader: {
      primaryColor: "#D4A8FF",
      secondaryColor: "#6B21A8",
      turbulence: 1.15,
      speed: 1.1,
      vortexStrength: 1.15,
      curlScale: 0.9,
      emberIntensity: 1.22,
    },
    ssrProfile: { pac: 80, sho: 69, pas: 75, dri: 72, def: 93, phy: 92 },
    rarities: ["SR", "SSR"],
    variants: {
      SR: {
        epithet: "OSHA REACH",
        panelNum: 1,
        attackUlt: {
          name: "Skyline Glam Header",
          subtitle: "195CM REACH",
          impactWord: "OSHA!!",
          multiplier: 1.3,
          description: "Stretches impossibly high to nod home a glamorous corner.",
        },
        defenseUlt: {
          name: "Glamorous Reach Clear",
          subtitle: "STYLISH AERIAL",
          impactWord: "OSHA!!",
          multiplier: 1.56,
          description: "Extends long legs mid-air to pluck a sure-goal lob off the line.",
        },
      },
      SSR: {
        epithet: "GLAM SKYSCRAPER",
        panelNum: 2,
        attackUlt: {
          name: "Glamorous Set-Piece Surge",
          subtitle: "HIGHEST POINT",
          impactWord: "DIVINE!",
          multiplier: 1.4,
          description: "Dominates the penalty box sky to slam a stunning header.",
        },
        defenseUlt: {
          name: "Air Defense: Osha Wall",
          subtitle: "U-20 SKYSCRAPER",
          impactWord: "GLAM!!",
          multiplier: 1.72,
          description: "Unfolds an untouchable aerial wall that erases headers, lobs, and volleys.",
        },
      },
    },
  },
];

const ALL_BLUEPRINTS: Blueprint[] = [...BLUEPRINTS, ...EXPANSION_BLUEPRINTS];

// Build all 84 collectible Blue Lock character cards
export const COLLECTIBLE_CARDS: CharacterCard[] = ALL_BLUEPRINTS.flatMap((bp) =>
  bp.rarities.map((rarity) => {
    const v = bp.variants[rarity]!;
    const ultDir = v.ultPanelDir ?? bp.key;
    const cardId = `${bp.key}_${rarity.toLowerCase()}`;
    return {
      id: cardId,
      characterKey: bp.key,
      name: v.nameOverride ?? bp.name,
      shortName: v.shortNameOverride ?? bp.shortName,
      japaneseName: bp.japaneseName,
      jerseyNumber: bp.jerseyNumber,
      epithet: v.epithet,
      rarity,
      bestPosition: bp.bestPosition,
      positionLabel: bp.positionLabel,
      secondaryPosition: bp.secondaryPosition,
      accentColor: v.accentColorOverride ?? bp.accentColor,
      secondaryColor: bp.secondaryColor,
      baseStats: scaleProfile(
        v.baseStatsOverride ?? bp.ssrProfile,
        rarity,
        bp.bestPosition,
        cardId
      ),
      ultType:
        bp.ultType ??
        (bp.bestPosition === "DF" || bp.bestPosition === "GK"
          ? "DEFENSE"
          : "ATTACK"),
      ults: buildCardUlts(
        bp.key,
        rarity,
        bp.bestPosition,
        v.attackUlt,
        v.defenseUlt
      ),
      attackUlt: v.attackUlt,
      defenseUlt: v.defenseUlt,
      panelImage: withBasePath(`/panels/optimized/edited/${ultDir}/${ultDir}-${v.panelNum}.webp`),
      thumbImage: withBasePath(`/panels/optimized/thumbs/${ultDir}/${ultDir}-${v.panelNum}.webp`),
      cutoutImage: withBasePath(`/panels/optimized/cards/${bp.key}_${rarity.toLowerCase()}.webp`),
      ultPanelDir: v.ultPanelDir,
      shader: bp.shader,
    };
  })
);

export const CHARACTER_DIRECTORY: CharacterMeta[] = ALL_BLUEPRINTS.map((bp) => ({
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

// 3 Blue Lock Facility starter defender units so Day-1 players always have a full 11-man squad
// (Blue Lock Man GK is now a full collectible N/R character with manga art in EXPANSION_BLUEPRINTS!)
export const STARTER_FACILITY_CARDS: CharacterCard[] = [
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
    baseStats: { pac: 50, sho: 38, pas: 45, dri: 42, def: 53, phy: 52 },
    ultType: "DEFENSE",
    ults: [
      {
        id: "ult1",
        category: "DEFENSE",
        name: "Flank Containment",
        subtitle: "BLUE LOCK DRILL",
        impactWord: "CONTAIN",
        multiplier: 1.2,
        description: "Pins the rival winger toward the sideline.",
      },
    ],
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
    baseStats: { pac: 46, sho: 36, pas: 44, dri: 40, def: 55, phy: 56 },
    ultType: "DEFENSE",
    ults: [
      {
        id: "ult1",
        category: "DEFENSE",
        name: "Box Clearance",
        subtitle: "BLUE LOCK DRILL",
        impactWord: "CLEAR",
        multiplier: 1.22,
        description: "Steps into the shooting lane to clear the danger.",
      },
    ],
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
    baseStats: { pac: 51, sho: 38, pas: 46, dri: 42, def: 53, phy: 51 },
    ultType: "DEFENSE",
    ults: [
      {
        id: "ult1",
        category: "DEFENSE",
        name: "Slide Interception",
        subtitle: "BLUE LOCK DRILL",
        impactWord: "BLOCK",
        multiplier: 1.2,
        description: "Slides across the box to cut off the angled shot.",
      },
    ],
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
