# Roadmap

**W** = world and graphics (GPT). **S** = simulation and systems (Claude). Where both are listed, agree on the contract change first.

"Started" means the starter has a basic version that still needs real work.

## Do first
- [ ] Contract: routes (id, wall, grade, colour), so the world can draw holds and the simulation can use grades. **W + S**
- [ ] Contract: speech bubble text on customers, and a way to show or hide bubbles. **W + S**

## Gym environment
- [ ] One predefined gym layout. **W**, started
- [ ] Reception desk. **W**, started
- [ ] Slab wall. **W**, started
- [ ] Vertical wall. **W**, started
- [ ] Overhang wall. **W**, started
- [ ] Resting area. **W**, started
- [ ] Lead climbing. **W** wall and rope, **S** rules
- [ ] Top rope. **W** wall and rope, **S** rules
- [ ] Autobelay. **W** wall and device, **S** rules

## Look and feel
- [ ] Isometric camera with zoom and pan. **W**, started
- [ ] Art style: palette, materials, lighting. **W**
- [ ] Holds and routes on the walls. **W**
- [ ] Climber models that can be told apart. **W**
- [ ] Walking, climbing, falling and resting animations. **W**
- [ ] Day and night lighting. **W**

## Business management
- [ ] Starting capital. **S**, started
- [ ] Day-pass pricing. **S**, started
- [ ] Monthly memberships. **S**
- [ ] Rental shoes. **S**
- [ ] Daily operating expenses. **S**
- [ ] Revenue and profit dashboard. **S**

## Customer simulation
- [ ] Persistent customer identities. **S**
- [ ] Five climber archetypes. **S** behaviour, **W** looks
- [ ] Individual climbing skill. **S**
- [ ] Customer satisfaction. **S**
- [ ] Returning customers. **S**
- [ ] Climbing skill progression. **S**

## Climbing simulation
- [ ] Boulder problems from V0 to V8. **S**
- [ ] Route difficulty and popularity. **S**
- [ ] Successful and failed attempts. **S** outcome, **W** animation
- [ ] Resting between attempts. **S**, started
- [ ] Basic route resetting. **S** rules, **W** holds change

## Social simulation
- [ ] Contextual dialogue bubbles. **S** text, **W** bubbles
- [ ] Dialogue on/off toggle. **S**
- [ ] Customer familiarity with employees. **S**
- [ ] First-send celebrations. **S** trigger, **W** effect
- [ ] Climbing-related complaints. **S**

## Game controls
- [ ] Pause and resume. **S**, started
- [ ] Time acceleration. **S**, started
- [ ] Day and night business cycle. **S**, started
- [ ] Save and load game. **S**
- [ ] Clickable customer profiles. **S** panel, **W** selection highlight; started

## Later: 2 players online
- [ ] Decide how two players share the game (see `docs/DESIGN.md`)
- [ ] Online session: both players in one game. **S**
- [ ] Show what the other player is doing. **W + S**
- [ ] Hosting
