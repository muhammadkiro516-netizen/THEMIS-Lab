# CLAUDE.md · THEMIS website, rider app and operations centre

You are working on **THEMIS**, a team entry for the UNDP x Tencent *Youth AI4SDGs Impact Challenge 2027*. THEMIS spreads KRL (Jakarta commuter rail) riders evenly across cars. Before the train arrives it tells riders on the platform where to stand. Inside the train it invites just enough people into the next car. When every car is full it stops asking and calls a person.

The founder (Muhammad Salman Al-Farisi) runs you on his Mac. **Improve, never rebuild.** Every change must move the work forward and must never remove or redesign what exists.

## What is in this repo
| Path | What it is | Served at |
|---|---|---|
| `src/` | Vite + React 19 + TypeScript + Tailwind 4 site. Hash routes in `src/App.tsx` | `/` |
| `src/pages/Landing.tsx` + `src/pages/landing/*` | Homepage (Hero with a lazy 3D train, Pintu, Bukti, Fitur = list of all features, Kaki = footer with the ODbL credit) | `/#/` |
| `src/pages/CaraKerja.tsx` | "How it works" chapters: `?bab=rata` (evening out), `jadwal` (real timetable), `sistem` (one system), `kamera` (cameras in the car), `palsu` (false reports), `bukti` (proof and privacy) | `/#/cara-kerja` |
| `src/pages/Dashboard.tsx` | 3D simulation / digital twin (react-three-fiber), 2D view, advice, announcements, help, system tabs | `/#/dashboard` |
| `src/cabin/*` | Camera Lab: 4 virtual fisheye cameras → floor segmentation in a Web Worker → fusion | `/#/dashboard?lab=3` |
| `src/pages/Peron.tsx` | Platform Cue screen (PID style) + "without vs with" simulation | `/#/peron` |
| `src/pages/Uji.tsx` | 2D vs 3D test (2 practice + 20 questions, CSV) | `/#/uji` |
| `public/app/` | **Rider app**: plain-JS PWA, no install needed. ID/EN/中文, voice, large text, high contrast, calm and few-words modes, help calls. Labelled "Preview edition" | `/app/` |
| `public/pusat/` | **Operations Centre** (Pusat Operasi): AI does the routine work, people make the risky decisions. 5 roles | `/pusat/` |
| `src/engine/*` | Journey phases, platform cue, redistribution/`safeMove`, approvals, announcements | – |
| `public/app/jadwal.js`, `posisi.js` | Real 2026 KRL timetable and station positions (ModaHub by PetakPeta + OpenStreetMap, **ODbL 1.0**), 84 stations, 7 lines | – |
| `scripts/perjalanan.mjs`, `scripts/palsu.mjs`, `scripts/hari-tidak-biasa/` | Simulations behind the published numbers | – |
| `docs/GENERALIZATION.md` | Camera-lab generalisation results | – |
| `vercel.json` | Redirects (`/app`→`/app/`, `/pusat`→`/pusat/`, `/dashboard`→`/#/dashboard` …), cache and security headers | – |

Deployed on Vercel, project **`themis-ai4sdgs-kelompok37`** → https://themis-ai4sdgs-kelompok37.vercel.app
Git: work branch **`regional/v7`**. The GitHub remote `mine` = `muhammadkiro516-netizen/THEMIS-Lab`. **Never push to `main`, never force-push, never deploy `--prod`, unless the founder says so in this session.**

## Commands
```bash
npm ci                 # install (Node 20.19+ or 22.12+)
npm run dev            # http://localhost:3200
npx tsc -b             # type check
npm test               # vitest: 18 files / 78 tests must stay green
npm run build          # tsc -b && vite build → dist/
npx vite preview --port 4173   # serve dist/ (check /app/ and /pusat/ too)
node scripts/perjalanan.mjs    # re-run the journey simulation behind the -80% figures
```
After **every** change, run `npx tsc -b && npm test && npm run build`. Then open the changed page at 360, 390, 768 and 1440 px wide. Check that the page has no sideways scroll and that the console shows no errors.
After changing anything in `public/app/`, bump the cache name `C = 'themis-v7-…'` in `public/app/sw.js`.

