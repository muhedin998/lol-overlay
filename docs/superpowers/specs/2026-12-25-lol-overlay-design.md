# League of Legends Overlay — Design

Date: 2026-12-25
Status: Draft, awaiting approval

## Intent and why

A personal, local-only tool for the owner (wide champion pool, plays ARAM
Mayhem and Summoner's Rift) that helps a little mid-game and satisfies an
interest in live analytics. It is a glanceable, full-screen transparent
overlay on top of the borderless-windowed game, showing reactive
information derived from the game's own live data — not a bot, not a
stream product, not a post-game tool.

## Goals

- Full-screen transparent overlay glued to the game, info boxes around
  the edges, center of the screen always clear.
- Glance-only and click-through: the mouse passes straight through to
  League; no in-game clicking.
- Automatic show/hide: appears when a game is detected, hides when the
  game ends. Hotkey override to force-hide/show.
- Live and reactive: recommendations recalculated from live game state
  (enemy resistances, gold lead, game stage, owned items, draft), not
  static build pages.
- Works for any champion — generic rules driven by champion/item data,
  not hand-tuned per champion.
- Mayhem augment recommendations from v1 (Arena is out of scope).
- Toggleable panels, adjustable opacity, persisted settings, in a
  separate interactive control window.
- Local only: no Riot API key, no account, no match history, no
  community-site scraping.

## Non-goals

- Arena support (explicitly rejected).
- Personal match-history learning / Riot API integration (deferred;
  local-only chosen for v1).
- Damage-dealt/taken graphs (the live client feed does not expose
  them; they are post-game API data).
- In-game interaction, macros, automated play, or any input injection.
- OBS/stream plugin, account features, cloud sync.

## Anti-goals

- Covering the center of the screen or stealing keyboard/mouse focus.
- Lagging the game (polling and rendering must stay cheap).
- Requiring an account, key, or internet beyond the one-time Data
  Dragon download.
- Pretending to know which augments are offered if the live feed does
  not expose them (see "Unverified: augment choices").

## Constraints

- League runs on the Windows host (`C:\Riot Games\League of Legends`);
  development happens in WSL2. The overlay must run on Windows.
- Borderless windowed mode (confirmed) — an always-on-top overlay can
  draw over it. Exclusive fullscreen would make this impossible.
- Live data source: `https://127.0.0.1:2999/liveclientdata/*`
  (self-signed certificate, localhost only, read-only).
- Wide champion pool: no per-champion hand-tuning.

## Approaches considered

### A. Electron + React + TypeScript + Vite (chosen)

Node main process polls the live client data and pushes normalized
state over IPC. React/Vite renderer draws the overlay; a second window
draws the control panel. Electron provides the transparent,
always-on-top, click-through window on Windows.

Tradeoff: ~100 MB package, Windows packaging is fiddly from WSL.

### B. Tauri (Rust + web UI)

Same shape, smaller binary, but cross-compiling Windows binaries from
WSL needs a MinGW toolchain setup, and polling logic in Rust buys
nothing at this scale.

### C. Local server + browser tab

Fastest to build, but not glued to the game, not click-through, not
automatic — fails the core requirement.

**Picked: A**, with the renderer developed in WSL (Vite dev server)
and the Windows package built on the Windows side.

## Stack (decided)

- Electron (main process: polling, windows, settings, IPC)
- React + TypeScript + Vite (renderer: overlay + control window)
- pnpm workspaces (monorepo) + Vitest (unit/integration) with coverage
- No UI framework, no chart library in v1; plain CSS
- Data Dragon (public, keyless) for champion/item/summoner/rune data
- Settings as a JSON file in Electron `userData` (no extra dependency)

## Monorepo, clean architecture, SOLID

Monorepo with pnpm workspaces. Layered so the domain never depends on
Electron, HTTP, or React:

```
packages/
  domain/        pure types + rules engine. No I/O, no Electron, no React.
                 Depends on nothing.
  ports/         interfaces only (ILiveDataSource, IGameDataRepository,
                 ISettingsStore, IWindowManager). No implementations.
  live-client/   infrastructure: HTTPS client for 127.0.0.1:2999, polling.
  data-dragon/   infrastructure: fetch, version check, disk cache, parsers.
  settings/      infrastructure: JSON-file ISettingsStore.
  app/           composition root: wires implementations to ports, builds
                 GameState, runs the rules engine, pushes state over IPC.
apps/
  desktop/       Electron main (windows, IPC handlers, hotkey) + React
                 renderer (overlay + control window). Presentation only;
                 talks to main only through the preload IPC bridge.
```

Rules of the layers (enforced by tsconfig path discipline + a lint
import-boundary check, no framework):

- Domain imports nothing outside `packages/domain`. Rules are pure
  functions `(state, catalog) -> recommendation`; each rule is one small
  file behind a strategy interface, registered in one registry file.
- Ports are small, single-purpose interfaces (Interface Segregation).
- Implementations depend on ports, never the reverse (Dependency
  Inversion). `apps/desktop` main process is the only place that
  constructs concrete classes.
- One responsibility per file; target ≤ 150 lines per source file.
  A file that grows past that gets split by responsibility, not by layer.

## Test coverage bar

- Vitest, TDD: failing test first for every new function in
  `domain`, `ports` consumers, and normalizers.
- Coverage gate (CI / `pnpm test:cov`): domain ≥ 90% lines,
  normalizers ≥ 85%, infrastructure ≥ 70% (network/FS paths use
  injected fakes, not mocks of the implementation itself).
- Rules and normalizers tested against captured `allgame` fixtures
  committed under `fixtures/`; no test hits the network or the game.
- Renderer components: render + toggle smoke tests only; logic lives
  in domain/hooks, tested there.

## Architecture

```
main process                          renderer (overlay window)
  poll 127.0.0.1:2999 every 1s  ──IPC──▶  React components per panel
  normalize allgame/playerlist            click-through, transparent
  Data Dragon fetch + cache (userData)
  settings JSON (userData)
  window sync (game rect, fallback: full primary display)

renderer (control window, interactive)
  toggles, opacity, hotkey binding, panel layout
```

- One renderer codebase, two windows distinguished by a `?window=`
  query param (builder call).
- Overlay window: `transparent: true`, `frame: false`,
  `alwaysOnTop` at `screen-saver` level, `skipTaskbar: true`,
  `setIgnoreMouseEvents(true)`, non-focusable. Resized/moved to match
  the game window rect when detectable, else the full primary display.
- Main process owns all network access. Renderer has
  `contextIsolation: true`, `nodeIntegration: false`, IPC via a
  whitelisted preload bridge only.
- `https` requests to `127.0.0.1:2999` use `rejectUnauthorized: false`
  — localhost only, documented in code; this is the game's own
  self-signed endpoint.
- Re-render only when the normalized state actually changes (compare
  by hash), to keep the 1 Hz poll cheap.

### Data flow

1. Poll `GET https://127.0.0.1:2999/liveclientdata/allgame` (and
   `playerlist` / `activeplayer` if the probe shows fields missing
   from `allgame`). Any connection failure = "no game" → hide overlay.
2. Normalize into one typed `GameState`: local player, both teams
   (champion, level, KDA, CS, gold, items, summoner-spell cooldowns,
   dead/alive), game time, mode, event list.
3. Rules engine (pure functions, unit-tested with captured fixtures)
   computes: next item, full build path, Mayhem augment top picks,
   derived diffs (gold/kill/tower/objective), objective countdowns.
4. Main pushes `GameState` + derived recommendations over IPC.
5. Renderer draws enabled panels only.

## V1 panels (decided)

All toggleable, repositionable by preset (edges), opacity-controlled.

| Panel | Content |
|---|---|
| Top bar | Game timer, gold diff, kill diff, tower diff, objective diff, lead indicator |
| Team items | Both teams' item grids with champion icons, level, KDA, CS, gold |
| Your build | Next recommended item (with gold cost / gold remaining), full build path with owned items checked off |
| Mayhem augments | Top 3 augment picks for you, ranked by champion fit + live state (Mayhem only) |
| Your stats | KDA, CS, CS/min, gold, XP/level |
| Enemy threats | Enemy summoner-spell cooldowns, dead/alive status |
| Objectives | Next objective countdowns derived from the event feed |

Deliberately not in v1: damage graphs, charts beyond countdowns,
runes display (present in live data; add if cheap in a later pass).

## Build / augment rules (generic, reactive)

- Champion classification from Data Dragon: damage type (AD/AP/hybrid)
  from base stats/tags, role hints from tags.
- Team resistance pressure: average enemy Armor / Magic Resist
  estimated from champion base stats plus owned enemy items' stats.
  High enemy MR on an AD champion → armor-penetration item sooner,
  etc. Thresholds are named constants, tuned against fixtures.
- Game stage: early (boots/component), mid (core), late (situationals);
  gold gating: next item only shown as affordable/soon when within a
  named gold window.
- Build path: base template per damage type + 2–3 variable slots
  chosen by the pressure signals above. No per-champion tables.
- Mayhem augments: a hand-curated augment list in the repo
  (`src/rules/augments.json`), each tagged with champion fit
  (AD/AP/tank/caster/assassin…), role, and scaling (early/late).
  Ranked by champion fit, then live state (ahead/behind, enemy
  comp). The list is incomplete by nature — marked as such in code
  (`shortcut:` comment) with a data-file shape that makes adding
  entries a one-line edit.

### Unverified: augment choices

Public documentation does not confirm whether the live client feed
exposes the three augment choices offered to the player. **First
build task is a probe**: capture raw `allgame`/`playerlist` JSON in a
real Mayhem game and inspect. If offered choices are present, filter
the top picks to those three. If not, show the ranked top-3 for the
champion/situation and label it as such. Mode detection (SR vs
Mayhem) and queue/game-mode identifiers are likewise confirmed by
the probe, not assumed.

## Data Dragon handling

- Fetch `https://ddragon.leagueoflegends.com/api/versions.json`, take
  the latest version, download `champion.json`, `item.json`,
  `summoner.json`, `runesReforged.json` into
  `userData/ddragon/{version}/`. Re-check on startup; keep the old
  cache on failure.
- Item/champion icons are loaded by URL from the same CDN (no local
  image downloads).
- First launch offline: game-state panels still work; build/augment
  panels show an empty state until the download succeeds.

## Packaging / running

- UI development in WSL: `npm run dev` (Vite + Electron on Linux for
  UI work).
- Windows package: `npm run dist:win` (electron-builder) run from
  PowerShell on the Windows host against the same source tree. The
  WSL→Windows packaging path is verified in the first build task;
  if electron-builder cross-build proves painful, fall back to a
  Windows-side checkout.
- Launch helper: a desktop shortcut / `npm start` on Windows; the app
  can run from login via a standard Startup shortcut (builder call).

## Testing

- Vitest unit tests for the rules engine and normalizer, using
  captured `allgame` fixtures (one SR, one Mayhem) committed under
  `fixtures/`.
- Manual acceptance: overlay appears in a real game, hides on exit,
  click-through verified, panels toggle from the control window,
  Mayhem augment panel appears only in Mayhem.
- No E2E harness in v1; the game is the integration test.

## Risks

- Riot may change/rename live-client fields between patches → the
  normalizer must tolerate missing fields (default, don't crash).
- Augment choice exposure unknown (probe gates this).
- Data Dragon version drift → cache keyed by version, refresh on
  startup.
- Windows window-rect sync may be unreliable → full-primary-display
  fallback is acceptable in borderless windowed (usually maximized).
- Electron size/startup weight — acceptable for a personal tool.

## Left to the builder

- Exact polling interval fine-tuning (start 1000 ms), window-rect
  sync mechanism (Win32 via PowerShell helper vs full display),
  default hotkey (start: F9 force-hide/show), panel preset positions,
  rule thresholds, augment list contents, and whether `playerlist` /
  `activeplayer` endpoints are needed beyond `allgame`.
