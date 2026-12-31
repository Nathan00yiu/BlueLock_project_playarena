"use client";

import React from "react";
import {
  hasAttackUlt,
  RARITY_META,
  type CharacterCard,
  type Position,
  type Rarity,
} from "@/data/characters";
import {
  computeCardStats,
  type OwnedCardState,
  type PositionAffinity,
} from "@/engine/stats";
import SelectionArrow from "./SelectionArrow";

export interface FifaCardProps {
  card: CharacterCard;
  owned?: OwnedCardState;
  locked?: boolean;
  /** Allows preview modal to toggle the front lock overlay off to admire full card art */
  hideLockOverlay?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  assignedRole?: Position;
  badgeText?: string;
  selected?: boolean;
  disabled?: boolean;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent<HTMLElement>) => void;
  onDragEnd?: (e: React.DragEvent<HTMLElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLElement>) => void;
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<FifaCardProps["size"]>, string> = {
  xs: "w-[98px] h-[142px]",
  sm: "w-[138px] h-[198px]",
  md: "w-[182px] h-[262px]",
  lg: "w-[252px] h-[362px]",
};

/** Holographic wireframe SVG avatar for BLUE LOCK MAN & Facility starter units */
export function FacilityPortrait({ card }: { card: CharacterCard }) {
  const isGk = card.characterKey === "bluelockman";
  const strokeColor = isGk ? "#00D1FF" : "#94A3B8";
  const coreFill = isGk ? "#062538" : "#151C28";

  return (
    <svg
      viewBox="0 0 140 160"
      className="w-full h-full object-contain object-bottom drop-shadow-[0_0_12px_rgba(0,209,255,0.45)]"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id={`grid-${card.id}`}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 6 0 L 0 0 0 6"
            fill="none"
            stroke={strokeColor}
            strokeWidth="0.7"
            strokeOpacity="0.55"
          />
        </pattern>
        <linearGradient id={`holo-${card.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeColor} stopOpacity="0.35" />
          <stop offset="100%" stopColor={coreFill} stopOpacity="0.92" />
        </linearGradient>
      </defs>

      {/* Halo Telemetry Ring */}
      <circle
        cx="70"
        cy="66"
        r="50"
        fill="none"
        stroke={strokeColor}
        strokeWidth="0.9"
        strokeDasharray="5 4"
        opacity="0.45"
      />

      {/* Shoulders & Armored Jersey Torso */}
      <path
        d="M16 158 L25 82 Q29 60 52 57 L88 57 Q111 60 115 82 L124 158 Z"
        fill={`url(#holo-${card.id})`}
        stroke={strokeColor}
        strokeWidth="2"
      />
      <path
        d="M16 158 L25 82 Q29 60 52 57 L88 57 Q111 60 115 82 L124 158 Z"
        fill={`url(#grid-${card.id})`}
      />

      {/* Chest V-Chevron */}
      <path
        d="M36 74 L70 98 L104 74"
        fill="none"
        stroke={strokeColor}
        strokeWidth="2"
        opacity="0.85"
      />

      {/* Head */}
      <ellipse
        cx="70"
        cy="34"
        rx="19"
        ry="23"
        fill={coreFill}
        stroke={strokeColor}
        strokeWidth="2"
      />
      <ellipse
        cx="70"
        cy="34"
        rx="19"
        ry="23"
        fill={`url(#grid-${card.id})`}
      />

      {/* Blue Lock Pentagon Crest / Tactical Visor */}
      {isGk ? (
        <polygon
          points="70,21 80,29 76,42 64,42 60,29"
          fill="#00D1FF"
          fillOpacity="0.95"
        />
      ) : (
        <rect
          x="56"
          y="28"
          width="28"
          height="9"
          rx="2"
          fill="#CBD5E1"
          fillOpacity="0.9"
        />
      )}

      {/* Collar Ring */}
      <path
        d="M52 57 Q70 67 88 57"
        fill="none"
        stroke="#F5F5F5"
        strokeWidth="2.6"
      />

      <text
        x="70"
        y="128"
        textAnchor="middle"
        fill={isGk ? "#00D1FF" : "#E2E8F0"}
        fontSize="13"
        fontWeight="900"
        letterSpacing="2"
      >
        {isGk ? "AI-GK" : card.positionLabel}
      </text>
    </svg>
  );
}

/** Custom SVG FIFA Ultimate Team / TOTY Shield Frame */
function ShieldFrame({
  rarity,
  accent,
  locked,
  uid,
}: {
  rarity: Rarity;
  accent: string;
  locked: boolean;
  uid: string;
}) {
  const meta = RARITY_META[rarity];
  const outerStroke = meta.borderColor;
  const innerStroke =
    rarity === "UR"
      ? "#FFE4EC"
      : rarity === "SSR"
      ? "#FFF3B0"
      : rarity === "SR"
      ? accent
      : meta.color;

  const shieldPath =
    "M 18 14 L 54 14 L 100 5 L 146 14 L 182 14 L 194 34 L 188 228 Q 186 254 100 278 Q 14 254 12 228 L 6 34 Z";
  const innerPath =
    "M 23 20 L 56 20 L 100 12 L 144 20 L 177 20 L 187 37 L 181 224 Q 179 247 100 269 Q 21 247 19 224 L 13 37 Z";

  return (
    <svg
      viewBox="0 0 200 284"
      className="absolute inset-0 w-full h-full pointer-events-none select-none"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop
            offset="0%"
            stopColor={meta.bgFrom}
            stopOpacity={locked ? 0.88 : 1}
          />
          <stop
            offset="52%"
            stopColor={rarity === "UR" || rarity === "SSR" ? accent : meta.bgTo}
            stopOpacity={
              locked ? 0.28 : rarity === "UR" ? 0.52 : rarity === "SSR" ? 0.42 : 0.96
            }
          />
          <stop offset="100%" stopColor={meta.bgTo} />
        </linearGradient>

        <linearGradient id={`radial-glow-${uid}`} x1="0.5" y1="0.1" x2="0.5" y2="0.85">
          <stop
            offset="0%"
            stopColor={accent}
            stopOpacity={
              locked
                ? 0.16
                : rarity === "UR"
                ? 0.52
                : rarity === "SSR"
                ? 0.42
                : rarity === "SR"
                ? 0.28
                : 0.16
            }
          />
          <stop offset="100%" stopColor="#050507" stopOpacity="0" />
        </linearGradient>

        <linearGradient id={`gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop
            offset="0%"
            stopColor={
              rarity === "UR"
                ? "#FFF0A8"
                : rarity === "SSR"
                ? "#FFF0A8"
                : outerStroke
            }
            stopOpacity={locked ? 0.65 : 1}
          />
          <stop
            offset="48%"
            stopColor={rarity === "UR" ? "#FF3B7F" : outerStroke}
            stopOpacity={locked ? 0.55 : 1}
          />
          <stop
            offset="100%"
            stopColor={
              rarity === "UR"
                ? "#00D1FF"
                : rarity === "SSR"
                ? "#B8860B"
                : outerStroke
            }
            stopOpacity={locked ? 0.52 : 1}
          />
        </linearGradient>
      </defs>

      {/* Main Shield Fill */}
      <path
        d={shieldPath}
        fill={`url(#bg-${uid})`}
        stroke={`url(#gold-${uid})`}
        strokeWidth={rarity === "UR" ? "6.0" : rarity === "SSR" ? "5.2" : "3.5"}
      />

      {/* Character Spotlight Halo Inside Upper Shield */}
      <path d={innerPath} fill={`url(#radial-glow-${uid})`} />

      {/* Crystalline TOTY Facets for UR, SSR & SR (subtle when locked so rarity still reads cleanly) */}
      {(rarity === "UR" || rarity === "SSR" || rarity === "SR") && (
        <g
          opacity={
            locked
              ? 0.16
              : rarity === "UR"
              ? 0.46
              : rarity === "SSR"
              ? 0.36
              : 0.22
          }
        >
          <polygon points="100,12 187,37 148,118" fill={accent} />
          <polygon points="187,37 181,160 120,120" fill="#FFFFFF" opacity="0.26" />
          <polygon points="13,37 82,110 19,170" fill={accent} opacity="0.55" />
          <polygon points="100,269 181,200 100,165" fill={accent} opacity="0.42" />
        </g>
      )}

      {/* Inner Bevel Line */}
      <path
        d={innerPath}
        fill="none"
        stroke={innerStroke}
        strokeWidth={rarity === "UR" ? "2.0" : rarity === "SSR" ? "1.6" : "1.05"}
        strokeOpacity={locked ? "0.32" : "0.68"}
        strokeDasharray={locked ? "5 4" : undefined}
      />

      {/* Top Crown Emblem */}
      <polygon
        points="100,9 107,14 104,22 96,22 93,14"
        fill={outerStroke}
        fillOpacity={locked ? 0.55 : 1}
      />
    </svg>
  );
}

/** Crisp SVG Padlock Icon for Locked Card Front Overlay */
function PadlockIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" fill="rgba(5,5,7,0.75)" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      <circle cx="12" cy="16" r="1.4" fill="currentColor" />
    </svg>
  );
}

function AffinityPill({ affinity }: { affinity: PositionAffinity }) {
  if (affinity === "BEST") {
    return (
      <span className="whitespace-nowrap px-1.5 py-[1px] bg-emerald-400/20 border border-emerald-400/70 text-emerald-300 font-mono text-[8px] font-bold tracking-wider uppercase">
        BEST +20%
      </span>
    );
  }
  if (affinity === "SECONDARY") {
    return (
      <span className="whitespace-nowrap px-1.5 py-[1px] bg-sky-400/20 border border-sky-400/60 text-sky-300 font-mono text-[8px] font-bold tracking-wider uppercase">
        FIT +5%
      </span>
    );
  }
  return (
    <span className="whitespace-nowrap px-1.5 py-[1px] bg-rose-500/25 border border-rose-400/70 text-rose-300 font-mono text-[8px] font-bold tracking-wider uppercase">
      OUT -15%
    </span>
  );
}

export default function FifaCard({
  card,
  owned,
  locked = false,
  hideLockOverlay = false,
  size = "md",
  assignedRole,
  badgeText,
  selected = false,
  disabled = false,
  draggable,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onClick,
  className = "",
}: FifaCardProps) {
  const uid = React.useId().replace(/:/g, "");
  const computed = computeCardStats(card, owned, assignedRole);
  const meta = RARITY_META[card.rarity];
  const isCompact = size === "xs" || size === "sm";
  const isLarge = size === "lg";
  const showLockFront = locked && !hideLockOverlay;

  const portraitSrc = card.cutoutImage || card.thumbImage || card.panelImage;

  // Rarity visual progression on the colored cutout render
  const rarityPortraitFilter = locked
    ? "brightness-[0.76] saturate-[0.78] contrast-[1.05]"
    : card.rarity === "UR"
    ? "saturate-[1.18] contrast-[1.06]"
    : card.rarity === "SSR"
    ? "saturate-[1.12] contrast-[1.04]"
    : card.rarity === "SR"
    ? "saturate-[1.05]"
    : card.rarity === "R"
    ? "saturate-[0.96]"
    : "saturate-[0.84] contrast-[1.04]";

  const portraitShadowStyle: React.CSSProperties | undefined = locked
    ? { filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.85))" }
    : card.rarity === "UR"
    ? {
        filter: `drop-shadow(0 0 16px ${card.accentColor}B5) drop-shadow(0 4px 14px rgba(0,0,0,0.95))`,
      }
    : card.rarity === "SSR"
    ? {
        filter: `drop-shadow(0 0 12px ${card.accentColor}90) drop-shadow(0 4px 12px rgba(0,0,0,0.9))`,
      }
    : card.rarity === "SR"
    ? {
        filter: `drop-shadow(0 0 9px ${card.accentColor}70) drop-shadow(0 4px 10px rgba(0,0,0,0.88))`,
      }
    : {
        filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.85))",
      };

  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`group relative inline-flex flex-col text-left select-none transition-transform duration-200 ${
        SIZE_CLASSES[size]
      } ${
        draggable && !disabled
          ? "cursor-grab active:cursor-grabbing"
          : onClick && !disabled
          ? "cursor-pointer"
          : ""
      } ${
        (onClick || draggable) && !disabled
          ? "hover:-translate-y-1 hover:scale-[1.03] active:scale-[0.99]"
          : ""
      } ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${
        selected ? "drop-shadow-[0_0_16px_rgba(255,216,77,0.55)]" : ""
      } ${
        !locked && card.rarity === "UR"
          ? "drop-shadow-[0_8px_28px_rgba(255,59,127,0.5)]"
          : !locked && card.rarity === "SSR"
          ? "drop-shadow-[0_6px_22px_rgba(245,196,81,0.38)]"
          : !locked && card.rarity === "SR"
          ? "drop-shadow-[0_4px_16px_rgba(192,132,252,0.3)]"
          : ""
      } ${className}`}
    >
      {/* SVG FIFA Shield Backdrop */}
      <ShieldFrame
        rarity={card.rarity}
        accent={card.accentColor}
        locked={locked}
        uid={uid}
      />

      {/* Flowing selection arrow (replaces the old low-contrast cyan ring) */}
      {selected && (
        <span
          aria-hidden="true"
          className="absolute -top-9 left-1/2 -translate-x-1/2 z-40 pointer-events-none"
        >
          <SelectionArrow size={size === "lg" || size === "md" ? "md" : "sm"} />
        </span>
      )}

      {/* Animated UR / SSR Holographic Foil Sweep */}
      {!locked && (card.rarity === "UR" || card.rarity === "SSR") && (
        <div
          aria-hidden="true"
          className={`absolute inset-2 overflow-hidden pointer-events-none rounded-b-[45%] z-20 ${
            card.rarity === "UR" ? "opacity-55" : "opacity-40"
          }`}
        >
          <div
            className={`w-1/2 h-[200%] -top-1/2 -left-1/2 absolute rotate-[26deg] animate-toty-shimmer ${
              card.rarity === "UR"
                ? "bg-gradient-to-r from-transparent via-rose-200/70 to-transparent"
                : "bg-gradient-to-r from-transparent via-white/45 to-transparent"
            }`}
          />
        </div>
      )}

      {/* Optional Top Floating Status Badge (NEW!, ★+1, ACTIVE, etc.) */}
      {badgeText && (
        <span
          className={`absolute -top-2 right-1 z-30 manga-cut-badge font-mono font-bold uppercase text-pitch shadow-md ${
            size === "xs"
              ? "px-1.5 py-[1px] text-[7.5px] tracking-[0.08em]"
              : "px-2 py-0.5 text-[9px] tracking-[0.14em]"
          }`}
          style={{
            backgroundColor:
              card.rarity === "UR"
                ? "#FF3B7F"
                : card.rarity === "SSR"
                ? "#F5C451"
                : card.accentColor,
          }}
        >
          {badgeText}
        </span>
      )}

      {/* Top-Right Small Lock Corner Seal when Locked (and no conflicting badgeText) */}
      {showLockFront && !badgeText && size !== "xs" && (
        <span
          className="absolute top-2.5 right-2.5 z-30 w-5 h-5 rounded-full bg-pitch/85 border border-manga-white/30 flex items-center justify-center text-amber-300 shadow-md pointer-events-none"
          title="Locked — Click to Preview"
        >
          <PadlockIcon className="w-3 h-3" />
        </span>
      )}

      {/* UPPER SECTION: Heroic FIFA Character Portrait + Top-Left Telemetry Column */}
      <div
        className={`relative z-10 w-full overflow-hidden ${
          size === "xs"
            ? "pt-[12px] px-[8px] h-[55%]"
            : size === "sm"
            ? "pt-[16px] px-[11px] h-[55%]"
            : size === "md"
            ? "pt-[20px] px-[14px] h-[56%]"
            : "pt-[26px] px-[18px] h-[56%]"
        }`}
      >
        {/* Top-Left FIFA Telemetry Stack: OVR, POS, Best Position Zone, Rarity, Stars */}
        <div
          className="relative z-20 inline-flex flex-col items-center leading-none"
          style={{
            filter: "drop-shadow(0 2px 5px rgba(0,0,0,0.95))",
          }}
        >
          <span
            className={`font-impact font-black tracking-tight ${
              computed.ovr >= 100
                ? size === "xs"
                  ? "text-lg"
                  : size === "sm"
                  ? "text-[23px]"
                  : size === "md"
                  ? "text-3xl"
                  : "text-[42px]"
                : size === "xs"
                ? "text-xl"
                : size === "sm"
                ? "text-[28px]"
                : size === "md"
                ? "text-4xl"
                : "text-5xl"
            }`}
            style={{
              color: locked
                ? "#CBD5E1"
                : card.rarity === "UR"
                ? "#FFE4EC"
                : card.rarity === "SSR"
                ? "#FFF3B0"
                : "#F5F5F5",
              textShadow: locked
                ? "0 2px 8px rgba(0,0,0,0.9)"
                : `0 2px 10px ${card.accentColor}88`,
            }}
          >
            {computed.ovr}
          </span>

          <span
            className={`font-mono font-bold tracking-wider uppercase mt-0.5 ${
              size === "xs"
                ? "text-[8px]"
                : size === "sm"
                ? "text-[10px]"
                : size === "md"
                ? "text-xs"
                : "text-sm"
            }`}
            style={{ color: locked ? "#94A3B8" : meta.color }}
          >
            {card.positionLabel}
          </span>

          {/* Best Position Zone Tag (FW / MF / DF / GK) */}
          <span
            className={`mt-1 px-1 py-[1px] border font-mono font-bold uppercase ${
              size === "xs"
                ? "text-[7px]"
                : size === "sm"
                ? "text-[8px]"
                : "text-[9px]"
            }`}
            style={{
              borderColor: locked ? "#475569" : `${card.accentColor}90`,
              color: locked ? "#CBD5E1" : "#F5F5F5",
              backgroundColor: locked
                ? "rgba(5,5,7,0.75)"
                : `${card.accentColor}2A`,
            }}
          >
            {card.bestPosition}
          </span>

          {/* Rarity Badge */}
          <span
            className={`mt-1 font-mono font-black tracking-widest ${
              size === "xs"
                ? "text-[8px]"
                : size === "sm"
                ? "text-[9px]"
                : "text-[10px]"
            }`}
            style={{ color: meta.color }}
          >
            {card.rarity}
          </span>

          {/* Limit Break Stars (if > 0) */}
          {!locked && owned && owned.stars > 0 && size !== "xs" && (
            <span className="mt-1 text-[8px] text-amber-300 tracking-tighter">
              {"★".repeat(owned.stars)}
            </span>
          )}
        </div>

        {/* Heroic FIFA Player Cutout Layer (anchored flush to bottom nameplate banner) */}
        <div
          className="absolute z-10 left-[17%] right-[4%] top-[6%] bottom-0 flex items-end justify-center pointer-events-none"
        >
          {card.isStarterFacility ? (
            <div className={`w-full h-full ${locked ? "opacity-65" : ""}`}>
              <FacilityPortrait card={card} />
            </div>
          ) : portraitSrc ? (
            <img
              src={portraitSrc}
              alt={card.name}
              draggable={false}
              style={portraitShadowStyle}
              className={`w-full h-full object-contain object-bottom transition-transform duration-200 ${rarityPortraitFilter} ${
                card.rarity === "UR"
                  ? "scale-[1.08] origin-bottom"
                  : card.rarity === "SSR"
                  ? "scale-[1.06] origin-bottom"
                  : card.rarity === "SR"
                  ? "scale-[1.03] origin-bottom"
                  : "scale-[1.01] origin-bottom"
              }`}
            />
          ) : null}
        </div>

        {/* LOCKED IN-FRONT SECURITY SEAL (keeps character's face & image clearly visible behind it!) */}
        {showLockFront && (
          <div
            aria-label="Locked card overlay"
            className={`absolute inset-0 z-30 pointer-events-none flex flex-col justify-end ${
              size === "xs" ? "items-end pr-2 pb-1" : "items-center pb-1.5"
            }`}
          >
            {/* Subtle diagonal holographic security grid tint over lower body only */}
            <div
              className="absolute inset-x-2 bottom-0 h-[42%]"
              style={{
                background:
                  "linear-gradient(180deg, transparent 0%, rgba(5,5,7,0.38) 55%, rgba(5,5,7,0.78) 100%)",
              }}
            />

            {/* Crisp Front Padlock + LOCKED Pill */}
            <div
              className={`relative z-10 flex items-center gap-1 border border-amber-300/65 bg-pitch/90 text-amber-200 shadow-[0_0_16px_rgba(0,0,0,0.95)] backdrop-blur-[2px] ${
                size === "xs"
                  ? "px-1 py-[0.5px] text-[6.5px]"
                  : size === "sm"
                  ? "px-2 py-0.5 text-[8px]"
                  : size === "md"
                  ? "px-2.5 py-1 text-[9px]"
                  : "px-3.5 py-1.5 text-[11px]"
              } font-mono font-bold tracking-[0.16em] uppercase`}
            >
              <PadlockIcon
                className={
                  size === "xs"
                    ? "w-2 h-2 text-amber-300"
                    : size === "lg"
                    ? "w-4 h-4 text-amber-300"
                    : "w-3 h-3 text-amber-300"
                }
              />
              <span>LOCKED</span>
            </div>
          </div>
        )}
      </div>

      {/* NAMEPLATE BANNER */}
      <div
        className={`relative z-20 mx-auto w-[85%] text-center border-y ${
          size === "xs"
            ? "py-[1px]"
            : size === "sm"
            ? "py-[2px]"
            : "py-[3px]"
        }`}
        style={{
          borderColor: locked
            ? `${meta.borderColor}55`
            : card.rarity === "UR"
            ? "rgba(255,59,127,0.85)"
            : card.rarity === "SSR"
            ? "rgba(245,196,81,0.72)"
            : `${meta.borderColor}70`,
          background:
            "linear-gradient(90deg, transparent, rgba(5,5,7,0.88) 15%, rgba(5,5,7,0.88) 85%, transparent)",
        }}
      >
        <div
          className={`font-impact font-black uppercase truncate tracking-wide ${
            size === "xs"
              ? "text-[11px]"
              : size === "sm"
              ? "text-sm"
              : size === "md"
              ? "text-lg"
              : "text-2xl"
          }`}
          style={{
            color: locked
              ? "#CBD5E1"
              : card.rarity === "UR"
              ? "#FFE4EC"
              : card.rarity === "SSR"
              ? "#FFF3B0"
              : "#F5F5F5",
          }}
        >
          {card.shortName}
        </div>
      </div>

      {/* BOTTOM SECTION: FIFA 2-COLUMN 6-STAT GRID (PAC/SHO/PAS | DRI/DEF/PHY) */}
      {size === "xs" ? (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-2 pb-3 gap-0.5">
          {assignedRole ? (
            <AffinityPill affinity={computed.affinity} />
          ) : (
            <div className="flex items-center gap-1.5 font-mono text-[7.5px] text-manga-white/85">
              {hasAttackUlt(card) ? (
                <span className="text-ego-cyan">ATK {computed.attackUltPower}</span>
              ) : (
                <span className="text-emerald-300">DEF {computed.defenseUltPower}</span>
              )}
            </div>
          )}
          {!locked && owned ? (
            <span className="font-mono text-[7px] text-amber-300/85">
              {owned.stars > 0 ? `★${owned.stars}` : "★0"}
            </span>
          ) : locked ? (
            <span className="font-mono text-[7px] text-amber-300/80 uppercase">
              PREVIEW
            </span>
          ) : null}
        </div>
      ) : (
        <div
          className={`relative z-10 flex-1 w-[73%] mx-auto flex flex-col justify-start ${
            isCompact ? "pt-1 pb-4" : isLarge ? "pt-2.5 pb-7" : "pt-1.5 pb-5"
          }`}
        >
          <div
            className={`grid grid-cols-2 gap-x-1.5 ${
              isCompact
                ? "text-[8.5px] leading-[1.3]"
                : isLarge
                ? "text-[13px] leading-[1.36] gap-x-3"
                : "text-[10px] leading-[1.34]"
            } font-mono`}
          >
            {/* Left Column: PAC, SHO, PAS */}
            <div className="flex flex-col border-r border-manga-white/15 pr-1.5">
              <StatRow
                label="PAC"
                value={computed.stats.pac}
                accent={!locked && (card.rarity === "UR" || card.rarity === "SSR")}
                muted={locked}
              />
              <StatRow
                label="SHO"
                value={computed.stats.sho}
                accent={!locked && (card.rarity === "UR" || card.rarity === "SSR")}
                muted={locked}
              />
              <StatRow
                label="PAS"
                value={computed.stats.pas}
                accent={!locked && (card.rarity === "UR" || card.rarity === "SSR")}
                muted={locked}
              />
            </div>

            {/* Right Column: DRI, DEF, PHY */}
            <div className="flex flex-col pl-1">
              <StatRow
                label="DRI"
                value={computed.stats.dri}
                accent={!locked && (card.rarity === "UR" || card.rarity === "SSR")}
                muted={locked}
              />
              <StatRow
                label="DEF"
                value={computed.stats.def}
                accent={!locked && (card.rarity === "UR" || card.rarity === "SSR")}
                muted={locked}
              />
              <StatRow
                label="PHY"
                value={computed.stats.phy}
                accent={!locked && (card.rarity === "UR" || card.rarity === "SSR")}
                muted={locked}
              />
            </div>
          </div>

          {/* Footer: Position Affinity, Level, or Click-to-Preview Hint */}
          <div className="mt-auto flex items-center justify-center gap-1.5 pt-1">
            {assignedRole ? (
              <AffinityPill affinity={computed.affinity} />
            ) : !locked && owned ? (
              <span
                className={`font-mono tracking-widest uppercase ${
                  isLarge ? "text-[11px]" : "text-[9px]"
                } text-manga-white/65`}
              >
                {owned.stars > 0 ? `★${owned.stars} LB` : "BASE"} // {card.jerseyNumber}
              </span>
            ) : (
              <span
                className={`font-mono tracking-widest uppercase ${
                  isLarge ? "text-[10px]" : "text-[8px]"
                } ${
                  locked
                    ? "text-amber-200/75 group-hover:text-ego-cyan transition-colors"
                    : "text-manga-white/45"
                }`}
              >
                {locked ? "PREVIEW // LOCKED" : card.jerseyNumber}
              </span>
            )}
          </div>
        </div>
      )}
    </Wrapper>
  );
}

function StatRow({
  label,
  value,
  accent,
  muted = false,
}: {
  label: string;
  value: number | string;
  accent: boolean;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={`font-extrabold ${
          muted
            ? "text-slate-300/85"
            : accent
            ? "text-amber-200"
            : "text-manga-white"
        }`}
      >
        {value}
      </span>
      <span className="text-manga-white/55 tracking-wider">{label}</span>
    </div>
  );
}
