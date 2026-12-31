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

## Expansion rooms

Every game has the same six rooms, in the same places, at the same starting prices. Players choose the order. The training room needs the competition wing first.

| Room | Price | Routes | Attracts |
| --- | --- | --- | --- |
| Kids' corner | $6,000 | 3 | Beginners |
| Café | $8,000 | 0, sells food and drinks | Regulars |
| Boulder garden | $18,000 | 16: a round island, big overhangs and long slabs | Regulars |
| Training room | $15,000 | 0, 12 training stations | Gym bros |
| Rope tower | $20,000 | 6 | Veterans |
| Competition wing | $30,000 | 4 | Comp kids |

- `src/world/rooms.ts` is the floor plan: outlines, doorways, walls, furniture footprints and where people stand. `GYM_LAYOUT.rooms` always holds all six; `GameState.rooms` says which are open. Outlines must stay convex, and each room has one doorway.
- `src/sim/rooms.ts` holds prices, running costs, routes and effects. Each room raises the visitor limit, arrivals, daily cost and the most people will pay for a day pass. Prices are first guesses to tune.
- `src/world/orbit/rooms.ts` draws plain placeholder rooms, to be replaced with real models.
- The training room has hangboards, pull-up bars, squat racks, dumbbells and benches instead of climbing walls. Visitors sometimes train instead of climbing, gym bros most of all. A session makes them stronger and counts as one climb of their visit. `src/world/orbit/training.ts` models the equipment and `train` in `pose.ts` moves the people.
- Redesigning a room is safe for saves: `upgradeRooms` in `saves.ts` keeps routes whose id and name still match, adds the new ones, and sends climbers on lost routes home.
- The boulder garden and competition walls are folded surfaces modelled on photos of real gyms. `src/world/rooms.ts` lists each run's fold lines, angles and colours, `src/world/folds.ts` joins them, and `src/world/orbit/folded.ts` draws them. Competition walls also use `style: 'comp'`: pale grey, a coloured band on top, large volumes and round macros.
- `WallZone.turn` sets a wall at any angle. Main hall walls still use `facing`.
- Moving a wall, lane or doorway changes gameplay and can break saves, so agree on it first. `tests/rooms.test.ts` checks the plan.

**Holds:** `src/shared/holds.ts` is the inventory of every hold type. To add one, add an entry: its parts draw both the 3D hold and the menu picture, and the shop, route setting and saves pick it up. The gym owns sets, and one set covers one route. Players buy sets from Routes, then Hold inventory. Each hold suits a range of grades and one kind of climber, which sways who chooses the route.

**Ropes:** one rope per lane. Autobelays and top ropes shorten as the climber goes up. A leader trails the rope from the floor.

## 3D view

Drag with the left mouse button or one finger to orbit and tilt. Right-drag or slide two fingers to pan. Scroll or pinch to zoom around the pointer. Click a room to centre the view on it and orbit around it; click again inside it, or in the main hall, to centre on that exact spot. Use **Fit gym to view** or **0** to recenter. Hover over a hold to see its grade. **Settings → Route grades** offers **Hover** (default), **Always** and **Off**. This is a per-device preference. Route menus always include grades. Click or tap a hold, a visible wall grade or a visitor to inspect it. Clicking furniture identifies the item in the scene.

**Walls always stay visible.** When a wall is between the camera and the interior, fade it to about 25% opacity like tinted glass. Once a wall is fully solid again it hides the people and labels behind it, such as in the next room. Ease both ways over a quarter of a second of real time, even while paused. Apply the same fade to window walls, beams, frames, painted panels, volumes, holds, ropes, signs and lights. Glass retains its underlying tint. Keep climbers solid, including those on a fading wall. A faded wall must let clicks through to people and furniture. Never hide a wall or replace it with stand-in geometry.

The 28 × 20 m Highline gym uses metres on the XZ plane. Its six banks carry twelve routes. The default angle preserves the timber floor, painted panels, alpine scenery and colours of the earlier isometric design. Daylight and lamps follow the simulation clock. The mountain valley uses a separate perspective camera that tracks the room's orbit and tilt.

The renderer draws every current visitor. The simulation decides when people arrive and leave. The 3D figures and menu portraits share the same seeded appearance. The figures share instanced geometry. Each climbing pose uses the actual holds on its assigned lane. A pending reset leaves the current holds in place until the lane is free. Grades, speech and selection marks project onto the screen after the camera moves.

When loading a legacy 24 × 18 m save, `fitVisitors` in `src/world/restore.ts` reassigns obsolete destinations and discards old paths before the session starts. The save format, profiles, money, clock and routes stay the same.

## Gym Life

Each visitor has a persistent profile and a current visit. The profile keeps personality, climbing skills, route history, personal bests and six recent memories. The visit holds today's goal, the next activity, fatigue and thirst. Profiles from older saves acquire these fields when needed. Opening a profile never changes the simulation.

`src/sim/gymLife/decisions.ts` weighs routes, rest spots and nearby climbers at activity changes. The customer system reserves the chosen spot before the next visitor chooses. A public queue takes priority over a friend waiting to climb. A second session on the same day uses the existing day pass.

Route history belongs to one setting. Its best reach estimates how far through the move sequence someone got. A reset clears that sequence after the lane empties, while old memories retain their original grades. The 3D view uses the simulated reach and break activity. It never rolls a second outcome.

Shared attempts and conversations build relationships across visits. Topics check who was there, which route they tried and whether the setting still exists. A break conversation needs enough time for every speaker. It ends if someone moves away or gets busy.

### Climbing crews

Open **Climbers → Crews** to find groups, their weekly plans and their shared projects. A new gym starts without crews. The simulation forms a trio when all three visitors know one another, two pairs have interacted on separate days and someone has watched a climb. Two of those connections must be active during the current visits. An existing crew can welcome up to two more climbers through repeat friendships with two members.

Each person belongs to at most one crew. The first session sets a weekly meeting time based on the three real arrival times. Flexible visitors may come back around that time or miss a week. Personal routines, admission rules, available seats and public queues still apply. Crew preferences give a small boost to sharing a wall, taking breaks together or trying a project. A project tracks one route setting and keeps each member’s attempts and sends separate.

The simulation counts at most one group session per day, with at least three members interacting during overlapping visits. Pair encounters keep individual connections active. After three weeks without crew contact a member can drift away. Groups with fewer than three people or over four weeks without a group session dissolve. Friendships survive. The optional crew records and meeting-day counts live in the existing save. Older saves start with the latest known meeting for each pair.
