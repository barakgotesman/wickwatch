# CLAUDE.md - Wickwatch

> Source of truth for this project. Read before any architectural decision.

## 1. Product brief

**Wickwatch** is a portrait, mobile-first idle tower defense for the browser. The last lantern tower stands at the edge of a city that lost its light. Every night the **Hollow** crawl toward it. The player hires watchmen, upgrades the lantern and triggers skills. Survive to dawn, push to the next district.

- Pitch: "Keep the wick burning until dawn."
- Session target: 2-5 minutes, with meaningful progress while away.
- Art: original, code-drawn or own sprites. Never copy art, names or UI layout from existing games.
- The name is a working title; check trademarks and stores before publishing.

## 2. Content

All numbers are starting points and live in `src/data/`, never in code.

### Watchmen (soldiers)

| Name | Role | Behaviour | Special (at 3 stars) |
|---|---|---|---|
| Lamplighter | basic ranged | steady fire, nearest target | every 10th shot ignites |
| Bellringer | support | slow shockwave, pushes back | stuns briefly |
| Moth Hunter | sniper | targets highest HP | pierces 2 enemies |
| Tinker | area | lobs oil flasks | leaves a burning puddle |
| Chandler | healer | repairs the tower | shields the tower once per wave |

### Hollow (enemies)

| Name | Trait | Counter |
|---|---|---|
| Shambler | basic walker | anything |
| Skitter | fast, fragile, in packs | Tinker |
| Bulwark | slow, high HP | Moth Hunter |
| Gloam Moth | flies, ignores ground effects | Lamplighter, Moth Hunter |
| Snuffer | dims the lantern, slowing nearby fire rate | focus it down |
| Mourner | revives fallen Shamblers | Bellringer interrupts |
| **The Long Night** (boss, every 10th wave) | phases: summon, charge, darkness | skills timed per phase |

### Skills (3 equipped slots, cooldown based)

| Name | Effect |
|---|---|
| Flare Rain | flares fall across the field |
| Stillfrost | freezes all enemies for a few seconds |
| Powder Keg | delayed explosion at a chosen spot |
| Dawnbreak | beam sweeps the field, strong against bosses |
| Second Wind | watchmen fire twice as fast for 8s |
| Ember Wall | burning line that damages whatever crosses |

### Structure

- District = 10 waves, wave 10 is the boss. Each district changes background, palette and enemy mix.
- Districts: Old Quarter, Salt Docks, Glasshouse, Bell Cemetery.
- Currencies: **Coins** (run upgrades), **Wax** (permanent, earned on prestige).

## 3. Why players stay (design requirements)

Layer loops so there is always a goal close by:

| Timescale | Hook | Implementation |
|---|---|---|
| Seconds | feedback | hit flash, coin flies to counter, shake on big hits |
| 1 minute | affordable upgrade | the next purchase is always visible with a progress bar |
| 5 minutes | milestone | wave 10 boss, new watchman or skill unlock |
| Between sessions | offline earnings | "While you were away" claim, based on current strength, capped at 8h |
| Days | goals | 3 daily tasks, no streak penalty |
| Weeks | prestige | "Relight": reset the run for Wax and permanent bonuses |

Principles behind the table:

- **Competence and autonomy:** upgrades must visibly change the battlefield, and builds must differ in real ways.
- **Plan more, tap less:** automate early chores as the player advances; late-game choices are strategic.
- **Soft walls:** when progress slows, Relight must be the obvious and rewarding way through.
- **First 5 minutes decide:** first kill within 5s, first upgrade within 20s, first skill within 90s. No text tutorial walls.
- **Habit, not pressure:** a reason to return, never a punishment for leaving.

Not allowed: forced ads, loot boxes, paid currency, fake countdowns, energy systems, guilt-based notifications. This is a portfolio game; adding monetization needs an explicit decision.

Context (industry reports, 2026): median mobile D1 retention is about 22% and median D7 about 4%. Treat these as background, not as targets for a small web game.

Background reading:
- Cutting et al. 2019, engagement in idle games as habit: https://eprints.whiterose.ac.uk/id/document/1238777
- Idle games through Kittens, "play less, plan more": https://press4.etc.cmu.edu/file/download/2466/b7342d8f-5c31-489f-b697-42e5370df76c
- Competence and autonomy in idle games (thesis, 2025): https://dspace.rpi.edu/items/64643720-6def-468e-a497-754e607c4941
- GameAnalytics retention benchmarks: https://investgame.net/wp-content/uploads/2026/01/2026-01-20-Mobile_retention_benchmarks_2026.pdf

