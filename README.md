# Climbing Gym Tycoon

**Highline** is a 2D isometric climbing gym simulation. This checkpoint is playable solo. The long-term plan is two people running the same gym.

Run the front desk, adjust admission prices and reset problems on six walls. Visitors develop skills, remember projects and return. Try to cover $1,860 in daily expenses while keeping the gym busy.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm ci
npm run dev
```

Open the address printed by Vite. Drag to pan, scroll or pinch to zoom and select a climber or a hold. The bottom bar opens the management panels.

- **Day pass** adjusts what new arrivals pay. High prices reduce demand.
- **Routes** changes a grade and hold colour for $135. An occupied lane finishes its current climb first.
- **Climbers** shows satisfaction, skill, visits and projects.
- **Finances** tracks revenue, costs and the previous seven days. The gym opens at 8 AM, takes the last entries before 9 PM and pays its expenses at 10 PM.
- **Logbook** lists recent activity. The speech button toggles dialogue.

Use Space to pause or resume, 1 / 2 / 4 for speed and 0 to fit the gym. Progress saves to local browser storage on management actions, on leaving the page and every five seconds of play. Reopen the same browser profile and address to resume. Different devices do not share this solo save.

Before opening a pull request, run `npm run check` (types, tests and build).

## Working on it

- [AGENTS.md](AGENTS.md): who owns what, and the rules both AIs follow
- [ROADMAP.md](ROADMAP.md): what to build, and which side builds it
- [docs/DESIGN.md](docs/DESIGN.md): what the game is, and what is still undecided

The entry point is `src/main.ts`. Use the simulation for state changes and the canvas for presentation. Coordinate contract changes with both developers. The project has no external asset server or API key requirement.
