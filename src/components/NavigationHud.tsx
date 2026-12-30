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
  accentColor: string;
}

const TABS: { id: ActiveTab; label: string; tag: string }[] = [
  { id: "MATCH", label: "11v11 MATCH", tag: "PLAY" },
  { id: "STORY", label: "STORY MODE", tag: "SAGA" },
  { id: "SQUAD", label: "SQUAD XI", tag: "LINEUP" },
  { id: "SCOUT", label: "SCOUT", tag: "GACHA" },
  { id: "BAG", label: "COLLECTING BAG", tag: "VAULT" },
];

export default function NavigationHud({
  activeTab,
  onSelectTab,
  audioEnabled,
  onToggleAudio,
  accentColor,
}: NavigationHudProps) {
  const { state, toggleDevMode } = useGameStore();
  const team = computeTeamSummary(state.lineup, state.ownedCards, state.formation);
  const devMode = Boolean(state.devMode);

  const collectedCount = COLLECTIBLE_CARDS.filter(
    (c) => Boolean(state.ownedCards[c.id])
  ).length;

  return (
    <header className="sticky top-0 z-40 border-b border-manga-white/15 bg-pitch/90 backdrop-blur-md">
      <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand Identity */}
        <div className="flex items-center gap-3">
          <span
            className="inline-block w-3 h-3 shrink-0 transition-colors duration-300"
            style={{
              backgroundColor: accentColor,
              boxShadow: `0 0 14px ${accentColor}`,
              clipPath: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
            }}
          />
          <div>
            <div className="font-impact text-2xl md:text-3xl font-black uppercase tracking-wider leading-none">
              BLUE LOCK <span style={{ color: accentColor }}>// EGO ARENA</span>
            </div>
            <div className="font-mono text-[9px] tracking-[0.22em] text-manga-white/45 uppercase mt-0.5">
              11v11 TACTICAL STRIKER RPG // BAG {collectedCount}/{COLLECTIBLE_CARDS.length}
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav
          aria-label="Primary game sections"
          className="flex items-center gap-1.5 order-3 lg:order-2 w-full lg:w-auto justify-center"
        >
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`manga-cut-badge px-3.5 md:px-5 py-2 font-mono text-[11px] font-bold tracking-[0.16em] uppercase transition-all border ${
                  active
                    ? "bg-ego-cyan text-pitch border-ego-cyan shadow-[0_0_18px_rgba(0,209,255,0.45)]"
                    : "bg-pitch/80 text-manga-white/75 border-manga-white/20 hover:border-ego-cyan/60 hover:text-manga-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Live Currencies + Team OVR + Audio */}
        <div className="flex items-center gap-2 md:gap-3 order-2 lg:order-3">
          <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 border border-manga-white/15 bg-pitch/80 font-mono text-[11px]">
            <span className="text-manga-white/45 text-[9px] tracking-widest">OVR</span>
            <span className="font-bold text-emerald-300">{team.avgOvr}</span>
          </div>

          <div
            title={devMode ? "Infinite Ego Gems (Dev Mode)" : "Ego Gems (Used for Blue Lock Man Scout)"}
            className={`flex items-center gap-1.5 px-2.5 py-1 border font-mono text-[11px] ${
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

          <div
            title={devMode ? "Infinite Training Data (Dev Mode)" : "Training Data (Level Up FIFA Cards)"}
            className={`flex items-center gap-1.5 px-2.5 py-1 border font-mono text-[11px] ${
              devMode
                ? "border-emerald-400/70 bg-emerald-400/15"
                : "border-amber-400/35 bg-amber-400/10"
            }`}
          >
            <span className={devMode ? "text-emerald-300 font-bold" : "text-amber-300 font-bold"}>⚡</span>
            <span className="font-bold text-manga-white">
              {devMode ? "∞" : state.trainingData.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleDevMode}
            aria-pressed={devMode}
            title="Toggle Dev Mode (Infinite Resources + Unlock Any Player)"
            className={`px-2.5 py-1 border font-mono text-[10px] font-bold tracking-[0.14em] uppercase transition-colors ${
              devMode
                ? "border-emerald-400 bg-emerald-400 text-pitch shadow-[0_0_12px_rgba(52,211,153,0.55)]"
                : "border-manga-white/25 text-manga-white/60 hover:border-emerald-400 hover:text-emerald-300"
            }`}
          >
            {devMode ? "DEV: ON" : "DEV: OFF"}
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            aria-pressed={audioEnabled}
            className={`px-2.5 py-1 border font-mono text-[10px] tracking-[0.16em] uppercase transition-colors ${
              audioEnabled
                ? "border-ego-cyan text-ego-cyan bg-ego-cyan/10"
                : "border-manga-white/20 text-manga-white/60 hover:text-manga-white"
            }`}
          >
            {audioEnabled ? "SFX: ON" : "SFX: OFF"}
          </button>
        </div>
      </div>
    </header>
  );
}
