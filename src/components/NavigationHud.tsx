"use client";

import React from "react";
import Link from "next/link";
import { CARD_BY_ID, COLLECTIBLE_CARDS } from "@/data/characters";
import { computeTeamSummary } from "@/engine/stats";
import { useAuth } from "@/store/authStore";
import { useGameStore } from "@/store/gameStore";
import {
  IconBag,
  IconBall,
  IconSparkles,
  IconSquad,
} from "./GameIcons";

export type ActiveTab = "PLAY" | "SQUAD" | "SCOUT" | "BAG";

interface NavigationHudProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenProfile: () => void;
  onOpenWorld: () => void;
  accentColor: string;
}

const TABS: {
  id: ActiveTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "PLAY", label: "PLAY", icon: IconBall },
  { id: "SQUAD", label: "SQUAD", icon: IconSquad },
  { id: "SCOUT", label: "SCOUT", icon: IconSparkles },
  { id: "BAG", label: "BAG", icon: IconBag },
];

export default function NavigationHud({
  activeTab,
  onSelectTab,
  onOpenProfile,
  onOpenWorld,
  accentColor,
}: NavigationHudProps) {
  const { profile, isDevAccount } = useAuth();
  const { state, syncStatus, toggleDevMode } = useGameStore();
  const team = computeTeamSummary(state.lineup, state.ownedCards, state.formation);
  const devMode = isDevAccount && Boolean(state.devMode);
  const coverCard =
    (state.coverCardId && state.ownedCards[state.coverCardId]
      ? CARD_BY_ID[state.coverCardId]
      : null) ?? CARD_BY_ID["isagi_n"];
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
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`manga-cut-badge shrink-0 whitespace-nowrap min-h-[34px] lg:min-h-[38px] px-3 sm:px-4 lg:px-5 py-1 lg:py-2 font-mono text-[10px] lg:text-[11px] font-bold tracking-[0.12em] uppercase transition-all duration-200 border active:scale-95 inline-flex items-center gap-1.5 ${
                  active
                    ? "bl-btn-sheen bg-gradient-to-r from-[#00B8FF] via-ego-cyan to-[#4AE4FF] text-pitch border-ego-cyan shadow-[0_0_22px_rgba(0,209,255,0.52)]"
                    : "bg-[#071326]/80 text-manga-white/75 border-ego-cyan/20 hover:border-ego-cyan/75 hover:bg-ego-cyan/10 hover:text-manga-white hover:-translate-y-0.5"
                }`}
              >
                <TabIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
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
            onClick={onOpenWorld}
            aria-label="World"
            title="World — Browse Other Accounts"
            className="group min-h-[38px] min-w-[38px] lg:min-h-[42px] lg:min-w-[42px] px-2 py-1 border border-ego-cyan/35 bg-[#071326]/80 text-manga-white/85 hover:border-ego-cyan hover:text-ego-cyan hover:bg-ego-cyan/10 transition-all flex items-center justify-center shrink-0"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 shrink-0 text-ego-cyan"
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
          </button>

          {/* Prominent Top-Right Player Profile Badge (Pic + Username + Player ID) */}
          <button
            type="button"
            onClick={onOpenProfile}
            aria-label="Open Player Profile & Settings"
            title={
              profile
                ? `${profile.displayName} (${profile.accountNo}) — Profile & Settings`
                : "Player Profile & Settings"
            }
            className="group flex items-center gap-2.5 lg:gap-3.5 min-h-[44px] sm:min-h-[48px] lg:min-h-[56px] pl-2 pr-3.5 sm:pl-2.5 sm:pr-4 lg:pl-2.5 lg:pr-5 py-1.5 border-2 border-ego-cyan/65 bg-[#071326]/95 hover:border-ego-cyan hover:bg-ego-cyan/15 hover:shadow-[0_0_26px_rgba(0,209,255,0.36)] transition-all shrink-0 text-left"
          >
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 lg:w-12 lg:h-12 shrink-0 overflow-hidden border-2 bg-pitch flex items-center justify-center"
              style={{
                borderColor: `${coverCard?.accentColor ?? "#00D1FF"}CC`,
                boxShadow: `0 0 14px ${coverCard?.accentColor ?? "#00D1FF"}55`,
              }}
            >
              {coverThumb && !coverCard?.isStarterFacility ? (
                <img
                  src={coverThumb}
                  alt=""
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  className="w-5 h-5 shrink-0 text-ego-cyan"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                </svg>
              )}
            </div>

            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-2">
                <span className="font-impact text-base sm:text-lg lg:text-2xl font-black uppercase tracking-wide text-manga-white group-hover:text-ego-cyan transition-colors truncate max-w-[96px] sm:max-w-[140px] lg:max-w-[180px]">
                  {profile?.displayName ?? "EGOIST"}
                </span>
                {isDevAccount && (
                  <span className="hidden sm:inline-block px-1.5 py-0.5 bg-emerald-400 text-pitch font-mono text-[9px] font-black uppercase leading-none">
                    DEV
                  </span>
                )}
              </div>
              <div className="font-mono text-[9.5px] sm:text-[10px] lg:text-[11px] font-bold tracking-[0.16em] text-ego-cyan uppercase truncate mt-0.5">
                {profile?.accountNo ?? "GUEST"}
              </div>
            </div>
          </button>
        </div>
      </div>
    </header>
  );
}
