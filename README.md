# BLUE LOCK // EGO ARENA

An interactive **11 vs 11 round-based 2D tactical football and FIFA-style character-collection gacha game** inspired by *Blue Lock*. Built with **Next.js 15 (App Router)**, **React 19**, **Three.js / React Three Fiber**, **custom GLSL Ego Aura shaders**, and **Tailwind CSS** as the playable companion to *Blue Lock // Peak Moments*.

---

## Highlights

- **11 vs 11 Round-Based 2D Tactical Match (`MATCH`):**
  - 5 progressive PvE rival stages (`Team V — Stratum Trial` → `Top 3 Rivalry` → `U-20 Japan XI` → `Bastard x PXG All-Stars` → `Blue Lock Apex XI`).
  - **One-Click Player Ult Gameplay:** Click any of your 11 players directly on the 2D Metavision pitch or in the bottom Ult Command Bar.
    - **Attack Rounds:** Unleash an offensive Ult—if your **Attack Data** beats the opponent's Defense Data, you score with a full-screen manga Ult Cut-In and live clash bar.
    - **Defense Rounds:** Trigger a Defender or Goalkeeper's defensive Ult to lock down the rival striker's incoming Attack Data.
  - Includes **Team Flow Gauge (+35% Ult Power & Cooldown Reset)**, `1x Cut-In` / `2x Fast` speed toggle, and optional `AUTO` mode.
- **FIFA Ultimate Team-Style Character Cards (`FifaCard`):**
  - Shield-framed FUT cards modeled after `references/fifa-card-reference.jpg`, displaying top-left **OVR**, **Position**, **Best Position Zone (`FW / MF / DF / GK`)**, **Rarity**, **Limit Break Stars (`★1–★5`)**, overlapping manga cutouts, nameplate, and a **6-stat grid (`PAC / SHO / PAS | DRI / DEF / PHY`)**.
  - Rarity visual tiers: `N` (Monochrome Steel), `R` (Electric Cobalt), `SR` (Amethyst Violet + Cutout), and `SSR` (Crystalline Gold TOTY Foil + Holographic Shimmer).
- **Blue Lock Man Shoot-to-Pull Gacha (`SCOUT`):**
  - Interactive penalty-box showdown against the 195cm holographic wireframe **BLUE LOCK MAN** (`references/blue-lock-man-reference.jpg`):
    - **SUPER GOAL (Jackpot Hologram Shatter)** → **SSR (5%)** *(with rare fake-out breakthrough twist)*
    - **NORMAL GOAL** → **SR (20%)**
    - **DEFLECTED / BLOCKED** → **R (35%) / N (40%)**
  - Supports **1x** (`300 Gems`) and **10x** (`2,700 Gems`, guaranteed `SR+`), **50-pull SSR hard pity**, two banners (`Blue Lock Egoist Scout` & `New Gen XI Rate-Up`), and automatic duplicate **Limit Breaks (`★1–★5`)** + bonus Training Data.
- **Player Collecting Bag (`BAG`):**
  - Tracks all **36 collectible Blue Lock FIFA cards** (`ALL / OWNED / LOCKED` filters, rarity & position filters, `BY STRIKER` and `ALL CARDS` views).
  - Uncollected cards display their full colored character portrait behind a front `🔒 LOCKED` seal and open an interactive **Card Preview Modal** (`LV.1 BASE` vs `MAX LV ★5` stat & Ult preview, clean-art toggle, and direct Scout shortcut); owned cards support **Training Data Level-Up (`+1 LV` / `+5 LV`)**.
- **Squad Builder, Drag-and-Drop & Best Position Affinity (`SQUAD XI`):**
  - Interactive **drag-and-drop** 11-slot 2D pitch (drag owned bench cards onto any pitch slot with live `+20% / +5% / -15%` drop-target rings, or drag players between pitch slots to swap positions) with 4 selectable formations (`3-4-3`, `4-3-3`, `4-4-2`, `3-5-2`), optional locked-roster previews, one-click **`AUTO-BEST XI`**, and canonical **Best Position** modifiers:
    - **Best Position Match:** `+20% BEST POS`
    - **Secondary Position Match:** `+5% FIT`
    - **Out of Position:** `-15% OUT OF POS`
- **WebGL Ego Aura & Procedural Audio:**
  - Persistent GPU curl-noise GLSL particle field (`src/shaders/auraParticles.ts`) morphing colors dynamically to active Ults and Gacha jackpots.
  - Opt-in Web Audio API procedural SFX (`SFX: OFF` by default) for stadium crowd hum, kicks, manga Ult slashes, goal roars, and defensive blocks.

---

## 12-Character Roster, Best Positions & Rarity Tiers

**36 Collectible Blue Lock Cards** across all 12 strikers, plus **4 Blue Lock Facility N-tier starter units** (`Blue Lock Man [GK]` and 3 Facility Defenders) so new saves can immediately play 11v11 matches alongside **30,000 starter Ego Gems** for gacha testing:

