# ZOMBIETIME Architecture

## Overview
ZOMBIETIME is a 2D top-down zombie infection game built with Phaser.js 3 and Matter.js physics. The architecture uses a modular entity-manager pattern with deterministic simulation for replay mechanics.

## Directory Structure

```
zombietime-prototype/
├── index.html                 # Vite entry point
├── package.json              # Dependencies (Phaser, Matter.js, seedrandom)
├── vite.config.js            # Vite bundler configuration
└── src/
    ├── main.js               # Game initialization (Step 4)
    ├── constants.js          # All tunable game parameters
    ├── scenes/
    │   └── GameScene.js      # Main Phaser scene (Step 5+)
    ├── entities/
    │   ├── Zombie.js         # Player-controlled zombie
    │   ├── Human.js          # NPC humans (6 types)
    │   ├── Corpse.js         # Dead human (reanimatable)
    │   ├── Bullet.js         # Projectile
    │   └── Fire.js           # Molotov fire area
    ├── managers/
    │   ├── EntityManager.js  # Manages all game entities
    │   ├── InputHandler.js   # Mouse/keyboard input
    │   ├── SimulationManager.js  # Time rewind & snapshots
    │   └── MapManager.js     # Procedural generation & fog
    └── assets/               # Placeholder graphics (empty)
```

## Core Classes

### Entity Classes (src/entities/)

#### Zombie.js
**Purpose**: Represents a player-controlled zombie
**Key Properties**:
- `x, y` - Position in world space
- `rotation` - Heading in radians
- `velocityX, velocityY` - Movement vector
- `health` - Current hitpoints (max 100)
- `isBiting` - Flag for bite animation state
- `sprite` - Phaser sprite for rendering

**Key Methods** (stubs with implementation steps):
- `update(deltaTime, inputs)` - Movement, rotation, health decay (Step 8)
- `bite(human)` - Initiate bite sequence (Step 11)
- `takeDamage(amount)` - Reduce health (Step 12)
- `die()` - Create corpse, trigger reanimation (Step 12)
- `replay(action)` - Deterministic replay during rewind (Step 18)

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

**Key Methods** (stubs):
- `update(deltaTime, zombies)` - AI behavior (Step 9)
- `attack(target)` - Fire/melee weapon (Step 13)
- `takeDamage(amount)` - Reduce health (Step 13)
- `die()` - Create corpse (Step 10)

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

**Physics**: Uses Matter.js for collision detection with obstacles and entities.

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

**Key Methods** (stubs):
- `addZombie(zombie)` - Register zombie, auto-set as player zombie if first (Step 8)
- `addHuman(human)` - Register human (Step 9)
- `addCorpse(corpse)` - Register corpse, maintain creation order (Step 10)
- `addBullet(bullet)` - Register projectile (Step 14)
- `addFire(fire)` - Register fire area (Step 23)
- `updateAll(deltaTime)` - Update all entities and handle collisions
- `getOldestUnreanimatedCorpse()` - Select corpse for reanimation (Step 17)
- `getEntityAt(x, y, radius)` - Test helper for finding nearby entities

**Responsibility**: Tracks all entities, handles addition/removal, collision dispatch.

#### InputHandler.js
**Purpose**: Capture and manage player input
**Key State**:
- `mouseX, mouseY` - Current mouse position
- `isMouseDown` - Left button pressed state
- `keys{}` - Keyboard state map

**Key Methods** (stubs):
- `update()` - Poll input devices (Step 6)
- `getMouseAngle(x, y)` - Calculate angle from position to mouse (Step 6)
- `isRunning()` - Return true if mouse button pressed (Step 8)

**Implementation**: Step 6 adds mouse position tracking, Step 8 adds running state.

#### SimulationManager.js
**Purpose**: Manage game state snapshots and time rewinding
**Key State**:
- `snapshots[]` - Array of state snapshots with timestamps
- `lastSnapshotTime` - Last recorded snapshot timestamp
- `snapshotInterval` - Record every 0.1s
- `isRewinding` - Currently in rewind animation
- `rewindTarget` - Snapshot timestamp to rewind to
- `rewindSpeed` - 4x normal speed for rewind playback

**Key Methods** (stubs):
- `recordSnapshot()` - Save full game state (all entity positions, health, actions) (Step 15)
- `rewindToTime(targetTime)` - Begin rewind animation to timestamp (Step 16)
- `replayAction(zombie, action)` - Execute zombie's recorded action deterministically (Step 18)
- `update(deltaTime)` - Update snapshot recording and rewind animation (Steps 15-18)
- `getSnapshot(time)` - Retrieve snapshot at or before given time (Step 15)

**Deterministic Behavior**: All zombie actions during replay use seeded RNG to ensure identical outcomes on repeated playthroughs (Step 26).

#### MapManager.js
**Purpose**: Generate procedural maps and manage fog of war
**Key State**:
- `buildings[]` - Array of generated building obstacles
- `obstacles[]` - Array of other obstacles
- `fogOfWar` - Render texture for fog-of-war visibility mask

**Key Methods** (stubs):
- `generateMap()` - Procedurally place buildings and obstacles with Matter.js collision bodies (Step 19)
- `initializeFog()` - Create render texture, initialize full fog (Step 20)
- `updateFog(zombies)` - Clear fog in visibility radius around each zombie, persist across rewinds (Step 20)
- `isBlocked(x1, y1, x2, y2)` - Matter.js raycasting for line-of-sight checks (Step 19)
- `spawnHumans(count)` - Procedurally place humans, generate patrol routes (Step 21)

**Procedural Generation**: Step 19 implements building placement algorithm, Step 21 adds human spawning.

### Constants File (src/constants.js)

**Purpose**: Centralized configuration for all tunable game parameters

**Sections**:
1. **World & Rendering** (canvas size, physics engine)
2. **Zombie Mechanics** (speed, rotation, health, decay)
3. **Bite Mechanics** (duration, damage rate)
4. **Rewind Mechanics** (speed multiplier, snapshot interval)
5. **Fog of War** (visibility radius, persistence)
6. **Human Mechanics** (rotation speed, patrol/flee speeds)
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
1. **Input** → InputHandler polls mouse/keyboard
2. **Update** → All entities update position, health, AI
3. **Collision** → EntityManager detects overlaps and dispatches callbacks
4. **Snapshot** → SimulationManager records state every 0.1s
5. **Render** → Phaser renders all sprites
6. **Rewind Check** → If player zombie dead and corpses available, trigger rewind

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

### Determinism
- All AI decisions use seeded random number generator (seedrandom library)
- Zombie replay compares current state to recorded state
- If conditions match, replay action; else fall back to AI
- Same seed + same starting state = identical gameplay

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
