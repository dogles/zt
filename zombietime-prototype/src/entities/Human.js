/**
 * Human Entity Class
 * Base class for all human NPCs with AI behavior and weapons.
 */

import { CONSTANTS } from '../constants.js';
import Entity from './Entity.js';
import Corpse from './Corpse.js';
import Bullet from './Bullet.js';

const HUMAN_COLORS = {
  civilian: 0x4aa3df,
  police: 0x2f6df6,
  swat: 0x1f2a44,
  'spec-ops': 0xb0b0b0,
  militia: 0x8b5a2b,
  bomber: 0xd9534f,
};
const HUMAN_IDLE_ANGLES = [0, 45, 90, 135, 180];
const HUMAN_TEXTURE_KEYS = {
  civilian: {
    idle: 'civ-idle',
    flee: 'civ-flee',
  },
  swat: {
    idle: 'ranger-idle',
  },
};
const DEFAULT_HUMAN_TEXTURE_KEY = 'cop-idle';

const getHumanTextureKey = (type, isFleeing) => {
  const entry = HUMAN_TEXTURE_KEYS[type];
  if (entry) {
    if (isFleeing && entry.flee) {
      return entry.flee;
    }
    if (entry.idle) {
      return entry.idle;
    }
  }
  return DEFAULT_HUMAN_TEXTURE_KEY;
};

class RangedWeapon {
  constructor({ cooldown, reloadTime, rounds, spread, pellets = 1, damage }) {
    this.type = 'ranged';
    this.cooldown = cooldown;
    this.reloadTime = reloadTime;
    this.rounds = rounds;
    this.spread = spread;
    this.pellets = pellets;
    this.damage = damage;
    this.cooldownRemaining = 0;
    this.reloadRemaining = 0;
    this.pendingReload = false;
    this.roundsRemaining = rounds;
  }

  update(deltaTime) {
    this.cooldownRemaining = Math.max(0, this.cooldownRemaining - deltaTime);

    if (!this.isReloading() && this.pendingReload && this.cooldownRemaining === 0) {
      this.pendingReload = false;
      if (this.reloadTime > 0) {
        this.reloadRemaining = this.reloadTime;
      } else {
        this.roundsRemaining = this.rounds;
      }
    }

    if (this.reloadRemaining > 0) {
      this.reloadRemaining = Math.max(0, this.reloadRemaining - deltaTime);
      if (this.reloadRemaining === 0) {
        this.roundsRemaining = this.rounds;
      }
    }
  }

  isReloading() {
    return this.reloadRemaining > 0;
  }

  canFire() {
    return this.cooldownRemaining === 0 && !this.isReloading() && this.roundsRemaining > 0;
  }

  consumeRound() {
    if (this.roundsRemaining <= 0) {
      return;
    }

    this.roundsRemaining -= 1;
    this.cooldownRemaining = this.cooldown;

    if (this.roundsRemaining === 0) {
      this.pendingReload = true;
    }
  }

  getState() {
    return {
      type: this.type,
      cooldownRemaining: this.cooldownRemaining,
      reloadRemaining: this.reloadRemaining,
      pendingReload: this.pendingReload,
      roundsRemaining: this.roundsRemaining,
    };
  }

  applyState(state) {
    if (!state) {
      return;
    }
    this.cooldownRemaining = state.cooldownRemaining ?? this.cooldownRemaining;
    this.reloadRemaining = state.reloadRemaining ?? this.reloadRemaining;
    this.pendingReload = state.pendingReload ?? this.pendingReload;
    this.roundsRemaining = state.roundsRemaining ?? this.roundsRemaining;
  }
}

class MeleeWeapon {
  constructor({ cooldown, damage, range, arc }) {
    this.type = 'melee';
    this.cooldown = cooldown;
    this.damage = damage;
    this.range = range;
    this.arc = arc;
    this.cooldownRemaining = 0;
  }

  update(deltaTime) {
    this.cooldownRemaining = Math.max(0, this.cooldownRemaining - deltaTime);
  }

  canSwing() {
    return this.cooldownRemaining === 0;
  }

  triggerSwing() {
    this.cooldownRemaining = this.cooldown;
  }

  getState() {
    return {
      type: this.type,
      cooldownRemaining: this.cooldownRemaining,
    };
  }

