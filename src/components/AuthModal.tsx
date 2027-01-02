"use client";

import React, { useEffect, useState } from "react";
import { useAuth, type UserProfile } from "@/store/authStore";

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthSuccess: (profile: UserProfile) => void;
  initialMode?: "LOGIN" | "REGISTER";
}

export default function AuthModal({
  open,
  onClose,
  onAuthSuccess,
  initialMode = "LOGIN",
}: AuthModalProps) {
  const {
    supabaseReady,
    login,
    register,
    resetPasswordByEmail,
    generateAccountNo,
  } = useAuth();
  const [mode, setMode] = useState<"LOGIN" | "REGISTER">(initialMode);
  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [accountNo, setAccountNo] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [generatingId, setGeneratingId] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError(null);
    setNotice(null);
    setPassword("");
    setConfirmPassword("");
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  const handleAutoGenerateId = async () => {
    setError(null);
    setGeneratingId(true);
    try {
      const id = await generateAccountNo();
      if (id) {
        setAccountNo(id);
      } else {
        setError("Could not auto-assign an Account No. Type one manually (4–20 chars).");
      }
    } finally {
      setGeneratingId(false);
    }
  };

  const handleForgotPassword = async () => {
    setError(null);
    setNotice(null);
    if (!identifier.trim().includes("@")) {
      setError("Enter your registered email address in the field above first.");
      return;
    }
    setBusy(true);
    try {
      const res = await resetPasswordByEmail(identifier.trim());
      if (!res.ok) {
        setError(res.error ?? "Could not send password reset email.");
      } else {
        setNotice(res.message ?? "Password reset email sent!");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setNotice(null);

    if (mode === "REGISTER" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      const res =
        mode === "LOGIN"
          ? await login(identifier, password)
          : await register({
              email,
              accountNo: accountNo.trim() || undefined,
              displayName: displayName.trim() || undefined,
              password,
            });

      if (!res.ok) {
        setError(res.error ?? "Authentication failed.");
        return;
      }

      if (res.verificationRequired) {
        setNotice(
          res.message ??
            "Verification email sent! Confirm your email from your inbox, then log in."
        );
        setIdentifier(email.trim());
        setPassword("");
        setConfirmPassword("");
        setMode("LOGIN");
        return;
      }

      if (res.profile) {
        onAuthSuccess(res.profile);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={() => !busy && onClose()}
    >
      <div
        className="relative w-full max-w-md max-h-[94dvh] flex flex-col border-2 border-ego-cyan/75 bg-pitch shadow-[0_0_70px_rgba(0,209,255,0.28)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-manga-white/15 bg-pitch/95">
          <div>
            <div className="font-mono text-[10px] tracking-[0.26em] text-ego-cyan uppercase">
              BLUE LOCK // EGOIST ACCESS GATE
            </div>
            <h2
              id="auth-modal-title"
              className="font-impact text-3xl sm:text-4xl font-black uppercase tracking-wide leading-none mt-1"
            >
              {mode === "LOGIN" ? "ACCOUNT LOGIN" : "NEW EGOIST REGISTER"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="min-h-[38px] px-3 py-1.5 border border-manga-white/25 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan transition-colors disabled:opacity-50"
          >
            CLOSE [X]
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="shrink-0 grid grid-cols-2 border-b border-manga-white/15 bg-pitch">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode("LOGIN");
              setError(null);
            }}
            className={`py-3 font-mono text-xs font-bold uppercase tracking-[0.22em] transition-colors ${
              mode === "LOGIN"
                ? "bg-ego-cyan text-pitch"
                : "text-manga-white/60 hover:text-manga-white"
            }`}
          >
            LOGIN
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setMode("REGISTER");
              setError(null);
              setNotice(null);
            }}
            className={`py-3 font-mono text-xs font-bold uppercase tracking-[0.22em] transition-colors ${
              mode === "REGISTER"
                ? "bg-ego-cyan text-pitch"
                : "text-manga-white/60 hover:text-manga-white"
            }`}
          >
            REGISTER
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
          {!supabaseReady && (
            <div className="border border-amber-400/60 bg-amber-500/10 p-3.5 font-mono text-[11px] leading-relaxed text-amber-200 space-y-1.5">
              <div className="font-bold uppercase tracking-[0.16em] text-amber-300">
                SUPABASE BACKEND NOT CONFIGURED
              </div>
              <p>
                Add <code className="text-manga-white">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
                <code className="text-manga-white">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to{" "}
                <code className="text-manga-white">.env.local</code> (or GitHub Actions
                Secrets) and run{" "}
                <code className="text-manga-white">
                  supabase/migrations/001_initial_schema.sql
                </code>{" "}
                to enable accounts &amp; multiplayer.
              </p>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="border border-emerald-400/70 bg-emerald-500/15 px-3.5 py-2.5 font-mono text-[11px] text-emerald-200 leading-relaxed"
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="border border-rose-500/70 bg-rose-500/15 px-3.5 py-2.5 font-mono text-[11px] text-rose-200 leading-relaxed"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "LOGIN" ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-identifier"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-ego-cyan"
                >
                  EMAIL (OR ACCOUNT NO.)
                </label>
                <input
                  id="auth-identifier"
                  type="text"
                  autoComplete="email"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white placeholder:text-manga-white/30"
                />
              </div>
            ) : (
              <>
                {/* Email */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-email"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-ego-cyan"
                  >
                    EMAIL ADDRESS
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white placeholder:text-manga-white/30"
                  />
                </div>

                {/* Account No. */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-account-no"
                      className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-manga-white/75"
                    >
                      ACCOUNT NO. (OPTIONAL / AUTO ID)
                    </label>
                    <button
                      type="button"
                      disabled={busy || generatingId || !supabaseReady}
                      onClick={handleAutoGenerateId}
                      className="px-2 py-0.5 border border-ego-cyan/50 text-ego-cyan font-mono text-[10px] font-bold uppercase tracking-[0.14em] hover:bg-ego-cyan/15 transition-colors disabled:opacity-50"
                    >
                      {generatingId ? "ASSIGNING..." : "AUTO ID (BL-XXXXX)"}
                    </button>
                  </div>
                  <input
                    id="auth-account-no"
                    type="text"
                    value={accountNo}
                    onChange={(e) => setAccountNo(e.target.value.toUpperCase())}
                    placeholder="Leave blank for auto BL-10001"
                    maxLength={20}
                    className="w-full px-3.5 py-2.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm uppercase tracking-wider text-manga-white placeholder:text-manga-white/30"
                  />
                </div>

                {/* Optional Display Name */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-display-name"
                    className="block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-manga-white/70"
                  >
                    EGOIST DISPLAY NAME (OPTIONAL)
                  </label>
                  <input
                    id="auth-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Defaults to your Account No."
                    maxLength={24}
                    className="w-full px-3.5 py-2.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white placeholder:text-manga-white/30"
                  />
                </div>
              </>
            )}

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="auth-password"
                  className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-ego-cyan"
                >
                  PASSWORD
                </label>
                <div className="flex items-center gap-3">
                  {mode === "LOGIN" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleForgotPassword()}
                      className="font-mono text-[10px] uppercase tracking-[0.12em] text-manga-white/55 hover:text-ego-cyan disabled:opacity-50"
                    >
                      FORGOT?
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="font-mono text-[10px] uppercase tracking-[0.14em] text-manga-white/55 hover:text-ego-cyan"
                  >
                    {showPassword ? "HIDE" : "SHOW"}
                  </button>
                </div>
              </div>
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                autoComplete={mode === "LOGIN" ? "current-password" : "new-password"}
                required
                minLength={6}
                maxLength={72}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full px-3.5 py-2.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white placeholder:text-manga-white/30"
              />
            </div>

            {/* Confirm Password on Register */}
            {mode === "REGISTER" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-confirm-password"
                  className="block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-ego-cyan"
                >
                  CONFIRM PASSWORD
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white placeholder:text-manga-white/30"
                />
              </div>
            )}

            {mode === "REGISTER" && (
              <div className="border border-ego-cyan/30 bg-ego-cyan/5 px-3 py-2 font-mono text-[10px] leading-relaxed text-manga-white/70">
                <span className="text-ego-cyan font-bold">STARTER PACK:</span> ◆ 5,000 Ego
                Gems + Full 11-Player <span className="text-manga-white font-bold">TEAM Z (N)</span>{" "}
                Starting XI synced to the cloud.
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !supabaseReady}
              className="manga-cut-badge w-full min-h-[50px] bg-gradient-to-r from-[#00C2FF] via-ego-cyan to-[#45E6FF] text-pitch font-impact text-2xl font-black uppercase tracking-[0.14em] shadow-[0_0_26px_rgba(0,209,255,0.4)] hover:from-manga-white hover:via-manga-white hover:to-[#E2FAFF] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {busy
                ? mode === "LOGIN"
                  ? "AUTHENTICATING..."
                  : "CREATING EGOIST..."
                : mode === "LOGIN"
                ? "LOGIN & KICK OFF"
                : "REGISTER & KICK OFF"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
