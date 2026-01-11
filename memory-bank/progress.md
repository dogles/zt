# ZOMBIETIME Development Progress

## Phase 1: Project Setup and Basic Structure

### Step 1: Initialize Vite Project ✅
**Status**: Completed (Pre-existing)
- Vite project initialized with vanilla JavaScript template
- Phaser.js installed as dependency
- Basic HTML entry point created
- `npm run dev` runs without errors

### Step 2: Create Project Directory Structure ✅
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
Created the complete project directory structure and placeholder files for the ZOMBIETIME prototype:

**Directories Created**:
- `src/entities/` - Entity classes (Zombie, Human, Corpse, Bullet, Fire)
- `src/managers/` - Manager classes (EntityManager, InputHandler, SimulationManager, MapManager)
- `src/assets/` - Asset storage (currently empty, for placeholder graphics)

**Files Created**:

1. **src/constants.js** (153 lines)
   - Centralized configuration for all game parameters
   - 50+ constants including:
     - World dimensions (800x600)
     - Zombie mechanics (speed, rotation, health decay)
     - Bite system (0.5s duration, damage)
     - Rewind mechanics (4x speed, 0.1s snapshot interval)
     - Fog of war (150px visibility radius)
     - All weapon stats (cooldowns, reload times, spread)
     - AI detection radii for all human types
     - Molotov and fire mechanics
     - Map generation and spawning parameters

2. **src/entities/Zombie.js**
   - Base zombie class with position, rotation, velocity, health
   - Stub methods for update, bite, damage, death, replay
   - Comments indicate implementation steps

3. **src/entities/Human.js**
   - Base human NPC class
   - Supports types: civilian, police, swat, spec-ops, militia, bomber
   - Stub methods for AI update, attack, damage, death
   - Weapon system placeholder

4. **src/entities/Corpse.js**
   - Static entity for dead humans
   - Tracks creation time for reanimation ordering
   - Reanimation flag for tracking state

5. **src/entities/Bullet.js**
   - Projectile class with velocity and damage
   - Trail system for visual effects
   - Hit detection placeholder

6. **src/entities/Fire.js**
   - Area effect from Molotov weapons
   - Configurable duration and damage radius
   - Particle effect support

7. **src/managers/EntityManager.js**
   - Central manager for all game entities
   - Lists for zombies, humans, corpses, bullets, fires
   - Tracks player-controlled zombie
   - Stub methods for adding entities and updating all

8. **src/managers/InputHandler.js**
   - Handles mouse position and button states
   - Keyboard state tracking
   - Angle calculation for aiming
   - Running state detection

9. **src/managers/SimulationManager.js**
   - State snapshot recording (0.1s intervals)
   - Time rewind functionality (4x speed)
   - Deterministic replay system
   - Rewind target tracking

10. **src/managers/MapManager.js**
    - Procedural map generation
    - Obstacle placement and collision
    - Fog of war rendering and updates
    - Line-of-sight raycasting
    - Human spawning with patrol routes

#### Architecture Decisions
- **Modular Design**: Separate entity classes for each type and manager classes for systems
- **Separation of Concerns**: Managers handle systems (input, entities, simulation, map), entities handle state
- **Stub Methods with Comments**: Each method includes which implementation step will complete it
- **Constants-First Approach**: All tunable values in one file for easy iteration
- **Matter.js Integration**: Prepared architecture for advanced physics and raycasting

#### Testing Results
✅ Directory structure verified complete
✅ All 10 placeholder files created successfully
✅ `constants.js` imports and logs without errors
✅ No console errors during validation

---

## Phase 1 (Continued)

### Step 3: Create Constants Configuration File ✅
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
Constants file was already created in Step 2 with comprehensive configuration values:
- **92 lines** of configurable parameters
- **13 sections** covering all game mechanics
- Values tuned for prototype based on design document

#### Validation Results
✅ Constants file imports correctly in main.js
✅ All 50+ constants accessible via CONSTANTS object
✅ Default values match game design specifications
✅ Values used in game initialization

---

### Step 4: Set Up Basic Phaser Game Configuration ✅
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
Enhanced [src/main.js](src/main.js) with production-ready Phaser initialization:

