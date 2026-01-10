# ZOMBIETIME Architecture

## Overview
ZOMBIETIME is a 2D top-down zombie infection game built with Phaser.js 3 and Matter.js physics. The architecture uses a modular entity-manager pattern with deterministic simulation for replay mechanics.

## Directory Structure

```
zombietime-prototype/
|-- index.html                 # Vite entry point
|-- package.json              # Dependencies (Phaser, Matter.js, seedrandom)
|-- vite.config.js            # Vite bundler configuration
`-- src/
    |-- main.js               # Game initialization (Step 4)
    |-- constants.js          # All tunable game parameters
    |-- scenes/
    |   `-- GameScene.js      # Main Phaser scene (Step 5+)
    |-- entities/
    |   |-- Entity.js         # Base entity class for shared sprite handling
    |   |-- Zombie.js         # Player-controlled zombie
    |   |-- Human.js          # NPC humans (6 types)
    |   |-- Corpse.js         # Dead human (reanimatable)
    |   |-- Bullet.js         # Projectile
    |   `-- Fire.js           # Molotov fire area
    |-- managers/
    |   |-- EntityManager.js  # Manages all game entities
    |   |-- InputHandler.js   # Mouse/keyboard input
    |   |-- SimulationManager.js  # Time rewind & snapshots
    |   `-- MapManager.js     # Procedural generation & fog
    `-- assets/               # Game assets (sprites, audio)
