"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CARD_BY_ID,
  COLLECTIBLE_CARDS,
  RARITY_META,
  type CharacterCard,
  type Rarity,
} from "@/data/characters";
import { FORMATIONS } from "@/data/formations";
import { RIVAL_STAGES } from "@/data/stages";
import { STORY_CHAPTERS } from "@/data/story";
import { INFINITY_TOTAL_FLOORS } from "@/engine/infinityTower";
import { computeCardStats, computeTeamSummary } from "@/engine/stats";
import { getSupabaseClient } from "@/lib/supabase";
import { useAuth } from "@/store/authStore";
import { useGameStore } from "@/store/gameStore";
import { FacilityPortrait } from "./FifaCard";
import CardPreviewModal from "./CardPreviewModal";
import {
  IconCheck,
  IconClose,
  IconCopy,
  IconEdit,
  IconMusic,
  IconVolume,
} from "./GameIcons";

interface ProfilePanelProps {
  open: boolean;
  onClose: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  bgmEnabled: boolean;
  onToggleBgm: () => void;
  onOpenSettings: () => void;
  onOpenWorld?: () => void;
  onGoToSquad: () => void;
  onGoToBag: () => void;
}

interface LivePvpStanding {
  pvp_rating: number;
  pvp_wins: number;
  pvp_losses: number;
  pvp_draws: number;
}

const RARITY_ORDER: Rarity[] = ["UR", "SSR", "SR", "R", "N"];

function resolveCoverCard(
  ownedCards: Record<string, { cardId: string; level: number; stars: number; copies: number; obtainedAt: number }>,
  preferredId?: string
): CharacterCard {
  if (preferredId && CARD_BY_ID[preferredId] && ownedCards[preferredId]) {
    return CARD_BY_ID[preferredId];
  }
  return CARD_BY_ID["isagi_n"];
}

function formatJerseyNumber(jersey: string): string {
  return jersey.startsWith("#") ? jersey : `#${jersey}`;
}

