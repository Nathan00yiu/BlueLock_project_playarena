"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CARD_BY_ID,
  RARITY_META,
  type CharacterCard,
  type Rarity,
} from "@/data/characters";
import {
  DEFAULT_STARTER_FORMATION,
  FORMATIONS,
  type FormationId,
} from "@/data/formations";
import { computeCardStats, type OwnedCardState } from "@/engine/stats";
import { getSupabaseClient } from "@/lib/supabase";
import { useAuth } from "@/store/authStore";
import { FacilityPortrait } from "./FifaCard";
import CardPreviewModal from "./CardPreviewModal";
import type { PublicSquadRow } from "./PvpArenaView";
import { IconCheck, IconClose, IconCopy, IconRefresh, IconSearch } from "./GameIcons";

interface WorldPanelProps {
  open: boolean;
  onClose: () => void;
  onOpenMyProfile?: () => void;
}

type WorldSort = "RATING" | "OVR" | "WINS" | "RECENT";

const RARITY_RANK: Rarity[] = ["UR", "SSR", "SR", "R", "N"];

function buildRemoteOwned(
  cardId: string,
  starsMap: Record<string, number> | null | undefined
): OwnedCardState {
  const rawStars = Number(starsMap?.[cardId] ?? 0);
  const stars = Number.isFinite(rawStars)
    ? Math.max(0, Math.min(5, Math.round(rawStars)))
    : 0;
  return {
    cardId,
    level: 1,
    stars,
    copies: stars + 1,
    obtainedAt: 0,
  };
}

function pickSquadCoverCard(squad: PublicSquadRow): CharacterCard {
  const lineup = Array.isArray(squad.lineup) ? squad.lineup : [];
  const cards = lineup
    .map((id) => CARD_BY_ID[id])
    .filter((c): c is CharacterCard => Boolean(c));

  if (cards.length > 0) {
    cards.sort((a, b) => {
      const ovrA = computeCardStats(a, buildRemoteOwned(a.id, squad.card_stars)).ovr;
      const ovrB = computeCardStats(b, buildRemoteOwned(b.id, squad.card_stars)).ovr;
      if (ovrB !== ovrA) return ovrB - ovrA;
      return RARITY_RANK.indexOf(a.rarity) - RARITY_RANK.indexOf(b.rarity);
    });
    return cards[0];
  }
  return CARD_BY_ID["isagi_n"];
}

