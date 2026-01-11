/**
 * Entity Manager Class
 * Manages all game entities (zombies, humans, corpses, bullets, etc.)
 */

import { CONSTANTS } from '../constants.js';
import Zombie from '../entities/Zombie.js';
import Human from '../entities/Human.js';
import Corpse from '../entities/Corpse.js';
import Bullet from '../entities/Bullet.js';

const getSegmentCircleIntersectionFraction = (
  x1,
  y1,
  x2,
  y2,
  cx,
  cy,
  radius
) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const fx = x1 - cx;
  const fy = y1 - cy;
  const a = dx * dx + dy * dy;
  if (a === 0) {
    return null;
  }

  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  const discriminant = b * b - 4 * a * c;

  if (discriminant < 0) {
    return null;
  }

  const sqrtDisc = Math.sqrt(discriminant);
  const t1 = (-b - sqrtDisc) / (2 * a);
  if (t1 >= 0 && t1 <= 1) {
    return t1;
  }

  const t2 = (-b + sqrtDisc) / (2 * a);
  if (t2 >= 0 && t2 <= 1) {
    return t2;
  }

  return null;
};

export class EntityManager {
  constructor(scene) {
    this.scene = scene;
    this.spawn = null;
    this.zombies = [];
    this.humans = [];
    this.corpses = [];
    this.bullets = [];
    this.fires = [];
    this.playerZombie = null; // Currently controlled zombie
    this.nextEntityId = 1;
    this.nextTrailId = 1;
    this.bulletTrails = [];
    this.trailGraphics = scene.add.graphics();
    this.trailGraphics.setDepth(5);
  }

  findFirstHumanBlocker(sourceHuman, startX, startY, endX, endY, ignoreHuman = null) {
    let closest = null;
    let closestFraction = Infinity;

    for (const human of this.humans) {
      if (!human || !human.isAlive) {
        continue;
      }
      if (human === sourceHuman || human === ignoreHuman) {
        continue;
      }

      const radius =
        human.collisionRadius ??
        (human.sprite?.displayWidth ? human.sprite.displayWidth / 2 : 8);
      const fraction = getSegmentCircleIntersectionFraction(
        startX,
        startY,
        endX,
        endY,
        human.x,
        human.y,
        radius
      );

      if (fraction == null || fraction < 0 || fraction > 1) {
        continue;
      }

      if (fraction < closestFraction) {
        closestFraction = fraction;
        closest = {
          human,
          fraction,
        };
      }
    }

    return closest;
  }