**Configuration Details**:
1. **CONSTANTS Integration**: Imports and uses CONSTANTS for canvas dimensions (800x600)
2. **Matter.js Physics**: Configured with:
   - `enableSleeping: false` - Keeps objects active
   - `gravity: { y: 0 }` - No gravity (top-down game)
   - `debug: false` - Collision visualization disabled by default (toggleable)
3. **Phaser Scene Setup**: GameScene loaded as main scene
4. **Rendering Options**:
   - `pixelArt: true` - Crisp pixel graphics
   - `antialias: false` - No blurring

**Code Structure**:
- Console logging at each initialization step (CONSTANTS, config, game instance)
- Enables verification that all components load correctly
- Debug-friendly output for developers

#### Validation Results
✅ Game initializes without errors
✅ Matter.js physics engine loads correctly
✅ Console logs show CONSTANTS values, Phaser config, game instance creation
✅ Canvas renders at 800x600 with dark background
✅ No errors in browser developer console

---

### Step 5: Implement Basic GameScene Class ✅
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
Fully implemented [src/scenes/GameScene.js](src/scenes/GameScene.js) with complete scene lifecycle:

**Constructor**:
- Initializes references to future managers (entityManager, inputHandler, simulationManager, mapManager)
- Prepares dependency injection for modular architecture

**Preload Method**:
- Framework for loading sprite assets
- Placeholder system for prototype (using Phaser primitives for now)
- Ready for future sprite integration

**Create Method**:
- Sets up Matter.js world bounds (0, 0, 800, 600)
- Creates dark background rectangle (0x1a1a1a)
- Configures camera with proper bounds and zoom
- Initializes debug keybinds for development
- Includes TODO comments for Steps 6, 8, 15, 19 (future manager initialization)
- Logs successful initialization to console

**Update Method**:
- Game loop structure with deltaTime conversion (ms to seconds)
- Framework comments indicating where entity updates will go
- Ready for integration with managers

**Debug Features**:
- Press 'D' to toggle Matter.js collision visualization
- Press 'L' to log current scene status to console
- Disabled by default (debug: false in config)

#### Code Quality
- **Comprehensive comments** explaining each phase
- **TODO markers** indicating implementation steps
- **Proper inheritance** from Phaser.Scene
- **Clean separation** of concerns
- **Logging** for validation and debugging

#### Validation Results
✅ Scene loads without errors
✅ Dark background (0x1a1a1a) displays correctly
✅ Camera initialized and positioned
✅ Debug keys respond (D for debug, L for logging)
✅ Matter.js world bounds set correctly
✅ Console shows initialization messages

---

## Phase 2: Entity System Foundation

### Step 6: Set Up Input Handling
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
- Implemented InputHandler to track mouse world position, mouse button state, and keyboard states.
- Added throttled input logging for mouse movement/button changes to aid validation.
- Implemented `getMouseAngle` and `isRunning` helpers for player control.

#### Validation Results
- Verified mouse position logging updates while moving the cursor.
- Verified mouse button state changes are reported.

---

### Step 7: Create Base Entity Class
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
- Added `src/entities/Entity.js` as a reusable base class.
- Generates placeholder textures on demand and creates sprites for entities.
- Provides shared update/destroy helpers to keep sprite state in sync.

#### Validation Results
- Base entity renders placeholder sprite without errors.

---

### Step 8: Implement Zombie Entity
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
- Zombie now extends Entity and moves forward each frame at ZOMBIE_SPEED.
- Rotation turns toward mouse at ZOMBIE_ROTATION_SPEED with reduced turning during run bursts.
- Added run bursts that accelerate to max speed then decelerate back to walk speed, with cooldown triggered by mouse press.
- Health decay applied each update until death (die remains stub for Step 12).
- EntityManager now updates zombies each frame and tracks the player zombie.
- GameScene now initializes InputHandler and EntityManager, spawns the first zombie, and follows it with the camera.
- Added WORLD_WIDTH/WORLD_HEIGHT constants and a repeating floor tile to verify camera movement.

  #### Validation Results
  - Confirmed zombie moves forward and rotates toward mouse.
  - Confirmed run acceleration/deceleration timing and cooldown behavior on mouse press.
  - Confirmed camera follow is visible with the floor tile.
  
  ---
  
