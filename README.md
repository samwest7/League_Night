# League Night

A pinball league in a deck of cards.

- The old address https://samwest7.github.io/League_Night/ forwards there (see redirect/).
- **Live**: https://flippergames.ca/league-night/ (Cloudflare) — the game server lives on the same Worker.

## Layout

```
src/engine/game.ts   rules, machines, bots (TypeScript, no DOM): runs in browsers, Node and the game server
src/engine/types.ts  shapes of a game: cards, objectives, machines, players, state
server/              Cloudflare Worker + Durable Object rooms (game server), serves site/ and the game
src/ui/app.js        start of the screens: loads the screen files in the old order, install prompt, test hook
src/ui/state.js      settings, saved data, shared ui / NET state, sounds, small helpers
src/ui/version.js    APP_V (bump it here)
src/ui/table/        the game table: board tiles, render, notices and card flights, input, first-ball coach
src/ui/menus/        home, Tonight, start a night, Machines and flyers, party, What's new (changes.js)
src/ui/net/          online play: connection (transport.js) and sending turns (play.js)
src/ui/*.js          pop-ups, results, challenges, share, account, presence, editor; social/ and tour/
src/main.js          entry
index.html           markup + styles; Vite inlines everything into dist/index.html
test/                node --test; plays full bot nights through the engine
```

```
npm install
npm run dev      # local dev server
npm test         # engine tests
npm run build    # dist/index.html (single self-contained file)
```

Coming next on this branch: TypeScript for the engine, a Cloudflare game server (one Durable Object per room, server-side bots, hidden hands), and an installable PWA.
