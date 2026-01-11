/**
 * Bullet Entity Class
 * Represents a projectile fired by ranged weapons.
 */

import { CONSTANTS } from '../constants.js';
import Entity from './Entity.js';

const BULLET_SIZE = 1;
const BULLET_COLOR = 0xf5f5f5;
const MOLOTOV_COLOR = 0xf5a623;

export class Bullet {
  constructor(scene, x, y, vx, vy, damage = CONSTANTS.BULLET_DAMAGE, options = {}) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.velocityX = vx;
    this.velocityY = vy;
    this.damage = damage;
    this.isActive = true;
    this.owner = options.owner ?? null;
    this.kind = options.kind ?? 'bullet';
    this.isBullet = true;

    const textureKey = `bullet-${this.kind}`;
    const color = this.kind === 'molotov' ? MOLOTOV_COLOR : BULLET_COLOR;
    this.trailColor = color;
    Entity.ensurePlaceholderTexture(scene, textureKey, BULLET_SIZE, BULLET_SIZE, color);

    this.sprite = scene.add.sprite(x, y, textureKey);
    this.sprite.setOrigin(0.5, 0.5);

    this.pendingOwnerId = null;
  }

  capturePreviousState() {
    this.prevX = this.x;
    this.prevY = this.y;
  }

  updateSim(deltaTime) {
    if (!this.isActive) {
      return;
    }

    let px = this.x;
    let py = this.y;
    let ex = px + this.velocityX * deltaTime;
    let ey = py + this.velocityY * deltaTime;

    const targetHit = this.scene.entityManager.findBulletHitAlongSegment(
      this, px, py, ex, ey
    )
    const buildingImpact = this.scene.mapManager.getSegmentImpactPoint(px, py, ex, ey);
    const targetFraction = targetHit?.fraction ?? Infinity;
    const buildingFraction = buildingImpact?.fraction ?? Infinity;

    if (targetHit && targetFraction <= buildingFraction) {
      this.x = targetHit.point.x;
      this.y = targetHit.point.y;
      this.onHit(targetHit.target);
    } else if (buildingImpact) {
      this.x = buildingImpact.x;
      this.y = buildingImpact.y;
      this.deactivate();
    } else {
      this.x = ex;
      this.y = ey;

      if (
        this.x < 0 ||
        this.y < 0 ||
        this.x > CONSTANTS.WORLD_WIDTH ||
        this.y > CONSTANTS.WORLD_HEIGHT
      ) {
        this.deactivate();
      }
    }

    this.scene.entityManager.addBulletTrailSegment({
      x1: px,
      y1: py,
      x2: this.x,
      y2: this.y,
      life: CONSTANTS.BULLET_TRAIL_FADE_DURATION,
      maxLife: CONSTANTS.BULLET_TRAIL_FADE_DURATION,
      color: this.trailColor,
    });
  }

  postSimUpdate(deltaTime) {
  }

  updateRender(alpha = 1) {
    if (!this.sprite) {
      return;
    }

    const clampedAlpha = Math.max(0, Math.min(1, alpha));
    const renderX = this.prevX + (this.x - this.prevX) * clampedAlpha;
    const renderY = this.prevY + (this.y - this.prevY) * clampedAlpha;
    this.sprite.setPosition(renderX, renderY);
  }

  onHit(target) {
    if (!this.isActive || !target || !target.isAlive) {
      return;
    }

    target.takeDamage(this.damage, this.owner);

    this.deactivate();
  }

  deactivate() {
    this.isActive = false;

    if (this.sprite) {
      this.sprite.destroy();
      this.sprite = null;
    }
  }

  serialize() {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      vx: this.velocityX,
      vy: this.velocityY,
      damage: this.damage,
      ownerId: this.owner?.id ?? null,
      kind: this.kind,
      isActive: this.isActive,
    };
  }

  applySnapshot(state) {
    this.x = state.x;
    this.y = state.y;
    this.velocityX = state.vx ?? this.velocityX;
    this.velocityY = state.vy ?? this.velocityY;
    this.damage = state.damage ?? this.damage;
    this.kind = state.kind ?? this.kind;
    this.isActive = state.isActive !== false;
    this.pendingOwnerId = state.ownerId ?? null;
    this.trailColor = this.kind === 'molotov' ? MOLOTOV_COLOR : BULLET_COLOR;

    this.prevX = this.x;
    this.prevY = this.y;

    if (!this.isActive) {
      this.deactivate();
    }
  }

  resolveSnapshotReferences(entityLookup) {
    if (!entityLookup || this.pendingOwnerId == null) {
      return;
    }

    this.owner = entityLookup.get(this.pendingOwnerId) ?? null;
    this.pendingOwnerId = null;
  }
}

export default Bullet;
