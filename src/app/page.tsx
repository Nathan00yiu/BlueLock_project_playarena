"use client";

import React, { useState } from "react";
import { HERO_AURA_PRESET, type AuraShaderPreset } from "@/data/characters";
import { GameProvider, useGameStore } from "@/store/gameStore";
import { arenaAudio } from "@/lib/audio";
import ArenaAuraCanvas from "@/components/ArenaAuraCanvas";
import NavigationHud, { type ActiveTab } from "@/components/NavigationHud";
import MatchArena from "@/components/MatchArena";
import SquadBuilder from "@/components/SquadBuilder";
import ScoutView from "@/components/ScoutView";
import CollectingBag from "@/components/CollectingBag";

function EgoArenaShell() {
  const { resetSave } = useGameStore();
  const [activeTab, setActiveTab] = useState<ActiveTab>("MATCH");
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [auraOverride, setAuraOverride] = useState<AuraShaderPreset | null>(null);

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

      {/* Top Navigation HUD */}
      <NavigationHud
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setAuraOverride(null);
          setActiveTab(tab);
        }}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        accentColor={tabPreset.primaryColor}
      />

      {/* Main Content */}
      <main className="relative z-10 flex-1 pb-12">
        {activeTab === "MATCH" && (
          <MatchArena
            onAuraOverride={setAuraOverride}
            onGoToSquad={() => setActiveTab("SQUAD")}
            onGoToScout={() => setActiveTab("SCOUT")}
          />
        )}
        {activeTab === "SQUAD" && <SquadBuilder />}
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

      {/* Footer with Save Reset utility */}
      <footer className="relative z-10 border-t border-manga-white/10 bg-pitch/85 px-4 md:px-8 py-4">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-[0.18em] uppercase text-manga-white/45">
          <span>
            BLUE LOCK // EGO ARENA — NON-COMMERCIAL FAN GAME PROTOTYPE
          </span>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Reset local save data back to starter XI + 3,000 Gems?")) {
                resetSave();
              }
            }}
            className="text-manga-white/40 hover:text-rose-400 transition-colors"
          >
            RESET SAVE DATA
          </button>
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