The loop table, timings and caps above are design choices for this project, not research findings. Validate them by playtesting.

## 4. Stack and shape

- **Frontend-only.** TypeScript (strict), **React** + Vite + **Tailwind**, **Phaser 4**, Zod, Vitest, Playwright.
- No backend, accounts or analytics. Saves live in the browser. Add a backend only for a real need (cloud save, leaderboards) and record why in `docs/decisions/`.
- Phaser 3 examples online may not work in Phaser 4; check the v4 docs.
- **React owns the UI:** HUD, upgrades, skill bar, menus, dialogs.
- **Phaser owns the battlefield canvas:** sprites, effects, in-world text.
- Start with local state and context; add a state library only when real complexity demands it.

## 5. Layout

```text
wickwatch/
├── CLAUDE.md
├── README.md
├── src/
│   ├── app/          React shell, providers, screen routing (no rules)
│   ├── game/
│   │   ├── engine/   pure rules: combat, waves, economy, offline, prestige
│   │   ├── rendering/ Phaser config, scenes, sprites, effects, input
│   │   └── session/  game loop controller: runs the engine, exposes subscribe + commands
│   ├── features/     battle/, upgrades/, skills/, relight/, tasks/
│   ├── components/   shared presentational React UI
│   ├── hooks/        React bindings to the game session
│   ├── storage/      all persistence + save migrations
│   ├── data/         watchmen, enemies, skills, districts, balance
│   ├── services/     audio
│   ├── i18n/         he.json, en.json (Hebrew is RTL)
│   └── types/
├── tests/            by domain, plus e2e/
├── scripts/          data validation, balance simulation
└── docs/             architecture.md, decisions/
```

## 6. Architecture rules

- `game/engine` imports no Phaser, DOM or storage. Pure, deterministic, immutable.
- Engine runs on a fixed timestep with a seeded RNG. Time is passed in, never read inside.
- The engine owns the state. React and Phaser both read it and send commands; neither decides outcomes.
- React and Phaser never call each other directly; both go through `game/session`.
- React reads state with `useSyncExternalStore` and narrow selectors. Never set React state every frame; throttle HUD updates (about 10 per second).
- Mount the Phaser game once in a single component and destroy it on unmount (must survive StrictMode double mounting).
- The engine emits events (`enemyHit`, `enemyDied`, `waveCleared`); rendering turns them into effects.
- Only `storage/` touches browser storage. Saves are versioned, Zod-validated, with migrations. A corrupt save gets a readable message, never a silent wipe.
- Offline earnings: clamp elapsed time to 0..cap so clock changes cannot break the economy.
- Pool bullets, particles and floating text. Target 60fps on a mid-range phone.
- No UI text in logic modules. Respect reduced motion (shake, flashes).

## 7. Testing

- Unit: damage, targeting, wave generation, costs, offline earnings, prestige, save migrations.
- Balance script: simulate waves headlessly and report where progress stalls.
- E2E: first-run flow and reload-keeps-progress on a mobile viewport.

## 8. Phases (one at a time, run quality gates after each)

1. Scaffold: strict TS, lint, tests, React shell with an empty Phaser scene.
2. Engine: one watchman, one enemy, waves, coins, with tests.
3. Rendering and juice for that slice.
4. Upgrades and save/load.
5. All watchmen, Hollow, skills, first boss.
6. Offline earnings, Relight, daily tasks.
7. Districts, audio, balance pass, i18n.

## 9. Code, git and working agreement

- Every function has JSDoc; non-trivial blocks explain why. No `any`.
- Never commit or push unless Barak explicitly asks.
- No AI attribution in commits, PRs or branch names.
- Commits have a summary line and a body: what, why, affected areas, save-schema or dependency impact.
- No new dependency without a clear reason.
- After meaningful changes run typecheck, lint, tests and build; report anything not run.
- Ask before product behaviour that conflicts with this brief, and before deploying.

## 10. Definition of done

Works on mobile and desktop, states handled (loading, empty, error), inputs and saves validated, tests included, docs updated, no console errors or leaked timers/listeners.
