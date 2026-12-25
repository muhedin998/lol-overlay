# League of Legends Overlay Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A personal, local-only, full-screen transparent overlay for League of Legends (ARAM Mayhem + Summoner's Rift) that polls the game's live data and shows reactive item/build/augment/gold-diff panels, glance-only and click-through.

**Architecture:** pnpm-workspace monorepo, clean architecture. Pure domain rules (`packages/domain`) know nothing about Electron, HTTP, or React; ports (`packages/ports`) define the seams; infrastructure packages (`live-client`, `data-dragon`, `settings`) implement them; `packages/app` is the composition root; `apps/desktop` is Electron main + React renderer, presentation only.

**Tech Stack:** TypeScript, Electron, React + Vite, pnpm workspaces, Vitest + @vitest/coverage-v8, electron-builder.

**Spec:** `docs/superpowers/specs/2026-12-25-lol-overlay-design.md`

## Global Constraints

- Runs on the Windows host (`C:\Riot Games\League of Legends`), developed in WSL2; borderless windowed mode only.
- Local only: no Riot API key, no account, no match history, no community-site scraping.
- Glance-only: overlay window is transparent, always-on-top, click-through (`setIgnoreMouseEvents(true)`), never steals focus; center of screen stays clear.
- Automatic show/hide from live-data polling; default poll interval 1000 ms; default force-hide/show hotkey `F9`.
- Live data only from `https://127.0.0.1:2999/liveclientdata/*` (self-signed cert, `rejectUnauthorized: false` allowed for localhost only).
- Champion/item data only from Data Dragon, cached under Electron `userData/ddragon/{version}/`, refreshed on startup, never crash if cache exists.
- No Arena support. No damage graphs (live feed does not expose them).
- One responsibility per file; source files target ≤ 150 lines; split by responsibility, not by layer.
- Coverage gates (`pnpm test:cov`): `packages/domain` ≥ 90% lines, normalizers ≥ 85%, infrastructure ≥ 70%.
- Electron security: `contextIsolation: true`, `nodeIntegration: false`, renderer talks to main only through a whitelisted preload bridge.

## Review Focus

- Live feed drops mid-game (endpoint errors / process exits): overlay hides without crashing and resumes when the feed returns. Pinned by Task 5 and Task 10 tests.
- Riot renames or drops a field in `allgame` after a patch: normalizer degrades to defaults / returns `null`, panels show empty states, nothing crashes. Pinned by Task 4 tests.
- First launch offline with no Data Dragon cache: game-state panels still render; build/augment panels show an explicit empty state. Pinned by Task 6 and Task 10 tests.
- Mayhem augment choices are not exposed in the live feed: augment panel shows ranked "recommended for you" top-3, labelled as such, never as "pick from these three". Pinned by the Task 3 probe gate and Task 9 tests.
- Game window not maximized / second monitor present: overlay falls back to covering the full primary display, still transparent and click-through. Pinned by Task 11 window-options test and the Task 14 manual checklist.

---

## File structure (locked by this plan)

```
pnpm-workspace.yaml, package.json (root scripts), tsconfig.base.json, vitest.config.ts
packages/domain/src/types.ts                 GameState, PlayerState, Catalog, Recommendations
packages/domain/src/settings.ts              Settings, PanelId, DEFAULT_SETTINGS
packages/domain/src/rules/*.ts               one pure rule module per file
packages/domain/src/rules/index.ts           computeRecommendations() composition
packages/domain/src/augments.json            curated Mayhem augment defs
packages/ports/src/ports.ts                  LiveDataSource, GameDataRepository, SettingsStore, StatePublisher
packages/live-client/src/client.ts           HTTPS fetch of 127.0.0.1:2999
packages/live-client/src/normalize.ts        raw allgame -> GameState | null
packages/live-client/src/poller.ts           interval loop, onState/onNoGame
packages/data-dragon/src/client.ts           versions + JSON fetch (injected fetch)
packages/data-dragon/src/cache.ts            versioned disk cache
packages/data-dragon/src/parse.ts            Data Dragon JSON -> Catalog
packages/data-dragon/src/repository.ts       implements GameDataRepository
packages/settings/src/file-settings-store.ts implements SettingsStore
packages/app/src/build-overlay-state.ts      pure: GameState + Catalog -> OverlayState
packages/app/src/service.ts                  OverlayService: poll -> normalize -> rules -> publish
apps/desktop/electron/main.ts                windows, IPC, hotkey, wiring
apps/desktop/electron/preload.ts             whitelisted IPC bridge
apps/desktop/src/hooks/useOverlayState.ts    subscribes to preload bridge
apps/desktop/src/components/*.tsx            one panel per file + shared icons
apps/desktop/src/OverlayApp.tsx, ControlApp.tsx, main.tsx
fixtures/sr-allgame.json, fixtures/mayhem-allgame.json   captured raw payloads
scripts/probe-live-data.mjs                  capture + dump raw payloads
docs/probe-findings.md, docs/acceptance.md
```

---

### Task 1: Monorepo scaffold and tooling

