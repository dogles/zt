import Phaser from 'phaser';
import { CONSTANTS } from '../constants.js';
import InputHandler from '../managers/InputHandler.js';
import EntityManager from '../managers/EntityManager.js';
import SimulationManager from '../managers/SimulationManager.js';
import MapManager from '../managers/MapManager.js';
import Zombie from '../entities/Zombie.js';
import Human from '../entities/Human.js';
import zombieIdleSheetUrl from '../../assets/zombie/zombie-idle-spritesheet.png';
import zombieCorpseUrl from '../../assets/zombie/zombie-corpse.scaled.png';
import copIdleSheetUrl from '../../assets/cop/cop-idle-spritesheet.png';
import rangerIdleSheetUrl from '../../assets/ranger/ranger-idle-spritesheet.png';
import civIdleSheetUrl from '../../assets/civ/civ-idle-spritesheet.png';
import civFleeSheetUrl from '../../assets/civ/civ-flee-spritesheet.png';
import copCorpseUrl from '../../assets/cop/cop-corpse.scaled.png';
import civCorpseUrl from '../../assets/civ/civ-corpse.scaled.png';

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
    this.debugHideFog = true;
    this.debugShowHeatmap = false;
    this.mapSeed = null;
    this.isDetached = false;
    this.isDraggingCamera = false;
    this.dragStart = null;
    this.dragCameraStart = null;
    this.clockText = null;
    this.wasDetachedOnRewind = false;
    this.isRewindHeld = false;
    this.rewindTargetPoint = null;
    this.rewindCameraPanStart = null;
    this.rewindCameraPanProgress = 0;
    this.gameOverText = null;
    this.isGameOver = false;
  }

  init(data) {
    this.mapSeed = data?.seed ?? this.mapSeed ?? CONSTANTS.MAP_SEED;
    this.isDetached = false;
    this.isDraggingCamera = false;
    this.dragStart = null;
    this.dragCameraStart = null;
    this.isRewindHeld = false;
    this.wasDetachedOnRewind = false;
    this.rewindTargetPoint = null;
    this.rewindCameraPanStart = null;
    this.rewindCameraPanProgress = 0;
    this.isGameOver = false;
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
    this.load.image('zombie-corpse', zombieCorpseUrl);
    this.load.spritesheet('cop-idle', copIdleSheetUrl, {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet('ranger-idle', rangerIdleSheetUrl, {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet('civ-idle', civIdleSheetUrl, {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet('civ-flee', civFleeSheetUrl, {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.image('cop-corpse', copCorpseUrl);
    this.load.image('civ-corpse', civCorpseUrl);
  }

  /**
   * Step 5: Create phase - initialize game state, managers, and entities
   */
  create() {
    console.log('GameScene: Create phase started');

    // Set world bounds
    this.matter.world.setBounds(0, 0, CONSTANTS.WORLD_WIDTH, CONSTANTS.WORLD_HEIGHT);
    this.matter.world.autoUpdate = false;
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
    if (this.input?.mouse?.disableContextMenu) {
      this.input.mouse.disableContextMenu();
    }

    // Step 8: Initialize EntityManager
    this.entityManager = new EntityManager(this);

    // Step 19: Initialize SimulationManager
    this.simulationManager = new SimulationManager(this);

    // Step 19: Initialize MapManager and generate map
    this.mapManager = new MapManager(this);
    const mapSeed = this.mapSeed ?? CONSTANTS.MAP_SEED;
    const mapData = this.mapManager.generateMap(mapSeed);
    this.rng = this.mapManager.rng;
    this.mapManager.setFogHidden(this.debugHideFog);
    this.mapManager.setHeatmapVisible(this.debugShowHeatmap);

    this.matter.world.on('collisionstart', this.handleMatterCollision, this);

    // Step 7/8: Create initial player zombie at graveyard spawn
    const spawn = mapData?.graveyard?.spawn ?? {
      x: CONSTANTS.WORLD_WIDTH / 2,
      y: CONSTANTS.WORLD_HEIGHT / 2,
    };
    const startX = spawn.x;
    const startY = spawn.y;
    const playerZombie = new Zombie(this, startX, startY);
    this.entityManager.spawn = spawn;
    this.entityManager.addZombie(playerZombie);
    this.simulationManager.nextRespawnTime += CONSTANTS.PLAYER_ZOMBIE_RESPAWN_DELAY;
    this.cameras.main.centerOn(startX, startY);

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
    //this.cameras.main.setBounds(0, 0, CONSTANTS.WORLD_WIDTH, CONSTANTS.WORLD_HEIGHT);
    this.cameras.main.setZoom(1);
    // if (this.entityManager.playerZombie && this.entityManager.playerZombie.sprite) {
    //   this.cameras.main.startFollow(this.entityManager.playerZombie.sprite);
    // }

    this.clockText = this.add
      .text(16, 16, '00:00', {
        fontFamily: 'Courier New',
        fontSize: '16px',
        color: '#f5f5f5',
      })
      .setScrollFactor(0)
      .setDepth(20);

    this.gameOverText = this.add
      .text(CONSTANTS.CANVAS_WIDTH / 2, CONSTANTS.CANVAS_HEIGHT / 2, 'GAME OVER', {
        fontFamily: 'Courier New',
        fontSize: '64px',
        color: '#f5f5f5',
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(30)
      .setVisible(false);

    // Initialize event listeners for debugging
    this.setupDebugKeybinds();
    this.setupCameraDrag();
    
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
      if (this.inputHandler.consumeRightClick && this.inputHandler.consumeRightClick()) {
        this.spawnDebugZombieAtCursor();
      }
    }

    if (this.simulationManager) {
      this.simulationManager.update(dt, this.entityManager, this.inputHandler);
    } else if (this.entityManager) {
      this.entityManager.updateAll(dt, this.inputHandler);
    }

    if (this.mapManager && this.entityManager) {
      this.mapManager.updateFog(this.entityManager.zombies);
    }

    if (this.clockText && this.simulationManager) {
      const displayTime = this.simulationManager.getDisplayTime();
      this.clockText.setText(this.formatClock(displayTime));
    }

    let x0 = Infinity, x1 = -Infinity;
    let y0 = Infinity, y1 = -Infinity;
    let hasZombies = false;
    for (const zombie of this.entityManager.zombies) {
      if (zombie?.isAlive) {
        x0 = Math.min(x0, zombie.sprite.x - 128);
        y0 = Math.min(y0, zombie.sprite.y - 128);
        x1 = Math.max(x1, zombie.sprite.x + 128);
        y1 = Math.max(y1, zombie.sprite.y + 128);
        hasZombies = true;
      }
    }

    if (hasZombies) {
      const lerpFactor = 0.1;

      const vpw = Math.max(CONSTANTS.CANVAS_WIDTH, x1 - x0);
      const vph = Math.max(CONSTANTS.CANVAS_HEIGHT, y1 - y0);
      const sz = 1 / this.cameras.main.zoom;
      const dz = Math.max(vpw / CONSTANTS.CANVAS_WIDTH, vph / CONSTANTS.CANVAS_HEIGHT);
      const lz = 1.0 / (sz + (dz - sz)*lerpFactor);
      this.cameras.main.setZoom(lz);

      const sx = this.cameras.main.midPoint.x;
      const sy = this.cameras.main.midPoint.y;
      const dx = (x0 + x1) / 2;
      const dy = (y0 + y1) / 2;
      const lx = sx + (dx - sx)*lerpFactor;
      const ly = sy + (dy - sy)*lerpFactor;

      this.cameras.main.centerOn(lx, ly);
    }

    this.updateRewindCameraPan(dt);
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
      this.mapManager.setFogHidden(this.debugHideFog);
      console.log('Debug: fog of war', this.debugHideFog ? 'HIDDEN' : 'VISIBLE');
    });

    // Press 'H' to toggle nav heatmap
    this.input.keyboard.on('keydown-H', () => {
      this.debugShowHeatmap = !this.debugShowHeatmap;
      if (this.mapManager?.setHeatmapVisible) {
        this.mapManager.setHeatmapVisible(this.debugShowHeatmap);
      }
      console.log('Debug: heatmap', this.debugShowHeatmap ? 'ON' : 'OFF');
    });

    // Hold 'R' to rewind; release to replay
    this.input.keyboard.on('keydown-R', () => {
      if (this.isRewindHeld) {
        return;
      }
      this.isRewindHeld = true;
      this.simulationManager.startManualRewind();
    });

    this.input.keyboard.on('keyup-R', () => {
      if (!this.isRewindHeld) {
        return;
      }
      this.isRewindHeld = false;
      this.simulationManager.finishRewind();
    });

    // Press 'N' to restart with same seed, Shift+N for a new seed
    this.input.keyboard.on('keydown-N', (event) => {
      this.restartCheat(event);
    });
  }

  setupCameraDrag() {
    this.input.on('pointerdown', (pointer) => {
      if (!this.isDetached) {
        return;
      }
      this.isDraggingCamera = true;
      this.dragStart = { x: pointer.x, y: pointer.y };
      this.dragCameraStart = {
        x: this.cameras.main.scrollX,
        y: this.cameras.main.scrollY,
      };
    });

    this.input.on('pointerup', () => {
      this.isDraggingCamera = false;
      this.dragStart = null;
      this.dragCameraStart = null;
    });

    this.input.on('pointermove', (pointer) => {
      if (!this.isDetached || !this.isDraggingCamera || !pointer.isDown) {
        return;
      }
      const dx = pointer.x - this.dragStart.x;
      const dy = pointer.y - this.dragStart.y;
      this.cameras.main.scrollX = this.dragCameraStart.x - dx;
      this.cameras.main.scrollY = this.dragCameraStart.y - dy;
    });
  }

  getCameraCenter() {
    const camera = this.cameras.main;
    return {
      x: camera.scrollX + camera.width / 2,
      y: camera.scrollY + camera.height / 2,
    };
  }

  updateRewindCameraPan(deltaTime) {
    if (!this.simulationManager?.isRewinding || !this.entityManager) {
      return;
    }

    if (!this.rewindTargetPoint) {
      return;
    }

    const duration = Math.max(CONSTANTS.REWIND_TRANSITION_DURATION_SECONDS ?? 1, 1e-3);
    this.rewindCameraPanProgress = Math.min(
      1,
      this.rewindCameraPanProgress + deltaTime / duration
    );

    const start = this.rewindCameraPanStart ?? this.getCameraCenter();
    if (!this.rewindCameraPanStart) {
      this.rewindCameraPanStart = start;
    }

    const lerpX = Phaser.Math.Linear(start.x, this.rewindTargetPoint.x, this.rewindCameraPanProgress);
    const lerpY = Phaser.Math.Linear(start.y, this.rewindTargetPoint.y, this.rewindCameraPanProgress);
    this.cameras.main.centerOn(lerpX, lerpY);
  }

  detachFromPlayer() {
    this.isDetached = true;
    //this.cameras.main.stopFollow();
  }

  attachToZombie(zombie) {
    if (!zombie || !zombie.sprite) {
      return;
    }
    this.isDetached = false;
    if (this.entityManager) {
      this.entityManager.playerZombie = zombie;
    }
    //this.cameras.main.startFollow(zombie.sprite);
  }

  restartCheat(event) {
    const useNewSeed = Boolean(event?.shiftKey);
    let seed = this.mapSeed ?? CONSTANTS.MAP_SEED;
    if (useNewSeed) {
      seed = `graveyard-${Date.now().toString(36)}`;
    }
    console.log('Cheat: restarting scene', { seed });
    this.scene.restart({ seed });
  }

  formatClock(seconds = 0) {
    const clamped = Math.max(0, seconds);
    const minutes = Math.floor(clamped / 60);
    const secs = Math.floor(clamped % 60);
    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  onRewindStart({ options } = {}) {
    this.wasDetachedOnRewind = this.isDetached;
    this.detachFromPlayer();

    const corpseId = options?.corpseId ?? null;
    if (corpseId) {
      this.rewindTargetPoint = this.entityManager.spawn; // corpseId;
      this.rewindCameraPanStart = this.getCameraCenter();
      this.rewindCameraPanProgress = 0;
    } else {
      this.rewindTargetPoint = null;
      this.rewindCameraPanStart = null;
      this.rewindCameraPanProgress = 0;
    }
  }

  onRewindComplete() {
    if (this.wasDetachedOnRewind) {
      return;
    }
    const zombie = this.entityManager?.playerZombie;
    this.rewindTargetPoint = null;
    this.rewindCameraPanStart = null;
    this.rewindCameraPanProgress = 0;
    if (zombie) {
      this.attachToZombie(zombie);
    }
  }

  onGameOver() {
    if (this.isGameOver) {
      return;
    }
    this.isGameOver = true;
    this.rewindTargetPoint = null;
    this.rewindCameraPanStart = null;
    this.rewindCameraPanProgress = 0;
    this.detachFromPlayer();
    if (this.gameOverText) {
      this.gameOverText.setVisible(true);
    }
  }

  spawnDebugZombieAtCursor() {
    if (!this.inputHandler || !this.entityManager) {
      return;
    }

    const x = this.inputHandler.mouseX;
    const y = this.inputHandler.mouseY;
    const zombie = new Zombie(this, x, y);
    zombie.setControlMode('ai');
    this.entityManager.addZombie(zombie);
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
