# BLUE LOCK // EGO ARENA

An interactive **90-minute 11 vs 11 tactical football RPG and FIFA-style character-collection gacha game** inspired by *Blue Lock*. Built with **Next.js 15 (App Router)**, **React 19**, **Three.js / React Three Fiber**, **60fps Canvas2D ball-flight FX**, **custom GLSL Ego Aura shaders**, and **Tailwind CSS**.

https://nathan00yiu.github.io/BlueLock_project_playarena/

---

## Key Features

### 1. 90-Minute 11 vs 11 Tactical Football (`11V11 MATCH` & `STORY MODE`)
- **7 Progressive PvE Stages** (`Team V` → `Top 3 Rivalry` → `U-20 Japan XI` → `Bastard × PXG` → `Blue Lock Apex XI` → `World Masters XI` → `World Cup Final XI`) plus a **15-Chapter Story Mode** spanning *Blue Lock* Chapter 1 through the U-20 World Cup / latest arc.
- **Pre-Match Scouting & Team Switcher:** Inspect the opponent's full 11-player formation pitch, head-to-head OVR / ATK / DEF / 6-stat comparison, click any rival card to inspect its stats & Ults, and switch between your **5 saved teams** right before `KICK OFF`.
- **Real-Football Match Clock & Added Time:**
  - Random center-circle kickoff `(50, 50)`, **1st Half (`0'–45'`)**, **Halftime 5-Player Backup Substitutions**, and **2nd Half (`45'–90'`)**.
  - Action timings: **Pass / Pass Ult (`3'`)**, **Dribble / Dribble Ult (`3'`)**, **Normal Shot (`3'`)**, and **Shoot Ult (`8'`)**.
  - **Fourth Official Added Time Board:** Reaching `45'` or `90'` opens an LED Added Time window (`+4'–+8'`) and tracks `45+X'` / `90+X'` stoppage time until the added minutes finish.
- **Penalty Area (PA) Scoring & Striker Physics:**
  - Scoring depends heavily on PA proximity for **both** teams: inside the PA (`1.06×–1.20×`), edge of PA (`0.72×–0.98×`), midfield (`0.32×–0.58×`), and own half (`0.12×–0.26×`).
  - **ST Inside-PA Killer Boost:** Center strikers (`ST` / `LST` / `RST`) inside the PA gain **`×2.0`** shooting power (`×1.45` for wing `FW`s); shots taken **outside the PA** suffer **`×0.8`**.
- **Living 22-Player Pitch, Passing & Dribbling:**
  - After every Pass, Dribble, Ult, or rebound, all **22 players move dynamically** — attackers push into PA shooting spots while the 3 closest defenders close down the ball to press and steal.
  - **Distance & Marking Pass Physics:** Longer passes steadily increase interception risk, and high-`DEF` defenders near the receiver or in the lane sharply lower completion `%` (shown live with `SHORT / MID / LONG` tags and marker `DEF` ratings).
  - **Realistic Dribble Counters:** Dribble reaches from midfield to the PA without teleporting across the pitch; nearby high-`DEF` stoppers and Rival Defense Ults can block or steal both Normal Dribbles and Dribble Ults.
- **Multi-Category Ults & 3-Ult Sequential Chains:**
  - `N / R / SR` cards carry **1 signature Ult**; `SSR / UR` cards carry **2 Ults** across `SHOOT`, `PASS`, `DRIBBLE`, and `DEFENSE`.
  - Every individual Ult is usable **once per half** (resetting at Halftime).
  - Chain up to **3 Ults** in a single attack (e.g., *Sae Pass Ult → Isagi Pass Ult → Rin Shoot Ult*) with stacking chain & duo-synergy bonuses.
