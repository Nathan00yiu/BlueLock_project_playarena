"use client";

import React, { useEffect, useRef, useState } from "react";
import { withBasePath } from "@/lib/assetPath";

interface StartMenuProps {
  onStart: () => void;
  onOpenSettings: () => void;
  locked: boolean;
  settingsOpen?: boolean;
  authModalOpen?: boolean;
  accountBadge?: {
    accountNo: string;
    displayName: string;
    isDev: boolean;
  } | null;
  onSwitchAccount?: () => void;
  onLogout?: () => void;
  bgmEnabled?: boolean;
  onToggleBgm?: () => void;
  onStartHoverChange?: (hovered: boolean) => void;
}

export default function StartMenu({
  onStart,
  onOpenSettings,
  locked,
  settingsOpen = false,
  authModalOpen = false,
  accountBadge = null,
  onSwitchAccount,
  onLogout,
  bgmEnabled = true,
  onToggleBgm,
  onStartHoverChange,
}: StartMenuProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(!locked);
  const [startHovered, setStartHovered] = useState(false);

  // Trigger the kinetic entrance choreography right as the opening Impact Loader clears.
  useEffect(() => {
    if (!locked) {
      setRevealed(true);
    }
  }, [locked]);

  // Reset hover aura surge if the menu locks or unmounts.
  useEffect(() => {
    if (locked && startHovered) {
      setStartHovered(false);
      onStartHoverChange?.(false);
    }
  }, [locked, startHovered, onStartHoverChange]);

  useEffect(() => {
    return () => {
      onStartHoverChange?.(false);
    };
  }, [onStartHoverChange]);

  // Allow pressing Enter to kick off (while respecting focus on buttons like Settings).
  useEffect(() => {
    if (locked || settingsOpen || authModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.repeat) return;
      const active = document.activeElement;
      if (
        active &&
        (active.tagName === "BUTTON" ||
          active.tagName === "A" ||
          active.tagName === "INPUT" ||
          active.tagName === "SELECT" ||
          active.tagName === "TEXTAREA")
      ) {
        return;
      }
      e.preventDefault();
      onStart();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [locked, settingsOpen, authModalOpen, onStart]);

  // Subtle GPU-accelerated pointer parallax (zero React re-renders, disabled on touch/reduced-motion).
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const coarsePointer = window.matchMedia("(hover: none)").matches;
    if (reducedMotion || coarsePointer) return;

    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let rafId = 0;

    const step = () => {
      currentX += (targetX - currentX) * 0.1;
      currentY += (targetY - currentY) * 0.1;
      el.style.setProperty("--px", currentX.toFixed(4));
      el.style.setProperty("--py", currentY.toFixed(4));

      if (
        Math.abs(targetX - currentX) > 0.001 ||
        Math.abs(targetY - currentY) > 0.001
      ) {
        rafId = window.requestAnimationFrame(step);
      } else {
        rafId = 0;
      }
    };

    const schedule = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      targetX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
      targetY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
      schedule();
    };

    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
      schedule();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleStartHighlight = (active: boolean) => {
    setStartHovered(active);
    onStartHoverChange?.(active);
  };

  return (
    <div
      ref={stageRef}
      className="start-menu-stage fixed inset-0 z-40 flex items-center justify-center overflow-hidden select-none safe-top safe-bottom safe-x"
      aria-label="Blue Lock Arena start menu"
    >
      {/* Translucent Radial Vignette — lets the live WebGL Ego Aura shine through behind the emblem */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 68% 64% at 50% 48%, rgba(5, 5, 7, 0.24) 0%, rgba(5, 5, 7, 0.72) 56%, rgba(5, 5, 7, 0.96) 100%)",
        }}
      />

      {/* Perimeter Manga Speed Lines (masked away from center so typography stays razor-sharp) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 speed-lines-bg opacity-55"
        style={{
          maskImage:
            "radial-gradient(circle at 50% 50%, transparent 28%, black 82%)",
          WebkitMaskImage:
            "radial-gradient(circle at 50% 50%, transparent 28%, black 82%)",
        }}
      />

      {/* Fine Manga Halftone Grain */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 halftone-overlay opacity-25"
      />

      {/* Breathing Ego Core Halo */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-[48%] h-[min(78vmin,640px)] w-[min(78vmin,640px)] -translate-x-1/2 -translate-y-1/2 transition-transform duration-500 ease-out ${
          startHovered ? "scale-110" : "scale-100"
        }`}
      >
        <div
          className="h-full w-full rounded-full animate-start-core-glow"
          style={{
            background: startHovered
              ? "radial-gradient(circle, rgba(0, 209, 255, 0.32) 0%, rgba(0, 102, 255, 0.14) 40%, transparent 72%)"
              : "radial-gradient(circle, rgba(0, 209, 255, 0.20) 0%, rgba(0, 102, 255, 0.08) 42%, transparent 70%)",
          }}
        />
      </div>

      {/* Parallax Emblem & Metavision Reticle Stage */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[min(78vmin,660px)] w-[min(78vmin,660px)] will-change-transform"
        style={{
          transform:
            "translate3d(calc(-50% + var(--px, 0) * -14px), calc(-50% + var(--py, 0) * -14px), 0)",
        }}
      >
        {/* Expanding Ego Energy Pulse Rings */}
        {revealed && (
          <>
            <svg
              viewBox="0 0 200 200"
              className="absolute inset-0 h-full w-full animate-start-pulse-wave"
              fill="none"
            >
              <polygon
                points="100,14 182,74 150,170 50,170 18,74"
                stroke="#00D1FF"
                strokeWidth="0.9"
                opacity="0.55"
              />
            </svg>
            <svg
              viewBox="0 0 200 200"
              className="absolute inset-0 h-full w-full animate-start-pulse-wave-delayed"
              fill="none"
            >
              <polygon
                points="100,14 182,74 150,170 50,170 18,74"
                stroke="#0066FF"
                strokeWidth="0.8"
                opacity="0.45"
              />
            </svg>
          </>
        )}

        {/* Outer Clockwise Rotating Tactical HUD Ring */}
        <svg
          viewBox="0 0 240 240"
          className={`absolute inset-0 h-full w-full transition-opacity duration-500 animate-start-ring-cw ${
            startHovered ? "opacity-55" : "opacity-30"
          }`}
          fill="none"
        >
          <circle
            cx="120"
            cy="120"
            r="108"
            stroke="#00D1FF"
            strokeWidth="0.65"
            strokeDasharray="3 7"
          />
          <circle
            cx="120"
            cy="120"
            r="96"
            stroke="#F5F5F5"
            strokeWidth="0.5"
            strokeDasharray="24 18 6 18"
            opacity="0.55"
          />
          <line x1="120" y1="4" x2="120" y2="18" stroke="#00D1FF" strokeWidth="1.2" />
          <line x1="120" y1="222" x2="120" y2="236" stroke="#00D1FF" strokeWidth="1.2" />
          <line x1="4" y1="120" x2="18" y2="120" stroke="#00D1FF" strokeWidth="1.2" />
          <line x1="222" y1="120" x2="236" y2="120" stroke="#00D1FF" strokeWidth="1.2" />
        </svg>

        {/* Inner Counter-Rotating Metavision Pentagon Reticle (tightens on START hover) */}
        <div
          className={`absolute inset-[8%] transition-transform duration-500 ease-out ${
            startHovered ? "scale-[0.94]" : "scale-100"
          }`}
        >
          <svg
            viewBox="0 0 200 200"
            className={`h-full w-full transition-opacity duration-500 animate-start-ring-ccw ${
              startHovered ? "opacity-65" : "opacity-25"
            }`}
            fill="none"
          >
            <polygon
              points="100,14 182,74 150,170 50,170 18,74"
              stroke="#00D1FF"
              strokeWidth="0.85"
              strokeDasharray="10 6"
            />
            <circle cx="100" cy="14" r="2.2" fill="#00D1FF" />
            <circle cx="182" cy="74" r="2.2" fill="#00D1FF" />
            <circle cx="150" cy="170" r="2.2" fill="#00D1FF" />
            <circle cx="50" cy="170" r="2.2" fill="#00D1FF" />
            <circle cx="18" cy="74" r="2.2" fill="#00D1FF" />
          </svg>
        </div>

        {/* Iconic Blue Lock Pentagon Emblem */}
        <div
          className={`absolute inset-[5%] transition-transform duration-500 ease-out ${
            startHovered ? "scale-[1.045]" : "scale-100"
          }`}
        >
          <img
            src={withBasePath("/bluelock-arena-mark-transparent.png")}
            alt=""
            className={`h-full w-full object-contain transition-[filter,opacity] duration-500 ${
              revealed ? "animate-start-emblem" : "opacity-0"
            }`}
            style={
              startHovered
                ? {
                    filter:
                      "brightness(1.22) drop-shadow(0 0 34px rgba(0, 209, 255, 0.62))",
                  }
                : undefined
            }
          />
        </div>
      </div>

      {/* Reveal Diagonal Kinetic Energy Slash (echoes Impact Loader blade angle) */}
      {revealed && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-[-15%] top-[51%] h-[2px] w-[130%] animate-start-slash"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, rgba(0,209,255,0.2) 18%, #00D1FF 50%, rgba(245,245,245,0.95) 56%, rgba(0,209,255,0.2) 82%, transparent 100%)",
            boxShadow:
              "0 0 22px rgba(0, 209, 255, 0.9), 0 0 54px rgba(0, 102, 255, 0.55)",
          }}
        />
      )}

      {/* Minimalist Architectural Corner HUD Frame (respects iPhone notch & home indicator safe areas) */}
      <div
        className={`pointer-events-none absolute inset-0 z-20 ${
          revealed ? "animate-start-hud" : "opacity-0"
        }`}
        style={{
          paddingTop: "max(0.75rem, env(safe-area-inset-top, 0px))",
          paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
          paddingLeft: "max(0.75rem, env(safe-area-inset-left, 0px))",
          paddingRight: "max(0.75rem, env(safe-area-inset-right, 0px))",
        }}
      >
        <div className="relative h-full w-full sm:p-3">
        {/* Top-Left Bracket & Project Tag */}
        <div aria-hidden="true" className="absolute left-0 top-0 flex items-start gap-2.5">
          <span className="h-5 w-5 border-l-2 border-t-2 border-ego-cyan/55" />
          <div className="start-menu-hud-meta flex items-center gap-2 pt-0.5 font-mono text-[10px] uppercase tracking-[0.26em] text-manga-white/55">
            <span className="inline-block h-1.5 w-1.5 bg-ego-cyan shadow-[0_0_8px_#00D1FF]" />
            <span>PROJECT // BLUE LOCK</span>
          </div>
        </div>

        {/* Top-Right Bracket & Arena Spec */}
        <div aria-hidden="true" className="absolute right-0 top-0 flex items-start gap-2.5">
          <span className="start-menu-hud-meta pt-0.5 font-mono text-[10px] uppercase tracking-[0.26em] text-manga-white/45">
            11v11 // EGO FIELD
          </span>
          <span className="h-5 w-5 border-r-2 border-t-2 border-ego-cyan/55" />
        </div>

        {/* Bottom-Left Bracket & Live Lock Status */}
        <div aria-hidden="true" className="absolute bottom-0 left-0 flex items-end gap-2.5">
          <span className="h-5 w-5 border-b-2 border-l-2 border-manga-white/25" />
          <span
            className={`start-menu-hud-meta pb-0.5 font-mono text-[10px] uppercase tracking-[0.26em] transition-colors duration-300 ${
              startHovered ? "text-ego-cyan" : "text-manga-white/40"
            }`}
          >
            {startHovered ? "EGO LOCK // ENGAGED" : "SYSTEM // STANDBY"}
          </span>
        </div>

        {/* Bottom-Right Bracket & Subtle BGM Toggle */}
        <div className="absolute bottom-0 right-0 flex items-end gap-2.5">
          {onToggleBgm ? (
            <button
              type="button"
              onClick={onToggleBgm}
              disabled={locked}
              aria-pressed={bgmEnabled}
              title={bgmEnabled ? "Mute Background Music" : "Enable Background Music"}
              className={`pointer-events-auto mb-0.5 flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.2em] backdrop-blur-sm transition-colors ${
                bgmEnabled
                  ? "border-ego-cyan/55 bg-ego-cyan/10 text-ego-cyan hover:border-ego-cyan hover:bg-ego-cyan/20"
                  : "border-manga-white/20 bg-pitch/70 text-manga-white/50 hover:border-manga-white/45 hover:text-manga-white"
              }`}
            >
              <span
                aria-hidden="true"
                className={`inline-block h-1.5 w-1.5 rounded-full ${
                  bgmEnabled
                    ? "bg-ego-cyan shadow-[0_0_8px_#00D1FF] animate-pulse"
                    : "bg-manga-white/35"
                }`}
              />
              <span>{bgmEnabled ? "BGM: ON" : "BGM: OFF"}</span>
            </button>
          ) : (
            <span className="start-menu-hud-meta pb-0.5 font-mono text-[10px] uppercase tracking-[0.26em] text-manga-white/40">
              EGO ARENA
            </span>
          )}
          <span className="h-5 w-5 border-b-2 border-r-2 border-manga-white/25" />
        </div>
        </div>
      </div>

      {/* Main Centered Content Column (subtle opposite parallax depth) */}
      <div
        className="relative z-10 flex w-full max-w-2xl flex-col items-center px-6 text-center will-change-transform"
        style={{
          transform:
            "translate3d(calc(var(--px, 0) * 5px), calc(var(--py, 0) * 5px), 0)",
        }}
      >
        {/* Eyebrow Crest */}
        <div
          className={`start-menu-eyebrow mb-3.5 flex items-center gap-3 ${
            revealed ? "animate-start-eyebrow" : "opacity-0"
          }`}
        >
          <span
            aria-hidden="true"
            className="h-px w-8 sm:w-12 bg-gradient-to-r from-transparent to-ego-cyan/80"
          />
          <span className="flex items-center gap-2 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.32em] text-ego-cyan/90">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 bg-ego-cyan shadow-[0_0_10px_#00D1FF]"
              style={{
                clipPath:
                  "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
              }}
            />
            EGOIST FOOTBALL
          </span>
          <span
            aria-hidden="true"
            className="h-px w-8 sm:w-12 bg-gradient-to-l from-transparent to-ego-cyan/80"
          />
        </div>

        {/* Iconic Hero Title */}
        <h1 className="start-menu-title font-impact text-[clamp(3.4rem,10.5vw,7.75rem)] font-black uppercase leading-[0.83] tracking-[-0.035em]">
          <span
            className={`block text-manga-white [text-shadow:0_8px_0_rgba(0,209,255,0.22),0_18px_36px_rgba(0,0,0,0.65)] ${
              revealed ? "animate-start-title-top" : "opacity-0"
            }`}
          >
            Blue Lock
          </span>
          <span
            className={`relative block ${
              revealed ? "animate-start-title-bottom" : "opacity-0"
            }`}
          >
            {/* Hard manga depth offset behind sweeping gradient text */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 translate-y-[6px] text-ego-blue/35 blur-[1px]"
            >
              Arena
            </span>
            <span className="start-arena-text relative inline-block">
              Arena
            </span>
          </span>
        </h1>

        {/* Tapered Kinetic Divider */}
        <div
          aria-hidden="true"
          className={`start-menu-divider mt-5 mb-7 flex w-full max-w-[260px] items-center justify-center gap-2.5 ${
            revealed ? "animate-start-divider" : "opacity-0"
          }`}
        >
          <span className="h-px flex-1 bg-gradient-to-r from-transparent via-ego-cyan/60 to-ego-cyan" />
          <span
            className={`h-2 w-2 transition-all duration-300 ${
              startHovered
                ? "scale-125 bg-manga-white shadow-[0_0_14px_#00D1FF]"
                : "bg-ego-cyan shadow-[0_0_10px_#00D1FF]"
            }`}
            style={{
              clipPath:
                "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
            }}
          />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent via-ego-cyan/60 to-ego-cyan" />
        </div>

        {/* Focused Action Stack: START + SETTINGS */}
        <div className="start-menu-actions flex w-full max-w-[296px] flex-col gap-3.5">
          {/* Primary CTA: START */}
          <div
            className={`relative ${
              revealed ? "animate-start-btn-1" : "opacity-0"
            }`}
          >
            {/* Offset kinetic accent frame behind button */}
            <div
              aria-hidden="true"
              className={`manga-cut-badge pointer-events-none absolute inset-0 transition-transform duration-300 ${
                startHovered
                  ? "translate-x-[5px] translate-y-[5px] bg-ego-cyan/45"
                  : "translate-x-[3px] translate-y-[3px] bg-ego-cyan/25"
              }`}
            />
            <button
              type="button"
              onClick={onStart}
              disabled={locked}
              onMouseEnter={() => handleStartHighlight(true)}
              onMouseLeave={() => handleStartHighlight(false)}
              onFocus={() => handleStartHighlight(true)}
              onBlur={() => handleStartHighlight(false)}
              className="start-menu-btn-primary group relative manga-cut-badge flex min-h-[60px] w-full items-center justify-center overflow-hidden bg-gradient-to-r from-[#00C2FF] via-ego-cyan to-[#45E6FF] px-6 py-3 font-impact text-[1.7rem] font-black uppercase tracking-[0.14em] text-pitch shadow-[0_0_32px_rgba(0,209,255,0.42)] transition-all duration-200 hover:-translate-y-0.5 hover:from-manga-white hover:via-manga-white hover:to-[#E2FAFF] hover:shadow-[0_0_46px_rgba(0,209,255,0.78)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-manga-white focus-visible:ring-offset-2 focus-visible:ring-offset-pitch active:translate-y-0 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {/* Diagonal Light Sheen */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent animate-start-sheen"
              />
              {/* Subtle left strike bar */}
              <span
                aria-hidden="true"
                className="mr-3 h-4 w-1 -skew-x-12 bg-pitch/45 transition-all duration-200 group-hover:w-1.5 group-hover:bg-ego-blue"
              />
              <span className="relative">Start</span>
              {/* Kinetic double chevron */}
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="start-chevron-run relative ml-2.5 h-5 w-5 text-pitch/80 transition-colors duration-200 group-hover:text-ego-blue"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="square"
                strokeLinejoin="miter"
              >
                <polyline points="5,5 10,10 5,15" />
                <polyline points="11,5 16,10 11,15" />
              </svg>
            </button>
          </div>

          {/* Secondary CTA: SETTINGS (nested manga-cut-badge gives a crisp border along diagonal chamfers too) */}
          <div className={revealed ? "animate-start-btn-2" : "opacity-0"}>
            <button
              type="button"
              onClick={onOpenSettings}
              disabled={locked}
              className="group relative block w-full manga-cut-badge bg-manga-white/30 p-[1.5px] transition-all duration-200 hover:-translate-y-0.5 hover:bg-ego-cyan hover:shadow-[0_0_24px_rgba(0,209,255,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ego-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-pitch active:translate-y-0 active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="start-menu-btn-secondary relative manga-cut-badge flex min-h-[48px] w-full items-center justify-center gap-2.5 overflow-hidden bg-pitch/90 px-6 py-3 font-mono text-[13px] font-bold uppercase tracking-[0.24em] text-manga-white/90 backdrop-blur-md transition-colors duration-200 group-hover:text-ego-cyan">
                {/* Diagonal hover wash */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 origin-left scale-x-0 bg-gradient-to-r from-ego-cyan/18 via-ego-cyan/10 to-transparent transition-transform duration-300 ease-out group-hover:scale-x-100"
                />
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="relative h-4 w-4 text-manga-white/65 transition-all duration-300 group-hover:rotate-45 group-hover:text-ego-cyan"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                </svg>
                <span className="relative">Settings</span>
              </span>
            </button>
          </div>
        </div>

        {/* Signed-in Account Status Chip OR Press-Enter Prompt */}
        {accountBadge ? (
          <div
            className={`mt-6 flex flex-wrap items-center justify-center gap-2 border border-ego-cyan/40 bg-pitch/85 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.18em] backdrop-blur-md ${
              revealed ? "animate-start-hint" : "opacity-0"
            }`}
          >
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399]" />
            <span className="text-manga-white/60">ACCOUNT:</span>
            <span className="font-bold text-ego-cyan">{accountBadge.accountNo}</span>
            {accountBadge.isDev && (
              <span className="px-1.5 py-0.5 bg-emerald-400 text-pitch font-bold text-[9px] tracking-[0.14em]">
                DEV
              </span>
            )}
            {onSwitchAccount && (
              <button
                type="button"
                onClick={onSwitchAccount}
                className="ml-1 border-l border-manga-white/20 pl-2 text-manga-white/70 hover:text-ego-cyan transition-colors"
              >
                SWITCH
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="text-manga-white/50 hover:text-rose-400 transition-colors"
              >
                LOGOUT
              </button>
            )}
          </div>
        ) : (
          <p
            className={`start-menu-hint mt-7 font-mono text-[10px] uppercase tracking-[0.3em] text-manga-white/45 ${
              revealed ? "animate-start-hint" : "opacity-0"
            }`}
          >
            Click Start to Login or Register
          </p>
        )}
      </div>
    </div>
  );
}
