/**
 * Entity Manager Class
 * Manages all game entities (zombies, humans, corpses, bullets, etc.)
 */

import { CONSTANTS } from '../constants.js';

export class EntityManager {
  constructor(scene) {
    this.scene = scene;
    this.zombies = [];
    this.humans = [];
    this.corpses = [];
    this.bullets = [];
    this.fires = [];
    this.playerZombie = null; // Currently controlled zombie
  }

  addZombie(zombie) {
    this.zombies.push(zombie);

    if (!this.playerZombie) {
      this.playerZombie = zombie;
    }
  }

  addHuman(human) {
    this.humans.push(human);
  }

  addCorpse(corpse) {
    this.corpses.push(corpse);
    this.corpses.sort((a, b) => a.createdAt - b.createdAt);
  }

  addBullet(bullet) {
    if (!bullet) {
      return;
    }

    this.bullets.push(bullet);
  }

  addFire(fire) {
    // This method will be implemented in Step 23
    // - Add fire to list
  }

  updateAll(deltaTime, inputs) {
    for (const zombie of this.zombies) {
      const inputSource = zombie === this.playerZombie ? inputs : null;
      zombie.update(deltaTime, inputSource);
    }

    for (const human of this.humans) {
      human.update(deltaTime, this.zombies);
    }

    this.handleBiteCollisions();
    this.updateBullets(deltaTime);
  }

  getOldestUnreanimatedCorpse() {
    // This method will be implemented in Step 17
    // - Return oldest corpse not yet reanimated
  }

  getEntityAt(x, y, radius = 10) {
    // This method will be implemented for testing
    // - Return entity at approximate location
  }

  handleBiteCollisions() {
    for (const zombie of this.zombies) {
      if (!zombie || !zombie.isAlive || zombie.isBiting) {
        continue;
      }

      for (const human of this.humans) {
        if (!human || !human.isAlive) {
          continue;
        }

        const dx = human.x - zombie.x;
        const dy = human.y - zombie.y;
        const distanceSq = dx * dx + dy * dy;
        const zombieRadius = zombie.collisionRadius ?? 0;
        const humanRadius = human.collisionRadius ?? 0;
        const biteRange = zombieRadius + humanRadius + CONSTANTS.BITE_RANGE;
        if (distanceSq <= biteRange * biteRange) {
          zombie.bite(human);
          break;
        }
      }
    }
  }

  updateBullets(deltaTime) {
    for (const bullet of this.bullets) {
      bullet.update(deltaTime);

      if (!bullet.isActive) {
        continue;
      }

      const hitTarget = this.findBulletTarget(bullet);
      if (hitTarget) {
        bullet.onHit(hitTarget);
      }
    }

    this.bullets = this.bullets.filter((bullet) => bullet.isActive);
  }

  findBulletTarget(bullet) {
    const targets = [...this.zombies, ...this.humans];

    for (const target of targets) {
      if (!target || !target.isAlive || target === bullet.owner) {
        continue;
      }

      if (this.isBulletColliding(bullet, target)) {
        return target;
      }
    }

    return null;
  }

  isBulletColliding(bullet, target) {
    const bulletRadius = bullet.sprite?.displayWidth
      ? bullet.sprite.displayWidth / 2
      : 2;
    const targetRadius = target.sprite?.displayWidth
      ? target.sprite.displayWidth / 2
      : 8;
    const dx = target.x - bullet.x;
    const dy = target.y - bullet.y;
    const radius = bulletRadius + targetRadius;

    return dx * dx + dy * dy <= radius * radius;
  }
}

export default EntityManager;