**Files:**
- Create: `pnpm-workspace.yaml`, root `package.json`, `tsconfig.base.json`, `vitest.config.ts`, `eslint.config.mjs` (import-boundary rules: `packages/domain` may not import electron/react/node:http; `packages/ports` may import only `@lol/domain`), `.gitignore`
- Create: `packages/{domain,ports,live-client,data-dragon,settings,app}/package.json` (each: name `@lol/<pkg>`, `type: module`, `exports` pointing at `./src/index.ts` for tests, no build step in v1)
- Create: `apps/desktop/package.json` (React, Vite, Electron, electron-builder via devDependencies, pinned versions)
- Create: `packages/domain/src/index.ts` (empty barrel), one smoke test per package: `packages/*/test/smoke.test.ts` asserting `1 + 1 === 2` (replaced by real tests in later tasks)

**Interfaces:**
- Produces: `pnpm install`, `pnpm test` (Vitest across workspaces), `pnpm test:cov` (coverage gate per Global Constraints).

- [ ] **Step 1: Initialize git and create workspace files**

Run: `git init && git config user.email "muhed@local" && git config user.name "muhed"` (skip config if already set). Write `pnpm-workspace.yaml` with `packages: ['packages/*', 'apps/*']`. Root `package.json` scripts: `test: vitest run`, `test:cov: vitest run --coverage`, `lint: eslint .`. `tsconfig.base.json`: `strict`, `module: NodeNext`, `target: ES2022`, path aliases `@lol/*` to `packages/*/src`.

- [ ] **Step 2: Create package manifests and smoke tests**

Each package manifest: `{ "name": "@lol/<pkg>", "version": "0.0.0", "type": "module", "private": true }` plus `devDependencies` as needed (Vitest at root only). Each `test/smoke.test.ts` imports `describe/it/expect` from `vitest` and asserts `1 + 1 === 2`. `apps/desktop` manifest adds `react`, `react-dom`, `vite`, `@vitejs/plugin-react`, `electron`, `electron-builder` (exact latest versions resolved by `pnpm install`; record them, do not pin `*`).

- [ ] **Step 3: Install and verify**

Run: `pnpm install`
Expected: exit 0, no peer errors.

Run: `pnpm test`
Expected: all smoke tests PASS.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: scaffold pnpm monorepo with domain/ports/infra/desktop layout"
```

---

### Task 2: Domain types, settings, ports, file settings store

**Files:**
- Create: `packages/domain/src/types.ts`, `packages/domain/src/settings.ts`, `packages/domain/src/index.ts` (barrel)
- Create: `packages/ports/src/ports.ts`, `packages/ports/src/index.ts`
- Create: `packages/settings/src/file-settings-store.ts`, `packages/settings/src/index.ts`
- Test: `packages/domain/test/settings.test.ts`, `packages/settings/test/file-settings-store.test.ts`

**Interfaces:**
- Produces (domain):
  - `type TeamId = 'blue' | 'red'`
  - `interface ItemState { itemId: number; displayName: string; price: number }`
  - `interface SummonerSpellState { name: string; cooldownRemainingSec: number }`
  - `interface PlayerState { championName: string; summonerName: string; team: TeamId; level: number; isDead: boolean; items: ItemState[]; scores: { kills: number; deaths: number; assists: number; creepScore: number; totalGold: number }; summonerSpells: SummonerSpellState[] }`
  - `interface GameEvent { name: string; timeSec: number; team?: TeamId; championName?: string }`
  - `interface GameState { gameTimeSec: number; gameMode: string; queueId: number | null; isMayhem: boolean; localPlayer: PlayerState; players: PlayerState[]; events: GameEvent[] }`
  - `interface ChampionInfo { name: string; tags: string[]; stats: { attackDamage: number; abilityPower: number; armor: number; magicResist: number; hp: number } }`
  - `interface ItemInfo { id: number; name: string; goldTotal: number; stats: Record<string, number>; tags: string[] }`
  - `interface Catalog { champions: Map<string, ChampionInfo>; items: Map<number, ItemInfo> }`
- Produces (domain/settings): `type PanelId = 'topBar' | 'teamItems' | 'yourBuild' | 'augments' | 'yourStats' | 'enemyThreats' | 'objectives'`; `interface Settings { panels: Record<PanelId, boolean>; opacity: number; hotkey: string; pollIntervalMs: number }`; `const DEFAULT_SETTINGS: Settings` (all panels `true`, `opacity: 0.9`, `hotkey: 'F9'`, `pollIntervalMs: 1000`).
- Produces (ports): `interface LiveDataSource { fetchAllGame(): Promise<unknown> }`, `interface GameDataRepository { ensureLatest(): Promise<void>; getCatalog(): Promise<Catalog | null> }` (returns `null` when no cache and download failed), `interface SettingsStore { load(): Settings; save(patch: Partial<Settings>): Settings }`, `interface StatePublisher { publish(state: OverlayState | { type: 'no-game' }): void }`, `interface OverlayState { game: GameState; recommendations: Recommendations; settings: Settings }` where `Recommendations` is defined in Task 7/8/9's output shape (see Task 10 Interfaces).
- Produces (settings): `class FileSettingsStore implements SettingsStore` constructor `(filePath: string)`; `load()` returns `DEFAULT_SETTINGS` on missing/corrupt file; `save()` merges patch, writes JSON, returns merged settings.

- [ ] **Step 1: Write failing tests**

`settings.test.ts`: `DEFAULT_SETTINGS.panels.topBar === true`, `pollIntervalMs === 1000`, `hotkey === 'F9'`.
`file-settings-store.test.ts` (use `node:os` tmpdir + `node:fs`): missing file → defaults; valid file → parsed values merged over defaults; corrupt JSON file → defaults, no throw; `save({ opacity: 0.5 })` persists and subsequent `load()` returns `0.5`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run packages/domain/test/settings.test.ts packages/settings/test/file-settings-store.test.ts`
Expected: FAIL (modules not found).

