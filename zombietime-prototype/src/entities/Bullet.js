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
    this.trail = [];
    this.trailGraphics = null;
    this.usesPhysics = false;

    const textureKey = `bullet-${this.kind}`;
    const color = this.kind === 'molotov' ? MOLOTOV_COLOR : BULLET_COLOR;
    this.trailColor = color;
    Entity.ensurePlaceholderTexture(scene, textureKey, BULLET_SIZE, BULLET_SIZE, color);

    if (scene.matter) {
      this.sprite = scene.matter.add.sprite(x, y, textureKey);
      this.sprite.setSensor(true);
      if (this.sprite.setIgnoreGravity) {
        this.sprite.setIgnoreGravity(true);
      }
      if (this.sprite.setCircle) {
        this.sprite.setCircle(BULLET_SIZE / 2);
      }
      if (this.sprite.setFrictionAir) {
        this.sprite.setFrictionAir(0);
      }
      const categories = scene.mapManager?.collisionCategories;
      if (categories) {
        if (this.sprite.setCollisionCategory) {
          this.sprite.setCollisionCategory(categories.bullet);
        }
        if (this.sprite.setCollidesWith) {
          this.sprite.setCollidesWith([categories.building]);
        }
      }
      if (this.sprite.body) {
        this.sprite.body.label = 'bullet';
      }
      if (this.sprite.setData) {
        this.sprite.setData('entity', this);
        this.sprite.setData('entityType', 'bullet');
      }
      if (this.sprite.setVelocity) {
        this.sprite.setVelocity(this.velocityX, this.velocityY);
      }
      this.usesPhysics = Boolean(this.sprite.body);
    } else {
      this.sprite = scene.add.sprite(x, y, textureKey);
    }
    this.sprite.setOrigin(0.5, 0.5);

    this.trailGraphics = scene.add.graphics();
  }

  update(deltaTime) {
    if (!this.isActive) {
      return;
    }

    this.prevX = this.x;
    this.prevY = this.y;

    if (this.usesPhysics && this.sprite) {
      if (this.sprite.setVelocity) {
        const velocityScale = deltaTime;
        this.sprite.setVelocity(
          this.velocityX * velocityScale,
          this.velocityY * velocityScale
        );
      }
      this.x = this.sprite.x;
      this.y = this.sprite.y;
    } else {
      this.x += this.velocityX * deltaTime;
      this.y += this.velocityY * deltaTime;

      if (this.sprite) {
        this.sprite.setPosition(this.x, this.y);
      }
    }

    this.trail.push({
      x1: this.prevX,
      y1: this.prevY,
      x2: this.x,
      y2: this.y,
      life: CONSTANTS.BULLET_TRAIL_FADE_DURATION,
    });

    for (const segment of this.trail) {
      segment.life = Math.max(0, segment.life - deltaTime);
    }
    this.trail = this.trail.filter((segment) => segment.life > 0);

    if (this.trailGraphics) {
      this.trailGraphics.clear();
      for (const segment of this.trail) {
        const alpha = segment.life / CONSTANTS.BULLET_TRAIL_FADE_DURATION;
        this.trailGraphics.lineStyle(2, this.trailColor, alpha);
        this.trailGraphics.beginPath();
        this.trailGraphics.moveTo(segment.x1, segment.y1);
        this.trailGraphics.lineTo(segment.x2, segment.y2);
        this.trailGraphics.strokePath();
      }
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

    if (this.sprite) {
      this.sprite.destroy();
      this.sprite = null;
    }

    if (this.trailGraphics) {
      this.trailGraphics.destroy();
      this.trailGraphics = null;
    }
  }
}

export default Bullet;
