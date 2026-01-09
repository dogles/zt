import Phaser from 'phaser';
import { CONSTANTS } from '../constants.js';
import InputHandler from '../managers/InputHandler.js';
import EntityManager from '../managers/EntityManager.js';
import SimulationManager from '../managers/SimulationManager.js';
import MapManager from '../managers/MapManager.js';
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
    this.rng = null;
    this.debugInvincibleZombies = false;
    this.debugHideFog = false;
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
    if (this.matter?.world) {
      this.matter.world.autoUpdate = false;
    }
    const matter = Phaser?.Physics?.Matter?.Matter;
    if (matter?.Common && matter?.Body) {
      const baseDelta =
        CONSTANTS.MATTER_BASE_DELTA ??
        (CONSTANTS.FIXED_STEP_HZ ? 1000 / CONSTANTS.FIXED_STEP_HZ : 1000 / 60);
      matter.Common._baseDelta = baseDelta;
      matter.Body._baseDelta = baseDelta;
    }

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

    // Step 19: Initialize SimulationManager
    this.simulationManager = new SimulationManager(this);

    // Step 19: Initialize MapManager and generate map
    this.mapManager = new MapManager(this);
    const mapData = this.mapManager.generateMap(CONSTANTS.MAP_SEED);
    this.rng = this.mapManager.rng;
    if (this.mapManager.setFogHidden) {
      this.mapManager.setFogHidden(this.debugHideFog);
    }

    if (this.matter?.world) {
      this.matter.world.on('collisionstart', this.handleMatterCollision, this);
    }

    // Step 7/8: Create initial player zombie at graveyard spawn
    const spawn = mapData?.graveyard?.spawn ?? {
      x: CONSTANTS.WORLD_WIDTH / 2,
      y: CONSTANTS.WORLD_HEIGHT / 2,
    };
    const startX = spawn.x;
    const startY = spawn.y;
    const playerZombie = new Zombie(this, startX, startY);
    this.entityManager.addZombie(playerZombie);

    const humanSpawns = mapData?.humans ?? [];
    for (const humanSpawn of humanSpawns) {
      const human = new Human(this, humanSpawn.x, humanSpawn.y, {
        type: humanSpawn.type,
        patrolRoute: humanSpawn.patrolRoute,
      });
      this.entityManager.addHuman(human);
    }
    console.log('Humans spawned:', this.entityManager.humans.length);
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

    if (this.simulationManager) {
      this.simulationManager.update(dt, this.entityManager, this.inputHandler);
    } else if (this.entityManager) {
      this.entityManager.updateAll(dt, this.inputHandler);
    }

    if (this.mapManager && this.entityManager) {
      this.mapManager.updateFog(this.entityManager.zombies);
    }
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

    // Press 'I' to toggle zombie invincibility
    this.input.keyboard.on('keydown-I', () => {
      this.debugInvincibleZombies = !this.debugInvincibleZombies;
      if (this.debugInvincibleZombies && this.entityManager) {
        for (const zombie of this.entityManager.zombies) {
          if (zombie && zombie.isAlive) {
            zombie.health = CONSTANTS.ZOMBIE_HEALTH_MAX;
          }
        }
      }
      console.log('Debug: zombie invincibility', this.debugInvincibleZombies ? 'ON' : 'OFF');
    });

    // Press 'F' to toggle fog of war visibility
    this.input.keyboard.on('keydown-F', () => {
      this.debugHideFog = !this.debugHideFog;
      if (this.mapManager?.setFogHidden) {
        this.mapManager.setFogHidden(this.debugHideFog);
      }
      console.log('Debug: fog of war', this.debugHideFog ? 'HIDDEN' : 'VISIBLE');
    });
  }

  handleMatterCollision(event) {
    if (!event?.pairs) {
      return;
    }

    for (const pair of event.pairs) {
      const bodyA = pair.bodyA;
      const bodyB = pair.bodyB;
      const gameObjectA = bodyA?.gameObject;
      const gameObjectB = bodyB?.gameObject;

      if (!gameObjectA || !gameObjectB) {
        continue;
      }

      const entityA = gameObjectA.getData ? gameObjectA.getData('entity') : null;
      const entityB = gameObjectB.getData ? gameObjectB.getData('entity') : null;
      const isBulletA = entityA && entityA.isBullet;
      const isBulletB = entityB && entityB.isBullet;
      const isBuildingA = gameObjectA.getData && gameObjectA.getData('isBuilding');
      const isBuildingB = gameObjectB.getData && gameObjectB.getData('isBuilding');

      if (isBulletA && isBuildingB) {
        entityA.deactivate();
      } else if (isBulletB && isBuildingA) {
        entityB.deactivate();
      }
    }
  }
}
