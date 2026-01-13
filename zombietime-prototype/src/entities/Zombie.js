/**
 * Zombie Entity Class
 * Represents a player-controlled zombie with movement, rotation, and bite mechanics.
 */

import { CONSTANTS } from '../constants.js';
import Entity from './Entity.js';

const ZOMBIE_IDLE_TEXTURE_KEY = 'zombie-idle';
const ZOMBIE_CORPSE_TEXTURE_KEY = 'zombie-corpse';
const FLOCK_OPTIONS = { distance: 256, weight : 1.0 };
const ALIGN_OPTIONS = { distance: 256, weight : 1.0 };
const AVOID_OPTIONS = { distance: 64,  weight : 4 };
const STEER_OPTIONS = { distance : 256, weight : 1.0 };
const HEATMAP_OPTIONS = { weight : 0 };

export class Zombie extends Entity {
  constructor(scene, x, y) {
    const spriteSize = CONSTANTS.ZOMBIE_SPRITE_SIZE;
    const categories = scene.mapManager.collisionCategories;
    super(scene, x, y, {
      textureKey: ZOMBIE_IDLE_TEXTURE_KEY,
      width: spriteSize,
      height: spriteSize,
      color: 0x39d353,
      useMatter: true,
      bodyOptions: {
        shape: 'circle',
        radius: CONSTANTS.ZOMBIE_COLLISION_RADIUS,
        frictionAir: 0.1,
        label: 'zombie',
        collisionCategory: categories.actor,
        collidesWith: [categories.building, categories.obstacle],
      },
    });

    this.addedRespawn = false;
    this.velocityX = 0;
    this.velocityY = 0;
    this.currentSpeed = CONSTANTS.ZOMBIE_SPEED;
    this.runTimeElapsed = Infinity;
    this.runCooldownTimer = 0;
    this.lastRunInput = false;
    this.health = CONSTANTS.ZOMBIE_HEALTH_MAX;
    this.isAlive = true;
    this.isBiting = false;
    this.biteStartVelocityX = 0;
    this.biteStartVelocityY = 0;
    this.biteTimer = 0;
    this.biteTarget = null;
    this.lastFacingAngle = null;
    this.collisionRadius = CONSTANTS.ZOMBIE_COLLISION_RADIUS ?? spriteSize / 2;
    this.usesPhysics = Boolean(this.bodySprite.body);
    this.syncRenderRotation = false;
    this.pendingBiteTargetId = null;
    this.controlMode = 'player';
    this.spawnTime = scene.simulationManager.simulationTime;
    this.playhead = 0;
    this.replayIndex = 0;
    this.statesLog = [];

    if (this.sprite) {
      this.sprite.setDisplaySize(spriteSize, spriteSize);
      this.sprite.setDepth(CONSTANTS.ENTITY_RENDER_DEPTH_LIVING);
      if (this.sprite.setFrame) {
        this.sprite.setFrame(0);
      }
      this.updateSpriteTextureForState();
    }
  }

  moveToward(current, target, maxDelta) {
    if (current < target) {
      return Math.min(target, current + maxDelta);
    }
    if (current > target) {
      return Math.max(target, current - maxDelta);
    }
    return current;
  }

  timeToReach(startingSpeed, targetSpeed, acceleration) {
    // v = u + at  =>  t = (v - u) / a
    return Math.abs(targetSpeed - startingSpeed) / acceleration;
  }

  calcRunDuration() {
    const baseSpeed = CONSTANTS.ZOMBIE_SPEED;
    const runSpeed = baseSpeed * CONSTANTS.ZOMBIE_RUN_SPEED_MULTIPLIER;
    return CONSTANTS.ZOMBIE_RUN_DURATION + this.timeToReach(runSpeed, baseSpeed, -CONSTANTS.ZOMBIE_RUN_DECELERATION);
  }

  isRunning() {
    return this.runTimeElapsed < this.calcRunDuration();
  }

