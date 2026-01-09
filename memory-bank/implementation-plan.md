# ZOMBIETIME Implementation Plan

This plan provides step-by-step instructions for implementing the ZOMBIETIME prototype. Each step is small, specific, and includes a validation test. Follow the tech stack recommendations in `tech-stack.md` and game mechanics in `game-design-document.md`.

All game constants (speeds, durations, radii, etc.) should be adjustable and defined in a separate `constants.js` file loaded at startup. Use reasonable prototype defaults based on the design document.

**Additional Notes for Clarity**:
- **Assets**: For prototype, use placeholder graphics (colored rectangles/shapes) instead of sprites if/when it improves clarity.
- **Manual Triggers**: Use keyboard shortcuts (e.g., press 'K' to kill nearest human for testing).
- **Logging**: Use console.log for validation tests.
- **Deterministic RNG**: Install and use `seedrandom` library for seeded generation.
- **Line-of-Sight and Collision**: Use Matter.js physics engine (install via npm) for raycasting LOS checks and advanced collision detection. Configure Phaser to use 'matter' physics instead of 'arcade'.
- **Phaser Version**: Use latest Phaser 3.x.
- **Profiling**: Use browser dev tools for performance checks.

**Priority Update**:
We will implement procedural map generation (Steps 19-21) before the time rewinding system (Steps 15-18). See `procgen-technical-plan.md` for the detailed map generation approach.
Time rewinding and fixed-step simulation details live in `rewind-technical-plan.md` and `fixedstep-technical-plan.md`.

## Phase 1: Project Setup and Basic Structure

### Step 1: Initialize Vite Project
Create a new Vite project with vanilla JavaScript template. Install Phaser.js and matter.js as dependencies. Set up the basic HTML entry point.

**Validation Test**: Run `npm run dev` and open the browser. Confirm the page loads without errors and displays a blank canvas.

### Step 2: Create Project Directory Structure
Organize folders for scenes, entities, managers, and assets. Create placeholder files for core classes (GameScene, Zombie, Human, etc.). Suggested structure:
- src/
  - scenes/
  - entities/
  - managers/
  - assets/
  - constants.js

**Validation Test**: List the directory contents and verify all expected folders and empty files exist.

### Step 3: Create Constants Configuration File
Create `constants.js` with adjustable game values. Include defaults like:
- ZOMBIE_SPEED: 100 (pixels/second)
- ZOMBIE_ROTATION_SPEED: 180 (degrees/second)
- BITE_DURATION: 0.5 (seconds)
- ZOMBIE_HEALTH_DECAY: 1 (per second)
- REWIND_SPEED_MULTIPLIER: 4
- FOG_VISIBILITY_RADIUS: 150 (pixels)
- BULLET_SPEED: 500 (pixels/second)
- And values for all weapons, AI radii, etc.

**Validation Test**: Import constants.js in main.js and log a few values to console. Confirm they load without errors.

### Step 4: Set Up Basic Phaser Game Configuration
Configure Phaser with canvas dimensions (800x600), enable Matter.js physics for advanced collision and raycasting, and load the main GameScene. Install matter.js if needed.

**Validation Test**: Run the game and check browser console for no Phaser initialization errors. Canvas should appear on the page.

## Phase 2: Core Game Scene and Rendering

### Step 5: Implement Basic GameScene Class
Create a Phaser Scene class with preload, create, and update methods. Add a simple background sprite or color.

**Validation Test**: Run the game and verify the scene loads with the background visible. No console errors.

### Step 6: Add Camera Controls
Center the camera on a fixed point initially. Implement basic camera following logic for later entity tracking.

**Validation Test**: Run the game and confirm the camera view matches the configured dimensions. Pan the camera programmatically and verify smooth movement.

### Step 7: Set Up Input Handling
Add mouse input detection for position and button states. Create an InputHandler class to manage controls.

**Validation Test**: Run the game, move the mouse, and log input coordinates. Confirm mouse button press detection works.

## Phase 3: Entity System Foundation

### Step 8: Create Base Entity Class
Implement a base Entity class with position, rotation, and update methods. Use Phaser sprites for rendering.

**Validation Test**: Instantiate an entity in the scene and verify it appears on screen at the correct position.

### Step 9: Implement Zombie Entity
Create Zombie class extending Entity. Add movement logic: always move forward at ZOMBIE_SPEED unless blocked, with rotation toward mouse at ZOMBIE_ROTATION_SPEED degrees/second.

**Validation Test**: Place a zombie in the scene, run the game, and verify it moves forward continuously. Rotate mouse and confirm zombie turns toward it.

### Step 10: Implement Human Entity
Create Human class with basic AI: stationary or patrolling. Add Matter.js collision bodies for zombies.

**Validation Test**: Add humans to the scene and verify they spawn at correct positions. Test collision by moving zombie into human and confirm overlap detection.

### Step 11: Add Corpse Entity
Create Corpse class as a static entity. Implement spawning from human death.

**Validation Test**: Trigger human death (manually) and verify a corpse appears at the human's position.

## Phase 4: Core Mechanics

### Step 12: Implement Bite Sequence
Add bite logic to Zombie: on collision with human, start BITE_DURATION immobile animation. Allow multiple zombies to bite simultaneously.

**Validation Test**: Move zombie to collide with human and verify bite animation plays. Zombie should stop moving during bite.

### Step 13: Add Zombie Health System
Implement hitpoints that decrease by ZOMBIE_HEALTH_DECAY per second and restore on bite completion. Handle zombie death.

