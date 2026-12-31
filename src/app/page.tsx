"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { COLLECTIBLE_CARDS, HERO_AURA_PRESET, type AuraShaderPreset } from "@/data/characters";
import {
  DEFAULT_TESTING_GEMS,
  GameProvider,
  readSavedSkipImpactTransition,
  useGameStore,
} from "@/store/gameStore";
import { arenaAudio } from "@/lib/audio";
import { playImpactLoader } from "@/lib/impact-loader";
import ArenaAuraCanvas from "@/components/ArenaAuraCanvas";
import LandscapeGuard from "@/components/LandscapeGuard";
import NavigationHud, { type ActiveTab } from "@/components/NavigationHud";
import MatchArena from "@/components/MatchArena";
import StoryModeView from "@/components/StoryModeView";
import SquadBuilder from "@/components/SquadBuilder";
import ScoutView from "@/components/ScoutView";
import CollectingBag from "@/components/CollectingBag";
import SettingsModal from "@/components/SettingsModal";

let impactLoaderPromise: Promise<void> | null = null;
let impactLoaderDone = false;

function EgoArenaShell() {
  const { state, resetSave, addTestGems, toggleDevMode, unlockAllCards } = useGameStore();
  const devMode = Boolean(state.devMode);
  const ownedCollectibleCount = COLLECTIBLE_CARDS.filter((c) => Boolean(state.ownedCards[c.id])).length;
  const [activeTab, setActiveTab] = useState<ActiveTab>("MATCH");
  const [inLiveMatch, setInLiveMatch] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [auraOverride, setAuraOverride] = useState<AuraShaderPreset | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [introMounted, setIntroMounted] = useState(impactLoaderDone);
  const [isTransitioning, setIsTransitioning] = useState(!impactLoaderDone);
  const activeTransitionRef = useRef<Promise<void> | null>(null);
  const skipImpactRef = useRef(Boolean(state.skipImpactTransition));

  useEffect(() => {
    skipImpactRef.current = Boolean(state.skipImpactTransition);
  }, [state.skipImpactTransition]);

  // Play the Blue Lock Impact Loader once on initial page load unless skipped in Settings
  useEffect(() => {
    if (impactLoaderDone || readSavedSkipImpactTransition()) {
      impactLoaderDone = true;
      setIntroMounted(true);
      setIsTransitioning(false);
      return;
    }

    let cancelled = false;
    if (!impactLoaderPromise) {
      impactLoaderPromise = playImpactLoader({
        ariaLabel: "Loading Blue Lock Ego Arena",
        zIndex: 9999,
      }).then(() => {
        impactLoaderDone = true;
      });
    }

    activeTransitionRef.current = impactLoaderPromise;
    setIntroMounted(true);

    void impactLoaderPromise.then(() => {
      if (activeTransitionRef.current === impactLoaderPromise) {
        activeTransitionRef.current = null;
      }
      if (!cancelled) {
        setIsTransitioning(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const runImpactTransition = useCallback(
    (
      onUnderCover?: () => void,
      onComplete?: () => void,
      options?: { force?: boolean }
    ) => {
      if (activeTransitionRef.current) return;
      if (!options?.force && skipImpactRef.current) {
        onUnderCover?.();
        onComplete?.();
        return;
      }
      setIsTransitioning(true);
      const transition = playImpactLoader({
        ariaLabel: "Loading Blue Lock Ego Arena",
        zIndex: 9999,
      });
      activeTransitionRef.current = transition;
      onUnderCover?.();
      void transition.then(() => {
        if (activeTransitionRef.current === transition) {
          activeTransitionRef.current = null;
        }
        setIsTransitioning(false);
        onComplete?.();
      });
    },
    []
  );

  const navigateToTab = useCallback(
    (tab: ActiveTab) => {
      if (tab === activeTab && !inLiveMatch) return;
      runImpactTransition(
        () => {
          setAuraOverride(null);
          setInLiveMatch(false);
          setActiveTab(tab);
        },
        undefined,
        tab === "MATCH" ? { force: true } : undefined
      );
    },
    [activeTab, inLiveMatch, runImpactTransition]
  );

  useEffect(() => {
    setAudioEnabled(arenaAudio.isEnabled());
    return arenaAudio.subscribe(setAudioEnabled);
  }, []);

  // Scroll inner pane back to top when switching tabs or entering a live match
  useEffect(() => {
    const pane = document.querySelector(".app-scroll-pane");
    if (pane) pane.scrollTop = 0;
  }, [activeTab, inLiveMatch]);

  // Keep app shell synced to iOS visualViewport so keyboard open/close never pushes content off-screen
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const syncViewport = () => {
      document.documentElement.style.setProperty("--app-vvh", `${vv.height}px`);
      if (window.scrollY !== 0) {
        window.scrollTo(0, 0);
      }
    };
    syncViewport();
    vv.addEventListener("resize", syncViewport);
    vv.addEventListener("scroll", syncViewport);
    return () => {
      vv.removeEventListener("resize", syncViewport);
      vv.removeEventListener("scroll", syncViewport);
    };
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
    <div
      inert={isTransitioning}
      className={`relative w-full overflow-hidden flex flex-col${
        isTransitioning ? " pointer-events-none select-none" : ""
      }`}
      style={{ height: "var(--app-vvh, 100dvh)" }}
    >
      {/* Pre-hydration near-black cover so SSR HTML never flashes uncovered before Impact Loader mounts */}
      {!introMounted && isTransitioning && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[9998] bg-[#050507]"
        />
      )}

      {/* Persistent R3F WebGL Ego Aura */}
      <ArenaAuraCanvas preset={tabPreset} opacity={auraOverride ? 0.72 : 0.34} />

      {/* Mobile Landscape-Only Guard (blocks portrait on mobile/touch & requests landscape lock) */}
      <LandscapeGuard />

      {/* Subtle Halftone Film Texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 halftone-overlay opacity-20"
      />

      {/* Top Navigation HUD (hidden inside live 11v11 matches so it never blocks the pitch or scoreboard) */}
      {!inLiveMatch && (
        <NavigationHud
          activeTab={activeTab}
          onSelectTab={navigateToTab}
          audioEnabled={audioEnabled}
          onToggleAudio={handleToggleAudio}
          onOpenSettings={() => setSettingsOpen(true)}
          accentColor={tabPreset.primaryColor}
        />
      )}

      {/* Slim Dev Mode Strip (visible only when DEV: ON and outside a live match) */}
      {devMode && !inLiveMatch && (
        <div className="relative z-30 shrink-0 border-b border-emerald-400/40 bg-emerald-950/80 backdrop-blur-sm px-3 md:px-8 py-2 safe-x">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em]">
            <span className="text-emerald-300 font-bold">
              ● DEV MODE ACTIVE — ∞ EGO GEMS // OWNED {ownedCollectibleCount}/{COLLECTIBLE_CARDS.length}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {ownedCollectibleCount < COLLECTIBLE_CARDS.length && (
                <button
                  type="button"
                  onClick={unlockAllCards}
                  className="manga-cut-badge min-h-[36px] sm:min-h-0 px-3 py-1 bg-emerald-400 text-pitch font-bold hover:bg-emerald-300 transition-colors"
                >
                  UNLOCK ALL ({COLLECTIBLE_CARDS.length})
                </button>
              )}
              <button
                type="button"
                onClick={toggleDevMode}
                className="min-h-[36px] sm:min-h-0 px-2.5 py-1 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-400/15 transition-colors"
              >
                EXIT DEV
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inner Scrollable Main Content Pane (only this pane scrolls; body stays locked on iOS!) */}
      <div className={`app-scroll-pane relative flex-1 min-h-0 flex flex-col safe-x ${inLiveMatch ? "safe-top" : ""}`}>
        <main className={`relative flex-1 ${inLiveMatch ? "pb-0" : "pb-8"}`}>
          {activeTab === "MATCH" && (
            <MatchArena
              onAuraOverride={setAuraOverride}
              onAudioChange={setAudioEnabled}
              onMatchActiveChange={setInLiveMatch}
              onGoToSquad={() => navigateToTab("SQUAD")}
              onGoToScout={() => navigateToTab("SCOUT")}
              onRunImpactTransition={runImpactTransition}
            />
          )}
          {activeTab === "STORY" && (
            <StoryModeView
              onAuraOverride={setAuraOverride}
              onAudioChange={setAudioEnabled}
              onMatchActiveChange={setInLiveMatch}
              onGoToSquad={() => navigateToTab("SQUAD")}
              onGoToScout={() => navigateToTab("SCOUT")}
              onRunImpactTransition={runImpactTransition}
            />
          )}
          {activeTab === "SQUAD" && (
            <SquadBuilder onGoToScout={() => navigateToTab("SCOUT")} />
          )}
          {activeTab === "SCOUT" && (
            <ScoutView
              onAuraOverride={setAuraOverride}
              onGoToBag={() => navigateToTab("BAG")}
            />
          )}
          {activeTab === "BAG" && (
            <CollectingBag onGoToScout={() => navigateToTab("SCOUT")} />
          )}
        </main>

        {/* Footer with Testing Gems + Save Reset utility + iOS Home Indicator safe padding (hidden in live matches) */}
        {!inLiveMatch && (
        <footer className="relative z-10 shrink-0 border-t border-manga-white/10 bg-pitch/85 px-4 md:px-14 pt-4 safe-bottom">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-[0.16em] uppercase text-manga-white/45">
            <span>
              BLUE LOCK // EGO ARENA — NON-COMMERCIAL FAN GAME PROTOTYPE
            </span>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={toggleDevMode}
                className={`min-h-[44px] sm:min-h-0 px-1 ${
                  devMode
                    ? "text-emerald-300 font-bold hover:text-emerald-200 transition-colors"
                    : "text-emerald-300/70 hover:text-emerald-300 transition-colors"
                }`}
              >
                {devMode ? "DEV MODE: ON (∞)" : "ENABLE DEV MODE"}
              </button>
              <button
                type="button"
                onClick={() => addTestGems(DEFAULT_TESTING_GEMS)}
                className="min-h-[44px] sm:min-h-0 px-1 text-ego-cyan/80 hover:text-ego-cyan transition-colors"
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
                className="min-h-[44px] sm:min-h-0 px-1 text-manga-white/40 hover:text-rose-400 transition-colors"
              >
                RESET SAVE DATA
              </button>
            </div>
          </div>
        </footer>
        )}
      </div>

      {/* User Settings Panel Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onPreviewTransition={() => {
          setSettingsOpen(false);
          runImpactTransition(undefined, undefined, { force: true });
        }}
      />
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
