// Supabase Edge Function: admin-users
// Deploy with: supabase functions deploy admin-users
// Handles privileged DEV-only user actions using SUPABASE_SERVICE_ROLE_KEY:
//   - CREATE_ACCOUNT (creates USER or DEV account directly)
//   - RESET_PASSWORD (sets a new password for any account)
//   - DELETE_ACCOUNT (deletes auth user + cascades profile/save)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const ACCOUNT_EMAIL_DOMAIN = "accounts.bluelock-arena.local";
const ACCOUNT_NO_REGEX = /^[A-Za-z0-9_-]{4,20}$/;

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ error: "Missing Authorization header" }, 401);
    }

    // 1. Verify caller JWT using anon client
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user: caller },
      error: callerErr,
    } = await userClient.auth.getUser();
    if (callerErr || !caller) {
      return jsonResponse({ error: "Invalid session" }, 401);
    }

    // 2. Confirm caller is an ACTIVE DEV account using service client
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: callerProfile, error: profErr } = await adminClient
      .from("profiles")
      .select("id, account_no, role, status")
      .eq("id", caller.id)
      .single();

    if (
      profErr ||
      !callerProfile ||
      callerProfile.role !== "DEV" ||
      callerProfile.status !== "ACTIVE"
    ) {
      return jsonResponse({ error: "DEV clearance required" }, 403);
    }

    const body = await req.json();
    const action = String(body?.action ?? "");

    if (action === "CREATE_ACCOUNT") {
      let accountNo = String(body?.accountNo ?? "").trim().toUpperCase();
      const displayName = String(body?.displayName ?? "").trim();
      const password = String(body?.password ?? "");
      const role = body?.role === "DEV" ? "DEV" : "USER";
      const startingGems = Number.isFinite(Number(body?.gems))
        ? Math.max(0, Math.round(Number(body.gems)))
        : 5000;

      if (!accountNo) {
        const { data: generated, error: genErr } = await adminClient.rpc(
          "generate_next_account_no"
        );
        if (genErr || !generated) {
          return jsonResponse({ error: "Failed to generate Account No." }, 500);
        }
        accountNo = String(generated).toUpperCase();
      }

      if (!ACCOUNT_NO_REGEX.test(accountNo)) {
        return jsonResponse(
          { error: "Account No. must be 4–20 characters (A-Z, 0-9, _ or -)." },
          400
        );
      }
      if (password.length < 6) {
        return jsonResponse(
          { error: "Password must be at least 6 characters." },
          400
        );
      }

      const rawEmail = String(body?.email ?? "").trim().toLowerCase();
      const email = rawEmail && rawEmail.includes("@")
        ? rawEmail
        : `${accountNo.toLowerCase()}@${ACCOUNT_EMAIL_DOMAIN}`;
      const { data: created, error: createErr } =
        await adminClient.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            account_no: accountNo,
            display_name: displayName || accountNo,
          },
        });

      if (createErr || !created.user) {
        return jsonResponse(
          { error: createErr?.message ?? "Failed to create account" },
          400
        );
      }

      if (role === "DEV") {
        await adminClient
          .from("profiles")
          .update({ role: "DEV" })
          .eq("id", created.user.id);
      }

      if (startingGems !== 5000) {
        await adminClient
          .from("player_saves")
          .update({ gems: startingGems })
          .eq("user_id", created.user.id);
      }

      await adminClient.from("admin_audit_logs").insert({
        admin_id: callerProfile.id,
        admin_account_no: callerProfile.account_no,
        target_user_id: created.user.id,
        target_account_no: accountNo,
        action: "CREATE_ACCOUNT",
        details: { role, startingGems },
      });

      return jsonResponse({
        ok: true,
        userId: created.user.id,
        accountNo,
        role,
      });
    }

    if (action === "RESET_PASSWORD") {
      const targetUserId = String(body?.userId ?? "");
      const newPassword = String(body?.newPassword ?? "");
      if (!targetUserId || newPassword.length < 6) {
        return jsonResponse(
          { error: "Target user and a password of at least 6 characters are required." },
          400
        );
      }

      const { data: targetProfile } = await adminClient
        .from("profiles")
        .select("account_no")
        .eq("id", targetUserId)
        .single();

      const { error: updateErr } = await adminClient.auth.admin.updateUserById(
        targetUserId,
        { password: newPassword }
      );
      if (updateErr) {
        return jsonResponse({ error: updateErr.message }, 400);
      }

      await adminClient.from("admin_audit_logs").insert({
        admin_id: callerProfile.id,
        admin_account_no: callerProfile.account_no,
        target_user_id: targetUserId,
        target_account_no: targetProfile?.account_no ?? null,
        action: "RESET_PASSWORD",
        details: { resetBy: callerProfile.account_no },
      });

      return jsonResponse({ ok: true });
    }

    if (action === "DELETE_ACCOUNT") {
      const targetUserId = String(body?.userId ?? "");
      if (!targetUserId) {
        return jsonResponse({ error: "Target userId is required." }, 400);
      }
      if (targetUserId === callerProfile.id) {
        return jsonResponse(
          { error: "Cannot delete your own DEV account." },
          400
        );
      }

      const { data: targetProfile } = await adminClient
        .from("profiles")
        .select("account_no")
        .eq("id", targetUserId)
        .single();

      await adminClient.from("admin_audit_logs").insert({
        admin_id: callerProfile.id,
        admin_account_no: callerProfile.account_no,
        target_user_id: null,
        target_account_no: targetProfile?.account_no ?? targetUserId,
        action: "DELETE_ACCOUNT",
        details: { deletedUserId: targetUserId },
      });

      const { error: delErr } =
        await adminClient.auth.admin.deleteUser(targetUserId);
      if (delErr) {
        return jsonResponse({ error: delErr.message }, 400);
      }

      return jsonResponse({ ok: true });
    }

    return jsonResponse({ error: `Unknown action: ${action}` }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected error";
    return jsonResponse({ error: message }, 500);
  }
});