  updateRunState(deltaTime, runInput) {
    return;

    const runRequested = runInput && !this.lastRunInput;
    this.lastRunInput = runInput;

    const baseSpeed = CONSTANTS.ZOMBIE_SPEED;
    const runSpeed = baseSpeed * CONSTANTS.ZOMBIE_RUN_SPEED_MULTIPLIER;

    if (this.runCooldownTimer > 0) {
      this.runCooldownTimer = Math.max(0, this.runCooldownTimer - deltaTime);
    }

    const runDuration = this.calcRunDuration();
    if (this.runTimeElapsed >= runDuration && runRequested && this.runCooldownTimer <= 0) {
      this.runTimeElapsed = 0;
    }

    const isRunning = this.runTimeElapsed < runDuration;
    if (isRunning && !this.isBiting) {
      this.runTimeElapsed += deltaTime;
      const speedUpDuration = this.timeToReach(0, runSpeed, CONSTANTS.ZOMBIE_RUN_ACCELERATION);
      if (this.runTimeElapsed < speedUpDuration) {
        this.currentSpeed = this.moveToward(baseSpeed, runSpeed, CONSTANTS.ZOMBIE_RUN_ACCELERATION * this.runTimeElapsed);
      }
      else if (this.runTimeElapsed > CONSTANTS.ZOMBIE_RUN_DURATION) {
        this.currentSpeed = this.moveToward(runSpeed, baseSpeed, CONSTANTS.ZOMBIE_RUN_DECELERATION * (this.runTimeElapsed - CONSTANTS.ZOMBIE_RUN_DURATION));
      }
      else {
        this.currentSpeed = runSpeed;
      }
    } else {
      this.currentSpeed = baseSpeed;
    }
    return isRunning;
  }

  updateSpeedTint() {
    // if (!this.sprite || !this.isAlive) {
    //   this.sprite.clearTint();
    //   return;
    // }

    // const red = 0xff4d4d;
    // if (this.isBiting || this.isRunning()) {
    //   this.sprite.setTint(red);
    // } else {
    //   this.sprite.clearTint();
    // }

    // if (this.controlMode === 'player' && this.isAlive) {
    //   if (!this.glowEffect) {
    //     this.glowEffect = this.sprite.preFX.addGlow(0xFFFFFF, 0.8);
    //   }
    // } else{ 
    //   if (this.glowEffect) {
    //     this.sprite.preFX.remove(this.glowEffect);
    //     this.glowEffect = null;
    //   }
    // }
  }

  updateSpriteTextureForState() {
    if (!this.sprite) {
      return;
    }

    const targetTexture = this.isAlive ? ZOMBIE_IDLE_TEXTURE_KEY : ZOMBIE_CORPSE_TEXTURE_KEY;
    if (this.sprite.texture?.key !== targetTexture) {
      this.sprite.setTexture(targetTexture);
    }

    const spriteSize = CONSTANTS.ZOMBIE_SPRITE_SIZE;
    if (typeof spriteSize === 'number' && this.sprite.setDisplaySize) {
      this.sprite.setDisplaySize(spriteSize, spriteSize);
    }

    this.updateSpeedTint();
  }

  updateSim(deltaTime, inputs) {
    if (!this.isAlive) {
      return;
    }

    if (this.isBiting) {
      this.updateBiteSim(deltaTime, inputs);
    } else {
      this.updateMovementSim(deltaTime, inputs);
    }

    const isInvincible = Boolean(this.scene.debugInvincibleZombies);
    if (this.health <= 0) {
      if (isInvincible) {
        this.health = CONSTANTS.ZOMBIE_HEALTH_MAX;
      } else {
        this.die();
      }
      return;
    }

    this.updateSpriteFacing();
    this.updateSpeedTint();
  }

  updateBiteSim(deltaTime, inputs) {
    this.biteTimer = Math.max(0, this.biteTimer - deltaTime);
    this.velocityX = 0;
    this.velocityY = 0;
    this.bodySprite?.setVelocity(0, 0);
    this.bodySprite.setStatic(true);

    if (this.biteTarget && this.biteTarget.isAlive) {
      this.biteTarget.applyBiteDamage(CONSTANTS.BITE_DAMAGE_PER_SECOND * deltaTime);
    }

    if (this.biteTimer <= 0) {
      const remainingTime = -this.biteTimer;
      this.finishBite();
      if (remainingTime > 0) {
        this.updateMovementSim(remainingTime, inputs);
      }
    }
  }

