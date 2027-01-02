"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { COLLECTIBLE_CARDS, HERO_AURA_PRESET, type AuraShaderPreset } from "@/data/characters";
import { AuthProvider, useAuth } from "@/store/authStore";
import {
  DEFAULT_STARTER_GEMS,
  DEFAULT_TESTING_GEMS,
  GameProvider,
  useGameStore,
} from "@/store/gameStore";
import { arenaAudio } from "@/lib/audio";
import { playImpactLoader } from "@/lib/impact-loader";
import ArenaAuraCanvas from "@/components/ArenaAuraCanvas";
import AuthModal from "@/components/AuthModal";
import LandscapeGuard from "@/components/LandscapeGuard";
import NavigationHud, { type ActiveTab } from "@/components/NavigationHud";
import MatchArena from "@/components/MatchArena";
import PlayHubView, { type PlayMode } from "@/components/PlayHubView";
import StoryModeView from "@/components/StoryModeView";
import InfinityTowerView from "@/components/InfinityTowerView";
import SquadBuilder from "@/components/SquadBuilder";
import ScoutView from "@/components/ScoutView";
import CollectingBag from "@/components/CollectingBag";
import ProfilePanel from "@/components/ProfilePanel";
import WorldPanel from "@/components/WorldPanel";
import SettingsModal from "@/components/SettingsModal";
import StartMenu from "@/components/StartMenu";

let impactLoaderPromise: Promise<void> | null = null;
let impactLoaderDone = false;

