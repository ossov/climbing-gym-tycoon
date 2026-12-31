# Roadmap

**W** = world and graphics (GPT). **S** = simulation and systems (Claude). Where both are listed, agree on the contract change first.

Checked items have a playable first pass. Roped disciplines still need belaying, rope handling and their own rules.

## Do first
- [x] Contract: routes (id, wall, grade, colour), so the world can draw holds and the simulation can use grades. **W + S**
- [x] Contract: speech bubble text on customers, and a way to show or hide bubbles. **W + S**

## Gym environment
- [x] One predefined gym layout. **W**
- [x] Reception desk. **W**
- [x] Slab wall. **W**
- [x] Vertical wall. **W**
- [x] Overhang wall. **W**
- [x] Resting area. **W**
- [x] Six expansion rooms: floor plan, buying, routes, visitors. **S**
- [x] Hold inventory: 15 hold types to buy and set. **S**
- [ ] Real 3D models for the expansion rooms, replacing the placeholders. **W**
- [ ] Lead climbing. **W** wall and rope, **S** rules
- [ ] Top rope. **W** wall and rope, **S** rules
- [ ] Autobelay. **W** wall and device, **S** rules

## Look and feel
- [x] 3D orbit camera with tilt, zoom, pan and isometric reset. **W**
- [x] Detailed 28 × 20 m 3D gym and full crowd. **W**
- [x] Art style: palette, materials, lighting. **W**
- [x] Holds and routes on the walls. **W**
- [x] Distinct human figures, clothing and hairstyles. **W**
- [x] Walking, climbing, falling and resting animations. **W**
- [x] Day and night lighting. **W**

## Business management
- [x] Starting capital. **S**
- [x] Day-pass pricing. **S**
- [ ] Monthly memberships. **S**
- [ ] Rental shoes. **S**
- [x] Daily operating expenses. **S**
- [x] Revenue and profit dashboard. **S**

## Customer simulation
- [x] Persistent customer identities. **S**
- [x] Five climber archetypes. **S** behaviour, **W** looks
- [x] Individual climbing skill. **S**
- [x] Customer satisfaction. **S**
- [x] Returning customers. **S**
- [x] Climbing skill progression. **S**

## Climbing simulation
- [x] Boulder problems from V0 to V8. **S**
- [ ] Route difficulty and popularity. **S**
- [x] Successful and failed attempts. **S** outcome, **W** animation
- [x] Resting between attempts. **S**
- [x] Basic route resetting. **S** rules, **W** holds change

## Social simulation
- [x] Gym Life v1 with persistent friendships, shared attempts, route queues and regular visiting times. **W + S**
- [x] Contextual dialogue bubbles. **S** text, **W** bubbles
- [x] Dialogue on/off toggle. **S**
- [ ] Customer familiarity with employees. **S**
- [x] First-send celebrations. **S** trigger, **W** effect
- [ ] Climbing-related complaints. **S**

## Game controls
- [x] Pause and resume. **S**
- [x] Time acceleration. **S**
- [x] Day and night business cycle. **S**
- [x] Save and load game. **S**
- [x] Clickable customer profiles. **S** panel, **W** selection highlight

## Later: 2 players online
- [x] Decide how two players share the game: co-op, one gym
- [ ] Online session: both players in one game. **S**
- [ ] Show what the other player is doing. **W + S**
- [ ] Hosting
