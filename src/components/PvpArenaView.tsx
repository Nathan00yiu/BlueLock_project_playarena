"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CARD_BY_ID } from "@/data/characters";
import {
  DEFAULT_STARTER_FORMATION,
  DEFAULT_STARTER_LINEUP,
  FORMATIONS,
  type FormationId,
} from "@/data/formations";
import type { RivalStage } from "@/data/stages";
import { getSupabaseClient } from "@/lib/supabase";
import { useAuth } from "@/store/authStore";
import {
  IconClock,
  IconRefresh,
  IconSearch,
  IconSwords,
  IconTrophy,
} from "./GameIcons";

export interface PublicSquadRow {
  user_id: string;
  account_no: string;
  display_name: string;
  is_dev: boolean;
  formation: string;
  lineup: string[];
  card_stars: Record<string, number> | null;
  team_ovr: number;
  pvp_rating: number;
  pvp_wins: number;
  pvp_losses: number;
  pvp_draws: number;
  updated_at: string;
}

interface PvpMatchLogRow {
  id: string;
  attacker_id: string;
  defender_id: string;
  attacker_account_no: string;
  defender_account_no: string;
  attacker_score: number;
  defender_score: number;
  winner: "ATTACKER" | "DEFENDER" | "DRAW";
  rating_delta: number;
  created_at: string;
}

interface PvpArenaViewProps {
  onChallengeStage: (stage: RivalStage) => void;
}

type PvpSubTab = "CHALLENGERS" | "LEADERBOARD" | "HISTORY";

export function buildPvpRivalStage(squad: PublicSquadRow): RivalStage {
  const validFormation: FormationId =
    squad.formation in FORMATIONS
      ? (squad.formation as FormationId)
      : DEFAULT_STARTER_FORMATION;

  const validLineup =
    Array.isArray(squad.lineup) && squad.lineup.length === 11
      ? squad.lineup.map((id, idx) =>
          CARD_BY_ID[id] ? id : DEFAULT_STARTER_LINEUP[idx]
        )
      : [...DEFAULT_STARTER_LINEUP];

  const cardStates: Record<string, { level: number; stars: number }> = {};
  const starsMap = squad.card_stars ?? {};
  for (const id of validLineup) {
    const rawStars = Number(starsMap[id] ?? 0);
    cardStates[id] = {
      level: 1,
      stars: Number.isFinite(rawStars) ? Math.max(0, Math.min(5, Math.round(rawStars))) : 0,
    };
  }

  // Pick highest-OVR outfielder or striker as featured card
  const featuredCardId = validLineup[9] ?? validLineup[0] ?? "isagi_n";

  return {
    id: `pvp_${squad.user_id}`,
    order: 999,
    arcTag: `ASYNC PVP // RATING ${squad.pvp_rating}`,
    name: `${squad.display_name.toUpperCase()} (${squad.account_no})`,
    subtitle: `${squad.formation} · OVR ${squad.team_ovr} · ${squad.pvp_wins}W-${squad.pvp_losses}L-${squad.pvp_draws}D`,
    difficulty:
      squad.team_ovr >= 90
        ? "APEX"
        : squad.team_ovr >= 80
        ? "HARD"
        : squad.team_ovr >= 68
        ? "MEDIUM"
        : "EASY",
    recommendedOvr: squad.team_ovr,
    accentColor: squad.is_dev ? "#34D399" : "#00D1FF",
    formation: validFormation,
    opponentLineup: validLineup,
    opponentLevel: 1,
    opponentStars: 0,
    opponentCardStates: cardStates,
    pvpMeta: {
      defenderId: squad.user_id,
      accountNo: squad.account_no,
      displayName: squad.display_name,
      pvpRating: squad.pvp_rating,
      isDev: squad.is_dev,
    },
    firstClearGems: 350,
    repeatGems: 350,
    trainingReward: 400,
    featuredCardId,
  };
}

