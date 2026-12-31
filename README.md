# Climbing Gym Tycoon

A 2-player co-op climbing gym tycoon for the browser: a 3D gym seen from an isometric bird's-eye view.

This is an early starter. Visitors arrive, pay, climb, rest and leave in a grey-box gym. It is single-player for now.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run dev
```

Open the address it prints. Drag to move, scroll to zoom, and click a person to see what they are doing.

Before opening a pull request, run `npm run check` (types, tests and build).

## Working on it

- [AGENTS.md](AGENTS.md): who owns what, and the rules both AIs follow
- [ROADMAP.md](ROADMAP.md): what to build, and which side builds it
- [docs/DESIGN.md](docs/DESIGN.md): what the game is, and what is still undecided

Most AI coding tools read `AGENTS.md` by themselves. If yours doesn't, start with: "Read AGENTS.md, docs/DESIGN.md and ROADMAP.md. I'm on the world and graphics side."
