"use client";

import React from "react";
import Link from "next/link";
import { CARD_BY_ID, COLLECTIBLE_CARDS } from "@/data/characters";
import { computeTeamSummary } from "@/engine/stats";
import { useAuth } from "@/store/authStore";
import { useGameStore } from "@/store/gameStore";

export type ActiveTab = "PLAY" | "SQUAD" | "SCOUT" | "BAG";

interface NavigationHudProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  bgmEnabled: boolean;
  onToggleBgm: () => void;
  onOpenProfile: () => void;
  onOpenWorld: () => void;
  onOpenSettings: () => void;
  accentColor: string;
}

const TABS: { id: ActiveTab; label: string; shortLabel: string; tag: string }[] = [
  { id: "PLAY", label: "PLAY ARENA", shortLabel: "PLAY", tag: "MODES" },
  { id: "SQUAD", label: "SQUAD XI", shortLabel: "SQUAD", tag: "LINEUP" },
  { id: "SCOUT", label: "SCOUT", shortLabel: "SCOUT", tag: "GACHA" },
  { id: "BAG", label: "BAG", shortLabel: "BAG", tag: "VAULT" },
];

export default function NavigationHud({
  activeTab,
  onSelectTab,
  audioEnabled,
  onToggleAudio,
  bgmEnabled,
  onToggleBgm,
  onOpenProfile,
  onOpenWorld,
  onOpenSettings,
  accentColor,
}: NavigationHudProps) {
  const { profile, isDevAccount } = useAuth();
  const { state, syncStatus, toggleDevMode } = useGameStore();
  const team = computeTeamSummary(state.lineup, state.ownedCards, state.formation);
  const devMode = isDevAccount && Boolean(state.devMode);
  const coverCard =
    (state.coverCardId && state.ownedCards[state.coverCardId]
      ? CARD_BY_ID[state.coverCardId]
      : null) ??
    CARD_BY_ID[state.lineup[9]] ??
    CARD_BY_ID["isagi_n"];
  const coverThumb = coverCard?.thumbImage || coverCard?.cutoutImage || coverCard?.panelImage;

  const collectedCount = COLLECTIBLE_CARDS.filter(
    (c) => Boolean(state.ownedCards[c.id])
  ).length;

  return (
    <header className="landscape-nav-header bl-nav-bar relative z-30 shrink-0 border-b border-ego-cyan/30 backdrop-blur-md safe-top safe-x select-none">
      <div className="max-w-[1440px] mx-auto px-2.5 md:px-6 lg:px-8 py-1 lg:py-3 flex items-center justify-between gap-1.5 lg:gap-3">
        {/* Brand Identity (compact on mobile landscape so all 5 tabs always stay visible) */}
        <div className="flex items-center gap-1.5 lg:gap-3 shrink-0 min-w-0">
          <span
            className="inline-block w-2.5 h-2.5 lg:w-3.5 lg:h-3.5 shrink-0 transition-all duration-300 animate-pulse"
            style={{
              backgroundColor: accentColor,
              boxShadow: `0 0 16px ${accentColor}`,
              clipPath: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
            }}
          />
          <div className="min-w-0">
            <div className="font-impact text-base sm:text-lg lg:text-xl xl:text-2xl font-black uppercase tracking-wider leading-none whitespace-nowrap">
              <span className="lg:hidden">
                BL <span style={{ color: accentColor }}>// EGO</span>
              </span>
              <span className="hidden lg:inline">
                BLUE LOCK <span style={{ color: accentColor }}>// EGO ARENA</span>
              </span>
            </div>
            <div className="landscape-hide-short font-mono text-[8.5px] lg:text-[9px] tracking-[0.18em] lg:tracking-[0.2em] text-manga-white/45 uppercase mt-0.5 truncate">
              {profile ? `${profile.accountNo} // ` : ""}BAG {collectedCount}/{COLLECTIBLE_CARDS.length}
              {syncStatus === "SYNCING" ? " // SYNC..." : ""}
            </div>
          </div>
        </div>

        {/* Navigation Tabs (4 clean tabs — fits desktop & mobile landscape with zero scrolling!) */}
        <nav
          aria-label="Primary game sections"
          className="flex flex-1 items-center gap-1.5 lg:gap-2 min-w-0 justify-center px-1"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`manga-cut-badge shrink-0 whitespace-nowrap min-h-[34px] lg:min-h-[38px] px-3 sm:px-4 lg:px-5 py-1 lg:py-2 font-mono text-[10px] lg:text-[11px] font-bold tracking-[0.1em] lg:tracking-[0.14em] uppercase transition-all duration-200 border active:scale-95 ${
                  active
                    ? "bl-btn-sheen bg-gradient-to-r from-[#00B8FF] via-ego-cyan to-[#4AE4FF] text-pitch border-ego-cyan shadow-[0_0_22px_rgba(0,209,255,0.52)]"
                    : "bg-[#071326]/80 text-manga-white/75 border-ego-cyan/20 hover:border-ego-cyan/75 hover:bg-ego-cyan/10 hover:text-manga-white hover:-translate-y-0.5"
                }`}
              >
                <span className="xl:hidden">{tab.shortLabel}</span>
                <span className="hidden xl:inline">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Live Currencies + Team OVR + Audio + Settings */}
        <div className="flex items-center gap-1 lg:gap-1.5 xl:gap-2 shrink-0">
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 border border-manga-white/15 bg-pitch/80 font-mono text-[11px]">
            <span className="text-manga-white/45 text-[9px] tracking-widest">OVR</span>
            <span className="font-bold text-emerald-300">{team.avgOvr}</span>
          </div>

          <div
            title={devMode ? "Infinite Ego Gems (Dev Mode)" : "Ego Gems (Used for Blue Lock Man Scout)"}
            className={`flex items-center gap-1 px-1.5 lg:px-2.5 py-1 border font-mono text-[10px] lg:text-[11px] ${
              devMode
                ? "border-emerald-400/70 bg-emerald-400/15"
                : "border-ego-cyan/40 bg-ego-cyan/10"
            }`}
          >
            <span className={devMode ? "text-emerald-300 font-bold" : "text-ego-cyan font-bold"}>◆</span>
            <span className="font-bold text-manga-white">
              {devMode ? "∞" : state.gems.toLocaleString()}
            </span>
          </div>

          {isDevAccount && (
            <>
              <button
                type="button"
                onClick={toggleDevMode}
                aria-pressed={devMode}
                title="Toggle Dev Mode (Infinite Resources + Unlock Any Player)"
                className={`${
                  devMode ? "inline-flex" : "hidden lg:inline-flex"
                } items-center justify-center min-h-[34px] lg:min-h-0 px-2 lg:px-2.5 py-1 border font-mono text-[10px] font-bold tracking-[0.1em] uppercase transition-colors ${
                  devMode
                    ? "border-emerald-400 bg-emerald-400 text-pitch shadow-[0_0_12px_rgba(52,211,153,0.55)]"
                    : "border-manga-white/25 text-manga-white/60 hover:border-emerald-400 hover:text-emerald-300"
                }`}
              >
                {devMode ? "DEV: ON" : "DEV"}
              </button>

              <Link
                href="/admin"
                title="Open DEV Account Management Platform"
                className="hidden xl:inline-flex items-center justify-center min-h-[34px] lg:min-h-0 px-2 py-1 border border-ego-cyan/45 text-ego-cyan hover:bg-ego-cyan/15 font-mono text-[10px] font-bold tracking-[0.1em] uppercase transition-colors"
              >
                ADMIN
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={onToggleBgm}
            aria-pressed={bgmEnabled}
            title={bgmEnabled ? "Background Music: ON (Click to mute)" : "Background Music: OFF (Click to enable)"}
            className={`inline-flex items-center gap-1.5 min-h-[34px] lg:min-h-0 px-2 py-1 border font-mono text-[10px] tracking-[0.08em] uppercase transition-colors ${
              bgmEnabled
                ? "border-ego-cyan text-ego-cyan bg-ego-cyan/10"
                : "border-manga-white/20 text-manga-white/60 hover:text-manga-white"
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block w-1.5 h-1.5 rounded-full ${
                bgmEnabled ? "bg-ego-cyan shadow-[0_0_6px_#00D1FF]" : "bg-manga-white/30"
              }`}
            />
            <span>BGM</span>
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            aria-pressed={audioEnabled}
            title={audioEnabled ? "Sound Effects: ON (Click to mute)" : "Sound Effects: OFF (Click to enable)"}
            className={`inline-flex items-center gap-1.5 min-h-[34px] lg:min-h-0 px-2 py-1 border font-mono text-[10px] tracking-[0.08em] uppercase transition-colors ${
              audioEnabled
                ? "border-ego-cyan text-ego-cyan bg-ego-cyan/10"
                : "border-manga-white/20 text-manga-white/60 hover:text-manga-white"
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block w-1.5 h-1.5 rounded-full ${
                audioEnabled ? "bg-ego-cyan shadow-[0_0_6px_#00D1FF]" : "bg-manga-white/30"
              }`}
            />
            <span>SFX</span>
          </button>

          <button
            type="button"
            onClick={onOpenWorld}
            aria-label="Open World Panel"
            title="World Panel (Browse Other Accounts)"
            className="group min-h-[34px] min-w-[34px] lg:min-h-0 px-1.5 lg:px-2 py-1 border border-ego-cyan/35 bg-[#071326]/80 text-manga-white/85 hover:border-ego-cyan hover:text-ego-cyan hover:bg-ego-cyan/10 font-mono text-[10px] font-bold tracking-[0.1em] uppercase transition-all flex items-center justify-center gap-1.5 shrink-0"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-3.5 h-3.5 shrink-0 text-ego-cyan"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M2 12h20" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z" />
            </svg>
            <span className="hidden xl:inline">WORLD</span>
          </button>

          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Open Player Profile"
            title={profile ? `Profile (${profile.accountNo})` : "Player Profile"}
            className="group min-h-[34px] lg:min-h-0 px-1.5 lg:px-2 py-0.5 lg:py-1 border border-ego-cyan/45 bg-[#071326]/80 text-manga-white/90 hover:border-ego-cyan hover:text-ego-cyan hover:bg-ego-cyan/10 font-mono text-[10px] font-bold tracking-[0.1em] uppercase transition-all flex items-center justify-center gap-1.5 shrink-0"
          >
            {coverThumb && !coverCard?.isStarterFacility ? (
              <img
                src={coverThumb}
                alt=""
                className="w-5 h-5 object-cover object-top border border-ego-cyan/50 shrink-0"
              />
            ) : (
              <svg
                viewBox="0 0 24 24"
                className="w-3.5 h-3.5 shrink-0 text-ego-cyan"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
              </svg>
            )}
            <span className="hidden xl:inline">PROFILE</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            title="Settings"
            className="group min-h-[34px] min-w-[34px] lg:min-h-0 px-2 lg:px-2.5 py-1 border border-ego-cyan/30 bg-[#071326]/70 text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan hover:bg-ego-cyan/10 font-mono text-[10px] font-bold tracking-[0.12em] uppercase transition-all flex items-center justify-center gap-1.5"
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
            <span className="hidden xl:inline">SETTINGS</span>
          </button>
        </div>
      </div>
    </header>
  );
}
