"use client";

import React, { useEffect } from "react";

/**
 * Enforces Landscape-Only mode on mobile devices:
 * 1. Requests Screen Orientation Lock ("landscape") on browsers/PWAs that support it (e.g., Android Chrome).
 * 2. On iOS Safari / standalone iPhone PWA (where Apple blocks programmatic orientation lock),
 *    CSS `.portrait-lock-overlay` automatically displays a full-screen "ROTATE TO LANDSCAPE" screen
 *    whenever a mobile/touch screen is held in portrait orientation.
 */
export default function LandscapeGuard() {
  useEffect(() => {
    const tryLockLandscape = () => {
      try {
        const orientation = window.screen?.orientation as
          | (ScreenOrientation & { lock?: (mode: string) => Promise<void> })
          | undefined;
        if (orientation && typeof orientation.lock === "function") {
          orientation.lock("landscape").catch(() => {
            // Silently ignored on iOS Safari or non-fullscreen desktop browsers
          });
        }
      } catch {
        // Ignore unsupported orientation lock
      }
    };

    tryLockLandscape();

    // Some mobile browsers only allow orientation.lock() after a user gesture
    const onFirstGesture = () => {
      tryLockLandscape();
      window.removeEventListener("pointerdown", onFirstGesture);
    };
    window.addEventListener("pointerdown", onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
    };
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rotate device to landscape mode"
      className="portrait-lock-overlay fixed inset-0 z-[9999] bg-pitch/98 backdrop-blur-md flex-col items-center justify-center p-6 text-center select-none safe-top safe-bottom safe-x"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 speed-lines-bg opacity-45"
      />

      <div className="relative z-10 max-w-xs w-full border-2 border-ego-cyan/70 bg-pitch/95 px-6 py-8 shadow-[0_0_60px_rgba(0,209,255,0.28)] space-y-5">
        {/* Animated Rotate-to-Landscape Phone Icon */}
        <div className="mx-auto w-24 h-24 flex items-center justify-center relative">
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-full border border-ego-cyan/25"
          />
          <svg
            viewBox="0 0 80 80"
            className="w-20 h-20 text-ego-cyan animate-phone-rotate"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="24"
              y="12"
              width="32"
              height="56"
              rx="6"
              stroke="currentColor"
              strokeWidth="3"
              fill="rgba(0, 209, 255, 0.1)"
            />
            <line
              x1="34"
              y1="18"
              x2="46"
              y2="18"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="40" cy="61" r="2.2" fill="currentColor" />
            <polygon
              points="40,30 47,36 44,44 36,44 33,36"
              fill="#00D1FF"
              opacity="0.85"
            />
          </svg>
        </div>

        <div className="space-y-1.5">
          <div className="inline-block manga-cut-badge bg-ego-cyan text-pitch font-mono text-[10px] font-black tracking-[0.22em] uppercase px-3 py-1">
            LANDSCAPE MODE ONLY
          </div>
          <h2 className="font-impact text-4xl font-black uppercase tracking-wide text-manga-white pt-1">
            ROTATE YOUR PHONE
          </h2>
          <p className="font-mono text-xs leading-relaxed text-manga-white/70">
            Turn your device sideways to play{" "}
            <span className="text-ego-cyan font-bold">BLUE LOCK // EGO ARENA</span>{" "}
            in full widescreen tactical view.
          </p>
        </div>

        <div className="pt-2 border-t border-manga-white/15 font-mono text-[10px] tracking-[0.18em] text-manga-white/45 uppercase">
          UNLOCK ORIENTATION LOCK IF NEEDED
        </div>
      </div>
    </div>
  );
}
