"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RARITY_META, type AuraShaderPreset } from "@/data/characters";
import type { ScoutPullResult } from "@/engine/gacha";
import type { PullHistoryEntry } from "@/store/gameStore";
import { arenaAudio } from "@/lib/audio";
import CardPreviewModal from "./CardPreviewModal";
import FifaCard from "./FifaCard";

interface BlueLockManPullModalProps {
  pullResult: ScoutPullResult;
  entries: PullHistoryEntry[];
  onClose: () => void;
  onAuraOverride?: (preset: AuraShaderPreset | null) => void;
  onPullTenMore?: () => void;
  canPullTenMore?: boolean;
  tenPullCostLabel?: string;
}

type PullStage = "AIM" | "STRIKE" | "FAKEOUT" | "OUTCOME" | "REVEAL";

/**
 * Custom wireframe SVG rendering of BLUE LOCK MAN inspired by references/blue-lock-man-reference.jpg:
 * - 195cm cross-hatched holographic mesh silhouette
 * - Blue Lock pentagon emblem on face mask
 * - Neck collar & chain + ankle shackle
 * - Poses: IDLE (ready), ACTIVE (diving parry), DEFENSIVE (spread-eagle block), SHATTER (SSR jackpot!)
 */
function BlueLockManSvg({
  pose,
  glowColor,
}: {
  pose: "IDLE" | "ACTIVE" | "DEFENSIVE" | "SHATTER";
  glowColor: string;
}) {
  const poseClass =
    pose === "SHATTER"
      ? "animate-hologram-shatter"
      : pose === "ACTIVE"
      ? "-translate-x-10 -translate-y-3 -rotate-12 scale-105 transition-transform duration-300"
      : pose === "DEFENSIVE"
      ? "scale-110 transition-transform duration-300"
      : "transition-transform duration-300";

  return (
    <svg
      viewBox="0 0 220 220"
      className={`blm-keeper-svg w-48 h-48 md:w-60 md:h-60 ${poseClass}`}
      style={{ filter: `drop-shadow(0 0 18px ${glowColor}88)` }}
      aria-label="Blue Lock Man Holographic AI Goalkeeper"
    >
      <defs>
        <pattern
          id="blm-wireframe"
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 7 0 L 0 0 0 7"
            fill="none"
            stroke={glowColor}
            strokeWidth="0.9"
            strokeOpacity="0.82"
          />
        </pattern>
      </defs>

      {/* Sensor telemetry rings behind Blue Lock Man */}
      <circle
        cx="110"
        cy="108"
        r="86"
        fill="none"
        stroke={glowColor}
        strokeWidth="1"
        strokeDasharray="6 6"
        opacity="0.4"
      />
      <circle
        cx="110"
        cy="108"
        r="64"
        fill="none"
        stroke={glowColor}
        strokeWidth="0.8"
        opacity="0.3"
      />

      {/* Left Arm */}
      {pose === "ACTIVE" ? (
        <path
          d="M84 74 L30 34 L42 22 L92 64 Z"
          fill="url(#blm-wireframe)"
          stroke={glowColor}
          strokeWidth="1.8"
        />
      ) : pose === "DEFENSIVE" ? (
        <path
          d="M84 74 L22 92 L28 106 L88 88 Z"
          fill="url(#blm-wireframe)"
          stroke={glowColor}
          strokeWidth="1.8"
        />
      ) : (
        <path
          d="M84 74 L48 110 L58 122 L90 88 Z"
          fill="url(#blm-wireframe)"
          stroke={glowColor}
          strokeWidth="1.8"
        />
      )}

      {/* Right Arm */}
      {pose === "ACTIVE" ? (
        <path
          d="M136 74 L182 54 L188 68 L138 88 Z"
          fill="url(#blm-wireframe)"
          stroke={glowColor}
          strokeWidth="1.8"
        />
      ) : pose === "DEFENSIVE" ? (
        <path
          d="M136 74 L198 92 L192 106 L132 88 Z"
          fill="url(#blm-wireframe)"
          stroke={glowColor}
          strokeWidth="1.8"
        />
      ) : (
        <path
          d="M136 74 L172 110 L162 122 L130 88 Z"
          fill="url(#blm-wireframe)"
          stroke={glowColor}
          strokeWidth="1.8"
        />
      )}

      {/* Torso */}
      <path
        d="M84 68 L136 68 L128 138 L92 138 Z"
        fill="url(#blm-wireframe)"
        stroke={glowColor}
        strokeWidth="2"
      />

      {/* Legs */}
      <path
        d="M93 138 L78 206 L94 206 L108 148 Z"
        fill="url(#blm-wireframe)"
        stroke={glowColor}
        strokeWidth="1.8"
      />
      <path
        d="M127 138 L142 206 L126 206 L112 148 Z"
        fill="url(#blm-wireframe)"
        stroke={glowColor}
        strokeWidth="1.8"
      />

      {/* Ankle Shackle & Chain (from reference) */}
      <rect
        x="74"
        y="192"
        width="22"
        height="7"
        rx="2"
        fill="#050507"
        stroke="#F5F5F5"
        strokeWidth="1.5"
      />
      <path
        d="M74 196 Q60 202 52 195"
        fill="none"
        stroke="#F5F5F5"
        strokeWidth="2"
        strokeDasharray="4 2"
      />

      {/* Head */}
      <ellipse
        cx="110"
        cy="42"
        rx="18"
        ry="22"
        fill="url(#blm-wireframe)"
        stroke={glowColor}
        strokeWidth="2"
      />

      {/* Blue Lock Pentagon Face Emblem */}
      <polygon
        points="110,29 120,37 116,49 104,49 100,37"
        fill={glowColor}
        fillOpacity="0.92"
      />

      {/* Collar & Chain */}
      <path
        d="M94 64 Q110 74 126 64"
        fill="none"
        stroke="#F5F5F5"
        strokeWidth="3"
      />
      <line
        x1="110"
        y1="70"
        x2="110"
        y2="92"
        stroke="#F5F5F5"
        strokeWidth="2"
        strokeDasharray="3 2"
      />

      {/* Goalkeeper Gloves */}
      <circle
        cx={pose === "ACTIVE" ? 33 : pose === "DEFENSIVE" ? 23 : 51}
        cy={pose === "ACTIVE" ? 28 : pose === "DEFENSIVE" ? 99 : 118}
        r="10"
        fill="#050507"
        stroke={glowColor}
        strokeWidth="2.2"
      />
      <circle
        cx={pose === "ACTIVE" ? 186 : pose === "DEFENSIVE" ? 197 : 169}
        cy={pose === "ACTIVE" ? 60 : pose === "DEFENSIVE" ? 99 : 118}
        r="10"
        fill="#050507"
        stroke={glowColor}
        strokeWidth="2.2"
      />
    </svg>
  );
}

