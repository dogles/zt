/**
 * Bullet Entity Class
 * Represents a projectile fired by ranged weapons.
 */

import { CONSTANTS } from '../constants.js';
import Entity from './Entity.js';

const BULLET_SIZE = 4;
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
    this.bodySprite = null;
    this.sprite = null;
    this.usesPhysics = false;

    const textureKey = `bullet-${this.kind}`;
    const color = this.kind === 'molotov' ? MOLOTOV_COLOR : BULLET_COLOR;
    this.trailColor = color;
    Entity.ensurePlaceholderTexture(scene, textureKey, BULLET_SIZE, BULLET_SIZE, color);

    if (scene.matter) {
      this.bodySprite = scene.matter.add.sprite(x, y, textureKey);
      this.bodySprite.setSensor(true);
      if (this.bodySprite.setIgnoreGravity) {
        this.bodySprite.setIgnoreGravity(true);
      }
      if (this.bodySprite.setCircle) {
        this.bodySprite.setCircle(BULLET_SIZE / 2);
      }
      if (this.bodySprite.setFrictionAir) {
        this.bodySprite.setFrictionAir(0);
      }
      const categories = scene.mapManager?.collisionCategories;
      if (categories) {
        if (this.bodySprite.setCollisionCategory) {
          this.bodySprite.setCollisionCategory(categories.bullet);
        }
        if (this.bodySprite.setCollidesWith) {
          this.bodySprite.setCollidesWith([categories.building]);
        }
      }
      if (this.bodySprite.body) {
        this.bodySprite.body.label = 'bullet';
      }
      if (this.bodySprite.setData) {
        this.bodySprite.setData('entity', this);
        this.bodySprite.setData('entityType', 'bullet');
      }
      if (this.bodySprite.setVelocity) {
        const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
        this.bodySprite.setVelocity(
          this.velocityX * velocityScale,
          this.velocityY * velocityScale
        );
      }
      if (this.bodySprite.setVisible) {
        this.bodySprite.setVisible(false);
      }
      this.usesPhysics = Boolean(this.bodySprite.body);
    }

    this.sprite = scene.add.sprite(x, y, textureKey);
    this.sprite.setOrigin(0.5, 0.5);

    this.pendingOwnerId = null;
  }

  capturePreviousState() {
    this.prevX = this.x;
    this.prevY = this.y;
  }

  syncFromBody() {
    if (!this.bodySprite || !this.bodySprite.body) {
      return;
    }

    this.x = this.bodySprite.x;
    this.y = this.bodySprite.y;
  }

  updateSim(deltaTime) {
    if (!this.isActive) {
      return;
    }

    if (this.usesPhysics && this.bodySprite?.setVelocity) {
      const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
      this.bodySprite.setVelocity(
        this.velocityX * velocityScale,
        this.velocityY * velocityScale
      );
      return;
    }

    this.x += this.velocityX * deltaTime;
    this.y += this.velocityY * deltaTime;
  }

  postSimUpdate(deltaTime) {
    if (!this.isActive) {
      return;
    }

    const entityManager = this.scene?.entityManager;
    if (entityManager && typeof entityManager.addBulletTrailSegment === 'function') {
      entityManager.addBulletTrailSegment({
        x1: this.prevX,
        y1: this.prevY,
        x2: this.x,
        y2: this.y,
        life: CONSTANTS.BULLET_TRAIL_FADE_DURATION,
        maxLife: CONSTANTS.BULLET_TRAIL_FADE_DURATION,
        color: this.trailColor,
      });
    }

    if (
      this.x < 0 ||
      this.y < 0 ||
      this.x > CONSTANTS.WORLD_WIDTH ||
      this.y > CONSTANTS.WORLD_HEIGHT
    ) {
      this.deactivate();
      return;
    }

    const mapManager = this.scene?.mapManager;
    if (mapManager && typeof mapManager.isBlocked === 'function') {
      if (mapManager.isBlocked(this.prevX, this.prevY, this.x, this.y)) {
        this.deactivate();
      }
    }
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

    if (typeof target.takeDamage === 'function') {
      target.takeDamage(this.damage);
    }

    this.deactivate();
  }

  deactivate() {
    this.isActive = false;

    if (this.bodySprite) {
      this.bodySprite.destroy();
      this.bodySprite = null;
    }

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

    if (this.bodySprite?.setPosition) {
      this.bodySprite.setPosition(this.x, this.y);
    }
    if (this.bodySprite?.setVelocity) {
      const velocityScale = CONSTANTS.MATTER_VELOCITY_SCALE ?? (1 / 60);
      this.bodySprite.setVelocity(
        this.velocityX * velocityScale,
        this.velocityY * velocityScale
      );
    }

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
