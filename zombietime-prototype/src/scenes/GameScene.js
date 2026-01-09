import Phaser from 'phaser';
import { CONSTANTS } from '../constants.js';
import InputHandler from '../managers/InputHandler.js';
import EntityManager from '../managers/EntityManager.js';
import Zombie from '../entities/Zombie.js';
import Human from '../entities/Human.js';
import zombieIdleSheetUrl from '../../assets/zombie/zombie-idle-spritesheet.png';
import copIdleSheetUrl from '../../assets/cop/cop-idle-spritesheet.png';
import copCorpseUrl from '../../assets/cop/cop-corpse.scaled.png';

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
   * Loads sprite assets for entities
   */
  preload() {
    console.log('GameScene: Preload phase started');
    this.load.spritesheet('zombie-idle', zombieIdleSheetUrl, {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet('cop-idle', copIdleSheetUrl, {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.image('cop-corpse', copCorpseUrl);
  }

  /**
   * Step 5: Create phase - initialize game state, managers, and entities
   */
  create() {
    console.log('GameScene: Create phase started');

    // Set world bounds
    this.matter.world.setBounds(0, 0, CONSTANTS.WORLD_WIDTH, CONSTANTS.WORLD_HEIGHT);

    // Step 5: Create a simple repeating floor so camera movement is visible
    const floorTextureKey = 'floor-tile';
    if (!this.textures.exists(floorTextureKey)) {
      const graphics = this.make.graphics({ x: 0, y: 0, add: false });
      graphics.fillStyle(0x1e1e1e, 1);
      graphics.fillRect(0, 0, 64, 64);
      graphics.fillStyle(0x222222, 1);
      graphics.fillRect(0, 0, 32, 32);
      graphics.fillRect(32, 32, 32, 32);
      graphics.lineStyle(1, 0x2a2a2a, 1);
      graphics.strokeRect(0, 0, 64, 64);
      graphics.generateTexture(floorTextureKey, 64, 64);
      graphics.destroy();
    }

    const floor = this.add.tileSprite(
      0,
      0,
      CONSTANTS.WORLD_WIDTH,
      CONSTANTS.WORLD_HEIGHT,
      floorTextureKey
    );
    floor.setOrigin(0, 0);
    floor.setDepth(0);
    console.log('Floor created');

    // Step 6: Initialize InputHandler
    this.inputHandler = new InputHandler(this);

    // Step 8: Initialize EntityManager
    this.entityManager = new EntityManager(this);

    // Step 7/8: Create initial player zombie
    const startX = CONSTANTS.WORLD_WIDTH / 2;
    const startY = CONSTANTS.WORLD_HEIGHT / 2;
    const playerZombie = new Zombie(this, startX, startY);
    this.entityManager.addZombie(playerZombie);

    const civilian = new Human(this, startX + 180, startY - 120, 'civilian');
    const patrolRouteOne = [
      { x: startX - 260, y: startY - 80 },
      { x: startX - 180, y: startY - 80 },
      { x: startX - 180, y: startY + 20 },
      { x: startX - 260, y: startY + 20 },
    ];
    const patrolRouteTwo = [
      { x: startX + 120, y: startY + 160 },
      { x: startX + 200, y: startY + 160 },
      { x: startX + 200, y: startY + 240 },
      { x: startX + 120, y: startY + 240 },
    ];
    const police = new Human(this, startX - 220, startY - 30, {
      type: 'police',
      patrolRoute: patrolRouteOne,
    });
    const militia = new Human(this, startX + 160, startY + 200, {
      type: 'militia',
      patrolRoute: patrolRouteTwo,
    });

    this.entityManager.addHuman(civilian);
    this.entityManager.addHuman(police);
    this.entityManager.addHuman(militia);
    console.log('Humans spawned:', this.entityManager.humans.length);
    // TODO: Step 15 - Initialize SimulationManager
    // TODO: Step 19 - Initialize MapManager

    // Step 5: Setup camera to follow player (will be updated when player zombie exists)
    this.cameras.main.setBounds(0, 0, CONSTANTS.WORLD_WIDTH, CONSTANTS.WORLD_HEIGHT);
    this.cameras.main.setZoom(1);
    if (this.entityManager.playerZombie && this.entityManager.playerZombie.sprite) {
      this.cameras.main.startFollow(this.entityManager.playerZombie.sprite);
    }
    console.log('Camera configured');

    // Initialize event listeners for debugging
    this.setupDebugKeybinds();
    
    console.log('GameScene fully initialized');
  }

  /**
   * Step 5: Update phase - called every frame
   * Handles game loop: input -> update -> collision -> render
   */
  update(time, deltaTime) {
    // Convert deltaTime from milliseconds to seconds
    const dt = deltaTime / 1000;

    if (this.inputHandler) {
      this.inputHandler.update();
    }

    if (this.entityManager) {
      this.entityManager.updateAll(dt, this.inputHandler);
    }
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
      console.log('Debug mode:', this.matter.world.debug ? 'ON' : 'OFF');
    });

    // Press 'L' to log scene status
    this.input.keyboard.on('keydown-L', () => {
      console.log('Scene Status:', {
        time: this.sys.game.getTime(),
        width: CONSTANTS.CANVAS_WIDTH,
        height: CONSTANTS.CANVAS_HEIGHT,
        physicsEngine: CONSTANTS.PHYSICS_ENGINE
      });
    });

    // Press 'K' to kill the nearest human (debug helper for corpses)
    this.input.keyboard.on('keydown-K', () => {
      const playerZombie = this.entityManager?.playerZombie;
      const humans = this.entityManager?.humans?.filter((human) => human.isAlive);

      if (!playerZombie || !humans || humans.length === 0) {
        console.log('Debug: no living humans to kill.');
        return;
      }

      const zombieX = playerZombie.x;
      const zombieY = playerZombie.y;
      let nearestHuman = null;
      let nearestDistanceSq = Infinity;

      for (const human of humans) {
        const dx = human.x - zombieX;
        const dy = human.y - zombieY;
        const distanceSq = dx * dx + dy * dy;
        if (distanceSq < nearestDistanceSq) {
          nearestDistanceSq = distanceSq;
          nearestHuman = human;
        }
      }

      if (nearestHuman) {
        nearestHuman.die();
        console.log('Debug: killed human', { type: nearestHuman.type });
      }
    });
  }
}
