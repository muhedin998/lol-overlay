# Manual acceptance checklist

**Status: UNRUN.** This checklist has not been executed in this environment:
no display, no Windows host run, and no League of Legends game running.
Every box below is unchecked until a human runs it on the Windows host
against a real game. Nothing here should be treated as verified until then.

## Preconditions

- [ ] Windows host with League of Legends installed and a playable account.
- [ ] Installer built on Windows (see "Build the Windows package" below);
      installed and launched.
- [ ] Overlay starts and the control window opens.

## Build the Windows package

Cross-building from WSL fails at the NSIS step (`spawn wine ENOENT` — no
wine in this environment; the renderer/electron build and `win-unpacked`
packaging succeed). Build on the Windows host instead:

```powershell
# PowerShell on the Windows host
# 1. Copy this repo to C:\dev\lol-overlay
# 2. In C:\dev\lol-overlay:
pnpm install
pnpm --filter @lol/desktop dist:win
# Expected: exit 0, installer under apps\desktop\release\
# (e.g. "LoL Overlay Setup 0.0.0.exe", NSIS target, appId lol.overlay)
```

## In-game acceptance (real game, Summoner's Rift first)

- [ ] Overlay appears automatically when a Summoner's Rift game starts
      (no manual launch needed).
- [ ] Overlay hides when the game exits / returns to client.
- [ ] Click-through verified: clicks pass through the overlay and land in
      the game (e.g. clicking an overlay panel still attacks/moves).
- [ ] Top bar updates live (game time, scores, gold).
- [ ] Team items update live as teammates buy items.
- [ ] Next-item recommendation changes after buying an item.
- [ ] Control window toggles hide/show individual panels.
- [ ] `F9` force-hides (and re-shows) the overlay.
- [ ] Settings (panel visibility, opacity) persist across an app restart.

## Mode-specific acceptance

- [ ] Mayhem (ARAM) game shows the augment panel.
- [ ] Summoner's Rift game does NOT show the augment panel.

## Real-fixture verification (done)

`fixtures/playerlist.json`, `fixtures/activeplayer.json`, and
`fixtures/eventdata.json` are real captures from a running game (see
`docs/probe-findings.md`). The synthetic `sr-allgame.json` /
`mayhem-allgame.json` fixtures were deleted: `allgame` returns 404 on
current patches, and the API exposes no `gameTime`, `gameMode`, enemy gold,
or spell cooldowns. Mayhem detection is manual-override only.

To re-capture with a game running:

```bash
node scripts/probe-live-data.mjs fixtures/real
pnpm test
```