- [ ] **Step 3: Implement types, settings, ports, and the store**

Write `types.ts` exactly as specified in Interfaces. `FileSettingsStore.load()`: read file, `JSON.parse` in try/catch, validate shape with a small `isSettingsLike` guard (all `panels` keys present and boolean, `opacity` number), else return `DEFAULT_SETTINGS`. `save()`: `load()`, shallow-merge with `panels` merged one level deep, `mkdirSync(dirname, { recursive: true })`, `writeFileSync` pretty JSON. No other dependencies.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm vitest run packages/domain/test/settings.test.ts packages/settings/test/file-settings-store.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/domain packages/ports packages/settings
git commit -m "feat: domain types, ports, and file-backed settings store"
```

---

### Task 3: Live-data probe and fixtures (gate for Task 4)

**Files:**
- Create: `scripts/probe-live-data.mjs` (Node script: `https.get` to `127.0.0.1:2999/liveclientdata/allgame` with `rejectUnauthorized: false`, writes pretty JSON to argv path, prints top-level keys recursively to depth 2)
- Create: `docs/probe-findings.md` (template: endpoints hit, field paths found, `gameMode`/`queueId` values for SR and Mayhem, whether any augment-related field exists, sample `playerList` entry)
- Create: `fixtures/sr-allgame.json`, `fixtures/mayhem-allgame.json` (initially hand-authored minimal payloads matching the known shape; replaced by real captures when a game is running)

**Interfaces:**
- Produces: fixture files whose shapes Tasks 4–5 assert against; probe findings stating the exact field paths the normalizer must use (recorded in `docs/probe-findings.md`).

- [ ] **Step 1: Write the probe script**

`scripts/probe-live-data.mjs`: takes output path as `process.argv[2]`, fetches `allgame` then `playerlist` then `activeplayer`, writes each to `<path>.allgame.json`, `<path>.playerlist.json`, `<path>.activeplayer.json` (so capture all three endpoints, in case `allgame` omits fields), logs a recursive key summary (max depth 3) to stdout. Exit non-zero with a clear message on connection refusal ("no game running").

- [ ] **Step 2: Capture fixtures in real games**

Run (with a game running): `node scripts/probe-live-data.mjs fixtures/sr` and, in a Mayhem game, `node scripts/probe-live-data.mjs fixtures/mayhem`. Copy the `.allgame.json` captures to `fixtures/sr-allgame.json` / `fixtures/mayhem-allgame.json`. If no game is available at build time, keep the hand-authored minimal fixtures and mark `docs/probe-findings.md` as "UNVERIFIED — synthetic fixtures only" so Tasks 4–5 proceed against the known shape and are re-run against real captures before Task 12.

- [ ] **Step 3: Record findings**

Fill `docs/probe-findings.md`: the exact paths for game time, mode, queue, local player, items, scores, summoner cooldowns, events; whether any augment-related key appears anywhere (search case-insensitively for `augment` in the capture); the `gameMode`/`queueId` values seen for SR and Mayhem.

- [ ] **Step 4: Commit**

```bash
git add scripts/probe-live-data.mjs fixtures docs/probe-findings.md
git commit -m "chore: add live-data probe and captured game fixtures"
```

---

### Task 4: Live-client HTTPS client and normalizer

**Files:**
- Create: `packages/live-client/src/client.ts`, `packages/live-client/src/normalize.ts`, `packages/live-client/src/index.ts`
- Test: `packages/live-client/test/client.test.ts` (injected `fetch`-style transport), `packages/live-client/test/normalize.test.ts`

**Interfaces:**
- Consumes: domain types from Task 2.
- Produces: `class LiveClientDataSource implements LiveDataSource` constructor `(baseUrl = 'https://127.0.0.1:2999')` — `fetchAllGame(): Promise<unknown>` uses Node `https` with `rejectUnauthorized: false`, resolves parsed JSON, rejects on non-200 / parse error / timeout (5 s). `function normalizeAllGame(raw: unknown): GameState | null`. `function detectMayhem(gameData: Record<string, unknown>): boolean` — uses the field paths from `docs/probe-findings.md` (initial implementation: `gameMode === 'ARAM'` and `queueId === 1800`, isolated in its own function so the probe result changes one line).

- [ ] **Step 1: Write failing normalizer tests against fixtures**

Cases: fixture → `gameTimeSec` matches `gameData.gameTime`; local player is the player whose `summonerName` matches `localPlayer` in raw (or `activePlayer` per probe); items mapped with `itemID` → `itemId`; `scores` mapped; summoner spell `cooldownExpires` (epoch ms) converted to `cooldownRemainingSec` clamped at `0`; events mapped, unknown fields ignored; missing `gameData` or missing `playerList` → `null`; a player entry missing `items` → `items: []`, not a crash; `detectMayhem` true for the Mayhem fixture, false for SR fixture.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm vitest run packages/live-client/test/normalize.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `normalize.ts`**

Pure function, defensive: every access guarded, unknown shape → `null` if `gameData.gameTime` or `playerList` is absent, defaults elsewhere. Map `team === 'ORDER'` → `'blue'`, `'CHAOS'` → `'red'` (confirm against probe findings; if the raw uses numeric teams, map per findings and note it in `docs/probe-findings.md`). Cooldown remaining: `Math.max(0, Math.round((cooldownExpires - Date.now()) / 1000))` — inject `now: number = Date.now()` as an optional second parameter for tests.

- [ ] **Step 4: Implement `client.ts` and its test**

Test with an injected transport: factor the request as `fetchAllGame(transport = defaultHttpsGet)` where the transport signature is `(url: string) => Promise<{ status: number; body: string }>`. Tests: 200 + JSON → parsed object; 404 → rejects; invalid JSON → rejects; timeout handled by the default transport only (document, no test).

- [ ] **Step 5: Run tests and commit**

Run: `pnpm vitest run packages/live-client/test`
Expected: PASS.

```bash
git add packages/live-client
git commit -m "feat: live client HTTPS source and allgame normalizer"
```

---

### Task 5: Poller

**Files:**
- Create: `packages/live-client/src/poller.ts`
- Test: `packages/live-client/test/poller.test.ts`

**Interfaces:**
- Consumes: `LiveDataSource` (Task 2 ports), `normalizeAllGame` (Task 4).
- Produces: `interface PollerCallbacks { onState(state: GameState): void; onNoGame(): void }`; `function createPoller(source: LiveDataSource, intervalMs: number, callbacks: PollerCallbacks): { start(): void; stop(): void }`.

- [ ] **Step 1: Write failing tests with fake source and fake timers**

Cases: `start()` polls immediately then every `intervalMs`; valid payload → `onState` with normalized state; fetch rejection → `onNoGame`, no throw; `normalizeAllGame` returning `null` → `onNoGame`; `stop()` prevents further polls; double `start()` does not create a second interval.

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run packages/live-client/test/poller.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `poller.ts`**

Single `setInterval`, guard with a `running` flag, `await` inside the tick with try/catch around fetch + normalize. Keep the tick function internal.

- [ ] **Step 4: Run to verify pass, then commit**

Run: `pnpm vitest run packages/live-client/test/poller.test.ts`
Expected: PASS.

```bash
git add packages/live-client/src/poller.ts packages/live-client/test/poller.test.ts
git commit -m "feat: interval poller with no-game fallback"
```

---

### Task 6: Data Dragon client, cache, parse, repository

**Files:**
- Create: `packages/data-dragon/src/client.ts`, `packages/data-dragon/src/cache.ts`, `packages/data-dragon/src/parse.ts`, `packages/data-dragon/src/repository.ts`, `packages/data-dragon/src/index.ts`
- Test: `packages/data-dragon/test/client.test.ts`, `packages/data-dragon/test/cache.test.ts`, `packages/data-dragon/test/parse.test.ts`, `packages/data-dragon/test/repository.test.ts`

**Interfaces:**
- Consumes: `Catalog`, `ChampionInfo`, `ItemInfo` (Task 2), `GameDataRepository` (Task 2).
- Produces: `interface FetchJson { (url: string): Promise<unknown> }` (default implementation uses global `fetch`, real HTTPS, no cert bypass); `async function fetchLatestVersion(fetchJson: FetchJson): Promise<string>`; `async function fetchGameDataJson(version: string, kind: 'champion' | 'item', fetchJson: FetchJson): Promise<unknown>` hitting `https://ddragon.leagueoflegends.com/cdn/{version}/data/en_US/{kind}.json`. `class DataDragonCache` constructor `(rootDir: string)` with `read(version, kind): Promise<unknown | null>`, `write(version, kind, data: unknown): Promise<void>`, `latestCachedVersion(): Promise<string | null>`. `function parseCatalog(championJson: unknown, itemJson: unknown): Catalog`. `class DataDragonRepository implements GameDataRepository` constructor `(cache: DataDragonCache, fetchJson: FetchJson)` with `ensureLatest()` and `getCatalog(): Promise<Catalog | null>`.

