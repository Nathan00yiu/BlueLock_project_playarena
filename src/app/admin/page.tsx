"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AuthProvider, useAuth } from "@/store/authStore";
import AdminDashboard from "@/components/admin/AdminDashboard";

function AdminGate() {
  const {
    supabaseReady,
    authLoading,
    isAuthenticated,
    isDevAccount,
    profile,
    login,
    logout,
  } = useAuth();

  const [accountNo, setAccountNo] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-dvh bg-pitch text-manga-white flex items-center justify-center font-mono text-xs uppercase tracking-[0.26em] text-ego-cyan">
        VERIFYING DEV CLEARANCE...
      </div>
    );
  }

  if (!supabaseReady) {
    return (
      <div className="min-h-dvh bg-pitch text-manga-white flex items-center justify-center p-4">
        <div className="max-w-lg w-full border-2 border-amber-400/70 bg-[#080c14] p-6 space-y-4 font-mono">
          <div className="text-[10px] uppercase tracking-[0.24em] text-amber-300">
            SETUP REQUIRED // SUPABASE
          </div>
          <h1 className="font-impact text-3xl uppercase tracking-wide">
            ADMIN PLATFORM OFFLINE
          </h1>
          <p className="text-xs leading-relaxed text-manga-white/75">
            Configure <code className="text-ego-cyan">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="text-ego-cyan">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in{" "}
            <code>.env.local</code> (or GitHub Actions Secrets) and apply{" "}
            <code>supabase/migrations/001_initial_schema.sql</code> to enable the Account
            Management Platform.
          </p>
          <Link
            href="/"
            className="inline-block px-4 py-2 border border-ego-cyan text-ego-cyan text-xs font-bold uppercase tracking-[0.16em] hover:bg-ego-cyan/15"
          >
            RETURN TO ARENA
          </Link>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    const handleSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      setBusy(true);
      try {
        const res = await login(accountNo, password);
        if (!res.ok) {
          setError(res.error ?? "Login failed.");
        }
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="min-h-dvh bg-pitch text-manga-white flex items-center justify-center p-4">
        <div className="max-w-md w-full border-2 border-ego-cyan/75 bg-[#080c14] p-6 space-y-5 shadow-[0_0_60px_rgba(0,209,255,0.22)]">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.26em] text-ego-cyan">
              BLUE LOCK // RESTRICTED TERMINAL
            </div>
            <h1 className="font-impact text-4xl font-black uppercase tracking-wide mt-1">
              DEV ADMIN LOGIN
            </h1>
          </div>

          {error && (
            <div className="border border-rose-500/70 bg-rose-500/15 px-3 py-2 font-mono text-xs text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-ego-cyan">
                DEV EMAIL (OR ACCOUNT NO.)
              </label>
              <input
                type="text"
                required
                value={accountNo}
                onChange={(e) => setAccountNo(e.target.value)}
                placeholder="you@example.com or BL-10001"
                className="w-full px-3.5 py-2.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-ego-cyan">
                PASSWORD
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter DEV password"
                className="w-full px-3.5 py-2.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="manga-cut-badge w-full min-h-[48px] bg-ego-cyan text-pitch font-impact text-2xl font-black uppercase tracking-[0.14em] hover:bg-manga-white transition-colors disabled:opacity-50"
            >
              {busy ? "AUTHENTICATING..." : "ENTER ADMIN PLATFORM"}
            </button>
          </form>

          <div className="pt-2 border-t border-manga-white/10 flex justify-between items-center font-mono text-[10px] uppercase">
            <span className="text-manga-white/45">DEV ACCOUNTS ONLY</span>
            <Link href="/" className="text-ego-cyan hover:underline">
              ← BACK TO GAME
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isDevAccount) {
    return (
      <div className="min-h-dvh bg-pitch text-manga-white flex items-center justify-center p-4">
        <div className="max-w-md w-full border-2 border-rose-500/75 bg-[#080c14] p-6 space-y-4 font-mono">
          <div className="text-[10px] uppercase tracking-[0.26em] text-rose-400 font-bold">
            HTTP 403 // CLEARANCE DENIED
          </div>
          <h1 className="font-impact text-4xl font-black uppercase tracking-wide">
            DEV ACCOUNTS ONLY
          </h1>
          <p className="text-xs leading-relaxed text-manga-white/70">
            Signed in as <span className="text-ego-cyan font-bold">{profile?.accountNo}</span>{" "}
            (Role: <span className="text-manga-white">{profile?.role}</span>). This account
            management platform is locked to <span className="text-emerald-300">DEV</span>{" "}
            accounts.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <Link
              href="/"
              className="px-4 py-2 bg-ego-cyan text-pitch text-xs font-bold uppercase tracking-[0.16em] hover:bg-manga-white"
            >
              RETURN TO ARENA
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2 border border-rose-400/50 text-rose-300 text-xs font-bold uppercase tracking-[0.16em] hover:bg-rose-500/15"
            >
              SWITCH ACCOUNT
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <AdminDashboard />;
}

export default function AdminPage() {
  return (
    <AuthProvider>
      <AdminGate />
    </AuthProvider>
  );
}