### Step 9: Implement Human Entity
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
- Implemented Human as an Entity with placeholder coloring by type and optional patrol routes.
- Added basic patrol AI that rotates toward waypoints at HUMAN_ROTATION_SPEED and moves at HUMAN_PATROL_SPEED.
- Switched Human and Zombie sprites to Matter bodies (sensor) to support overlap detection.
- EntityManager now stores humans and updates them each frame.
- GameScene spawns a civilian and two patrolling humans for validation.
- Added temporary collision logging for zombie-human overlaps to verify detection correctness (removed after validation).
- Extended Entity to optionally create Matter-backed sprites for future collision work.

#### Validation Results
- Confirmed humans spawn and patrol their routes.
- Confirmed overlap detection by observing logs during validation.

---
### Step 10: Add Corpse Entity
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
- Implemented Corpse as an Entity with placeholder coloring per human type and a static Matter sensor body.
- Human death now spawns a corpse, marks the human as dead, and removes the human sprite.
- EntityManager stores corpses and keeps them ordered by creation time for future reanimation logic.
- Added a debug `K` key to kill the nearest human to validate corpse spawning.

#### Validation Results
- Confirmed pressing `K` kills a nearby human and spawns a corpse at the correct location.

---
## Phase 4: Core Mechanics

### Step 11: Implement Bite Sequence
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
- Added zombie bite state tracking (timer, target) and immobilization during bites.
- Human bite handling now supports multiple zombies biting the same human; each new bite resets all bite timers.
- Zombie bite completion restores zombie health and resolves human death when all bites complete.
- Bite initiation now requires being within a run burst (and above `ZOMBIE_SPEED`), with a red tint while above that threshold for feedback.
- Zombies stay tinted red while actively biting, and humans tint red while being bitten for clarity.

#### Validation Results
- Verified zombies stop moving while biting and health restores after bite completion.
- Verified multiple zombies can bite the same human and reset bite timers.

---

### Step 12: Add Zombie Health System
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
- Implemented health decay per second, damage intake, and death handling for zombies.
- Zombies stop contributing to bites on death and visually tint to indicate death state.

#### Validation Results
- Verified health decays over time and death triggers at zero health.

---

### Step 13: Implement Human Combat
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
- Added weapon models for melee and ranged combat with cooldown, reload, and spread behavior.
- Implemented per-type AI: civilians/bombers flee, militia melee, police/swat/spec-ops ranged fire.
- Added LOS check hook via MapManager (defaults to visible without map).
- Humans halt movement while reloading or being bitten.

#### Validation Results
- Verified police and militia engage nearby zombies with their weapon behaviors.
- Verified humans stop moving while being bitten.

---

### Step 14: Add Bullet System
**Status**: Completed
**Date**: January 8, 2026

#### What Was Done
- Implemented Bullet entity movement, trails, and obstacle/bounds handling.
- EntityManager now registers bullets, updates them, and applies collision damage to zombies/humans.

#### Validation Results
- Verified bullets travel, leave trails, and deactivate on impact or world bounds.

---
## Art Pipeline Updates (Spritesheets and Scaling)

**Status**: Completed
**Date**: January 9, 2026

#### What Was Done
- Added zombie and cop sprite assets in `assets/zombie` and `assets/cop` with directional idle frames.
- Implemented a sprite preprocessing pipeline in `scripts/`:
  - `resize-zombie-sprites.ps1` now parameterized for any asset folder, with optional no-crop mode and single-file targeting.
  - `build-zombie-spritesheet.ps1` now builds spritesheets for any prefix and auto-sorts by angle.
  - `build-all-spritesheets.ps1` rebuilds both zombie and cop sheets from source art.
