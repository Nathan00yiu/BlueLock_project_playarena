"use client";

import React, { useEffect, useState } from "react";
import { invokeAdminUsersFunction } from "@/lib/supabase";
import { useAuth } from "@/store/authStore";
import { DEFAULT_STARTER_GEMS } from "@/store/gameStore";

interface CreateAccountModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export default function CreateAccountModal({
  open,
  onClose,
  onCreated,
}: CreateAccountModalProps) {
  const { generateAccountNo } = useAuth();
  const [email, setEmail] = useState("");
  const [accountNo, setAccountNo] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"USER" | "DEV">("USER");
  const [gems, setGems] = useState(String(DEFAULT_STARTER_GEMS));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setEmail("");
    setAccountNo("");
    setDisplayName("");
    setPassword("");
    setRole("USER");
    setGems(String(DEFAULT_STARTER_GEMS));
    setError(null);
  }, [open]);

  if (!open) return null;

  const handleAutoId = async () => {
    const id = await generateAccountNo();
    if (id) setAccountNo(id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      const parsedGems = Number.parseInt(gems, 10);
      const { error: fnErr } = await invokeAdminUsersFunction({
        action: "CREATE_ACCOUNT",
        email: email.trim() || undefined,
        accountNo: accountNo.trim() || undefined,
        displayName: displayName.trim() || undefined,
        password,
        role,
        gems: Number.isFinite(parsedGems) ? Math.max(0, parsedGems) : DEFAULT_STARTER_GEMS,
      });

      if (fnErr) {
        setError(fnErr);
        return;
      }

      onCreated();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-pitch/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
      onClick={() => !busy && onClose()}
    >
      <div
        className="w-full max-w-md border-2 border-ego-cyan/75 bg-pitch shadow-[0_0_60px_rgba(0,209,255,0.25)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-manga-white/15">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-ego-cyan">
              ADMIN // PROVISION USER
            </div>
            <h3 className="font-impact text-3xl font-black uppercase tracking-wide mt-0.5">
              CREATE ACCOUNT
            </h3>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-3 py-1.5 border border-manga-white/25 font-mono text-[10px] uppercase tracking-[0.16em] text-manga-white/75 hover:border-ego-cyan hover:text-ego-cyan"
          >
            CLOSE [X]
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="border border-rose-500/70 bg-rose-500/15 px-3 py-2 font-mono text-[11px] text-rose-200">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ego-cyan">
              EMAIL ADDRESS (OPTIONAL)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Leave blank to use internal Account No. login"
              className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ego-cyan">
                ACCOUNT NO. (OPTIONAL FOR AUTO)
              </label>
              <button
                type="button"
                onClick={handleAutoId}
                className="px-2 py-0.5 border border-ego-cyan/45 text-ego-cyan font-mono text-[10px] uppercase hover:bg-ego-cyan/15"
              >
                AUTO ID
              </button>
            </div>
            <input
              type="text"
              value={accountNo}
              onChange={(e) => setAccountNo(e.target.value.toUpperCase())}
              maxLength={20}
              placeholder="Leave blank for BL-XXXXX"
              className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm uppercase text-manga-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-manga-white/75">
              DISPLAY NAME
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={24}
              placeholder="Defaults to Account No."
              className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-ego-cyan">
              INITIAL PASSWORD
            </label>
            <input
              type="password"
              required
              minLength={6}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-sm text-manga-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-manga-white/75">
                ROLE
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value === "DEV" ? "DEV" : "USER")}
                className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-xs text-manga-white"
              >
                <option value="USER">USER (STANDARD)</option>
                <option value="DEV">DEV (FULL ACCESS)</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-manga-white/75">
                STARTING GEMS
              </label>
              <input
                type="number"
                min={0}
                value={gems}
                onChange={(e) => setGems(e.target.value)}
                className="w-full px-3 py-2 bg-pitch border border-manga-white/25 focus:border-ego-cyan focus:outline-none font-mono text-xs text-manga-white"
              />
            </div>
          </div>

          <p className="font-mono text-[10px] text-manga-white/45 leading-relaxed">
            Requires the <code className="text-ego-cyan">admin-users</code> Supabase Edge
            Function to be deployed.
          </p>

          <button
            type="submit"
            disabled={busy}
            className="manga-cut-badge w-full min-h-[44px] bg-ego-cyan text-pitch font-mono text-xs font-bold uppercase tracking-[0.2em] hover:bg-manga-white transition-colors disabled:opacity-50"
          >
            {busy ? "CREATING ACCOUNT..." : "CREATE ACCOUNT"}
          </button>
        </form>
      </div>
    </div>
  );
}
