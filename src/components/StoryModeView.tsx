"use client";

import React, { useMemo, useState } from "react";
import { CARD_BY_ID, type AuraShaderPreset } from "@/data/characters";
import {
  STORY_ARCS,
  STORY_CHAPTERS,
  type StoryChapter,
} from "@/data/story";
import { computeTeamSummary } from "@/engine/stats";
import { useGameStore } from "@/store/gameStore";
import MatchArena from "./MatchArena";
import FifaCard from "./FifaCard";

interface StoryModeViewProps {
  onAuraOverride?: (preset: AuraShaderPreset | null) => void;
  onAudioChange?: (enabled: boolean) => void;
  onMatchActiveChange?: (active: boolean) => void;
  onGoToSquad: () => void;
  onGoToScout: () => void;
  onRunImpactTransition?: (
    onUnderCover?: () => void,
    onComplete?: () => void
  ) => void;
}

export default function StoryModeView({
  onAuraOverride,
  onAudioChange,
  onMatchActiveChange,
  onGoToSquad,
  onGoToScout,
  onRunImpactTransition,
}: StoryModeViewProps) {
  const { state, selectTeam } = useGameStore();
  const [selectedChapter, setSelectedChapter] = useState<StoryChapter | null>(null);
  const [activeChapter, setActiveChapter] = useState<StoryChapter | null>(null);

  const team = computeTeamSummary(state.lineup, state.ownedCards, state.formation);
  const devMode = Boolean(state.devMode);

  const clearedSet = useMemo(
    () => new Set(state.clearedStages),
    [state.clearedStages]
  );

  const clearedCount = useMemo(
    () => STORY_CHAPTERS.filter((ch) => clearedSet.has(ch.id)).length,
    [clearedSet]
  );

  const isChapterUnlocked = (chapter: StoryChapter): boolean => {
    if (devMode) return true;
    if (chapter.chapterNumber === 1) return true;
    const prev = STORY_CHAPTERS.find(
      (c) => c.chapterNumber === chapter.chapterNumber - 1
    );
    return prev ? clearedSet.has(prev.id) : true;
  };

  // Active 11v11 Story Battle inside MatchArena
  if (activeChapter) {
    const nextChapter =
      STORY_CHAPTERS.find(
        (c) => c.chapterNumber === activeChapter.chapterNumber + 1
      ) ?? null;

    return (
      <MatchArena
        key={activeChapter.id}
        initialStage={activeChapter.stage}
        storyContext={{
          chapterNumber: activeChapter.chapterNumber,
          mangaRange: activeChapter.mangaRange,
          title: activeChapter.title,
          victoryQuote: activeChapter.victoryQuote,
          nextChapterTitle: nextChapter
            ? `CH.${String(nextChapter.chapterNumber).padStart(2, "0")} ${nextChapter.stage.name}`
            : null,
        }}
        onExitToStory={() => {
          onAuraOverride?.(null);
          setActiveChapter(null);
        }}
        onPlayNextStory={
          nextChapter
            ? () => {
                setActiveChapter(nextChapter);
              }
            : undefined
        }
        onAuraOverride={onAuraOverride}
        onAudioChange={onAudioChange}
        onMatchActiveChange={onMatchActiveChange}
        onGoToSquad={onGoToSquad}
        onGoToScout={onGoToScout}
        onRunImpactTransition={onRunImpactTransition}
      />
    );
  }

  return (
    <section className="max-w-[1440px] mx-auto px-4 md:px-8 py-6 space-y-6">
      {/* Saga Header */}
      <div className="border border-manga-white/20 bg-pitch/90 p-6 md:p-8 flex flex-wrap items-center justify-between gap-6">
        <div className="max-w-2xl">
          <div className="font-mono text-[10px] tracking-[0.26em] text-amber-300 uppercase">
            BLUE LOCK CHRONICLES // CHAPTER 1 TO LATEST (11 vs 11)
          </div>
          <h1 className="font-impact text-5xl md:text-6xl font-black uppercase tracking-tight mt-1">
            STORY MODE
          </h1>
          <p className="mt-2 font-mono text-xs leading-relaxed text-manga-white/70">
            Relive every iconic Blue Lock saga from{" "}
            <strong className="text-ego-cyan">Building 5 (Ch. 1)</strong> through the{" "}
            <strong className="text-emerald-300">U-20 Japan Match</strong>,{" "}
            <strong className="text-orange-300">Neo Egoist League</strong>, and the{" "}
            <strong className="text-amber-300">Newest World Stage</strong>. Clear each 90-minute 11v11 battle to unlock the next chapter!
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="px-4 py-3 border border-amber-400/45 bg-amber-400/10 font-mono text-xs min-w-[165px]">
            <div className="text-[9px] text-amber-300 uppercase tracking-widest">
              SAGA PROGRESS
            </div>
            <div className="font-impact text-3xl text-manga-white leading-none mt-0.5">
              {clearedCount}{" "}
              <span className="text-manga-white/40">/ {STORY_CHAPTERS.length}</span>
            </div>
            <div className="w-full h-1.5 bg-pitch/80 mt-2 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-300"
                style={{
                  width: `${Math.round((clearedCount / STORY_CHAPTERS.length) * 100)}%`,
                }}
              />
            </div>
          </div>

          <div className="px-4 py-3 border border-manga-white/15 bg-pitch font-mono text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9px] text-ego-cyan uppercase font-bold truncate max-w-[130px]">
                {state.teams[state.activeTeamIndex]?.name ?? "YOUR XI"}
              </span>
              <div className="flex items-center gap-1">
                {state.teams.map((t, idx) => (
                  <button
                    key={`story-team-${t.id}`}
                    type="button"
                    title={`Switch to ${t.name} (${t.formation})`}
                    onClick={() => selectTeam(idx)}
                    className={`px-1.5 py-[1px] text-[9px] font-bold border transition-colors cursor-pointer ${
                      idx === state.activeTeamIndex
                        ? "border-ego-cyan bg-ego-cyan text-pitch"
                        : "border-manga-white/20 text-manga-white/65 hover:border-ego-cyan hover:text-ego-cyan"
                    }`}
                  >
                    T{idx + 1}
                  </button>
                ))}
              </div>
            </div>
            <div className="font-impact text-3xl text-emerald-300 leading-none">
              OVR {team.avgOvr}
            </div>
            <button
              type="button"
              onClick={onGoToSquad}
              className="text-[9px] text-ego-cyan hover:underline uppercase"
            >
              EDIT SQUAD &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* Arc-by-Arc Manga Chapter Timeline */}
      <div className="space-y-8">
        {STORY_ARCS.map((arc) => {
          const chapters = STORY_CHAPTERS.filter((ch) => ch.arcId === arc.id);
          const arcCleared = chapters.filter((ch) => clearedSet.has(ch.id)).length;

          return (
            <div key={arc.id} className="space-y-3">
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b pb-2"
                style={{ borderColor: `${arc.accentColor}55` }}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span
                    className="px-2.5 py-0.5 font-mono text-[10px] font-bold text-pitch uppercase tracking-[0.18em]"
                    style={{ backgroundColor: arc.accentColor }}
                  >
                    {arc.mangaRange}
                  </span>
                  <h2 className="font-impact text-2xl md:text-3xl font-black uppercase tracking-wide">
                    {arc.label}
                  </h2>
                </div>
                <span className="font-mono text-[10px] text-manga-white/60 uppercase tracking-widest">
                  {arcCleared} / {chapters.length} CLEARED
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {chapters.map((ch) => {
                  const unlocked = isChapterUnlocked(ch);
                  const cleared = clearedSet.has(ch.id);
                  const ready = team.avgOvr >= ch.stage.recommendedOvr - 4;

                  return (
                    <button
                      key={ch.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => setSelectedChapter(ch)}
                      className={`group relative text-left border overflow-hidden transition-all flex flex-col justify-between min-h-[210px] ${
                        unlocked
                          ? "bg-pitch/90 hover:-translate-y-0.5 cursor-pointer"
                          : "bg-pitch/50 border-manga-white/10 opacity-55 cursor-not-allowed"
                      }`}
                      style={{
                        borderColor: unlocked
                          ? cleared
                            ? "rgba(52,211,153,0.55)"
                            : `${ch.stage.accentColor}66`
                          : undefined,
                      }}
                    >
                      {/* Manga Panel Backdrop */}
                      <div className="relative h-24 overflow-hidden bg-pitch border-b border-manga-white/10">
                        <img
                          src={ch.bannerPanel}
                          alt={ch.title}
                          className={`w-full h-full object-cover object-center transition-transform duration-500 ${
                            unlocked
                              ? "opacity-65 group-hover:scale-105 group-hover:opacity-85"
                              : "opacity-25 grayscale"
                          }`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-pitch via-pitch/30 to-transparent" />

                        <div className="absolute top-2 left-2.5 right-2.5 flex items-center justify-between gap-2 font-mono text-[9px] font-bold uppercase tracking-wider">
                          <span
                            className="px-2 py-0.5 text-pitch"
                            style={{ backgroundColor: unlocked ? ch.stage.accentColor : "#475569" }}
                          >
                            CH.{String(ch.chapterNumber).padStart(2, "0")} · {ch.mangaRange}
                          </span>

                          {cleared ? (
                            <span className="px-2 py-0.5 bg-emerald-400 text-pitch">
                              CLEARED ✓
                            </span>
                          ) : !unlocked ? (
                            <span className="px-2 py-0.5 bg-pitch/90 border border-manga-white/25 text-manga-white/70">
                              🔒 LOCKED
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 bg-pitch/85 border border-amber-300/60 text-amber-300">
                              {ch.stage.difficulty}
                            </span>
                          )}
                        </div>

                        <div className="absolute bottom-1.5 left-2.5 font-mono text-[9px] uppercase text-manga-white/80 tracking-widest">
                          {ch.stage.name}
                        </div>
                      </div>

                      {/* Chapter Content */}
                      <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                        <div>
                          <h3 className="font-impact text-xl md:text-2xl font-black uppercase leading-tight">
                            {ch.title}
                          </h3>
                          <p className="font-mono text-[10px] text-manga-white/60 leading-relaxed mt-1 line-clamp-2">
                            {ch.synopsis}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-manga-white/10 flex items-center justify-between font-mono text-[10px]">
                          <span className={ready ? "text-emerald-300" : "text-amber-300"}>
                            REC OVR {ch.stage.recommendedOvr}
                          </span>
                          <span className="text-ego-cyan font-bold">
                            ◆ {cleared ? ch.stage.repeatGems : ch.stage.firstClearGems}
                          </span>
                          <span className="text-manga-white/80 group-hover:text-ego-cyan font-bold uppercase">
                            {unlocked ? "BRIEFING →" : "CLEAR PREV"}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Story Chapter Briefing Modal */}
      {selectedChapter && (
        <div
          className="fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setSelectedChapter(null)}
        >
          <div
            className="relative w-full max-w-3xl border-2 bg-pitch overflow-hidden shadow-2xl"
            style={{ borderColor: selectedChapter.stage.accentColor }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Manga Scene Header */}
            <div className="relative h-44 md:h-52 overflow-hidden bg-pitch border-b border-manga-white/15">
              <img
                src={selectedChapter.bannerPanel}
                alt={selectedChapter.title}
                className="w-full h-full object-cover object-center opacity-70"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-pitch via-pitch/55 to-pitch/20" />

              <button
                type="button"
                onClick={() => setSelectedChapter(null)}
                className="absolute top-3 right-3 px-3 py-1 bg-pitch/85 border border-manga-white/30 font-mono text-[10px] hover:border-ego-cyan hover:text-ego-cyan"
              >
                CLOSE [X]
              </button>

              <div className="absolute bottom-4 left-5 right-5 space-y-1">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest">
                  <span
                    className="px-2 py-0.5 text-pitch"
                    style={{ backgroundColor: selectedChapter.stage.accentColor }}
                  >
                    CHAPTER {selectedChapter.chapterNumber} // {selectedChapter.mangaRange}
                  </span>
                  <span className="px-2 py-0.5 bg-pitch/80 border border-manga-white/25 text-manga-white">
                    {selectedChapter.stage.difficulty}
                  </span>
                </div>
                <h2 className="font-impact text-3xl md:text-5xl font-black uppercase leading-none">
                  {selectedChapter.title}
                </h2>
              </div>
            </div>

            <div className="p-5 md:p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
                <div className="md:col-span-8 space-y-3">
                  <p className="font-mono text-xs leading-relaxed text-manga-white/75">
                    {selectedChapter.synopsis}
                  </p>

                  {/* Pre-Match Manga Quote Box */}
                  <div
                    className="border-l-4 bg-pitch/80 border border-manga-white/10 p-3 font-mono text-xs"
                    style={{ borderLeftColor: selectedChapter.introQuote.accentColor }}
                  >
                    <div
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: selectedChapter.introQuote.accentColor }}
                    >
                      {selectedChapter.introQuote.speaker}{" "}
                      <span className="text-manga-white/45">
                        // {selectedChapter.introQuote.role}
                      </span>
                    </div>
                    <p className="mt-1 italic text-manga-white/90 leading-relaxed">
                      &ldquo;{selectedChapter.introQuote.line}&rdquo;
                    </p>
                  </div>

                  {/* Opponent & Rewards */}
                  <div className="flex flex-wrap items-center gap-3 font-mono text-[11px]">
                    <span className="px-2.5 py-1 border border-manga-white/20 text-manga-white/80">
                      OPPONENT: <strong>{selectedChapter.stage.name}</strong>
                    </span>
                    <span className="px-2.5 py-1 border border-emerald-400/50 text-emerald-300">
                      REC OVR: {selectedChapter.stage.recommendedOvr}
                    </span>
                    <span className="px-2.5 py-1 border border-ego-cyan/50 text-ego-cyan font-bold">
                      ◆{" "}
                      {clearedSet.has(selectedChapter.id)
                        ? selectedChapter.stage.repeatGems
                        : selectedChapter.stage.firstClearGems}{" "}
                      {clearedSet.has(selectedChapter.id) ? "REPEAT" : "1ST CLEAR"}
                    </span>
                  </div>
                </div>

                {/* Featured Rival Ace Card */}
                {CARD_BY_ID[selectedChapter.stage.featuredCardId] && (
                  <div className="md:col-span-4 flex flex-col items-center">
                    <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-manga-white/50 mb-1.5">
                      RIVAL ACE
                    </span>
                    <FifaCard
                      card={CARD_BY_ID[selectedChapter.stage.featuredCardId]}
                      owned={state.ownedCards[selectedChapter.stage.featuredCardId]}
                      locked={!state.ownedCards[selectedChapter.stage.featuredCardId]}
                      size="sm"
                    />
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-manga-white/15 flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-[10px] text-manga-white/50 uppercase">
                  90&apos; FULL 11v11 MATCH · 5 ULTS PER HALF · HALFTIME SUBS
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const ch = selectedChapter;
                    setSelectedChapter(null);
                    setActiveChapter(ch);
                  }}
                  className="manga-cut-badge px-7 py-3 bg-amber-400 text-pitch font-mono text-xs font-bold uppercase tracking-[0.2em] hover:bg-amber-300 transition-colors"
                >
                  KICK OFF CHAPTER {selectedChapter.chapterNumber} &rarr;
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