  addZombie(zombie) {
    this.assignEntityId(zombie);
    if (zombie.controlMode == null) {
      zombie.controlMode = 'player';
    }
    if (typeof zombie.spawnTime !== 'number') {
      zombie.spawnTime = this.scene.simulationManager.simulationTime;
    }
    this.zombies.push(zombie);

    if (!this.playerZombie) {
      this.playerZombie = zombie;
    }

    if (zombie.controlMode === 'player') {
      this.scene.simulationManager.startZombieLog(zombie);
    } else {
      this.scene.simulationManager.attachReplayLog(zombie);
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
    if (this.scene.simulationManager?.handleCorpseAdded) {
      this.scene.simulationManager.handleCorpseAdded(corpse, this);
    }
  }

  addBullet(bullet) {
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

    if (this.scene.mapManager) {
      this.scene.mapManager.updateHumanDistanceGrid(this.humans);
    }

    const isDetached = Boolean(this.scene.isDetached);
    for (const zombie of this.zombies) {
      const inputSource = zombie === this.playerZombie && !isDetached ? inputs : null;
      zombie.updateSim(deltaTime, inputSource);
    }

    for (const human of this.humans) {
      human.updateSim(deltaTime, this.zombies);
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
      zombie.updateRender(alpha);
    }

    for (const human of this.humans) {
      human.updateRender(alpha);
    }

    for (const corpse of this.corpses) {
      corpse.updateRender(alpha);
    }

    for (const bullet of this.bullets) {
      bullet.updateRender(alpha);
    }

    this.renderBulletTrails();
  }

  capturePreviousState() {
    for (const zombie of this.zombies) {
      zombie.capturePreviousState();
    }

    for (const human of this.humans) {
      human.capturePreviousState();
    }

    for (const corpse of this.corpses) {
      corpse.capturePreviousState();
    }

    for (const bullet of this.bullets) {
      bullet.capturePreviousState();
    }
  }

  syncFromPhysics() {
    for (const zombie of this.zombies) {
      zombie.syncFromBody({ syncRotation: false });
    }

    for (const human of this.humans) {
      human.syncFromBody({ syncRotation: false });
    }

    for (const corpse of this.corpses) {
      corpse.syncFromBody({ syncRotation: false });
    }

  }

  getCorpseToReanimate(fx, fy) {
    if (CONSTANTS.REWIND_CORPSE_SELECTION === 'newest') {
      for (let i = this.corpses.length - 1; i >= 0; i -= 1) {
        const corpse = this.corpses[i];
        if (!corpse || corpse.hasBeenReanimated) {
          continue;
        }
        if (corpse.isDestroyed && corpse.isDestroyed()) {
          continue;
        }
        return corpse;
      }
      return null;
    } else if (CONSTANTS.REWIND_CORPSE_SELECTION === 'oldest') {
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
    } else if (CONSTANTS.REWIND_CORPSE_SELECTION === 'closest') {
      let closestDistSq = Infinity;
      let closest = null;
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

        const dx = corpse.x - fx;
        const dy = corpse.y - fy;
        const distSq = dx * dx + dy * dy;
        if (distSq < closestDistSq) {
          closestDistSq = distSq;
          closest = corpse;
        }

        return closest;
      }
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
      zombie.consumeReplayBites();
    }
  }

  updateBulletsSim(deltaTime) {
    for (const bullet of this.bullets) {
      bullet.updateSim(deltaTime);
    }
  }

  updateBulletsPost(deltaTime) {
    const mapManager = this.scene.mapManager;

    for (const bullet of this.bullets) {
      bullet.postSimUpdate(deltaTime);

      if (!bullet || !bullet.isActive) {
        continue;
      }

      const startX = bullet.prevX;
      const startY = bullet.prevY;
      const endX = bullet.x;
      const endY = bullet.y;

      const targetHit = this.findBulletHitAlongSegment(
        bullet,
        startX,
        startY,
        endX,
        endY
      );
      const buildingImpact = mapManager?.getSegmentImpactPoint(
        startX,
        startY,
        endX,
        endY
      );
      const targetFraction = targetHit?.fraction ?? Infinity;
      const buildingFraction = buildingImpact?.fraction ?? Infinity;

      if (targetHit && targetFraction <= buildingFraction) {
        bullet.x = targetHit.point.x;
        bullet.y = targetHit.point.y;
        bullet.onHit(targetHit.target);
        continue;
      }

      if (buildingImpact) {
        bullet.x = buildingImpact.x;
        bullet.y = buildingImpact.y;
        bullet.deactivate();
        continue;
      }
    }

    this.bullets = this.bullets.filter((bullet) => bullet.isActive);
  }