export default function WorldPanel({
  open,
  onClose,
  onOpenMyProfile,
}: WorldPanelProps) {
  const { user, supabaseReady } = useAuth();
  const [squads, setSquads] = useState<PublicSquadRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<WorldSort>("RATING");
  const [hideDev, setHideDev] = useState(false);
  const [selectedSquad, setSelectedSquad] = useState<PublicSquadRow | null>(null);
  const [inspectedCard, setInspectedCard] = useState<{
    card: CharacterCard;
    owned: OwnedCardState;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadWorldAccounts = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: sqErr } = await supabase
        .from("public_squads")
        .select(
          "user_id, account_no, display_name, is_dev, formation, lineup, card_stars, team_ovr, pvp_rating, pvp_wins, pvp_losses, pvp_draws, updated_at"
        )
        .order("pvp_rating", { ascending: false })
        .limit(150);

      if (sqErr) {
        setError(sqErr.message);
      } else if (Array.isArray(data)) {
        setSquads(data as PublicSquadRow[]);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!open) {
      setSelectedSquad(null);
      setInspectedCard(null);
      return;
    }
    if (supabaseReady && user) {
      void loadWorldAccounts();
    }
  }, [open, supabaseReady, user, loadWorldAccounts]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (inspectedCard) {
          setInspectedCard(null);
        } else if (selectedSquad) {
          setSelectedSquad(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, inspectedCard, selectedSquad, onClose]);

  const filteredSquads = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = squads.filter((sq) => {
      if (hideDev && sq.is_dev) return false;
      if (!q) return true;
      return (
        sq.account_no.toLowerCase().includes(q) ||
        sq.display_name.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "OVR") return b.team_ovr - a.team_ovr;
      if (sortBy === "WINS") return b.pvp_wins - a.pvp_wins;
      if (sortBy === "RECENT") {
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      }
      return b.pvp_rating - a.pvp_rating || b.team_ovr - a.team_ovr;
    });
  }, [squads, search, hideDev, sortBy]);

  if (!open) return null;

  const handleCopyId = async (accountNo: string) => {
    try {
      await navigator.clipboard.writeText(accountNo);
      setCopiedId(accountNo);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const selectedCover = selectedSquad ? pickSquadCoverCard(selectedSquad) : null;
  const selectedFormationId: FormationId =
    selectedSquad && selectedSquad.formation in FORMATIONS
      ? (selectedSquad.formation as FormationId)
      : DEFAULT_STARTER_FORMATION;
  const selectedSlots = FORMATIONS[selectedFormationId].slots;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="world-panel-title"
      className="ovl-backdrop fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="ovl-dialog animate-modal-pop bl-panel relative w-full max-w-6xl max-h-[92dvh] flex flex-col border-2 border-ego-cyan/75 bg-[#050912] shadow-[0_0_80px_rgba(0,209,255,0.28)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-manga-white/15 bg-pitch/95">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="inline-block w-3 h-3 bg-ego-cyan shrink-0 shadow-[0_0_14px_#00D1FF]"
              style={{
                clipPath: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
              }}
            />
            <div className="min-w-0">
              <h2
                id="world-panel-title"
                className="font-impact text-2xl sm:text-4xl font-black uppercase tracking-wide leading-none truncate"
              >
                {selectedSquad
                  ? `${selectedSquad.display_name.toUpperCase()} · ${selectedSquad.account_no}`
                  : `WORLD (${filteredSquads.length})`}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {selectedSquad ? (
              <button
                type="button"
                onClick={() => setSelectedSquad(null)}
                className="min-h-[38px] px-3 py-1.5 border border-ego-cyan/60 text-ego-cyan font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-ego-cyan/15"
              >
                &larr; BACK
              </button>
            ) : (
              onOpenMyProfile && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenMyProfile();
                  }}
                  className="hidden sm:inline-flex items-center min-h-[38px] px-3 py-1.5 border border-emerald-400/50 text-emerald-300 font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-emerald-400/15"
                >
                  PROFILE
                </button>
              )
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-h-[38px] min-w-[38px] p-2 border border-manga-white/25 text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan transition-colors flex items-center justify-center"
            >
              <IconClose className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!supabaseReady || !user ? (
          <div className="p-8 text-center font-mono text-xs text-amber-200 space-y-2">
            <div className="text-amber-300 font-bold uppercase tracking-[0.2em]">
              SIGN IN TO VIEW WORLD ACCOUNTS
            </div>
            <p className="text-manga-white/65">
              Log in with your Supabase account to browse other Egoists and inspect their squads.
            </p>
          </div>
        ) : selectedSquad && selectedCover ? (
          /* ================================================================
             DETAILED VIEW: INSPECTING ANOTHER PLAYER'S ACCOUNT & TEAM
             ================================================================ */
          <div
            className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-[195px_1fr] md:grid-cols-[240px_1fr] lg:grid-cols-[290px_1fr] divide-y sm:divide-y-0 sm:divide-x divide-manga-white/15 overflow-y-auto sm:overflow-hidden"
            style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
          >
            {/* Cover Character */}
            <div
              className="relative flex flex-col justify-between p-3 lg:p-4 min-h-[250px] sm:min-h-0 sm:h-full overflow-hidden"
              style={{
                background: `radial-gradient(ellipse 90% 70% at 50% 35%, ${selectedCover.accentColor}44 0%, rgba(5,9,18,0.92) 72%, #050912 100%)`,
              }}
            >
              <div className="flex items-center justify-between font-mono text-[9px] lg:text-[10px]">
                <span className="px-1.5 lg:px-2 py-0.5 bg-pitch/85 border border-manga-white/20 font-bold">
                  <span style={{ color: RARITY_META[selectedCover.rarity].color }}>
                    {selectedCover.rarity}
                  </span>{" "}
                  · {selectedCover.bestPosition}
                </span>
                <span className="font-impact text-xl lg:text-3xl text-manga-white/25">
                  {selectedCover.jerseyNumber.startsWith("#")
                    ? selectedCover.jerseyNumber
                    : `#${selectedCover.jerseyNumber}`}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  setInspectedCard({
                    card: selectedCover,
                    owned: buildRemoteOwned(selectedCover.id, selectedSquad.card_stars),
                  })
                }
                className="relative flex-1 min-h-0 flex items-end justify-center my-1.5 lg:my-2 group cursor-pointer overflow-hidden"
              >
                {selectedCover.isStarterFacility ? (
                  <div className="h-full max-h-[160px] lg:max-h-[240px] aspect-[7/8]">
                    <FacilityPortrait card={selectedCover} />
                  </div>
                ) : (
                  <img
                    src={
                      selectedCover.cutoutImage ||
                      selectedCover.thumbImage ||
                      selectedCover.panelImage
                    }
                    alt={selectedCover.name}
                    className="max-h-full lg:max-h-[320px] w-auto object-contain object-bottom drop-shadow-[0_14px_26px_rgba(0,0,0,0.85)] transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                )}
                <span className="opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2 px-2 py-0.5 bg-pitch/90 border border-ego-cyan/60 font-mono text-[9px] font-bold uppercase text-ego-cyan">
                  INSPECT CARD
                </span>
              </button>

              <div className="shrink-0 pt-2 border-t border-manga-white/15">
                <div
                  className="font-mono text-[8.5px] lg:text-[9.5px] font-bold uppercase tracking-[0.2em]"
                  style={{ color: selectedCover.accentColor }}
                >
                  ACE SHOWCASE
                </div>
                <div className="font-impact text-xl lg:text-2xl font-black uppercase truncate">
                  {selectedCover.name}
                </div>
              </div>
            </div>

            {/* Account Summary & Clickable 11-Player Team */}
            <div
              className="sm:h-full sm:overflow-y-auto overscroll-contain p-3 sm:p-4 lg:p-5 space-y-3 lg:space-y-4"
              style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
            >
              <div className="border border-ego-cyan/35 bg-[#070d1b]/90 p-4 flex flex-wrap items-center justify-between gap-4 font-mono">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[10px]">
                    <span className="text-ego-cyan font-bold uppercase tracking-[0.2em]">
                      EGOIST ACCOUNT
                    </span>
                    {selectedSquad.is_dev && (
                      <span className="px-1.5 py-0.5 bg-emerald-400 text-pitch font-bold text-[9px]">
                        DEV
                      </span>
                    )}
                    {selectedSquad.user_id === user.id && (
                      <span className="px-1.5 py-0.5 bg-ego-cyan text-pitch font-bold text-[9px]">
                        YOU
                      </span>
                    )}
                  </div>
                  <div className="font-impact text-3xl font-black uppercase leading-none">
                    {selectedSquad.display_name}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 border border-ego-cyan/45 bg-pitch px-3 py-2">
                  <div>
                    <div className="text-[8.5px] text-manga-white/45 uppercase">
                      PLAYER ID
                    </div>
                    <div className="text-sm font-bold text-ego-cyan">
                      {selectedSquad.account_no}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyId(selectedSquad.account_no)}
                    aria-label="Copy ID"
                    className="p-1.5 border border-ego-cyan/50 text-ego-cyan hover:bg-ego-cyan hover:text-pitch"
                  >
                    {copiedId === selectedSquad.account_no ? (
                      <IconCheck className="w-3.5 h-3.5" />
                    ) : (
                      <IconCopy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 font-mono">
                <div className="border border-manga-white/15 bg-pitch p-3">
                  <div className="text-[9px] text-manga-white/45 uppercase">TEAM OVR</div>
                  <div className="font-impact text-3xl text-emerald-300 leading-none mt-1">
                    {selectedSquad.team_ovr}
                  </div>
                </div>
                <div className="border border-manga-white/15 bg-pitch p-3">
                  <div className="text-[9px] text-manga-white/45 uppercase">FORMATION</div>
                  <div className="font-impact text-3xl text-manga-white leading-none mt-1">
                    {selectedFormationId}
                  </div>
                </div>
                <div className="border border-manga-white/15 bg-pitch p-3">
                  <div className="text-[9px] text-manga-white/45 uppercase">PVP ELO</div>
                  <div className="font-impact text-3xl text-ego-cyan leading-none mt-1">
                    {selectedSquad.pvp_rating}
                  </div>
                </div>
                <div className="border border-manga-white/15 bg-pitch p-3">
                  <div className="text-[9px] text-manga-white/45 uppercase">RECORD</div>
                  <div className="text-sm font-bold text-manga-white mt-2">
                    <span className="text-emerald-300">{selectedSquad.pvp_wins}W</span>-
                    <span className="text-rose-300">{selectedSquad.pvp_losses}L</span>-
                    <span className="text-manga-white/60">{selectedSquad.pvp_draws}D</span>
                  </div>
                </div>
              </div>

              {/* Active Starting XI (Clickable to Inspect!) */}
              <div className="border border-manga-white/15 bg-[#070d1b]/90 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-ego-cyan">
                    STARTING XI ({selectedFormationId})
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {(selectedSquad.lineup ?? []).map((cardId, idx) => {
                    const card = CARD_BY_ID[cardId];
                    const slot = selectedSlots[idx];
                    const remoteOwned = buildRemoteOwned(cardId, selectedSquad.card_stars);
                    const rColor = card ? RARITY_META[card.rarity].color : "#94A3B8";
                    const cardOvr = card
                      ? computeCardStats(card, remoteOwned, slot?.role).ovr
                      : 0;
                    const thumb =
                      card?.thumbImage || card?.cutoutImage || card?.panelImage;

                    return (
                      <button
                        key={`${cardId}-${idx}`}
                        type="button"
                        disabled={!card}
                        onClick={() =>
                          card &&
                          setInspectedCard({
                            card,
                            owned: remoteOwned,
                          })
                        }
                        className="group border border-manga-white/15 hover:border-ego-cyan bg-pitch hover:bg-ego-cyan/10 p-2 flex items-center gap-2.5 text-left transition-all cursor-pointer"
                      >
                        <div className="w-10 h-12 shrink-0 flex items-end justify-center overflow-hidden bg-manga-white/5 border border-manga-white/10">
                          {card?.isStarterFacility ? (
                            <div className="w-9 h-11">
                              <FacilityPortrait card={card} />
                            </div>
                          ) : thumb ? (
                            <img
                              src={thumb}
                              alt={card?.shortName ?? ""}
                              className="w-full h-full object-cover object-top"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1 font-mono">
                          <div className="flex items-center justify-between text-[8.5px]">
                            <span className="text-manga-white/50 group-hover:text-ego-cyan font-bold">
                              {slot?.label ?? "—"}
                            </span>
                            <span className="font-bold" style={{ color: rColor }}>
                              {card?.rarity ?? ""}
                            </span>
                          </div>
                          <div className="text-[11px] font-bold text-manga-white truncate">
                            {card?.shortName ?? cardId}
                          </div>
                          <div className="flex items-center justify-between text-[9px] mt-0.5">
                            <span className="text-amber-300">
                              {remoteOwned.stars > 0
                                ? "★".repeat(remoteOwned.stars)
                                : "★0"}
                            </span>
                            <span className="text-emerald-300 font-bold">{cardOvr}</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ================================================================
             DIRECTORY VIEW: BROWSE ALL OTHER USER ACCOUNTS
             ================================================================ */
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Search / Sort / Filter Bar */}
            <div className="shrink-0 p-4 border-b border-manga-white/15 bg-pitch/80 flex flex-wrap items-center gap-2.5 font-mono text-xs">
              <div className="relative flex-1 min-w-[200px] flex items-center">
                <IconSearch className="w-3.5 h-3.5 text-manga-white/45 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ID OR NAME..."
                  className="w-full pl-8 pr-3 py-2 bg-[#080c14] border border-manga-white/25 focus:border-ego-cyan focus:outline-none text-manga-white placeholder:text-manga-white/35"
                />
              </div>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as WorldSort)}
                className="px-3 py-2 bg-[#080c14] border border-manga-white/25 focus:border-ego-cyan focus:outline-none text-manga-white"
              >
                <option value="RATING">ELO</option>
                <option value="OVR">OVR</option>
                <option value="WINS">WINS</option>
                <option value="RECENT">RECENT</option>
              </select>
              <label className="flex items-center gap-2 px-3 py-2 border border-manga-white/20 bg-[#080c14] text-[10px] uppercase cursor-pointer">
                <input
                  type="checkbox"
                  checked={hideDev}
                  onChange={(e) => setHideDev(e.target.checked)}
                  className="accent-ego-cyan"
                />
                HIDE DEV
              </label>
              <button
                type="button"
                onClick={() => void loadWorldAccounts()}
                aria-label="Refresh"
                title="Refresh"
                className="p-2 border border-ego-cyan/50 text-ego-cyan hover:bg-ego-cyan/15"
              >
                <IconRefresh className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="mx-4 mt-3 border border-rose-500/70 bg-rose-500/15 px-3.5 py-2 font-mono text-xs text-rose-200">
                {error}
              </div>
            )}

            {/* Accounts Grid */}
            <div
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4"
              style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
            >
              {loading ? (
                <div className="py-16 text-center font-mono text-xs uppercase tracking-[0.22em] text-manga-white/50">
                  SCANNING GLOBAL EGOISTS...
                </div>
              ) : filteredSquads.length === 0 ? (
                <div className="py-16 text-center font-mono text-xs text-manga-white/55">
                  No player accounts match your search.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {filteredSquads.map((sq) => {
                    const isMe = sq.user_id === user.id;
                    const cover = pickSquadCoverCard(sq);
                    const coverArt =
                      cover.cutoutImage || cover.thumbImage || cover.panelImage;

                    return (
                      <div
                        key={sq.user_id}
                        className={`relative border overflow-hidden flex flex-col justify-between transition-all ${
                          isMe
                            ? "border-ego-cyan/75 bg-[#081529]"
                            : "border-manga-white/15 hover:border-ego-cyan/70 bg-[#080d18]"
                        }`}
                      >
                        <div className="flex gap-3 p-3.5">
                          {/* Mini Cover Character Portrait */}
                          <div
                            className="w-[74px] h-[94px] shrink-0 border border-manga-white/15 flex items-end justify-center overflow-hidden"
                            style={{
                              background: `radial-gradient(circle at 50% 40%, ${cover.accentColor}44, #050912 85%)`,
                            }}
                          >
                            {cover.isStarterFacility ? (
                              <div className="w-16 h-20">
                                <FacilityPortrait card={cover} />
                              </div>
                            ) : (
                              <img
                                src={coverArt}
                                alt={cover.shortName}
                                className="max-h-full w-auto object-contain object-bottom"
                              />
                            )}
                          </div>

                          {/* Account Info */}
                          <div className="min-w-0 flex-1 flex flex-col justify-between font-mono">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5 text-[9.5px]">
                                <span className="text-ego-cyan font-bold">
                                  {sq.account_no}
                                </span>
                                {sq.is_dev && (
                                  <span className="px-1 py-0.2 bg-emerald-400 text-pitch font-bold text-[8.5px]">
                                    DEV
                                  </span>
                                )}
                                {isMe && (
                                  <span className="px-1 py-0.2 bg-ego-cyan text-pitch font-bold text-[8.5px]">
                                    YOU
                                  </span>
                                )}
                              </div>
                              <div className="font-impact text-2xl font-black uppercase tracking-wide leading-tight truncate mt-0.5">
                                {sq.display_name}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-manga-white/70">
                              <span>
                                OVR{" "}
                                <strong className="text-emerald-300">
                                  {sq.team_ovr}
                                </strong>
                              </span>
                              <span>
                                ELO{" "}
                                <strong className="text-amber-300">
                                  {sq.pvp_rating}
                                </strong>
                              </span>
                              <span>{sq.formation}</span>
                            </div>

                            <div className="text-[9.5px] text-manga-white/50">
                              {sq.pvp_wins}W-{sq.pvp_losses}L-{sq.pvp_draws}D · ACE:{" "}
                              <span className="text-manga-white/80">{cover.shortName}</span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedSquad(sq)}
                          className="w-full py-2 border-t border-manga-white/12 bg-pitch/85 hover:bg-ego-cyan hover:text-pitch font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ego-cyan transition-colors"
                        >
                          VIEW &rarr;
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Read-Only Card Inspector for Other Player's Squad */}
        {inspectedCard && (
          <CardPreviewModal
            card={inspectedCard.card}
            overrideOwned={inspectedCard.owned}
            readOnly
            onClose={() => setInspectedCard(null)}
          />
        )}
      </div>
    </div>
  );
}