  applyState(state) {
    if (!state) {
      return;
    }
    this.cooldownRemaining = state.cooldownRemaining ?? this.cooldownRemaining;
  }
}

export class Human extends Entity {
  constructor(scene, x, y, options = {}) {
    const resolvedOptions =
      typeof options === 'string'
        ? { type: options }
        : options;
    const {
      type = 'civilian',
      patrolRoute = null,
    } = resolvedOptions;
    const color = HUMAN_COLORS[type] ?? HUMAN_COLORS.civilian;
    const textureKey = getHumanTextureKey(type, false);

    const spriteSize = CONSTANTS.HUMAN_SPRITE_SIZE;
    const categories = scene.mapManager.collisionCategories;

    super(scene, x, y, {
      textureKey,
      width: spriteSize,
      height: spriteSize,
      color,
      useMatter: true,
      bodyOptions: {
        shape: 'circle',
        radius: CONSTANTS.HUMAN_COLLISION_RADIUS,
        frictionAir: 0.1,
        label: 'human',
        collisionCategory: categories.actor,
        collidesWith: [categories.building, categories.obstacle],
      },
    });

    if (this.sprite) {
      this.sprite.setDisplaySize(spriteSize, spriteSize);
      this.sprite.setDepth(CONSTANTS.ENTITY_RENDER_DEPTH_LIVING);
      if (this.sprite.setFrame) {
        this.sprite.setFrame(0);
      }
    }

    this.type = type; // 'civilian', 'police', 'swat', 'spec-ops', 'militia', 'bomber'
    this.velocityX = 0;
    this.velocityY = 0;
    this.health = 100;
    this.isAlive = true;
    this.isFleeing = false;
    this.fleeCooldownRemaining = 0;
    this.weapon = null; // Will be set based on type
    this.hasThrownMolotov = false;
    this.bitingZombies = new Set();
    this.patrolRoute = Array.isArray(patrolRoute) ? patrolRoute : null;
    this.currentWaypointIndex = 0;
    this.waypointThreshold = 8;
    this.lastFacingAngle = null;
    this.collisionRadius = CONSTANTS.HUMAN_COLLISION_RADIUS ?? spriteSize / 2;
    this.usesPhysics = Boolean(this.bodySprite.body);
    this.syncRenderRotation = false;
    this.pendingBitingZombieIds = [];

    this.weapon = this.createWeapon(type);
  }

  updateBiteTint() {
    if (!this.sprite || !this.isAlive) {
      return;
    }

    const isReloading = Boolean(
      this.weapon && typeof this.weapon.isReloading === 'function' && this.weapon.isReloading()
    );
    if (isReloading) {
      this.sprite.setTint(CONSTANTS.HUMAN_RELOAD_TINT);
      return;
    }

    if (this.bitingZombies.size > 0) {
      this.sprite.setTint(0xff4d4d);
    } else {
      this.sprite.clearTint();
    }
  }