export default function BlueLockManPullModal({
  pullResult,
  entries,
  onClose,
  onAuraOverride,
  onPullTenMore,
  canPullTenMore = false,
  tenPullCostLabel = "◆ 2,700 GEMS",
}: BlueLockManPullModalProps) {
  const [stage, setStage] = useState<PullStage>("AIM");
  const [inspectedCard, setInspectedCard] = useState<PullHistoryEntry["card"] | null>(
    null
  );
  const timersRef = useRef<number[]>([]);

  const outcome = pullResult.shotOutcome;
  const highestMeta = RARITY_META[pullResult.highestRarity];

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      onAuraOverride?.(null);
    };
  }, [clearTimers, onAuraOverride]);

  const handleSkip = useCallback(() => {
    clearTimers();
    setStage("REVEAL");
  }, [clearTimers]);

  // Escape key dismisses once on REVEAL (or skips animation first)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (stage !== "REVEAL") {
        handleSkip();
      } else {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stage, handleSkip, onClose]);

  const handleStrike = () => {
    if (stage !== "AIM") return;
    clearTimers();
    arenaAudio.ensureUnlocked();
    const isHighRarity =
      pullResult.highestRarity === "UR" || pullResult.highestRarity === "SSR";
    arenaAudio.playKick(isHighRarity ? "ult" : "power");
    setStage("STRIKE");

    if (pullResult.isFakeoutBreakthrough) {
      // Dramatic Fake-out: looks blocked -> shatters into UR / SSR Jackpot!
      const isUr = pullResult.highestRarity === "UR";
      schedule(() => {
        arenaAudio.playBlockClang();
        setStage("FAKEOUT");
      }, 520);

      schedule(() => {
        arenaAudio.playGachaOutcome(pullResult.highestRarity);
        onAuraOverride?.({
          primaryColor: isUr ? "#FF3B7F" : "#F5C451",
          secondaryColor: isUr ? "#F5C451" : "#00D1FF",
          turbulence: isUr ? 2.6 : 2.3,
          speed: isUr ? 2.4 : 2.2,
          vortexStrength: 2.1,
          curlScale: 1.45,
          emberIntensity: isUr ? 2.1 : 1.8,
        });
        setStage("OUTCOME");
      }, 1150);

      schedule(() => {
        setStage("REVEAL");
      }, 2450);
    } else {
      schedule(() => {
        arenaAudio.playGachaOutcome(pullResult.highestRarity);
        if (pullResult.highestRarity === "UR") {
          onAuraOverride?.({
            primaryColor: "#FF3B7F",
            secondaryColor: "#F5C451",
            turbulence: 2.6,
            speed: 2.4,
            vortexStrength: 2.2,
            curlScale: 1.5,
            emberIntensity: 2.1,
          });
        } else if (pullResult.highestRarity === "SSR") {
          onAuraOverride?.({
            primaryColor: "#F5C451",
            secondaryColor: "#00D1FF",
            turbulence: 2.3,
            speed: 2.2,
            vortexStrength: 2.0,
            curlScale: 1.4,
            emberIntensity: 1.8,
          });
        } else if (pullResult.highestRarity === "SR") {
          onAuraOverride?.({
            primaryColor: "#C084FC",
            secondaryColor: "#00D1FF",
            turbulence: 1.6,
            speed: 1.6,
            vortexStrength: 1.5,
            curlScale: 1.1,
            emberIntensity: 1.4,
          });
        }
        setStage("OUTCOME");
      }, 620);

      schedule(() => {
        setStage("REVEAL");
      }, 1900);
    }
  };

  const getBlmPose = (): "IDLE" | "ACTIVE" | "DEFENSIVE" | "SHATTER" => {
    if (stage === "AIM") return "IDLE";
    if (stage === "FAKEOUT") return "DEFENSIVE";
    if (stage === "STRIKE") return outcome === "blocked" ? "DEFENSIVE" : "ACTIVE";
    if (outcome === "super_goal") return "SHATTER";
    if (outcome === "goal") return "ACTIVE";
    if (outcome === "deflected") return "ACTIVE";
    return "DEFENSIVE";
  };

  const blmGlow =
    stage === "OUTCOME" && outcome === "super_goal"
      ? pullResult.highestRarity === "UR"
        ? "#FF3B7F"
        : "#F5C451"
      : stage === "OUTCOME" && outcome === "goal"
      ? "#C084FC"
      : stage === "OUTCOME" && outcome === "deflected"
      ? "#38BDF8"
      : "#00D1FF";

  const ballAnimClass =
    stage === "AIM"
      ? ""
      : stage === "FAKEOUT"
      ? "animate-ball-block"
      : outcome === "super_goal"
      ? "animate-ball-super"
      : outcome === "goal"
      ? "animate-ball-goal"
      : "animate-ball-block";

  const outcomeTitle =
    outcome === "super_goal"
      ? pullResult.highestRarity === "UR"
        ? "ULTRA SUPER GOAL!! // UR WORLD MASTER!!"
        : "SUPER GOAL!! // SSR JACKPOT!!"
      : outcome === "goal"
      ? "GOAL!! // SR CONFIRMED"
      : outcome === "deflected"
      ? "DEFLECTED BY BLUE LOCK MAN // R"
      : "BLOCKED BY BLUE LOCK MAN // N";

  const modalBody = (
    <div className="blm-modal-backdrop fixed inset-0 z-[80] bg-pitch/95 backdrop-blur-md flex flex-col items-center justify-start sm:justify-center p-2 sm:p-4 overflow-y-auto safe-top safe-bottom safe-x">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 halftone-overlay opacity-20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 speed-lines-bg opacity-55"
      />

      {/* STAGE 1-3: PENALTY-BOX SHOWDOWN VS BLUE LOCK MAN */}
      {stage !== "REVEAL" ? (
        <div
          className={`blm-stage-shell relative z-10 my-auto w-full max-w-3xl border border-manga-white/20 bg-pitch/90 overflow-hidden ${
            stage === "OUTCOME" && outcome === "super_goal"
              ? "animate-impact-shake border-amber-400 shadow-[0_0_60px_rgba(245,196,81,0.45)]"
              : stage === "OUTCOME" && outcome === "goal"
              ? "border-purple-400 shadow-[0_0_40px_rgba(192,132,252,0.35)]"
              : ""
          }`}
        >
          {/* Top Telemetry Strip + Always-Visible SKIP Button */}
          <div className="blm-topbar flex items-center justify-between gap-2 px-3 sm:px-5 py-2 sm:py-3 border-b border-manga-white/15 font-mono text-[10px] tracking-[0.18em] sm:tracking-[0.22em] uppercase">
            <span className="text-ego-cyan truncate">
              BLUE LOCK MAN // 195CM HOLOGRAM AI GK
            </span>
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <span className="hidden sm:inline landscape-hide-short text-manga-white/60">
                SCOUT x{entries.length} // SHOOT TO REVEAL
              </span>
              <button
                type="button"
                onClick={handleSkip}
                className="px-3 py-1 border border-manga-white/35 bg-pitch text-xs font-bold tracking-[0.18em] uppercase text-manga-white hover:border-ego-cyan hover:text-ego-cyan transition-colors"
              >
                SKIP &raquo;
              </button>
            </div>
          </div>

          {/* Penalty Box Canvas */}
          <div className="blm-stage-canvas relative h-[430px] md:h-[480px] flex flex-col items-center justify-between py-6 overflow-hidden">
            {/* Perspective Goalpost & Net */}
            <div className="blm-goal-box relative w-[84%] max-w-[540px] h-[230px] border-t-[6px] border-x-[6px] border-manga-white/85 bg-gradient-to-b from-ego-cyan/10 to-transparent flex items-end justify-center overflow-visible">
              {/* Net Mesh */}
              <div
                aria-hidden="true"
                className="absolute inset-0 opacity-25"
                style={{
                  backgroundImage:
                    "linear-gradient(to right, rgba(245,245,245,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(245,245,245,0.45) 1px, transparent 1px)",
                  backgroundSize: "18px 18px",
                }}
              />

              {/* SSR Jackpot Golden Burst Behind Goal */}
              {stage === "OUTCOME" && outcome === "super_goal" && (
                <div
                  aria-hidden="true"
                  className="absolute -inset-16 pointer-events-none"
                  style={{
                    background:
                      "radial-gradient(circle at 68% 34%, rgba(245,196,81,0.75), rgba(0,209,255,0.35) 42%, transparent 70%)",
                  }}
                />
              )}

              {/* BLUE LOCK MAN Goalkeeper */}
              <div className="relative z-10 translate-y-4">
                <BlueLockManSvg pose={getBlmPose()} glowColor={blmGlow} />
              </div>

              {/* Outcome Impact Banner inside Goal */}
              {stage === "FAKEOUT" && (
                <div className="absolute inset-0 z-30 flex items-center justify-center bg-pitch/50">
                  <div className="px-6 py-2 bg-pitch border-2 border-rose-500 font-impact text-3xl md:text-4xl uppercase tracking-wider text-rose-400 animate-pulse">
                    BLOCKED?! — WAIT... EGO OVERFLOW!!
                  </div>
                </div>
              )}

              {stage === "OUTCOME" && (
                <div className="absolute inset-x-0 top-6 z-30 flex flex-col items-center animate-cutin-slide">
                  <span
                    className="manga-cut-badge px-6 py-2 font-impact text-3xl md:text-5xl font-black uppercase tracking-wide text-pitch shadow-2xl"
                    style={{ backgroundColor: highestMeta.color }}
                  >
                    {outcomeTitle}
                  </span>
                </div>
              )}
            </div>

            {/* Pitch Grid Floor */}
            <div
              aria-hidden="true"
              className="w-full h-36 -mt-8 border-t border-manga-white/25"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(0,209,255,0.08), rgba(5,5,7,0.95))",
              }}
            />

            {/* Penalty Spot Ball */}
            <div className="blm-ball-wrap absolute bottom-24 z-20 flex flex-col items-center">
              <div
                className={`blm-ball w-14 h-14 rounded-full border-2 flex items-center justify-center font-impact text-xs font-black tracking-widest ${ballAnimClass}`}
                style={{
                  background:
                    stage === "STRIKE" || stage === "OUTCOME"
                      ? `radial-gradient(circle at 35% 35%, #FFFFFF, ${highestMeta.color} 72%, #050507)`
                      : "radial-gradient(circle at 35% 35%, #FFFFFF, #94A3B8 75%, #050507)",
                  borderColor:
                    stage === "STRIKE" || stage === "OUTCOME"
                      ? highestMeta.color
                      : "#F5F5F5",
                  boxShadow:
                    stage === "STRIKE" || stage === "OUTCOME"
                      ? `0 0 32px ${highestMeta.color}`
                      : "0 0 18px rgba(0,209,255,0.5)",
                }}
              >
                <span className="text-pitch">BL</span>
              </div>
            </div>

            {/* Interactive Strike Button / Status Footer */}
            <div className="blm-strike-wrap absolute bottom-5 z-30 flex flex-col items-center gap-2">
              {stage === "AIM" ? (
                <button
                  type="button"
                  onClick={handleStrike}
                  className="blm-strike-btn manga-cut-badge px-10 py-3 bg-ego-cyan text-pitch font-impact text-3xl font-black uppercase tracking-wider hover:bg-manga-white transition-all shadow-[0_0_32px_rgba(0,209,255,0.65)] animate-pulse"
                >
                  STRIKE BALL!!
                </button>
              ) : (
                <div className="font-mono text-xs tracking-[0.25em] uppercase text-manga-white/75">
                  {stage === "STRIKE"
                    ? "ANALYZING SHOT VECTOR..."
                    : stage === "FAKEOUT"
                    ? "HOLOGRAM INTEGRITY CRITICAL..."
                    : "UNLOCKING SCOUT FILE..."}
                </div>
              )}
            </div>
          </div>

          {/* Legend */}
          <div className="landscape-hide-short px-5 py-2.5 border-t border-manga-white/15 bg-pitch/95 flex flex-wrap items-center justify-center gap-4 font-mono text-[10px] tracking-[0.16em] uppercase text-manga-white/60">
            <span className="text-rose-400 font-bold">ULTRA GOAL = UR</span>
            <span>//</span>
            <span className="text-amber-300 font-bold">SUPER GOAL = SSR</span>
            <span>//</span>
            <span className="text-purple-300 font-bold">GOAL = SR</span>
            <span>//</span>
            <span className="text-sky-300">BLOCKED = R / N</span>
          </div>
        </div>
      ) : (
        /* STAGE 4: PULLED FIFA CARDS REVEAL (1x centered OR 10x strict 5-top / 5-bottom grid) */
        <div className="blm-reveal-shell relative z-10 my-auto w-full max-w-5xl border border-manga-white/20 bg-pitch/95 p-4 md:p-8">
          <div className="blm-reveal-header flex flex-wrap items-center justify-between gap-2 sm:gap-4 pb-3 sm:pb-5 border-b border-manga-white/15">
            <div>
              <div
                className="font-mono text-[10px] sm:text-[11px] tracking-[0.2em] sm:tracking-[0.24em] uppercase font-bold"
                style={{ color: highestMeta.color }}
              >
                {outcomeTitle}
              </div>
              <h2 className="blm-reveal-title font-impact text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-wide mt-0.5 sm:mt-1">
                SCOUT ACQUISITION REPORT
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {entries.length === 10 && onPullTenMore && (
                <button
                  type="button"
                  disabled={!canPullTenMore}
                  onClick={onPullTenMore}
                  className={`blm-header-pull10 hidden manga-cut-badge px-4 py-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] transition-all ${
                    canPullTenMore
                      ? "bg-amber-400 text-pitch hover:bg-amber-300"
                      : "bg-manga-white/10 text-manga-white/35 cursor-not-allowed"
                  }`}
                >
                  10 MORE ({tenPullCostLabel})
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="manga-cut-badge px-5 sm:px-7 py-2 sm:py-2.5 bg-ego-cyan text-pitch font-mono text-[11px] sm:text-xs font-bold tracking-[0.16em] sm:tracking-[0.2em] uppercase hover:bg-manga-white transition-colors"
              >
                COLLECT TO BAG &rarr;
              </button>
            </div>
          </div>

          <div className="blm-reveal-scroll">
          <div
            className={
              entries.length === 1
                ? "blm-reveal-single mt-4 sm:mt-6 flex justify-center py-4 sm:py-6"
                : "blm-reveal-grid mt-4 sm:mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 justify-items-center gap-3 md:gap-5 max-w-[820px] mx-auto"
            }
          >
            {entries.map((entry, idx) => (
              <div
                key={`${entry.card.id}-${idx}`}
                className="blm-reveal-card animate-cutin-slide"
                style={{ animationDelay: `${idx * 55}ms` }}
              >
                <FifaCard
                  card={entry.card}
                  size={entries.length === 1 ? "lg" : "sm"}
                  onClick={() => setInspectedCard(entry.card)}
                  owned={{
                    cardId: entry.card.id,
                    level: 1,
                    stars: entry.newStars,
                    copies: 1,
                    obtainedAt: 0,
                  }}
                  badgeText={
                    entry.isNew
                      ? "NEW!"
                      : entry.newStars > 0
                      ? `LIMIT BREAK ★${entry.newStars}`
                      : "MAX ★5 (+GEMS)"
                  }
                />
              </div>
            ))}
          </div>
          </div>

          <div className="blm-reveal-footer mt-5 sm:mt-6 pt-3 sm:pt-4 border-t border-manga-white/15 flex flex-wrap items-center justify-between gap-3 font-mono text-[11px] text-manga-white/60">
            <span className="landscape-hide-short">
              Pulling duplicate copies automatically increases Limit Break stars (up to ★5) — max ★5 dupes refund bonus Ego Gems!
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {entries.length === 10 && onPullTenMore && (
                <button
                  type="button"
                  disabled={!canPullTenMore}
                  onClick={onPullTenMore}
                  className={`manga-cut-badge px-6 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.16em] transition-all ${
                    canPullTenMore
                      ? "bg-amber-400 text-pitch hover:bg-amber-300 shadow-[0_0_22px_rgba(245,196,81,0.45)]"
                      : "bg-manga-white/10 text-manga-white/35 cursor-not-allowed"
                  }`}
                >
                  10 MORE PULLS ({tenPullCostLabel})
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 border border-manga-white/25 hover:border-ego-cyan hover:text-ego-cyan uppercase tracking-[0.18em]"
              >
                DONE
              </button>
            </div>
          </div>
        </div>
      )}
      {inspectedCard && (
        <CardPreviewModal
          card={inspectedCard}
          onClose={() => setInspectedCard(null)}
        />
      )}
    </div>
  );

  if (typeof document === "undefined") return modalBody;
  return createPortal(modalBody, document.body);
}