  flockSteer(flockOptions, alignOptions, avoidOptions) {
    let numFlock = 0, numAlign = 0, numAvoid = 0;
    let flockSumX = 0, flockSumY = 0;
    let alignSumX = 0, alignSumY = 0;
    let avoidSumX = 0, avoidSumY = 0;
    for (const zombie of this.scene.entityManager.zombies) {
      if (!zombie || !zombie.isAlive) {
         continue;
      }

      const dist = this.distanceTo(zombie);
      if (dist <= flockOptions.distance) {
        flockSumX += zombie.x;
        flockSumY += zombie.y;
        ++numFlock;
      }

      if (dist <= alignOptions.distance) {
        alignSumX += zombie.velocityX;
        alignSumY += zombie.velocityY;
        ++numAlign;
      }

      if (dist <= avoidOptions.distance) {
        const closeness = avoidOptions.distance - dist;
        avoidSumX += (this.x - zombie.x) * closeness;
        avoidSumY += (this.y - zombie.y) * closeness;
        ++numAvoid;
      }
    }

    let fx = 0, fy = 0;
    if (numFlock > 0) {
      flockSumX /= numFlock;
      flockSumY /= numFlock;
      fx += (flockSumX - this.x) * flockOptions.weight;
      fy += (flockSumY - this.y) * flockOptions.weight;
    }

    if (numAlign > 0) {
      alignSumX /= numAlign;
      alignSumY /= numAlign;
      fx += (alignSumX - this.velocityX) * alignOptions.weight;
      fy += (alignSumY - this.velocityY) * alignOptions.weight;
    }

    if (numAvoid > 0) {
      fx += avoidSumX * avoidOptions.weight;
      fy += avoidSumY * avoidOptions.weight;
    }

    return {x: fx, y: fy };
  }

  mouseSteer(inputs, options) {
    const dx = this.x - inputs.mouseX;
    const dy = this.y - inputs.mouseY;
    const distance = Math.hypot(dx, dy);
    const alpha = 1.0; // 1.0 - Math.min(1.0, distance/options.distance);
    const targetAngle = inputs.getMouseAngle(this.x, this.y);
    return { x: Math.cos(targetAngle) * alpha * options.weight, y: Math.sin(targetAngle) * alpha * options.weight };
  }

  kbSteer(inputs, options) {
    let dx = 0, dy = 0;
    if (inputs.keys['KeyA'] === true) dx -= 1;
    if (inputs.keys['KeyD'] === true) dx += 1;
    if (inputs.keys['KeyW'] === true) dy -= 1;
    if (inputs.keys['KeyS'] === true) dy += 1;
    console.log(dx, dy, inputs.keys);
    return { x:dx, y:dy };
  }

  heatmapSteer(options) {
    let fx = 0, fy = 0;
    const mapManager = this.scene.mapManager;
    const grid = this.scene.mapManager.getHumanDistanceGrid();
  
    const target = this.getAiGridTargetAngle(grid, false);
    let alpha = 0;
    if (target !== null) {
      fx = Math.cos(target.angle);
      fy = Math.sin(target.angle);
      alpha = 1;// 1.0 - Math.min(1.0, target.distance/options.distance);
    }

    return { x: fx*alpha*options.weight, y: fy*alpha*options.weight };
  }

