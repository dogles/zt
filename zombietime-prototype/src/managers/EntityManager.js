/**
 * Entity Manager Class
 * Manages all game entities (zombies, humans, corpses, bullets, etc.)
 */

import { CONSTANTS } from '../constants.js';
import Zombie from '../entities/Zombie.js';
import Human from '../entities/Human.js';
import Corpse from '../entities/Corpse.js';
import Bullet from '../entities/Bullet.js';

export class EntityManager {
  constructor(scene) {
    this.scene = scene;
    this.zombies = [];
    this.humans = [];
    this.corpses = [];
    this.bullets = [];
    this.fires = [];
    this.playerZombie = null; // Currently controlled zombie
    this.nextEntityId = 1;
    this.nextTrailId = 1;
    this.bulletTrails = [];
    this.trailGraphics = scene?.add?.graphics ? scene.add.graphics() : null;
    if (this.trailGraphics?.setDepth) {
      this.trailGraphics.setDepth(5);
    }
  }

  addZombie(zombie) {
    this.assignEntityId(zombie);
    if (zombie && zombie.controlMode == null) {
      zombie.controlMode = 'player';
    }
    if (zombie && typeof zombie.spawnTime !== 'number') {
      zombie.spawnTime = this.scene?.simulationManager?.simulationTime ?? 0;
    }
    this.zombies.push(zombie);

    if (!this.playerZombie) {
      this.playerZombie = zombie;
    }

    if (zombie?.controlMode === 'player') {
      this.scene?.simulationManager?.startZombieLog?.(zombie);
    } else {
      this.scene?.simulationManager?.attachReplayLog?.(zombie);
    }
  }

  addHuman(human) {
    this.assignEntityId(human);
    this.humans.push(human);
  }

  addCorpse(corpse) {
    this.assignEntityId(corpse);
    this.corpses.push(corpse);
    this.corpses.sort((a, b) => a.createdAt - b.createdAt);
  }

