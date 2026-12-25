# Rework report: real live-client API (2026-12-25)

Reworked the overlay from the synthetic `allgame` fixtures to the three
endpoints verified live (patch Dec 2026): `playerlist`, `activeplayer`,
`eventdata`. All behavior changes were test-first. Commits on `main`:

- `b12ad22` feat(live-client): replace allgame fetch with playerlist/activeplayer/eventdata endpoints
- `a2abdc1` feat(live-client): rewrite normalizer for playerlist/activeplayer/eventdata
- `f593768` feat(live-client): poll playerlist/activeplayer/eventdata with event-time clock anchor
- `8419d0b` feat(settings): manual mode override for game mode detection
- `fc5da52` feat(domain): estimate team gold diff from items, CS, kills, assists
- `df30097` test: rework fixtures and docs against the real live-client capture
- `706b781` fix: narrow activeplayer after guard; round float literals in tests

## 1. Ports + client

- `packages/ports/src/ports.ts`: `LiveDataSource` now exposes
  `fetchPlayerlist()`, `fetchActiveplayer()`, `fetchEventdata()`; `fetchAllGame` removed.
- `packages/live-client/src/client.ts`: the three methods share one private
  `fetchEndpoint()` on the existing injected-`Transport` pattern (loopback-only
  cert bypass via `httpsOptionsFor`, 5 s timeout). `httpsOptionsFor` unchanged.
- Tests: `packages/live-client/test/client.test.ts` parametrized over all three
  endpoints (200/JSON, custom base URL, 404, invalid JSON, transport failure).

## 2. Normalizer

- `packages/live-client/src/normalize.ts`: old `normalizeAllGame` and
  `detectMayhem` deleted. New
  `normalizeLiveData({ playerlist, activeplayer, events, gameTimeSec, isMayhem, gameMode })`.
- Defensive: non-array playerlist, empty playerlist, or non-record activeplayer
  → `null`. ORDER→blue, CHAOS→red, anything else → blue. Items: `itemID` →
  `itemId`, `displayName`, `price` (missing → 0). Spells from
  `summonerSpellOne`/`summonerSpellTwo` as `"1"`/`"2"` entries with
  `cooldownRemainingSec: 0` always (the API has no cooldown data). Scores from
  `scores`; `totalGold` = `activeplayer.currentGold` only for the matched local
  player (matched by `summonerName`, fallback `riotId`), 0 for everyone else;
  unmatched local falls back to `players[0]`. Events from `Events[]`:
  `EventName`→name, `EventTime`→timeSec; team/championName derived from a
  `KillerName` match against playerlist `summonerName` only (omitted when
  missing/unknown, including `Recipient`-only `FirstBlood`). `queueId: null`;
  `gameMode`/`isMayhem` pass through.
- Tests: 13 cases against the real fixtures (`normalize.test.ts`).

## 3. Poller

- `packages/live-client/src/poller.ts`: signature
  `createPoller(source, intervalMs, callbacks, resolveMode, now = Date.now)`.
  Fetches playerlist + activeplayer via `Promise.all`; eventdata is
  best-effort (`.catch(() => [])`, never triggers `onNoGame`). Rejection of
  either core fetch or a `null` normalization → `onNoGame`. In-flight guard,
  `running` checks, double-`start` protection retained.
- Clock anchor: tracks max `EventTime`; `gameTimeSec` = anchor +
  `(now() - anchorWallMs) / 1000`; re-anchors on a larger max; resets on the
  first successful poll after `onNoGame` or when max event time goes
  backwards. An empty events array (transient eventdata failure) keeps the
  existing anchor instead of being mistaken for a new game.
- Tests: 14 cases with fake timers + injected `now`, using the real fixtures
  (interval cadence, anchor advance/re-anchor/reset, eventdata failure
  tolerated, core-fetch failures, null normalization, stop-during-flight
  suppression, in-flight skip, double start).

## 4. Manual mode override

- `packages/domain/src/settings.ts`: `mode: "auto" | "summoners-rift" | "aram" | "mayhem"`
  (exported as `ModeOverride`), default `"auto"`.
- `packages/settings/src/file-settings-store.ts`: `mode` validated on load
  (unknown → whole-file defaults, like other bad shapes) and on save
  (present-but-unknown → `"auto"`; absent → keep current).
