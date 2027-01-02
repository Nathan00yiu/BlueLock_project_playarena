"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import {
  normalizeAccountNo,
  resolveAuthEmail,
  validateAccountNo,
  validateEmail,
  validatePassword,
} from "@/lib/accountHelpers";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";

export type AccountRole = "USER" | "DEV";
export type AccountStatus = "ACTIVE" | "BANNED";

export interface UserProfile {
  id: string;
  accountNo: string;
  displayName: string;
  role: AccountRole;
  status: AccountStatus;
  banReason: string | null;
  createdAt: string;
  lastLoginAt: string;
}

interface RawProfileRow {
  id: string;
  account_no: string;
  display_name: string;
  role: string;
  status: string;
  ban_reason: string | null;
  created_at: string;
  last_login_at: string;
}

function mapProfileRow(row: RawProfileRow): UserProfile {
  return {
    id: row.id,
    accountNo: row.account_no,
    displayName: row.display_name,
    role: row.role === "DEV" ? "DEV" : "USER",
    status: row.status === "BANNED" ? "BANNED" : "ACTIVE",
    banReason: row.ban_reason,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
  };
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
  message?: string;
  verificationRequired?: boolean;
  profile?: UserProfile;
}

interface AuthContextValue {
  supabaseReady: boolean;
  authLoading: boolean;
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  isAuthenticated: boolean;
  /** Strictly true ONLY when server profile confirms role === "DEV" and status === "ACTIVE" */
  isDevAccount: boolean;
  login: (identifier: string, password: string) => Promise<AuthActionResult>;
  register: (input: {
    email: string;
    accountNo?: string;
    displayName?: string;
    password: string;
  }) => Promise<AuthActionResult>;
  resetPasswordByEmail: (email: string) => Promise<AuthActionResult>;
  generateAccountNo: () => Promise<string | null>;
  updateDisplayName: (displayName: string) => Promise<AuthActionResult>;
  refreshProfile: () => Promise<UserProfile | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function fetchProfileWithRetry(
  userId: string,
  retries = 4
): Promise<{ profile: UserProfile | null; error: string | null }> {
  const supabase = getSupabaseClient();
  if (!supabase) return { profile: null, error: "Supabase not configured." };

  let lastError: string | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const { data, error } = await supabase
      .from("profiles")
      .select(
        "id, account_no, display_name, role, status, ban_reason, created_at, last_login_at"
      )
      .eq("id", userId)
      .maybeSingle();

    if (!error && data) {
      return { profile: mapProfileRow(data as RawProfileRow), error: null };
    }
    if (error) {
      lastError = error.message;
    }
    if (attempt < retries) {
      await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
    }
  }
  return { profile: null, error: lastError };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const loadProfileForSession = useCallback(async (nextSession: Session | null) => {
    if (!nextSession?.user) {
      setProfile(null);
      return null;
    }

    const { profile: loaded } = await fetchProfileWithRetry(nextSession.user.id, 3);
    if (!loaded) {
      setProfile(null);
      return null;
    }

    if (loaded.status === "BANNED") {
      const supabase = getSupabaseClient();
      await supabase?.auth.signOut();
      setSession(null);
      setProfile(null);
      return null;
    }

    setProfile(loaded);
    return loaded;
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    let active = true;

    const init = async () => {
      try {
        const {
          data: { session: currentSession },
        } = await supabase.auth.getSession();
        if (!active) return;
        setSession(currentSession);
        if (currentSession?.user) {
          await loadProfileForSession(currentSession);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    };

    void init();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (!nextSession?.user) {
        setProfile(null);
      } else {
        void loadProfileForSession(nextSession);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfileForSession]);

  const login = useCallback(
    async (identifier: string, password: string): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return {
          ok: false,
          error:
            "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
        };
      }

      const idCheck = resolveAuthEmail(identifier);
      if (!idCheck.valid) {
        return { ok: false, error: idCheck.error };
      }
      const pwCheck = validatePassword(password);
      if (!pwCheck.valid) {
        return { ok: false, error: pwCheck.error };
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: idCheck.email,
        password,
      });

      if (error || !data.user) {
        const lowerMsg = error?.message?.toLowerCase() ?? "";
        return {
          ok: false,
          error: lowerMsg.includes("email not confirmed")
            ? "Please verify your email first (check your inbox for the Supabase confirmation link)."
            : error?.message === "Invalid login credentials"
            ? "Invalid email / Account No. or password."
            : error?.message ?? "Sign-in failed.",
        };
      }

      const { profile: loaded, error: profileErr } = await fetchProfileWithRetry(
        data.user.id,
        3
      );
      if (!loaded) {
        await supabase.auth.signOut();
        return {
          ok: false,
          error: profileErr
            ? `Could not load account profile: ${profileErr}`
            : "Account profile not found in public.profiles. Check Supabase SQL Editor to backfill the missing profile row.",
        };
      }

      if (loaded.status === "BANNED") {
        await supabase.auth.signOut();
        return {
          ok: false,
          error: loaded.banReason
            ? `This account is banned: ${loaded.banReason}`
            : "This account has been suspended by an administrator.",
        };
      }

      // Stamp last_login_at (non-blocking)
      void supabase
        .from("profiles")
        .update({ last_login_at: new Date().toISOString() })
        .eq("id", data.user.id);

      setSession(data.session);
      setProfile(loaded);
      return { ok: true, profile: loaded };
    },
    []
  );

