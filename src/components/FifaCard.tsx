"use client";

import React from "react";
import {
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

interface FifaCardProps {
  card: CharacterCard;
  owned?: OwnedCardState;
  locked?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  assignedRole?: Position;
  badgeText?: string;
  selected?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<FifaCardProps["size"]>, string> = {
  xs: "w-[96px] h-[138px]",
  sm: "w-[136px] h-[196px]",
  md: "w-[178px] h-[256px]",
  lg: "w-[244px] h-[350px]",
};

/** Holographic wireframe SVG avatar for BLUE LOCK MAN & Facility starter units */
function FacilityPortrait({ card }: { card: CharacterCard }) {
  const isGk = card.characterKey === "bluelockman";
  return (
    <svg
      viewBox="0 0 120 130"
      className="w-full h-full object-contain drop-shadow-[0_0_12px_rgba(0,209,255,0.55)]"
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
            stroke={isGk ? "#00D1FF" : "#94A3B8"}
            strokeWidth="0.7"
            strokeOpacity="0.65"
          />
        </pattern>
      </defs>
      {/* Shoulders & Torso */}
      <path
        d="M22 126 L28 66 Q30 48 48 46 L72 46 Q90 48 92 66 L98 126 Z"
        fill={`url(#grid-${card.id})`}
        stroke={isGk ? "#00D1FF" : "#94A3B8"}
        strokeWidth="1.6"
      />
      {/* Head */}
      <ellipse
        cx="60"
        cy="28"
        rx="16"
        ry="19"
        fill={`url(#grid-${card.id})`}
        stroke={isGk ? "#00D1FF" : "#94A3B8"}
        strokeWidth="1.6"
      />
      {/* Blue Lock Pentagon Crest on Face */}
      <polygon
        points="60,18 68,24 65,34 55,34 52,24"
        fill={isGk ? "#00D1FF" : "#CBD5E1"}
        fillOpacity="0.9"
      />
      {/* Collar Ring */}
      <path
        d="M46 47 Q60 55 74 47"
        fill="none"
        stroke="#F5F5F5"
        strokeWidth="2.4"
      />
      {isGk && (
        <text
          x="60"
          y="96"
          textAnchor="middle"
          fill="#00D1FF"
          fontSize="11"
          fontWeight="800"
          letterSpacing="2"
        >
          AI-GK
        </text>
      )}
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
  const outerStroke = locked ? "#3F4756" : meta.borderColor;
  const innerStroke = locked
    ? "#272C36"
    : rarity === "SSR"
    ? "#FFF3B0"
    : rarity === "SR"
    ? accent
    : meta.color;

  // Classic FIFA FUT shield polygon silhouette (beveled top crown + tapered sides + pointed base)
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
            stopColor={locked ? "#12141A" : meta.bgFrom}
          />
          <stop
            offset="55%"
            stopColor={locked ? "#0A0B0F" : rarity === "SSR" ? accent : meta.bgTo}
            stopOpacity={locked ? 1 : rarity === "SSR" ? 0.35 : 0.95}
          />
          <stop
            offset="100%"
            stopColor={locked ? "#07080B" : meta.bgTo}
          />
        </linearGradient>

        <linearGradient id={`gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF0A8" />
          <stop offset="45%" stopColor={outerStroke} />
          <stop offset="100%" stopColor={rarity === "SSR" ? "#B8860B" : outerStroke} />
        </linearGradient>
      </defs>

      {/* Main Shield Fill */}
      <path
        d={shieldPath}
        fill={`url(#bg-${uid})`}
        stroke={`url(#gold-${uid})`}
        strokeWidth={rarity === "SSR" ? "5.5" : "3.5"}
      />

      {/* Crystalline TOTY Facets for SSR & SR */}
      {!locked && (rarity === "SSR" || rarity === "SR") && (
        <g opacity={rarity === "SSR" ? "0.34" : "0.18"}>
          <polygon points="100,12 187,37 148,118" fill={accent} />
          <polygon points="187,37 181,160 120,120" fill="#FFFFFF" opacity="0.22" />
          <polygon points="13,37 82,110 19,170" fill={accent} opacity="0.55" />
          <polygon points="100,269 181,200 100,165" fill={accent} opacity="0.4" />
        </g>
      )}

      {/* Inner Bevel Line */}
      <path
        d={innerPath}
        fill="none"
        stroke={innerStroke}
        strokeWidth={rarity === "SSR" ? "1.6" : "1"}
        strokeOpacity={locked ? "0.4" : "0.65"}
        strokeDasharray={locked ? "5 4" : undefined}
      />

      {/* Top Crown Emblem */}
      <polygon
        points="100,9 107,14 104,22 96,22 93,14"
        fill={locked ? "#3F4756" : outerStroke}
      />
    </svg>
  );
}

function AffinityPill({ affinity }: { affinity: PositionAffinity }) {
  if (affinity === "BEST") {
    return (
      <span className="px-1.5 py-[1px] bg-emerald-400/20 border border-emerald-400/70 text-emerald-300 font-mono text-[8px] font-bold tracking-wider uppercase">
        BEST +20%
      </span>
    );
  }
  if (affinity === "SECONDARY") {
    return (
      <span className="px-1.5 py-[1px] bg-sky-400/20 border border-sky-400/60 text-sky-300 font-mono text-[8px] font-bold tracking-wider uppercase">
        FIT +5%
      </span>
    );
  }
  return (
    <span className="px-1.5 py-[1px] bg-rose-500/25 border border-rose-400/70 text-rose-300 font-mono text-[8px] font-bold tracking-wider uppercase">
      OUT -15%
    </span>
  );
}

export default function FifaCard({
  card,
  owned,
  locked = false,
  size = "md",
  assignedRole,
  badgeText,
  selected = false,
  disabled = false,
  onClick,
  className = "",
}: FifaCardProps) {
  const uid = React.useId().replace(/:/g, "");
  const computed = computeCardStats(card, owned, assignedRole);
  const meta = RARITY_META[card.rarity];
  const isCompact = size === "xs" || size === "sm";
  const isLarge = size === "lg";

  const portraitSrc = card.cutoutImage || card.thumbImage || card.panelImage;

  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      className={`relative inline-flex flex-col text-left select-none transition-transform duration-200 ${
        SIZE_CLASSES[size]
      } ${
        onClick && !disabled
          ? "cursor-pointer hover:-translate-y-1 hover:scale-[1.03] active:scale-[0.99]"
          : ""
      } ${disabled ? "opacity-50 cursor-not-allowed" : ""} ${
        selected
          ? "ring-2 ring-ego-cyan drop-shadow-[0_0_22px_rgba(0,209,255,0.65)]"
          : ""
      } ${
        !locked && card.rarity === "SSR"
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

      {/* Animated SSR Holographic Foil Sweep */}
      {!locked && card.rarity === "SSR" && (
        <div
          aria-hidden="true"
          className="absolute inset-2 overflow-hidden pointer-events-none rounded-b-[45%] opacity-40"
        >
          <div className="w-1/2 h-[200%] -top-1/2 -left-1/2 absolute bg-gradient-to-r from-transparent via-white/45 to-transparent rotate-[26deg] animate-toty-shimmer" />
        </div>
      )}

      {/* Optional Top Floating Status Badge (NEW!, ★+1, EQUIPPED, etc.) */}
      {badgeText && (
        <span
          className="absolute -top-2 right-1 z-30 manga-cut-badge px-2 py-0.5 text-[9px] font-mono font-bold tracking-[0.14em] uppercase text-pitch"
          style={{
            backgroundColor:
              card.rarity === "SSR" ? "#F5C451" : card.accentColor,
          }}
        >
          {badgeText}
        </span>
      )}

      {/* UPPER SECTION: Left OVR/POS Column + Right Character Portrait */}
      <div
        className={`relative z-10 flex w-full ${
          size === "xs"
            ? "pt-[14px] px-[9px] h-[54%]"
            : size === "sm"
            ? "pt-[18px] px-[12px] h-[54%]"
            : size === "md"
            ? "pt-[22px] px-[15px] h-[55%]"
            : "pt-[30px] px-[20px] h-[55%]"
        }`}
      >
        {/* Top-Left FIFA Telemetry Stack: OVR, POS, Rarity Pill, Jersey */}
        <div className="flex flex-col items-center leading-none z-20 shrink-0">
          <span
            className={`font-impact font-black tracking-tight ${
              size === "xs"
                ? "text-xl"
                : size === "sm"
                ? "text-3xl"
                : size === "md"
                ? "text-4xl"
                : "text-5xl"
            }`}
            style={{
              color: locked
                ? "#64748B"
                : card.rarity === "SSR"
                ? "#FFF3B0"
                : "#F5F5F5",
              textShadow: locked ? "none" : `0 2px 10px ${card.accentColor}88`,
            }}
          >
            {locked ? "??" : computed.ovr}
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
            style={{ color: locked ? "#64748B" : meta.color }}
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
              borderColor: locked ? "#334155" : `${card.accentColor}80`,
              color: locked ? "#64748B" : "#F5F5F5",
              backgroundColor: locked ? "transparent" : `${card.accentColor}22`,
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

        {/* Center-Right Character Portrait / Cutout */}
        <div className="relative flex-1 h-full -ml-1 flex items-end justify-center overflow-hidden">
          {card.isStarterFacility ? (
            <div className={`w-full h-full ${locked ? "opacity-30 grayscale" : ""}`}>
              <FacilityPortrait card={card} />
            </div>
          ) : portraitSrc ? (
            <img
              src={portraitSrc}
              alt={card.name}
              draggable={false}
              className={`w-full h-full object-contain object-bottom transition-all ${
                card.cutoutImage ? "scale-[1.12] origin-bottom" : "object-cover rounded-sm"
              } ${
                locked
                  ? "brightness-0 opacity-40 contrast-150"
                  : card.rarity === "SSR"
                  ? "drop-shadow-[0_0_12px_rgba(245,196,81,0.45)]"
                  : ""
              }`}
            />
          ) : null}

          {locked && (
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="px-1.5 py-0.5 bg-pitch/85 border border-manga-white/25 font-mono text-[9px] tracking-[0.2em] text-manga-white/70">
                LOCKED
              </span>
            </div>
          )}
        </div>
      </div>

      {/* NAMEPLATE BANNER */}
      <div
        className={`relative z-20 mx-auto w-[84%] text-center border-y ${
          size === "xs"
            ? "py-[1px]"
            : size === "sm"
            ? "py-[2px]"
            : "py-[3px]"
        }`}
        style={{
          borderColor: locked
            ? "rgba(148,163,184,0.22)"
            : card.rarity === "SSR"
            ? "rgba(245,196,81,0.65)"
            : `${meta.borderColor}66`,
          background: locked
            ? "rgba(5,5,7,0.75)"
            : "linear-gradient(90deg, transparent, rgba(5,5,7,0.82) 18%, rgba(5,5,7,0.82) 82%, transparent)",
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
              ? "#64748B"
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
            <div className="flex items-center gap-2 font-mono text-[8px] text-manga-white/85">
              <span>ATK {computed.attackUltPower}</span>
              <span>DEF {computed.defenseUltPower}</span>
            </div>
          )}
          {!locked && owned && (
            <span className="font-mono text-[7px] text-manga-white/55">
              LV.{owned.level}
            </span>
          )}
        </div>
      ) : (
        <div
          className={`relative z-10 flex-1 w-[82%] mx-auto flex flex-col justify-start ${
            isCompact ? "pt-1 pb-4" : isLarge ? "pt-2.5 pb-7" : "pt-1.5 pb-5"
          }`}
        >
          <div
            className={`grid grid-cols-2 gap-x-2 ${
              isCompact
                ? "text-[9px] leading-[1.28]"
                : isLarge
                ? "text-sm leading-[1.35] gap-x-4"
                : "text-[11px] leading-[1.32]"
            } font-mono`}
          >
            {/* Left Column: PAC, SHO, PAS */}
            <div className="flex flex-col border-r border-manga-white/15 pr-1.5">
              <StatRow label="PAC" value={locked ? "--" : computed.stats.pac} accent={card.rarity === "SSR"} />
              <StatRow label="SHO" value={locked ? "--" : computed.stats.sho} accent={card.rarity === "SSR"} />
              <StatRow label="PAS" value={locked ? "--" : computed.stats.pas} accent={card.rarity === "SSR"} />
            </div>

            {/* Right Column: DRI, DEF, PHY */}
            <div className="flex flex-col pl-1">
              <StatRow label="DRI" value={locked ? "--" : computed.stats.dri} accent={card.rarity === "SSR"} />
              <StatRow label="DEF" value={locked ? "--" : computed.stats.def} accent={card.rarity === "SSR"} />
              <StatRow label="PHY" value={locked ? "--" : computed.stats.phy} accent={card.rarity === "SSR"} />
            </div>
          </div>

          {/* Footer: Position Affinity or Level */}
          <div className="mt-auto flex items-center justify-center gap-1.5 pt-1">
            {assignedRole ? (
              <AffinityPill affinity={computed.affinity} />
            ) : !locked && owned ? (
              <span
                className={`font-mono tracking-widest uppercase ${
                  isLarge ? "text-[11px]" : "text-[9px]"
                } text-manga-white/60`}
              >
                LV.{owned.level} // {card.jerseyNumber}
              </span>
            ) : (
              <span className="font-mono text-[8px] tracking-widest uppercase text-manga-white/40">
                {locked ? "UNCOLLECTED" : card.jerseyNumber}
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
}: {
  label: string;
  value: number | string;
  accent: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={`font-extrabold ${
          accent ? "text-amber-200" : "text-manga-white"
        }`}
      >
        {value}
      </span>
      <span className="text-manga-white/60 tracking-wider">{label}</span>
    </div>
  );
}
