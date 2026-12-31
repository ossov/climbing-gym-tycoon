# Instructions for AI coding agents

Climbing Gym Tycoon is a 2-player co-op browser game with an isometric view of a 3D gym. Two people build it, each with their own AI. Read `docs/DESIGN.md` before designing anything and `ROADMAP.md` before picking work.

## Who owns what

| Side | Owns |
| --- | --- |
| **World and graphics (GPT)** | `src/world/`, `public/assets/`, `tests/layout.test.ts`: gym layout, walls, props, characters, animation, lighting, camera, how speech bubbles look |
| **Simulation and systems (Claude)** | `src/sim/`, `src/ui/`, `src/net/`, other tests: business, customers, climbing logic, dialogue text, menus and dashboard, save/load, 2-player |
| **Shared** | `src/shared/contract.ts`, `src/main.ts`, `docs/`, `ROADMAP.md`, config files |

Stay in your side's folders. If you need something from the other side, tell your human what to ask for; don't write it yourself. In particular, **Claude does not make or restyle the world or graphics**. What is in `src/world/` now is a grey-box placeholder for GPT to replace.

## How the pieces connect

- The world supplies `GYM_LAYOUT`. The simulation reads it to know where people can go.
- The simulation is the only thing that changes `GameState`. The world and UI only draw it.
- Players change the game only by sending a `Command`. That is what will make online play possible.
- `src/shared/contract.ts` defines all of these. Change it in a small PR of its own, and have both humans agree before merging.

## Rules

- The simulation must be deterministic: use `src/sim/random.ts` and `state.tick`, never `Math.random()` or the system clock.
- `GameState` must stay plain JSON: no classes, Maps, functions or Three.js objects.
- Put balance numbers in `src/sim/balance.ts`.
- `src/world/` imports nothing from `src/sim/`, `src/ui/` or `src/net/`.
- Only add art we have the right to use. Record its source and licence in `public/assets/CREDITS.md`.
- Ask your human before adding a dependency.

`tests/boundaries.test.ts` enforces the import and determinism rules. Fix the code, not the test.

## Workflow

Commit, push and update your pull request **without waiting to be asked**, so the other person can always get and test your latest work.

1. Update `main`, then branch: `world/<task>` or `sim/<task>`. Never commit or push straight to `main`.
2. After each working piece, run `npm run check` and look at the game with `npm run dev`. Then commit and push to your branch.
3. Open a draft PR on the first push to claim the task. Keep it to one roadmap item where you can, and tick that item in `ROADMAP.md` in the same PR.
4. Before ending a session, push unfinished work too. Keep the PR a draft and say in it what is missing or broken.
5. When the work is done and the checks pass, mark the PR ready and say in it how to try the change.
6. **Do not merge.** The other person tries it first, then a human merges.

Before each commit, look at what is in it. Commit only your own task's files, and never passwords, keys or `.env` files. Never force-push or push to the other side's branch.

To test the other side's work, run `gh pr checkout <number>`, `npm install` and `npm run dev`. Commit and push your own work first.
