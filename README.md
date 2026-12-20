# League Night

A pinball league card game for 1–4 players, built as a single web page for phones.

**Play:** https://samwest7.github.io/League_Night/

- **Play vs bots**: 1–3 bot opponents.
- **Pass & play**: friends share one phone; hands stay hidden between turns.
- **Play online**: everyone on their own phone. The host taps *Play online → Host a game* and shares the invite link (`…/#join=CODE`). Friends open it, type a name and join. No accounts needed.

## How online play works

The host's phone runs the game (including the bots). Other phones send their moves to it and receive the table back. Phones connect directly using [PeerJS](https://peerjs.com); its free public server only introduces them. If a player drops out mid-turn, a bot covers for them after 30 seconds, and they get their seat back by rejoining with the same code (same phone, or the same name on another one).

Some strict networks (certain work or school Wi-Fi) block direct phone-to-phone connections. Switching to mobile data usually fixes it.

## Development

Everything lives in `index.html` (styles, rules engine, bots, UI and networking). Pushing to `main` runs `scripts/check.mjs` (the inline script must parse) and then deploys to GitHub Pages via `.github/workflows/deploy.yml`. Pull requests run the check only.

```sh
node scripts/check.mjs   # same check CI runs
npx serve .              # or any static server, then open http://localhost:3000
```
