"use client";

import React, { useEffect, useState } from "react";
import { COLLECTIBLE_CARDS, HERO_AURA_PRESET, type AuraShaderPreset } from "@/data/characters";
import {
  DEFAULT_TESTING_GEMS,
  GameProvider,
  useGameStore,
} from "@/store/gameStore";
import { arenaAudio } from "@/lib/audio";
import ArenaAuraCanvas from "@/components/ArenaAuraCanvas";
import NavigationHud, { type ActiveTab } from "@/components/NavigationHud";
import MatchArena from "@/components/MatchArena";
import StoryModeView from "@/components/StoryModeView";
import SquadBuilder from "@/components/SquadBuilder";
import ScoutView from "@/components/ScoutView";
import CollectingBag from "@/components/CollectingBag";

function EgoArenaShell() {
  const { state, resetSave, addTestGems, toggleDevMode, unlockAllCards } = useGameStore();
  const devMode = Boolean(state.devMode);
  const ownedCollectibleCount = COLLECTIBLE_CARDS.filter((c) => Boolean(state.ownedCards[c.id])).length;
  const [activeTab, setActiveTab] = useState<ActiveTab>("MATCH");
  const [inLiveMatch, setInLiveMatch] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [auraOverride, setAuraOverride] = useState<AuraShaderPreset | null>(null);

  useEffect(() => {
    setAudioEnabled(arenaAudio.isEnabled());
    return arenaAudio.subscribe(setAudioEnabled);
  }, []);

  const tabPreset: AuraShaderPreset =
    auraOverride ??
    (activeTab === "SCOUT"
      ? {
          primaryColor: "#F5C451",
          secondaryColor: "#2979FF",
          turbulence: 1.35,
          speed: 1.35,
          vortexStrength: 1.4,
          curlScale: 0.95,
          emberIntensity: 1.25,
        }
      : activeTab === "BAG"
      ? {
          primaryColor: "#C084FC",
          secondaryColor: "#00D1FF",
          turbulence: 1.0,
          speed: 1.0,
          vortexStrength: 1.1,
          curlScale: 0.78,
          emberIntensity: 1.0,
        }
      : HERO_AURA_PRESET);

  const handleToggleAudio = () => {
    const next = arenaAudio.toggle();
    setAudioEnabled(next);
  };

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Persistent R3F WebGL Ego Aura */}
      <ArenaAuraCanvas preset={tabPreset} opacity={auraOverride ? 0.72 : 0.34} />

      {/* Subtle Halftone Film Texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 halftone-overlay opacity-20"
      />

      {/* Top Navigation HUD (hidden inside live 11v11 matches so it never blocks the pitch or scoreboard) */}
      {!inLiveMatch && (
        <NavigationHud
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setAuraOverride(null);
            setInLiveMatch(false);
            setActiveTab(tab);
          }}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          accentColor={tabPreset.primaryColor}
        />
      )}

      {/* Slim Dev Mode Strip (visible only when DEV: ON and outside a live match) */}
      {devMode && !inLiveMatch && (
        <div className="relative z-30 border-b border-emerald-400/40 bg-emerald-950/80 backdrop-blur-sm px-4 md:px-8 py-2">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em]">
            <span className="text-emerald-300 font-bold">
              ● DEV MODE ACTIVE — ∞ EGO GEMS // OWNED {ownedCollectibleCount}/{COLLECTIBLE_CARDS.length}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {ownedCollectibleCount < COLLECTIBLE_CARDS.length && (
                <button
                  type="button"
                  onClick={unlockAllCards}
                  className="manga-cut-badge px-3 py-1 bg-emerald-400 text-pitch font-bold hover:bg-emerald-300 transition-colors"
                >
                  UNLOCK ALL ({COLLECTIBLE_CARDS.length})
                </button>
              )}
              <button
                type="button"
                onClick={toggleDevMode}
                className="px-2.5 py-1 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-400/15 transition-colors"
              >
                EXIT DEV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content (no z-index stacking trap so z-50 modals cleanly cover the z-40 sticky header) */}
      <main className="relative flex-1 pb-12">
        {activeTab === "MATCH" && (
          <MatchArena
            onAuraOverride={setAuraOverride}
            onAudioChange={setAudioEnabled}
            onMatchActiveChange={setInLiveMatch}
            onGoToSquad={() => setActiveTab("SQUAD")}
            onGoToScout={() => setActiveTab("SCOUT")}
          />
        )}
        {activeTab === "STORY" && (
          <StoryModeView
            onAuraOverride={setAuraOverride}
            onAudioChange={setAudioEnabled}
            onMatchActiveChange={setInLiveMatch}
            onGoToSquad={() => setActiveTab("SQUAD")}
            onGoToScout={() => setActiveTab("SCOUT")}
          />
        )}
        {activeTab === "SQUAD" && (
          <SquadBuilder onGoToScout={() => setActiveTab("SCOUT")} />
        )}
        {activeTab === "SCOUT" && (
          <ScoutView
            onAuraOverride={setAuraOverride}
            onGoToBag={() => setActiveTab("BAG")}
          />
        )}
        {activeTab === "BAG" && (
          <CollectingBag onGoToScout={() => setActiveTab("SCOUT")} />
        )}
      </main>

      {/* Footer with Testing Gems + Save Reset utility (padded left to avoid Next.js dev badge overlap) */}
      <footer className="relative z-10 border-t border-manga-white/10 bg-pitch/85 pl-14 pr-4 md:px-14 py-4">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-[0.18em] uppercase text-manga-white/45">
          <span>
            BLUE LOCK // EGO ARENA — NON-COMMERCIAL FAN GAME PROTOTYPE
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={toggleDevMode}
              className={
                devMode
                  ? "text-emerald-300 font-bold hover:text-emerald-200 transition-colors"
                  : "text-emerald-300/70 hover:text-emerald-300 transition-colors"
              }
            >
              {devMode ? "DEV MODE: ON (∞)" : "ENABLE DEV MODE"}
            </button>
            <button
              type="button"
              onClick={() => addTestGems(DEFAULT_TESTING_GEMS)}
              className="text-ego-cyan/80 hover:text-ego-cyan transition-colors"
            >
              +◆ {DEFAULT_TESTING_GEMS.toLocaleString()} TEST GEMS
            </button>
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    `Reset local save data back to starter XI + ${DEFAULT_TESTING_GEMS.toLocaleString()} Gems?`
                  )
                ) {
                  resetSave();
                }
              }}
              className="text-manga-white/40 hover:text-rose-400 transition-colors"
            >
              RESET SAVE DATA
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function HomePage() {
  return (
    <GameProvider>
      <EgoArenaShell />
    </GameProvider>
  );
}