export default function ProfilePanel({
  open,
  onClose,
  audioEnabled,
  onToggleAudio,
  bgmEnabled,
  onToggleBgm,
  onOpenSettings,
  onOpenWorld,
  onGoToSquad,
  onGoToBag,
}: ProfilePanelProps) {
  const { user, profile, isAuthenticated, isDevAccount, updateDisplayName } = useAuth();
  const { state, syncStatus, setCoverCard } = useGameStore();

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [nameMsg, setNameMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerRarity, setPickerRarity] = useState<"ALL" | Rarity>("ALL");
  const [pickerSearch, setPickerSearch] = useState("");
  const [inspectedCard, setInspectedCard] = useState<CharacterCard | null>(null);
  const [pvpStanding, setPvpStanding] = useState<LivePvpStanding | null>(null);

  useEffect(() => {
    if (!open) {
      setPickerOpen(false);
      setInspectedCard(null);
      setEditingName(false);
      setNameMsg(null);
      return;
    }
    setNameDraft(profile?.displayName ?? "");
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (inspectedCard) {
          setInspectedCard(null);
        } else if (pickerOpen) {
          setPickerOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, pickerOpen, inspectedCard, onClose, profile?.displayName]);

  // Load live PvP ELO standing when signed in
  useEffect(() => {
    if (!open || !user) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;
    let cancelled = false;
    void supabase
      .from("public_squads")
      .select("pvp_rating, pvp_wins, pvp_losses, pvp_draws")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data) {
          setPvpStanding(data as LivePvpStanding);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  const coverCard = useMemo(
    () => resolveCoverCard(state.ownedCards, state.coverCardId),
    [state.ownedCards, state.coverCardId]
  );
  const coverOwned = state.ownedCards[coverCard.id];
  const coverStats = useMemo(
    () => computeCardStats(coverCard, coverOwned),
    [coverCard, coverOwned]
  );
  const coverMeta = RARITY_META[coverCard.rarity];
  const coverArtSrc = coverCard.cutoutImage || coverCard.thumbImage || coverCard.panelImage;

  const activeTeam = state.teams[state.activeTeamIndex] ?? state.teams[0];
  const teamSummary = useMemo(
    () => computeTeamSummary(state.lineup, state.ownedCards, state.formation),
    [state.lineup, state.ownedCards, state.formation]
  );
  const formationSlots = FORMATIONS[state.formation].slots;

  // Collection metrics
  const collectionStats = useMemo(() => {
    const byRarity: Record<Rarity, { owned: number; total: number }> = {
      UR: { owned: 0, total: 0 },
      SSR: { owned: 0, total: 0 },
      SR: { owned: 0, total: 0 },
      R: { owned: 0, total: 0 },
      N: { owned: 0, total: 0 },
    };
    let ownedTotal = 0;
    let maxedCount = 0;

    for (const card of COLLECTIBLE_CARDS) {
      byRarity[card.rarity].total += 1;
      const entry = state.ownedCards[card.id];
      if (entry) {
        ownedTotal += 1;
        byRarity[card.rarity].owned += 1;
        if (entry.stars >= 5) maxedCount += 1;
      }
    }
    const pct =
      COLLECTIBLE_CARDS.length > 0
        ? Math.round((ownedTotal / COLLECTIBLE_CARDS.length) * 100)
        : 0;
    return {
      ownedTotal,
      total: COLLECTIBLE_CARDS.length,
      pct,
      maxedCount,
      byRarity,
    };
  }, [state.ownedCards]);

  // Story / Tower / PvE Stage Records
  const storyRecord = useMemo(() => {
    const cleared = STORY_CHAPTERS.filter((ch) =>
      state.clearedStages.includes(ch.stage.id)
    );
    const highest = cleared.length > 0 ? cleared[cleared.length - 1] : null;
    return {
      clearedCount: cleared.length,
      total: STORY_CHAPTERS.length,
      pct: Math.round((cleared.length / Math.max(1, STORY_CHAPTERS.length)) * 100),
      highestChapter: highest,
    };
  }, [state.clearedStages]);

  const pveRecord = useMemo(() => {
    const cleared = RIVAL_STAGES.filter((st) => state.clearedStages.includes(st.id));
    const highest =
      cleared.length > 0
        ? [...cleared].sort((a, b) => b.recommendedOvr - a.recommendedOvr)[0]
        : null;
    return {
      clearedCount: cleared.length,
      total: RIVAL_STAGES.length,
      highestStage: highest,
    };
  }, [state.clearedStages]);

  const pickerCards = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return Object.keys(state.ownedCards)
      .map((id) => CARD_BY_ID[id])
      .filter((c): c is CharacterCard => Boolean(c))
      .filter((c) => {
        if (pickerRarity !== "ALL" && c.rarity !== pickerRarity) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q) ||
          c.bestPosition.toLowerCase() === q
        );
      })
      .sort((a, b) => {
        const ovrA = computeCardStats(a, state.ownedCards[a.id]).ovr;
        const ovrB = computeCardStats(b, state.ownedCards[b.id]).ovr;
        return ovrB - ovrA;
      });
  }, [state.ownedCards, pickerRarity, pickerSearch]);

  if (!open) return null;

  const playerId = profile?.accountNo ?? "GUEST";
  const joinedLabel = profile?.createdAt
    ? new Date(profile.createdAt).toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : "—";

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(playerId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleSaveName = async () => {
    const res = await updateDisplayName(nameDraft);
    if (res.ok) {
      setEditingName(false);
      setNameMsg("NAME SAVED");
      window.setTimeout(() => setNameMsg(null), 1800);
    } else {
      setNameMsg(res.error ?? "FAILED");
    }
  };

  const devMode = isDevAccount && Boolean(state.devMode);
  const towerBest = state.infinityTower?.bestEverFloor ?? 0;
  const towerCurrent = state.infinityTower?.highestClearedFloor ?? 0;
  const towerPct = Math.round((towerBest / INFINITY_TOTAL_FLOORS) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-panel-title"
      className="ovl-backdrop fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="ovl-dialog animate-modal-pop bl-panel relative w-full max-w-[1320px] max-h-[95dvh] flex flex-col border-2 border-ego-cyan/75 bg-[#050912] shadow-[0_0_80px_rgba(0,209,255,0.28)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-3.5 sm:px-5 lg:px-6 py-2 sm:py-2.5 lg:py-3.5 border-b border-manga-white/15 bg-pitch/95">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="inline-block w-2.5 h-2.5 lg:w-3 lg:h-3 shrink-0"
              style={{
                backgroundColor: coverCard.accentColor,
                boxShadow: `0 0 14px ${coverCard.accentColor}`,
                clipPath: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
              }}
            />
            <div className="min-w-0">
              <h2
                id="profile-panel-title"
                className="font-impact text-xl sm:text-2xl lg:text-4xl font-black uppercase tracking-wide leading-none truncate"
              >
                PROFILE
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleBgm}
              aria-pressed={bgmEnabled}
              aria-label={bgmEnabled ? "Mute BGM" : "Enable BGM"}
              title={bgmEnabled ? "BGM: ON" : "BGM: OFF"}
              className={`inline-flex items-center gap-1.5 min-h-[32px] lg:min-h-[38px] px-2 lg:px-2.5 py-1 border font-mono text-[9.5px] lg:text-[10px] font-bold uppercase tracking-[0.12em] transition-colors ${
                bgmEnabled
                  ? "border-ego-cyan text-ego-cyan bg-ego-cyan/10"
                  : "border-manga-white/25 text-manga-white/45 hover:text-manga-white"
              }`}
            >
              <IconMusic className="w-3.5 h-3.5 shrink-0" muted={!bgmEnabled} />
              <span className="hidden md:inline">BGM</span>
            </button>

            <button
              type="button"
              onClick={onToggleAudio}
              aria-pressed={audioEnabled}
              aria-label={audioEnabled ? "Mute SFX" : "Enable SFX"}
              title={audioEnabled ? "SFX: ON" : "SFX: OFF"}
              className={`inline-flex items-center gap-1.5 min-h-[32px] lg:min-h-[38px] px-2 lg:px-2.5 py-1 border font-mono text-[9.5px] lg:text-[10px] font-bold uppercase tracking-[0.12em] transition-colors ${
                audioEnabled
                  ? "border-ego-cyan text-ego-cyan bg-ego-cyan/10"
                  : "border-manga-white/25 text-manga-white/45 hover:text-manga-white"
              }`}
            >
              <IconVolume className="w-3.5 h-3.5 shrink-0" muted={!audioEnabled} />
              <span className="hidden md:inline">SFX</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              aria-label="Open Settings"
              title="Settings"
              className="group inline-flex items-center gap-1.5 min-h-[32px] lg:min-h-[38px] px-2 lg:px-3 py-1 border border-manga-white/25 bg-[#071326]/80 text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan font-mono text-[9.5px] lg:text-[10px] font-bold uppercase tracking-[0.12em] transition-colors"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-3.5 h-3.5 shrink-0 transition-transform duration-300 group-hover:rotate-45"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
              </svg>
              <span className="hidden md:inline">SETTINGS</span>
            </button>

            {onOpenWorld && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWorld();
                }}
                className="min-h-[32px] lg:min-h-[38px] px-2.5 lg:px-3 py-1 lg:py-1.5 border border-ego-cyan/55 text-ego-cyan hover:bg-ego-cyan/15 font-mono text-[9.5px] lg:text-[10px] font-bold uppercase tracking-[0.14em] transition-colors"
              >
                WORLD &rarr;
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="shrink-0 min-h-[32px] min-w-[32px] lg:min-h-[38px] lg:min-w-[38px] p-1.5 border border-manga-white/25 text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan transition-colors flex items-center justify-center"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Content Grid — side-by-side 2-column layout on mobile landscape AND desktop */}
        <div
          className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-[195px_1fr] md:grid-cols-[245px_1fr] lg:grid-cols-[310px_1fr] divide-y sm:divide-y-0 sm:divide-x divide-manga-white/15 overflow-y-auto sm:overflow-hidden"
          style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
        >
          {/* ================================================================
              LEFT COLUMN: ACCOUNT COVER CHARACTER SHOWCASE
             ================================================================ */}
          <div
            className="relative flex flex-col justify-between overflow-hidden min-h-[260px] sm:min-h-0 sm:h-full p-3 lg:p-4"
            style={{
              background: `radial-gradient(ellipse 90% 70% at 50% 35%, ${coverCard.accentColor}44 0%, rgba(5,9,18,0.92) 72%, #050912 100%)`,
            }}
          >
            {/* Subtle halftone background */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 halftone-overlay opacity-25"
            />

            {/* Top Cover Badges */}
            <div className="relative z-10 flex items-start justify-between gap-1.5">
              <div className="space-y-0.5 lg:space-y-1">
                <div className="inline-flex items-center gap-1 px-1.5 lg:px-2 py-0.5 bg-pitch/85 border border-manga-white/20 font-mono text-[8.5px] lg:text-[9.5px] font-bold uppercase tracking-[0.12em] lg:tracking-[0.16em]">
                  <span style={{ color: coverMeta.color }}>{coverCard.rarity}</span>
                  <span className="text-manga-white/40">//</span>
                  <span className="text-manga-white">{coverCard.bestPosition}</span>
                  <span className="text-manga-white/40">//</span>
                  <span className="text-emerald-300">OVR {coverStats.ovr}</span>
                </div>
                {coverOwned && coverOwned.stars > 0 && (
                  <div className="font-mono text-[10px] lg:text-[11px] text-amber-300 tracking-wider drop-shadow">
                    {"★".repeat(coverOwned.stars)}
                    {"☆".repeat(5 - coverOwned.stars)}
                  </div>
                )}
              </div>
              <span className="font-impact text-xl lg:text-3xl font-black text-manga-white/25 leading-none select-none">
                {formatJerseyNumber(coverCard.jerseyNumber)}
              </span>
            </div>

            {/* Hero Character Cover Cutout (click to inspect card stats & Ults) */}
            <button
              type="button"
              onClick={() => setInspectedCard(coverCard)}
              title={`Inspect ${coverCard.name}`}
              className="relative z-10 flex-1 min-h-0 flex items-end justify-center my-1.5 lg:my-2 cursor-pointer group overflow-hidden"
            >
              {coverCard.isStarterFacility ? (
                <div className="h-full max-h-[160px] md:max-h-[210px] lg:max-h-[260px] aspect-[7/8]">
                  <FacilityPortrait card={coverCard} />
                </div>
              ) : (
                <img
                  src={coverArtSrc}
                  alt={coverCard.name}
                  className="max-h-full lg:max-h-[340px] w-auto object-contain object-bottom drop-shadow-[0_14px_28px_rgba(0,0,0,0.85)] transition-transform duration-300 group-hover:scale-[1.03]"
                />
              )}
              <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2 px-2 py-0.5 bg-pitch/90 border border-ego-cyan/60 font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-ego-cyan">
                INSPECT CARD
              </span>
            </button>

            {/* Bottom Nameplate + Change Cover Button */}
            <div className="relative z-10 shrink-0 space-y-2 pt-2 border-t border-manga-white/15 bg-gradient-to-t from-[#050912]/95 via-[#050912]/70 to-transparent -mx-3 -mb-3 px-3 pb-3 lg:-mx-4 lg:-mb-4 lg:px-4 lg:pb-4">
              <div>
                <div
                  className="font-mono text-[8.5px] lg:text-[9.5px] font-bold uppercase tracking-[0.18em] truncate"
                  style={{ color: coverCard.accentColor }}
                >
                  COVER // {coverCard.epithet}
                </div>
                <div className="font-impact text-lg sm:text-xl lg:text-3xl font-black uppercase tracking-wide leading-tight truncate">
                  {coverCard.name}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className="manga-cut-badge w-full min-h-[32px] lg:min-h-[38px] bg-manga-white/10 hover:bg-ego-cyan hover:text-pitch border border-ego-cyan/60 text-ego-cyan font-mono text-[9px] lg:text-[10.5px] font-bold uppercase tracking-[0.14em] lg:tracking-[0.18em] transition-all"
              >
                CHANGE COVER
              </button>
            </div>
          </div>

          {/* ================================================================
              RIGHT COLUMN: ACCOUNT INFO, CURRENT TEAM, RECORDS & COLLECTION
             ================================================================ */}
          <div
            className="sm:h-full sm:overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 space-y-3 lg:space-y-4"
            style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
          >
            {/* 1. Account Detail / Player ID */}
            <section className="border border-ego-cyan/35 bg-[#070d1b]/90 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.2em]">
                    <span className="text-ego-cyan font-bold">ACCOUNT DETAIL</span>
                    {isDevAccount && (
                      <span className="px-1.5 py-0.5 bg-emerald-400 text-pitch font-bold text-[9px]">
                        DEV
                      </span>
                    )}
                    <span
                      className={`px-1.5 py-0.5 border text-[9px] font-bold ${
                        syncStatus === "SYNCED"
                          ? "border-emerald-400/50 text-emerald-300"
                          : syncStatus === "ERROR"
                          ? "border-rose-400/50 text-rose-300"
                          : "border-ego-cyan/40 text-ego-cyan"
                      }`}
                    >
                      {isAuthenticated ? `CLOUD: ${syncStatus}` : "LOCAL"}
                    </span>
                  </div>

                  {editingName ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        maxLength={24}
                        placeholder="Display Name"
                        className="flex-1 min-w-[140px] px-2.5 py-1.5 bg-pitch border border-ego-cyan focus:outline-none font-mono text-xs text-manga-white"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveName()}
                        className="px-3 py-1.5 bg-ego-cyan text-pitch font-mono text-[10px] font-bold uppercase"
                      >
                        SAVE
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingName(false);
                          setNameDraft(profile?.displayName ?? "");
                        }}
                        className="px-2.5 py-1.5 border border-manga-white/25 text-manga-white/70 font-mono text-[10px] uppercase"
                      >
                        CANCEL
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-impact text-3xl font-black uppercase tracking-wide leading-none truncate">
                        {profile?.displayName ?? "EGOIST"}
                      </span>
                      {isAuthenticated && (
                        <button
                          type="button"
                          onClick={() => setEditingName(true)}
                          aria-label="Edit display name"
                          title="Edit name"
                          className="p-1.5 border border-manga-white/20 text-manga-white/60 hover:border-ego-cyan hover:text-ego-cyan"
                        >
                          <IconEdit className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {nameMsg && (
                        <span className="font-mono text-[10px] text-emerald-300 font-bold">
                          {nameMsg}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Player ID Copy Box */}
                <div className="shrink-0 border border-ego-cyan/45 bg-pitch px-3 py-2 flex items-center gap-2.5 font-mono">
                  <div>
                    <div className="text-[8.5px] uppercase tracking-[0.2em] text-manga-white/45">
                      PLAYER ID
                    </div>
                    <div className="text-sm font-bold text-ego-cyan tracking-wider">
                      {playerId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyId()}
                    aria-label="Copy Player ID"
                    title={copiedId ? "Copied" : "Copy ID"}
                    className="p-1.5 border border-ego-cyan/50 text-ego-cyan hover:bg-ego-cyan hover:text-pitch transition-colors"
                  >
                    {copiedId ? <IconCheck className="w-3.5 h-3.5" /> : <IconCopy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-manga-white/10 font-mono text-[10px]">
                <div>
                  <span className="text-manga-white/45 text-[9px] block">EGO GEMS</span>
                  <span className="font-bold text-ego-cyan">
                    ◆ {devMode ? "∞" : state.gems.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-manga-white/45 text-[9px] block">JOINED</span>
                  <span className="font-bold text-manga-white">{joinedLabel}</span>
                </div>
                <div>
                  <span className="text-manga-white/45 text-[9px] block">TOTAL PULLS</span>
                  <span className="font-bold text-amber-300">
                    {state.totalPulls.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-manga-white/45 text-[9px] block">ROLE</span>
                  <span
                    className={`font-bold ${
                      isDevAccount ? "text-emerald-300" : "text-manga-white"
                    }`}
                  >
                    {profile?.role ?? "USER"}
                  </span>
                </div>
              </div>
            </section>

            {/* 2. Current Team */}
            <section className="border border-manga-white/15 bg-[#070d1b]/90 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-emerald-300 font-bold">
                    CURRENT TEAM // {activeTeam?.name ?? "MAIN XI"}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-3 mt-0.5 font-mono">
                    <span className="font-impact text-2xl font-black text-emerald-300 leading-none">
                      OVR {teamSummary.avgOvr}
                    </span>
                    <span className="text-[11px] text-manga-white/75">
                      {state.formation}
                    </span>
                    <span className="text-[10px] text-manga-white/55">
                      {teamSummary.bestPosCount}/11 BEST POS · {state.bench.length}/5 SUBS
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToSquad();
                  }}
                  className="px-3 py-1.5 border border-ego-cyan/50 text-ego-cyan hover:bg-ego-cyan/15 font-mono text-[10px] font-bold uppercase tracking-[0.14em] transition-colors"
                >
                  EDIT SQUAD XI &rarr;
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-1.5">
                {state.lineup.map((cardId, idx) => {
                  const card = CARD_BY_ID[cardId];
                  const slot = formationSlots[idx];
                  const owned = state.ownedCards[cardId];
                  const rColor = card ? RARITY_META[card.rarity].color : "#94A3B8";
                  const cardOvr = card
                    ? computeCardStats(card, owned, slot?.role).ovr
                    : 0;
                  return (
                    <button
                      key={`${cardId}-${idx}`}
                      type="button"
                      disabled={!card}
                      onClick={() => card && setInspectedCard(card)}
                      title={card ? `Inspect ${card.name} (${card.rarity} · OVR ${cardOvr})` : ""}
                      className="group text-left border border-manga-white/15 bg-pitch/90 hover:border-ego-cyan hover:bg-ego-cyan/10 px-2 py-1.5 font-mono min-w-0 transition-all cursor-pointer active:scale-[0.98] disabled:cursor-default"
                    >
                      <div className="flex items-center justify-between gap-1 text-[8.5px]">
                        <span className="text-manga-white/50 group-hover:text-ego-cyan font-bold">
                          {slot?.label ?? "—"}
                        </span>
                        <span className="font-bold" style={{ color: rColor }}>
                          {card?.rarity ?? ""}
                        </span>
                      </div>
                      <div className="text-[10.5px] font-bold text-manga-white truncate mt-0.5">
                        {card?.shortName ?? cardId}
                      </div>
                      <div className="flex items-center justify-between text-[8.5px] leading-none mt-1">
                        <span className="text-amber-300">
                          {owned && owned.stars > 0 ? "★".repeat(owned.stars) : "★0"}
                        </span>
                        <span className="text-emerald-300/90 font-bold">{cardOvr}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 3. Best Records (Tower, Story, Match) */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
              {/* Infinity Tower */}
              <div className="border border-pink-500/40 bg-[#120816]/80 p-3.5 space-y-2">
                <div className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-pink-300">
                  INFINITY TOWER
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-impact text-3xl font-black text-manga-white leading-none">
                    {towerBest}F
                  </span>
                  <span className="text-[10px] text-manga-white/50">
                    / {INFINITY_TOTAL_FLOORS}F BEST
                  </span>
                </div>
                <div className="h-1.5 w-full bg-manga-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-pink-500 to-purple-400"
                    style={{ width: `${Math.min(100, towerPct)}%` }}
                  />
                </div>
                <div className="text-[9.5px] text-manga-white/60 flex justify-between">
                  <span>RUN: {towerCurrent}F</span>
                  <span>RESETS: {state.infinityTower?.totalResets ?? 0}</span>
                </div>
              </div>

              {/* Story Mode */}
              <div className="border border-ego-cyan/40 bg-[#071222]/80 p-3.5 space-y-2">
                <div className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-ego-cyan">
                  STORY MODE
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-impact text-3xl font-black text-manga-white leading-none">
                    {storyRecord.clearedCount}
                  </span>
                  <span className="text-[10px] text-manga-white/50">
                    / {storyRecord.total} CH
                  </span>
                </div>
                <div className="h-1.5 w-full bg-manga-white/10 overflow-hidden">
                  <div
                    className="h-full bg-ego-cyan"
                    style={{ width: `${storyRecord.pct}%` }}
                  />
                </div>
                <div className="text-[9.5px] text-manga-white/65 truncate">
                  {storyRecord.highestChapter
                    ? `BEST: CH.${storyRecord.highestChapter.chapterNumber}`
                    : "NOT STARTED"}
                </div>
              </div>

              {/* Match Best Record + PvP */}
              <div className="border border-emerald-400/40 bg-[#071614]/80 p-3.5 space-y-2">
                <div className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-emerald-300">
                  MATCH RECORD
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-impact text-3xl font-black text-manga-white leading-none">
                    {state.matchesWon}
                  </span>
                  <span className="text-[10px] text-manga-white/50">
                    WINS ({pveRecord.clearedCount}/{pveRecord.total} PVE)
                  </span>
                </div>
                <div className="text-[9.5px] text-emerald-200/90 truncate">
                  {state.bestMatch
                    ? `BEST: ${state.bestMatch.homeScore}–${state.bestMatch.awayScore} vs ${state.bestMatch.opponentName}`
                    : pveRecord.highestStage
                    ? `TOP: ${pveRecord.highestStage.name}`
                    : "NO WINS RECORDED YET"}
                </div>
                <div className="text-[9.5px] text-manga-white/60 flex justify-between pt-0.5 border-t border-manga-white/10">
                  <span>PVP ELO: {pvpStanding?.pvp_rating ?? 1000}</span>
                  <span>
                    {pvpStanding
                      ? `${pvpStanding.pvp_wins}W-${pvpStanding.pvp_losses}L-${pvpStanding.pvp_draws}D`
                      : "0W-0L-0D"}
                  </span>
                </div>
              </div>
            </section>

            {/* 4. Players Collected */}
            <section className="border border-manga-white/15 bg-[#070d1b]/90 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-amber-300 font-bold">
                    PLAYERS COLLECTED
                  </span>
                  <span className="font-impact text-2xl font-black text-manga-white leading-none">
                    {collectionStats.ownedTotal} / {collectionStats.total}
                  </span>
                  <span className="font-mono text-[11px] text-ego-cyan font-bold">
                    ({collectionStats.pct}%)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToBag();
                  }}
                  className="px-3 py-1.5 border border-amber-400/50 text-amber-300 hover:bg-amber-400/15 font-mono text-[10px] font-bold uppercase tracking-[0.14em] transition-colors"
                >
                  OPEN BAG &rarr;
                </button>
              </div>

              <div className="h-2 w-full bg-manga-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-ego-cyan via-amber-300 to-rose-400 transition-all duration-300"
                  style={{ width: `${collectionStats.pct}%` }}
                />
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 font-mono">
                {RARITY_ORDER.map((r) => {
                  const meta = RARITY_META[r];
                  const stats = collectionStats.byRarity[r];
                  return (
                    <div
                      key={r}
                      className="border border-manga-white/12 bg-pitch px-2.5 py-2 text-center"
                    >
                      <div
                        className="text-[10px] font-black tracking-widest"
                        style={{ color: meta.color }}
                      >
                        {r}
                      </div>
                      <div className="text-xs font-bold text-manga-white mt-0.5">
                        {stats.owned}
                        <span className="text-manga-white/40">/{stats.total}</span>
                      </div>
                    </div>
                  );
                })}
                <div className="border border-amber-400/35 bg-pitch px-2.5 py-2 text-center">
                  <div className="text-[10px] font-black text-amber-300 tracking-widest">
                    MAX ★5
                  </div>
                  <div className="text-xs font-bold text-amber-300 mt-0.5">
                    {collectionStats.maxedCount}
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* Cover Character Picker Overlay */}
        {pickerOpen && (
          <div
            className="absolute inset-0 z-30 bg-[#04070e]/96 backdrop-blur-md flex flex-col p-4 sm:p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-manga-white/15">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-ego-cyan">
                  CUSTOMIZE ACCOUNT COVER
                </div>
                <h3 className="font-impact text-2xl sm:text-3xl font-black uppercase leading-none mt-0.5">
                  SELECT COVER CHARACTER ({pickerCards.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="px-3 py-1.5 border border-manga-white/25 font-mono text-[10px] font-bold uppercase text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan"
              >
                DONE
              </button>
            </div>

            <div className="shrink-0 flex flex-wrap items-center gap-2 py-3 font-mono text-[10px]">
              <input
                type="text"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search owned character..."
                className="flex-1 min-w-[180px] px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none text-xs text-manga-white"
              />
              {(["ALL", ...RARITY_ORDER] as Array<"ALL" | Rarity>).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setPickerRarity(r)}
                  className={`px-2.5 py-2 border font-bold uppercase ${
                    pickerRarity === r
                      ? "border-ego-cyan bg-ego-cyan text-pitch"
                      : "border-manga-white/20 text-manga-white/70 hover:border-ego-cyan"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 pr-1">
              {pickerCards.map((card) => {
                const isSelected = card.id === coverCard.id;
                const meta = RARITY_META[card.rarity];
                const art = card.cutoutImage || card.thumbImage || card.panelImage;
                const owned = state.ownedCards[card.id];
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      setCoverCard(card.id);
                      setPickerOpen(false);
                    }}
                    className={`relative border p-2 text-left transition-all flex flex-col items-center gap-1.5 ${
                      isSelected
                        ? "border-ego-cyan bg-ego-cyan/15 shadow-[0_0_20px_rgba(0,209,255,0.4)]"
                        : "border-manga-white/15 bg-pitch hover:border-ego-cyan/70"
                    }`}
                  >
                    <div className="w-full h-24 flex items-end justify-center overflow-hidden">
                      {card.isStarterFacility ? (
                        <div className="w-20 h-24">
                          <FacilityPortrait card={card} />
                        </div>
                      ) : (
                        <img
                          src={art}
                          alt={card.shortName}
                          className="max-h-full w-auto object-contain object-bottom"
                        />
                      )}
                    </div>
                    <div className="w-full font-mono">
                      <div className="flex items-center justify-between text-[9px]">
                        <span className="font-bold" style={{ color: meta.color }}>
                          {card.rarity}
                        </span>
                        <span className="text-amber-300">
                          {owned && owned.stars > 0 ? `★${owned.stars}` : ""}
                        </span>
                      </div>
                      <div className="text-[10.5px] font-bold text-manga-white truncate">
                        {card.shortName}
                      </div>
                    </div>
                    {isSelected && (
                      <span className="absolute top-1 right-1 px-1.5 py-0.5 bg-ego-cyan text-pitch font-mono text-[8px] font-black uppercase">
                        ACTIVE
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Full Card Inspector Modal for Cover / Team Characters */}
        {inspectedCard && (
          <CardPreviewModal
            card={inspectedCard}
            onClose={() => setInspectedCard(null)}
          />
        )}
      </div>
    </div>
  );
}
