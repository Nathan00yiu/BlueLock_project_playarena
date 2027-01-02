"use client";

import React, { useId } from "react";
import { withBasePath } from "@/lib/assetPath";

interface FootballPitchSurfaceProps {
  /** Accent tint for outer stadium floodlight glow & Blue Lock pitch framing */
  theme?: "bluelock" | "rival";
  /** Optional subtle center-circle Blue Lock emblem watermark */
  showCenterEmblem?: boolean;
  /** Optional live-match phase tint for subtle attacking/defending box highlight */
  highlightSide?: "left" | "right" | null;
  highlightColor?: "cyan" | "rose";
  /** Extra SVG elements rendered directly in the 0..100 pitch coordinate space */
  children?: React.ReactNode;
}

/**
 * Realistic top-down stadium grass-green football pitch with mowed vertical turf stripes,
 * crisp white regulation lines (touchlines, halfway line, true-aspect center circle + spot,
 * 18-yard boxes, 6-yard goal boxes, penalty spots, penalty D-arcs, corner quarter-arcs,
 * and protruding white netted goals) fused with Blue Lock blue stadium floodlighting.
 */
export default function FootballPitchSurface({
  theme = "bluelock",
  showCenterEmblem = true,
  highlightSide = null,
  highlightColor = "cyan",
  children,
}: FootballPitchSurfaceProps) {
  const uid = useId().replace(/:/g, "");
  const isRival = theme === "rival";

  // 12 vertical alternating mowed grass stripes spanning the full stadium field
  const stripeCount = 12;
  const stripeW = 160 / stripeCount;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Base Real Grass Mowed Turf Stripes + Stadium Floodlighting */}
      <svg
        viewBox="0 0 160 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          {/* Subtle grass blade grain */}
          <pattern
            id={`turf-grain-${uid}`}
            width="4"
            height="4"
            patternUnits="userSpaceOnUse"
          >
            <rect width="4" height="4" fill="transparent" />
            <circle cx="1" cy="1" r="0.35" fill="rgba(255,255,255,0.045)" />
            <circle cx="3" cy="2.6" r="0.35" fill="rgba(0,0,0,0.08)" />
            <circle cx="2" cy="3.5" r="0.3" fill="rgba(255,255,255,0.035)" />
          </pattern>

          {/* Overhead stadium floodlight glow (lush sunlit center, rich edges) */}
          <radialGradient
            id={`stadium-light-${uid}`}
            cx="50%"
            cy="50%"
            r="68%"
          >
            <stop offset="0%" stopColor="#28b83f" stopOpacity="0.22" />
            <stop offset="58%" stopColor="#0a4a16" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#031308" stopOpacity="0.58" />
          </radialGradient>

          {/* Blue Lock Blue perimeter stadium floodlight rim */}
          <radialGradient
            id={`bluelock-rim-${uid}`}
            cx="50%"
            cy="50%"
            r="74%"
          >
            <stop offset="54%" stopColor="#0066FF" stopOpacity="0" />
            <stop
              offset="88%"
              stopColor={isRival ? "#FF1E56" : "#0066FF"}
              stopOpacity={isRival ? "0.14" : "0.18"}
            />
            <stop
              offset="100%"
              stopColor={isRival ? "#FF1E56" : "#00D1FF"}
              stopOpacity={isRival ? "0.28" : "0.34"}
            />
          </radialGradient>

          {/* Crisp white football goal net mesh */}
          <pattern
            id={`goal-net-${uid}`}
            width="1.35"
            height="1.65"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 1.35 0 L 0 0 0 1.65"
              fill="none"
              stroke="rgba(248,250,252,0.88)"
              strokeWidth="0.28"
            />
          </pattern>

          {/* Subtle turf shadow beneath chalk lines so white paint feels grounded on grass */}
          <filter
            id={`chalk-shadow-${uid}`}
            x="-5%"
            y="-5%"
            width="110%"
            height="110%"
          >
            <feDropShadow
              dx="0"
              dy="0.35"
              stdDeviation="0.35"
              floodColor="#021807"
              floodOpacity="0.55"
            />
          </filter>
        </defs>

        {/* Outer Stadium Grass Apron + Alternating Vertical Mowed Stripes */}
        {Array.from({ length: stripeCount }).map((_, idx) => {
          const isLight = idx % 2 === 1;
          return (
            <rect
              key={idx}
              x={idx * stripeW}
              y={0}
              width={stripeW + 0.15}
              height={100}
              fill={isLight ? "#158227" : "#0d631c"}
            />
          );
        })}

        {/* Fine Grass Grain + Stadium Floodlight Depth + Blue Lock Perimeter Rim */}
        <rect width="160" height="100" fill={`url(#turf-grain-${uid})`} />
        <rect width="160" height="100" fill={`url(#stadium-light-${uid})`} />
        <rect width="160" height="100" fill={`url(#bluelock-rim-${uid})`} />

        {/* Optional Penalty Area Tactical Highlight (aligned to live PA zone 18% width) */}
        {highlightSide === "right" && (
          <rect
            x="131"
            y="20"
            width="24.5"
            height="60"
            fill={
              highlightColor === "cyan"
                ? "rgba(0, 209, 255, 0.16)"
                : "rgba(255, 30, 86, 0.18)"
            }
          />
        )}
        {highlightSide === "left" && (
          <rect
            x="4.5"
            y="20"
            width="24.5"
            height="60"
            fill={
              highlightColor === "rose"
                ? "rgba(255, 30, 86, 0.2)"
                : "rgba(0, 209, 255, 0.16)"
            }
          />
        )}

        {/* Left & Right Protruding Netted Goals (just like the reference stadium field) */}
        <g>
          {/* Left Goal */}
          <rect
            x="1.1"
            y="40.5"
            width="3.4"
            height="19"
            fill="rgba(5, 16, 12, 0.45)"
          />
          <rect
            x="1.1"
            y="40.5"
            width="3.4"
            height="19"
            fill={`url(#goal-net-${uid})`}
            stroke="#F8FAFC"
            strokeWidth="0.65"
            vectorEffect="non-scaling-stroke"
          />
          {/* Right Goal */}
          <rect
            x="155.5"
            y="40.5"
            width="3.4"
            height="19"
            fill="rgba(5, 16, 12, 0.45)"
          />
          <rect
            x="155.5"
            y="40.5"
            width="3.4"
            height="19"
            fill={`url(#goal-net-${uid})`}
            stroke="#F8FAFC"
            strokeWidth="0.65"
            vectorEffect="non-scaling-stroke"
          />
        </g>

        {/* Crisp White Regulation Chalk Lines (edge-to-edge aligned with live coordinates) */}
        <g
          fill="none"
          stroke="#F8FAFC"
          strokeWidth="2.1"
          strokeLinecap="square"
          strokeLinejoin="miter"
          filter={`url(#chalk-shadow-${uid})`}
          opacity="0.94"
        >
          {/* Outer Touchlines & Goal Lines */}
          <rect
            x="4.5"
            y="4"
            width="151"
            height="92"
            vectorEffect="non-scaling-stroke"
          />

          {/* Halfway Line */}
          <line
            x1="80"
            y1="4"
            x2="80"
            y2="96"
            vectorEffect="non-scaling-stroke"
          />

          {/* Left 18-Yard Penalty Area & 6-Yard Goal Box */}
          <rect
            x="4.5"
            y="20"
            width="24.5"
            height="60"
            vectorEffect="non-scaling-stroke"
          />
          <rect
            x="4.5"
            y="35.5"
            width="8.5"
            height="29"
            vectorEffect="non-scaling-stroke"
          />

          {/* Right 18-Yard Penalty Area & 6-Yard Goal Box */}
          <rect
            x="131"
            y="20"
            width="24.5"
            height="60"
            vectorEffect="non-scaling-stroke"
          />
          <rect
            x="147"
            y="35.5"
            width="8.5"
            height="29"
            vectorEffect="non-scaling-stroke"
          />

          {/* Left & Right Penalty Arcs (D-curves outside 18-yard boxes) */}
          <path
            d="M 29 38.5 Q 35.5 50 29 61.5"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M 131 38.5 Q 124.5 50 131 61.5"
            vectorEffect="non-scaling-stroke"
          />

          {/* 4 Corner Quarter-Arcs */}
          <path d="M 4.5 8 Q 7.8 8 7.8 4" vectorEffect="non-scaling-stroke" />
          <path
            d="M 152.2 4 Q 152.2 8 155.5 8"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M 7.8 96 Q 7.8 92 4.5 92"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M 155.5 92 Q 152.2 92 152.2 96"
            vectorEffect="non-scaling-stroke"
          />
        </g>

        {/* Left & Right Penalty Spots */}
        <g fill="#F8FAFC" opacity="0.96">
          <ellipse cx="20.2" cy="50" rx="0.85" ry="1.3" />
          <ellipse cx="139.8" cy="50" rx="0.85" ry="1.3" />
        </g>
      </svg>

      {/* Subtle Blue Lock Pentagon Crest etched into center turf */}
      {showCenterEmblem && (
        <img
          src={withBasePath("/bluelock-arena-mark-transparent.png")}
          alt=""
          className="absolute left-1/2 top-1/2 h-[22%] w-auto -translate-x-1/2 -translate-y-1/2 object-contain opacity-[0.17] mix-blend-screen"
          style={{
            filter: isRival
              ? "hue-rotate(120deg) saturate(1.4) drop-shadow(0 0 10px rgba(255,30,86,0.45))"
              : "brightness(1.45) drop-shadow(0 0 12px rgba(0,209,255,0.6))",
          }}
        />
      )}

      {/* True-Aspect Geometric Center Circle & Center Spot (never distorts into an oval!) */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        className="absolute inset-0 h-full w-full"
      >
        <circle
          cx="50"
          cy="50"
          r="15.5"
          fill="none"
          stroke="#F8FAFC"
          strokeWidth="2.1"
          vectorEffect="non-scaling-stroke"
          opacity="0.94"
        />
        <circle
          cx="50"
          cy="50"
          r="1.45"
          fill="#F8FAFC"
          opacity="0.98"
        />
      </svg>

      {/* Subtle Blue Lock Blue Stadium Ambient Edge Glow */}
      <div
        className="absolute inset-0"
        style={{
          boxShadow: isRival
            ? "inset 0 0 28px rgba(255, 30, 86, 0.22), inset 0 0 0 1px rgba(255, 30, 86, 0.35)"
            : "inset 0 0 30px rgba(0, 209, 255, 0.22), inset 0 0 0 1px rgba(0, 209, 255, 0.38)",
        }}
      />

      {/* Blue Lock Blue Stadium Corner LED Accent Ticks */}
      <div
        className={`absolute left-1 top-1 h-3.5 w-3.5 border-l-2 border-t-2 ${
          isRival ? "border-rose-400/80" : "border-ego-cyan/90"
        }`}
      />
      <div
        className={`absolute right-1 top-1 h-3.5 w-3.5 border-r-2 border-t-2 ${
          isRival ? "border-rose-400/80" : "border-ego-cyan/90"
        }`}
      />
      <div
        className={`absolute bottom-1 left-1 h-3.5 w-3.5 border-b-2 border-l-2 ${
          isRival ? "border-rose-400/80" : "border-ego-cyan/90"
        }`}
      />
      <div
        className={`absolute bottom-1 right-1 h-3.5 w-3.5 border-b-2 border-r-2 ${
          isRival ? "border-rose-400/80" : "border-ego-cyan/90"
        }`}
      />

      {/* Optional 0..100 Coordinate Tactical Overlay Layer (arrows, combo lines, threats) */}
      {children && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full pointer-events-none"
        >
          {children}
        </svg>
      )}
    </div>
  );
}