  updateSim(deltaTime, zombies) {
    if (!this.isAlive) {
      return;
    }

    this.isFleeing = false;
    const usesPhysics = this.usesPhysics && this.bodySprite.body;

    if (this.weapon) {
      this.weapon.update(deltaTime);
    }

    if (this.bitingZombies.size > 0) {
      this.applyBiteDamage(
        CONSTANTS.BITE_DAMAGE_PER_SECOND * this.bitingZombies.size * deltaTime
      );
      this.velocityX = 0;
      this.velocityY = 0;
      if (usesPhysics) {
        this.bodySprite.setVelocity(0, 0);
      }
      this.updateSpriteFacing();
      this.updateBiteTint();
      return;
    }

    if (this.weapon && this.weapon.isReloading && this.weapon.isReloading()) {
      this.velocityX = 0;
      this.velocityY = 0;
      if (usesPhysics) {
        this.bodySprite.setVelocity(0, 0);
      }
      this.updateSpriteFacing();
      this.updateBiteTint();
      return;
    }

    const detectionRadius = this.getDetectionRadius();
    const target = detectionRadius ? this.findNearestZombie(zombies, detectionRadius) : null;
    let handled = false;
    let wantsToFlee = false;

    if (this.type === 'civilian') {
      if (target) {
        wantsToFlee = true;
        this.fleeFrom(target, deltaTime);
        handled = true;
      }
    } else if (this.type === 'bomber') {
      if (!this.hasThrownMolotov && target) {
        this.throwMolotov(target);
        this.hasThrownMolotov = true;
      }

      if (target) {
        wantsToFlee = true;
        this.fleeFrom(target, deltaTime);
        handled = true;
      }
    } else if (this.weapon && this.weapon.type === 'melee') {
      if (target) {
        handled = this.handleMelee(target, deltaTime);
      }
    } else if (this.weapon && this.weapon.type === 'ranged') {
      if (target) {
        handled = this.handleRanged(target, deltaTime);
      }
    }

    if (!handled) {
      this.patrol(deltaTime);
    }

    if (wantsToFlee) {
      this.isFleeing = true;
      this.fleeCooldownRemaining = CONSTANTS.HUMAN_FLEE_COOLDOWN_SECONDS ?? 0;
    } else if (this.fleeCooldownRemaining > 0) {
      this.fleeCooldownRemaining = Math.max(0, this.fleeCooldownRemaining - deltaTime);
      if (this.fleeCooldownRemaining > 0) {
        this.isFleeing = true;
      }
    }

    this.updateSpriteFacing();
    this.updateBiteTint();
  }

