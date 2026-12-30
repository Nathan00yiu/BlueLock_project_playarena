"use client";

import React from "react";

interface SelectionArrowProps {
  size?: "sm" | "md";
  color?: string;
}

/**
 * High-contrast animated "you picked this" arrow: three chevrons light up in sequence
 * (a downward flowing effect) while the whole arrow bobs toward its target.
 * Pure CSS animation, zero JS per frame. Respects prefers-reduced-motion.
 */
export default function SelectionArrow({
  size = "md",
  color = "#FFD84D",
}: SelectionArrowProps) {
  const w = size === "sm" ? 22 : 30;
  const h = size === "sm" ? 26 : 34;

  return (
    <span className="selection-arrow inline-flex flex-col items-center pointer-events-none">
      <svg
        width={w}
        height={h}
        viewBox="0 0 24 28"
        fill="none"
        aria-hidden="true"
        style={{
          filter: `drop-shadow(0 0 3px ${color}) drop-shadow(0 0 9px ${color}aa) drop-shadow(0 1px 2px rgba(0,0,0,0.95))`,
        }}
      >
        {[0, 1, 2].map((i) => (
          <path
            key={i}
            className="selection-arrow-chevron"
            style={{ animationDelay: `${i * 0.18}s` }}
            d={`M3 ${2 + i * 8} L12 ${9 + i * 8} L21 ${2 + i * 8}`}
            stroke={color}
            strokeWidth="3.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
      </svg>
    </span>
  );
}
