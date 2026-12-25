# Live-data probe findings

**Status: VERIFIED against a real live capture (patch Dec 2026).**
`fixtures/playerlist.json`, `fixtures/activeplayer.json`, and
`fixtures/eventdata.json` are real captures from a running game (Summoner's
Rift / custom, 7 players: 2 ORDER, 5 CHAOS). The synthetic
`fixtures/sr-allgame.json` / `fixtures/mayhem-allgame.json` have been deleted.
Mayhem detection is **not** verified from a capture — there is no mode signal
in the API at all, so Mayhem is only selectable via the manual mode override
in settings.

## Endpoints (verified)

`GET https://127.0.0.1:2999/liveclientdata/allgame` → **404** (gone).
Use these three instead:

- `playerlist` → `fixtures/playerlist.json` (array of players)
- `activeplayer` → `fixtures/activeplayer.json` (the local player)
- `eventdata` → `fixtures/eventdata.json` (`{ Events: [...] }`)

Self-signed certificate: `rejectUnauthorized: false` on loopback only.
Capture (game running):

```bash
node scripts/probe-live-data.mjs fixtures/real
```

## What the real API does NOT expose

- No `gameTime` anywhere. The poller anchors the clock on the max
  `EventTime` seen and extrapolates with wall time.
- No `gameMode` / `queueId` / map info anywhere. Mode comes from the manual
  override (`settings.mode`): `auto` → `UNKNOWN`, `summoners-rift` →
  `CLASSIC`, `aram`/`mayhem` → `ARAM` (`isMayhem` only for `mayhem`).
- No enemy gold: `scores` has no `totalGold`. Only the local player has a
  gold figure, `activeplayer.currentGold`. Team gold diff is an estimate
  (item prices + CS/kill/assist values — see `team-diffs.ts`).
- No summoner-spell cooldowns anywhere. `summonerSpells` is an object of
  `{ summonerSpellOne, summonerSpellTwo }`, each with only `displayName`
  (plus raw keys). Cooldowns are always reported as 0.

## Field paths (verified)

| Concept | Path | Notes |
| --- | --- | --- |
| Player list | `playerlist[]` | 7 entries in the capture (custom game) |
| Champion / summoner | `playerlist[].championName`, `playerlist[].summonerName` | `summonerName` includes the riot tag, e.g. `"EvoLuci4n#EUNE"` |
| Team | `playerlist[].team` | `"ORDER"` → blue, `"CHAOS"` → red |
| Level / death state | `playerlist[].level`, `playerlist[].isDead` | |
| Items | `playerlist[].items[]` | `itemID` → `itemId`, `displayName`, `price` (may be absent → 0). Also `count`, `slot`, `canUse` (unused) |
| Scores | `playerlist[].scores` | `kills`, `deaths`, `assists`, `creepScore`, `wardScore`. **No `totalGold`** |
| Summoner spells | `playerlist[].summonerSpells.summonerSpellOne` / `.summonerSpellTwo` | `displayName` only; no cooldowns. Mapped to `"1"` / `"2"` entries with `cooldownRemainingSec: 0` |
| Local player | `activeplayer` | Identify the local player in `playerlist` by matching `activeplayer.summonerName`, falling back to `activeplayer.riotId`. Fall back to `players[0]` if no match |
| Local gold | `activeplayer.currentGold` | Only the local player's `scores.totalGold`; 0 for everyone else |
| Events | `eventdata.Events[]` | `EventName`, `EventTime` (seconds). `KillerName` / `VictimName` / `Assisters` / `Recipient` may appear. Team/champion are derived from a `KillerName` match against `playerlist[].summonerName`; `Recipient` (e.g. `FirstBlood`) is not used for attribution |

Observed event names in the capture: `GameStart`, `MinionsSpawning`,
`ChampionKill` (with `KillerName: "EvoLuci4n"` — note: no riot tag, so it
does **not** match the `summonerName` `"EvoLuci4n#EUNE"` and is left
unattributed), `FirstBlood` (with `Recipient` only).

## Sample playerlist entry (from `fixtures/playerlist.json`)

```json
{
  "championName": "Riven",
  "summonerName": "EvoLuci4n#EUNE",
  "team": "ORDER",
  "level": 4,
  "isDead": false,
  "items": [
    { "displayName": "Doran's Blade", "itemID": 1055, "price": 450, "slot": 0 },
    { "displayName": "Stealth Ward", "itemID": 3340, "price": 0, "slot": 6 }
  ],
  "scores": { "kills": 1, "deaths": 0, "assists": 0, "creepScore": 10, "wardScore": 0.0 },
  "summonerSpells": {
    "summonerSpellOne": { "displayName": "Ignite" },
    "summonerSpellTwo": { "displayName": "Flash" }
  }
}
```

## Augment-related fields

A case-insensitive search for `augment` in the real capture finds nothing.
This capture is not a Mayhem game, so it is still not evidence that Mayhem
captures lack augment keys. The augment panel stays "recommended for you",
never "pick from these three", until a real Mayhem capture proves otherwise.