| # | Character | Best Pos (Card) | Sub Pos | Available Rarities | Signature Attack Ult | Signature Defense Ult |
| :-: | :--- | :---: | :---: | :---: | :--- | :--- |
| **01** | **Isagi Yoichi** | **FW** (`ST`) | `MF` | `N`, `R`, `SR`, `SSR` | Two-Gun Volley | Metavision Zero-Point Cut |
| **02** | **Barou Shoei** | **FW** (`ST`) | — | `N`, `R`, `SR`, `SSR` | Lion Sovereign Detonation | Sovereign Roar Denial |
| **03** | **Nagi Seishiro** | **FW** (`CF`) | — | `N`, `R`, `SR`, `SSR` | Five-Stage Revolver Volley | Phantom Skull Counter-Trap |
| **04** | **Meguru Bachira** | **MF** (`LM`) | `FW` | `N`, `R`, `SR`, `SSR` | Winning Bee Shot | Chaotic Ink Interception |
| **05** | **Hyoma Chigiri** | **MF** (`LW`) | `FW` | `N`, `R`, `SR`, `SSR` | 44° Panther Snipe | Red Panther Blitz Interception |
| **06** | **Rensuke Kunigami** | **FW** (`ST`) | `DF` | `N`, `R`, `SR`, `SSR` | Wild Card Detonation | Physical Furnace Wall |
| **07** | **Reo Mikage** | **MF** (`CM`) | `DF` | `N`, `R`, `SR`, `SSR` | Chameleon Trivela Copy | 99% Metavision Lockdown |
| **08** | **Rin Itoshi** | **FW** (`ST`) | `MF` | `SR`, `SSR` | Destroyer Crash Shot | Destroyer 1v1 Crush |
| **09** | **Shidou Ryusei** | **FW** (`ST`) | — | `SR`, `SSR` | U-20 Big Bang Drive | Demon Wings Counter-Intercept |
| **10** | **Oliver Aiku** | **DF** (`CB`) | `GK` | `SR`, `SSR` | Emerald Counter-Surge | Final Wall: 0% Lockdown |
| **11** | **Michael Kaiser** | **FW** (`ST`) | — | `SSR` only | Kaiser Impact: Beinschuss | Emperor Metavision Intercept |
| **12** | **Sae Itoshi** | **MF** (`CAM`) | — | `SSR` only | Beautiful Destruction | Surgical Counter-Steal |

---

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript 5
- **Styling:** Tailwind CSS 3 (`Barlow Condensed` + `JetBrains Mono`)
- **WebGL & Shaders:** Three.js, React Three Fiber, custom GLSL simplex curl-noise shaders
- **Audio:** Procedural Web Audio API (`src/lib/audio.ts`)
- **Testing:** Node.js built-in test runner (`node --test`)
- **Persistence:** Client-side `localStorage` (`bluelock_ego_arena_save_v1`)

---

## Project Structure

```text
├── public/
│   └── panels/optimized/          # Lightweight .webp manga panels, thumbs & cutouts (12 characters)
├── references/
│   ├── fifa-card-reference.jpg    # FIFA Ultimate Team / TOTY card design reference
│   └── blue-lock-man-reference.jpg# Blue Lock Man 195cm hologram AI GK reference
└── src/
    ├── app/
    │   ├── fonts/                 # Local Barlow Condensed & JetBrains Mono woff2 fonts
    │   ├── globals.css            # Halftone, speed-lines, TOTY foil & Blue Lock Man shatter animations
    │   ├── layout.tsx             # Dark monochrome pitch theme & metadata
    │   └── page.tsx               # Main game shell (MATCH / SQUAD / SCOUT / BAG)
    ├── components/
    │   ├── ArenaAuraCanvas.tsx    # Persistent R3F WebGL Ego Aura particle backdrop
    │   ├── BlueLockManPullModal.tsx # Shoot-to-Pull gacha animation vs Blue Lock Man
    │   ├── CollectingBag.tsx      # 36-card Player Collecting Bag (owned + missing silhouettes)
    │   ├── FifaCard.tsx           # FIFA-style shield card component (N / R / SR / SSR / LOCKED)
    │   ├── MatchArena.tsx         # Stage select, scoreboard, Ult Command Dock & rewards
    │   ├── NavigationHud.tsx      # Top HUD (OVR, Gems, Training Data, SFX, navigation tabs)
    │   ├── ScoutView.tsx          # Gacha banners, rates & pity counter
    │   ├── SquadBuilder.tsx       # 11-slot 2D formation pitch, bench & AUTO-BEST XI
    │   ├── TacticalPitch2D.tsx    # Live 22-player 2D Metavision pitch
    │   └── UltCutInOverlay.tsx    # Full-screen manga Ult cut-in & ATK vs DEF clash bar
    ├── data/
    │   ├── characters.ts          # 36 collectible Blue Lock cards + 4 Facility starter units
    │   ├── formations.ts          # 3-4-3, 4-3-3, 4-4-2, 3-5-2 pitch coordinates
    │   └── stages.ts              # 5 progressive 11v11 PvE rival matches
    ├── engine/
    │   ├── __tests__/gameEngine.test.ts # Automated unit tests
    │   ├── gacha.ts               # Weighted rarity pools, 10x SR+ guarantee, 50-pull SSR pity
    │   ├── matchEngine.ts         # 10-round 11v11 Attack/Defense clash simulation
    │   └── stats.ts               # FIFA 6-stat scaling, OVR, Best Position affinity & Auto-Best XI
    ├── lib/
    │   └── audio.ts               # Procedural Web Audio API sound engine
    ├── shaders/
    │   └── auraParticles.ts       # Custom GLSL 3D curl-noise + spark shaders
    └── store/
        └── gameStore.tsx          # React Context + reducer with localStorage persistence
```

---

## Getting Started

### Prerequisites

- Node.js `>= 22` (tested on Node 26)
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
| `npm run dev` | Start the local Next.js development server on port `3000` |
| `npm run test` | Run automated engine unit tests (`node --test`) |
| `npm run typecheck` | Run strict TypeScript validation (`tsc --noEmit`) |
| `npm run build` | Build the optimized production bundle |
| `npm run start` | Serve the production build |

---

## Disclaimer & Credits

This is a **non-commercial fan game prototype** created for interactive web, game-design, and WebGL shader experimentation.

*Blue Lock* is written by **Muneyuki Kaneshiro** and illustrated by **Yusuke Nomura**, published by **Kodansha**. All original characters, manga panels, story arcs, and trademarks belong to their respective copyright holders.
