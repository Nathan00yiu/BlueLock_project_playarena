# BLUE LOCK // EGO ARENA

An interactive **90-minute 11 vs 11 tactical football RPG, FIFA-style character-collection gacha game, and multi-account cloud-synced multiplayer arena** inspired by *Blue Lock*. Built with **Next.js 15 (App Router)**, **React 19**, **Supabase (Auth + Postgres + RLS + Edge Functions)**, **Three.js / React Three Fiber**, **60fps Canvas2D ball-flight FX**, **custom GLSL Ego Aura shaders**, and **Tailwind CSS**.

**Live Demo:** https://nathan00yiu.github.io/BlueLock_project_playarena/

---

## Key Features

### 1. Multi-Account Auth, Cloud Saves & Async PvP (`SUPABASE`)
- **Start Menu Access Gate:** Clicking **Start** opens the **Login / Register** modal supporting:
  - **Email + Password** signup & login with real email verification (**Confirm email** ON) and **Forgot Password** reset links.
  - Optional custom **Account No.** (or one-click **Auto ID `BL-XXXXX`**) and **Display Name** (legacy Account No. login also supported).
- **New-Account Starter Pack:**
  - **`5,000` Ego Gems** (`DEFAULT_STARTER_GEMS`)
  - Full **11-Player Team Z (`N`) Starting XI** in **`4-3-3`** (`iemon_n`, `gagamaru_n`, `raichi_n`, `kuon_n`, `igarashi_n`, `chigiri_n`, `imamura_n`, `bachira_n`, `naruhaya_n`, `isagi_n`, `kunigami_n`) with zero out-of-position players.
- **Automatic Cross-Device Cloud Sync:** Every account syncs its gems, training data, pity count, scout records (up to 200), owned cards & `★0–★5` stars, all 5 saved teams, cleared PvE/Story stages, Infinity Tower progress, and preferences to Supabase (`player_saves` + `public_squads`), with per-account `localStorage` caching for fast loads.
- **Async PvP Arena & Leaderboard (`MATCH → PVP ARENA`):**
  - Challenge other registered players' real saved Starting XIs (with each card's exact `★` limit breaks).
  - Search friends by **Account No.** or Display Name, climb the **Top 50 ELO Leaderboard** (with a **Hide DEV accounts** toggle), and review your Attack/Defense match history.
  - Post-match ELO & Gem rewards are settled via the `record_pvp_match()` Postgres RPC.