**Validation Test**: Run the game and monitor zombie health. Confirm it decreases gradually and resets after bite. Verify death triggers when health reaches zero.

### Step 14: Implement Human Combat
Add weapon classes (Melee, Ranged) with cooldowns and attacks. Use Matter.js raycasting for line-of-sight checks. Implement different human types (Civilian, Police, etc.).

**Validation Test**: Spawn a Police human near zombie and verify it fires bullets toward the zombie. Confirm bullet trajectory and collision.

### Step 15: Add Bullet System
Create Bullet class with Matter.js physics at BULLET_SPEED, trails, and collision. Handle blocking by obstacles using raycasting.

**Validation Test**: Fire bullets and verify they travel in straight lines, leave trails, and destroy on obstacle collision.

## Phase 5: Map and Environment

### Step 16: Create Map Manager
Implement seeded procedural map generation based on `procgen-technical-plan.md`. Generate buildings (movement + LOS blockers), low obstacles (movement blockers only), and reserve a graveyard spawn zone. Add Matter.js static bodies for movement blockers and track LOS blockers for raycasting.

**Validation Test**: Generate a map with a fixed seed and verify identical results across runs. Confirm the graveyard is clear, buildings/obstacles are placed, and zombies cannot pass movement blockers.

### Step 17: Add Fog of War
Implement visibility system with render textures. Clear fog in FOG_VISIBILITY_RADIUS around zombies persistently.

**Validation Test**: Run the game with fog enabled and verify areas around zombies become visible. Confirm fog persists across rewinds.

### Step 18: Implement Procedural Human Spawning
Add algorithms to place humans using weighted type distribution, clustering rules, and a difficulty gradient based on distance from the graveyard. Ensure all humans are reachable from the graveyard and patrol routes avoid buildings and other patrol paths.

**Validation Test**: Generate map and verify humans spawn on reachable cells outside buildings, match configured distributions, and patrol routes avoid blockers and other patrol groups.

## Phase 6: Time Rewinding System
Refer to `fixedstep-technical-plan.md` and `rewind-technical-plan.md` for detailed implementation guidance throughout this phase.

### Step 19: Create Simulation Manager
Implement state snapshot recording every 0.1s. Store entity positions, health, and actions. Follow `fixedstep-technical-plan.md` for the fixed-step loop and sim/render separation, and `rewind-technical-plan.md` for snapshot and replay details.

**Validation Test**: Run simulation and check that snapshots are created at regular intervals. Log snapshot data to verify completeness.

### Step 20: Implement Time Rewind Logic
Add rewind function to restore from snapshots at REWIND_SPEED_MULTIPLIER speed. Handle camera panning during rewind.

**Validation Test**: Trigger rewind manually and verify simulation state restores correctly. Confirm 4x speed playback and camera movement.

### Step 21: Add Reanimation Sequence
On zombie death, select oldest unreanimated corpse and rewind to 1s after its creation. Convert corpse to player-controlled zombie.

**Validation Test**: Kill a zombie, ensure rewind occurs, and verify new zombie spawns at corpse location under player control.

### Step 22: Implement Replay System
During rewinds, replay previous zombie actions deterministically. Switch to AI when replay ends.

**Validation Test**: After reanimation, verify previous zombies replay their recorded actions exactly. Confirm AI takeover when timeline exhausted.

**Note**: AI takeover after replay ends is deferred; zombies will remain stationary once their replay data ends until AI behavior is implemented later.

## Phase 7: Advanced Features

### Step 23: Add Weapon Variety
Implement all weapon types (Molotov, Shotgun, Rifle) with specific behaviors and effects.

**Validation Test**: Spawn each human type and verify unique weapon mechanics (e.g., Molotov fire area, shotgun spread).

### Step 24: Implement Fire Effects
Add fire entities that damage units and destroy corpses. Include particle effects.

**Validation Test**: Trigger fire (via Molotov) and verify it kills nearby units and prevents corpse reanimation.

### Step 25: Add UI Overlay
Implement health display, game state indicators, and win/loss conditions.

**Validation Test**: Run the game and verify UI updates correctly (e.g., health bar decreases, win message on all humans infected).

### Step 26: Optimize Performance
Add object pooling for bullets/particles. Leverage Matter.js spatial partitioning for collision detection.

**Validation Test**: Run with many entities (>50) and verify 60 FPS maintained. Profile and confirm no performance degradation.

## Phase 8: Testing and Polish

### Step 27: Implement Deterministic Testing
Add seeded RNG and test replay consistency across multiple runs.

**Validation Test**: Run the same scenario multiple times with fixed seed and verify identical outcomes.

### Step 28: Add Debug Features
Implement collision bounds visualization and state logging for development.

**Validation Test**: Enable debug mode and verify collision shapes and entity states display correctly.

### Step 29: Final Integration Test
Play through a complete game loop: infect humans, die, rewind, reanimate, build horde, win.

**Validation Test**: Successfully complete a full game session without crashes or logic errors. Confirm all mechanics interact correctly.

### Step 30: Documentation Update
Update `AGENTS.md` with any new patterns discovered during implementation.

**Validation Test**: Review the instructions file and verify it accurately reflects the implemented codebase.

### Step 31: Deployment Preparation
Configure for static hosting and test build process.

**Validation Test**: Build the project and deploy to a static host. Verify the game runs correctly in production environment.
