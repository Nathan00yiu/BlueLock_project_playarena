"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CARD_BY_ID,
  RARITY_META,
  RARITY_ORDER,
  type CharacterCard,
  type Rarity,
} from "@/data/characters";
import {
  SCOUT_BANNERS,
  SSR_PITY_THRESHOLD,
  type BannerId,
} from "@/engine/gacha";
import { MAX_SCOUT_RECORDS, useGameStore } from "@/store/gameStore";

interface ScoutRecordsModalProps {
  onClose: () => void;
  onPreviewCard?: (card: CharacterCard) => void;
}

const PAGE_SIZE = 10;

function formatPullTime(ts: number): string {
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function ScoutRecordsModal({
  onClose,
  onPreviewCard,
}: ScoutRecordsModalProps) {
  const { state } = useGameStore();
  const [rarityFilter, setRarityFilter] = useState<Rarity | "ALL">("ALL");
  const [bannerFilter, setBannerFilter] = useState<BannerId | "ALL">("ALL");
  const [newOnly, setNewOnly] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const records = state.scoutRecords ?? [];

  const rarityCounts = useMemo(() => {
    const counts: Record<Rarity, number> = { UR: 0, SSR: 0, SR: 0, R: 0, N: 0 };
    for (const r of records) {
      counts[r.rarity] = (counts[r.rarity] ?? 0) + 1;
    }
    return counts;
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (rarityFilter !== "ALL" && r.rarity !== rarityFilter) return false;
      if (bannerFilter !== "ALL" && r.bannerId !== bannerFilter) return false;
      if (newOnly && !r.isNew) return false;
      return Boolean(CARD_BY_ID[r.cardId]);
    });
  }, [records, rarityFilter, bannerFilter, newOnly]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, safePage]);

  const changeRarity = (next: Rarity | "ALL") => {
    setRarityFilter(next);
    setPage(1);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="scout-records-title"
      className="ovl-backdrop fixed inset-0 z-50 bg-pitch/92 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 safe-top safe-bottom safe-x"
      onClick={onClose}
    >
      <div
        className="ovl-dialog animate-modal-pop bl-panel relative w-full max-w-4xl max-h-[90dvh] flex flex-col border-2 border-ego-cyan/70 overflow-hidden shadow-[0_0_68px_rgba(0,209,255,0.25)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-6 py-3 sm:py-4 border-b border-manga-white/15 bg-pitch/95 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] uppercase text-ego-cyan">
              <span>BLUE LOCK // SCOUT LOG</span>
              <span className="text-manga-white/40">•</span>
              <span className="text-manga-white/70">
                TOTAL PULLS: <strong className="text-manga-white">{state.totalPulls}</strong>
              </span>
              <span className="text-manga-white/40 hidden sm:inline">•</span>
              <span className="text-amber-300 hidden sm:inline">
                PITY {state.pityCount}/{SSR_PITY_THRESHOLD}
              </span>
            </div>
            <h2
              id="scout-records-title"
              className="font-impact text-2xl sm:text-4xl font-black uppercase tracking-wide mt-0.5 leading-none"
            >
              SCOUT RECORDS
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-3.5 py-1.5 border border-manga-white/25 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan transition-colors"
          >
            CLOSE [X]
          </button>
        </div>

        {/* Rarity Summary & Filters */}
        <div className="shrink-0 px-4 sm:px-6 py-2.5 sm:py-3 border-b border-manga-white/15 bg-pitch/85 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => changeRarity("ALL")}
              className={`px-2.5 py-1 border uppercase font-bold transition-colors ${
                rarityFilter === "ALL"
                  ? "bg-ego-cyan text-pitch border-ego-cyan"
                  : "border-manga-white/20 text-manga-white/70 hover:border-ego-cyan/60 hover:text-manga-white"
              }`}
            >
              ALL ({records.length})
            </button>
            {RARITY_ORDER.map((r) => {
              const active = rarityFilter === r;
              const meta = RARITY_META[r];
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => changeRarity(active ? "ALL" : r)}
                  style={
                    active
                      ? {
                          backgroundColor: meta.color,
                          borderColor: meta.color,
                          color: r === "UR" ? "#F5F5F5" : "#050507",
                        }
                      : {
                          borderColor: `${meta.borderColor}66`,
                          color: meta.color,
                        }
                  }
                  className="px-2.5 py-1 border uppercase font-bold transition-all hover:brightness-110"
                >
                  {r} ({rarityCounts[r]})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <select
              aria-label="Filter scout records by banner"
              value={bannerFilter}
              onChange={(e) => {
                setBannerFilter(e.target.value as BannerId | "ALL");
                setPage(1);
              }}
              className="px-2.5 py-1 bg-pitch border border-manga-white/25 text-manga-white text-[10px] uppercase outline-none focus:border-ego-cyan"
            >
              <option value="ALL">ALL BANNERS</option>
              {(Object.keys(SCOUT_BANNERS) as BannerId[]).map((id) => (
                <option key={id} value={id}>
                  {SCOUT_BANNERS[id].name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setNewOnly((v) => !v);
                setPage(1);
              }}
              className={`px-2.5 py-1 border uppercase font-bold transition-colors ${
                newOnly
                  ? "bg-emerald-400 text-pitch border-emerald-400"
                  : "border-manga-white/20 text-manga-white/70 hover:border-emerald-400/60"
              }`}
            >
              NEW ONLY
            </button>
          </div>
        </div>

        {/* Scrollable Records Table */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-3"
          style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
        >
          {pageRecords.length === 0 ? (
            <div className="py-12 text-center font-mono space-y-2">
              <div className="text-xs uppercase tracking-[0.22em] text-ego-cyan font-bold">
                {records.length === 0
                  ? "NO SCOUT RECORDS YET"
                  : "NO MATCHING RECORDS"}
              </div>
              <p className="text-[11px] text-manga-white/55">
                {records.length === 0
                  ? "Shoot against Blue Lock Man in Scout to start recording your pull history."
                  : "Try clearing a rarity or banner filter."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-manga-white/10 border border-manga-white/15 bg-pitch/80">
              {pageRecords.map((rec, idx) => {
                const card = CARD_BY_ID[rec.cardId];
                if (!card) return null;
                const meta = RARITY_META[card.rarity];
                const banner = SCOUT_BANNERS[rec.bannerId];
                const rowNum =
                  filteredRecords.length - ((safePage - 1) * PAGE_SIZE + idx);
                const isHigh = card.rarity === "UR" || card.rarity === "SSR";

                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onPreviewCard?.(card)}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2.5 text-left transition-colors hover:bg-ego-cyan/10 cursor-pointer ${
                      isHigh ? "bg-manga-white/[0.03]" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 shrink-0 font-mono text-[10px] text-manga-white/40 text-right">
                        #{rowNum}
                      </span>

                      <div
                        className="w-9 h-9 shrink-0 border overflow-hidden bg-pitch flex items-center justify-center"
                        style={{
                          borderColor: meta.color,
                          boxShadow: isHigh
                            ? `0 0 12px ${meta.color}44`
                            : undefined,
                        }}
                      >
                        {card.cutoutImage || card.thumbImage ? (
                          <img
                            src={card.cutoutImage || card.thumbImage}
                            alt={card.shortName}
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <span className="font-impact text-xs text-ego-cyan">
                            {card.bestPosition}
                          </span>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="px-1.5 py-[1px] font-mono text-[9px] font-black uppercase"
                            style={{
                              backgroundColor: meta.color,
                              color: card.rarity === "UR" ? "#F5F5F5" : "#050507",
                            }}
                          >
                            {card.rarity}
                          </span>
                          <span className="font-impact text-base sm:text-lg uppercase tracking-wide text-manga-white truncate">
                            {card.name}
                          </span>
                          <span className="font-mono text-[9px] text-manga-white/50">
                            {card.bestPosition}
                          </span>
                          {rec.isNew ? (
                            <span className="px-1.5 py-[1px] bg-ego-cyan/20 border border-ego-cyan/60 text-ego-cyan font-mono text-[8.5px] font-black uppercase">
                              NEW!
                            </span>
                          ) : (
                            <span className="px-1.5 py-[1px] bg-amber-400/15 border border-amber-400/45 text-amber-300 font-mono text-[8.5px] font-bold uppercase">
                              ★{rec.newStars} LB
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[9.5px] text-manga-white/50 truncate mt-0.5">
                          {banner?.name ?? rec.bannerId} · {rec.pullType}× SCOUT
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-right font-mono text-[9.5px] text-manga-white/50">
                      <div>{formatPullTime(rec.pulledAt)}</div>
                      <div className="text-ego-cyan/80 text-[8.5px] uppercase mt-0.5">
                        VIEW &rarr;
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer & Pagination */}
        <div className="shrink-0 px-4 sm:px-6 py-2.5 sm:py-3 border-t border-manga-white/15 bg-pitch/95 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
          <span className="text-manga-white/45 uppercase">
            SHOWING LATEST {MAX_SCOUT_RECORDS} PULLS (SAVED LOCALLY)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 border border-manga-white/25 uppercase font-bold text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan disabled:opacity-35 disabled:cursor-not-allowed"
            >
              &larr; PREV
            </button>
            <span className="px-2 text-manga-white/80 font-bold">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 border border-manga-white/25 uppercase font-bold text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan disabled:opacity-35 disabled:cursor-not-allowed"
            >
              NEXT &rarr;
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
