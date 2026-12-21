# League Night

A pinball league in a deck of cards.

- **Stable** (what friends play): https://samwest7.github.io/League_Night/ — built from `main`, a single `index.html`.
- **Preview** of the rebuild: https://samwest7.github.io/League_Night/next/ — built from `next`.

## The `next` branch (modular rebuild)

```
src/engine/game.js   rules, machines, bots. No DOM: runs in browsers, Node and (soon) the game server
src/ui/app.js        screens, input, effects, online play (PeerJS for now)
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
