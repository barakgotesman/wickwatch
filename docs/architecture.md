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
- Audio: `scripts/make_audio.py` synthesises every clip with numpy and encodes with ffmpeg into `public/audio/` (effects as mp3, music as seamless ogg+mp3 loops); the output is committed, so the game does not need Python to run. `services/audio.ts` (`AudioDirector`) listens to engine events through the scene, plays effects with throttling and slight pitch variation, and crossfades night and boss music. Preferences (mute, volumes) live in `storage/settings.ts` under their own key and are shared with React via `services/audioSettings.ts`. Browsers keep audio locked until the first tap; Phaser starts it then.
- Tasks: `data/tasks.ts` lists goals; `engine/tasks.ts` computes progress purely from state (kills per Hollow kind, skill uses, best wave, ranks, upgrade levels) and `claimTask` pays the coin reward once. Claimed ids and counters live in save v3 (v2 saves migrate with empty counters). The UI (`features/tasks`) only reads state and dispatches `claimTask`. `visibleTasks` shows only the next unclaimed task of each series (same kind and subject), so finished levels disappear and the next one takes their place. Watchmen stand on the ground in front of the tower (`data/watchmen.ts` slots are offsets from the tower base).
- UI is icon-led: all icons are inline SVG in `components/icons.tsx` (no image assets); names are kept as `aria-label`s and tooltips for accessibility.
- Routing: React Router (`react-router`) with real URLs: `/` menu, `/how-to-play`, `/settings`, `/play` (unknown paths go to `/`). `vercel.json` rewrites deep links to `index.html`. The session, notice banner and the soundtrack sit above the router, so they survive screen changes; the Phaser battlefield mounts only on `/play`, and leaving it saves first. `features/menu` holds the canvas night backdrop, logo, how-to-play and settings.
- Music: `services/music.ts` is one app-wide Web Audio player (gapless loops, crossfade night/boss, follows mute and volume, suspends while the tab is hidden, unlocked by the first tap). Phaser only plays sound effects, so changing screens never restarts the music.

## Engine layout

`step.ts` orchestrates one tick on a mutable draft copy (`draft.ts`): wave start, spawning, skills and pending bombs, burn/zones/graves, movement and boss abilities, `watchmen.ts`, deaths, then tower-fall or wave-clear. Spawn queues come from `waves.ts`; skills from `skills.ts`. All numbers are in `src/data/`.

## Known follow-ups

- Balance: the sim's perfect-skill greedy player never falls through wave 30, so waves are too easy for an optimal player. Tune in phase 7 against a less perfect player model.
- There is no UI to swap equipped skills yet (the `equipSkill` command exists and is tested); new skills auto-fill empty slots.

- Hebrew/RTL strings (`i18n/he.json`) arrive in phase 7; `t()` already centralises UI text.
- The JS bundle is about 1.6 MB (Phaser). Consider lazy-loading the battlefield if first paint matters.

- Watchmen are rigs (`rendering/watchmanRig.ts`): a body sprite plus a separate weapon arm baked from `drawWeaponArm`. The weapon rotates toward the nearest (Moth Hunter: toughest) enemy in range, snaps onto the target when the engine reports a shot and recoils; each role has its own motion (Tinker winds up and tosses, Bellringer swings, Chandler raises the candles). Shots leave from the weapon's muzzle point; the engine still decides when and what is hit, and the rig only reads events and state.
- Upgrades show on the soldiers too (`WatchmanRig.setUpgrades`, read from state each frame): Flame lights an ember glow at every muzzle that grows with the level, Tempo quickens aiming, recoil and breathing and leaves pale after-images of the weapon on each shot, Ironwork dresses them in armor tiers (pauldrons at level 1, breastplate and gorget at 3, gilded trim and lantern crest at 6). A buy makes a glow pulse on every soldier.
- Focus fire: tapping a Lamplighter, Moth Hunter or Tinker, then an enemy, sends the engine command `focusWatchman`. The order lives on the watchman in state (`focus`, not saved) and overrides automatic targeting while the enemy is alive and in range; a dead enemy clears it. The scene only keeps UI state (which soldier is picked) and draws the selection ring and crosshairs; area roles (Bellringer, Chandler) ignore orders.