## Hard rules (from the team's context; they decide whether we are disqualified)
1. Never invent users, partners, field results, accuracy, quotes, prices actually paid, or agreements. Never write "first", "only", "world's first", or "partnered with KAI" (or say that KAI uses THEMIS).
2. What really exists: working prototypes (rider web app, operations centre, website with 3D simulation, Camera Lab, Platform Cue page, How-it-works chapters, feature list); the real 2026 KRL timetable (ODbL); a survey of 63 riders (convenience sample; 98% had found a roomier car after boarding); first prize at AI4SDGs Lab Indonesia 2026 (InfraDigital Foundation with UNDP).
3. Every performance number is a **simulation with assumed rider behaviour**. Crowding is simulated, and the screens must say so. There is no field test, no real users, no operator agreement, no legal entity and no revenue yet. The field test is planned for Jan–Mar 2027.
4. THEMIS **never controls trains or doors** and **never recognises faces**. Inside the train it moves people only to the **next car**. When every car is full it **stops asking and calls a person**.
5. Bogie/wheel benefit may only be worded as "may wear wheels more evenly, not proven, needs depot measurements". No lifetime, rupiah or rail claims.
6. Judge-facing text shows no weakness lists. Frame limits forward ("next we measure X"), and never falsely.
7. Anything that needs real people (tests, interviews, letters, recordings) is a **task for the team**. Never present it as done.
8. Keep the ODbL credit visible (site footer, app "About") and keep "Preview edition / Edisi pratinjau" in the app.
9. Figures in use: −80% time in dangerously packed cars at 3 in 10 riders following (10-car train, simulation); platform advice alone −73%; pointing to the emptiest car −66% (3/10) and −19% (9/10), against THEMIS −80% and −87%. Do not change them without re-running the simulation and telling the founder.

## What must stay identical to the current design
- **Look:** the single font Plus Jakarta Sans (`--font-sans` = `--font-display`); brand indigo `#2d2a70`, accent orange `#ff6a13`, ink `#121833`; light surfaces (`canvas`/`tint`). Keep the THEMIS logo (`public/themis-logo.png`) and the orange mark.
- **Homepage:** Hero headline "Ratakan isi setiap gerbong. / Fill every car evenly." with two buttons ("Try the app", "See it in 3D") and the 3-step 3D train story. The Pintu, Bukti, Fitur and Kaki sections stay in this order.
- **Status language:** Lega / Sedang / Padat / Tidak pasti (Roomy / Some room / Full / Unsure). Each status has four markers (segments, people icon, word, colour) so it still reads under colour blindness. Women-only cars are the first and the last car (1 and 10).
- **Dashboard:** the header icons, scenario switcher, 2D/3D toggle, "Play: a train arrives", the right panel tabs (Advice, Detail, Help, Camera, System), and the Camera Lab with "Bedah satu gambar".
- **App and Pusat:** the layouts and texts as in `public/app` and `public/pusat` (commit adceb1b strings: "Know where to stand before your train arrives", "Practice only.", objections read by someone else, no camera to judge riders, the phone's fingerprint/face lock).
- **Language:** every visible string exists in Indonesian and English. Use `tt("id", "en")` in React (`src/lib/lang.ts`); `src/lib/en.ts` is the DOM dictionary; `L('en','id')` in the app; 中文 in `public/app/zh.js`.
- **Accessibility:** keep the visible focus rings, `prefers-reduced-motion`, colour-blind filters, 44 px tap targets, and alt text on every image.
- **Safety nets** (round 4, do not remove): `GlBoundary`/`NoGl`/`PageBoundary` (`src/components/ui/GlBoundary.tsx`) keep the site usable without WebGL. The chunk groups in `vite.config.ts` keep three.js and recharts off the homepage's first load.

## How to work
- Make the smallest change that fixes the problem, in place. If a fix would change how a page looks above 420 px, ask first.
- For each change, tell the founder: what changed, why it raises the score, and the **risk of lowering the score**.
- Do not delete pages, features, tests, docs or numbers. Do not rename routes, because judges may already have the links.
- Do not add analytics, trackers, external fonts or CDNs. Do not add secrets to the repo. Do not change the licence situation (no LICENSE file yet) without asking.
- Commit on `regional/v7` with a short Indonesian message. Push or deploy only when asked; the exact commands are in `MULAI_DI_SINI.md`.
