/**
 * Zombie Entity Class
 * Represents a player-controlled zombie with movement, rotation, and bite mechanics.
 */

import { CONSTANTS } from '../constants.js';
import Entity from './Entity.js';

export class Zombie extends Entity {
  constructor(scene, x, y) {
    super(scene, x, y, {
      textureKey: 'zombie-placeholder',
      width: 20,
      height: 20,
      color: 0x39d353,
      useMatter: true,
      bodyOptions: { isSensor: true },
    });

    this.velocityX = 0;
    this.velocityY = 0;
    this.health = CONSTANTS.ZOMBIE_HEALTH_MAX;
    this.isAlive = true;
    this.isBiting = false;
    this.biteTimer = 0;
  }

  update(deltaTime, inputs) {
    if (!this.isAlive) {
      return;
    }

    if (inputs) {
      const targetAngle = inputs.getMouseAngle(this.x, this.y);
      const isRunning = inputs.isRunning();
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
    }

    const speedMultiplier =
      inputs && inputs.isRunning()
        ? CONSTANTS.ZOMBIE_RUN_SPEED_MULTIPLIER
        : 1;
    const speed = CONSTANTS.ZOMBIE_SPEED * speedMultiplier;
    this.velocityX = Math.cos(this.rotation) * speed;
    this.velocityY = Math.sin(this.rotation) * speed;

    this.x += this.velocityX * deltaTime;
    this.y += this.velocityY * deltaTime;

    if (!this.isBiting || !CONSTANTS.ZOMBIE_HEALTH_DECAY_DISABLED_DURING_BITE) {
      this.health = Math.max(0, this.health - CONSTANTS.ZOMBIE_HEALTH_DECAY * deltaTime);
    }

    if (this.health <= 0) {
      this.die();
      return;
    }

    super.update();
  }

  bite(human) {
    // This method will be implemented in Step 11
    // - Start bite animation
    // - Prevent movement
    // - Deal damage to human
  }

  takeDamage(amount) {
    // This method will be implemented in Step 12
    // - Reduce health
    // - Check for death
  }

  die() {
    // This method will be implemented in Step 12
    // - Mark as dead
    // - Create corpse
    // - Trigger reanimation
  }

  replay(action) {
    // This method will be implemented in Step 18
    // - Replay recorded action during rewind
  }
}

export default Zombie;
