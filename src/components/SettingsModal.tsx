"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { COLLECTIBLE_CARDS } from "@/data/characters";
import { useAuth } from "@/store/authStore";
import {
  DEFAULT_STARTER_GEMS,
  DEFAULT_TESTING_GEMS,
  useGameStore,
} from "@/store/gameStore";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  bgmEnabled: boolean;
  onToggleBgm: () => void;
  onOpenProfile?: () => void;
  onLogout?: () => void;
  onPreviewTransition: () => void;
}

export default function SettingsModal({
  open,
  onClose,
  audioEnabled,
  onToggleAudio,
  bgmEnabled,
  onToggleBgm,
  onOpenProfile,
  onLogout,
  onPreviewTransition,
}: SettingsModalProps) {
  const { profile, isAuthenticated, isDevAccount, updateDisplayName } = useAuth();
  const {
    state,
    syncStatus,
    syncNow,
    setSkipImpactTransition,
    toggleDevMode,
    addTestGems,
    unlockAllCards,
    resetSave,
  } = useGameStore();

  const [nameDraft, setNameDraft] = useState(profile?.displayName ?? "");
  const [nameSavedMsg, setNameSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(profile?.displayName ?? "");
    setNameSavedMsg(null);
  }, [profile?.displayName, open]);

  const skipImpact = state.skipImpactTransition ?? true;
  const devMode = isDevAccount && Boolean(state.devMode);
  const ownedCount = COLLECTIBLE_CARDS.filter((c) =>
    Boolean(state.ownedCards[c.id])
  ).length;

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="ovl-backdrop fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="ovl-dialog animate-modal-pop bl-panel relative w-full max-w-xl max-h-[90dvh] flex flex-col border-2 border-ego-cyan/75 shadow-[0_0_64px_rgba(0,209,255,0.28)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-manga-white/15 bg-pitch/95">
          <div>
            <div className="font-mono text-[10px] tracking-[0.24em] text-ego-cyan uppercase">
              BLUE LOCK // SYSTEM PREFERENCES
            </div>
            <h2
              id="settings-modal-title"
              className="font-impact text-3xl sm:text-4xl font-black uppercase tracking-wide leading-none mt-1"
            >
              SETTINGS
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3 py-1.5 border border-manga-white/25 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan transition-colors"
          >
            CLOSE [X]
          </button>
        </div>

        {/* Scrollable Settings Content */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 sm:space-y-5"
          style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
        >
          {/* Section 0: Account & Cloud Sync */}
          {isAuthenticated && profile && (
            <div className="border border-ego-cyan/40 bg-pitch/85 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-mono text-[10px] font-bold tracking-[0.22em] text-ego-cyan uppercase">
                  ACCOUNT &amp; CLOUD SYNC
                </div>
                <span
                  className={`px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.16em] ${
                    isDevAccount
                      ? "bg-emerald-400 text-pitch"
                      : "border border-ego-cyan/45 text-ego-cyan"
                  }`}
                >
                  ROLE: {profile.role}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
                <div className="border border-manga-white/10 bg-pitch px-3 py-2">
                  <div className="text-manga-white/45 text-[9px]">ACCOUNT NO.</div>
                  <div className="font-bold text-ego-cyan mt-0.5">
                    {profile.accountNo}
                  </div>
                </div>
                <div className="border border-manga-white/10 bg-pitch px-3 py-2">
                  <div className="text-manga-white/45 text-[9px]">CLOUD SYNC</div>
                  <div
                    className={`font-bold mt-0.5 ${
                      syncStatus === "SYNCED"
                        ? "text-emerald-300"
                        : syncStatus === "ERROR"
                        ? "text-rose-400"
                        : "text-ego-cyan"
                    }`}
                  >
                    {syncStatus}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={24}
                  placeholder="Display Name"
                  className="flex-1 min-w-[140px] px-3 py-1.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-xs text-manga-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await updateDisplayName(nameDraft);
                    setNameSavedMsg(res.ok ? "SAVED" : res.error ?? "FAILED");
                  }}
                  className="min-h-[36px] px-3 py-1 border border-ego-cyan/50 text-ego-cyan font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-ego-cyan/15 transition-colors"
                >
                  UPDATE NAME
                </button>
              </div>
              {nameSavedMsg && (
                <div className="font-mono text-[10px] text-emerald-300 uppercase">
                  {nameSavedMsg}
                </div>
              )}

              <div className="pt-2 border-t border-manga-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {onOpenProfile && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenProfile();
                      }}
                      className="min-h-[36px] px-3 py-1 border border-ego-cyan/60 text-ego-cyan font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-ego-cyan/15 transition-colors"
                    >
                      VIEW PROFILE
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void syncNow()}
                    className="min-h-[36px] px-3 py-1 border border-manga-white/25 text-manga-white/80 font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:border-ego-cyan hover:text-ego-cyan transition-colors"
                  >
                    SYNC NOW
                  </button>
                  {isDevAccount && (
                    <Link
                      href="/admin"
                      onClick={onClose}
                      className="min-h-[36px] inline-flex items-center px-3 py-1 border border-emerald-400/60 text-emerald-300 font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-emerald-400/15 transition-colors"
                    >
                      OPEN /ADMIN
                    </Link>
                  )}
                </div>
                {onLogout && (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="min-h-[36px] px-3 py-1 border border-rose-400/45 text-rose-300 font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-rose-500/15 transition-colors"
                  >
                    LOG OUT
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Section 1: Transitions */}
          <div className="border border-manga-white/15 bg-pitch/85 p-4 space-y-3">
            <div className="font-mono text-[10px] font-bold tracking-[0.22em] text-ego-cyan uppercase">
              TRANSITIONS &amp; VISUALS
            </div>

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-manga-white">
                  Skip Impact Transition
                </div>
                <p className="font-mono text-[11px] leading-relaxed text-manga-white/60">
                  Skip the 1.75s Blue Lock blade transition when switching lobby tabs
                  (11v11 Match / Story / Squad / Scout / Bag). Startup, Start, Kickoff,
                  and returning to the lobby always play their mandatory Impact
                  Transitions.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={skipImpact}
                aria-label="Skip Impact Transition"
                onClick={() => setSkipImpactTransition(!skipImpact)}
                className={`shrink-0 min-h-[40px] min-w-[76px] px-3 py-1.5 border font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-all ${
                  skipImpact
                    ? "border-ego-cyan bg-ego-cyan text-pitch shadow-[0_0_16px_rgba(0,209,255,0.45)]"
                    : "border-manga-white/25 bg-pitch text-manga-white/70 hover:border-ego-cyan/60 hover:text-manga-white"
                }`}
              >
                {skipImpact ? "ON" : "OFF"}
              </button>
            </div>

            <div className="pt-2 border-t border-manga-white/10 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-manga-white/45">
                {skipImpact
                  ? "Status: Skip enabled for lobby tabs (Kickoff & Back to Lobby always play)"
                  : "Status: Full cinematic blade transition active"}
              </span>
              <button
                type="button"
                onClick={onPreviewTransition}
                className="min-h-[36px] px-3 py-1 border border-ego-cyan/45 text-ego-cyan font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-ego-cyan/15 transition-colors"
              >
                PREVIEW TRANSITION
              </button>
            </div>
          </div>

          {/* Section 2: Audio */}
          <div className="border border-manga-white/15 bg-pitch/85 p-4 space-y-3">
            <div className="font-mono text-[10px] font-bold tracking-[0.22em] text-ego-cyan uppercase">
              AUDIO
            </div>

            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-manga-white">
                  Background Music (BGM)
                </div>
                <p className="font-mono text-[11px] leading-relaxed text-manga-white/60">
                  Dynamic Blue Lock soundtrack for the Start Menu, Lobby, and Live 11v11
                  Matches.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={bgmEnabled}
                aria-label="Background Music"
                onClick={onToggleBgm}
                className={`shrink-0 min-h-[40px] min-w-[76px] px-3 py-1.5 border font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-all ${
                  bgmEnabled
                    ? "border-ego-cyan bg-ego-cyan text-pitch shadow-[0_0_16px_rgba(0,209,255,0.45)]"
                    : "border-manga-white/25 bg-pitch text-manga-white/70 hover:border-ego-cyan/60 hover:text-manga-white"
                }`}
              >
                {bgmEnabled ? "ON" : "OFF"}
              </button>
            </div>

            <div className="pt-3 border-t border-manga-white/10 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-manga-white">
                  Match Sound Effects (SFX)
                </div>
                <p className="font-mono text-[11px] leading-relaxed text-manga-white/60">
                  Real football kicks, crowd goal roars, stadium ambience, and referee
                  whistles.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={audioEnabled}
                aria-label="Match Sound Effects"
                onClick={onToggleAudio}
                className={`shrink-0 min-h-[40px] min-w-[76px] px-3 py-1.5 border font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-all ${
                  audioEnabled
                    ? "border-ego-cyan bg-ego-cyan text-pitch shadow-[0_0_16px_rgba(0,209,255,0.45)]"
                    : "border-manga-white/25 bg-pitch text-manga-white/70 hover:border-ego-cyan/60 hover:text-manga-white"
                }`}
              >
                {audioEnabled ? "ON" : "OFF"}
              </button>
            </div>
          </div>

          {/* Section 3: Sandbox & Developer Tools (STRICTLY DEV ACCOUNTS ONLY) */}
          {isDevAccount && (
            <div className="border border-emerald-400/35 bg-pitch/85 p-4 space-y-3">
              <div className="font-mono text-[10px] font-bold tracking-[0.22em] text-emerald-300 uppercase">
                DEV CLEARANCE // SANDBOX &amp; TESTING
              </div>

              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="font-mono text-xs font-bold uppercase tracking-wider text-manga-white">
                    Dev Mode (&infin; Ego Gems)
                  </div>
                  <p className="font-mono text-[11px] leading-relaxed text-manga-white/60">
                    Infinite Ego Gems, free scouting, and instant card unlocks across all
                    stages. Exclusively unlocked for DEV accounts.
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={devMode}
                  aria-label="Dev Mode"
                  onClick={toggleDevMode}
                  className={`shrink-0 min-h-[40px] min-w-[76px] px-3 py-1.5 border font-mono text-[11px] font-bold uppercase tracking-[0.14em] transition-all ${
                    devMode
                      ? "border-emerald-400 bg-emerald-400 text-pitch shadow-[0_0_16px_rgba(52,211,153,0.45)]"
                      : "border-manga-white/25 bg-pitch text-manga-white/70 hover:border-emerald-400/60 hover:text-emerald-300"
                  }`}
                >
                  {devMode ? "ON" : "OFF"}
                </button>
              </div>

              <div className="pt-2 border-t border-manga-white/10 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => addTestGems(DEFAULT_TESTING_GEMS)}
                  className="min-h-[38px] px-3 py-1.5 border border-ego-cyan/45 text-ego-cyan font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-ego-cyan/15 transition-colors"
                >
                  +◆ {DEFAULT_TESTING_GEMS.toLocaleString()} TEST GEMS
                </button>

                {devMode && ownedCount < COLLECTIBLE_CARDS.length && (
                  <button
                    type="button"
                    onClick={unlockAllCards}
                    className="manga-cut-badge min-h-[38px] px-3.5 py-1.5 bg-emerald-400 text-pitch font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-emerald-300 transition-colors"
                  >
                    UNLOCK ALL CARDS ({COLLECTIBLE_CARDS.length})
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Section 4: Save Data */}
          <div className="border border-manga-white/15 bg-pitch/85 p-4 space-y-3">
            <div className="font-mono text-[10px] font-bold tracking-[0.22em] text-manga-white/60 uppercase">
              ACCOUNT SAVE DATA
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono text-[10px] uppercase">
              <div className="border border-manga-white/10 bg-pitch px-3 py-2">
                <div className="text-manga-white/45 text-[9px]">CARDS</div>
                <div className="font-bold text-manga-white mt-0.5">
                  {ownedCount}/{COLLECTIBLE_CARDS.length}
                </div>
              </div>
              <div className="border border-manga-white/10 bg-pitch px-3 py-2">
                <div className="text-manga-white/45 text-[9px]">WINS</div>
                <div className="font-bold text-emerald-300 mt-0.5">
                  {state.matchesWon}
                </div>
              </div>
              <div className="border border-manga-white/10 bg-pitch px-3 py-2">
                <div className="text-manga-white/45 text-[9px]">PULLS</div>
                <div className="font-bold text-ego-cyan mt-0.5">
                  {state.totalPulls}
                </div>
              </div>
            </div>

            <div className="pt-1 flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] text-manga-white/45">
                {isAuthenticated
                  ? "Synced to your cloud account."
                  : "Sign in to sync across devices."}
              </span>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Reset your account save back to Team Z (N) Starter XI + ${DEFAULT_STARTER_GEMS.toLocaleString()} Gems?`
                    )
                  ) {
                    resetSave();
                  }
                }}
                className="min-h-[38px] px-3 py-1.5 border border-rose-400/40 text-rose-300/90 font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-rose-500/15 hover:border-rose-400 transition-colors"
              >
                RESET SAVE DATA
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-end px-5 py-3 border-t border-manga-white/15 bg-pitch/95">
          <button
            type="button"
            onClick={onClose}
            className="bl-btn-sheen manga-cut-badge min-h-[40px] px-6 py-2 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-[0.18em] hover:bg-manga-white shadow-[0_0_18px_rgba(0,209,255,0.4)] transition-all active:scale-95"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
}