  updateSpriteFacing() {
    const sprite = this.sprite;
    if (!sprite) {
      return;
    }

    const textureKey = getHumanTextureKey(this.type, this.isFleeing);
    if (sprite.texture?.key !== textureKey) {
      sprite.setTexture(textureKey);
      this.lastFacingAngle = null;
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
    const availableAngles = sprite.texture?.frameTotal
      ? HUMAN_IDLE_ANGLES.slice(0, sprite.texture.frameTotal)
      : HUMAN_IDLE_ANGLES;
    let snappedAngle = availableAngles[0];
    let closestDiff = Infinity;

    for (const angle of availableAngles) {
      const diff = Math.abs(absAngle - angle);
      if (diff < closestDiff) {
        closestDiff = diff;
        snappedAngle = angle;
      }
    }

    if (this.lastFacingAngle !== snappedAngle) {
      const frameIndex = availableAngles.indexOf(snappedAngle);
      const currentFrame = Number(sprite.frame?.name);
      if (sprite.setFrame && currentFrame !== frameIndex) {
        sprite.setFrame(frameIndex);
      }

      const shouldFlip = angleDegrees < 0;
      if (sprite.flipX !== shouldFlip) {
        sprite.setFlipX(shouldFlip);
      }

      this.lastFacingAngle = snappedAngle;
    }
  }

  attack(target) {
    if (!this.weapon || !target || !target.isAlive) {
      return;
    }

    if (this.weapon.type === 'melee') {
      if (!this.weapon.canSwing()) {
        return;
      }

      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const distance = Math.hypot(dx, dy);
      if (distance > this.weapon.range) {
        return;
      }

      const targetAngle = Math.atan2(dy, dx);
      const arcRadians = (this.weapon.arc * Math.PI) / 180;
      const angleDiff = Math.atan2(
        Math.sin(targetAngle - this.rotation),
        Math.cos(targetAngle - this.rotation)
      );
      if (Math.abs(angleDiff) > arcRadians / 2) {
        return;
      }

      target.takeDamage(this.weapon.damage, this);
      this.weapon.triggerSwing();
      return;
    }

    if (this.weapon.type === 'ranged') {
      if (!this.weapon.canFire()) {
        return;
      }

      const baseAngle = this.rotation;
      const pellets = this.weapon.pellets || 1;

      for (let i = 0; i < pellets; i += 1) {
        const spread = (this.getRandom() * 2 - 1) * this.weapon.spread;
        const angle = baseAngle + spread;
        this.spawnBullet(angle, CONSTANTS.BULLET_SPEED, this.weapon.damage);
      }

      this.weapon.consumeRound();
    }
  }

  createWeapon(type) {
    switch (type) {
      case 'police':
        return new RangedWeapon({
          cooldown: CONSTANTS.POLICE_PISTOL_COOLDOWN,
          reloadTime: CONSTANTS.POLICE_PISTOL_RELOAD_TIME,
          rounds: CONSTANTS.POLICE_PISTOL_ROUNDS,
          spread: CONSTANTS.POLICE_PISTOL_SPREAD,
          damage: CONSTANTS.BULLET_DAMAGE,
        });
      case 'swat':
        return new RangedWeapon({
          cooldown: CONSTANTS.SWAT_SHOTGUN_COOLDOWN,
          reloadTime: CONSTANTS.SWAT_SHOTGUN_RELOAD_TIME,
          rounds: CONSTANTS.SWAT_SHOTGUN_ROUNDS,
          spread: CONSTANTS.SWAT_SHOTGUN_SPREAD,
          pellets: CONSTANTS.SWAT_SHOTGUN_PELLETS_PER_SHOT,
          damage: CONSTANTS.BULLET_DAMAGE,
        });
      case 'spec-ops':
        return new RangedWeapon({
          cooldown: CONSTANTS.SPEC_OPS_RIFLE_COOLDOWN,
          reloadTime: CONSTANTS.SPEC_OPS_RIFLE_RELOAD_TIME,
          rounds: CONSTANTS.SPEC_OPS_RIFLE_ROUNDS,
          spread: CONSTANTS.SPEC_OPS_RIFLE_SPREAD,
          damage: CONSTANTS.BULLET_DAMAGE,
        });
      case 'militia':
        return new MeleeWeapon({
          cooldown: CONSTANTS.MELEE_COOLDOWN,
          damage: CONSTANTS.MELEE_DAMAGE,
          range: CONSTANTS.MELEE_DAMAGE_RANGE,
          arc: CONSTANTS.MELEE_DAMAGE_ARC,
        });
      default:
        return null;
    }
  }

  getDetectionRadius() {
    switch (this.type) {
      case 'civilian':
        return CONSTANTS.CIVILIAN_FLEE_DETECTION_RADIUS;
      case 'police':
        return CONSTANTS.POLICE_DETECT_RADIUS;
      case 'swat':
        return CONSTANTS.SWAT_DETECT_RADIUS;
      case 'spec-ops':
        return CONSTANTS.SPEC_OPS_DETECT_RADIUS;
      case 'militia':
        return CONSTANTS.MILITIA_DETECT_RADIUS;
      case 'bomber':
        return CONSTANTS.BOMBER_DETECT_RADIUS;
      default:
        return CONSTANTS.CIVILIAN_FLEE_DETECTION_RADIUS;
    }
  }

  getRandom() {
    return this.scene.rng();
  }

  isTargetVisible(target) {
    if (!target || !target.isAlive) {
      return false;
    }

    const mapManager = this.scene.mapManager;
    const blockedByBuilding = Boolean(
      mapManager &&
        mapManager.getSegmentImpactPoint &&
        mapManager.getSegmentImpactPoint(this.x, this.y, target.x, target.y)?.fraction < 1
    );

    if (blockedByBuilding) {
      return false;
    }

    return !mapManager.isBlocked(this.x, this.y, target.x, target.y);
  }

  findNearestZombie(zombies, radius) {
    if (!Array.isArray(zombies)) {
      return null;
    }

    let nearest = null;
    let nearestDistance = Infinity;

    for (const zombie of zombies) {
      if (!zombie || !zombie.isAlive) {
        continue;
      }

      const dx = zombie.x - this.x;
      const dy = zombie.y - this.y;
      const distance = Math.hypot(dx, dy);

      if (distance <= radius && distance < nearestDistance && this.isTargetVisible(zombie)) {
        nearest = zombie;
        nearestDistance = distance;
      }
    }

    return nearest;
  }

  turnToward(targetAngle, deltaTime) {
    const rotationSpeed = (CONSTANTS.HUMAN_ROTATION_SPEED * Math.PI) / 180;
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
  }

  moveForward(speed, deltaTime) {
    this.velocityX = Math.cos(this.rotation) * speed;
    this.velocityY = Math.sin(this.rotation) * speed;
    if (this.usesPhysics) {
      const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
      this.bodySprite.setVelocity(
        this.velocityX * velocityScale,
        this.velocityY * velocityScale
      );
      return;
    }
    const deltaX = this.velocityX * deltaTime;
    const deltaY = this.velocityY * deltaTime;
    this.applyMovement(deltaX, deltaY, deltaTime, this.collisionRadius);
  }

  patrol(deltaTime) {
    if (!this.patrolRoute || this.patrolRoute.length === 0) {
      this.velocityX = 0;
      this.velocityY = 0;
      if (this.usesPhysics) {
        this.bodySprite.setVelocity(0, 0);
      }
      return;
    }

    const target = this.patrolRoute[this.currentWaypointIndex];
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const distance = Math.hypot(dx, dy);

    if (distance <= this.waypointThreshold) {
      this.x = target.x;
      this.y = target.y;
      if (this.usesPhysics) {
        this.bodySprite.setPosition(this.x, this.y);
        this.bodySprite.setVelocity(0, 0);
      }
      this.currentWaypointIndex =
        (this.currentWaypointIndex + 1) % this.patrolRoute.length;
      this.velocityX = 0;
      this.velocityY = 0;
      return;
    }

    const targetAngle = Math.atan2(dy, dx);
    this.turnToward(targetAngle, deltaTime);

    const speed = CONSTANTS.HUMAN_PATROL_SPEED;
    const step = speed * deltaTime;
    const clampedStep = Math.min(step, distance);
    this.velocityX = Math.cos(this.rotation) * speed;
    this.velocityY = Math.sin(this.rotation) * speed;
    if (this.usesPhysics) {
      const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
      const appliedSpeed = deltaTime > 0 ? clampedStep / deltaTime : 0;
      this.bodySprite.setVelocity(
        Math.cos(this.rotation) * appliedSpeed * velocityScale,
        Math.sin(this.rotation) * appliedSpeed * velocityScale
      );
      return;
    }
    const deltaX = Math.cos(this.rotation) * clampedStep;
    const deltaY = Math.sin(this.rotation) * clampedStep;
    this.applyMovement(deltaX, deltaY, deltaTime, this.collisionRadius);
  }

  fleeFrom(target, deltaTime) {
    const angle = Math.atan2(this.y - target.y, this.x - target.x);
    this.turnToward(angle, deltaTime);
    this.moveForward(CONSTANTS.HUMAN_FLEE_SPEED, deltaTime);
  }

  handleRanged(target, deltaTime) {
    const targetAngle = Math.atan2(target.y - this.y, target.x - this.x);
    this.turnToward(targetAngle, deltaTime);
    this.velocityX = 0;
    this.velocityY = 0;
    if (this.usesPhysics) {
      this.bodySprite.setVelocity(0, 0);
    }

    const aimDiffRadians = Math.atan2(
      Math.sin(targetAngle - this.rotation),
      Math.cos(targetAngle - this.rotation)
    );
    const aimDiffDegrees = Math.abs((aimDiffRadians * 180) / Math.PI);
    const aimTolerance = CONSTANTS.HUMAN_RANGED_AIM_TOLERANCE_DEGREES ?? 5;

    if (aimDiffDegrees <= aimTolerance) {
      const startX = this.x;
      const startY = this.y;
      const endX = target.x;
      const endY = target.y;

      const buildingImpact = this.scene.mapManager?.getSegmentImpactPoint(
        startX,
        startY,
        endX,
        endY
      );
      if (buildingImpact && buildingImpact.fraction < 1) {
        return true;
      }

      const humanBlock = this.scene.entityManager.findFirstHumanBlocker(
        this,
        startX,
        startY,
        endX,
        endY
      );
      if (humanBlock) {
        return true;
      }

      this.attack(target);
    }

    return true;
  }

  handleMelee(target, deltaTime) {
    const targetAngle = Math.atan2(target.y - this.y, target.x - this.x);
    const distance = Math.hypot(target.x - this.x, target.y - this.y);

    this.turnToward(targetAngle, deltaTime);

    if (distance <= CONSTANTS.MELEE_DAMAGE_RANGE) {
      this.velocityX = 0;
      this.velocityY = 0;
      if (this.usesPhysics) {
        this.bodySprite.setVelocity(0, 0);
      }
      this.attack(target);
    } else {
      this.moveForward(CONSTANTS.HUMAN_PATROL_SPEED, deltaTime);
    }

    return true;
  }

  spawnBullet(angle, speed, damage, kind = 'bullet') {
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const bullet = new Bullet(this.scene, this.x, this.y, vx, vy, damage, {
      owner: this,
      kind,
    });
    this.scene.entityManager.addBullet(bullet);
  }

  throwMolotov(target) {
    const angle = Math.atan2(target.y - this.y, target.x - this.x);
    this.spawnBullet(angle, CONSTANTS.BULLET_SPEED, CONSTANTS.BULLET_DAMAGE, 'molotov');
  }

  applyBiteDamage(amount) {
    this.health = Math.max(0, this.health - amount);
  }

  registerBite(zombie) {
    if (!this.isAlive || !zombie) {
      return;
    }

    this.bitingZombies.add(zombie);

    for (const biter of this.bitingZombies) {
      biter.resetBiteTimer(this);
    }
  }

  resolveBite(zombie) {
    if (!this.isAlive) {
      return;
    }

    this.bitingZombies.delete(zombie);

    if (this.bitingZombies.size === 0) {
      this.die(zombie);
    }
  }

  removeBiter(zombie) {
    this.bitingZombies.delete(zombie);
  }

  clearBites() {
    for (const zombie of this.bitingZombies) {
      zombie.cancelBite(this);
    }
    this.bitingZombies.clear();
  }

  takeDamage(amount, source = null) {
    if (!this.isAlive) {
      return;
    }

    this.health = Math.max(0, this.health - amount);

    if (this.health <= 0) {
      this.die(source);
    }
  }

  die(source = null) {
    if (!this.isAlive) {
      return;
    }

    this.clearBites();
    this.isAlive = false;
    this.velocityX = 0;
    this.velocityY = 0;

    if (source == this.scene.entityManager.playerZombie) {
      this.scene.simulationManager.numRespawns++;
    }

    const corpse = new Corpse(this.scene, this.x, this.y, this.type);
    this.scene.entityManager.addCorpse(corpse, this);

    this.destroy();
  }

  serialize() {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      rotation: this.rotation,
      velocityX: this.velocityX,
      velocityY: this.velocityY,
      health: this.health,
      isAlive: this.isAlive,
      isFleeing: this.isFleeing,
      fleeCooldownRemaining: this.fleeCooldownRemaining,
      type: this.type,
      patrolRoute: this.patrolRoute,
      currentWaypointIndex: this.currentWaypointIndex,
      hasThrownMolotov: this.hasThrownMolotov,
      bitingZombieIds: Array.from(this.bitingZombies).map((zombie) => zombie.id),
      weaponState: this.weapon ? this.weapon.getState() : null,
    };
  }