  updateMovementSim(deltaTime, inputs) {
    this.bodySprite.setStatic(false);
    
    if (!CONSTANTS.ZOMBIE_HEALTH_DECAY_DISABLED_DURING_BITE && !isInvincible) {
      this.health = Math.max(0, this.health - CONSTANTS.ZOMBIE_HEALTH_DECAY * deltaTime);
    }

    let targetAngle = this.rotation;
    let runInput = false;

    if (!CONSTANTS.ZOMBIE_HEALTH_DECAY_DISABLED_DURING_BITE) {
      if (!isInvincible) {
        this.health = Math.max(0, this.health - CONSTANTS.ZOMBIE_HEALTH_DECAY * deltaTime);
      }
    }

    if (this.health <= 0) {
      if (isInvincible) {
        this.health = CONSTANTS.ZOMBIE_HEALTH_MAX;
      } else {
        if (this.isAlive) {
          this.die();
        }
        return;
      }
    }

    this.playhead += deltaTime;

    const boidsInfl = this.flockSteer(FLOCK_OPTIONS, ALIGN_OPTIONS, AVOID_OPTIONS);
    const inputInfl = this.mouseSteer(inputs, STEER_OPTIONS);
    //const inputInfl = this.kbSteer(inputs);
    const heatmapInfl = this.heatmapSteer(HEATMAP_OPTIONS);
    let forwardX = inputInfl.x + heatmapInfl.x;
    let forwardY = inputInfl.y + heatmapInfl.y;
    const forwardLen = Math.hypot(forwardX, forwardY);
    if (forwardLen > 1e-6) {
      forwardX /= forwardLen;
      forwardY /= forwardLen;
      targetAngle = Math.atan2(forwardY, forwardX);
    }

    // if (this.controlMode === 'replay') {
    //   if (!this.applyReplayStateAtTime(this.playhead)) {
    //     // End of replay, switch to AI
    //     this.setControlMode('ai');
    //   } else {
    //     return;
    //   }
    // } 
    
    // if (this.controlMode === 'ai') {
    //   const aiControl = this.getAiControl();
    //   if (aiControl) {
    //     targetAngle = aiControl.targetAngle;
    //     runInput = aiControl.runInput;
    //   }
    // } else if (inputs) {
    //   targetAngle = inputs.getMouseAngle(this.x, this.y);
    //   runInput = inputs.isRunning();
    // }

    // const isRunning = this.updateRunState(deltaTime, runInput);
    // const baseRotationSpeed = (CONSTANTS.ZOMBIE_ROTATION_SPEED * Math.PI) / 180;
    // const rotationSpeed = isRunning
    //   ? baseRotationSpeed * CONSTANTS.ZOMBIE_RUNNING_ROTATION_REDUCTION
    //   : baseRotationSpeed;


    const rotationSpeed = (CONSTANTS.ZOMBIE_ROTATION_SPEED * Math.PI) / 180.0;
    const maxTurn = rotationSpeed * deltaTime;
    const angleDiff = Math.atan2(
      Math.sin(targetAngle - this.rotation),
      Math.cos(targetAngle - this.rotation)
    );

    if (Math.abs(angleDiff) <= maxTurn) {
      this.rotation = targetAngle;
    } else {
      this.rotation += Math.sign(angleDiff) * maxTurn;
    }

    this.rotation = Math.atan2(Math.sin(this.rotation), Math.cos(this.rotation));

    const nx = Math.cos(this.rotation), ny = Math.sin(this.rotation);

    const speed = this.currentSpeed * Math.max(0, Math.min(1, nx*forwardX + ny*forwardY + 0.5));
    this.velocityX = nx * speed;
    this.velocityY = ny * speed;
    this.velocityX += boidsInfl.x * deltaTime;
    this.velocityY += boidsInfl.y * deltaTime;

    const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
    this.bodySprite.setVelocity(
      this.velocityX * velocityScale,
      this.velocityY * velocityScale
    );

    // if (this.controlMode !== 'replay') {
    //   this.recordReplayState();
    // }
  }

  bite(human) {
    if (!this.isAlive || this.isBiting || !human || !human.isAlive) {
      return;
    }

    human.registerBite(this);
  }

  resetBiteTimer(human) {
    if (!this.isAlive) {
      return;
    }

    const wasBiting = this.isBiting;
    this.isBiting = true;
    this.biteTarget = human;
    this.biteTimer = CONSTANTS.BITE_DURATION;
    if (!wasBiting) {
      this.biteStartVelocityX = this.velocityX;
      this.biteStartVelocityY = this.velocityY;
    }
    this.velocityX = 0;
    this.velocityY = 0;
    this.bodySprite?.setVelocity(0, 0);
  }

