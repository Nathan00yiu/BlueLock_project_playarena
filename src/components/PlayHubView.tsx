"use client";

import React from "react";
import { CARD_BY_ID } from "@/data/characters";
import { RIVAL_STAGES } from "@/data/stages";
import { STORY_CHAPTERS } from "@/data/story";
import { INFINITY_TOTAL_FLOORS } from "@/engine/infinityTower";
import { useGameStore } from "@/store/gameStore";
import { IconBook, IconSwords, IconTower } from "./GameIcons";

export type PlayMode = "MATCH" | "STORY" | "INFINITY";

interface PlayHubViewProps {
  onSelectMode: (mode: PlayMode) => void;
}

export default function PlayHubView({ onSelectMode }: PlayHubViewProps) {
  const { state } = useGameStore();

  const pveCleared = RIVAL_STAGES.filter((s) =>
    state.clearedStages.includes(s.id)
  ).length;
  const storyCleared = STORY_CHAPTERS.filter((c) =>
    state.clearedStages.includes(c.stage.id)
  ).length;
  const towerBest = state.infinityTower?.bestEverFloor ?? 0;
  const towerCurrent = state.infinityTower?.highestClearedFloor ?? 0;

  const modes: {
    id: PlayMode;
    icon: React.ComponentType<{ className?: string }>;
    tag: string;
    title: string;
    progressLabel: string;
    progressValue: string;
    pct: number;
    accent: string;
    bgFrom: string;
    cardId: string;
    cta: string;
  }[] = [
    {
      id: "MATCH",
      icon: IconSwords,
      tag: "PVE · PVP",
      title: "11v11 MATCH",
      progressLabel: "STAGES",
      progressValue: `${pveCleared} / ${RIVAL_STAGES.length}`,
      pct: Math.round((pveCleared / Math.max(1, RIVAL_STAGES.length)) * 100),
      accent: "#00D1FF",
      bgFrom: "rgba(0, 209, 255, 0.22)",
      cardId: "isagi_ur",
      cta: "PLAY",
    },
    {
      id: "STORY",
      icon: IconBook,
      tag: "18 CH",
      title: "STORY MODE",
      progressLabel: "CHAPTERS",
      progressValue: `${storyCleared} / ${STORY_CHAPTERS.length}`,
      pct: Math.round((storyCleared / Math.max(1, STORY_CHAPTERS.length)) * 100),
      accent: "#F5C451",
      bgFrom: "rgba(245, 196, 81, 0.22)",
      cardId: "rin_ssr",
      cta: "STORY",
    },
    {
      id: "INFINITY",
      icon: IconTower,
      tag: "40F · WEEKLY",
      title: "INFINITY TOWER",
      progressLabel: `BEST (RUN ${towerCurrent}F)`,
      progressValue: `${towerBest}F / ${INFINITY_TOTAL_FLOORS}F`,
      pct: Math.round((towerBest / INFINITY_TOTAL_FLOORS) * 100),
      accent: "#FF3B7F",
      bgFrom: "rgba(255, 59, 127, 0.24)",
      cardId: "kaiser_ur",
      cta: "CLIMB",
    },
  ];

  return (
    <section className="mob-page animate-view-enter max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-6">
      {/* Compact Header */}
      <div className="border border-ego-cyan/35 bg-[#060c18]/90 px-5 sm:px-7 py-4 flex items-center justify-between gap-4">
        <h1 className="font-impact text-4xl sm:text-5xl font-black uppercase tracking-tight leading-none">
          PLAY
        </h1>
      </div>

      {/* 3 Mode Selection Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {modes.map((mode) => {
          const featured = CARD_BY_ID[mode.cardId] ?? CARD_BY_ID["isagi_n"];
          const art =
            featured?.cutoutImage || featured?.thumbImage || featured?.panelImage;
          const ModeIcon = mode.icon;

          return (
            <button
              key={mode.id}
              type="button"
              onClick={() => onSelectMode(mode.id)}
              className="group relative border-2 text-left flex flex-col justify-between overflow-hidden min-h-[320px] lg:min-h-[370px] transition-all duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ego-cyan cursor-pointer"
              style={{
                borderColor: `${mode.accent}66`,
                background: `radial-gradient(ellipse 90% 65% at 70% 25%, ${mode.bgFrom} 0%, #070b14 70%, #05070d 100%)`,
              }}
            >
              {/* Subtle halftone overlay */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 halftone-overlay opacity-20"
              />

              {/* Background Character Showcase Art */}
              {art && (
                <img
                  src={art}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute right-[-8%] bottom-[52px] h-[78%] w-auto object-contain object-bottom opacity-45 group-hover:opacity-75 group-hover:scale-[1.06] transition-all duration-300 drop-shadow-[0_12px_28px_rgba(0,0,0,0.85)]"
                />
              )}

              {/* Dark gradient scrim for crisp text readability */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#050811]/95 via-[#050811]/72 to-transparent"
              />

              {/* Content Top */}
              <div className="relative z-10 p-5 sm:p-6 space-y-2.5 max-w-[78%]">
                <div
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-pitch"
                  style={{ backgroundColor: mode.accent }}
                >
                  <ModeIcon className="w-3.5 h-3.5" />
                  <span>{mode.tag}</span>
                </div>
                <h2 className="font-impact text-4xl lg:text-5xl font-black uppercase tracking-wide leading-[0.92] text-manga-white">
                  {mode.title}
                </h2>
              </div>

              {/* Content Bottom: Progress + CTA */}
              <div className="relative z-10 p-5 sm:p-6 pt-4 space-y-3 bg-gradient-to-t from-[#05070d] via-[#05070d]/90 to-transparent">
                <div className="space-y-1.5 font-mono">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.16em]">
                    <span className="text-manga-white/55">{mode.progressLabel}</span>
                    <span className="font-bold" style={{ color: mode.accent }}>
                      {mode.progressValue}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-manga-white/10 overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, mode.pct)}%`,
                        backgroundColor: mode.accent,
                      }}
                    />
                  </div>
                </div>

                <div
                  className="manga-cut-badge w-full min-h-[44px] flex items-center justify-center font-mono text-xs font-bold uppercase tracking-[0.2em] text-pitch transition-all group-hover:brightness-110"
                  style={{ backgroundColor: mode.accent }}
                >
                  {mode.cta} &rarr;
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
