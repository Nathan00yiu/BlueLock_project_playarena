"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    !SUPABASE_URL.includes("YOUR_PROJECT_REF") &&
    !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE_ANON_KEY")
);

let browserClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!browserClient) {
    browserClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: "bluelock_ego_arena_auth_v1",
      },
    });
  }
  return browserClient;
}

export async function invokeAdminUsersFunction<T = Record<string, unknown>>(
  payload: Record<string, unknown>
): Promise<{ data: T | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) {
    return { data: null, error: "Supabase is not configured." };
  }

  const {
    data: { session },
  } = await client.auth.getSession();
  if (!session?.access_token) {
    return { data: null, error: "Not authenticated." };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/admin-users`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(payload),
    });

    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const msg =
        typeof json.error === "string"
          ? json.error
          : `Admin Edge Function failed (${res.status})`;
      return { data: null, error: msg };
    }
    return { data: json as T, error: null };
  } catch (err) {
    return {
      data: null,
      error:
        err instanceof Error
          ? `${err.message} (Ensure the 'admin-users' Edge Function is deployed in Supabase.)`
          : "Network error calling admin-users Edge Function.",
    };
  }
}