- **Symmetrical Rival AI & Balanced Defense:**
  - The computer team starts from center/midfield and must Pass or Dribble into your PA to score effectively, actively using Pass Ults and Dribble Ults to suppress non-Ult defense.
  - Nearby Home defenders receive `+20%` / `+10%` press bonuses (`-24%` when far from the ball). Multi-defender combos scale by **`×1.0` (1)**, **`×0.75` (2)**, and **`×0.55` (3)**.
  - Non-Ult defenders used during a Rival possession are locked out (`BEAT / LOCKED`) until the attack ends in a block or goal.
  - **Goalkeeper Retention & Loose-Ball Rebounds:** When a GK saves a shot, the GK holds the ball in the box to build out from the back; outfield blocks trigger distance-weighted loose-ball rebounds across the pitch.
- **3-Step Anime Broadcast Pacing:**
  1. **Pre-Flight Ult Anime:** Plays single/multi-Ult manga spreads, split-screen **`ULT vs ULT`** clashes, or Rival Ult cut-ins first (without spoiling the score).
  2. **60fps Canvas2D Ball Flight:** Readable curved pass/dribble/shot animation across the pitch with trail, hit-stop, net-impact sound, and live score update.
  3. **Animated Goal Celebration & End Screen:** Shows the winning scorer's uncropped manga Ult with `GOAL!!` / `SUPER GOAL!!` slam and a **big centered animated scoreboard flip** (waits for click in manual mode; auto-continues in `AUTO` mode), followed by a Full-Time summary with scorers, timestamps, and rewards.

---

### 2. 5 Editable Team Presets & Squad Builder (`SQUAD XI`)
- Build, customize, and rename up to **5 separate teams (`T1`–`T5`)**, each saving its own **formation** (`3-4-3`, `4-3-3`, `4-4-2`, `3-5-2`), **11-player Starting XI**, and **5-player Halftime Backup Bench**.
- Full **drag-and-drop** pitch and bench assignment, animated selection arrow indicator, `OVR ↓ / OVR ↑ / FIT` sorting, 1-click card inspection, and one-click **`AUTO-BEST XI`**.
- **Position Affinity & GK Specialist Rule:**
  - Outfielders: `+20% BEST POS`, `+5% FIT`, `-15% OUT OF POS`.
  - Goalkeeper slot: True GKs gain **`+150%` (`2.5×`)**, while non-GKs suffer **`-50%` (`0.5×`)** so outfielders never replace real goalkeepers.

---

### 3. 87 Collectible Cards, 5 Rarity Tiers & Blue Lock Man Gacha (`SCOUT` & `BAG`)
- **87 Collectible Cards across 41 Blue Lock Characters** (plus 4 Facility starter units), capped at **110 OVR/Stat** with unique colored card covers and 5-panel B&W manga Ult spreads per character:
  - **`N`** (Monochrome Steel, max Lv.20), **`R`** (Electric Cobalt, max Lv.30), **`SR`** (Amethyst Violet, max Lv.40), **`SSR`** (Crystalline Gold TOTY Foil, max Lv.50), and **`UR`** (Prismatic Crimson-Gold Foil, max Lv.60).
- **12 UR Cards:** *Isagi Yoichi (Gamble)*, *Michael Kaiser*, *Sae Itoshi*, *Julian Loki*, *Lavinho*, *Chris Prince*, *Marc Snuffy*, *Don Lorenzo*, *Vivien Hugo*, *Bunny Iglesias*, *Noel Noa*, and *Teddy Knight* (plus SSR stars including *Charles Chevalier*, *Innocent Onazi*, *Kurona*, *Otoya*, *Yukimiya*, *Karasu*, *Hiori*, *Ness*, *Agi*, *Gagamaru*, *Niko*, *Aryu*, *Rin*, *Shidou*, *Aiku*, *Isagi*, *Barou*, *Nagi*, *Bachira*, *Chigiri*, *Kunigami*, *Reo*).
- **5 Focused Scout Pools:**
  1. `Isagi (Gamble) UR Single Pick-Up` (`8.0×` focus)
  2. `World Masters UR` (Noa, Snuffy, Lavinho, Chris Prince, Loki)
  3. `New Gen XI UR` (Kaiser, Sae, Lorenzo, Bunny, Hugo, Teddy Knight)
  4. `NEL & World Cup Stars SSR` (Charles, Onazi, Ness, Agi, Karasu, Hiori, Kurona, Otoya, Yukimiya)
  5. `Blue Lock Egoist Scout` (Isagi, Rin, Nagi SSR)
