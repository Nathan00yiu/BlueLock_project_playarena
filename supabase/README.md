# Supabase Backend Setup — BLUE LOCK // EGO ARENA

Follow these 5 steps (takes ~3 minutes, free tier, no credit card needed):

## 1. Create a Free Supabase Project
1. Go to https://supabase.com and sign in.
2. Click **New Project**, choose an organization & region, set a database password, and wait ~60 seconds for provisioning.

## 2. Disable Email Confirmation (for Account No. + Password login)
1. In your Supabase Dashboard, open **Authentication → Providers → Email**.
2. Toggle **Confirm email** to **OFF** and click **Save**.
   *(Players register with Account No. + Password only — no email inbox required.)*

## 3. Run the Database Migration SQL
1. Open **SQL Editor → New Query** in Supabase.
2. Copy the entire contents of `supabase/migrations/001_initial_schema.sql` and click **Run**.

## 4. Connect Your App & GitHub Pages
1. Open **Project Settings → API** in Supabase and copy:
   - **Project URL** (`https://xxxxx.supabase.co`)
   - **Publishable / anon public key**
2. For local development, create `.env.local` in the project root:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
3. For GitHub Pages deployment, go to your GitHub repo **Settings → Secrets and variables → Actions → New repository secret** and add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## 5. Promote Your Own Account to DEV (Unlocks Dev Mode & `/admin`)
1. Open the game, click **START**, and register your own account (for example `DEV001` or `BL-10001`).
2. In Supabase **SQL Editor**, run:
   ```sql
   UPDATE public.profiles
   SET role = 'DEV'
   WHERE lower(account_no) = lower('YOUR_ACCOUNT_NO');
   ```
3. Refresh the game (or open `/admin/`) — you now have full **DEV Mode** and **Account Management Platform** access!

## Optional: Deploy Edge Function for Admin Password Reset / Create / Delete
To enable **Reset Password**, **Create Account**, and **Delete Account** inside `/admin/`:
```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy admin-users
```
*(All other `/admin` features — viewing accounts, editing Gems/Cards/Role, Ban/Unban, Reset Save, and Audit Logs — work immediately via Postgres RPCs without deploying the Edge Function.)*
