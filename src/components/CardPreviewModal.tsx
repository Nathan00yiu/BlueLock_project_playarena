"use client";

import React, { useEffect, useState } from "react";
import {
  RARITY_META,
  type CharacterCard,
} from "@/data/characters";
import {
  computeCardStats,
  type OwnedCardState,
} from "@/engine/stats";
import { useGameStore } from "@/store/gameStore";
import FifaCard from "./FifaCard";

interface CardPreviewModalProps {
  card: CharacterCard;
  onClose: () => void;
  onGoToScout?: () => void;
  /** Optional external owned state (used when inspecting another player's squad in World Panel) */
  overrideOwned?: OwnedCardState;
  /** Hides dev mutation controls when inspecting another player's card */
  readOnly?: boolean;
}

export default function CardPreviewModal({
  card,
  onClose,
  onGoToScout,
  overrideOwned,
  readOnly = false,
}: CardPreviewModalProps) {
  const { state, unlockCard, maxCard, adjustCardStars } = useGameStore();
  const devMode = !readOnly && Boolean(state.devMode);
  const owned = overrideOwned ?? state.ownedCards[card.id];
  const isLocked = !owned;

  const [previewMax, setPreviewMax] = useState(false);
  const [hideLockOverlay, setHideLockOverlay] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const effectiveStatState: OwnedCardState | undefined = previewMax
    ? {
        cardId: card.id,
        level: 1,
        stars: 5,
        copies: 6,
        obtainedAt: 0,
      }
    : owned;

  const computed = computeCardStats(card, effectiveStatState);

  return (
    <div
      className="cpm-backdrop fixed inset-0 z-[90] bg-pitch/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="cpm-dialog animate-modal-pop bl-panel relative w-full max-w-3xl border p-5 md:p-8 shadow-[0_0_60px_rgba(0,209,255,0.24)]"
        style={{ borderColor: `${card.accentColor}88` }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="cpm-close-btn absolute top-4 right-4 z-20 px-3 py-1 border border-manga-white/25 font-mono text-xs hover:border-ego-cyan hover:text-ego-cyan"
        >
          CLOSE [X]
        </button>

        <div className="cpm-grid grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          {/* Left Column: Large FIFA Card + Stat / Lock Preview Toggles */}
          <div className="cpm-left md:col-span-5 flex flex-col items-center gap-3">
            <div className="cpm-card-frame">
              <div className="cpm-card-scaler">
                <FifaCard
                  card={card}
                  owned={effectiveStatState}
                  locked={isLocked && !previewMax}
                  hideLockOverlay={hideLockOverlay}
                  size="lg"
                  badgeText={
                    previewMax
                      ? "MAX ★5"
                      : owned
                      ? owned.stars > 0
                        ? `★${owned.stars} LB`
                        : "OWNED"
                      : undefined
                  }
                />
              </div>
            </div>

            {/* Interactive Preview Controls (Base/Current vs Max ★5 Limit Break + Lock Overlay Toggle) */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setPreviewMax(false)}
                className={`px-2.5 py-1 border uppercase tracking-wider transition-colors ${
                  !previewMax
                    ? "bg-ego-cyan text-pitch border-ego-cyan font-bold"
                    : "border-manga-white/20 text-manga-white/65 hover:border-ego-cyan"
                }`}
              >
                {owned ? `CURRENT (★${owned.stars})` : "BASE ★0"}
              </button>

              <button
                type="button"
                onClick={() => setPreviewMax(true)}
                className={`px-2.5 py-1 border uppercase tracking-wider transition-colors ${
                  previewMax
                    ? "bg-amber-400 text-pitch border-amber-400 font-bold"
                    : "border-manga-white/20 text-manga-white/65 hover:border-amber-400"
                }`}
              >
                MAX ★5
              </button>

              {isLocked && !previewMax && (
                <button
                  type="button"
                  onClick={() => setHideLockOverlay((v) => !v)}
                  className={`px-2.5 py-1 border uppercase tracking-wider transition-colors ${
                    hideLockOverlay
                      ? "border-emerald-400 text-emerald-300 bg-emerald-400/15"
                      : "border-amber-400/50 text-amber-200 hover:border-amber-300"
                  }`}
                >
                  {hideLockOverlay ? "SHOW LOCK" : "CLEAN ART"}
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Bio, Manga Scene, Full Attack/Defense Ults, Upgrade / Scout CTA */}
          <div className="cpm-right md:col-span-7 space-y-4">
            <div className="pr-16">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase">
                <span
                  className="px-2 py-0.5 font-bold text-pitch"
                  style={{
                    backgroundColor: RARITY_META[card.rarity].color,
                  }}
                >
                  {card.rarity} // {RARITY_META[card.rarity].fullName}
                </span>
                <span className="px-2 py-0.5 border border-emerald-400/50 text-emerald-300">
                  BEST: {card.bestPosition} ({card.positionLabel}) +20%
                </span>
                {card.secondaryPosition && (
                  <span className="px-2 py-0.5 border border-sky-400/40 text-sky-300">
                    SUB: {card.secondaryPosition} +5%
                  </span>
                )}
                {isLocked && (
                  <span className="px-2 py-0.5 border border-amber-400/50 bg-amber-400/10 text-amber-200">
                    LOCKED PREVIEW
                  </span>
                )}
              </div>

              <h2 className="font-impact text-4xl font-black uppercase mt-2">
                {card.name}
              </h2>
              <div className="font-mono text-xs text-manga-white/60">
                {card.japaneseName} // {card.epithet} // {card.jerseyNumber}
              </div>
            </div>

            {/* Manga Panel Scene Banner (always crisp & visible in preview!) */}
            {card.panelImage && (
              <div className="cpm-panel-banner relative h-28 overflow-hidden border border-manga-white/15 bg-pitch">
                <img
                  src={card.panelImage}
                  alt={`${card.name} manga scene`}
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-pitch/90 via-transparent to-transparent" />
                <span className="absolute bottom-1.5 left-2.5 font-mono text-[9px] tracking-[0.2em] uppercase text-manga-white/75">
                  SIGNATURE MANGA CUT-IN
                </span>
              </div>
            )}

            {/* Signature Ults (1 Ult for N/R/SR; 2 Ults for SSR/UR — each usable once per half!) */}
            <div
              className={`cpm-ult-grid grid grid-cols-1 ${
                card.ults.length > 1 ? "sm:grid-cols-2" : ""
              } gap-3 font-mono text-xs`}
            >
              {card.ults.map((ult, idx) => {
                const catStyle =
                  ult.category === "SHOOT"
                    ? {
                        border: "border-amber-400/50 bg-amber-400/5",
                        text: "text-amber-300",
                        div: "border-amber-400/25",
                        label: "SHOOT ULT",
                      }
                    : ult.category === "PASS"
                    ? {
                        border: "border-purple-400/50 bg-purple-400/5",
                        text: "text-purple-300",
                        div: "border-purple-400/25",
                        label: "PASS ULT",
                      }
                    : ult.category === "DRIBBLE"
                    ? {
                        border: "border-ego-cyan/50 bg-ego-cyan/5",
                        text: "text-ego-cyan",
                        div: "border-ego-cyan/25",
                        label: "DRIBBLE ULT",
                      }
                    : {
                        border: "border-emerald-400/50 bg-emerald-400/5",
                        text: "text-emerald-300",
                        div: "border-emerald-400/25",
                        label: "DEFENSE ULT",
                      };

                const power =
                  ult.category === "DEFENSE"
                    ? Math.round(
                        computed.baseDefensePower *
                          ult.multiplier *
                          computed.affinityMultiplier
                      )
                    : Math.round(
                        computed.baseAttackPower *
                          ult.multiplier *
                          computed.affinityMultiplier
                      );

                return (
                  <div
                    key={ult.id}
                    className={`cpm-ult-card border p-3.5 flex flex-col justify-between ${catStyle.border}`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-widest ${catStyle.text}`}
                        >
                          {catStyle.label} #{idx + 1} (x{ult.multiplier.toFixed(2)})
                        </span>
                        <span className="px-1.5 py-[1px] border border-manga-white/20 text-[8.5px] text-manga-white/60 uppercase">
                          1× / HALF
                        </span>
                      </div>
                      <div className="font-bold text-sm text-manga-white mt-1">
                        {ult.name}
                      </div>
                      <div className="text-[10.5px] text-manga-white/65 mt-1 leading-relaxed">
                        {ult.description}
                      </div>
                    </div>
                    <div
                      className={`mt-2.5 pt-2 border-t font-bold flex items-center justify-between ${catStyle.div} ${catStyle.text}`}
                    >
                      <span className="text-[10px] text-manga-white/60">
                        {previewMax ? "MAX ULT PWR:" : "ULT PWR:"}
                      </span>
                      <span className="text-sm">{power}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer: Limit Break Progress (power grows solely by pulling duplicates in Scout!) */}
            {owned ? (
              <div className="pt-3 border-t border-manga-white/15 flex flex-wrap items-center justify-between gap-3">
                <div className="font-mono text-xs space-y-0.5">
                  <div>
                    <span className="text-manga-white/60">LIMIT BREAK: </span>
                    <span className="text-amber-300 font-bold tracking-wider">
                      {"★".repeat(owned.stars)}
                      {"☆".repeat(5 - owned.stars)}
                    </span>
                    <span className="text-manga-white/55 ml-2">
                      (★{owned.stars} / ★5 · {owned.copies}{" "}
                      {owned.copies === 1 ? "COPY" : "COPIES"})
                    </span>
                  </div>
                  <div className="text-[10px] text-manga-white/55">
                    {readOnly
                      ? `Inspecting player card — Limit Break ★${owned.stars} / ★5`
                      : owned.stars >= 5
                      ? "MAX LIMIT BREAK ★5 REACHED!"
                      : "Pull duplicate copies in SCOUT to increase Limit Break stars & stats."}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {devMode && (
                    <>
                      <button
                        type="button"
                        disabled={owned.stars <= 0}
                        onClick={() => adjustCardStars(card.id, -1)}
                        className={`px-3 py-2 border font-mono text-xs font-bold uppercase whitespace-nowrap transition-colors ${
                          owned.stars > 0
                            ? "border-rose-400/70 text-rose-300 hover:bg-rose-500/20"
                            : "border-manga-white/15 text-manga-white/30 cursor-not-allowed"
                        }`}
                      >
                        -1 ★
                      </button>
                      <button
                        type="button"
                        disabled={owned.stars >= 5}
                        onClick={() => adjustCardStars(card.id, 1)}
                        className={`px-3 py-2 border font-mono text-xs font-bold uppercase whitespace-nowrap transition-colors ${
                          owned.stars < 5
                            ? "border-emerald-400/80 text-emerald-300 hover:bg-emerald-400/20"
                            : "border-manga-white/15 text-manga-white/30 cursor-not-allowed"
                        }`}
                      >
                        +1 ★
                      </button>
                    </>
                  )}
                  {owned.stars < 5 && onGoToScout && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToScout();
                      }}
                      className="manga-cut-badge px-4 py-2 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-manga-white"
                    >
                      SCOUT DUPES &rarr;
                    </button>
                  )}
                  {devMode && owned.stars < 5 && (
                    <button
                      type="button"
                      onClick={() => maxCard(card.id)}
                      className="px-3 py-2 bg-emerald-400 text-pitch font-mono text-xs font-bold uppercase whitespace-nowrap hover:bg-emerald-300"
                    >
                      SET ★5
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="pt-3 border-t border-manga-white/15 flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-xs text-manga-white/70">
                  {devMode
                    ? "Dev Mode ON — unlock this card instantly!"
                    : "Locked in your Egoist Vault — unlock via Blue Lock Man Scout!"}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {devMode && (
                    <button
                      type="button"
                      onClick={() => unlockCard(card.id)}
                      className="manga-cut-badge shrink-0 whitespace-nowrap px-4 py-2.5 bg-emerald-400 text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-emerald-300 transition-colors"
                    >
                      UNLOCK CARD (DEV)
                    </button>
                  )}
                  {onGoToScout && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToScout();
                      }}
                      className="manga-cut-badge shrink-0 whitespace-nowrap px-5 py-2.5 bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-wider hover:bg-manga-white transition-colors"
                    >
                      SCOUT NOW &rarr;
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