- Interactive **Blue Lock Man Shoot-to-Pull** penalty showdown, **50-pull SSR/UR hard pity**, automatic duplicate **Limit Breaks (`★1–★5`)**, **30,000 starter Ego Gems**, and an optional **`DEV MODE`** toggle (infinite Gems/Training Data + unlock/max any player in the Bag).
- **Collecting Bag (`BAG`):** Tracks all 87 cards (`ALL / OWNED / LOCKED`, rarity, position including `GK`, `OVR ↓ / OVR ↑` sorting), shows locked previews behind a front lock seal, supports 1-click full **Card Preview Modal** (`LV.1` vs `MAX ★5` + clean art), and Training Data Level-Up (`+1` / `+5` / `MAX`).

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript 5
- **Styling:** Tailwind CSS 3 (`Barlow Condensed` + `JetBrains Mono`)
- **Graphics & FX:** Three.js, React Three Fiber, custom GLSL 3D curl-noise aura shaders, 60fps dt-driven Canvas2D pitch FX
- **Audio:** Procedural Web Audio API (`src/lib/audio.ts`) with realistic referee whistles, kicks, Ult slashes, goal roars, and blocks
- **Testing:** Node.js built-in test runner (`node --test`)
- **Persistence:** Client-side `localStorage` (`bluelock_ego_arena_save_v1`) with automatic legacy card/team migration

---

## Project Structure

```text
├── public/
│   └── panels/optimized/          # 87 colored card covers (/cards/*.webp) + 41×5 B&W manga Ult spreads
├── references/
│   ├── fifa-card-reference.jpg    # FIFA Ultimate Team / TOTY card design reference
│   └── blue-lock-man-reference.jpg# Blue Lock Man 195cm hologram AI GK reference
└── src/
    ├── app/
    │   ├── fonts/                 # Local Barlow Condensed & JetBrains Mono woff2 fonts
    │   ├── globals.css            # Halftone, speed-lines, UR/SSR foil, Goal slam & Score flip animations
    │   ├── layout.tsx             # Dark monochrome pitch theme & metadata
    │   └── page.tsx               # Main shell (11V11 MATCH / STORY MODE / SQUAD XI / SCOUT / BAG)
    ├── components/
    │   ├── ArenaAuraCanvas.tsx    # Persistent R3F WebGL Ego Aura particle backdrop
    │   ├── BlueLockManPullModal.tsx # Shoot-to-Pull gacha animation vs Blue Lock Man (incl. UR jackpot)
    │   ├── CardPreviewModal.tsx   # Interactive card inspector (LV.1 vs MAX ★5, Ults, clean art)
    │   ├── CollectingBag.tsx      # 87-card Bag with OVR sort, GK filter, locked previews & Dev unlock
    │   ├── FifaCard.tsx           # FUT shield card component (N / R / SR / SSR / UR / LOCKED)
    │   ├── MatchArena.tsx         # 90' match controller, 3-step anime pacing, Added Time & Full-Time UI
    │   ├── NavigationHud.tsx      # Top HUD (OVR, Gems, Training Data, Dev Mode, SFX, tabs)
    │   ├── PreMatchScoutingModal.tsx # Full opponent pitch preview, 6-stat compare & 5-team switcher
    │   ├── ScoutView.tsx          # 5 focused gacha banners, rates & 50-pull pity tracker
    │   ├── SelectionArrow.tsx     # Animated flowing selection chevron arrow
    │   ├── SquadBuilder.tsx       # 5-team preset bar, drag-and-drop 11-slot pitch & 5-slot bench
    │   ├── StoryModeView.tsx      # 15-chapter Blue Lock saga progression map
    │   ├── TacticalPitch2D.tsx    # Live 22-player de-overlapped 2D pitch + Canvas2D ball flight FX
    │   ├── UltCutInOverlay.tsx    # Pre-flight & multi-Ult uncropped manga spread cut-ins
    │   └── UltVsClashOverlay.tsx  # ULT vs ULT clash, Rival Ult cut-in & animated Goal Celebration
    ├── data/
    │   ├── characters.ts          # 87 collectible Blue Lock cards (41 characters) + 4 Facility starters
    │   ├── formations.ts          # 3-4-3, 4-3-3, 4-4-2, 3-5-2 pitch coordinates
    │   ├── stages.ts              # 7 progressive 11v11 PvE rival stages
    │   ├── story.ts               # 15 canonical Story Mode chapters (Ch. 1 to U-20 World Cup)
    │   └── ultKits.ts             # Multi-category Ult kits (1 Ult N/R/SR, 2 Ults SSR/UR)
    ├── engine/
    │   ├── __tests__/gameEngine.test.ts # 14 automated engine unit tests
    │   ├── gacha.ts               # 5 weighted scout banners, 10x SR+ guarantee, 50-pull SSR/UR pity
    │   ├── matchEngine.ts         # 90' tactical match engine, PA physics, AI build-up, Added Time & movement
    │   ├── pitchMotion.ts         # 22-player de-overlap solver & dt-driven curved ball flight FX
    │   └── stats.ts               # 110-cap 6-stat scaling, GK +150% rule, affinity & Auto-Best XI
    ├── lib/
    │   └── audio.ts               # Procedural Web Audio API sound engine
    ├── shaders/
    │   └── auraParticles.ts       # Custom GLSL 3D curl-noise + spark shaders
    └── store/
        └── gameStore.tsx          # React Context + reducer with 5-team save persistence & Dev Mode
```

