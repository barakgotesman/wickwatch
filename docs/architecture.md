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
- `storage/save.ts` is the only code that touches `localStorage`. v1 saves wave, coins, kills and upgrade levels; in-flight enemies are not saved, the wave restarts. Corrupt saves are copied to `wickwatch.save.corrupt` and reported, never wiped.

## Known follow-ups

- Hebrew/RTL strings (`i18n/he.json`) arrive in phase 7; `t()` already centralises UI text.
- The JS bundle is about 1.6 MB (Phaser). Consider lazy-loading the battlefield if first paint matters.
