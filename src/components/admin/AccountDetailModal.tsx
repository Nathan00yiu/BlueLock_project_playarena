"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CARD_BY_ID, COLLECTIBLE_CARDS, RARITY_META } from "@/data/characters";
import { computeTeamSummary } from "@/engine/stats";
import { getSupabaseClient, invokeAdminUsersFunction } from "@/lib/supabase";
import {
  createInitialSave,
  DEFAULT_STARTER_GEMS,
  sanitizeHydratedSave,
  type GameSaveState,
} from "@/store/gameStore";
import type { AdminAccountDetail } from "./types";

interface AccountDetailModalProps {
  userId: string | null;
  currentAdminId: string;
  onClose: () => void;
  onUpdated: () => void;
}

type ModalTab = "PROFILE" | "RESOURCES" | "CARDS";

export default function AccountDetailModal({
  userId,
  currentAdminId,
  onClose,
  onUpdated,
}: AccountDetailModalProps) {
  const [tab, setTab] = useState<ModalTab>("PROFILE");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState<AdminAccountDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Profile form state
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<"USER" | "DEV">("USER");
  const [status, setStatus] = useState<"ACTIVE" | "BANNED">("ACTIVE");
  const [banReason, setBanReason] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deleteConfirmText, setDeleteConfirmText] = useState("");

  // Save / Resources form state
  const [gems, setGems] = useState(DEFAULT_STARTER_GEMS);
  const [trainingData, setTrainingData] = useState(2500);
  const [pityCount, setPityCount] = useState(0);
  const [pvpRating, setPvpRating] = useState(1000);
  const [saveDraft, setSaveDraft] = useState<GameSaveState>(() =>
    createInitialSave(DEFAULT_STARTER_GEMS)
  );
  const [cardSearch, setCardSearch] = useState("");

  const isSelf = Boolean(userId && userId === currentAdminId);

  const loadDetail = async (id: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc(
        "admin_get_account_detail",
        { p_user_id: id }
      );
      if (rpcErr || !data) {
        setError(rpcErr?.message ?? "Could not load account details.");
        return;
      }
      const parsed = data as AdminAccountDetail;
      setDetail(parsed);
      setDisplayName(parsed.displayName);
      setRole(parsed.role);
      setStatus(parsed.status);
      setBanReason(parsed.banReason ?? "");
      setGems(parsed.gems);
      setTrainingData(parsed.trainingData);
      setPityCount(parsed.pityCount);
      setPvpRating(parsed.pvpRating);
      setNewPassword("");
      setDeleteConfirmText("");

      const rawSave = parsed.saveData as GameSaveState;
      const hydrated =
        rawSave && rawSave.ownedCards && Array.isArray(rawSave.lineup)
          ? sanitizeHydratedSave(
              {
                ...rawSave,
                gems: parsed.gems,
                trainingData: parsed.trainingData,
                pityCount: parsed.pityCount,
              },
              parsed.role === "DEV"
            )
          : createInitialSave(parsed.gems);
      setSaveDraft(hydrated);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!userId) return;
    setTab("PROFILE");
    void loadDetail(userId);
  }, [userId]);

  const filteredCards = useMemo(() => {
    const q = cardSearch.trim().toLowerCase();
    return COLLECTIBLE_CARDS.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q) ||
        c.rarity.toLowerCase() === q ||
        c.bestPosition.toLowerCase() === q
      );
    });
  }, [cardSearch]);

  if (!userId) return null;

  const handleSaveProfile = async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !detail) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc(
        "admin_update_account_profile",
        {
          p_user_id: detail.id,
          p_display_name: displayName,
          p_role: role,
          p_status: status,
          p_ban_reason: status === "BANNED" ? banReason : null,
        }
      );
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      if (data) setDetail(data as AdminAccountDetail);
      setNotice("Profile & access permissions updated.");
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const persistSaveDraft = async (
    nextSave: GameSaveState,
    nextPvpRating: number,
    actionLabel: string
  ) => {
    const supabase = getSupabaseClient();
    if (!supabase || !detail) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const ownedCollectibleCount = COLLECTIBLE_CARDS.filter((c) =>
        Boolean(nextSave.ownedCards[c.id])
      ).length;
      const summary = computeTeamSummary(
        nextSave.lineup,
        nextSave.ownedCards,
        nextSave.formation
      );

      const { data, error: rpcErr } = await supabase.rpc(
        "admin_update_account_save",
        {
          p_user_id: detail.id,
          p_save_data: nextSave,
          p_gems: nextSave.gems,
          p_training_data: nextSave.trainingData,
          p_pity_count: nextSave.pityCount,
          p_owned_card_count: ownedCollectibleCount,
          p_team_ovr: summary.avgOvr,
          p_pvp_rating: nextPvpRating,
          p_action_label: actionLabel,
        }
      );
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      if (data) {
        const updated = data as AdminAccountDetail;
        setDetail(updated);
        setGems(updated.gems);
        setTrainingData(updated.trainingData);
        setPityCount(updated.pityCount);
        setPvpRating(updated.pvpRating);
      }
      setSaveDraft(nextSave);
      setNotice("Account save updated in cloud database.");
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveResources = async () => {
    const nextSave: GameSaveState = {
      ...saveDraft,
      gems: Math.max(0, Math.round(gems)),
      trainingData: Math.max(0, Math.round(trainingData)),
      pityCount: Math.max(0, Math.min(50, Math.round(pityCount))),
    };
    await persistSaveDraft(nextSave, Math.max(100, Math.round(pvpRating)), "UPDATE_RESOURCES");
  };

  const handleResetSave = async () => {
    if (
      !detail ||
      !window.confirm(
        `Reset ${detail.accountNo}'s save back to Team Z (N) Starter XI + ${DEFAULT_STARTER_GEMS.toLocaleString()} Gems?`
      )
    ) {
      return;
    }
    const fresh = createInitialSave(DEFAULT_STARTER_GEMS);
    await persistSaveDraft(fresh, 1000, "RESET_SAVE");
  };

  const handleToggleCardOwned = (cardId: string) => {
    setSaveDraft((prev) => {
      const nextOwned = { ...prev.ownedCards };
      if (nextOwned[cardId]) {
        delete nextOwned[cardId];
      } else {
        nextOwned[cardId] = {
          cardId,
          level: 1,
          stars: 0,
          copies: 1,
          obtainedAt: Date.now(),
        };
      }
      return { ...prev, ownedCards: nextOwned };
    });
  };

  const handleSetCardStars = (cardId: string, stars: number) => {
    const clamped = Math.max(0, Math.min(5, stars));
    setSaveDraft((prev) => {
      const existing = prev.ownedCards[cardId];
      if (!existing) return prev;
      return {
        ...prev,
        ownedCards: {
          ...prev.ownedCards,
          [cardId]: {
            ...existing,
            stars: clamped,
            copies: Math.max(1, clamped + 1),
          },
        },
      };
    });
  };

  const handleResetPassword = async () => {
    if (!detail || newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const { error: fnErr } = await invokeAdminUsersFunction({
        action: "RESET_PASSWORD",
        userId: detail.id,
        newPassword,
      });
      if (fnErr) {
        setError(fnErr);
        return;
      }
      setNewPassword("");
      setNotice(`Password updated for ${detail.accountNo}.`);
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!detail || isSelf) return;
    if (deleteConfirmText.trim().toUpperCase() !== detail.accountNo.toUpperCase()) {
      setError(`Type "${detail.accountNo}" to confirm account deletion.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const { error: fnErr } = await invokeAdminUsersFunction({
        action: "DELETE_ACCOUNT",
        userId: detail.id,
      });
      if (fnErr) {
        setError(fnErr);
        return;
      }
      onUpdated();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const ownedCollectibleCount = COLLECTIBLE_CARDS.filter((c) =>
    Boolean(saveDraft.ownedCards[c.id])
  ).length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={() => !saving && onClose()}
    >
      <div
        className="w-full max-w-3xl max-h-[92dvh] flex flex-col border-2 border-ego-cyan/75 bg-pitch shadow-[0_0_80px_rgba(0,209,255,0.28)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-manga-white/15 bg-pitch/95">
          <div>
            <div className="font-mono text-[10px] tracking-[0.24em] text-ego-cyan uppercase">
              ACCOUNT INSPECTOR // {detail?.id.slice(0, 8) ?? "..."}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <h3 className="font-impact text-3xl font-black uppercase tracking-wide leading-none">
                {detail?.accountNo ?? "LOADING..."}
              </h3>
              {detail && (
                <>
                  <span
                    className={`px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      detail.role === "DEV"
                        ? "bg-emerald-400 text-pitch"
                        : "border border-ego-cyan/45 text-ego-cyan"
                    }`}
                  >
                    {detail.role}
                  </span>
                  <span
                    className={`px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      detail.status === "BANNED"
                        ? "bg-rose-500 text-manga-white"
                        : "border border-emerald-400/45 text-emerald-300"
                    }`}
                  >
                    {detail.status}
                  </span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-3 py-1.5 border border-manga-white/25 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan"
          >
            CLOSE [X]
          </button>
        </div>

        {/* Tabs */}
        <div className="shrink-0 grid grid-cols-3 border-b border-manga-white/15 font-mono text-[11px] font-bold uppercase tracking-[0.18em]">
          {(["PROFILE", "RESOURCES", "CARDS"] as ModalTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`py-2.5 transition-colors ${
                tab === t
                  ? "bg-ego-cyan text-pitch"
                  : "text-manga-white/60 hover:text-manga-white"
              }`}
            >
              {t === "CARDS" ? `CARDS (${ownedCollectibleCount}/${COLLECTIBLE_CARDS.length})` : t}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="border border-rose-500/70 bg-rose-500/15 px-3.5 py-2.5 font-mono text-xs text-rose-200">
              {error}
            </div>
          )}
          {notice && (
            <div className="border border-emerald-400/60 bg-emerald-500/15 px-3.5 py-2.5 font-mono text-xs text-emerald-200">
              {notice}
            </div>
          )}

          {loading || !detail ? (
            <div className="py-12 text-center font-mono text-xs uppercase tracking-[0.2em] text-manga-white/50">
              LOADING ACCOUNT RECORD...
            </div>
          ) : tab === "PROFILE" ? (
            <div className="space-y-5">
              {/* Quick stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[10px]">
                <div className="border border-manga-white/10 p-2.5">
                  <div className="text-manga-white/45">TEAM OVR</div>
                  <div className="text-base font-bold text-emerald-300">{detail.teamOvr}</div>
                </div>
                <div className="border border-manga-white/10 p-2.5">
                  <div className="text-manga-white/45">PVP RATING</div>
                  <div className="text-base font-bold text-ego-cyan">{detail.pvpRating}</div>
                </div>
                <div className="border border-manga-white/10 p-2.5">
                  <div className="text-manga-white/45">MATCHES WON</div>
                  <div className="text-base font-bold text-manga-white">{detail.matchesWon}</div>
                </div>
                <div className="border border-manga-white/10 p-2.5">
                  <div className="text-manga-white/45">TOTAL PULLS</div>
                  <div className="text-base font-bold text-amber-300">{detail.totalPulls}</div>
                </div>
              </div>

              {/* Profile & Role Editor */}
              <div className="border border-manga-white/15 p-4 space-y-3">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-ego-cyan">
                  IDENTITY, ROLE &amp; STATUS
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-manga-white/60">
                      DISPLAY NAME
                    </label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      maxLength={24}
                      className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-xs text-manga-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-manga-white/60">
                      ROLE {isSelf && "(OWN ACCOUNT LOCKED)"}
                    </label>
                    <select
                      value={role}
                      disabled={isSelf}
                      onChange={(e) => setRole(e.target.value === "DEV" ? "DEV" : "USER")}
                      className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-xs text-manga-white disabled:opacity-50"
                    >
                      <option value="USER">USER (NO DEV MODE)</option>
                      <option value="DEV">DEV (DEV MODE + ADMIN)</option>
                    </select>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-manga-white/60">
                      ACCOUNT STATUS
                    </label>
                    <select
                      value={status}
                      disabled={isSelf}
                      onChange={(e) =>
                        setStatus(e.target.value === "BANNED" ? "BANNED" : "ACTIVE")
                      }
                      className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-xs text-manga-white disabled:opacity-50"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="BANNED">BANNED</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-manga-white/60">
                      BAN REASON (IF BANNED)
                    </label>
                    <input
                      type="text"
                      disabled={status !== "BANNED" || isSelf}
                      value={banReason}
                      onChange={(e) => setBanReason(e.target.value)}
                      placeholder="Optional suspension note"
                      className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-xs text-manga-white disabled:opacity-40"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveProfile}
                    className="manga-cut-badge px-5 py-2 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-[0.16em] hover:bg-manga-white disabled:opacity-50"
                  >
                    {saving ? "SAVING..." : "SAVE PROFILE CHANGES"}
                  </button>
                </div>
              </div>

              {/* Password Reset */}
              <div className="border border-manga-white/15 p-4 space-y-3">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-amber-300">
                  PASSWORD RESET (VIA EDGE FUNCTION)
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="flex-1 min-w-[200px] px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-xs text-manga-white"
                  />
                  <button
                    type="button"
                    disabled={saving || newPassword.length < 6}
                    onClick={handleResetPassword}
                    className="px-4 py-2 border border-amber-400/60 text-amber-300 font-mono text-[11px] font-bold uppercase tracking-[0.14em] hover:bg-amber-400/15 disabled:opacity-40"
                  >
                    SET NEW PASSWORD
                  </button>
                </div>
              </div>

              {/* Danger Zone: Delete Account */}
              {!isSelf && (
                <div className="border border-rose-500/45 bg-rose-950/20 p-4 space-y-3">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-rose-400">
                    DANGER ZONE // PERMANENTLY DELETE ACCOUNT
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value.toUpperCase())}
                      placeholder={`Type ${detail.accountNo} to confirm`}
                      className="flex-1 min-w-[200px] px-3 py-2 bg-pitch border border-rose-500/45 focus:border-rose-400 focus:outline-none font-mono text-xs uppercase text-manga-white"
                    />
                    <button
                      type="button"
                      disabled={
                        saving ||
                        deleteConfirmText.trim().toUpperCase() !==
                          detail.accountNo.toUpperCase()
                      }
                      onClick={handleDeleteAccount}
                      className="px-4 py-2 bg-rose-600 text-manga-white font-mono text-[11px] font-bold uppercase tracking-[0.14em] hover:bg-rose-500 disabled:opacity-40"
                    >
                      DELETE ACCOUNT
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : tab === "RESOURCES" ? (
            <div className="space-y-4">
              <div className="border border-manga-white/15 p-4 space-y-4">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-ego-cyan">
                  CURRENCIES, PITY &amp; PVP RATING
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-manga-white/60">
                      EGO GEMS (◆)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={gems}
                      onChange={(e) => setGems(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-ego-cyan font-bold"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {[1000, 5000, 30000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setGems((g) => g + amt)}
                          className="px-2 py-0.5 border border-ego-cyan/40 text-ego-cyan font-mono text-[10px] hover:bg-ego-cyan/15"
                        >
                          +{amt.toLocaleString()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-manga-white/60">
                      TRAINING DATA
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={trainingData}
                      onChange={(e) => setTrainingData(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-manga-white/60">
                      SCOUT PITY COUNT (0–50)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={pityCount}
                      onChange={(e) => setPityCount(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase text-manga-white/60">
                      PVP ELO RATING (MIN 100)
                    </label>
                    <input
                      type="number"
                      min={100}
                      value={pvpRating}
                      onChange={(e) => setPvpRating(Number(e.target.value) || 1000)}
                      className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-emerald-300 font-bold"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-manga-white/10">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleResetSave}
                    className="px-3.5 py-2 border border-rose-400/50 text-rose-300 font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-rose-500/15"
                  >
                    RESET TO TEAM Z (N) + 5,000 GEMS
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveResources}
                    className="manga-cut-badge px-5 py-2 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-[0.16em] hover:bg-manga-white disabled:opacity-50"
                  >
                    {saving ? "SAVING..." : "SAVE RESOURCES"}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Active Starting XI Preview */}
              <div className="border border-manga-white/15 p-3.5 space-y-2">
                <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-ego-cyan">
                  ACTIVE STARTING XI ({saveDraft.formation})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {saveDraft.lineup.map((cardId, idx) => {
                    const card = CARD_BY_ID[cardId];
                    const stars = saveDraft.ownedCards[cardId]?.stars ?? 0;
                    return (
                      <span
                        key={`${cardId}-${idx}`}
                        className="px-2 py-1 border border-manga-white/15 bg-pitch font-mono text-[10px] text-manga-white/85"
                      >
                        {card?.shortName ?? cardId}{" "}
                        <span className="text-amber-300">★{stars}</span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Card Inventory Editor */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={cardSearch}
                  onChange={(e) => setCardSearch(e.target.value)}
                  placeholder="Search card name, rarity (UR/SSR/SR/R/N), or position..."
                  className="flex-1 min-w-[220px] px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-xs text-manga-white"
                />
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void persistSaveDraft(saveDraft, pvpRating, "UPDATE_CARDS")
                  }
                  className="manga-cut-badge px-5 py-2 bg-emerald-400 text-pitch font-mono text-xs font-bold uppercase tracking-[0.16em] hover:bg-emerald-300 disabled:opacity-50"
                >
                  {saving ? "SAVING..." : "APPLY CARD CHANGES"}
                </button>
              </div>

              <div className="max-h-[340px] overflow-y-auto border border-manga-white/15 divide-y divide-manga-white/10">
                {filteredCards.map((card) => {
                  const owned = saveDraft.ownedCards[card.id];
                  const rarityColor = RARITY_META[card.rarity]?.color ?? "#94A3B8";
                  return (
                    <div
                      key={card.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 font-mono text-[11px]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="px-1.5 py-0.5 text-[9px] font-bold text-pitch shrink-0"
                          style={{ backgroundColor: rarityColor }}
                        >
                          {card.rarity}
                        </span>
                        <span className="text-manga-white/50 text-[10px] w-7 shrink-0">
                          {card.bestPosition}
                        </span>
                        <span className="font-bold text-manga-white truncate">
                          {card.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {owned ? (
                          <>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  handleSetCardStars(card.id, owned.stars - 1)
                                }
                                className="w-6 h-6 border border-manga-white/25 hover:border-ego-cyan text-xs"
                              >
                                -
                              </button>
                              <span className="w-8 text-center text-amber-300 font-bold">
                                ★{owned.stars}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleSetCardStars(card.id, owned.stars + 1)
                                }
                                className="w-6 h-6 border border-manga-white/25 hover:border-ego-cyan text-xs"
                              >
                                +
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleToggleCardOwned(card.id)}
                              className="px-2 py-1 border border-rose-400/45 text-rose-300 text-[10px] hover:bg-rose-500/15"
                            >
                              REMOVE
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleCardOwned(card.id)}
                            className="px-2.5 py-1 border border-emerald-400/50 text-emerald-300 text-[10px] hover:bg-emerald-400/15"
                          >
                            + GRANT CARD
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