- [ ] **Step 1: Write failing parse tests**

Cases: sample champion entry (one entry in a `data` object) → `ChampionInfo` with `stats.attackDamage` etc.; sample item entry → `ItemInfo` with `goldTotal` from `gold.total`, `stats` passthrough, `tags` passthrough; missing `data` key → throws `Error('invalid Data Dragon payload')` (repository handles it); item without `gold` → `goldTotal: 0`.

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run packages/data-dragon/test/parse.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `parse.ts`**

Map Data Dragon shapes to domain types; skip entries missing a `name`/`id`; build `Map`s keyed by champion `id` name-keyed as `champions.get(champion.name)` and items by numeric id. `abilityPower` is not a Data Dragon stat — set `0` (damage type classification in Task 8 uses tags + `attackDamage`, not this field).

- [ ] **Step 4: Implement client, cache, and repository with tests**

Client tests: `fetchLatestVersion` picks `versions[0]` from the versions payload; `fetchGameDataJson` builds the exact CDN URL. Cache tests (tmpdir): `write` then `read` round-trip; `read` of unknown version → `null`; `latestCachedVersion` returns the highest cached version string or `null` when empty. Repository tests (injected `fetchJson` + tmpdir cache): cold cache + network OK → downloads, caches, `getCatalog()` parses; warm cache + network failure → `ensureLatest()` keeps old cache, `getCatalog()` still returns catalog; cold cache + network failure → `getCatalog()` returns `null`, `ensureLatest()` does not throw.

- [ ] **Step 5: Run all data-dragon tests and commit**