  assignEntityId(entity) {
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
    const byId = (a, b) => a.id - b.id;
    this.zombies.sort(byId);
    this.humans.sort(byId);
    this.corpses.sort((a, b) => {
      if (a.createdAt != null && b.createdAt != null) {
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
      const actorAIsZombie = actorA instanceof Zombie;
      const radiusA = actorA.collisionRadius ?? 0;
      for (let j = i + 1; j < count; j += 1) {
        const actorB = actors[j];
        if (actorAIsZombie && actorB instanceof Zombie) {
          continue;
        }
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
          if (actorA.bodySprite) {
            actorA.bodySprite.setPosition(actorA.x, actorA.y);
            actorA.bodySprite.setVelocity(0, 0);
          }
        }

        if (moveB > 0) {
          actorB.x += nx * moveB;
          actorB.y += ny * moveB;
          actorB.velocityX = 0;
          actorB.velocityY = 0;
          if (actorB.bodySprite) {
            actorB.bodySprite.setPosition(actorB.x, actorB.y);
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

  // reanimateCorpse(corpse) {
  //   if (!corpse || corpse.hasBeenReanimated) {
  //     return null;
  //   }

  respawnPlayerZombie() {
    const zombie = new Zombie(this.scene, this.spawn.x, this.spawn.y); // corpse.x, corpse.y);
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
      zombie.destroy();
    }
    for (const human of this.humans) {
      human.destroy();
    }
    for (const corpse of this.corpses) {
      corpse.destroy();
    }
    for (const bullet of this.bullets) {
      bullet.deactivate();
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
      zombies: this.zombies.map((zombie) => zombie.serialize()),
      humans: this.humans.map((human) => human.serialize()),
      corpses: this.corpses.map((corpse) => corpse.serialize()),
      bullets: this.bullets
        .filter((bullet) => bullet.isActive)
        .map((bullet) => bullet.serialize()),
      trails: this.bulletTrails.map((segment) => ({ ...segment })),
      globals: {
        playerZombieId: this.playerZombie?.id ?? null,
      },
    };
  }

  applySnapshot(snapshot) {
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
      zombie.applySnapshot(state, entityLookup);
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
      human.applySnapshot(state, entityLookup);
      this.humans.push(human);
      entityLookup.set(human.id, human);
    }

    const corpseStates = Array.isArray(snapshot.corpses) ? snapshot.corpses : [];
    for (const state of corpseStates) {
      const corpse = new Corpse(this.scene, state.x, state.y, state.humanType);
      corpse.id = state.id;
      maxEntityId = Math.max(maxEntityId, corpse.id ?? 0);
      corpse.applySnapshot(state, entityLookup);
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
      bullet.applySnapshot(state, entityLookup);
      this.bullets.push(bullet);
      entityLookup.set(bullet.id, bullet);
    }

    this.nextEntityId = Math.max(this.nextEntityId, maxEntityId + 1);
    this.nextTrailId = Math.max(this.nextTrailId, maxTrailId + 1);

    for (const zombie of this.zombies) {
      this.scene.simulationManager.attachReplayLog(zombie);
    }

    const playerId = snapshot.globals?.playerZombieId ?? null;
    this.playerZombie = playerId
      ? this.zombies.find((zombie) => zombie.id === playerId) ?? null
      : null;

    for (const zombie of this.zombies) {
      zombie.resolveSnapshotReferences(entityLookup);
    }
    for (const human of this.humans) {
      human.resolveSnapshotReferences(entityLookup);
    }
    for (const bullet of this.bullets) {
      bullet.resolveSnapshotReferences(entityLookup);
    }
  }

  findBulletHitAlongSegment(bullet, startX, startY, endX, endY) {
    const bulletRadius = bullet.sprite?.displayWidth
      ? bullet.sprite.displayWidth / 2
      : 0;
    let closest = null;
    let closestFraction = Infinity;
    const targets = [...this.zombies, ...this.humans];

    for (const target of targets) {
      if (!target || !target.isAlive || target === bullet.owner) {
        continue;
      }

      const targetRadius = target.sprite?.displayWidth
        ? target.sprite.displayWidth / 2
        : 8;
      const combinedRadius = targetRadius + bulletRadius;
      const fraction = getSegmentCircleIntersectionFraction(
        startX,
        startY,
        endX,
        endY,
        target.x,
        target.y,
        combinedRadius
      );

      if (fraction == null || fraction < 0 || fraction > 1) {
        continue;
      }

      if (fraction < closestFraction) {
        closestFraction = fraction;
        closest = {
          target,
          fraction,
          point: {
            x: startX + (endX - startX) * fraction,
            y: startY + (endY - startY) * fraction,
          },
        };
      }
    }

    return closest;
  }
}

export default EntityManager;