  addBullet(bullet) {
    if (!bullet) {
      return;
    }

    this.assignEntityId(bullet);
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
    this.sortEntitiesById();

    const isDetached = Boolean(this.scene?.isDetached);
    for (const zombie of this.zombies) {
      const inputSource = zombie === this.playerZombie && !isDetached ? inputs : null;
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
    this.resolveActorCollisions();
    this.processReplayBites();
    this.handleBiteCollisions();
    this.updateBulletsPost(deltaTime);
    this.updateBulletTrails(deltaTime);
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

    this.renderBulletTrails();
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
    for (const corpse of this.corpses) {
      if (!corpse) {
        continue;
      }
      if (corpse.hasBeenReanimated) {
        continue;
      }
      if (corpse.isDestroyed && corpse.isDestroyed()) {
        continue;
      }
      return corpse;
    }
    return null;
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
      if (zombie.controlMode === 'replay') {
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

  processReplayBites() {
    for (const zombie of this.zombies) {
      if (!zombie || !zombie.isAlive) {
        continue;
      }
      if (zombie.controlMode !== 'replay') {
        continue;
      }
      if (typeof zombie.consumeReplayBites === 'function') {
        zombie.consumeReplayBites();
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

  assignEntityId(entity) {
    if (!entity) {
      return null;
    }

    if (Number.isInteger(entity.id)) {
      this.nextEntityId = Math.max(this.nextEntityId, entity.id + 1);
      return entity.id;
    }

    const id = this.nextEntityId;
    this.nextEntityId += 1;
    entity.id = id;
    return id;
  }

  addBulletTrailSegment(segment) {
    if (!segment) {
      return;
    }
    const id = this.nextTrailId;
    this.nextTrailId += 1;
    const maxLife = segment.maxLife ?? segment.life ?? CONSTANTS.BULLET_TRAIL_FADE_DURATION;
    this.bulletTrails.push({ id, maxLife, ...segment });
  }

  updateBulletTrails(deltaTime) {
    if (!this.bulletTrails.length) {
      return;
    }

    for (const segment of this.bulletTrails) {
      segment.life = Math.max(0, segment.life - deltaTime);
    }

    this.bulletTrails = this.bulletTrails.filter((segment) => segment.life > 0);
  }

  renderBulletTrails() {
    if (!this.trailGraphics) {
      return;
    }

    this.trailGraphics.clear();
    for (const segment of this.bulletTrails) {
      const maxLife = segment.maxLife ?? CONSTANTS.BULLET_TRAIL_FADE_DURATION;
      const alphaScale = maxLife > 0 ? segment.life / maxLife : 1;
      this.trailGraphics.lineStyle(2, segment.color ?? 0xf5f5f5, alphaScale);
      this.trailGraphics.beginPath();
      this.trailGraphics.moveTo(segment.x1, segment.y1);
      this.trailGraphics.lineTo(segment.x2, segment.y2);
      this.trailGraphics.strokePath();
    }
  }

  sortEntitiesById() {
    const byId = (a, b) => (a?.id ?? 0) - (b?.id ?? 0);
    this.zombies.sort(byId);
    this.humans.sort(byId);
    this.corpses.sort((a, b) => {
      if (a?.createdAt != null && b?.createdAt != null) {
        return a.createdAt - b.createdAt;
      }
      return byId(a, b);
    });
    this.bullets.sort(byId);
  }

  resolveActorCollisions() {
    const actors = [...this.zombies, ...this.humans].filter(
      (actor) => actor && actor.isAlive
    );
    const count = actors.length;
    if (count < 2) {
      return;
    }

    const stationarySpeedSq = 0.01 * 0.01;

    for (let i = 0; i < count - 1; i += 1) {
      const actorA = actors[i];
      const radiusA = actorA.collisionRadius ?? 0;
      for (let j = i + 1; j < count; j += 1) {
        const actorB = actors[j];
        const radiusB = actorB.collisionRadius ?? 0;
        const minDist = radiusA + radiusB;
        if (minDist <= 0) {
          continue;
        }

        const dx = actorB.x - actorA.x;
        const dy = actorB.y - actorA.y;
        const distSq = dx * dx + dy * dy;
        const minDistSq = minDist * minDist;

        if (distSq >= minDistSq) {
          continue;
        }

        const dist = Math.sqrt(distSq);
        const nx = dist > 0 ? dx / dist : 1;
        const ny = dist > 0 ? dy / dist : 0;
        const overlap = minDist - (dist || 0);

        const speedASq =
          (actorA.velocityX ?? 0) * (actorA.velocityX ?? 0) +
          (actorA.velocityY ?? 0) * (actorA.velocityY ?? 0);
        const speedBSq =
          (actorB.velocityX ?? 0) * (actorB.velocityX ?? 0) +
          (actorB.velocityY ?? 0) * (actorB.velocityY ?? 0);

        const aStationary = speedASq <= stationarySpeedSq;
        const bStationary = speedBSq <= stationarySpeedSq;

        let moveA = 0;
        let moveB = 0;
        if (aStationary && !bStationary) {
          moveB = overlap;
        } else if (bStationary && !aStationary) {
          moveA = overlap;
        } else {
          moveA = overlap * 0.5;
          moveB = overlap * 0.5;
        }

        if (moveA > 0) {
          actorA.x -= nx * moveA;
          actorA.y -= ny * moveA;
          actorA.velocityX = 0;
          actorA.velocityY = 0;
          if (actorA.bodySprite?.setPosition) {
            actorA.bodySprite.setPosition(actorA.x, actorA.y);
          }
          if (actorA.bodySprite?.setVelocity) {
            actorA.bodySprite.setVelocity(0, 0);
          }
        }

        if (moveB > 0) {
          actorB.x += nx * moveB;
          actorB.y += ny * moveB;
          actorB.velocityX = 0;
          actorB.velocityY = 0;
          if (actorB.bodySprite?.setPosition) {
            actorB.bodySprite.setPosition(actorB.x, actorB.y);
          }
          if (actorB.bodySprite?.setVelocity) {
            actorB.bodySprite.setVelocity(0, 0);
          }
        }
      }
    }
  }

  removeCorpse(corpse) {
    if (!corpse) {
      return;
    }

    const index = this.corpses.indexOf(corpse);
    if (index !== -1) {
      this.corpses.splice(index, 1);
    }
  }

  reanimateCorpse(corpse) {
    if (!corpse || corpse.hasBeenReanimated) {
      return null;
    }

    const zombie = new Zombie(this.scene, corpse.x, corpse.y);
    corpse.hasBeenReanimated = true;
    corpse.destroy();
    this.removeCorpse(corpse);
    this.addZombie(zombie);
    this.playerZombie = zombie;
    return zombie;
  }

  getCorpseById(id) {
    return this.corpses.find((corpse) => corpse && corpse.id === id) ?? null;
  }

  getHumanById(id) {
    return this.humans.find((human) => human && human.id === id) ?? null;
  }

  clearEntities() {
    for (const zombie of this.zombies) {
      zombie?.destroy?.();
    }
    for (const human of this.humans) {
      human?.destroy?.();
    }
    for (const corpse of this.corpses) {
      corpse?.destroy?.();
    }
    for (const bullet of this.bullets) {
      if (bullet?.deactivate) {
        bullet.deactivate();
      } else {
        bullet?.destroy?.();
      }
    }

    this.zombies = [];
    this.humans = [];
    this.corpses = [];
    this.bullets = [];
    this.playerZombie = null;
    this.bulletTrails = [];
    if (this.trailGraphics) {
      this.trailGraphics.clear();
    }
  }

  createSnapshot() {
    return {
      zombies: this.zombies.map((zombie) =>
        typeof zombie.serialize === 'function' ? zombie.serialize() : null
      ).filter(Boolean),
      humans: this.humans.map((human) =>
        typeof human.serialize === 'function' ? human.serialize() : null
      ).filter(Boolean),
      corpses: this.corpses.map((corpse) =>
        typeof corpse.serialize === 'function' ? corpse.serialize() : null
      ).filter(Boolean),
      bullets: this.bullets
        .filter((bullet) => bullet?.isActive)
        .map((bullet) =>
          typeof bullet.serialize === 'function' ? bullet.serialize() : null
        )
        .filter(Boolean),
      trails: this.bulletTrails.map((segment) => ({ ...segment })),
      globals: {
        playerZombieId: this.playerZombie?.id ?? null,
      },
    };
  }

  applySnapshot(snapshot) {
    if (!snapshot) {
      return;
    }

    this.clearEntities();
    this.bulletTrails = Array.isArray(snapshot.trails)
      ? snapshot.trails.map((segment) => ({ ...segment }))
      : [];

    let maxEntityId = 0;
    let maxTrailId = 0;
    const entityLookup = new Map();

    for (const segment of this.bulletTrails) {
      if (Number.isInteger(segment.id)) {
        maxTrailId = Math.max(maxTrailId, segment.id);
      }
    }

    const zombieStates = Array.isArray(snapshot.zombies) ? snapshot.zombies : [];
    for (const state of zombieStates) {
      const zombie = new Zombie(this.scene, state.x, state.y);
      zombie.id = state.id;
      maxEntityId = Math.max(maxEntityId, zombie.id ?? 0);
      if (zombie.applySnapshot) {
        zombie.applySnapshot(state, entityLookup);
      }
      this.zombies.push(zombie);
      entityLookup.set(zombie.id, zombie);
    }

    const humanStates = Array.isArray(snapshot.humans) ? snapshot.humans : [];
    for (const state of humanStates) {
      const human = new Human(this.scene, state.x, state.y, {
        type: state.type,
        patrolRoute: state.patrolRoute,
      });
      human.id = state.id;
      maxEntityId = Math.max(maxEntityId, human.id ?? 0);
      if (human.applySnapshot) {
        human.applySnapshot(state, entityLookup);
      }
      this.humans.push(human);
      entityLookup.set(human.id, human);
    }

    const corpseStates = Array.isArray(snapshot.corpses) ? snapshot.corpses : [];
    for (const state of corpseStates) {
      const corpse = new Corpse(this.scene, state.x, state.y, state.humanType);
      corpse.id = state.id;
      maxEntityId = Math.max(maxEntityId, corpse.id ?? 0);
      if (corpse.applySnapshot) {
        corpse.applySnapshot(state, entityLookup);
      }
      this.corpses.push(corpse);
      entityLookup.set(corpse.id, corpse);
    }
    this.corpses.sort((a, b) => a.createdAt - b.createdAt);

    const bulletStates = Array.isArray(snapshot.bullets) ? snapshot.bullets : [];
    for (const state of bulletStates) {
      const bullet = new Bullet(
        this.scene,
        state.x,
        state.y,
        state.vx,
        state.vy,
        state.damage,
        { owner: null, kind: state.kind }
      );
      bullet.id = state.id;
      maxEntityId = Math.max(maxEntityId, bullet.id ?? 0);
      if (bullet.applySnapshot) {
        bullet.applySnapshot(state, entityLookup);
      }
      this.bullets.push(bullet);
      entityLookup.set(bullet.id, bullet);
    }

    this.nextEntityId = Math.max(this.nextEntityId, maxEntityId + 1);
    this.nextTrailId = Math.max(this.nextTrailId, maxTrailId + 1);

    for (const zombie of this.zombies) {
      this.scene?.simulationManager?.attachReplayLog?.(zombie);
    }

    const playerId = snapshot.globals?.playerZombieId ?? null;
    this.playerZombie = playerId
      ? this.zombies.find((zombie) => zombie.id === playerId) ?? null
      : null;

    for (const zombie of this.zombies) {
      zombie?.resolveSnapshotReferences?.(entityLookup);
    }
    for (const human of this.humans) {
      human?.resolveSnapshotReferences?.(entityLookup);
    }
    for (const bullet of this.bullets) {
      bullet?.resolveSnapshotReferences?.(entityLookup);
    }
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
