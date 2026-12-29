"use client";

import React from "react";
import { FORMATIONS } from "@/data/formations";
import type { MatchState, SelectableOption } from "@/engine/matchEngine";

interface TacticalPitch2DProps {
  match: MatchState;
  options: SelectableOption[];
  flowArmed: boolean;
  lockedInput: boolean;
  onSelectPlayer: (slotIndex: number) => void;
}

export default function TacticalPitch2D({
  match,
  options,
  flowArmed,
  lockedInput,
  onSelectPlayer,
}: TacticalPitch2DProps) {
  const homeForm = FORMATIONS[match.homeFormation];
  const awayForm = FORMATIONS[match.awayFormation];

  const optionBySlot = new Map(options.map((o) => [o.actor.slotIndex, o]));
  const isAttack = match.phase === "ATTACK";

  // Top 5 recommended players for current phase get bright pulse rings on pitch
  const highlightedSlots = new Set(
    options
      .filter((o) => o.isAvailable)
      .slice(0, 5)
      .map((o) => o.actor.slotIndex)
  );

  return (
    <div
      className="relative w-full aspect-[16/9] md:aspect-[21/10] border border-manga-white/25 overflow-hidden select-none"
      style={{
        background:
          "radial-gradient(ellipse 70% 80% at 50% 50%, #091d26 0%, #050a0f 65%, #040508 100%)",
      }}
    >
      {/* Tactical Metavision Grid & Pitch Lines */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id="pitch-grid"
            width="10"
            height="10"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 10 0 L 0 0 0 10"
              fill="none"
              stroke="rgba(0,209,255,0.08)"
              strokeWidth="0.25"
            />
          </pattern>
        </defs>

        <rect width="100" height="100" fill="url(#pitch-grid)" />

        {/* Touchlines & Halfway */}
        <rect
          x="2"
          y="3"
          width="96"
          height="94"
          fill="none"
          stroke="rgba(245,245,245,0.28)"
          strokeWidth="0.45"
        />
        <line
          x1="50"
          y1="3"
          x2="50"
          y2="97"
          stroke="rgba(0,209,255,0.38)"
          strokeWidth="0.4"
        />
        <circle
          cx="50"
          cy="50"
          r="13"
          fill="none"
          stroke="rgba(0,209,255,0.38)"
          strokeWidth="0.4"
        />

        {/* Home Penalty Box (Left) */}
        <rect
          x="2"
          y="22"
          width="15"
          height="56"
          fill={isAttack ? "none" : "rgba(255,30,86,0.08)"}
          stroke={isAttack ? "rgba(245,245,245,0.3)" : "rgba(255,30,86,0.6)"}
          strokeWidth="0.45"
        />
        <rect
          x="2"
          y="36"
          width="5.5"
          height="28"
          fill="none"
          stroke="rgba(245,245,245,0.35)"
          strokeWidth="0.4"
        />

        {/* Away Penalty Box (Right) */}
        <rect
          x="83"
          y="22"
          width="15"
          height="56"
          fill={isAttack ? "rgba(0,209,255,0.08)" : "none"}
          stroke={isAttack ? "rgba(0,209,255,0.6)" : "rgba(245,245,245,0.3)"}
          strokeWidth="0.45"
        />
        <rect
          x="92.5"
          y="36"
          width="5.5"
          height="28"
          fill="none"
          stroke="rgba(245,245,245,0.35)"
          strokeWidth="0.4"
        />

        {/* Attack / Threat Vector Arrow */}
        {isAttack ? (
          <path
            d="M 55 50 L 90 50"
            stroke="rgba(0,209,255,0.35)"
            strokeWidth="0.6"
            strokeDasharray="2 2"
          />
        ) : (
          <path
            d="M 45 50 L 10 50"
            stroke="rgba(255,30,86,0.45)"
            strokeWidth="0.6"
            strokeDasharray="2 2"
          />
        )}
      </svg>

      {/* Top Pitch Direction Labels */}
      <div className="absolute top-2 left-3 right-3 z-10 flex items-center justify-between font-mono text-[9px] tracking-[0.2em] uppercase pointer-events-none">
        <span className="text-ego-cyan bg-pitch/70 px-2 py-0.5 border border-ego-cyan/30">
          YOUR XI (BLUE LOCK) &rarr;
        </span>
        <span
          className={`px-2.5 py-0.5 font-bold border ${
            isAttack
              ? "bg-ego-cyan/20 border-ego-cyan text-ego-cyan"
              : "bg-rose-500/20 border-rose-500 text-rose-300"
          }`}
        >
          {isAttack
            ? "ATTACK PHASE // CLICK ANY PLAYER TO FIRE ATTACK ULT"
            : "DEFENSE PHASE // CLICK A DEFENDER OR GK TO BLOCK"}
        </span>
        <span className="text-rose-400 bg-pitch/70 px-2 py-0.5 border border-rose-500/30">
          &larr; {match.stage.name}
        </span>
      </div>

      {/* 11 HOME PLAYERS (CLICKABLE ON PITCH!) */}
      {match.homeActors.map((actor) => {
        const slot = homeForm.slots[actor.slotIndex];
        const opt = optionBySlot.get(actor.slotIndex);
        const x = isAttack ? slot.attackX : slot.defenseX;
        const y = isAttack ? slot.attackY : slot.defenseY;
        const available = Boolean(opt?.isAvailable) && !lockedInput && !match.isFinished;
        const isTopPick = highlightedSlots.has(actor.slotIndex) && available;

        return (
          <button
            key={`home-${actor.slotIndex}`}
            type="button"
            disabled={!available}
            onClick={() => onSelectPlayer(actor.slotIndex)}
            title={`${actor.card.name} — ${opt?.ultName} (${
              isAttack ? "ATK" : "DEF"
            } ${opt?.projectedPower})`}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: "translate(-50%, -50%)",
            }}
            className={`absolute z-20 flex flex-col items-center transition-all duration-500 ${
              available
                ? "cursor-pointer hover:scale-125 hover:z-30"
                : "opacity-45 cursor-not-allowed"
            }`}
          >
            {/* Pulsing Action Ring for Top Recommended Players */}
            {isTopPick && (
              <span
                aria-hidden="true"
                className="absolute -inset-1.5 rounded-full animate-ping opacity-35 pointer-events-none"
                style={{
                  backgroundColor: flowArmed
                    ? "#F5C451"
                    : isAttack
                    ? actor.card.accentColor
                    : "#10B981",
                }}
              />
            )}

            <div
              className={`relative w-9 h-9 md:w-11 md:h-11 rounded-full border-2 bg-pitch overflow-hidden flex items-center justify-center transition-shadow ${
                isTopPick
                  ? "shadow-[0_0_16px_rgba(0,209,255,0.8)]"
                  : ""
              }`}
              style={{
                borderColor: flowArmed
                  ? "#F5C451"
                  : isAttack
                  ? actor.card.accentColor
                  : "#10B981",
              }}
            >
              {actor.card.thumbImage ? (
                <img
                  src={actor.card.cutoutImage || actor.card.thumbImage}
                  alt={actor.card.shortName}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <span className="font-impact text-xs font-black text-ego-cyan">
                  {actor.slotLabel}
                </span>
              )}

              {actor.cooldown > 0 && !flowArmed && (
                <div className="absolute inset-0 bg-pitch/75 flex items-center justify-center font-mono text-[8px] font-bold text-amber-300">
                  CD
                </div>
              )}
            </div>

            <div className="mt-0.5 px-1.5 py-[1px] bg-pitch/90 border border-manga-white/25 font-mono text-[8px] leading-tight whitespace-nowrap flex items-center gap-1">
              <span className="font-bold text-manga-white">
                {actor.card.shortName}
              </span>
              <span
                className="font-bold"
                style={{ color: isAttack ? "#00D1FF" : "#34D399" }}
              >
                {opt?.projectedPower}
              </span>
            </div>
          </button>
        );
      })}

      {/* 11 AWAY RIVAL PLAYERS (MIRRORED RIGHT-TO-LEFT) */}
      {match.awayActors.map((actor) => {
        const slot = awayForm.slots[actor.slotIndex];
        // Mirror away X: 100 - homeX, and shift based on phase
        const rawX = isAttack ? slot.defenseX : slot.attackX;
        const x = 100 - rawX;
        const y = isAttack ? slot.defenseY : slot.attackY;
        const isIncomingThreat =
          !isAttack && match.incomingThreat?.awayActorSlot === actor.slotIndex;

        return (
          <div
            key={`away-${actor.slotIndex}`}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              transform: "translate(-50%, -50%)",
            }}
            className={`absolute z-10 flex flex-col items-center transition-all duration-500 ${
              isIncomingThreat ? "scale-125 z-30" : "opacity-85"
            }`}
          >
            {isIncomingThreat && (
              <span
                aria-hidden="true"
                className="absolute -inset-2 rounded-full bg-rose-500/40 animate-ping pointer-events-none"
              />
            )}

            <div
              className={`w-8 h-8 md:w-10 md:h-10 rounded-full border-2 bg-pitch overflow-hidden flex items-center justify-center ${
                isIncomingThreat
                  ? "border-rose-400 shadow-[0_0_20px_rgba(255,30,86,0.9)]"
                  : "border-rose-500/60"
              }`}
            >
              {actor.card.thumbImage ? (
                <img
                  src={actor.card.cutoutImage || actor.card.thumbImage}
                  alt={actor.card.shortName}
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <span className="font-impact text-[10px] text-rose-400">
                  {actor.slotLabel}
                </span>
              )}
            </div>

            <div
              className={`mt-0.5 px-1 py-[1px] font-mono text-[8px] leading-tight whitespace-nowrap ${
                isIncomingThreat
                  ? "bg-rose-600 text-manga-white font-bold"
                  : "bg-pitch/80 text-rose-300/85 border border-rose-500/25"
              }`}
            >
              {actor.card.shortName}
              {isIncomingThreat && ` // ATK ${match.incomingThreat?.threatAttackPower}`}
            </div>
          </div>
        );
      })}

      {/* LIVE FOOTBALL TOKEN */}
      <div
        style={{
          left: `${match.ballX}%`,
          top: `${match.ballY}%`,
          transform: "translate(-50%, -50%)",
        }}
        className="absolute z-30 w-5 h-5 rounded-full bg-manga-white border-2 border-ego-cyan shadow-[0_0_18px_#00D1FF] flex items-center justify-center transition-all duration-500 pointer-events-none"
      >
        <span className="w-2 h-2 rounded-full bg-pitch" />
      </div>
    </div>
  );
}
