# LoL Overlay

A glance-only, automatically-appearing overlay for League of Legends.
It polls the local live-client API while a game runs and shows live team
state, your build/next-item recommendation, objectives, enemy threats,
and (in ARAM Mayhem) augment recommendations. No interaction with the
game client, no account data, no API key.

## Prerequisites

- Node.js 20+
- pnpm 9
- League of Legends on Windows (the overlay reads the local
  `liveclientdata` endpoint on `127.0.0.1:2999`, which only exists
  while a game is running)

## Development

```bash
pnpm install
pnpm --filter @lol/desktop dev
```

Other checks: `pnpm test`, `pnpm lint`, `pnpm test:cov` (coverage gates:
domain ≥ 90% lines, normalizers ≥ 85%, infrastructure ≥ 70%).

## Windows build

Build on the Windows host (cross-building from WSL fails at the NSIS
step without wine — see `docs/acceptance.md`):

```powershell
# Copy this repo to C:\dev\lol-overlay, then:
pnpm install
pnpm --filter @lol/desktop dist:win
# Installer: apps\desktop\release\LoL Overlay Setup 0.0.0.exe
# (electron-builder, NSIS target, appId lol.overlay)
```

## Hotkey

`F9` toggles (force-hides / re-shows) the overlay.

## Data sources

- **Local live-client API** (`https://127.0.0.1:2999/liveclientdata/...`,
  self-signed cert, local only) — live game state.
- **Data Dragon** (Riot's public static-data CDN) — champion/item data.
  No Riot API key is used anywhere.

## Scope limits

- No Arena support.
- No Riot API key; no account, ranked history, or match-history data.
- Synthetic fixtures only so far — real-game captures and manual
  acceptance are pending; see `docs/acceptance.md` and
  `docs/probe-findings.md` (both marked UNVERIFIED).