Run: `pnpm vitest run packages/data-dragon/test`
Expected: PASS.

```bash
git add packages/data-dragon
git commit -m "feat: Data Dragon client, versioned cache, and catalog parser"
```

---

### Task 7: Domain rules — diffs and objective countdowns

**Files:**
- Create: `packages/domain/src/rules/team-diffs.ts`, `packages/domain/src/rules/objectives.ts`, `packages/domain/src/rules/recommendations.ts` (defines `Recommendations` and `computeRecommendations` shell composing Tasks 7–9; Tasks 8–9 fill their slots)
- Test: `packages/domain/test/rules/team-diffs.test.ts`, `packages/domain/test/rules/objectives.test.ts`

**Interfaces:**
- Produces: `interface TeamDiffs { goldDiff: number; killDiff: number; towerDiff: number; dragonDiff: number; baronDiff: number }` (always from blue's perspective; UI flips sign for red). `function computeTeamDiffs(state: GameState): TeamDiffs`. `interface ObjectiveCountdown { kind: 'dragon' | 'baron' | 'riftHerald'; readyAtSec: number; secondsRemaining: number }`; `function computeObjectiveCountdowns(state: GameState): ObjectiveCountdown[]`. `interface Recommendations { diffs: TeamDiffs; objectives: ObjectiveCountdown[]; nextItem: NextItemRecommendation | null; buildPath: ItemInfo[]; augmentPicks: AugmentPick[]; enemyThreats: EnemyThreat[] }` — `NextItemRecommendation`, `AugmentPick`, `EnemyThreat` are defined in Tasks 8, 9, 8 respectively; Task 10's `build-overlay-state.ts` assembles them. Task 7's `computeRecommendations` returns diffs + objectives with the other three as `null`/`[]` placeholders typed via the final interfaces, so later tasks only add their own function.

- [ ] **Step 1: Write failing tests**

`team-diffs.test.ts`: fixture-style `GameState` (build a small factory in `packages/domain/test/factories.ts`: `makePlayer(overrides)`, `makeGameState(overrides)`) — gold diff sums `scores.totalGold` per team; kill diff sums kills; tower/dragon/baron counts come from `events` filtered by `name` (`TowerKill`, `DragonKill`, `BaronKill`) and `team`; unknown event names ignored; empty players → all zeros.
`objectives.test.ts`: no events → dragon ready at 300 s, baron at 1200 s, herald at 300 s; a `DragonKill` at 420 → next dragon at 720; `BaronKill` at 1300 → next baron at 1660; `secondsRemaining` clamps at `0`.

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run packages/domain/test/rules`
Expected: FAIL.

- [ ] **Step 3: Implement `team-diffs.ts` and `objectives.ts`**

Pure functions, constants named at top of each file (`DRAGON_FIRST_SEC = 300`, `DRAGON_RESET_SEC = 300`, `BARON_FIRST_SEC = 1200`, `BARON_RESET_SEC = 360`). `computeObjectiveCountdowns` derives each objective's `readyAtSec` from the latest matching event, or the first-spawn constant when none.

- [ ] **Step 4: Implement `recommendations.ts` shell**

`computeRecommendations(state, catalog, augments): Recommendations` — calls `computeTeamDiffs` + `computeObjectiveCountdowns` now; calls `computeNextItem`/`computeBuildPath` (Task 8) and `rankAugments` (Task 9) with their final signatures (Tasks 8–9 must match them exactly). If Task 7 is executed before 8/9, stub those three with `null`/`[]` behind `// TODO(Task 8)` comments and remove the stubs in Tasks 8/9.

- [ ] **Step 5: Run tests and commit**

Run: `pnpm vitest run packages/domain/test/rules`
Expected: PASS.

```bash
git add packages/domain/src/rules packages/domain/test
git commit -m "feat: team diffs and objective countdown rules"
```

---

### Task 8: Domain rules — build path, next item, enemy threats

**Files:**
- Create: `packages/domain/src/rules/damage-type.ts`, `packages/domain/src/rules/build-path.ts`, `packages/domain/src/rules/enemy-threats.ts`
- Modify: `packages/domain/src/rules/recommendations.ts` (wire in the new functions)
- Test: `packages/domain/test/rules/damage-type.test.ts`, `packages/domain/test/rules/build-path.test.ts`, `packages/domain/test/rules/enemy-threats.test.ts`

**Interfaces:**
- Consumes: `GameState`, `Catalog` (Task 2).
- Produces: `type DamageType = 'AD' | 'AP' | 'TANK'`; `function classifyDamageType(champion: ChampionInfo): DamageType`. `interface NextItemRecommendation { item: ItemInfo; reason: string; affordable: boolean }`; `function computeNextItem(state: GameState, catalog: Catalog): NextItemRecommendation | null`. `function computeBuildPath(state: GameState, catalog: Catalog): ItemInfo[]` (ordered, owned items first flagged by the UI via item ids). `interface EnemyThreat { championName: string; isDead: boolean; summonerSpells: SummonerSpellState[] }`; `function computeEnemyThreats(state: GameState): EnemyThreat[]` (opposite team of local player, dead players first).

- [ ] **Step 1: Write failing tests**

`damage-type.test.ts`: tags containing `'Tank'` → `TANK`; `attackDamage >= 60` and no `'Mage'` tag → `AD`; `'Mage'` tag → `AP`; unknown champion (not in catalog) → `TANK` fallback (never throw).
`build-path.test.ts` with a small catalog fixture (6–8 fake `ItemInfo`s tagged `Damage`/`SpellBlock`/`Health`/`ArmorPenetration`): AD champion vs high-MR enemy team (enemy armor/magicResist stats high) → build contains an `ArmorPenetration`-tagged item in the variable slot; vs low-MR team → no penetration item, standard path; owned items excluded from "next" but present in the path; catalog missing a template item → path skips it, no throw; gameTime < 600 → boots component present in first three slots.
`enemy-threats.test.ts`: returns only enemy team; spells with `cooldownRemainingSec > 0` listed as-is; local player's team never included.

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run packages/domain/test/rules`
Expected: FAIL.

- [ ] **Step 3: Implement the three rule files**

`damage-type.ts`: tag/stats checks in priority order Tank → Mage/AP → AD. `build-path.ts`: template per `DamageType` as arrays of item-tag selectors (not ids, so Data Dragon id changes don't break it); variable slot chosen by average enemy `magicResist`/`armor` from `Catalog` champion stats; resolve tag selectors against `catalog.items`, skip unresolved. `computeNextItem`: first build-path item not owned, `affordable = localPlayer.scores.totalGold >= item.goldTotal`, `reason` one of a fixed set of short strings (e.g. `'enemy_magic_resist_high'`). `enemy-threats.ts`: filter by opposite team, sort dead first then by champion name.

- [ ] **Step 4: Wire into `recommendations.ts`, run tests, commit**

Run: `pnpm vitest run packages/domain/test/rules`
Expected: PASS.

```bash
git add packages/domain/src/rules packages/domain/test
git commit -m "feat: build path, next-item, and enemy-threat rules"
```

---

### Task 9: Domain rules — Mayhem augment ranking

**Files:**
- Create: `packages/domain/src/rules/augments.ts`, `packages/domain/src/augments.json`
- Modify: `packages/domain/src/rules/recommendations.ts` (wire `rankAugments` in; remove its placeholder)
- Test: `packages/domain/test/rules/augments.test.ts`

**Interfaces:**
- Consumes: `GameState`, `Catalog`, `AugmentDef[]` (loaded from `augments.json` by the app layer, passed in — domain never reads files).
- Produces: `interface AugmentDef { id: string; name: string; damageTypes: DamageType[]; tags: string[]; phase: 'early' | 'mid' | 'late'; description: string }`; `interface AugmentPick { def: AugmentDef; score: number; reason: string }`; `function rankAugments(state: GameState, catalog: Catalog, defs: AugmentDef[]): AugmentPick[]` (top 3, only when `state.isMayhem`).

- [ ] **Step 1: Write failing tests**

Cases: non-Mayhem state → `[]`; Mayhem + AD champion → AD-fitting defs outrank AP-fitting ones; gameTime < 900 → `early` phase defs score higher than `late`; team behind (local gold below enemy team average) → defs tagged `'Comeback'` score higher; empty `defs` → `[]`; result length is `min(3, defs.length)`.

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run packages/domain/test/rules/augments.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `augments.ts` and seed `augments.json`**

Scoring: base 0; +3 if `def.damageTypes` includes the local player's classified damage type; +2 if any of `def.tags` matches a champion tag; +2 if phase matches game stage (`early` < 900 s, `mid` < 1800 s, else `late`); +2 if `def.tags` includes `'Comeback'` and local team is behind. Sort descending, take 3, `reason` = the highest-weight matched signal as a short string. Seed `augments.json` with ~12 well-known Mayhem augments (e.g. Swiftly, Warden's Guise, Dead Man's Plate, etc. — builder verifies names against in-game capture when possible) and mark the file header comment in `augments.ts`: `shortcut: curated list, incomplete — extend by adding one entry; no API source exists for Mayhem augments`.

- [ ] **Step 4: Wire into `recommendations.ts`, run tests, commit**

Run: `pnpm vitest run packages/domain/test/rules`
Expected: PASS.

```bash
git add packages/domain/src packages/domain/test
git commit -m "feat: Mayhem augment ranking rules"
```

---

### Task 10: App composition — overlay service

**Files:**
- Create: `packages/app/src/build-overlay-state.ts`, `packages/app/src/service.ts`, `packages/app/src/index.ts`
- Test: `packages/app/test/build-overlay-state.test.ts`, `packages/app/test/service.test.ts`

**Interfaces:**
- Consumes: ports (Task 2), `createPoller` (Task 5), `computeRecommendations` (Tasks 7–9), `DEFAULT_SETTINGS` (Task 2).
- Produces: `function buildOverlayState(game: GameState, catalog: Catalog | null, settings: Settings, augments: AugmentDef[]): OverlayState` — when `catalog` is `null`, returns recommendations with `nextItem: null`, `buildPath: []`, `augmentPicks: []` but diffs/objectives still computed. `interface OverlayService { start(): Promise<void>; stop(): void; updateSettings(patch: Partial<Settings>): Settings }`; `function createOverlayService(deps: { liveDataSource: LiveDataSource; gameData: GameDataRepository; settingsStore: SettingsStore; publisher: StatePublisher; augments: AugmentDef[] }): OverlayService`.

- [ ] **Step 1: Write failing tests**

`build-overlay-state.test.ts`: with catalog → recommendations populated; with `null` catalog → diffs/objectives populated, build/augment empty, no throw.
`service.test.ts` with fakes (hand-written fake classes, no mocking library): valid poll → publisher receives `OverlayState`; poll failure → publisher receives `{ type: 'no-game' }`; `ensureLatest()` failure on first `start()` does not prevent publishing game state; `updateSettings({ opacity: 0.5 })` persists via store and republishes with new settings; `stop()` stops polling.

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run packages/app/test`
Expected: FAIL.

- [ ] **Step 3: Implement `build-overlay-state.ts` and `service.ts`**

`service.ts`: loads settings once at construction; `start()` calls `gameData.ensureLatest()` (catch and continue), fetches catalog lazily on first valid state and refreshes it only when `ensureLatest` reports a version change (keep a `lastCatalogVersion` string; simplest correct v1: re-fetch catalog each poll only if `ensureLatest()` was called since last poll — builder may simplify to: fetch catalog on first valid state, then every 60 polls). Poller `onState` builds + publishes; `onNoGame` publishes `{ type: 'no-game' }`. `updateSettings` delegates to the store and republishes the last known state if one exists.

- [ ] **Step 4: Run tests and commit**

Run: `pnpm vitest run packages/app/test`
Expected: PASS.

```bash
git add packages/app
git commit -m "feat: overlay service wiring poller, rules, and publisher"
```

---

### Task 11: Desktop shell — Electron windows, IPC, wiring

**Files:**
- Create: `apps/desktop/electron/main.ts`, `apps/desktop/electron/preload.ts`, `apps/desktop/electron/window-options.ts`, `apps/desktop/vite.config.ts`, `apps/desktop/electron-builder.yml`, `apps/desktop/tsconfig.json`
- Test: `apps/desktop/test/window-options.test.ts`

**Interfaces:**
- Consumes: `createOverlayService`, `LiveClientDataSource`, `createPoller`, `DataDragonRepository`, `FileSettingsStore` from the packages above.
- Produces: `function overlayWindowOptions(display: { width: number; height: number }): Electron.BrowserWindowConstructorOptions` (transparent, frameless, always-on-top screen-saver, skipTaskbar, resizable false, `webPreferences: { preload, contextIsolation: true, nodeIntegration: false }`); preload bridge `window.overlay: { onState(cb: (state: OverlayState | { type: 'no-game' }): void): () => void; getSettings(): Promise<Settings>; updateSettings(patch: Partial<Settings>): Promise<Settings> }`. IPC channels: `overlay:state`, `settings:get`, `settings:update`.

- [ ] **Step 1: Write failing window-options test**

Assert the returned options contain `transparent: true`, `frame: false`, `alwaysOnTop: true`, `skipTaskbar: true`, `resizable: false`, `width/height` equal to the display, and `webPreferences.contextIsolation === true`, `nodeIntegration === false`.

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run apps/desktop/test/window-options.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement window options and main process**

`main.ts` on `app.whenReady()`: build `DataDragonRepository` (cache root `path.join(app.getPath('userData'), 'ddragon')`), `FileSettingsStore` (same root, `settings.json`), `LiveClientDataSource`, publisher that forwards to the overlay window's `webContents` via `overlay:state`; create overlay window (full primary display via `screen.getPrimaryDisplay()`) + control window (800×600, normal); register `globalShortcut` for the settings hotkey to toggle overlay visibility; on `before-quit` stop the service. Window-rect sync: v1 uses the full primary display (borderless games are usually maximized); the function signature takes a rect so a later Win32 helper can supply the game window rect without changing callers. Start the service after windows are created.

- [ ] **Step 4: Implement preload and Vite config**

Preload uses `contextBridge.exposeInMainWorld('overlay', …)` with `ipcRenderer.invoke` for settings and `ipcRenderer.on('overlay:state')` for state (return an unsubscribe function). Vite config: React plugin, root `src/`, dev server port 5173, build output `dist/`, and Electron loading `dist/index.html` in production / the dev URL in development via `VITE_DEV_SERVER_URL`.

- [ ] **Step 5: Run test, then commit**

Run: `pnpm vitest run apps/desktop/test`
Expected: PASS.

```bash
git add apps/desktop
git commit -m "feat: Electron shell with overlay and control windows"
```

---

### Task 12: Renderer — overlay UI panels

**Files:**
- Create: `apps/desktop/src/hooks/useOverlayState.ts`, `apps/desktop/src/main.tsx`, `apps/desktop/src/OverlayApp.tsx`, `apps/desktop/src/components/TopBar.tsx`, `TeamItems.tsx`, `YourBuild.tsx`, `AugmentPanel.tsx`, `YourStats.tsx`, `EnemyThreats.tsx`, `Objectives.tsx`, `shared/ItemIcon.tsx`, `shared/ChampionIcon.tsx`, one `.css` file per component
- Test: `apps/desktop/test/overlay-panels.test.tsx` (Vitest + `react-dom/client` render into `jsdom` environment; add `jsdom` devDependency)

**Interfaces:**
- Consumes: `window.overlay` bridge (Task 11), `OverlayState` (Task 2/10), `Settings` panel toggles.
- Produces: `OverlayApp` renders only panels whose `settings.panels[id]` is `true`; `useOverlayState()` returns `{ state: OverlayState | null, noGame: boolean }`. Panel props are exactly the slices of `OverlayState` they display (e.g. `TopBar({ diffs, gameTimeSec, isMayhem })`, `YourBuild({ nextItem, buildPath, ownedItemIds, totalGold })`) — no panel fetches or computes game logic.

- [ ] **Step 1: Write failing render tests**

Render `OverlayApp` with a fixture `OverlayState` (build one in `apps/desktop/test/fixtures.ts` from domain factories + `computeRecommendations`): all 7 panels present; with `panels.augments: false` the augment panel is absent; `noGame` state renders nothing (transparent); `YourBuild` shows the next item's name and "not affordable" when `affordable` is false.

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run apps/desktop/test/overlay-panels.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement hook, panels, and styles**

`useOverlayState`: subscribes to `window.overlay.onState` in `useEffect`, stores latest state, `noGame` when the payload is `{ type: 'no-game' }`. Panels are presentational only. Item/champion icons are `<img>` tags to `https://ddragon.leagueoflegends.com/cdn/{version}/img/item/{itemId}.png` and `.../img/champion/{name}.png` — version comes from `state.catalogVersion` if present on `OverlayState`, else the component receives a `ddragonVersion` prop from `OverlayApp` (add `ddragonVersion: string | null` to `OverlayState` in this task if not already present; update Task 10's builder to set it). CSS: dark translucent boxes, edge-anchored layout, `pointer-events: none` everywhere, `opacity` from settings.

- [ ] **Step 4: Run tests and commit**

Run: `pnpm vitest run apps/desktop/test`
Expected: PASS.

```bash
git add apps/desktop
git commit -m "feat: overlay UI panels for diffs, items, builds, augments"
```

---

### Task 13: Renderer — control window

**Files:**
- Create: `apps/desktop/src/ControlApp.tsx`, `apps/desktop/src/components/SettingsPanel.tsx`
- Modify: `apps/desktop/src/main.tsx` (route by `?window=overlay|control`)
- Test: `apps/desktop/test/control-app.test.tsx`

**Interfaces:**
- Consumes: `window.overlay.getSettings()` / `updateSettings()` (Task 11).
- Produces: `ControlApp` with a checkbox per `PanelId`, an opacity slider (0.3–1.0), and a read-only hotkey display; every change calls `updateSettings` immediately (no save button).

- [ ] **Step 1: Write failing test**

Render `ControlApp` with a stubbed `window.overlay` bridge: toggling the `augments` checkbox calls `updateSettings({ panels: { … , augments: false } })`; opacity slider change calls `updateSettings({ opacity: … })`.

- [ ] **Step 2: Run to verify failure**

Run: `pnpm vitest run apps/desktop/test/control-app.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement and verify**

`main.tsx` reads `new URLSearchParams(location.search).get('window')` and renders `OverlayApp` or `ControlApp`. `SettingsPanel` holds local state initialized from `getSettings()` and calls `updateSettings` on change.

Run: `pnpm vitest run apps/desktop/test`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/desktop
git commit -m "feat: control window for panel toggles and opacity"
```

---

### Task 14: Windows packaging and acceptance

**Files:**
- Modify: `apps/desktop/electron-builder.yml` (win target `nsis`, appId `lol.overlay`, output `release/`)
- Create: `docs/acceptance.md`, root `README.md`

**Interfaces:**
- Produces: `pnpm --filter @lol/desktop dist:win` (electron-builder) producing an installer runnable on the Windows host.

- [ ] **Step 1: Build the Windows package**

Run from PowerShell on the Windows host: `pnpm --filter @lol/desktop dist:win`
Expected: exit 0, installer under `apps/desktop/release/`. If cross-building from WSL fails, copy the repo to `C:\dev\lol-overlay` and build there (record which path worked in the README).

- [ ] **Step 2: Manual acceptance in a real game**

Write `docs/acceptance.md` with a checklist and run it: overlay appears automatically in Summoner's Rift and hides on exit; click-through verified (clicks land in game); team items / top bar update live; next-item recommendation changes after buying an item; Mayhem game shows augment panel and SR game does not; control window toggles hide panels; `F9` force-hides; restart keeps settings. Replace synthetic fixtures with real probe captures if Task 3 was unverified, re-run `pnpm test`, and update `docs/probe-findings.md`.

- [ ] **Step 3: Coverage gate**

Run: `pnpm test:cov`
Expected: domain ≥ 90% lines, normalizers ≥ 85%, infrastructure ≥ 70%.

- [ ] **Step 4: Write README and commit**

README: what it is, prerequisites (Node 20+, pnpm, League on Windows), `pnpm install`, dev (`pnpm --filter @lol/desktop dev`), Windows build, hotkey, data sources, scope limits (no Arena, no API key).

```bash
git add -A
git commit -m "build: Windows packaging, acceptance checklist, README"
```

---

## Self-review notes

- Spec coverage: probe gate (Task 3), local-only/Data Dragon (Task 6), reactive rules (Tasks 7–9), glance-only/automatic (Tasks 5, 10, 11), all seven v1 panels (Task 12), settings/toggles (Tasks 2, 13), monorepo/clean architecture/SOLID/coverage (Tasks 1, 2, and the layer rules in the design doc + lint boundaries), packaging (Task 14). No spec requirement is left without a task.
- Type consistency: `GameState`, `OverlayState`, `Recommendations`, and rule signatures are defined once (Tasks 2, 7, 8, 9) and consumed unchanged thereafter; `OverlayState.ddragonVersion` is the one field added mid-plan (Task 12) and is called out there.
- Review Focus items each have a pinning test in the owning task (Tasks 4, 5, 6, 9, 10, 11).