- **Strict Server-Enforced `DEV` Role & `/admin/` Platform:**
  - Regular (`USER`) accounts have **no access** to Dev Mode, `+TEST GEMS`, card unlocks, or star editors—hidden in the UI, blocked in the reducer, and stripped server-side by a Postgres trigger (`guard_player_save_write`).
  - `DEV` accounts unlock the **Account Admin Platform** at [`/admin/`](https://nathan00yiu.github.io/BlueLock_project_playarena/admin/): KPI overview, searchable/filterable/sortable accounts directory, role & ban controls, Gems / Training Data / Pity / ELO editing, per-card grant/remove/star editor, reset to Team Z (`N`) + `5,000` Gems, password reset / create / delete account (via Edge Function), and full `admin_audit_logs`.

---

### 2. 90-Minute 11 vs 11 Tactical Football (`MATCH`, `STORY` & `INFINITY`)
- **15 Categorized PvE Stages** (`5 EASY`, `5 MEDIUM`, `5 HARD`), **18-Chapter Story Mode** spanning *Blue Lock* Chapter 1 through the U-20 World Cup arc, and **40-Floor Infinity Tower** with deterministic random teams and a 7-day weekly reset cooldown (unlimited resets in Dev Mode).
- **Pre-Match Scouting & Team Switcher:** Inspect the opponent's full 11-player formation pitch, head-to-head OVR / ATK / DEF / 6-stat comparison, click any rival card to inspect its stats & Ults, and switch between your **5 saved teams** right before `KICK OFF`.
- **Real-Football Match Clock & Added Time:**
  - Center-circle kickoff `(50, 50)` with **100% safe kickoff pass** to midfield after kickoff and every goal.
  - **1st Half (`0'–45'`)**, **Halftime 5-Player Backup Substitutions**, **2nd Half (`45'–90'`)**, and **Fourth Official Added Time (`+4'–+8'`)** with final PA attack continuation.
- **Penalty Area (PA) Scoring & Striker Physics:**
  - Inside-PA scoring boosts, `ST` killer multiplier, outside-PA penalties, distance & defender-marking pass interception risk, realistic dribble counters, and GK save retention vs. loose-ball rebounds.
- **Multi-Category Ults & 3-Ult Sequential Chains:**
  - `N / R / SR` cards carry **1 signature Ult**; `SSR / UR` cards carry **2 Ults** across `SHOOT`, `PASS`, `DRIBBLE`, and `DEFENSE`.
  - Each Ult is usable once per half (resetting at Halftime), and attackers can chain up to **3 Ults** with synergy bonuses.
- **3-Step Anime Broadcast Pacing:** Pre-flight Ult manga spreads / `ULT vs ULT` clashes → 60fps Canvas2D curved ball flight → animated Goal Celebration & scoreboard flip.

---

### 3. 5 Editable Team Presets & Squad Builder (`SQUAD XI`)
- Build, customize, and rename up to **5 separate teams (`T1`–`T5`)**, each saving its own **formation** (`4-3-3`, `3-4-3`, `4-4-2`, `3-5-2`), **11-player Starting XI**, and **5-player Halftime Backup Bench**.
- Full **drag-and-drop** assignment, animated selection arrow, `OVR ↓ / OVR ↑ / FIT` sorting, 1-click card inspection, and **`AUTO-BEST XI`**.
- **Position Affinity & GK Specialist Rule:**
  - Outfielders: `+20% BEST POS`, `+5% FIT`, `-15% OUT OF POS`.
  - Goalkeeper slot: True GKs gain **`+150%` (`2.5×`)**, non-GKs suffer **`-50%` (`0.5×`)**.

---

### 4. 112 Collectible Cards, 5 Rarity Tiers & Blue Lock Man Gacha (`SCOUT` & `BAG`)
- **112 Collectible Cards across 65 Blue Lock Characters** (+ 3 Facility units, `115` total) with colored card covers and B&W manga Ult spreads across **`N` / `R` / `SR` / `SSR` / `UR`**.
- **16 UR Cards:** *Isagi Yoichi (Gamble)*, *Michael Kaiser*, *Sae Itoshi*, *Julian Loki*, *Lavinho*, *Chris Prince*, *Marc Snuffy*, *Don Lorenzo*, *Vivien Hugo*, *Bunny Iglesias*, *Noel Noa*, *Teddy Knight*, *Adam Blake*, *Dada Silva*, *Leonardo Luna*, and *Pablo Cavasoz*.
- **6 Focused Scout Pools:**
  1. `SINGLE PICK-UP // ISAGI (GAMBLE)`
  2. `WORLD FIVE UR POOL`
  3. `WORLD MASTERS UR POOL`
  4. `NEW GEN XI UR POOL`
  5. `NEL RISING STARS SSR POOL`
  6. `BLUE LOCK EGOIST SCOUT`
- Interactive **Blue Lock Man Shoot-to-Pull** penalty showdown, **10x SR+ guarantee**, **50-pull SSR/UR hard pity**, duplicate **Limit Breaks (`★1–★5`)**, and recent **Scout Records** history modal.
- **Collecting Bag (`BAG`):** Track all 112 cards (`ALL / OWNED / LOCKED`, rarity, position incl. `GK`, `OVR` sort) with 1-click full **Card Preview Modal**.

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router, `output: "export"`), React 19, TypeScript 5, Tailwind CSS 3
- **Backend:** Supabase (Auth, PostgreSQL, Row Level Security, RPCs, Edge Functions)
- **Graphics & FX:** Three.js, React Three Fiber, custom GLSL 3D curl-noise aura shaders, 60fps Canvas2D pitch FX
- **Audio:** Web Audio API SFX (`src/lib/audio.ts`) + dynamic BGM controller (`src/lib/bgm.ts`) for Start Menu, Lobby, and Live Match
- **Testing:** Node.js built-in test runner (`node --test` — **41 passing tests across 10 suites**)
- **Hosting:** GitHub Pages (static export via GitHub Actions)

