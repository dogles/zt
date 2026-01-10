# Tech Stack Recommendation for ZOMBIETIME Prototype

## Overview
Based on the game design document for ZOMBIETIME, this document recommends a tech stack for creating a web browser-based prototype. The game requires 2D rendering, real-time simulation, deterministic AI, time manipulation mechanics, and procedural generation—all runnable in a PC web browser.

## Recommended Tech Stack

### Core Framework: Phaser.js 3
- **Why**: Mature HTML5 2D game framework specifically designed for browser games like ZOMBIETIME
- **Key Features**:
  - Built-in sprite management, physics (Arcade Physics for collision detection)
  - Input handling (mouse/keyboard)
  - Scene management for game states (playing, rewinding, etc.)
  - Camera controls for top-down scrolling view
  - Particle systems for effects (fire, bullet trails)
- **Simplicity**: Handles 90% of game infrastructure, letting you focus on ZOMBIETIME-specific logic

### Language: JavaScript (ES6+)
- **Why**: Native browser support, excellent for game loops and real-time updates
- **Deterministic Simulation**: Use fixed-point arithmetic for time rewinding to ensure replay consistency
- **Modular Code**: Organize into classes (Zombie, Human, GameState, etc.)

### Development Tools
- **Bundler**: Vite - Fast development server with hot reload
- **Editor**: VS Code with JavaScript extensions
- **Version Control**: Git

### Hosting/Deployment
- **Static Hosting**: GitHub Pages, Netlify, or Vercel for easy browser deployment
- **No Backend Required**: Pure client-side game

## Architecture Approach

### Game Loop Structure
```
Game Scene (Phaser)
├── Simulation Manager (handles time rewinding/deterministic replay)
├── Entity Manager (zombies, humans, corpses)
├── Map Manager (procedural generation, fog-of-war)
├── Input Handler (mouse rotation, run input)
└── UI Overlay (health, game state)
```

### Key Implementation Patterns
- **Deterministic AI**: Use seeded random number generators for patrol routes and AI decisions
- **Time Rewinding**: Store game state snapshots at regular intervals, replay actions deterministically
- **Fog of War**: Use Phaser's render textures or tilemaps with visibility masks
- **Procedural Generation**: Implement building placement and human spawning algorithms

## Getting Started

1. Initialize project with Vite:
   ```bash
   npm create vite@latest zombietime-prototype -- --template vanilla
   cd zombietime-prototype
   npm install phaser
   ```

2. Basic Phaser setup in `main.js`:
   ```javascript
   import Phaser from 'phaser';
   import GameScene from './scenes/GameScene.js';

   const config = {
     type: Phaser.AUTO,
     width: 800,
     height: 600,
     scene: [GameScene],
     physics: { default: 'arcade' }
   };

   new Phaser.Game(config);
   ```

3. Implement core classes following the design document's entity relationships

## Alternatives Considered

- **Vanilla Canvas API**: Too low-level, would require implementing physics, input, and rendering from scratch
- **Three.js/WebGL**: Overkill for 2D, adds complexity without benefits for this game type
- **React + Canvas**: Unnecessary abstraction layer for a real-time game loop
- **Unity WebGL**: Powerful but requires Unity license and larger bundle size

## Performance Considerations
- Target 60 FPS with Phaser's optimized rendering
- Use object pooling for bullets, particles, and entities
- Implement spatial partitioning for collision detection with many units
- Profile with browser dev tools to optimize fog-of-war rendering

This stack provides the simplest path to a working prototype while being robust enough to handle ZOMBIETIME's complex mechanics like time rewinding and deterministic simulation.