  finishBite() {
    const target = this.biteTarget;

    this.isBiting = false;
    this.biteTimer = 0;
    this.biteTarget = null;
    this.health = CONSTANTS.ZOMBIE_HEALTH_MAX;
    this.velocityX = this.biteStartVelocityX;
    this.velocityY = this.biteStartVelocityY;
    const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
    this.bodySprite?.setVelocity(this.velocityX * velocityScale, this.velocityY * velocityScale);

    if (target) {
      target.resolveBite(this);
    }
  }

  cancelBite(human) {
    if (this.biteTarget && this.biteTarget !== human) {
      return;
    }

    if (this.isBiting) {
      this.isBiting = false;
      this.biteTimer = 0;
      this.biteTarget = null;
      this.velocityX = this.biteStartVelocityX;
      this.velocityY = this.biteStartVelocityY;
      
      const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
      this.bodySprite?.setVelocity(this.velocityX * velocityScale, this.velocityY * velocityScale);
    }
  }

  takeDamage(amount, source = null) {
    if (this.scene.debugInvincibleZombies) {
      return;
    }

    if (!this.isAlive) {
      return;
    }

    this.health = Math.max(0, this.health - amount);

    if (this.health <= 0) {
      this.die();
    }
  }

  die() {
    if (this.scene.debugInvincibleZombies) {
      return;
    }

    this.bodySprite?.setStatic(true);
    this.bodySprite.setCollidesWith();
    this.sprite.setDepth(CONSTANTS.ENTITY_RENDER_DEPTH_CORPSE);

    if (!this.isAlive) {
      return;
    }

    this.isAlive = false;
    this.velocityX = 0;
    this.velocityY = 0;

    if (this.biteTarget) {
      this.biteTarget.removeBiter(this);
      this.biteTarget = null;
    }

    this.isBiting = false;
    this.biteTimer = 0;

    if (this.controlMode === 'player') {
      this.scene.simulationManager.recordZombieDeath(this);
    }

    this.updateSpriteTextureForState();

    console.log('Zombie died');
  }

  updateSpriteFacing() {
    if (!this.sprite) {
      return;
    }
    if (!this.isAlive) {
      return;
    }

    const speedSq = this.velocityX * this.velocityX + this.velocityY * this.velocityY;
    let directionX = this.velocityX;
    let directionY = this.velocityY;

    if (speedSq < 0.0001) {
      directionX = Math.cos(this.rotation);
      directionY = Math.sin(this.rotation);
    }

    const angleRadians = Math.atan2(directionX, directionY);
    const angleDegrees = (angleRadians * 180) / Math.PI;
    const absAngle = Math.abs(angleDegrees);
    let snappedAngle = 0;

    if (absAngle < 22.5) {
      snappedAngle = 0;
    } else if (absAngle < 67.5) {
      snappedAngle = 45;
    } else if (absAngle < 112.5) {
      snappedAngle = 90;
    } else if (absAngle < 157.5) {
      snappedAngle = 135;
    } else {
      snappedAngle = 180;
    }

    const frameMap = {
      0: 0,
      45: 1,
      90: 2,
      135: 3,
      180: 4,
    };
    const frameIndex = frameMap[snappedAngle] ?? 0;
    if (this.lastFacingAngle !== snappedAngle) {
      if (this.sprite.setFrame && this.sprite.frame?.name !== frameIndex) {
        this.sprite.setFrame(frameIndex);
      }

      const shouldFlip = angleDegrees < 0;
      if (this.sprite.flipX !== shouldFlip) {
        this.sprite.setFlipX(shouldFlip);
      }

      this.lastFacingAngle = snappedAngle;
    }
  }

  replay(action) {
    // This method will be implemented in Step 18
    // - Replay recorded action during rewind
  }

  stopMovement() {
    this.velocityX = 0;
    this.velocityY = 0;
    if (this.usesPhysics) {
      this.bodySprite.setVelocity(0, 0);
    }
  }

