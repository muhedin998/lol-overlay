# Live-data probe findings

**Status: UNVERIFIED — synthetic fixtures only.** No game was running at build
time, so no real capture exists yet. `fixtures/sr-allgame.json` and
`fixtures/mayhem-allgame.json` are hand-authored against the known
`liveclientdata` shape. Tasks 4–5 proceed against these; both fixtures and
this document must be re-verified against real captures before Task 12.

## Probe run (no game running)

Command: `node scripts/probe-live-data.mjs fixtures/probe-test`

Observed (exit code 1, no files written):

```
Error: connection refused by https://127.0.0.1:2999/liveclientdata/allgame — no game running.
```

The probe's success path (write + key summary) was separately verified against
a throwaway local HTTPS server on port 2999 serving stub JSON; that stub is not
a game capture and is not committed.

## Endpoints hit by the probe

- `https://127.0.0.1:2999/liveclientdata/allgame` → `<base>.allgame.json`
- `https://127.0.0.1:2999/liveclientdata/playerlist` → `<base>.playerlist.json`
- `https://127.0.0.1:2999/liveclientdata/activeplayer` → `<base>.activeplayer.json`

Self-signed certificate: `rejectUnauthorized: false`. All three are fetched in
order in case `allgame` omits fields. Capture commands (game running):

```bash
node scripts/probe-live-data.mjs fixtures/sr
node scripts/probe-live-data.mjs fixtures/mayhem
# then copy the .allgame.json captures over fixtures/sr-allgame.json / fixtures/mayhem-allgame.json
```

## Field paths the normalizer must use (synthetic, to re-verify)

| Concept | Path | Notes |
| --- | --- | --- |
| Game time (seconds, float) | `gameData.gameTime` | |
| Game mode | `gameData.gameMode` | `"CLASSIC"` (SR), `"ARAM"` (Mayhem) — see below |
| Queue ID | `gameData.queueId` | `420` (SR ranked), `1800` (Mayhem) — see below |
| Map | `gameData.mapName`, `gameData.mapNumber` | SR: `"Summoner's Rift"`, 11; Mayhem: `"Howling Abyss"`, 12 |
| Local player (object) | `localPlayer` | Identify the local player in `playerList` by matching `summonerName` against `localPlayer.summonerName`. The separate `activeplayer` endpoint is captured by the probe in case `allgame.localPlayer` differs or is absent. |
| Player list | `playerList[]` | 10 entries, 5 per team |
| Champion / summoner | `playerList[].championName`, `playerList[].summonerName` | |
| Team | `playerList[].team` | `"ORDER"` → blue, `"CHAOS"` → red (confirm against a real capture; numeric teams would need a different mapping) |
| Level / death state | `playerList[].level`, `playerList[].isDead` | |
| Items | `playerList[].items[]` | `itemID` → `itemId`, plus `displayName`, `price`, `count`, `canUse`. Empty array when no items. |
| Scores | `playerList[].scores` | `kills`, `deaths`, `assists`, `creepScore`, `totalGold` |
| Summoner spells | `playerList[].summonerSpells[]` | `name`, `itemID`, `displayName`; `cooldownExpires` is epoch milliseconds — convert to remaining seconds, clamped at 0 |
| Events | `events.EventList[]` | `EventName`, `EventTime` (seconds); extra keys (`KillerName`, `VictimName`, `LaneType`, `TowerType`, `DragonType`, `Stolen`, …) are ignored by the normalizer |

## gameMode / queueId values (synthetic — assumed)

- Summoner's Rift: `gameMode: "CLASSIC"`, `queueId: 420`.
- ARAM Mayhem: `gameMode: "ARAM"`, `queueId: 1800` (this is the pair Task 4's
  initial `detectMayhem` checks).

## Augment-related fields

A case-insensitive search for `augment` in both synthetic fixtures finds
**nothing** — by construction, since they were hand-authored from the known
shape. This is *not* evidence that real Mayhem captures lack augment keys.
Re-run the search on a real Mayhem capture before concluding; if nothing
appears, the augment panel stays "recommended for you" (Task 9), never
"pick from these three".

## Sample playerList entry (from `fixtures/sr-allgame.json`)

```json
{
  "championName": "Ahri",
  "summonerName": "Muhed",
  "team": "ORDER",
  "level": 9,
  "isDead": false,
  "items": [
    { "displayName": "Zhonya's Hourglass", "count": 1, "itemID": 3152, "price": 3250, "canUse": true },
    { "displayName": "Mejai's Soulstealer", "count": 1, "itemID": 6631, "price": 3000, "canUse": true }
  ],
  "scores": { "kills": 4, "deaths": 2, "assists": 6, "creepScore": 112, "totalGold": 7800 },
  "summonerSpells": [
    { "name": "SummonerFlash", "itemID": 1, "displayName": "Flash", "cooldownExpires": 1764000012000 },
    { "name": "SummonerDot", "itemID": 6, "displayName": "Ignite", "cooldownExpires": 1764000000000 }
  ]
}
```

## Re-verify checklist (real games, before Task 12)

- [ ] `gameData.gameTime` / `gameMode` / `queueId` paths and actual SR vs Mayhem values.
- [ ] Team encoding: `"ORDER"`/`"CHAOS"` strings vs numeric values; map to blue/red accordingly.
- [ ] `localPlayer` presence and shape in `allgame` vs the `activeplayer` endpoint; how to match the local player in `playerList`.
- [ ] `items[].itemID`, `scores.*`, `summonerSpells[].cooldownExpires` (epoch ms, including the "ready" value) field names and types.
- [ ] `events.EventList` shape and `EventName`/`EventTime` names.
- [ ] Any key containing `augment` (case-insensitive) anywhere in a Mayhem capture.
- [ ] Extra top-level sections in real captures (e.g. `allPlayers`, `gameData.teams`) and whether the normalizer should ignore them.
- [ ] Replace both synthetic fixtures with real `.allgame.json` captures; re-run `pnpm test`; flip this document's status to verified.
