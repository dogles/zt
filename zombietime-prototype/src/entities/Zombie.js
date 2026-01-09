/**
 * Zombie Entity Class
 * Represents a player-controlled zombie with movement, rotation, and bite mechanics.
 */

import { CONSTANTS } from '../constants.js';
import Entity from './Entity.js';

export class Zombie extends Entity {
  constructor(scene, x, y) {
    const spriteSize = CONSTANTS.ZOMBIE_SPRITE_SIZE;
    super(scene, x, y, {
      textureKey: 'zombie-idle',
      width: spriteSize,
      height: spriteSize,
      color: 0x39d353,
      useMatter: true,
      bodyOptions: {
        shape: 'circle',
        radius: CONSTANTS.ZOMBIE_COLLISION_RADIUS,
        frictionAir: 0.1,
        label: 'zombie',
        collisionCategory: scene?.mapManager?.collisionCategories?.actor,
        collidesWith: scene?.mapManager?.collisionCategories
          ? [
              scene.mapManager.collisionCategories.building,
              scene.mapManager.collisionCategories.obstacle,
              scene.mapManager.collisionCategories.actor,
            ]
          : undefined,
      },
    });

    if (this.sprite) {
      this.sprite.setDisplaySize(spriteSize, spriteSize);
      if (this.sprite.setFrame) {
        this.sprite.setFrame(0);
      }
    }

    this.velocityX = 0;
    this.velocityY = 0;
    this.health = CONSTANTS.ZOMBIE_HEALTH_MAX;
    this.isAlive = true;
    this.isBiting = false;
    this.biteTimer = 0;
    this.biteTarget = null;
    this.lastFacingAngle = null;
    this.collisionRadius = CONSTANTS.ZOMBIE_COLLISION_RADIUS ?? spriteSize / 2;
    this.usesPhysics = Boolean(this.sprite?.body);
  }

  update(deltaTime, inputs) {
    if (!this.isAlive) {
      return;
    }

    const isInvincible = Boolean(this.scene?.debugInvincibleZombies);
    const usesPhysics = this.usesPhysics && this.sprite?.body;

    if (usesPhysics) {
      super.update({ syncFromBody: true, syncRotation: false });
    }

    if (this.isBiting) {
      this.biteTimer = Math.max(0, this.biteTimer - deltaTime);
      this.velocityX = 0;
      this.velocityY = 0;
      if (usesPhysics && this.sprite?.setVelocity) {
        this.sprite.setVelocity(0, 0);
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

      super.update({ syncFromBody: usesPhysics, syncRotation: false });
      this.updateSpriteFacing();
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

    if (usesPhysics && this.sprite?.setVelocity) {
      const velocityScale = deltaTime;
      this.sprite.setVelocity(this.velocityX * velocityScale, this.velocityY * velocityScale);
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

    super.update({ syncFromBody: usesPhysics, syncRotation: false });
    this.updateSpriteFacing();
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

    this.isBiting = true;
    this.biteTarget = human;
    this.biteTimer = CONSTANTS.BITE_DURATION;
    this.velocityX = 0;
    this.velocityY = 0;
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

  takeDamage(amount) {
    if (this.scene?.debugInvincibleZombies) {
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
    if (this.scene?.debugInvincibleZombies) {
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

    if (this.sprite && this.sprite.setTint) {
      this.sprite.setTint(0x4a4a4a);
    }

    console.log('Zombie died');
  }

  updateSpriteFacing() {
    if (!this.sprite) {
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
}

export default Zombie;
