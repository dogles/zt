/**
 * Zombie Entity Class
 * Represents a player-controlled zombie with movement, rotation, and bite mechanics.
 */

import { CONSTANTS } from '../constants.js';
import Entity from './Entity.js';

const ZOMBIE_IDLE_TEXTURE_KEY = 'zombie-idle';
const ZOMBIE_CORPSE_TEXTURE_KEY = 'zombie-corpse';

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
    this.biteTimer = 0;
    this.biteTarget = null;
    this.lastFacingAngle = null;
    this.collisionRadius = CONSTANTS.ZOMBIE_COLLISION_RADIUS ?? spriteSize / 2;
    this.usesPhysics = Boolean(this.bodySprite.body);
    this.syncRenderRotation = false;
    this.pendingBiteTargetId = null;
    this.controlMode = 'player';
    this.spawnTime = scene.simulationManager.simulationTime;
    this.deathTime = null;
    this.actionLog = null;
    this.replayIndex = 0;
    this.lastReplayElapsed = -Infinity;
    this.lastInputAction = null;
    this.replayInvalidated = false;
    this.pendingReplayBites = [];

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
    if (isRunning) {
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
    return isRunning
  }

  updateSpeedTint() {
    if (!this.sprite || !this.isAlive) {
      return;
    }

    if (this.isBiting || this.isRunning()) {
      this.sprite.setTint(0xff4d4d);
    } else if (this.sprite.clearTint) {
      this.sprite.clearTint();
    }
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

    const isInvincible = Boolean(this.scene.debugInvincibleZombies);
    const usesPhysics = this.usesPhysics && this.bodySprite.body;

    if (this.isBiting) {
      this.updateRunState(deltaTime, false);
      this.biteTimer = Math.max(0, this.biteTimer - deltaTime);
      this.velocityX = 0;
      this.velocityY = 0;
      if (usesPhysics) {
        this.bodySprite.setVelocity(0, 0);
      }

      if (this.biteTarget && this.biteTarget.isAlive) {
        this.biteTarget.applyBiteDamage(CONSTANTS.BITE_DAMAGE_PER_SECOND * deltaTime);
      }

      if (this.biteTimer <= 0) {
        this.finishBite();
      }

      if (!CONSTANTS.ZOMBIE_HEALTH_DECAY_DISABLED_DURING_BITE && !isInvincible) {
        this.health = Math.max(0, this.health - CONSTANTS.ZOMBIE_HEALTH_DECAY * deltaTime);
      }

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
      return;
    }

    let targetAngle = this.rotation;
    let runInput = false;
    const simTime = this.scene.simulationManager.simulationTime;
    const elapsed = simTime - this.spawnTime;

    if (this.controlMode === 'ai') {
      const aiControl = this.getAiControl();
      if (aiControl) {
        targetAngle = aiControl.targetAngle;
        runInput = aiControl.runInput;
      }
    } else if (this.controlMode === 'replay') {
      if (typeof this.deathTime === 'number' && elapsed >= this.deathTime) {
        // this.updateRunState(deltaTime, false);
        // this.setControlMode('ai');
        // this.stopMovement();
        // this.updateSpriteFacing();
        // this.updateSpeedTint();
        // if (this.health > 0) {
        //   if (!this.addedRespawn) {
        //     this.addedRespawn = true;
        //     this.scene.simulationManager.numRespawns++;
        //   }
        //   this.sprite.setAlpha(0);
        // }
        return;
      }

      const replayInput = this.processReplayActions(elapsed);
      if (replayInput) {
        targetAngle = replayInput.angle;
        runInput = replayInput.isRunning;
      } else {
        this.updateRunState(deltaTime, false);
        this.stopMovement();
        this.updateSpriteFacing();
        this.updateSpeedTint();
        return;
      }
    } else if (inputs) {
      targetAngle = inputs.getMouseAngle(this.x, this.y);
      runInput = inputs.isRunning();
      this.recordInputAction(elapsed, targetAngle, runInput);
    }

    const isRunning = this.updateRunState(deltaTime, runInput);
    const baseRotationSpeed = (CONSTANTS.ZOMBIE_ROTATION_SPEED * Math.PI) / 180;
    const rotationSpeed = isRunning
      ? baseRotationSpeed * CONSTANTS.ZOMBIE_RUNNING_ROTATION_REDUCTION
      : baseRotationSpeed;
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

    const speed = this.currentSpeed;
    this.velocityX = Math.cos(this.rotation) * speed;
    this.velocityY = Math.sin(this.rotation) * speed;

    if (usesPhysics) {
      const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
      this.bodySprite.setVelocity(
        this.velocityX * velocityScale,
        this.velocityY * velocityScale
      );
    } else {
      const deltaX = this.velocityX * deltaTime;
      const deltaY = this.velocityY * deltaTime;
      this.applyMovement(deltaX, deltaY, deltaTime, this.collisionRadius);
    }

    if (!this.isBiting || !CONSTANTS.ZOMBIE_HEALTH_DECAY_DISABLED_DURING_BITE) {
      if (!isInvincible) {
        this.health = Math.max(0, this.health - CONSTANTS.ZOMBIE_HEALTH_DECAY * deltaTime);
      }
    }

    if (this.health <= 0) {
      if (isInvincible) {
        this.health = CONSTANTS.ZOMBIE_HEALTH_MAX;
      } else {
        this.die();
        return;
      }
    }

    this.updateSpriteFacing();
    this.updateSpeedTint();
  }

  bite(human) {
    if (!this.isAlive || this.isBiting || !human || !human.isAlive) {
      return;
    }

    if (!this.isRunning()) {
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
    this.velocityX = 0;
    this.velocityY = 0;

    if (!wasBiting) {
      this.recordBiteStart(human);
    }
  }

  finishBite() {
    const target = this.biteTarget;

    this.isBiting = false;
    this.biteTimer = 0;
    this.biteTarget = null;
    this.health = CONSTANTS.ZOMBIE_HEALTH_MAX;

    if (target) {
      target.resolveBite(this);
    }
  }

  cancelBite(human) {
    if (this.biteTarget && this.biteTarget !== human) {
      return;
    }

    this.isBiting = false;
    this.biteTimer = 0;
    this.biteTarget = null;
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
      const simTime = this.scene.simulationManager.simulationTime;
      this.deathTime = Math.max(0, simTime - this.spawnTime);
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
      this.replayIndex = 0;
      this.lastReplayElapsed = -Infinity;
      this.lastInputAction = null;
      this.replayInvalidated = false;
      this.pendingReplayBites = [];
    }
  }

  primeReplay(elapsed) {
    if (!this.actionLog || !Array.isArray(this.actionLog.actions)) {
      return;
    }

    const actions = this.actionLog.actions;
    let lastInput = null;
    let index = 0;

    while (index < actions.length && actions[index].time <= elapsed) {
      if (actions[index].type === 'input') {
        lastInput = actions[index];
      }
      index += 1;
    }

    this.replayIndex = index;
    this.lastReplayElapsed = elapsed;
    this.lastInputAction = lastInput;
    this.replayInvalidated = false;
    this.pendingReplayBites = [];
  }

  attachReplayLog(log) {
    if (!log) {
      return;
    }
    this.actionLog = log;
    if (typeof log.spawnTime === 'number') {
      this.spawnTime = log.spawnTime;
    }
    if (typeof log.deathTime === 'number') {
      this.deathTime = log.deathTime;
    }
  }

  recordInputAction(elapsed, angle, isRunning) {
    if (this.controlMode !== 'player') {
      return;
    }

    if (!this.actionLog || !Array.isArray(this.actionLog.actions)) {
      return;
    }

    const actions = this.actionLog.actions;
    const last = this.getLastInputAction(actions);
    const angleEps = CONSTANTS.REPLAY_ANGLE_EPS ?? 0.03;
    const angleDiff = last
      ? Math.abs(
          Math.atan2(Math.sin(angle - last.angle), Math.cos(angle - last.angle))
        )
      : Infinity;
    const runChanged = !last || last.isRunning !== isRunning;
    const angleChanged = !last || angleDiff >= angleEps;

    if (angleChanged || runChanged) {
      actions.push({
        time: Math.max(0, elapsed),
        type: 'input',
        angle,
        isRunning,
      });
    }
  }

  recordBiteStart(human) {
    if (this.controlMode !== 'player') {
      return;
    }

    if (!human || !Number.isInteger(human.id)) {
      return;
    }

    if (!this.actionLog) {
      this.scene.simulationManager.startZombieLog(this);
    }

    if (!this.actionLog || !Array.isArray(this.actionLog.actions)) {
      return;
    }

    const simTime = this.scene.simulationManager.simulationTime;
    const elapsed = simTime - this.spawnTime;
    this.actionLog.actions.push({
      time: Math.max(0, elapsed),
      type: 'biteStart',
      targetId: human.id,
    });
  }

  getLastInputAction(actions) {
    for (let i = actions.length - 1; i >= 0; i -= 1) {
      if (actions[i].type === 'input') {
        return actions[i];
      }
    }
    return null;
  }

  processReplayActions(elapsed) {
    if (!this.actionLog || !Array.isArray(this.actionLog.actions)) {
      return null;
    }

    if (this.replayInvalidated) {
      return this.lastInputAction;
    }

    if (elapsed < this.lastReplayElapsed) {
      this.replayIndex = 0;
      this.lastInputAction = null;
    }

    const actions = this.actionLog.actions;
    while (this.replayIndex < actions.length && actions[this.replayIndex].time <= elapsed) {
      const action = actions[this.replayIndex];
      if (action.type === 'input') {
        this.lastInputAction = action;
      } else if (action.type === 'biteStart') {
        this.queueReplayBite(action);
      }
      this.replayIndex += 1;
    }

    this.lastReplayElapsed = elapsed;
    return this.lastInputAction;
  }

  queueReplayBite(action) {
    if (!action) {
      return;
    }

    if (!this.pendingReplayBites) {
      this.pendingReplayBites = [];
    }

    this.pendingReplayBites.push(action);
  }

  consumeReplayBites() {
    if (
      this.controlMode !== 'replay' ||
      this.replayInvalidated ||
      !this.pendingReplayBites ||
      this.pendingReplayBites.length === 0
    ) {
      return;
    }

    if (this.isBiting) {
      return;
    }

    while (this.pendingReplayBites.length > 0) {
      const action = this.pendingReplayBites.shift();
      if (!this.handleReplayBite(action)) {
        // this.pendingReplayBites = [];
        // this.invalidateReplay();
        break;
      }
    }
  }

  handleReplayBite(action) {
    if (!action || !Number.isInteger(action.targetId)) {
      return false;
    }

    if (this.isBiting) {
      return false;
    }

    const target = this.scene.entityManager.getHumanById(action.targetId);
    if (!target || !target.isAlive) {
      console.warn('Replay bite target not found or not alive:', action.targetId);
      return false;
    }

    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const distanceSq = dx * dx + dy * dy;
    const zombieRadius = this.collisionRadius ?? 0;
    const humanRadius = target.collisionRadius ?? 0;
    const biteRange = zombieRadius + humanRadius + CONSTANTS.BITE_RANGE;
    const biteTolerance = CONSTANTS.REPLAY_BITE_TOLERANCE ?? 0;
    const allowedRange = biteRange + biteTolerance;
    if (distanceSq > allowedRange * allowedRange) {
      console.warn(
        'Replay bite target out of range:',
        action.targetId,
        Math.sqrt(distanceSq),
        '>',
        allowedRange
      );
      return false;
    }

    this.bite(target);
    return true;
  }

  invalidateReplay() {
    this.replayInvalidated = true;
    this.setControlMode('ai');
    this.stopMovement();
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

  getAiGridTargetAngle() {
    const mapManager = this.scene.mapManager;
    const navGrid = mapManager?.getNavigationGrid?.();
    const distanceGrid = mapManager?.getHumanDistanceGrid?.();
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
    ];

    for (const [nr, nc] of neighbors) {
      if (nr < 0 || nc < 0 || nr >= navGrid.rows || nc >= navGrid.cols) {
        continue;
      }
      if (!navGrid.grid[nr][nc]) {
        continue;
      }

      const distance = distanceGrid[nr][nc];
      if (distance < 0 || currentDistance < 0 || distance >= bestDistance) {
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
      return Math.atan2(targetY - this.y, targetX - this.x);
    }

    return mapManager.getCellFallbackAngle(row, col);
  }

  serialize() {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      alpha: this.sprite?.alpha ?? 1,
      rotation: this.rotation,
      velocityX: this.velocityX,
      velocityY: this.velocityY,
      currentSpeed: this.currentSpeed,
      health: this.health,
      isAlive: this.isAlive,
      isBiting: this.isBiting,
      biteTimer: this.biteTimer,
      biteTargetId: this.biteTarget?.id ?? null,
      controlMode: this.controlMode,
      spawnTime: this.spawnTime,
      deathTime: this.deathTime,
      runCooldownTimer: this.runCooldownTimer,
      runTimeElapsed : this.runTimeElapsed,
      lastRunInput: this.lastRunInput,
    };
  }

  applySnapshot(state) {
    this.x = state.x;
    this.y = state.y;
    this.rotation = state.rotation ?? this.rotation;
    this.velocityX = state.velocityX ?? 0;
    this.velocityY = state.velocityY ?? 0;
    this.currentSpeed = state.currentSpeed ?? CONSTANTS.ZOMBIE_SPEED;
    this.health = state.health ?? this.health;
    this.isAlive = state.isAlive !== false;
    this.isBiting = Boolean(state.isBiting);
    this.biteTimer = state.biteTimer ?? 0;
    this.pendingBiteTargetId = state.biteTargetId ?? null;
    this.spawnTime = state.spawnTime ?? this.spawnTime;
    this.deathTime = state.deathTime ?? this.deathTime;
    this.runCooldownTimer = state.runCooldownTimer ?? 0;
    this.runTimeElapsed = state.runTimeElapsed ?? Infinity;
    this.lastRunInput = Boolean(state.lastRunInput);
    this.replayIndex = 0;
    this.lastReplayElapsed = -Infinity;
    this.lastInputAction = null;
    this.replayInvalidated = false;
    this.pendingReplayBites = [];

    if (this.bodySprite) {
      this.bodySprite.setPosition(this.x, this.y);
      const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
      this.bodySprite.setVelocity(
        this.velocityX * velocityScale,
        this.velocityY * velocityScale
      );
    }

    this.prevX = this.x;
    this.prevY = this.y;
    this.prevRotation = this.rotation;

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
