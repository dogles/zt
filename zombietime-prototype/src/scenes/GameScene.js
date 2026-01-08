import Phaser from 'phaser';
import { CONSTANTS } from '../constants.js';

/**
 * GameScene - Main Phaser scene for ZOMBIETIME
 * Manages the game world, camera, input, entity updates, and rendering.
 * 
 * Implementation Steps:
 * - Step 5: Basic scene setup with preload, create, and update methods
 * - Step 6+: Add entity managers, input handling, collision system
 */
export default class GameScene extends Phaser.Scene {
  constructor() {
    super();
    this.entityManager = null;
    this.inputHandler = null;
    this.simulationManager = null;
    this.mapManager = null;
  }

  /**
   * Step 5: Preload phase - load assets
   * Currently using placeholder graphics (colored shapes)
   * TODO: Replace with actual sprite assets when graphics are ready
   */
  preload() {
    console.log('📦 GameScene: Preload phase started');
    // Asset loading will go here in future steps
    // For now, using Phaser primitive graphics
  }

  /**
   * Step 5: Create phase - initialize game state, managers, and entities
   */
  create() {
    console.log('🎬 GameScene: Create phase started');

    // Set world bounds
    this.matter.world.setBounds(0, 0, CONSTANTS.CANVAS_WIDTH, CONSTANTS.CANVAS_HEIGHT);

    // Step 5: Create background
    const background = this.add.rectangle(
      CONSTANTS.CANVAS_WIDTH / 2,
      CONSTANTS.CANVAS_HEIGHT / 2,
      CONSTANTS.CANVAS_WIDTH,
      CONSTANTS.CANVAS_HEIGHT,
      0x1a1a1a // Dark background
    );
    background.setDepth(0);
    console.log('✓ Background created');

    // TODO: Step 6 - Initialize InputHandler
    // TODO: Step 8 - Initialize EntityManager
    // TODO: Step 15 - Initialize SimulationManager
    // TODO: Step 19 - Initialize MapManager

    // Step 5: Setup camera to follow player (will be updated when player zombie exists)
    this.cameras.main.setBounds(0, 0, CONSTANTS.CANVAS_WIDTH, CONSTANTS.CANVAS_HEIGHT);
    this.cameras.main.setZoom(1);
    console.log('✓ Camera configured');

    // Initialize event listeners for debugging
    this.setupDebugKeybinds();
    
    console.log('✓ GameScene fully initialized');
  }

  /**
   * Step 5: Update phase - called every frame
   * Handles game loop: input -> update -> collision -> render
   */
  update(time, deltaTime) {
    // Convert deltaTime from milliseconds to seconds
    const dt = deltaTime / 1000;

    // TODO: Step 6 - Update InputHandler
    // TODO: Step 8 - Update all entities (Zombies, Humans, Corpses)
    // TODO: Step 15 - Update SimulationManager (snapshots, rewind)
    // TODO: Step 19 - Update MapManager (fog of war)
  }

  /**
   * Setup debug keybinds for testing
   * These will be removed in final version
   */
  setupDebugKeybinds() {
    // Press 'D' to toggle debug mode
    this.input.keyboard.on('keydown-D', () => {
      this.matter.world.debug = !this.matter.world.debug;
      console.log('🐛 Debug mode:', this.matter.world.debug ? 'ON' : 'OFF');
    });

    // Press 'L' to log scene status
    this.input.keyboard.on('keydown-L', () => {
      console.log('📊 Scene Status:', {
        time: this.sys.game.getTime(),
        width: CONSTANTS.CANVAS_WIDTH,
        height: CONSTANTS.CANVAS_HEIGHT,
        physicsEngine: CONSTANTS.PHYSICS_ENGINE
      });
    });
  }
}