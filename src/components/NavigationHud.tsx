"use client";

import React from "react";
import { COLLECTIBLE_CARDS } from "@/data/characters";
import { computeTeamSummary } from "@/engine/stats";
import { useGameStore } from "@/store/gameStore";

export type ActiveTab = "MATCH" | "STORY" | "SQUAD" | "SCOUT" | "BAG";

interface NavigationHudProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  onOpenSettings: () => void;
  accentColor: string;
}

const TABS: { id: ActiveTab; label: string; shortLabel: string; tag: string }[] = [
  { id: "MATCH", label: "11v11 MATCH", shortLabel: "MATCH", tag: "PLAY" },
  { id: "STORY", label: "STORY MODE", shortLabel: "STORY", tag: "SAGA" },
  { id: "SQUAD", label: "SQUAD XI", shortLabel: "SQUAD", tag: "LINEUP" },
  { id: "SCOUT", label: "SCOUT", shortLabel: "SCOUT", tag: "GACHA" },
  { id: "BAG", label: "COLLECTING BAG", shortLabel: "BAG", tag: "VAULT" },
];

export default function NavigationHud({
  activeTab,
  onSelectTab,
  audioEnabled,
  onToggleAudio,
  onOpenSettings,
  accentColor,
}: NavigationHudProps) {
  const { state, toggleDevMode } = useGameStore();
  const team = computeTeamSummary(state.lineup, state.ownedCards, state.formation);
  const devMode = Boolean(state.devMode);

  const collectedCount = COLLECTIBLE_CARDS.filter(
    (c) => Boolean(state.ownedCards[c.id])
  ).length;

  return (
    <header className="landscape-nav-header relative z-30 shrink-0 border-b border-manga-white/15 bg-pitch/95 backdrop-blur-md safe-top safe-x select-none">
      <div className="max-w-[1440px] mx-auto px-2.5 md:px-6 lg:px-8 py-1 lg:py-3 flex items-center justify-between gap-1.5 lg:gap-3">
        {/* Brand Identity (compact on mobile landscape so all 5 tabs always stay visible) */}
        <div className="flex items-center gap-1.5 lg:gap-3 shrink-0 min-w-0">
          <span
            className="inline-block w-2.5 h-2.5 lg:w-3 lg:h-3 shrink-0 transition-colors duration-300"
            style={{
              backgroundColor: accentColor,
              boxShadow: `0 0 14px ${accentColor}`,
              clipPath: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
            }}
          />
          <div className="min-w-0">
            <div className="font-impact text-base sm:text-lg lg:text-3xl font-black uppercase tracking-wider leading-none whitespace-nowrap">
              <span className="lg:hidden">
                BL <span style={{ color: accentColor }}>// EGO</span>
              </span>
              <span className="hidden lg:inline">
                BLUE LOCK <span style={{ color: accentColor }}>// EGO ARENA</span>
              </span>
            </div>
            <div className="landscape-hide-short font-mono text-[8.5px] lg:text-[9px] tracking-[0.18em] lg:tracking-[0.22em] text-manga-white/45 uppercase mt-0.5 truncate">
              11v11 TACTICAL RPG // BAG {collectedCount}/{COLLECTIBLE_CARDS.length}
            </div>
          </div>
        </div>

        {/* Navigation Tabs (all 5 tabs fit in one row on mobile landscape without clipping MATCH) */}
        <nav
          aria-label="Primary game sections"
          className="flex items-center gap-1 lg:gap-1.5 overflow-x-auto no-scrollbar min-w-0 justify-start lg:justify-center"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`manga-cut-badge shrink-0 whitespace-nowrap min-h-[34px] lg:min-h-[38px] px-2.5 sm:px-3 lg:px-5 py-1 lg:py-2 font-mono text-[10px] lg:text-[11px] font-bold tracking-[0.08em] lg:tracking-[0.16em] uppercase transition-all border ${
                  active
                    ? "bg-ego-cyan text-pitch border-ego-cyan shadow-[0_0_18px_rgba(0,209,255,0.45)]"
                    : "bg-pitch/80 text-manga-white/75 border-manga-white/20 hover:border-ego-cyan/60 hover:text-manga-white"
                }`}
              >
                <span className="lg:hidden">{tab.shortLabel}</span>
                <span className="hidden lg:inline">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Live Currencies + Team OVR + Audio + Settings */}
        <div className="flex items-center gap-1 lg:gap-2.5 shrink-0">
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

          <button
            type="button"
            onClick={onToggleAudio}
            aria-pressed={audioEnabled}
            className={`min-h-[34px] lg:min-h-0 px-2 lg:px-2.5 py-1 border font-mono text-[10px] tracking-[0.1em] uppercase transition-colors ${
              audioEnabled
                ? "border-ego-cyan text-ego-cyan bg-ego-cyan/10"
                : "border-manga-white/20 text-manga-white/60 hover:text-manga-white"
            }`}
          >
            {audioEnabled ? "SFX: ON" : "SFX"}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            title="Settings"
            className="min-h-[34px] min-w-[34px] lg:min-h-0 px-2 lg:px-2.5 py-1 border border-manga-white/25 text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan font-mono text-[10px] font-bold tracking-[0.12em] uppercase transition-colors flex items-center justify-center gap-1.5"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-3.5 h-3.5 shrink-0"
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
