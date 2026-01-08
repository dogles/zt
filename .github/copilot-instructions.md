# ZOMBIETIME AI Coding Guidelines

## Project Overview
ZOMBIETIME is a 2D top-down zombie infection game with time-rewinding mechanics. Player controls zombies that infect humans, creating corpses that can be reanimated into replaying "ghost" zombies to build a horde. See `game-design-document.md` for detailed mechanics.

## Architecture
- **Framework**: Phaser.js 3 for 2D rendering, physics, and input handling
- **Language**: JavaScript ES6+ with class-based entity organization
- **Simulation**: Deterministic AI using seeded random number generators for replay consistency
- **Time Rewinding**: Store state snapshots; replay actions deterministically at 4x speed

### Core Components
- **GameScene**: Main Phaser scene managing camera, input, and entity updates
- **SimulationManager**: Handles time rewinding, state snapshots, and deterministic replay
- **EntityManager**: Manages zombies, humans, corpses with collision detection
- **MapManager**: Procedural generation of buildings, obstacles, and fog-of-war visibility
- **InputHandler**: Mouse rotation, running toggle, bite initiation

## Key Patterns
- **Deterministic Behavior**: Use `Math.seedrandom()` for patrol routes and AI decisions (e.g., human fleeing at fixed speed)
- **Fixed-Point Math**: Avoid floating-point drift in time calculations; use integers for positions/rotations
- **State Snapshots**: Record entity positions, health, and actions every 0.1s for rewinding
- **Entity Classes**: Follow design doc hierarchy - Zombie, Human types (Civilian, Police, etc.), Corpse
- **Fog of War**: Use Phaser render textures; visibility radius around zombies, persistent across rewinds

## Development Workflow
- **Setup**: `npm create vite@latest zombietime-prototype -- --template vanilla && npm install phaser`
- **Run**: `npm run dev` for Vite hot reload
- **Debug**: Use browser dev tools; enable Phaser debug mode for collision bounds
- **Deterministic Testing**: Seed RNG with fixed value (e.g., 12345) to verify replay consistency
- **Performance**: Object pool bullets/particles; spatial partitioning for >50 entities

## Conventions
- **Entity Updates**: All entities update in fixed 60 FPS loop, even during rewinds
- **Collision**: Arcade physics for movement; custom logic for bite sequences and weapon arcs
- **Weapons**: Implement cooldown/reload timers; bullets as Phaser sprites with trails
- **Reanimation**: Pan camera to corpse; restart simulation from snapshot +1s after creation
- **Win/Loss**: Check human count vs. available corpses each frame

## Examples
- **Zombie Movement**: Always forward unless blocked; rotate toward mouse at 180°/s, reduced when running
- **Bite Sequence**: 0.5s immobile animation; multiple zombies can bite same human, restarting timers
- **Human AI**: Police fires 6-round pistol with deterministic spread; reloads for 1s when empty
- **Time Rewind**: Rewind to corpse creation +1s; replay all zombie actions, switch to AI if timeline exhausted

Reference `tech-stack.md` for framework choices and `game-design-document.md` for entity behaviors.