---

## Project Structure

```text
├── .github/workflows/
│   ├── ci.yml                         # PR typecheck & test workflow
│   └── deploy-pages.yml               # GitHub Pages build + deploy (injects Supabase secrets)
├── public/panels/optimized/           # Card covers (/cards/*.webp) & B&W manga Ult spreads
├── supabase/
│   ├── migrations/001_initial_schema.sql # Tables, RLS policies, triggers, PvP & Admin RPCs
│   ├── functions/admin-users/index.ts # DEV-only Edge Function (create/reset-pw/delete user)
│   └── README.md                      # Step-by-step Supabase setup guide
└── src/
    ├── app/
    │   ├── page.tsx                   # Main game shell (StartMenu + AuthModal + tabs + footer)
    │   ├── admin/page.tsx             # DEV-only /admin Account Management Platform gate
    │   ├── globals.css                # Manga halftone, foil, goal slam & responsive styles
    │   └── layout.tsx                 # Dark theme, fonts & PWA metadata
    ├── components/
    │   ├── admin/                     # AdminDashboard, AccountDetailModal, CreateAccountModal
    │   ├── AuthModal.tsx              # Email / Account No. Login, Register & Forgot Password modal
    │   ├── MatchArena.tsx             # PvE / Async PvP toggle + 90' tactical match UI
    │   ├── PvpArenaView.tsx           # Online challengers, Top 50 ELO leaderboard & match log
    │   ├── InfinityTowerView.tsx      # 40-floor Infinity Tower climb UI
    │   ├── StoryModeView.tsx          # 18-chapter Blue Lock saga progression map
    │   ├── SquadBuilder.tsx           # 5-team preset bar, drag-and-drop XI & 5-slot bench
    │   ├── ScoutView.tsx              # 6 scout banners, rates & pity tracker (+ ScoutRecordsModal)
    │   ├── CollectingBag.tsx          # 112-card vault with filters, sort & card inspector
    │   ├── NavigationHud.tsx          # Top HUD (Account No., OVR, Gems, DEV/ADMIN, BGM/SFX)
    │   ├── SettingsModal.tsx          # Account & Cloud Sync, transitions, audio & DEV-only sandbox
    │   ├── StartMenu.tsx              # Start Menu with live aura & signed-in account chip
    │   └── ...                        # Pitch, Ult cut-ins, CardPreview, PullModal, LandscapeGuard
    ├── data/
    │   ├── characters.ts              # 112 collectible cards (65 chars) + Team Z N STARTER_CARD_IDS
    │   ├── formations.ts              # 4-3-3 (default), 3-4-3, 4-4-2, 3-5-2 coordinates
    │   ├── stages.ts                  # 15 PvE stages + Async PvP stage override types
    │   ├── story.ts                   # 18 Story Mode chapters
    │   └── ultKits.ts                 # Multi-category Ult kits
    ├── engine/
    │   ├── __tests__/gameEngine.test.ts # 41 automated unit tests (10 suites)
    │   ├── gacha.ts                   # 6 weighted banners, 10x SR+ & 50-pull pity
    │   ├── infinityTower.ts           # 40-floor generator & 7-day reset logic
    │   ├── matchEngine.ts             # 90' tactical engine, PA physics, AI & per-card PvP stats
    │   ├── pitchMotion.ts             # 22-player de-overlap solver & ball flight FX
    │   └── stats.ts                   # Stat scaling, GK +150% rule, affinity & Auto-Best XI
    ├── lib/
    │   ├── accountHelpers.ts          # Email / Account No. / Password validation helpers
    │   ├── supabase.ts                # Supabase browser client & admin Edge Function invoker
    │   ├── assetPath.ts               # GitHub Pages basePath helper
    │   ├── audio.ts                   # Procedural SFX engine
    │   └── bgm.ts                     # Soundtrack / BGM manager
    └── store/
        ├── authStore.tsx              # Supabase Auth, profiles, roles & ban enforcement
        └── gameStore.tsx              # Game state, Team Z starter, cloud sync & Dev-only guards
```