- Zombies and humans now use spritesheets with frame-based facing and horizontal flipping.
- Added `cop-corpse.png` processing and switched corpse rendering to the scaled cop corpse sprite.
- Standardized in-world size for zombies and humans via `ZOMBIE_SPRITE_SIZE` and `HUMAN_SPRITE_SIZE` (64x64), while source spritesheets use 256px frames.

#### Validation Results
- Verified spritesheets build successfully for zombie and cop assets.
- Verified zombies and humans swap facing frames and flip correctly in motion.
- Verified corpse uses the scaled cop corpse sprite.

#### How to Refresh Sprites
```
powershell -ExecutionPolicy Bypass -File zombietime-prototype/scripts/build-all-spritesheets.ps1
```
For a single asset folder:
```
powershell -ExecutionPolicy Bypass -File zombietime-prototype/scripts/resize-zombie-sprites.ps1 -AssetName cop -SpritesheetName cop-idle-spritesheet.png
powershell -ExecutionPolicy Bypass -File zombietime-prototype/scripts/build-zombie-spritesheet.ps1 -AssetName cop -Prefix cop -OutputName cop-idle-spritesheet.png
```

---
## Summary of Phase 1 Completion

**All 5 steps of Phase 1 are now complete**:
- ✅ Step 1: Vite project initialized with dependencies
- ✅ Step 2: Directory structure and placeholder files created
- ✅ Step 3: Constants configuration file validated
- ✅ Step 4: Phaser game configuration with Matter.js
- ✅ Step 5: GameScene implementation complete

  **Current State**:
  - Game successfully initializes at 800x600 resolution
  - Matter.js physics engine ready for entity interactions
  - Foundation ready for Steps 6-10 (entity system and basic mechanics)
  - Input handling and base entity system implemented (Steps 6-7)
  - Player zombie movement, run bursts, and camera follow implemented (Step 8)
  - Basic human patrol AI and overlap logging implemented (Step 9)
  - Corpse entity creation on human death implemented (Step 10)
  - All code well-documented for future developers
  - Console logging enables easy validation of each component
 
 **Next Phase**: 
 **Step 11** will focus on:
 - Bite system (Step 11)

---

## Phase 5: Map and Environment (Procedural Generation)

### Step 16: Create Map Manager
**Status**: Completed
**Date**: January 9, 2026

#### What Was Done
- Implemented deterministic procedural generation in `MapManager`:
  - Graveyard spawn zone with reachability flood-fill gate.
  - Building placement (movement + LOS blockers) with spacing and retry logic.
  - Low obstacle placement (movement-only blockers).
  - Walkable grid and reachability grid generation.
  - Human spawning with weighted distributions, clustering templates, and difficulty bands.
  - Patrol route generation with route spacing checks.
- Added seeded RNG via `seedrandom` and wired `scene.rng` for deterministic AI spreads.
- Integrated MapManager into `GameScene` to spawn player and humans from `MapData`.
- Added fog-of-war render texture with soft-edge blur brush and constants for tuning.
- Added debug cheats:
  - `I` toggles zombie invincibility.
  - `F` toggles fog-of-war visibility.
- Added collision radius constants (32px) and sliding collision response against buildings/obstacles.
- Updated bullets to stop only on LOS blockers (buildings), not low obstacles.

#### Validation Results
- Deterministic map output with stable seed.
- Humans spawn on reachable cells outside blockers.
- Fog-of-war clears around zombies with softened edges.
- Character movement slides along obstacles without erratic jumps after fix.

---

## Phase 5 (Continued): Physics Collision Migration

### Matter.js Collision Migration
**Status**: Completed
**Date**: January 9, 2026

#### What Was Done
- Migrated zombie/human movement collision to Matter.js bodies using 32px radius circles.
- Buildings/obstacles now use Matter collision categories (buildings collide with actors + bullets; low obstacles collide with actors only).
- Bullets now use Matter for world collision and are destroyed on building hits via collision events.
- Updated entity syncing to read positions from Matter bodies and keep sprite rotation decoupled from facing frames.
- Added per-tick velocity scaling for Matter bodies to preserve px/sec movement rates.
- Bite range now accounts for collision radii.

