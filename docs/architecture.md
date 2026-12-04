# Architecture

```text
React (HUD, upgrades)  ─┐                       ┌─ Phaser BattleScene (draws only)
                        ├─► game/session ◄──────┤
storage (autosave)     ─┘        │              └─ reads state, listens to events
                                 ▼
                         game/engine (pure)
```

- `game/engine`: pure, immutable, fixed 1/60 s step, seeded RNG (mulberry32 in state). Lint forbids Phaser, React, DOM and storage imports there.
- `game/session`: owns the current state, accumulates real time into fixed steps (frame clamp 250 ms), emits engine events synchronously, notifies React at most ~10/s.
- Phaser drives the frame clock by calling `session.advance(delta)` from `update`; it never decides outcomes.
- React reads through `useSessionSelector` (`useSyncExternalStore`) and sends commands via `session.dispatch`.
- `storage/save.ts` is the only code that touches `localStorage`. v2 saves wave, coins, kills, upgrade levels, hired watchmen with stars and equipped skills (v1 saves migrate); in-flight enemies are not saved, the wave restarts. Corrupt saves are copied to `wickwatch.save.corrupt` and reported, never wiped.

## Engine layout

`step.ts` orchestrates one tick on a mutable draft copy (`draft.ts`): wave start, spawning, skills and pending bombs, burn/zones/graves, movement and boss abilities, `watchmen.ts`, deaths, then tower-fall or wave-clear. Spawn queues come from `waves.ts`; skills from `skills.ts`. All numbers are in `src/data/`.

## Known follow-ups

- Balance: the sim's perfect-skill greedy player never falls through wave 30, so waves are too easy for an optimal player. Tune in phase 7 against a less perfect player model.
- There is no UI to swap equipped skills yet (the `equipSkill` command exists and is tested); new skills auto-fill empty slots.

- Hebrew/RTL strings (`i18n/he.json`) arrive in phase 7; `t()` already centralises UI text.
- The JS bundle is about 1.6 MB (Phaser). Consider lazy-loading the battlefield if first paint matters.
