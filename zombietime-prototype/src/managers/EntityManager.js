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
    this.updateSim(deltaTime, inputs);
    this.syncFromPhysics();
    this.postPhysicsUpdate(deltaTime);
    this.updateRender(1);
  }

  updateSim(deltaTime, inputs) {
    this.capturePreviousState();

    for (const zombie of this.zombies) {
      const inputSource = zombie === this.playerZombie ? inputs : null;
      if (zombie && typeof zombie.updateSim === 'function') {
        zombie.updateSim(deltaTime, inputSource);
      }
    }

    for (const human of this.humans) {
      if (human && typeof human.updateSim === 'function') {
        human.updateSim(deltaTime, this.zombies);
      }
    }

    this.updateBulletsSim(deltaTime);
  }

  postPhysicsUpdate(deltaTime) {
    this.handleBiteCollisions();
    this.updateBulletsPost(deltaTime);
  }

  updateRender(alpha) {
    for (const zombie of this.zombies) {
      if (zombie && typeof zombie.updateRender === 'function') {
        zombie.updateRender(alpha);
      }
    }

    for (const human of this.humans) {
      if (human && typeof human.updateRender === 'function') {
        human.updateRender(alpha);
      }
    }

    for (const corpse of this.corpses) {
      if (corpse && typeof corpse.updateRender === 'function') {
        corpse.updateRender(alpha);
      }
    }

    for (const bullet of this.bullets) {
      if (bullet && typeof bullet.updateRender === 'function') {
        bullet.updateRender(alpha);
      }
    }
  }

  capturePreviousState() {
    for (const zombie of this.zombies) {
      if (zombie && typeof zombie.capturePreviousState === 'function') {
        zombie.capturePreviousState();
      }
    }

    for (const human of this.humans) {
      if (human && typeof human.capturePreviousState === 'function') {
        human.capturePreviousState();
      }
    }

    for (const corpse of this.corpses) {
      if (corpse && typeof corpse.capturePreviousState === 'function') {
        corpse.capturePreviousState();
      }
    }

    for (const bullet of this.bullets) {
      if (bullet && typeof bullet.capturePreviousState === 'function') {
        bullet.capturePreviousState();
      }
    }
  }

  syncFromPhysics() {
    for (const zombie of this.zombies) {
      if (zombie && typeof zombie.syncFromBody === 'function') {
        zombie.syncFromBody({ syncRotation: false });
      }
    }

    for (const human of this.humans) {
      if (human && typeof human.syncFromBody === 'function') {
        human.syncFromBody({ syncRotation: false });
      }
    }

    for (const corpse of this.corpses) {
      if (corpse && typeof corpse.syncFromBody === 'function') {
        corpse.syncFromBody({ syncRotation: false });
      }
    }

    for (const bullet of this.bullets) {
      if (bullet && typeof bullet.syncFromBody === 'function') {
        bullet.syncFromBody();
      }
    }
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

  updateBulletsSim(deltaTime) {
    for (const bullet of this.bullets) {
      if (bullet && typeof bullet.updateSim === 'function') {
        bullet.updateSim(deltaTime);
      }
    }
  }

  updateBulletsPost(deltaTime) {
    for (const bullet of this.bullets) {
      if (bullet && typeof bullet.postSimUpdate === 'function') {
        bullet.postSimUpdate(deltaTime);
      }

      if (!bullet || !bullet.isActive) {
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