  applySnapshot(state) {
    this.x = state.x;
    this.y = state.y;
    this.rotation = state.rotation ?? this.rotation;
    this.velocityX = state.velocityX ?? 0;
    this.velocityY = state.velocityY ?? 0;
    this.health = state.health ?? this.health;
    this.isAlive = state.isAlive !== false;
    this.isFleeing = Boolean(state.isFleeing);
    this.fleeCooldownRemaining = state.fleeCooldownRemaining ?? 0;
    this.type = state.type ?? this.type;
    this.patrolRoute = state.patrolRoute ?? this.patrolRoute;
    this.currentWaypointIndex = state.currentWaypointIndex ?? 0;
    this.hasThrownMolotov = Boolean(state.hasThrownMolotov);
    this.pendingBitingZombieIds = Array.isArray(state.bitingZombieIds)
      ? state.bitingZombieIds
      : [];
    this.bitingZombies.clear();

    if (this.weapon) {
      this.weapon.applyState(state.weaponState);
    }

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

    if (!this.isAlive) {
      this.destroy();
    } else {
      this.updateSpriteFacing();
      this.updateBiteTint();
    }
  }

  resolveSnapshotReferences(entityLookup) {
    if (!entityLookup || !this.pendingBitingZombieIds?.length) {
      return;
    }

    this.bitingZombies.clear();
    for (const zombieId of this.pendingBitingZombieIds) {
      const zombie = entityLookup.get(zombieId);
      if (zombie) {
        this.bitingZombies.add(zombie);
      }
    }
    this.pendingBitingZombieIds = [];
    this.updateBiteTint();
  }
}

export default Human;
