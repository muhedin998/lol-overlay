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

## Real-fixture re-capture (replaces Task 3 synthetic fixtures)

The current `fixtures/sr-allgame.json` and `fixtures/mayhem-allgame.json`
are hand-authored synthetic fixtures (see `docs/probe-findings.md`,
status UNVERIFIED). Before trusting them, capture real ones:

```bash
# Game running (once in SR, once in Mayhem):
node scripts/probe-live-data.mjs fixtures/sr
node scripts/probe-live-data.mjs fixtures/mayhem
# Copy the .allgame.json captures over fixtures/sr-allgame.json and
# fixtures/mayhem-allgame.json (PowerShell, on Windows):
Copy-Item fixtures\sr.allgame.json fixtures\sr-allgame.json
Copy-Item fixtures\mayhem.allgame.json fixtures\mayhem-allgame.json
pnpm test
```

Then work through the re-verify checklist in `docs/probe-findings.md`
(gameMode/queueId values, team encoding, localPlayer shape, item/score/
spell fields, event shape, any `augment` key in a Mayhem capture) and
flip that document's status to verified.
