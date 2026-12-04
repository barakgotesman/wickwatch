# Wickwatch

Keep the wick burning until dawn. A portrait, mobile-first idle tower defense for the browser.
See `CLAUDE.md` for the product brief, rules and phase plan.

## Run

```bash
npm install
npm run dev          # local dev server
npm run typecheck && npm run lint && npm test && npm run build
npm run balance      # headless sim: where does progress stall?
CHROMIUM_PATH=/path/to/chromium npm run test:e2e   # CHROMIUM_PATH optional
```

## Status

| Phase | State |
|---|---|
| 1 Scaffold | done |
| 2 Engine (Lamplighter, Shambler, waves, coins) | done |
| 3 Rendering and juice | done (hit flash, beams, coin fly-to-counter, shake, reduced-motion aware) |
| 4 Upgrades and save/load | done (Flame, Tempo, Ironwork; versioned Zod save, corrupt-save message) |
| 5 All watchmen, Hollow, skills, boss | done (5 watchmen with 3-star specials, 7 Hollow incl. The Long Night, 6 skills, save v2) |
| 6 Offline earnings, Relight, daily tasks | todo |
| 7 Districts, audio, balance, Hebrew/RTL | todo |
