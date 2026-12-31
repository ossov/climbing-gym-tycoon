# Design

## Decided
- **Game:** run a climbing gym: set prices, look after customers, set routes, make a profit.
- **Players:** two, playing co-op. They run one gym together, with shared money, customers and staff, eventually online at the same time.
- **View:** a 3D gym with a full orbit, adjustable tilt, zoom and pan. Recenter returns to the original isometric angle.
- **Climbing:** bouldering (slab, vertical, overhang), top rope, lead and autobelay.
- **Characters:** customers are individuals with a skill level, a personality and things to say.

## Working assumptions
Used to build the starter. Change them if you disagree.
- Three.js draws the gym, climbers and surrounding valley as 3D geometry. An orthographic camera keeps distances legible. Speech and grade labels face the player. The HTML menus retain their Canvas portraits.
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
- `src/world/layout.ts` defines floor positions and furniture footprints in metres. The 3D scene uses the same X and Z coordinates with Y up. Wall geometry and routes live in `src/world/orbit/wall.ts`.
- `src/net/saves.ts` versions the JSON snapshot. Keep camera, selection and dialogue visibility local. A change to a persisted shape needs a migration or a new save format.
- The default morning is a deterministic warm-up from opening time. Use `createGame(seed)` for tests that start before the first visitor.

## Camera review

Drag with the left mouse button or one finger to orbit and tilt. Right-drag or slide two fingers to pan. Scroll or pinch to zoom around the pointer. Use **Fit gym to view** or **0** to recenter. The side of the building nearest the camera cuts away. Click a visible hold, a grade or the marked climber to inspect it.

This first checkpoint draws one visitor from the live simulation. The dashboard still counts everyone. Selecting a different current visitor in the directory changes the model on display. The detailed environment and crowd pass follows camera approval.