export default function PvpArenaView({ onChallengeStage }: PvpArenaViewProps) {
  const { user, profile, supabaseReady } = useAuth();
  const [subTab, setSubTab] = useState<PvpSubTab>("CHALLENGERS");
  const [squads, setSquads] = useState<PublicSquadRow[]>([]);
  const [history, setHistory] = useState<PvpMatchLogRow[]>([]);
  const [search, setSearch] = useState("");
  const [hideDevOnLeaderboard, setHideDevOnLeaderboard] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPvpData = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase || !user) return;
    setLoading(true);
    setError(null);
    try {
      const [{ data: sqData, error: sqErr }, { data: histData, error: histErr }] =
        await Promise.all([
          supabase
            .from("public_squads")
            .select(
              "user_id, account_no, display_name, is_dev, formation, lineup, card_stars, team_ovr, pvp_rating, pvp_wins, pvp_losses, pvp_draws, updated_at"
            )
            .order("pvp_rating", { ascending: false })
            .limit(100),
          supabase
            .from("pvp_matches")
            .select(
              "id, attacker_id, defender_id, attacker_account_no, defender_account_no, attacker_score, defender_score, winner, rating_delta, created_at"
            )
            .or(`attacker_id.eq.${user.id},defender_id.eq.${user.id}`)
            .order("created_at", { ascending: false })
            .limit(30),
        ]);

      if (sqErr) {
        setError(sqErr.message);
      } else if (Array.isArray(sqData)) {
        setSquads(sqData as PublicSquadRow[]);
      }

      if (!histErr && Array.isArray(histData)) {
        setHistory(histData as PvpMatchLogRow[]);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (supabaseReady && user) {
      void loadPvpData();
    }
  }, [supabaseReady, user, loadPvpData]);

  const mySquad = useMemo(
    () => squads.find((s) => s.user_id === user?.id) ?? null,
    [squads, user?.id]
  );

  const challengers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return squads.filter((s) => {
      if (s.user_id === user?.id) return false;
      if (!q) return true;
      return (
        s.account_no.toLowerCase().includes(q) ||
        s.display_name.toLowerCase().includes(q)
      );
    });
  }, [squads, user?.id, search]);

  const leaderboard = useMemo(
    () =>
      squads
        .filter((s) => (!hideDevOnLeaderboard ? true : !s.is_dev))
        .slice(0, 50),
    [squads, hideDevOnLeaderboard]
  );

  if (!supabaseReady || !user) {
    return (
      <div className="border border-amber-400/50 bg-[#080c14] p-6 font-mono text-xs text-amber-200 space-y-2">
        <div className="font-bold uppercase tracking-[0.2em] text-amber-300">
          ONLINE PVP ARENA REQUIRES SUPABASE SIGN-IN
        </div>
        <p className="text-manga-white/70">
          Configure Supabase and sign in with your Account No. to challenge other
          players&apos; saved Starting XIs and climb the global Egoist Leaderboard.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Player's PvP Standing Banner */}
      <div className="border border-ego-cyan/45 bg-[#071122]/90 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-ego-cyan">
            {profile?.accountNo}
          </div>
          <div className="flex flex-wrap items-baseline gap-3">
            <span className="font-impact text-3xl sm:text-4xl font-black uppercase tracking-wide text-manga-white">
              ELO {mySquad?.pvp_rating ?? 1000}
            </span>
            <span className="font-mono text-xs text-emerald-300 font-bold">
              {mySquad?.pvp_wins ?? 0}W
            </span>
            <span className="font-mono text-xs text-rose-300 font-bold">
              {mySquad?.pvp_losses ?? 0}L
            </span>
            <span className="font-mono text-xs text-manga-white/60">
              {mySquad?.pvp_draws ?? 0}D
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em]">
          {(["CHALLENGERS", "LEADERBOARD", "HISTORY"] as PvpSubTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setSubTab(t)}
              className={`manga-cut-badge min-h-[38px] px-3.5 py-2 border transition-colors inline-flex items-center gap-1.5 ${
                subTab === t
                  ? "bg-ego-cyan text-pitch border-ego-cyan"
                  : "border-manga-white/25 text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan"
              }`}
            >
              {t === "CHALLENGERS" ? (
                <>
                  <IconSwords className="w-3.5 h-3.5" />
                  <span>RIVALS ({challengers.length})</span>
                </>
              ) : t === "LEADERBOARD" ? (
                <>
                  <IconTrophy className="w-3.5 h-3.5" />
                  <span>TOP 50</span>
                </>
              ) : (
                <>
                  <IconClock className="w-3.5 h-3.5" />
                  <span>LOG ({history.length})</span>
                </>
              )}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void loadPvpData()}
            aria-label="Refresh"
            title="Refresh"
            className="min-h-[38px] min-w-[38px] p-2 border border-manga-white/25 text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan flex items-center justify-center"
          >
            <IconRefresh className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="border border-rose-500/70 bg-rose-500/15 px-4 py-3 font-mono text-xs text-rose-200">
          {error}
        </div>
      )}

      {subTab === "CHALLENGERS" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-sm flex items-center">
              <IconSearch className="w-3.5 h-3.5 text-manga-white/45 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ID OR NAME..."
                className="w-full pl-8 pr-3 py-2.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-xs text-manga-white placeholder:text-manga-white/35"
              />
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.12em]">
              <span className="text-emerald-300 font-bold">W ◆350</span>
              <span className="text-amber-300">D ◆180</span>
              <span className="text-manga-white/55">L ◆100</span>
            </div>
          </div>

          {loading ? (
            <div className="border border-manga-white/15 bg-pitch/80 py-12 text-center font-mono text-xs uppercase tracking-[0.22em] text-manga-white/50">
              SCANNING ONLINE EGOIST SQUADS...
            </div>
          ) : challengers.length === 0 ? (
            <div className="border border-manga-white/15 bg-pitch/80 py-12 px-4 text-center font-mono text-xs text-manga-white/55 space-y-1">
              <div className="uppercase tracking-[0.2em] text-ego-cyan font-bold">
                NO OTHER ACCOUNTS FOUND YET
              </div>
              <p>
                Once more players register accounts, their Starting XIs will appear here for
                90-minute Async PvP challenges!
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {challengers.map((sq) => {
                const topCards = (sq.lineup ?? [])
                  .slice(8, 11)
                  .map((id) => CARD_BY_ID[id]?.shortName ?? id);
                return (
                  <div
                    key={sq.user_id}
                    className="border border-manga-white/15 hover:border-ego-cyan/75 bg-[#080d18]/90 p-4 flex flex-col justify-between gap-4 transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="px-2 py-0.5 bg-ego-cyan/15 border border-ego-cyan/45 text-ego-cyan font-bold uppercase">
                          {sq.account_no}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {sq.is_dev && (
                            <span className="px-1.5 py-0.5 bg-emerald-400 text-pitch font-bold text-[9px]">
                              DEV
                            </span>
                          )}
                          <span className="text-amber-300 font-bold">
                            ELO {sq.pvp_rating}
                          </span>
                        </div>
                      </div>

                      <div>
                        <div className="font-impact text-2xl font-black uppercase tracking-wide leading-tight truncate">
                          {sq.display_name}
                        </div>
                        <div className="font-mono text-[10px] text-manga-white/55 uppercase mt-0.5">
                          {sq.formation} · OVR{" "}
                          <span className="text-emerald-300 font-bold">{sq.team_ovr}</span>{" "}
                          · {sq.pvp_wins}W-{sq.pvp_losses}L-{sq.pvp_draws}D
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1 pt-1">
                        {topCards.map((name, idx) => (
                          <span
                            key={`${sq.user_id}-fw-${idx}`}
                            className="px-2 py-0.5 border border-manga-white/15 bg-pitch font-mono text-[9.5px] text-manga-white/75 uppercase"
                          >
                            {name}
                          </span>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onChallengeStage(buildPvpRivalStage(sq))}
                      className="manga-cut-badge w-full min-h-[42px] bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-[0.18em] hover:bg-manga-white transition-colors inline-flex items-center justify-center gap-1.5"
                    >
                      <IconSwords className="w-3.5 h-3.5" />
                      <span>CHALLENGE</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {subTab === "LEADERBOARD" && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase">
            <span className="text-manga-white/55">TOP 50</span>
            <label className="flex items-center gap-2 cursor-pointer text-manga-white/75">
              <input
                type="checkbox"
                checked={hideDevOnLeaderboard}
                onChange={(e) => setHideDevOnLeaderboard(e.target.checked)}
                className="accent-ego-cyan"
              />
              HIDE DEV
            </label>
          </div>

          <div className="border border-manga-white/15 bg-[#080d18] overflow-x-auto">
            <table className="w-full text-left font-mono text-xs border-collapse">
              <thead>
                <tr className="border-b border-manga-white/15 text-[10px] uppercase tracking-[0.16em] text-manga-white/50 bg-pitch/85">
                  <th className="px-3.5 py-3">Rank</th>
                  <th className="px-3.5 py-3">Account</th>
                  <th className="px-3.5 py-3">Egoist</th>
                  <th className="px-3.5 py-3 text-right">OVR</th>
                  <th className="px-3.5 py-3 text-right">W-L-D</th>
                  <th className="px-3.5 py-3 text-right">ELO</th>
                  <th className="px-3.5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-manga-white/10">
                {leaderboard.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-10 text-center text-manga-white/45 uppercase"
                    >
                      NO RANKED PLAYERS YET
                    </td>
                  </tr>
                ) : (
                  leaderboard.map((sq, idx) => {
                    const isMe = sq.user_id === user.id;
                    return (
                      <tr
                        key={sq.user_id}
                        className={isMe ? "bg-ego-cyan/10" : "hover:bg-manga-white/5"}
                      >
                        <td className="px-3.5 py-3 font-bold text-amber-300">
                          #{idx + 1}
                        </td>
                        <td className="px-3.5 py-3 text-ego-cyan font-bold whitespace-nowrap">
                          {sq.account_no}
                          {sq.is_dev && (
                            <span className="ml-1.5 px-1 py-0.5 bg-emerald-400 text-pitch text-[9px]">
                              DEV
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-3 text-manga-white">
                          {sq.display_name} {isMe && "(YOU)"}
                        </td>
                        <td className="px-3.5 py-3 text-right text-emerald-300 font-bold">
                          {sq.team_ovr}
                        </td>
                        <td className="px-3.5 py-3 text-right text-manga-white/75 whitespace-nowrap">
                          {sq.pvp_wins}-{sq.pvp_losses}-{sq.pvp_draws}
                        </td>
                        <td className="px-3.5 py-3 text-right font-bold text-manga-white">
                          {sq.pvp_rating}
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          {!isMe && (
                            <button
                              type="button"
                              onClick={() => onChallengeStage(buildPvpRivalStage(sq))}
                              className="px-2.5 py-1 border border-ego-cyan/55 text-ego-cyan text-[10px] font-bold uppercase hover:bg-ego-cyan hover:text-pitch"
                            >
                              FIGHT
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === "HISTORY" && (
        <div className="border border-manga-white/15 bg-[#080d18] overflow-x-auto">
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-manga-white/15 text-[10px] uppercase tracking-[0.16em] text-manga-white/50 bg-pitch/85">
                <th className="px-3.5 py-3">Role</th>
                <th className="px-3.5 py-3">Opponent</th>
                <th className="px-3.5 py-3 text-center">Score</th>
                <th className="px-3.5 py-3 text-center">Result</th>
                <th className="px-3.5 py-3 text-right">ELO Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-manga-white/10">
              {history.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-manga-white/45 uppercase"
                  >
                    NO PVP MATCHES RECORDED YET
                  </td>
                </tr>
              ) : (
                history.map((m) => {
                  const wasAttacker = m.attacker_id === user.id;
                  const oppNo = wasAttacker
                    ? m.defender_account_no
                    : m.attacker_account_no;
                  const didWin =
                    (wasAttacker && m.winner === "ATTACKER") ||
                    (!wasAttacker && m.winner === "DEFENDER");
                  const isDraw = m.winner === "DRAW";
                  const myDelta = wasAttacker
                    ? m.rating_delta
                    : -Math.round(m.rating_delta * 0.5);

                  return (
                    <tr key={m.id}>
                      <td className="px-3.5 py-2.5 text-[10px] uppercase text-manga-white/60">
                        {wasAttacker ? "ATTACK" : "DEFENSE"}
                      </td>
                      <td className="px-3.5 py-2.5 font-bold text-ego-cyan">
                        {oppNo}
                      </td>
                      <td className="px-3.5 py-2.5 text-center font-bold text-manga-white">
                        {wasAttacker
                          ? `${m.attacker_score} – ${m.defender_score}`
                          : `${m.defender_score} – ${m.attacker_score}`}
                      </td>
                      <td
                        className={`px-3.5 py-2.5 text-center font-bold ${
                          didWin
                            ? "text-emerald-300"
                            : isDraw
                            ? "text-amber-300"
                            : "text-rose-400"
                        }`}
                      >
                        {didWin ? "WIN" : isDraw ? "DRAW" : "LOSS"}
                      </td>
                      <td
                        className={`px-3.5 py-2.5 text-right font-bold ${
                          myDelta >= 0 ? "text-emerald-300" : "text-rose-400"
                        }`}
                      >
                        {myDelta >= 0 ? `+${myDelta}` : myDelta}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
