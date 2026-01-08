/**
 * Human Entity Class
 * Base class for all human NPCs with AI behavior and weapons.
 */

import { CONSTANTS } from '../constants.js';
import Entity from './Entity.js';
import Corpse from './Corpse.js';

const HUMAN_COLORS = {
  civilian: 0x4aa3df,
  police: 0x2f6df6,
  swat: 0x1f2a44,
  'spec-ops': 0xb0b0b0,
  militia: 0x8b5a2b,
  bomber: 0xd9534f,
};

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

    super(scene, x, y, {
      textureKey: `human-${type}`,
      width: 18,
      height: 18,
      color,
      useMatter: true,
      bodyOptions: { isSensor: true },
    });

    this.type = type; // 'civilian', 'police', 'swat', 'spec-ops', 'militia', 'bomber'
    this.velocityX = 0;
    this.velocityY = 0;
    this.health = 100;
    this.isAlive = true;
    this.weapon = null; // Will be set based on type
    this.patrolRoute = Array.isArray(patrolRoute) ? patrolRoute : null;
    this.currentWaypointIndex = 0;
    this.waypointThreshold = 8;
  }

  update(deltaTime, zombies) {
    if (!this.isAlive) {
      return;
    }

    if (this.patrolRoute && this.patrolRoute.length > 0) {
      const target = this.patrolRoute[this.currentWaypointIndex];
      const dx = target.x - this.x;
      const dy = target.y - this.y;
      const distance = Math.hypot(dx, dy);

      if (distance <= this.waypointThreshold) {
        this.x = target.x;
        this.y = target.y;
        this.currentWaypointIndex =
          (this.currentWaypointIndex + 1) % this.patrolRoute.length;
        this.velocityX = 0;
        this.velocityY = 0;
      } else {
        const targetAngle = Math.atan2(dy, dx);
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

        const speed = CONSTANTS.HUMAN_PATROL_SPEED;
        this.velocityX = Math.cos(this.rotation) * speed;
        this.velocityY = Math.sin(this.rotation) * speed;

        const step = speed * deltaTime;
        const clampedStep = Math.min(step, distance);
        this.x += Math.cos(this.rotation) * clampedStep;
        this.y += Math.sin(this.rotation) * clampedStep;
      }
    } else {
      this.velocityX = 0;
      this.velocityY = 0;
    }

    super.update();
  }

  attack(target) {
    // This method will be implemented in Step 13
    // - Fire weapon at target
    // - Apply cooldown
  }

  takeDamage(amount) {
    if (!this.isAlive) {
      return;
    }

    this.health = Math.max(0, this.health - amount);

    if (this.health <= 0) {
      this.die();
    }
  }

  die() {
    if (!this.isAlive) {
      return;
    }

    this.isAlive = false;
    this.velocityX = 0;
    this.velocityY = 0;

    const corpse = new Corpse(this.scene, this.x, this.y, this.type);
    if (this.scene?.entityManager) {
      this.scene.entityManager.addCorpse(corpse);
    }

    this.destroy();
  }
}

export default Human;