function EgoArenaShell() {
  const {
    profile,
    isAuthenticated,
    isDevAccount,
    authLoading,
    logout,
  } = useAuth();
  const { state, resetSave, addTestGems, toggleDevMode, unlockAllCards, syncNow } =
    useGameStore();
  const devMode = isDevAccount && Boolean(state.devMode);
  const ownedCollectibleCount = COLLECTIBLE_CARDS.filter((c) => Boolean(state.ownedCards[c.id])).length;
  const [activeTab, setActiveTab] = useState<ActiveTab>("PLAY");
  const [playMode, setPlayMode] = useState<PlayMode | null>(null);
  const [inLiveMatch, setInLiveMatch] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [bgmEnabled, setBgmEnabled] = useState(true);
  const [auraOverride, setAuraOverride] = useState<AuraShaderPreset | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [worldOpen, setWorldOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [showStartMenu, setShowStartMenu] = useState(true);
  const [startHovered, setStartHovered] = useState(false);
  const [introMounted, setIntroMounted] = useState(impactLoaderDone);
  const [isTransitioning, setIsTransitioning] = useState(!impactLoaderDone);
  const activeTransitionRef = useRef<Promise<void> | null>(null);
  const skipImpactRef = useRef(state.skipImpactTransition ?? true);

  useEffect(() => {
    skipImpactRef.current = state.skipImpactTransition ?? true;
  }, [state.skipImpactTransition]);

  // The opening Impact Transition is mandatory and always leads into the start menu.
  useEffect(() => {
    if (impactLoaderDone) {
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
      if (tab === activeTab && !inLiveMatch) {
        if (tab === "PLAY" && playMode !== null) {
          setAuraOverride(null);
          setPlayMode(null);
        }
        return;
      }
      runImpactTransition(
        () => {
          setAuraOverride(null);
          setInLiveMatch(false);
          setActiveTab(tab);
          if (tab === "PLAY") {
            setPlayMode(null);
          }
        },
        undefined,
        inLiveMatch ? { force: true } : undefined
      );
    },
    [activeTab, playMode, inLiveMatch, runImpactTransition]
  );

  const selectPlayMode = useCallback(
    (mode: PlayMode | null) => {
      if (mode === playMode) return;
      setAuraOverride(null);
      setInLiveMatch(false);
      setActiveTab("PLAY");
      setPlayMode(mode);
      const pane = document.querySelector(".app-scroll-pane");
      if (pane) pane.scrollTop = 0;
    },
    [playMode]
  );

  useEffect(() => {
    setAudioEnabled(arenaAudio.isEnabled());
    setBgmEnabled(arenaAudio.isBgmEnabled());
    const unsubSfx = arenaAudio.subscribe(setAudioEnabled);
    const unsubBgm = arenaAudio.subscribeBgm(setBgmEnabled);
    return () => {
      unsubSfx();
      unsubBgm();
    };
  }, []);

  // Automatically switch BGM track across Start Menu -> Lobby -> Live 11v11 Match
  useEffect(() => {
    const track = showStartMenu ? "start" : inLiveMatch ? "match" : "lobby";
    arenaAudio.setBgmTrack(track);
  }, [showStartMenu, inLiveMatch]);

  // Scroll inner pane back to top when switching top-level tabs
  useEffect(() => {
    const pane = document.querySelector(".app-scroll-pane");
    if (pane) pane.scrollTop = 0;
  }, [activeTab]);

  // Only scroll to top when ENTERING a live match (preserve caller's scroll position on exit!)
  useEffect(() => {
    if (!inLiveMatch) return;
    const pane = document.querySelector(".app-scroll-pane");
    if (pane) pane.scrollTop = 0;
  }, [inLiveMatch]);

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

  const tabPreset: AuraShaderPreset = showStartMenu
    ? startHovered
      ? {
          ...HERO_AURA_PRESET,
          turbulence: 1.38,
          speed: 1.5,
          vortexStrength: 1.65,
          curlScale: 0.9,
          emberIntensity: 1.5,
        }
      : {
          ...HERO_AURA_PRESET,
          turbulence: 1.1,
          speed: 1.12,
          vortexStrength: 1.28,
          emberIntensity: 1.22,
        }
    : auraOverride ??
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
        : activeTab === "PLAY" && playMode === "INFINITY"
        ? {
            primaryColor: "#FF3B7F",
            secondaryColor: "#7C3AED",
            turbulence: 1.45,
            speed: 1.45,
            vortexStrength: 1.5,
            curlScale: 1.0,
            emberIntensity: 1.35,
          }
        : activeTab === "PLAY" && playMode === "STORY"
        ? {
            primaryColor: "#F5C451",
            secondaryColor: "#2979FF",
            turbulence: 1.25,
            speed: 1.2,
            vortexStrength: 1.3,
            curlScale: 0.92,
            emberIntensity: 1.2,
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

  const handleToggleBgm = () => {
    const next = arenaAudio.toggleBgm();
    setBgmEnabled(next);
  };

  const handleStart = () => {
    if (isTransitioning || authLoading) return;
    arenaAudio.ensureUnlocked();
    if (!isAuthenticated) {
      setAuthModalInitialMode("LOGIN");
      setAuthModalOpen(true);
      return;
    }
    runImpactTransition(
      () => setShowStartMenu(false),
      undefined,
      { force: true }
    );
  };

  const handleAuthSuccess = () => {
    setAuthModalOpen(false);
    arenaAudio.ensureUnlocked();
    runImpactTransition(
      () => setShowStartMenu(false),
      undefined,
      { force: true }
    );
  };

  const handleLogout = async () => {
    await syncNow();
    await logout();
    setSettingsOpen(false);
    setInLiveMatch(false);
    setAuraOverride(null);
    setShowStartMenu(true);
  };

  // If session expires or account gets banned while inside the game, return cleanly to Start Menu
  useEffect(() => {
    if (!authLoading && !isAuthenticated && !showStartMenu) {
      setInLiveMatch(false);
      setAuraOverride(null);
      setShowStartMenu(true);
    }
  }, [authLoading, isAuthenticated, showStartMenu]);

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

      {showStartMenu && (
        <StartMenu
          onStart={handleStart}
          onOpenSettings={() => setSettingsOpen(true)}
          locked={isTransitioning}
          settingsOpen={settingsOpen}
          authModalOpen={authModalOpen}
          accountBadge={
            isAuthenticated && profile
              ? {
                  accountNo: profile.accountNo,
                  displayName: profile.displayName,
                  isDev: isDevAccount,
                }
              : null
          }
          onSwitchAccount={() => {
            setAuthModalInitialMode("LOGIN");
            setAuthModalOpen(true);
          }}
          onLogout={() => void handleLogout()}
          bgmEnabled={bgmEnabled}
          onToggleBgm={handleToggleBgm}
          onStartHoverChange={setStartHovered}
        />
      )}

      {/* Persistent R3F WebGL Ego Aura (auto-paused during live matches & replaced by lightweight CSS aura on mobile) */}
      <ArenaAuraCanvas
        preset={tabPreset}
        paused={inLiveMatch}
        opacity={
          showStartMenu
            ? startHovered
              ? 0.76
              : 0.56
            : auraOverride
            ? 0.72
            : 0.34
        }
      />

      {/* Mobile Landscape-Only Guard (blocks portrait on mobile/touch & requests landscape lock) */}
      <LandscapeGuard />

      {/* Subtle Halftone Film Texture */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 halftone-overlay opacity-20"
      />

      {/* Top Navigation HUD (hidden inside live 11v11 matches so it never blocks the pitch or scoreboard) */}
      {!showStartMenu && !inLiveMatch && (
        <NavigationHud
          activeTab={activeTab}
          onSelectTab={navigateToTab}
          onOpenProfile={() => setProfileOpen(true)}
          onOpenWorld={() => setWorldOpen(true)}
          accentColor={tabPreset.primaryColor}
        />
      )}

      {/* Slim Dev Mode Strip (visible ONLY for DEV accounts when DEV: ON and outside a live match) */}
      {!showStartMenu && isDevAccount && devMode && !inLiveMatch && (
        <div className="relative z-30 shrink-0 border-b border-emerald-400/40 bg-emerald-950/80 backdrop-blur-sm px-3 md:px-8 py-2 safe-x">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em]">
            <span className="text-emerald-300 font-bold">
              ● DEV MODE ACTIVE — ∞ EGO GEMS // OWNED {ownedCollectibleCount}/{COLLECTIBLE_CARDS.length}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin"
                className="min-h-[36px] sm:min-h-0 inline-flex items-center px-3 py-1 border border-ego-cyan/60 text-ego-cyan font-bold hover:bg-ego-cyan/15 transition-colors"
              >
                ACCOUNT ADMIN PLATFORM
              </Link>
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
      {!showStartMenu && (
      <div className={`app-scroll-pane relative flex-1 min-h-0 flex flex-col safe-x ${inLiveMatch ? "safe-top" : ""}`}>
        <main key={`${activeTab}-${playMode ?? "hub"}`} className={`relative flex-1 ${inLiveMatch ? "pb-0" : "pb-8"}`}>
          {activeTab === "PLAY" && playMode === null && (
            <PlayHubView onSelectMode={selectPlayMode} />
          )}
          {activeTab === "PLAY" && playMode !== null && !inLiveMatch && (
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 pt-4 -mb-2 flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
              <button
                type="button"
                onClick={() => selectPlayMode(null)}
                className="min-h-[34px] px-3 py-1 border border-manga-white/25 bg-pitch/85 text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan transition-colors"
              >
                &larr; MODES
              </button>
              <button
                type="button"
                onClick={() => selectPlayMode("MATCH")}
                className={`manga-cut-badge min-h-[34px] px-3.5 py-1 border transition-colors ${
                  playMode === "MATCH"
                    ? "border-ego-cyan bg-ego-cyan text-pitch"
                    : "border-manga-white/20 bg-pitch/80 text-manga-white/70 hover:border-ego-cyan hover:text-ego-cyan"
                }`}
              >
                11v11 MATCH
              </button>
              <button
                type="button"
                onClick={() => selectPlayMode("STORY")}
                className={`manga-cut-badge min-h-[34px] px-3.5 py-1 border transition-colors ${
                  playMode === "STORY"
                    ? "border-amber-400 bg-amber-400 text-pitch"
                    : "border-manga-white/20 bg-pitch/80 text-manga-white/70 hover:border-amber-400 hover:text-amber-300"
                }`}
              >
                STORY MODE
              </button>
              <button
                type="button"
                onClick={() => selectPlayMode("INFINITY")}
                className={`manga-cut-badge min-h-[34px] px-3.5 py-1 border transition-colors ${
                  playMode === "INFINITY"
                    ? "border-pink-400 bg-pink-400 text-pitch"
                    : "border-manga-white/20 bg-pitch/80 text-manga-white/70 hover:border-pink-400 hover:text-pink-300"
                }`}
              >
                INFINITY TOWER
              </button>
            </div>
          )}
          {activeTab === "PLAY" && playMode === "MATCH" && (
            <MatchArena
              onAuraOverride={setAuraOverride}
              onAudioChange={setAudioEnabled}
              onMatchActiveChange={setInLiveMatch}
              onGoToSquad={() => navigateToTab("SQUAD")}
              onGoToScout={() => navigateToTab("SCOUT")}
              onRunImpactTransition={runImpactTransition}
            />
          )}
          {activeTab === "PLAY" && playMode === "STORY" && (
            <StoryModeView
              onAuraOverride={setAuraOverride}
              onAudioChange={setAudioEnabled}
              onMatchActiveChange={setInLiveMatch}
              onGoToSquad={() => navigateToTab("SQUAD")}
              onGoToScout={() => navigateToTab("SCOUT")}
              onRunImpactTransition={runImpactTransition}
            />
          )}
          {activeTab === "PLAY" && playMode === "INFINITY" && (
            <InfinityTowerView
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

        {/* Footer (DEV controls strictly hidden for non-DEV accounts) */}
        {!inLiveMatch && (
        <footer className="relative z-10 shrink-0 border-t border-ego-cyan/25 bg-[#050a14]/90 backdrop-blur-sm px-4 md:px-14 pt-4 safe-bottom">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] tracking-[0.16em] uppercase text-manga-white/45">
            <span>
              BLUE LOCK // EGO ARENA — MULTIPLAYER EDITION
              {profile ? ` // ${profile.accountNo}` : ""}
            </span>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              {isDevAccount && (
                <>
                  <Link
                    href="/admin"
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center px-1 text-ego-cyan/85 hover:text-ego-cyan transition-colors"
                  >
                    ADMIN PLATFORM
                  </Link>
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
                </>
              )}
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
                className="min-h-[44px] sm:min-h-0 px-1 text-manga-white/40 hover:text-rose-400 transition-colors"
              >
                RESET SAVE DATA
              </button>
            </div>
          </div>
        </footer>
        )}
      </div>
      )}

      {/* Account Login / Register Modal (triggered when clicking START while logged out) */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        initialMode={authModalInitialMode}
      />

      {/* Account Profile Panel Modal */}
      <ProfilePanel
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        bgmEnabled={bgmEnabled}
        onToggleBgm={handleToggleBgm}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenWorld={() => setWorldOpen(true)}
        onGoToSquad={() => navigateToTab("SQUAD")}
        onGoToBag={() => navigateToTab("BAG")}
      />

      {/* World Panel Modal (Browse & Inspect Other Accounts) */}
      <WorldPanel
        open={worldOpen}
        onClose={() => setWorldOpen(false)}
        onOpenMyProfile={() => setProfileOpen(true)}
      />

      {/* User Settings Panel Modal */}
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        bgmEnabled={bgmEnabled}
        onToggleBgm={handleToggleBgm}
        onOpenProfile={() => setProfileOpen(true)}
        onLogout={() => void handleLogout()}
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
    <AuthProvider>
      <GameProvider>
        <EgoArenaShell />
      </GameProvider>
    </AuthProvider>
  );
}