---

## Getting Started

### Prerequisites

- Node.js `>= 22`
- npm `>= 10`

### Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the local Next.js development server |
| `npm run test` | Run automated engine unit tests (`node --test`) |
| `npm run typecheck` | Run strict TypeScript validation (`tsc --noEmit`) |
| `npm run build` | Build the static production export into `out/` |

---

## Deploying to GitHub Pages (GitHub Actions)

This repository is preconfigured to deploy as a **GitHub Pages project site** via `.github/workflows/deploy-pages.yml` (and verify pull requests via `.github/workflows/ci.yml`).

### One-Time GitHub Setup
1. Push your changes to the `main` branch on GitHub.
2. Open **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. The **Deploy to GitHub Pages** workflow will automatically typecheck, run unit tests, build the static export (`out/`) with the detected repository `base_path`, and publish to:
   `https://<your-username>.github.io/BlueLock_project_playarena/`

You can also trigger a deployment manually anytime from **Actions → Deploy to GitHub Pages → Run workflow**.

### Testing the GitHub Pages Static Export Locally

```bash
# macOS / Linux
NEXT_PUBLIC_BASE_PATH=/BlueLock_project_playarena npm run build

# Windows PowerShell
$env:NEXT_PUBLIC_BASE_PATH="/BlueLock_project_playarena"; npm run build
```

All `/panels/...` assets automatically pick up `NEXT_PUBLIC_BASE_PATH` via `src/lib/assetPath.ts`, while `npm run dev` stays at `/` (`http://localhost:3000`).

---

## Disclaimer & Credits

This is a **non-commercial fan game prototype** created for interactive web, game-design, and WebGL shader experimentation.

*Blue Lock* is written by **Muneyuki Kaneshiro** and illustrated by **Yusuke Nomura**, published by **Kodansha**. All original characters, manga panels, story arcs, and trademarks belong to their respective copyright holders.