  setControlMode(mode) {
    this.controlMode = mode;
    if (mode === 'replay') {
      this.lastInputAction = null;
      this.pendingReplayBites = [];
    }
  }

  findNearestHuman(humans) {
    if (!Array.isArray(humans)) {
      return null;
    }

    let nearest = null;
    let nearestDistanceSq = Infinity;
    let nearestDx = 0;
    let nearestDy = 0;

    for (const human of humans) {
      if (!human || !human.isAlive) {
        continue;
      }

      const dx = human.x - this.x;
      const dy = human.y - this.y;
      const distanceSq = dx * dx + dy * dy;

      if (distanceSq < nearestDistanceSq) {
        nearest = human;
        nearestDistanceSq = distanceSq;
        nearestDx = dx;
        nearestDy = dy;
      }
    }

    if (!nearest) {
      return null;
    }

    return {
      human: nearest,
      distanceSq: nearestDistanceSq,
      dx: nearestDx,
      dy: nearestDy,
    };
  }

  getAiControl() {
    const entityManager = this.scene.entityManager;
    const mapManager = this.scene.mapManager;
    const nearest = this.findNearestHuman(entityManager?.humans);
    const runRange = CONSTANTS.ZOMBIE_AI_RUN_TRIGGER_RANGE ?? 0;
    let runInput = false;

    if (nearest && runRange > 0 && nearest.distanceSq <= runRange * runRange) {
      runInput = !this.isRunning() && this.runCooldownTimer <= 0;
    }

    if (
      nearest &&
      !mapManager.isBlocked(this.x, this.y, nearest.human.x, nearest.human.y)
    ) {
      return {
        targetAngle: Math.atan2(nearest.dy, nearest.dx),
        runInput,
      };
    }

    const gridAngle = this.getAiGridTargetAngle();
    if (typeof gridAngle === 'number') {
      return { targetAngle: gridAngle, runInput };
    }

    if (nearest) {
      return {
        targetAngle: Math.atan2(nearest.dy, nearest.dx),
        runInput,
      };
    }

    return { targetAngle: this.rotation, runInput };
  }

  getAiGridTargetAngle(distanceGrid, followHeat = true) {
    const mapManager = this.scene.mapManager;
    const navGrid = mapManager?.getNavigationGrid?.();
    // const distanceGrid = mapManager?.getHumanDistanceGrid?.();
    if (!mapManager || !navGrid || !distanceGrid) {
      return null;
    }

    const cell = mapManager.getNavCell(this.x, this.y);
    if (!cell) {
      return null;
    }

    const { row, col } = cell;
    if (!navGrid.grid?.[row]?.[col]) {
      return null;
    }

    const currentDistance = distanceGrid[row][col];
    let bestRow = null;
    let bestCol = null;
    let bestDistance = currentDistance;

    const neighbors = [
      [row - 1, col],
      [row + 1, col],
      [row, col - 1],
      [row, col + 1],
      [row - 1, col - 1],
      [row - 1, col + 1],
      [row + 1, col - 1],
      [row + 1, col + 1]
    ];

    for (const [nr, nc] of neighbors) {
      if (nr < 0 || nc < 0 || nr >= navGrid.rows || nc >= navGrid.cols) {
        continue;
      }
      if (!navGrid.grid[nr][nc]) {
        continue;
      }

      const distance = distanceGrid[nr][nc];
      if (distance < 0 || currentDistance < 0) {
        continue;
      }

      if ((followHeat && distance <= bestDistance) || (!followHeat && distance >= bestDistance)) {
        continue;
      }

      bestDistance = distance;
      bestRow = nr;
      bestCol = nc;
    }

    if (bestRow != null && bestCol != null) {
      const cellSize = navGrid.cellSize;
      const targetX = (bestCol + 0.5) * cellSize;
      const targetY = (bestRow + 0.5) * cellSize;
      return { distance: bestDistance, angle: Math.atan2(targetY - this.y, targetX - this.x) };
    }

    return null;// mapManager.getCellFallbackAngle(row, col);
  }

