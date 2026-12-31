# Design

## Decided
- **Game:** run a climbing gym: set prices, look after customers, set routes, make a profit.
- **Players:** two, playing co-op. They run one gym together, with shared money, customers and staff, eventually online at the same time.
- **View:** a 2D isometric gym with a fixed viewing angle, zoom and pan.
- **Climbing:** bouldering (slab, vertical, overhang), top rope, lead and autobelay.
- **Characters:** customers are individuals with a skill level, a personality and things to say.

## Working assumptions
Used to build the starter. Change them if you disagree.
- Canvas draws the world and articulated characters. Menus are ordinary HTML on top.
- One real second is one game minute at 1x speed.
- Everything runs in the browser until online play is built.

## Still to decide
- Do both players do everything, or does each have a role, such as manager and route setter?
- When two players are online, who can pause or speed up time?
- Boulders use V0 to V8. Which grades do the roped walls use?
- The first five profiles are beginner, gym bro, comp kid, regular and veteran. Which preferences should make them more distinct?
- The starter uses warm timber, a mountain setting and stylized human figures. Which details should get another art pass?
- Can you lose, and is there a goal?

## How online play is meant to fit
The simulation runs without graphics and always gives the same result from the same state and commands. A server can therefore run the one real game, receive commands from both players and send the state back. Only `src/net/` should need a new session type; the world and UI keep drawing `GameState`.

## Solo checkpoint

- `src/sim/customers.ts` keeps a visit separate from the persistent profile. A visitor reserves a route while approaching it. Furniture detours are computed once per trip in `walking.ts`.
- `src/sim/routes.ts` handles the cost, pending reset and lane revision. `finance.ts` accounts for the daily close and tracks recent events.
- `src/world/layout.ts` defines floor positions and furniture footprints. Keep these aligned with `interior.ts`. `walls.ts` shares projected holds with the character poses in `people.ts`.
- `src/net/saves.ts` versions the JSON snapshot. Keep camera, selection and dialogue visibility local. A change to a persisted shape needs a migration or a new save format.
- The default morning is a deterministic warm-up from opening time. Use `createGame(seed)` for tests that start before the first visitor.
