# Design

## Decided
- **Game:** run a climbing gym: set prices, look after customers, set routes, make a profit.
- **Players:** two, playing co-op. They run one gym together, with shared money, customers and staff, eventually online at the same time.
- **View:** a real 3D gym, seen from above at a fixed isometric angle. Zoom in and out, and move around.
- **Climbing:** bouldering (slab, vertical, overhang), top rope, lead and autobelay.
- **Characters:** customers are individuals with a skill level, a personality and things to say.

## Working assumptions
Used to build the starter. Change them if you disagree.
- Three.js draws the world. Menus are ordinary HTML on top of it.
- One real second is one game minute at 1x speed.
- Everything runs in the browser until online play is built.

## Still to decide
- Do both players do everything, or does each have a role, such as manager and route setter?
- When two players are online, who can pause or speed up time?
- Boulders use V0 to V8. Which grades do the roped walls use?
- Who are the five climber archetypes?
- What is the art style?
- Can you lose, and is there a goal?

## How online play is meant to fit
The simulation runs without graphics and always gives the same result from the same state and commands. A server can therefore run the one real game, receive commands from both players and send the state back. Only `src/net/` should need a new session type; the world and UI keep drawing `GameState`.
