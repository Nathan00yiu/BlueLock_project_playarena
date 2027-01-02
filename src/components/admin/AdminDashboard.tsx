"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { COLLECTIBLE_CARDS } from "@/data/characters";
import { getSupabaseClient } from "@/lib/supabase";
import { useAuth } from "@/store/authStore";
import AccountDetailModal from "./AccountDetailModal";
import CreateAccountModal from "./CreateAccountModal";
import type {
  AdminAccountSummary,
  AdminAuditLogEntry,
  AdminDashboardStats,
} from "./types";

type AdminTab = "ACCOUNTS" | "AUDIT";

function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function AdminDashboard() {
  const { profile, logout } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>("ACCOUNTS");
  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [accounts, setAccounts] = useState<AdminAccountSummary[]>([]);
  const [totalAccounts, setTotalAccounts] = useState(0);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>([]);

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "USER" | "DEV">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "BANNED">("ALL");
  const [sortBy, setSortBy] = useState<
    "newest" | "last_login" | "gems" | "ovr" | "pvp_rating" | "wins"
  >("newest");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const fetchStats = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const { data, error: rpcErr } = await supabase.rpc("admin_get_dashboard_stats");
    if (!rpcErr && data) {
      setStats(data as AdminDashboardStats);
    }
  }, []);

  const fetchAccounts = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc("admin_list_accounts", {
        p_search: search,
        p_role: roleFilter,
        p_status: statusFilter,
        p_sort: sortBy,
        p_page: page,
        p_page_size: pageSize,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      const res = data as {
        total: number;
        accounts: AdminAccountSummary[];
      };
      setTotalAccounts(res?.total ?? 0);
      setAccounts(Array.isArray(res?.accounts) ? res.accounts : []);
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter, sortBy, page]);

  const fetchAuditLogs = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc("admin_list_audit_logs", {
        p_limit: 80,
        p_offset: 0,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        return;
      }
      setAuditLogs(Array.isArray(data) ? (data as AdminAuditLogEntry[]) : []);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAll = useCallback(() => {
    void fetchStats();
    if (activeTab === "ACCOUNTS") {
      void fetchAccounts();
    } else {
      void fetchAuditLogs();
    }
  }, [activeTab, fetchStats, fetchAccounts, fetchAuditLogs]);

  useEffect(() => {
    void fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    if (activeTab === "ACCOUNTS") {
      void fetchAccounts();
    } else {
      void fetchAuditLogs();
    }
  }, [activeTab, fetchAccounts, fetchAuditLogs]);

  const totalPages = Math.max(1, Math.ceil(totalAccounts / pageSize));

  return (
    <div className="min-h-dvh bg-pitch text-manga-white flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-ego-cyan/35 bg-pitch/95 backdrop-blur-md px-4 sm:px-8 py-3.5">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="inline-block w-3 h-3 bg-emerald-400 shadow-[0_0_12px_#34D399]"
              style={{
                clipPath: "polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)",
              }}
            />
            <div>
              <div className="font-mono text-[10px] tracking-[0.26em] text-emerald-300 uppercase">
                DEV CLEARANCE // {profile?.accountNo}
              </div>
              <h1 className="font-impact text-2xl sm:text-3xl font-black uppercase tracking-wider leading-none">
                BLUE LOCK <span className="text-ego-cyan">// ACCOUNT ADMIN PLATFORM</span>
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="manga-cut-badge px-3.5 py-2 bg-ego-cyan text-pitch hover:bg-manga-white transition-colors"
            >
              + CREATE ACCOUNT
            </button>
            <button
              type="button"
              onClick={refreshAll}
              className="px-3 py-2 border border-manga-white/25 text-manga-white/80 hover:border-ego-cyan hover:text-ego-cyan transition-colors"
            >
              REFRESH
            </button>
            <Link
              href="/"
              className="px-3 py-2 border border-emerald-400/50 text-emerald-300 hover:bg-emerald-400/15 transition-colors"
            >
              BACK TO ARENA
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="px-3 py-2 border border-rose-400/45 text-rose-300 hover:bg-rose-500/15 transition-colors"
            >
              LOG OUT
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* KPI Overview Grid */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono">
          {[
            { label: "TOTAL ACCOUNTS", val: stats?.totalAccounts ?? "—", color: "text-manga-white" },
            { label: "ACTIVE (7D)", val: stats?.active7d ?? "—", color: "text-ego-cyan" },
            { label: "DEV ACCOUNTS", val: stats?.devAccounts ?? "—", color: "text-emerald-300" },
            { label: "BANNED", val: stats?.bannedAccounts ?? "—", color: "text-rose-400" },
            { label: "PVP MATCHES", val: stats?.totalPvpMatches ?? "—", color: "text-purple-300" },
            {
              label: "TOTAL PULLS",
              val:
                typeof stats?.totalScoutPulls === "number"
                  ? stats.totalScoutPulls.toLocaleString()
                  : "—",
              color: "text-amber-300",
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="border border-manga-white/15 bg-[#080c14] px-3.5 py-3"
            >
              <div className="text-[9px] tracking-[0.2em] text-manga-white/45 uppercase">
                {kpi.label}
              </div>
              <div className={`text-2xl font-bold mt-1 ${kpi.color}`}>{kpi.val}</div>
            </div>
          ))}
        </section>

        {/* Tab Selector */}
        <div className="flex items-center gap-2 border-b border-manga-white/15 pb-3 font-mono text-xs font-bold uppercase tracking-[0.18em]">
          <button
            type="button"
            onClick={() => setActiveTab("ACCOUNTS")}
            className={`manga-cut-badge px-4 py-2 border transition-colors ${
              activeTab === "ACCOUNTS"
                ? "bg-ego-cyan text-pitch border-ego-cyan"
                : "border-manga-white/20 text-manga-white/65 hover:text-manga-white"
            }`}
          >
            ACCOUNTS DIRECTORY ({totalAccounts})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("AUDIT")}
            className={`manga-cut-badge px-4 py-2 border transition-colors ${
              activeTab === "AUDIT"
                ? "bg-ego-cyan text-pitch border-ego-cyan"
                : "border-manga-white/20 text-manga-white/65 hover:text-manga-white"
            }`}
          >
            ADMIN AUDIT LOG
          </button>
        </div>

        {error && (
          <div className="border border-rose-500/70 bg-rose-500/15 px-4 py-3 font-mono text-xs text-rose-200">
            {error}
          </div>
        )}

        {activeTab === "ACCOUNTS" ? (
          <section className="space-y-4">
            {/* Filter Controls */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 font-mono text-xs">
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search Account No. or Name..."
                className="lg:col-span-2 px-3.5 py-2.5 bg-[#080c14] border border-manga-white/25 focus:border-ego-cyan focus:outline-none text-manga-white placeholder:text-manga-white/35"
              />
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value as "ALL" | "USER" | "DEV");
                  setPage(1);
                }}
                className="px-3 py-2.5 bg-[#080c14] border border-manga-white/25 focus:border-ego-cyan focus:outline-none text-manga-white"
              >
                <option value="ALL">ROLE: ALL</option>
                <option value="USER">ROLE: USER</option>
                <option value="DEV">ROLE: DEV</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "BANNED");
                  setPage(1);
                }}
                className="px-3 py-2.5 bg-[#080c14] border border-manga-white/25 focus:border-ego-cyan focus:outline-none text-manga-white"
              >
                <option value="ALL">STATUS: ALL</option>
                <option value="ACTIVE">STATUS: ACTIVE</option>
                <option value="BANNED">STATUS: BANNED</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(
                    e.target.value as
                      | "newest"
                      | "last_login"
                      | "gems"
                      | "ovr"
                      | "pvp_rating"
                      | "wins"
                  );
                  setPage(1);
                }}
                className="px-3 py-2.5 bg-[#080c14] border border-manga-white/25 focus:border-ego-cyan focus:outline-none text-manga-white"
              >
                <option value="newest">SORT: NEWEST</option>
                <option value="last_login">SORT: LAST LOGIN</option>
                <option value="pvp_rating">SORT: PVP RATING</option>
                <option value="ovr">SORT: TEAM OVR</option>
                <option value="gems">SORT: EGO GEMS</option>
                <option value="wins">SORT: WINS</option>
              </select>
            </div>

            {/* Accounts Table */}
            <div className="border border-manga-white/15 bg-[#080c14] overflow-x-auto">
              <table className="w-full text-left font-mono text-xs border-collapse">
                <thead>
                  <tr className="border-b border-manga-white/15 text-[10px] uppercase tracking-[0.16em] text-manga-white/50 bg-pitch/80">
                    <th className="px-3.5 py-3">Account No.</th>
                    <th className="px-3.5 py-3">Display Name</th>
                    <th className="px-3.5 py-3">Role / Status</th>
                    <th className="px-3.5 py-3 text-right">Gems</th>
                    <th className="px-3.5 py-3 text-right">Cards</th>
                    <th className="px-3.5 py-3 text-right">OVR</th>
                    <th className="px-3.5 py-3 text-right">PvP</th>
                    <th className="px-3.5 py-3">Last Login</th>
                    <th className="px-3.5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-manga-white/10">
                  {loading ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="px-4 py-10 text-center text-manga-white/45 uppercase tracking-[0.2em]"
                      >
                        LOADING ACCOUNTS...
                      </td>
                    </tr>
                  ) : accounts.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="px-4 py-10 text-center text-manga-white/45 uppercase tracking-[0.2em]"
                      >
                        NO MATCHING ACCOUNTS FOUND
                      </td>
                    </tr>
                  ) : (
                    accounts.map((acc) => (
                      <tr
                        key={acc.id}
                        className="hover:bg-ego-cyan/5 transition-colors"
                      >
                        <td className="px-3.5 py-3 font-bold text-ego-cyan whitespace-nowrap">
                          {acc.accountNo}
                        </td>
                        <td className="px-3.5 py-3 text-manga-white max-w-[180px] truncate">
                          {acc.displayName}
                        </td>
                        <td className="px-3.5 py-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-1.5 py-0.5 text-[9px] font-bold uppercase mr-1.5 ${
                              acc.role === "DEV"
                                ? "bg-emerald-400 text-pitch"
                                : "border border-manga-white/25 text-manga-white/75"
                            }`}
                          >
                            {acc.role}
                          </span>
                          <span
                            className={`inline-block px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                              acc.status === "BANNED"
                                ? "bg-rose-500 text-manga-white"
                                : "text-emerald-300"
                            }`}
                          >
                            {acc.status}
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-right text-ego-cyan font-bold whitespace-nowrap">
                          ◆ {acc.gems.toLocaleString()}
                        </td>
                        <td className="px-3.5 py-3 text-right whitespace-nowrap">
                          {acc.ownedCardCount}/{COLLECTIBLE_CARDS.length}
                        </td>
                        <td className="px-3.5 py-3 text-right text-emerald-300 font-bold">
                          {acc.teamOvr}
                        </td>
                        <td className="px-3.5 py-3 text-right whitespace-nowrap">
                          <span className="font-bold text-manga-white">{acc.pvpRating}</span>
                          <span className="text-manga-white/45 ml-1 text-[10px]">
                            ({acc.pvpWins}W-{acc.pvpLosses}L)
                          </span>
                        </td>
                        <td className="px-3.5 py-3 text-manga-white/55 text-[11px] whitespace-nowrap">
                          {formatShortDate(acc.lastLoginAt)}
                        </td>
                        <td className="px-3.5 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedUserId(acc.id)}
                            className="px-3 py-1 border border-ego-cyan/60 text-ego-cyan text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-ego-cyan hover:text-pitch transition-colors"
                          >
                            MANAGE
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between font-mono text-[11px] text-manga-white/60">
              <span>
                PAGE {page} / {totalPages} — {totalAccounts} ACCOUNTS
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 border border-manga-white/25 hover:border-ego-cyan disabled:opacity-35"
                >
                  PREV
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 border border-manga-white/25 hover:border-ego-cyan disabled:opacity-35"
                >
                  NEXT
                </button>
              </div>
            </div>
          </section>
        ) : (
          <section className="border border-manga-white/15 bg-[#080c14] overflow-x-auto">
            <table className="w-full text-left font-mono text-xs border-collapse">
              <thead>
                <tr className="border-b border-manga-white/15 text-[10px] uppercase tracking-[0.16em] text-manga-white/50 bg-pitch/80">
                  <th className="px-3.5 py-3">Time</th>
                  <th className="px-3.5 py-3">Admin</th>
                  <th className="px-3.5 py-3">Action</th>
                  <th className="px-3.5 py-3">Target Account</th>
                  <th className="px-3.5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-manga-white/10">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-manga-white/45 uppercase tracking-[0.2em]"
                    >
                      NO AUDIT LOG ENTRIES YET
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((entry) => (
                    <tr key={entry.id}>
                      <td className="px-3.5 py-2.5 text-manga-white/55 whitespace-nowrap">
                        {formatShortDate(entry.createdAt)}
                      </td>
                      <td className="px-3.5 py-2.5 text-emerald-300 font-bold whitespace-nowrap">
                        {entry.adminAccountNo}
                      </td>
                      <td className="px-3.5 py-2.5 text-ego-cyan font-bold whitespace-nowrap">
                        {entry.action}
                      </td>
                      <td className="px-3.5 py-2.5 text-manga-white whitespace-nowrap">
                        {entry.targetAccountNo ?? "—"}
                      </td>
                      <td className="px-3.5 py-2.5 text-[10px] text-manga-white/60 max-w-md truncate">
                        {JSON.stringify(entry.details)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>
        )}
      </main>

      <AccountDetailModal
        userId={selectedUserId}
        currentAdminId={profile?.id ?? ""}
        onClose={() => setSelectedUserId(null)}
        onUpdated={refreshAll}
      />

      <CreateAccountModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={refreshAll}
      />
    </div>
  );
}