  const generateAccountNo = useCallback(async (): Promise<string | null> => {
    const supabase = getSupabaseClient();
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("generate_next_account_no");
    if (error || typeof data !== "string") return null;
    return normalizeAccountNo(data);
  }, []);

  const register = useCallback(
    async (input: {
      email: string;
      accountNo?: string;
      displayName?: string;
      password: string;
    }): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return {
          ok: false,
          error:
            "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
        };
      }

      const emailCheck = validateEmail(input.email);
      if (!emailCheck.valid) {
        return { ok: false, error: emailCheck.error };
      }

      const pwCheck = validatePassword(input.password);
      if (!pwCheck.valid) {
        return { ok: false, error: pwCheck.error };
      }

      let finalAccountNo = normalizeAccountNo(input.accountNo ?? "");
      if (!finalAccountNo) {
        const generated = await generateAccountNo();
        if (!generated) {
          return {
            ok: false,
            error: "Could not auto-generate an Account No. Please type one manually.",
          };
        }
        finalAccountNo = generated;
      } else {
        const accCheck = validateAccountNo(finalAccountNo);
        if (!accCheck.valid) {
          return { ok: false, error: accCheck.error };
        }
        finalAccountNo = accCheck.normalized;

        const { data: available, error: availErr } = await supabase.rpc(
          "check_account_no_available",
          { p_account_no: finalAccountNo }
        );
        if (!availErr && available === false) {
          return {
            ok: false,
            error: `Account No. "${finalAccountNo}" is already taken.`,
          };
        }
      }

      const finalDisplayName =
        (input.displayName ?? "").trim().slice(0, 24) || finalAccountNo;

      const emailRedirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}${window.location.pathname}`
          : undefined;

      const { data, error } = await supabase.auth.signUp({
        email: emailCheck.normalized,
        password: input.password,
        options: {
          emailRedirectTo,
          data: {
            account_no: finalAccountNo,
            display_name: finalDisplayName,
          },
        },
      });

      if (error || !data.user) {
        const msg =
          error?.message?.toLowerCase().includes("already registered")
            ? `Email "${emailCheck.normalized}" is already registered.`
            : error?.message ?? "Registration failed.";
        return { ok: false, error: msg };
      }

      // With "Confirm email" ON, Supabase creates the user and emails a verification link.
      if (!data.session) {
        return {
          ok: true,
          verificationRequired: true,
          message: `Verification email sent to ${emailCheck.normalized}! Confirm your email from your inbox, then log in here. Your Account No. is ${finalAccountNo}.`,
        };
      }

      const { profile: loaded, error: profileErr } = await fetchProfileWithRetry(
        data.user.id,
        5
      );
      if (!loaded) {
        return {
          ok: false,
          error: profileErr
            ? `Account created, but profile load failed: ${profileErr}`
            : "Account created, but database tables are missing. Run supabase/migrations/001_initial_schema.sql in Supabase SQL Editor.",
        };
      }

      setSession(data.session);
      setProfile(loaded);
      return { ok: true, profile: loaded };
    },
    [generateAccountNo]
  );

  const resetPasswordByEmail = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return { ok: false, error: "Supabase is not configured." };
      }
      const check = validateEmail(email);
      if (!check.valid) {
        return { ok: false, error: check.error };
      }
      const redirectTo =
        typeof window !== "undefined"
          ? `${window.location.origin}${window.location.pathname}`
          : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(
        check.normalized,
        { redirectTo }
      );
      if (error) {
        return { ok: false, error: error.message };
      }
      return {
        ok: true,
        message: `Password reset link sent to ${check.normalized}. Check your inbox.`,
      };
    },
    []
  );

  const updateDisplayName = useCallback(
    async (displayName: string): Promise<AuthActionResult> => {
      const supabase = getSupabaseClient();
      if (!supabase || !session?.user) {
        return { ok: false, error: "Not signed in." };
      }
      const cleaned = displayName.trim().slice(0, 24);
      if (!cleaned) {
        return { ok: false, error: "Display name cannot be empty." };
      }

      const { error } = await supabase
        .from("profiles")
        .update({ display_name: cleaned })
        .eq("id", session.user.id);

      if (error) {
        return { ok: false, error: error.message };
      }

      const { profile: refreshed } = await fetchProfileWithRetry(session.user.id, 1);
      if (refreshed) setProfile(refreshed);
      return { ok: true, profile: refreshed ?? undefined };
    },
    [session?.user]
  );

  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (!session?.user) return null;
    const loaded = await loadProfileForSession(session);
    return loaded;
  }, [session, loadProfileForSession]);

  const logout = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
  }, []);

  const isDevAccount = Boolean(
    profile && profile.role === "DEV" && profile.status === "ACTIVE"
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      supabaseReady: isSupabaseConfigured,
      authLoading,
      session,
      user: session?.user ?? null,
      profile,
      isAuthenticated: Boolean(session?.user && profile && profile.status === "ACTIVE"),
      isDevAccount,
      login,
      register,
      resetPasswordByEmail,
      generateAccountNo,
      updateDisplayName,
      refreshProfile,
      logout,
    }),
    [
      authLoading,
      session,
      profile,
      isDevAccount,
      login,
      register,
      resetPasswordByEmail,
      generateAccountNo,
      updateDisplayName,
      refreshProfile,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside <AuthProvider>");
  }
  return ctx;
}