- `packages/app/src/service.ts`: `resolveMode` from current settings —
  mayhem → `{ isMayhem: true, gameMode: "ARAM" }`, aram → ARAM/not-mayhem,
  summoners-rift → CLASSIC, auto → UNKNOWN.
- `apps/desktop/src/components/SettingsPanel.tsx`: mode `<select>`
  (Auto / Summoner's Rift / ARAM / Mayhem) calling `updateSettings({ mode })`
  immediately. Tests: domain default, store load/save validation, service
  mode mapping across polls, control-app select rendering + change.

## 5. Gold diff → estimated gold

- `packages/domain/src/rules/team-diffs.ts`: per-player estimate =
  Σ owned item prices + creepScore×21 + kills×300 + assists×150, blue − red;
  named constants and an `// estimate:` comment explaining the API has no
  enemy gold. Kill/tower (`TowerKill` + `TurretKilled`)/dragon/baron counting
  unchanged. `TopBar` label is now `est. gold`. `YourStats` is unchanged and
  now shows the real `currentGold` for the local player.
- Tests: team-diffs estimate cases (including a `totalGold`-independence
  check), plus the `build-overlay-state` gold expectations updated to the
  estimated values (960).

## 6. Fixtures / docs cleanup

- `packages/live-client/test/team-diffs-integration.test.ts` rewritten against
  the real fixtures: estimated gold diff −860, kill diff 1, zero objective
  diffs (the capture has no tower/dragon/baron events).
- Deleted `fixtures/sr-allgame.json` and `fixtures/mayhem-allgame.json`;
  committed the real `fixtures/playerlist.json`, `activeplayer.json`,
  `eventdata.json`. No remaining references to the old fixtures/functions in
  code (only historical mentions in `docs/probe-findings.md` /
  `docs/acceptance.md`).
- `docs/probe-findings.md` rewritten: verified status, `allgame` 404,
  absent gameTime/mode/gold/cooldowns, real field paths, observed event
  attribution quirk (`KillerName: "EvoLuci4n"` lacks the riot tag, so it does
  not match `summonerName` `"EvoLuci4n#EUNE"`), Mayhem manual-override only.
  `docs/acceptance.md` re-capture section updated; `scripts/probe-live-data.mjs`
  no longer fetches `allgame`.
- EnemyThreats: no UI change — spells show names with cooldowns always 0.

## Verification

All run after the final fix commit:

- `pnpm test` — 30 files, 150 tests passed.
- `pnpm lint` — clean.
- `pnpm test:cov` — exit 0; gates pass (normalize.ts 100% lines, domain
  rules ~99%, live-client 91.26%, settings 100%, app 100%).
- `tsc --noEmit -p apps/desktop/tsconfig.json` — clean.
- `pnpm --filter @lol/desktop build` — built successfully.

## Files changed

`packages/ports/src/ports.ts`; `packages/live-client/src/{client,normalize,poller}.ts`
and tests (`client`, `normalize`, `poller`, `team-diffs-integration`);
`packages/domain/src/{settings,rules/team-diffs}.ts` + tests;
`packages/settings/src/file-settings-store.ts` + test;
`packages/app/src/service.ts`, `packages/app/test/{fakes,service,build-overlay-state}.test.ts`;
`apps/desktop/src/components/{SettingsPanel,TopBar}.tsx`,
`apps/desktop/test/control-app.test.tsx`; `fixtures/{playerlist,activeplayer,eventdata}.json`
(added), `fixtures/{sr,mayhem}-allgame.json` (deleted);
`docs/{probe-findings,acceptance,rework-report}.md`, `scripts/probe-live-data.mjs`.

## Concerns

- **Local-player gold on fallback**: if `activeplayer` matches no playerlist
  entry, `localPlayer` falls back to `players[0]` with `totalGold: 0` (gold is
  only assigned on a name/riotId match). This is the honest reading of the
  spec but worth a live check.
- **Event attribution**: the real `ChampionKill` `KillerName` omits the riot
  tag, so kills by the local player currently stay unattributed (and team
  kill/objective diffs undercount when `KillerName` uses the bare name). Per
  spec, attribution is by `summonerName` only — a bare-name fallback match
  would recover it, but was not requested.
- **Game clock before any event**: with no events at all, `gameTimeSec` stays
  anchored at 0 until the first event arrives.
- **Augments**: the real capture is not a Mayhem game; whether Mayhem
  captures carry augment data remains unverified.
- The `pollIntervalMs` absent-key save reset quirk was left as-is (parked).