|-- assets/                   # Raw art used by scripts (zombie, cop)
|-- scripts/                  # Asset preprocessing scripts (spritesheets)
```

## Recent Implementation Notes (Steps 6-14)
- `src/entities/Entity.js`: Base entity builds placeholder textures and supports Matter circle bodies with collision filters; can sync positions from physics bodies for authoritative movement.
- `src/entities/Zombie.js`: Player zombie movement uses forward motion, mouse-driven rotation, and a run burst that accelerates to max then immediately decelerates back to walk speed, with cooldown; movement now comes from Matter bodies, while sprite facing is driven by frame selection (no sprite rotation).
- `src/entities/Human.js`: NPCs implement patrol movement, flee/combat AI by type, bite tracking, and weapon handling (melee/ranged). Humans now move via Matter bodies and stop while reloading or being bitten.
- `src/entities/Corpse.js`: Corpse entity extends Entity with static Matter sensor bodies and tracks `createdAt`/`humanType` for reanimation ordering.
- `src/managers/InputHandler.js`: Tracks mouse world position via the camera, button state, and keyboard state; exposes `getMouseAngle` and `isRunning`, with throttled input logging.
- `src/entities/Bullet.js`: Bullet movement, trails, and building-only collision handled via Matter bodies and collision events.
- `src/managers/EntityManager.js`: Stores zombies, humans, corpses, and bullets; assigns the first zombie as `playerZombie`, updates entities each frame, and handles bite/bullet collision checks.
- `src/scenes/GameScene.js`: Uses WORLD_WIDTH/WORLD_HEIGHT for bounds, creates a repeating floor tile for visual movement, initializes managers, spawns a player zombie plus sample humans, and includes a debug key to kill a human for corpse validation.
- `src/scenes/GameScene.js`: Preloads zombie/cop spritesheets and the cop corpse sprite for frame-based rendering.
- `src/constants.js`: Adds bite and combat tuning (bite range, bullet/melee damage) alongside world sizing and run speed/accel/decel/cooldown tuning.
- `src/constants.js`: Defines `ZOMBIE_SPRITE_SIZE` and `HUMAN_SPRITE_SIZE` for consistent in-world sprite sizing.
- `src/managers/SimulationManager.js`: Drives fixed-step simulation ticks with an accumulator and renders via interpolation.
- `src/managers/EntityManager.js`: Splits entity updates into simulation and render phases; syncs Matter bodies before render.
- `src/entities/Entity.js`: Tracks previous sim state and interpolates render state each frame.
- `src/scenes/GameScene.js`: Disables Matter auto-update and aligns Matter base delta to FIXED_STEP_HZ.

## Core Classes

### Initialization Files

#### src/main.js
**Purpose**: Game entry point and Phaser initialization
**Status**: Implemented (Step 4)
**Responsibilities**:
- Load CONSTANTS from constants.js
- Create Phaser game configuration object with:
  - Canvas dimensions (800x600)
  - Matter.js physics engine
  - GameScene as main scene
  - Pixel art rendering mode
- Instantiate Phaser.Game
- Provide console logging for validation

**Key Code**:
- Imports CONSTANTS and GameScene
- Validates constants load by logging key values
- Configures Matter.js with `enableSleeping: false` and `gravity: { y: 0 }` for top-down gameplay
- Sets `pixelArt: true` for crisp visuals

**When Modified**: Only change when updating Phaser configuration, physics settings, or game-wide initialization logic

---

### Scene Classes

#### src/scenes/GameScene.js
**Purpose**: Main Phaser scene managing game world, camera, and entity lifecycle
**Status**: Implemented (Step 5)
**Responsibilities**:
- Implement Phaser scene lifecycle (preload, create, update)
- Manage Matter.js world setup and bounds
- Coordinate all manager initialization (Steps 6-20)
- Handle game loop (input -> update -> collision -> render)
- Provide debug keybinds for development
- Load spritesheets for zombies and cops plus the cop corpse image

**Key Methods**:
- `constructor()` - Initialize manager references
- `preload()` - Load spritesheets for zombie/cop and corpse image
- `create()` - Initialize world, background, camera, managers, and seed test entities for validation
- `update(time, deltaTime)` - Main game loop (will call manager.update() in future steps)
- `setupDebugKeybinds()` - Development helper functions (D=debug, L=log, K=kill nearest human)

**Manager Integration Points** (commented for future implementation):
- `this.entityManager` - Will manage all entities (Step 8)
- `this.inputHandler` - Will handle player input (Step 6)
- `this.simulationManager` - Will manage snapshots and rewinding (Step 15)
- `this.mapManager` - Will generate map and manage fog (Step 19)

**When Modified**: Update when adding new managers, changing game loop structure, or adjusting camera behavior

---

### Entity Classes (src/entities/)

#### Zombie.js
**Purpose**: Represents a player-controlled zombie
**Status**: Implemented (Steps 8, 11, 12)
**Responsibilities**:
- Store zombie state (position, rotation, velocity, health)
- Update movement logic (forward + rotation toward mouse)
- Handle bite sequence animation
- Manage health decay and death
- Select spritesheet frames based on movement direction and flip horizontally when needed
- Record actions for deterministic replay

**Key Properties**:
- `x, y` - Position in world space
- `rotation` - Heading in radians
- `velocityX, velocityY` - Movement vector
- `health` - Current hitpoints (max 100)
- `isBiting` - Flag for bite animation state
- `sprite` - Phaser sprite for rendering
- `recordedActions[]` - List of actions for replay

**Key Methods** (with implementation steps):
- `update(deltaTime, inputs)` - Movement, rotation, health decay (Step 8)
- `bite(human)` - Initiate bite sequence (Step 11)
- `takeDamage(amount)` - Reduce health (Step 12)
- `die()` - Create corpse, trigger reanimation (Step 12)
- `replay(action)` - Deterministic replay during rewind (Step 18)

**Physics**:
- Movement driven by Matter circle body; per-frame velocity scales px/sec into px/tick
- Sprite rotation disabled; facing is chosen from spritesheet frames

**Implementation Timeline**:
- Step 8: Basic movement and rotation
- Step 11: Bite mechanics
- Step 12: Health and death
- Step 18: Replay system

**Interaction with Other Classes**:
- EntityManager: Zombie registered when created, updates called each frame
- InputHandler: Receives mouse position/angle and run input state
- SimulationManager: Records actions in snapshots, replays during rewind
- Human: Collides with zombie to initiate bite

---

#### Human.js
**Purpose**: Base class for all NPC humans with AI behaviors
**Status**: Implemented (Steps 9, 11, 13)
**Responsibilities**:
- Store human state (position, rotation, velocity, health, type, weapon)
- Implement AI behaviors specific to human type
- Manage weapon firing and reloading
- Handle patrol route following (basic loop implemented)
- Render cop spritesheet frames based on movement direction and flip horizontally when needed
- Die and create corpse when health reaches zero
 - Stop movement while reloading or being bitten

**Key Properties**:
- `x, y` - Position
- `rotation` - Heading in radians
- `velocityX, velocityY` - Movement
- `type` - Human subclass ('civilian', 'police', 'swat', 'spec-ops', 'militia', 'bomber')
- `health` - Hitpoints
- `weapon` - Weapon object (null for Civilian)
- `patrolRoute` - Array of waypoints for patrol behavior
- `currentWaypointIndex` - Position along patrol route

**Human Types** (implementation in Step 13):
1. **Civilian**: Unarmed. Flees from zombies at 80 px/s within 150px radius
2. **Police**: Pistol (6 rounds, 1s reload, 0.2s cooldown, small spread)
3. **SWAT**: Shotgun (2 rounds, 2s reload, 4 pellets, wide spread)
4. **Spec-Ops**: Rifle (20 rounds, 3s reload, 0.1s cooldown, tight spread)
5. **Militia**: Melee ax. Seeks zombies within 200px to attack
6. **Bomber**: Molotov. Throws once at first visible zombie, then flees

**Key Methods** (with implementation steps):
- `update(deltaTime, zombies)` - Basic patrol movement (Step 9)
- `attack(target)` - Fire/melee weapon (Step 13)
- `takeDamage(amount)` - Reduce health (Step 13)
- `die()` - Create corpse (Step 10)
- `isTargetVisible(target, obstacles)` - Line-of-sight check (Step 13)
- `patrol()` - Follow waypoint route (Step 21)
- `flee(threat)` - Move away from zombie (Step 9)

**Physics**:
- Movement driven by Matter circle body; per-frame velocity scales px/sec into px/tick
- Sprite rotation disabled; facing is chosen from spritesheet frames

**Interaction with Other Classes**:
- EntityManager: Human registered when created, updates called each frame
- Zombie: Collided with to initiate bite, targets for attack
- Corpse: Created when human dies
- Bullet: Created when ranged weapon fires
- Fire: Takes damage and can be destroyed by Molotov fire
- MapManager: Uses isBlocked() for line-of-sight checks

---

#### Corpse.js
**Purpose**: Represents a dead human that can be reanimated into a zombie
**Status**: Partially implemented (Step 10 corpse spawn)
**Responsibilities**:
- Store corpse state (position, original human type)
- Track creation time for reanimation ordering
- Handle reanimation into a player-controlled zombie
- Persist across time rewinds
- Be destroyed by fire effects
- Render the cop corpse sprite (scaled to match human size)

**Key Properties**:
- `x, y` - Position where death occurred
- `humanType` - Original human type (affects reanimated zombie type)
- `createdAt` - Timestamp for reanimation ordering (oldest first)
- `hasBeenReanimated` - Flag to prevent double-reanimation
- `sprite` - Phaser sprite for rendering

**Key Methods** (with implementation steps):
- `reanimate()` - Convert to zombie, trigger rewind (Step 17)
- `isDestroyed()` - Check if destroyed by fire (Step 23)
- `destroy()` - Remove corpse from world (Step 23)

**Special Behavior**:
- Corpses persist across time rewinds (unlike other entities)
- Ordered by creation time; oldest unreanimated corpse selected for reanimation
- When zombie dies and corpses available, SimulationManager rewinds to 1s after oldest corpse creation
- Fire effects destroy corpses, preventing reanimation

**Interaction with Other Classes**:
- EntityManager: Stores all corpses in creation order
- Human: Creates corpse when dying
- Zombie: Dies and triggers corpse selection
- SimulationManager: Selects corpse for rewind, tracks reanimation flag
- Fire: Destroys corpse on collision

---

#### Bullet.js
**Purpose**: Projectile fired by human ranged weapons
**Status**: Implemented (Step 14)
**Responsibilities**:
- Travel in straight line at BULLET_SPEED
- Leave visual trail of particles
- Collide with buildings and entities
- Deal damage on impact
- Be destroyed on impact or when hitting buildings

**Key Properties**:
- `x, y` - Position
- `velocityX, velocityY` - Direction and speed (500 px/s)
- `damage` - Damage amount on impact
- `trail` - Array of trail particles
- `sprite` - Phaser sprite for rendering
- `owner` - Reference to human who fired (for avoiding self-damage)

**Key Methods** (with implementation steps):
- `update(deltaTime)` - Move, check collisions, update trail (Step 14)
- `onHit(target)` - Deal damage and deactivate (Step 14)
- `isActive()` - Check if bullet still in world (Step 14)
- `destroy()` - Remove from world (Step 14)

**Physics**:
- Uses Matter collision categories to collide with buildings; collision events deactivate bullets
- Entity hits still resolved by EntityManager overlap checks
- Trails are visual only (don't affect physics)

**Weapon-Specific Behavior**:
- **Police Pistol**: 1 bullet per shot, small spread
- **SWAT Shotgun**: 4 pellets per shot, wide spread
- **Spec-Ops Rifle**: 1 bullet per shot, tight spread
- **Melee (Militia)**: No bullets, damage in arc range

**Interaction with Other Classes**:
- Human: Created and fired by human weapons
- Zombie: Takes damage on collision
- MapManager: Provides building collision bodies and LOS checks
- EntityManager: Tracks all bullets, removes on destruction

---

#### Fire.js
**Purpose**: Area effect from Molotov weapons
**Status**: Stub (Implementation starts Step 23)
**Responsibilities**:
- Burn in a radius for fixed duration
- Deal damage to entities in radius each frame
- Destroy corpses in radius (preventing reanimation)
- Display visual particle effects
- Expire after MOLOTOV_FIRE_DURATION

**Key Properties**:
- `x, y` - Center position
- `damageRadius` - Effect radius (80px)
- `duration` - Lifetime (5 seconds from creation)
- `damagePerSecond` - Damage rate (30 hp/s)
- `particles` - Particle emitter for visual effect
- `sprite` - Phaser sprite for rendering
- `createdAt` - Timestamp for expiration

**Key Methods** (with implementation steps):
- `update(deltaTime)` - Expire, damage entities, update particles (Step 23)
- `isExpired()` - Check if past duration (Step 23)
- `getDamageInRadius(x, y, radius)` - Calculate damage for target (Step 23)
- `damageEntity(entity)` - Apply damage and effects (Step 23)
- `destroy()` - Remove from world (Step 23)

**Special Behavior**:
- Destroys corpses on overlap (prevents reanimation)
- Kills all entities in radius (zombies, humans, bullets not destroyed)
- Persists across time rewinds
- Particle effects continue throughout duration

**Interaction with Other Classes**:
- Human: Creates via Molotov attack (Step 22)
- Zombie: Takes damage and can be killed
- Corpse: Destroyed on collision
- EntityManager: Tracks all fires, removes on expiration
- Bomb: Created by Bomber human type

---

### Manager Classes (src/managers/)

#### EntityManager.js
**Purpose**: Central registry and controller for all game entities
**Status**: Partially implemented (Steps 8-9, 11-14)
**Responsibilities**:
- Maintain lists of all active entities (zombies, humans, corpses, bullets, fires)
- Register/deregister entities as they're created/destroyed
- Update all entities each frame with collision detection
- Provide queries for entity finding (e.g., entities at position)
- Track the currently controlled player zombie
- Maintain corpse ordering for reanimation

**Key Collections**:
- `zombies[]` - All active zombies (players and AI)
- `humans[]` - All active humans
- `corpses[]` - All dead humans (ordered by creation time, never cleared)
- `bullets[]` - All active projectiles
- `fires[]` - All active fire areas
- `playerZombie` - Currently controlled zombie reference

**Key Methods** (with implementation steps):
- `addZombie(zombie)` - Register zombie, auto-set as player zombie if first (Step 8)
- `addHuman(human)` - Register human (Step 9)
- `addCorpse(corpse)` - Register corpse, maintain creation order (Step 10)
- `addBullet(bullet)` - Register projectile (Step 14)
- `addFire(fire)` - Register fire area (Step 23)
- `removeZombie(zombie)` - Unregister zombie
- `removeHuman(human)` - Unregister human
- `removeBullet(bullet)` - Unregister bullet
- `removeFire(fire)` - Unregister fire
- `updateAll(deltaTime)` - Update all entities and handle collisions (Steps 8+)
  - Includes bite proximity checks and bullet collisions
- `getOldestUnreanimatedCorpse()` - Select corpse for reanimation (Step 17)
- `getEntityAt(x, y, radius)` - Test helper for finding nearby entities
- `getHumansInRadius(x, y, radius)` - Find humans near position (for AI)
- `getZombiesInRadius(x, y, radius)` - Find zombies near position (for AI)

**Collision Dispatch**:
- Zombie-Human: Initiate bite sequence
- Zombie-Obstacle: Block movement
- Bullet-Entity: Deal damage
- Fire-Entity: Deal damage, destroy corpses
- Human-Human: Block pathing

**Responsibility**: Central hub for all entity interactions, prevents tight coupling between entity classes

**When Modified**: Update when adding new entity types or collision behaviors

---

#### InputHandler.js
**Purpose**: Capture and manage player input
**Status**: Implemented (Step 6)
**Responsibilities**:
- Poll mouse position continuously
- Track mouse button press/release
- Track keyboard state
- Calculate angle from entity to mouse
- Provide run input state to Zombie
- Detect special debug keys

**Key State**:
- `mouseX, mouseY` - Current mouse position in world space
- `isMouseDown` - Left button pressed state (run input)
- `keys{}` - Keyboard state map (tracks multiple keys)

**Key Methods** (with implementation steps):
- `update()` - Poll input devices (Step 6)
- `getMouseAngle(x, y)` - Calculate angle from position to mouse (Step 6)
- `isRunning()` - Return true if mouse button pressed (run input)
- `getMousePos()` - Return current mouse coordinates

**Input Mapping**:
- **Mouse Position**: Zombie rotation toward mouse
- **Left Mouse Button**: Trigger run burst (auto duration from accel/decel + cooldown, reduced rotation while running)
- **Keyboard**: Future for abilities/debug features

**When Modified**: Update when changing input scheme or adding new input types

**Interaction with Other Classes**:
- GameScene: Created and updated each frame
- Zombie: Receives mouse angle and run input state

---

#### SimulationManager.js
**Purpose**: Drive fixed-step simulation ticks, snapshot cadence, and time rewinding
**Status**: Fixed-step loop implemented; rewind/snapshot system pending
**Key State**:
- `accumulator` - Real-time remainder used to determine tick count per frame
- `simulationStep` - Integer tick counter
- `simulationTime` - Seconds derived from step count
- `fixedStepSeconds` - Duration of a sim tick (derived from FIXED_STEP_HZ)
- `maxStepsPerFrame` - Cap on ticks per render to avoid spirals
- `alpha` - Interpolation factor between previous/current sim states
- `snapshots[]` - Array of state snapshots with timestamps
- `lastSnapshotTime` - Last recorded snapshot timestamp
- `snapshotInterval` - Record every 0.1s
- `isRewinding` - Currently in rewind animation
- `rewindTarget` - Snapshot timestamp to rewind to
- `rewindSpeed` - 4x normal speed for rewind playback

**Key Methods**:
- `update(deltaTime, entityManager, inputHandler)` - Advances fixed-step ticks, steps Matter, syncs physics, and triggers render interpolation
- `recordSnapshot()` - Save full game state (all entity positions, health, actions) (Step 15)
- `rewindToTime(targetTime)` - Begin rewind animation to timestamp (Step 16)
- `replayAction(zombie, action)` - Execute zombie's recorded action deterministically (Step 18)
- `getSnapshot(time)` - Retrieve snapshot at or before given time (Step 15)

**Deterministic Behavior**: All zombie actions during replay use seeded RNG to ensure identical outcomes on repeated playthroughs (Step 26).

---

#### MapManager.js
**Purpose**: Generate procedural maps and manage fog of war
**Status**: Implemented (Steps 19-21)
**Responsibilities**:
- Procedurally generate seeded maps (see `procgen-technical-plan.md`)
- Place rectangular buildings that block movement and LOS
- Place low obstacles that block movement but not LOS
- Reserve a graveyard spawn zone for the initial zombie
- Ensure all humans spawn in reachable locations from the graveyard
- Spawn humans with weighted type distribution, clustering rules, and patrol routes
- Apply difficulty scaling based on distance from the graveyard
- Create and manage fog-of-war visibility system
- Perform line-of-sight checks for AI targeting
- Resolve movement collisions with buildings/obstacles via sliding projection
- Update fog visibility around zombies
- Persist fog across time rewinds
- Maintain a 64x64 navigation grid and border blockers for AI steering
- Compute a per-frame human distance field for zombie AI pathing
- Provide an optional heatmap overlay for debugging the distance grid

**Key State**:
- `seed` - Deterministic RNG seed for map generation
- `buildings[]` - Array of generated building obstacles (movement + LOS blockers)
- `lowObstacles[]` - Array of low obstacles (movement blockers only)
- `fogOfWar` - Phaser render texture for fog-of-war visibility mask
- `graveyard` - Spawn zone rectangle and initial zombie spawn point
- `walkableGrid` - Grid marking movement-blocked cells
- `reachableGrid` - Flood-fill result from graveyard
- `navGrid` - Walkable navigation grid metadata (rows/cols/cell size)
- `humanDistanceGrid` / `humanDistanceMax` - Distance field to nearest human
- `borderBlocks` / `borderBodies` - Non-traversable map border colliders
- `heatmapGraphics` / `heatmapVisible` - Debug overlay for grid distances
- `mapWidth, mapHeight` - World size
- `buildingBodies` / `obstacleBodies` - Static Matter bodies for collision
- `collisionCategories` - Matter collision filters for buildings, obstacles, actors, and bullets

**Key Methods** (implemented):
- `generateMap(seed, config)` - Procedurally place buildings, low obstacles, and graveyard
- `initializeFog()` - Create render texture and soft-edge fog brush
- `updateFog(zombies)` - Clear fog in radius around each zombie
- `isBlocked(x1, y1, x2, y2)` - LOS blocked by building rects only
- `resolveMovement(x, y, dx, dy, radius)` - Slide movement along blockers
- `spawnHumans(config)` - Procedurally place humans with weights/clusters
- `generatePatrolRoute(startX, startY)` - Create waypoint path with collision avoidance
- `rebuildNavigationGrid()` - Recompute walkable nav grid and reset distance field
- `updateHumanDistanceGrid(humans)` - Multi-source BFS distance field per sim step
- `setHeatmapVisible(visible)` / `renderHeatmap()` - Toggle and render the grid heatmap overlay

**Procedural Generation Algorithm**:
1. **Graveyard**: Reserve a spawn zone for the initial zombie
2. **Buildings**: Random placement of rectangular buildings (movement + LOS blockers) with reachability gating
   - Sizes: MAP_MIN_BUILDING_SIZE to MAP_MAX_BUILDING_SIZE
   - No overlap and keep a margin from the graveyard
   - Reject placements that reduce reachable area below the configured threshold
   - Matter.js static bodies for collision
3. **Low Obstacles**: Scatter smaller movement-only blockers (do not affect LOS)
4. **Walkable Grid**: Mark movement-blocked cells and flood-fill from graveyard
5. **Humans**: Spawn on reachable cells with weighted distribution and clustering
   - Difficulty scaling uses shortest-path distance from the graveyard
6. **Patrol Routes**: Generate waypoints that avoid buildings and other patrol routes

**Fog of War**:
- Render texture initialized at map creation
- Fog persists across rewinds (unlike other entity state)
- Cleared in FOG_VISIBILITY_RADIUS (150px) around each zombie
- Updated each frame based on all zombie positions

**Line-of-Sight**:
- Uses building rectangles as LOS blockers (low obstacles ignored)
- Returns true if no buildings block the line
- Used by AI for targeting decisions

**When Modified**: Update when changing procedural generation, fog behavior, or map bounds

**Interaction with Other Classes**:
- EntityManager: Receives zombie positions for fog updates
- Human: Uses isBlocked() for LOS targeting
- GameScene: Initialized in create() phase, updated in update()
- Zombie: Gets spawning position from map

---

### Constants File (src/constants.js)

**Purpose**: Centralized configuration for all tunable game parameters
**Status**: Implemented (Step 3)
**Responsibilities**:
- Store all numerical parameters for game balance
- Enable rapid prototyping iteration
- Provide defaults based on design document
- Avoid hardcoding values throughout codebase

**Configuration Sections**:
1. **World & Rendering** (canvas size 800x600, physics engine matter.js)
2. **Zombie Mechanics** (speed 100px/s, rotation 180 deg/s, health 100)
3. **Bite Mechanics** (0.5s duration, 20 dps damage)
4. **Rewind Mechanics** (4x speed, 0.1s snapshot interval)
5. **Fog of War** (150px visibility radius, persists across rewind)
6. **Human Mechanics** (rotation 180 deg/s, patrol 50px/s, flee 80px/s)
7. **Bullets & Weapons** (500px/s speed, 0.5s trail fade, bullet damage)
8. **Individual Weapon Stats**:
   - Melee: 0.5s cooldown, 30px range, 90 deg arc
   - Police Pistol: 0.2s cooldown, 6 rounds, 1s reload, 0.1 spread
   - SWAT Shotgun: 0.3s cooldown, 2 rounds, 2s reload, 4 pellets, 0.2 spread
   - Spec-Ops Rifle: 0.1s cooldown, 20 rounds, 3s reload, 0.05 spread
   - Molotov: 0.5s flight time, 5s fire duration, 80px radius, 30 dps
9. **AI Detection Radii** (varies 150-300px by type)
10. **Molotov Mechanics** (flight time, duration, damage)
11. **Map Generation** (8 buildings, 12 obstacles, 50-120px size)
12. **Procedural Spawning** (10 humans, 30s corpse despawn time)
13. **Game State** (win/loss conditions)

**Usage Pattern**:
```javascript
import { CONSTANTS } from '../constants.js';
const speed = CONSTANTS.ZOMBIE_SPEED;  // 100
```

**When Modified**: Update values when balancing gameplay, never hardcode values elsewhere

**How to Extend**: Add new constant sections as new mechanics are implemented

---

## Asset Pipeline (Sprites)

Sprites are authored at high resolution in `assets/` and processed into runtime-ready files:
- `scripts/resize-zombie-sprites.ps1` crops and scales source sprites, optionally skipping crop for single files.
- `scripts/build-zombie-spritesheet.ps1` assembles `*-idle-spritesheet.png` files by sorted angle.
- `scripts/build-all-spritesheets.ps1` rebuilds both zombie and cop sheets in one pass.

Runtime spritesheets live under `assets/zombie` and `assets/cop` and are loaded by `src/scenes/GameScene.js`.

---



#### Zombie.js
**Purpose**: Represents a player-controlled zombie
**Key Properties**:
- `x, y` - Position in world space
- `rotation` - Heading in radians
- `velocityX, velocityY` - Movement vector
- `health` - Current hitpoints (max 100)
- `isBiting` - Flag for bite animation state
- `sprite` - Phaser sprite for rendering

**Key Methods**:
- `update(deltaTime, inputs)` - Movement, rotation, health decay (Step 8)
- `bite(human)` - Initiate bite sequence (Step 11)
- `takeDamage(amount)` - Reduce health (Step 12)
- `die()` - Create corpse, trigger reanimation (Step 12)
- `replay(action)` - Deterministic replay during rewind (Step 18)

**Physics**:
- Movement driven by Matter circle body; per-frame velocity scales px/sec into px/tick
- Sprite rotation disabled; facing is chosen from spritesheet frames

**Implementation Timeline**:
- Step 8: Basic movement and rotation
- Step 11: Bite mechanics
- Step 12: Health and death
- Step 18: Replay system

#### Human.js
**Purpose**: Base class for all NPC humans
**Subtypes**: Civilian, Police, SWAT, Spec-Ops, Militia, Bomber
**Key Properties**:
- `x, y` - Position
- `rotation` - Heading
- `velocityX, velocityY` - Movement
- `type` - Human subclass identifier
- `health` - Hitpoints
- `weapon` - Weapon object (null for Civilian)
- `patrolRoute` - Array of waypoints for patrol behavior

**Key Methods**:
- `update(deltaTime, zombies)` - Basic patrol movement (Step 9)
- `attack(target)` - Fire/melee weapon (Step 13)
- `takeDamage(amount)` - Reduce health (Step 13)
- `die()` - Create corpse (Step 10)
 - `registerBite(zombie)` - Track active bites and reset timers (Step 11)
 - `resolveBite(zombie)` - Resolve bite completion and human death (Step 11)

**Physics**:
- Movement driven by Matter circle body; per-frame velocity scales px/sec into px/tick
- Sprite rotation disabled; facing is chosen from spritesheet frames

**AI Behaviors** (Step 13):
- **Civilian**: Flee from zombies at 80 px/s within 150px radius
- **Police**: Fire pistol (6 rounds, 1s reload, 0.2s cooldown, deterministic spread)
- **SWAT**: Fire shotgun (2 rounds, 2s reload, 4 pellets per shot, wide spread)
- **Spec-Ops**: Fire rifle (20 rounds, 3s reload, low cooldown, tight spread)
- **Militia**: Melee ax attack, seek zombies within 200px
- **Bomber**: Throw Molotov once at first visible zombie, then flee

#### Corpse.js
**Purpose**: Represents a dead human that can be reanimated
**Key Properties**:
- `x, y` - Position where death occurred
- `humanType` - Original human type
- `createdAt` - Timestamp for reanimation ordering
- `hasBeenReanimated` - Flag to prevent double-reanimation

**Key Methods**:
- `reanimate()` - Convert to zombie, trigger rewind (Step 17)
- `isDestroyed()` - Check if destroyed by fire (Step 23)

**Special Behavior**: Corpses persist across time rewinds and are ordered by creation time. The oldest unreanimated corpse is selected when a zombie dies (Step 17).

#### Bullet.js
**Purpose**: Projectile fired by ranged weapons
**Key Properties**:
- `x, y` - Position
- `velocityX, velocityY` - Direction and speed (500 px/s)
- `damage` - Damage amount on impact
- `trail` - Array of trail particles

**Key Methods**:
- `update(deltaTime)` - Move, check collisions, update trail (Step 14)
- `onHit(target)` - Deal damage and deactivate (Step 14)

**Physics**: Uses Matter collision categories for building hits; entity checks handled by EntityManager.

#### Fire.js
**Purpose**: Area effect from Molotov weapons
**Key Properties**:
- `x, y` - Center position
- `damageRadius` - Effect radius (80px)
- `duration` - Lifetime (5 seconds)
- `damagePerSecond` - Damage rate (30 hp/s)
- `particles` - Particle emitter for visual effect

**Key Methods**:
- `update(deltaTime)` - Expire, damage entities, update particles (Step 23)
- `isExpired()` - Check if past duration
- `getDamageInRadius(x, y, radius)` - Calculate damage for target

**Special Behavior**: Destroys corpses, preventing reanimation (Step 23).

### Manager Classes (src/managers/)

#### EntityManager.js
**Purpose**: Central registry and controller for all game entities
**Key Collections**:
- `zombies[]` - All active zombies
- `humans[]` - All active humans
- `corpses[]` - All dead humans (ordered by creation time)
- `bullets[]` - All active projectiles
- `fires[]` - All active fire areas
- `playerZombie` - Currently controlled zombie reference

**Key Methods** (partial):
- `addZombie(zombie)` - Register zombie, auto-set as player zombie if first (Step 8)
- `addHuman(human)` - Register human (Step 9)
- `addCorpse(corpse)` - Register corpse, maintain creation order (Step 10)
- `addBullet(bullet)` - Register projectile (Step 14)
- `addFire(fire)` - Register fire area (Step 23)
- `updateAll(deltaTime)` - Update all entities, handle bite proximity, and bullet collisions
- `getOldestUnreanimatedCorpse()` - Select corpse for reanimation (Step 17)
- `getEntityAt(x, y, radius)` - Test helper for finding nearby entities

**Responsibility**: Tracks all entities, handles addition/removal, collision dispatch.

#### InputHandler.js
**Purpose**: Capture and manage player input
**Key State**:
- `mouseX, mouseY` - Current mouse position
- `isMouseDown` - Left button pressed state (run input)
- `keys{}` - Keyboard state map

**Key Methods** (implemented):
- `update()` - Poll input devices (Step 6)
- `getMouseAngle(x, y)` - Calculate angle from position to mouse (Step 6)
- `isRunning()` - Return true if mouse button pressed (run input)

**Implementation**: Step 6 adds mouse position tracking, Step 8 adds run input tracking.

#### SimulationManager.js
**Purpose**: Drive fixed-step simulation ticks, snapshot cadence, and time rewinding
**Status**: Fixed-step loop implemented; rewind/snapshot system pending
**Key State**:
- `accumulator` - Real-time remainder used to determine tick count per frame
- `simulationStep` - Integer tick counter
- `simulationTime` - Seconds derived from step count
- `fixedStepSeconds` - Duration of a sim tick (derived from FIXED_STEP_HZ)
- `maxStepsPerFrame` - Cap on ticks per render to avoid spirals
- `alpha` - Interpolation factor between previous/current sim states
- `snapshots[]` - Array of state snapshots with timestamps
- `lastSnapshotTime` - Last recorded snapshot timestamp
- `snapshotInterval` - Record every 0.1s
- `isRewinding` - Currently in rewind animation
- `rewindTarget` - Snapshot timestamp to rewind to
- `rewindSpeed` - 4x normal speed for rewind playback

**Key Methods**:
- `update(deltaTime, entityManager, inputHandler)` - Advances fixed-step ticks, steps Matter, syncs physics, and triggers render interpolation
- `recordSnapshot()` - Save full game state (all entity positions, health, actions) (Step 15)
- `rewindToTime(targetTime)` - Begin rewind animation to timestamp (Step 16)
- `replayAction(zombie, action)` - Execute zombie's recorded action deterministically (Step 18)
- `getSnapshot(time)` - Retrieve snapshot at or before given time (Step 15)

**Deterministic Behavior**: All zombie actions during replay use seeded RNG to ensure identical outcomes on repeated playthroughs (Step 26).

#### MapManager.js
**Purpose**: Generate procedural maps and manage fog of war
**Notes**: Seeded generation; see `procgen-technical-plan.md`
**Key State**:
- `seed` - Deterministic RNG seed for map generation
- `buildings[]` - Array of generated building obstacles (movement + LOS blockers)
- `lowObstacles[]` - Array of low obstacles (movement blockers only)
- `graveyard` - Spawn zone rectangle and initial zombie spawn point
- `walkableGrid` - Grid marking movement-blocked cells
- `reachableGrid` - Flood-fill result from graveyard
- `fogOfWar` - Render texture for fog-of-war visibility mask
- `buildingBodies` / `obstacleBodies` - Static Matter bodies for collision
- `collisionCategories` - Matter collision filters for buildings, obstacles, actors, and bullets

**Key Methods** (implemented):
- `generateMap(seed, config)` - Place buildings, low obstacles, and graveyard
- `initializeFog()` - Create render texture and soft-edge fog brush
- `updateFog(zombies)` - Clear fog in visibility radius around each zombie
- `isBlocked(x1, y1, x2, y2)` - LOS blocked by building rects only
- `resolveMovement(x, y, dx, dy, radius)` - Slide movement along blockers
- `spawnHumans(config)` - Procedurally place humans with weights/clusters

**Procedural Generation**: Step 19 implements seeded map placement, Step 21 adds weighted human spawning and patrol routes.

### Constants File (src/constants.js)

**Purpose**: Centralized configuration for all tunable game parameters

**Sections**:
1. **World & Rendering** (canvas size, physics engine)
2. **Zombie Mechanics** (speed, rotation, health, decay)
3. **Bite Mechanics** (duration, damage rate)
4. **Rewind Mechanics** (speed multiplier, snapshot interval)
5. **Fog of War** (visibility radius, persistence)
6. **Human Mechanics** (rotation 180 deg/s, patrol 50px/s, flee 80px/s)
7. **Bullets & Weapons** (speeds, trails, cooldowns, ammunition)
8. **Individual Weapon Stats** (pistol, shotgun, rifle, melee, molotov)
9. **AI Detection Radii** (different for each human type)
10. **Molotov Mechanics** (flight time, fire duration, damage)
11. **Map Generation** (building/obstacle counts, sizes)
12. **Procedural Spawning** (human counts, corpse despawn time)
13. **Game State** (win/loss conditions)

**Usage**: Import at module level: `import { CONSTANTS } from '../constants.js'`

## Data Flow

### Game Loop
1. **Input** -> InputHandler polls mouse/keyboard each frame
2. **Simulation Ticks** -> SimulationManager advances fixed steps (EntityManager updateSim, Matter step, syncFromPhysics)
3. **Post-Physics** -> EntityManager handles replay bite consumption, live bite proximity checks, bullet hits, and other per-tick resolution
4. **Snapshot** -> SimulationManager records state on snapshot cadence
5. **Render** -> EntityManager interpolates between previous/current sim states for visuals
6. **Rewind Check** -> If player zombie dead and corpses available, trigger rewind

### Fixed-Step Simulation
- Simulation runs at FIXED_STEP_HZ with accumulator-driven ticks.
- Matter base delta is aligned to FIXED_STEP_HZ to keep velocities consistent.
- Entities maintain previous and current sim state for render interpolation.

### Rewind Sequence
1. Player's zombie dies
2. SimulationManager finds oldest unreanimated corpse
3. Rewind animation begins, restoring state from snapshot +1s after corpse creation
4. Camera pans to corpse location at 4x speed
5. All previous player zombies replay their recorded actions deterministically
6. Corpse converts to player-controlled zombie
7. AI takes over previous zombies when their replay ends

### Collision System
Matter.js handles:
- Zombie-obstacle collisions (blocks movement)
- Zombie-human collisions (trigger bite)
- Human-human collisions (block pathing)
- Bullet-obstacle collisions (destroy bullet)
- Bullet-entity collisions (damage, destroy)
- Fire-entity overlap (damage, destroy corpse)

Replay bite notes:
- Replay bite actions are queued from action logs and applied in post-physics so timing matches live bite resolution.
- Replay-controlled zombies skip proximity-based bite checks to avoid double-triggering.
- Bite range checks use a small `REPLAY_BITE_TOLERANCE` to absorb floating point drift during rewind/replay.

### Determinism
- All AI decisions use seeded random number generator (seedrandom library)
- Zombie replay compares current state to recorded state
- If conditions match, replay action; else fall back to AI
- Same seed + same starting state = identical gameplay

## Replay Pitfalls
- **Ordering matters**: Replay bite actions must be applied after movement/physics (post-physics) to match live bite timing.
- **Avoid double triggers**: Replay-controlled zombies should skip proximity-based bite checks so only logged bites fire.
- **Float drift**: Subpixel variance after rewinds can cause range checks to fail; allow a tiny `REPLAY_BITE_TOLERANCE`.
- **Replay exhaustion**: When replay data ends, zombies remain stationary (AI takeover deferred).

## Implementation Roadmap

**Phase 1: Foundation** (Steps 1-6)
- Project setup, directory structure, constants, basic Phaser scene, input handling

**Phase 2: Entities** (Steps 7-10)
- Base entity class, zombie movement, human AI basics, corpse system

**Phase 3: Core Mechanics** (Steps 11-14)
- Bite system, health/death, combat, bullets

**Phase 4: Time Rewinding** (Steps 15-18)
- Snapshots, rewind animation, reanimation, replay system

**Phase 5: Environment** (Steps 19-21)
- Map generation, fog of war, human spawning

**Phase 6: Advanced Features** (Steps 22-25)
- Weapon variety, fire effects, UI, performance optimization

**Phase 7: Testing & Polish** (Steps 26-30)
- Determinism testing, debug features, integration testing, documentation, deployment

## Performance Considerations

- **Entity Pooling**: Reuse bullet and particle objects (Step 25)
- **Spatial Partitioning**: Matter.js handles collision broad-phase efficiently
- **Snapshot Compression**: Store only changed entity state (optimization opportunity)
- **Fog Rendering**: Use render texture updates only in changed regions
- **Frame Rate**: Target 60 FPS; use deltaTime for frame-independent physics

## Key Design Patterns

1. **Manager Pattern**: Centralized managers for input, entities, simulation, map
2. **Entity Component System (Lightweight)**: Entities have position/rotation/health, managers coordinate behavior
3. **State Snapshots**: Immutable snapshots enable rewind without complex undo
4. **Deterministic Simulation**: Fixed RNG seed ensures replay consistency
5. **Stub Methods**: All methods include comments indicating implementation step for clarity