#### Validation Results
- Zombie/human movement speed matches original px/sec tuning.
- Sprites no longer rotate; facing remains sprite-sheet-driven.
- Bullet hits buildings reliably; low obstacles do not block bullets.

---

## Phase 6: Fixed-Step Simulation

### Fixed-Step Simulation and Render Interpolation
**Status**: Completed
**Date**: January 9, 2026

#### What Was Done
- Implemented fixed-step ticking (default 30hz) with an accumulator in `SimulationManager`.
- Split entity updates into simulation vs render passes in `EntityManager` to support interpolation.
- Added previous-state tracking and render interpolation in `Entity` to decouple sim state from visuals.
- Converted actors to use hidden Matter bodies plus visible sprites, keeping Matter as authoritative sim state.
- Aligned Matter timing with the fixed-step rate by setting Matter base delta at scene init.
- Fixed velocity scaling to use fixed-step seconds so human flee speed now matches config values.

#### Validation Results
- Confirmed zombies no longer outrun fleeing humans at default speeds.
- Verified smooth movement at 30hz with interpolated rendering.

---

## Replay AI Follow-Up

**Status**: Deferred

#### Note
AI takeover after replay data ends is deferred. When replays are exhausted, zombies will remain stationary until AI behavior is implemented later.

---

## Phase 6: Time Rewinding (Replay Logging)

**Status**: In Progress
**Date**: January 9, 2026

#### What Was Done
- Added replay logging for player-controlled zombies and restored logs across rewinds.
- Implemented replay control mode for previous zombies after rewind; they follow recorded inputs.
- Zombies remain stationary after replay data ends (AI takeover deferred).
- Recorded biteStart events and replayed bite actions deterministically during replays.
- Queued replay bite actions and applied them in post-physics to match live bite timing; replay zombies no longer trigger proximity-based bites.
- Added a tiny replay bite range tolerance (`REPLAY_BITE_TOLERANCE = 0.05`) to absorb floating point drift after rewinds.


---

## Phase 7: Zombie AI Navigation + Debug Tooling

**Status**: Completed
**Date**: January 10, 2026

#### What Was Done
- Aligned map generation to a 64x64 navigation grid and added a 64px non-traversable border.
- Added a per-frame human distance field (multi-source BFS) over the navigation grid.
- Implemented AI zombie steering toward lower-distance neighbor cells with deterministic fallback directioning.
- Added LOS gating so AI only aims directly at humans when there is a clear line of sight; otherwise it follows the grid.
- Added a debug heatmap overlay for the distance grid and a right-click cheat to spawn AI zombies at the cursor.
- Updated the in-game Cheat/Debug pane to list new controls.

#### Validation Results
- Verified AI zombies use grid navigation and no longer stick in tight corridors when LOS is blocked.
- Verified heatmap toggle (H) shows grid distances and RMB spawns AI zombies at the cursor.

---

## Phase 8: Combat and Bullet Behavior Refinements

### Step 18: Raycast Bullets, Aim Constraints, and Blocking Checks
**Status**: Completed
**Date**: January 11, 2026

#### What Was Done
- Rebuilt the `Bullet` entity to skip Matter.js entirely, advance by velocity each sim tick, and raycast the segment against both humans and buildings to impact at the earliest hit.
- Added precise segment-vs-AABB math to `MapManager` so LOS blockers return accurate intersection fractions and colored buildings brown/light-grey obstacles for easier visualization.
- Taught human ranged AI to respect LOS: they now refuse to fire through buildings or other humans, and humans also skip zombies that are blocked by an LOS building.
- Added guard clauses so reloads only start after the firing cooldown clears.
- Recorded `pendingReload` state in `RangedWeapon` snapshots so the AI's reload timing stays deterministic.
- Documented the above in `EntityManager`/`MapManager` so future changes to physics/lighting can reuse the raycast helpers.

#### Validation Results
- Verified bullets travel to the first blocker, leave trails, and still tag zombies between their previous and new position.
- Confirmed humans only fire when their heading is lined up, no buildings block their sight, and another human standing between them and a zombie stops the shot.
- Confirmed reload no longer overlaps cooldown in simulation logs, and map visualization shows brown buildings with light-grey obstacles.