---

## Getting Started

### Prerequisites

- Node.js `>= 22`
- npm `>= 10`
- A free [Supabase](https://supabase.com) project (see [`supabase/README.md`](supabase/README.md))

### Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in your Supabase public keys:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
   ```
3. Run `supabase/migrations/001_initial_schema.sql` in the Supabase **SQL Editor**.
4. Configure **Authentication → URL Configuration** in Supabase and add `http://localhost:3000/**` (and your GitHub Pages URL) to **Redirect URLs**.
5. Start the dev server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (game) or [http://localhost:3000/admin/](http://localhost:3000/admin/) (Admin Platform, `DEV` accounts only).

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Next.js development server |
| `npm run test` | Run automated engine unit tests (`node --test`) |
| `npm run typecheck` | Run strict TypeScript validation (`tsc --noEmit`) |
| `npm run build` | Build the static production export into `out/` |

---

## Promoting an Account to `DEV` (Unlocks Dev Mode & `/admin/`)

Register your account from the Start Menu first, then run one query in the Supabase **SQL Editor**:

```sql
-- By email:
UPDATE public.profiles p
SET role = 'DEV'
FROM auth.users u
WHERE p.id = u.id
  AND lower(u.email) = lower('your@email.com');

-- Or by Account No.:
UPDATE public.profiles
SET role = 'DEV'
WHERE lower(account_no) = lower('BL-10001');
```

*(Optional)* Deploy the Edge Function to enable **Create Account**, **Reset Password**, and **Delete Account** inside `/admin/`:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy admin-users
```

---

## Deploying to GitHub Pages (GitHub Actions)

1. In your GitHub repo, open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
2. Open **Settings → Secrets and variables → Actions → Repository secrets** and add:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. Push to `main` (or trigger **Actions → Deploy to GitHub Pages → Run workflow**). Both `/` and `/admin/` export cleanly into `out/`.
4. In Supabase **Authentication → URL Configuration**, set **Site URL** to your GitHub Pages URL and add `https://<your-username>.github.io/BlueLock_project_playarena/**` to **Redirect URLs**.

### Testing the Static Export Locally

```bash
# macOS / Linux
NEXT_PUBLIC_BASE_PATH=/BlueLock_project_playarena npm run build

# Windows PowerShell
$env:NEXT_PUBLIC_BASE_PATH="/BlueLock_project_playarena"; npm run build
```

---

## Security Notes (v1)

- **Server-enforced:** `profiles.role`, `profiles.status`, `profiles.account_no`, `save_data.devMode` (forced `false` for non-`DEV` accounts), `public_squads.pvp_rating` / W-L-D (updated only via `record_pvp_match()`), and all `admin_*` RPCs / `admin-users` Edge Function checks.
- **v1 Client-Trusted (Roadmap for v2):** `player_saves` JSON (`gems`, `ownedCards`, `pity_count`) and reported Async PvP scores are submitted by the client for fast v1 iteration. For cheat-proof competitive PvP, move gacha/rewards/match simulation into server-side RPCs or Edge Functions.

---

## Disclaimer & Credits

This is a **non-commercial fan game prototype** created for interactive web, game-design, and WebGL shader experimentation.

*Blue Lock* is written by **Muneyuki Kaneshiro** and illustrated by **Yusuke Nomura**, published by **Kodansha**. All original characters, manga panels, story arcs, and trademarks belong to their respective copyright holders.