  recordReplayState() {
    this.replayIndex = this.statesLog.length;
    this.statesLog.push({
      playhead: this.playhead,
      x: this.x,
      y: this.y,
      rotation: this.rotation,
      velocityX: this.velocityX,
      velocityY: this.velocityY,
      currentSpeed: this.currentSpeed,
      runPhase: this.runTimeElapsed,
      runCooldownTimer: this.runCooldownTimer,
      lastRunInput: this.lastRunInput,
    });
  }

  attachReplayLog(log) {
    if (!log) {
      return;
    }
    this.statesLog = log.states;
    if (this.statesLog.length > 0) {
      this.applyReplayState(this.statesLog[this.replayIndex]);
    } else {
      this.recordReplayState();
    }
    
    this.prevX = this.x;
    this.prevY = this.y;
    this.prevRotation = this.rotation;
  }

  applyReplayStateAtTime(time) {
    // Find the state at or before the time
    let index = -1;
    for (let i = this.replayIndex; i < this.statesLog.length; i++) {
      if (this.statesLog[i].playhead > time) {
        index = i - 1;
        break;
      }
    }

    if (index >= 0) {
      this.applyReplayState(this.statesLog[index]);
      this.replayIndex = index;
      return true;
    }

    return false;
  }

  applyReplayState(targetState) {
    // Set position to target
    this.x = targetState.x;
    this.y = targetState.y;
    this.rotation = targetState.rotation;
    this.velocityX = targetState.velocityX;
    this.velocityY = targetState.velocityY;
    this.currentSpeed = targetState.currentSpeed;
    this.lastRunInput = targetState.lastRunInput;
    if (this.bodySprite) {
      this.bodySprite.setPosition(this.x, this.y);
      const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
      this.bodySprite.setVelocity(this.velocityX * velocityScale, this.velocityY * velocityScale);
    }

    this.updateSpriteFacing();
    this.updateSpeedTint();
  }
  
  serialize() {
    return {
      id: this.id,
      playhead: this.playhead,
      replayIndex: this.replayIndex,
      alpha: this.sprite?.alpha ?? 1,
      health: this.health,
      isAlive: this.isAlive,
      isBiting: this.isBiting,
      biteStartVelocityX : this.biteStartVelocityX,
      biteStartVelocityY : this.biteStartVelocityY,
      biteTimer: this.biteTimer,
      biteTargetId: this.biteTarget?.id ?? null,
      spawnTime: this.spawnTime,
      runCooldownTimer: this.runCooldownTimer,
      runTimeElapsed : this.runTimeElapsed
    };
  }

  applySnapshot(state) {
    this.playhead = state.playhead ?? 0;
    this.replayIndex = state.replayIndex ?? 0;
    this.health = state.health ?? this.health;
    this.isAlive = state.isAlive !== false;
    this.isBiting = Boolean(state.isBiting);
    this.biteStartVelocityX = state.biteStartVelocityX ?? 0;
    this.biteStartVelocityY = state.biteStartVelocityY ?? 0;
    this.biteTimer = state.biteTimer ?? 0;
    this.pendingBiteTargetId = state.biteTargetId ?? null;
    this.spawnTime = state.spawnTime ?? this.spawnTime;
    this.runCooldownTimer = state.runCooldownTimer ?? 0;
    this.runTimeElapsed = state.runTimeElapsed ?? Infinity;
    this.lastInputAction = null;
    this.pendingReplayBites = [];

    if (this.sprite) {
      this.sprite.setAlpha(state.alpha ?? 1);
      this.updateSpriteTextureForState();
    }

    this.updateSpriteFacing();
    this.updateSpeedTint();
    this.controlMode = 'replay';
  }

  resolveSnapshotReferences(entityLookup) {
    if (!entityLookup || this.pendingBiteTargetId == null) {
      return;
    }

    const target = entityLookup.get(this.pendingBiteTargetId) ?? null;
    if (!target) {
      this.isBiting = false;
      this.biteTimer = 0;
      this.biteTarget = null;
      this.pendingBiteTargetId = null;
      return;
    }

    this.biteTarget = target;
    this.pendingBiteTargetId = null;
  }
}

export default Zombie;
