/**
 * Base Entity Class
 * Provides shared position, rotation, and sprite handling.
 */

export class Entity {
  constructor(scene, x, y, options = {}) {
    const {
      textureKey = 'entity-placeholder',
      width = 16,
      height = 16,
      color = 0xffffff,
      rotation = 0,
      useMatter = false,
      bodyOptions = {},
    } = options;

    this.scene = scene;
    this.x = x;
    this.y = y;
    this.rotation = rotation;
    this.prevX = x;
    this.prevY = y;
    this.prevRotation = rotation;
    this.syncRenderRotation = true;

    Entity.ensurePlaceholderTexture(scene, textureKey, width, height, color);
    this.bodySprite = null;
    if (useMatter && scene.matter) {
      this.bodySprite = scene.matter.add.sprite(x, y, textureKey);
      if (bodyOptions.isStatic && this.bodySprite.setStatic) {
        this.bodySprite.setStatic(true);
      }
      if (bodyOptions.isSensor && this.bodySprite.setSensor) {
        this.bodySprite.setSensor(true);
      }
      if (bodyOptions.shape === 'circle' && typeof bodyOptions.radius === 'number') {
        if (this.bodySprite.setCircle) {
          this.bodySprite.setCircle(bodyOptions.radius);
        }
      }
      if (this.bodySprite.setIgnoreGravity) {
        this.bodySprite.setIgnoreGravity(true);
      }
      if (this.bodySprite.setFixedRotation) {
        this.bodySprite.setFixedRotation();
      }
      if (typeof bodyOptions.frictionAir === 'number' && this.bodySprite.setFrictionAir) {
        this.bodySprite.setFrictionAir(bodyOptions.frictionAir);
      }
      if (bodyOptions.label && this.bodySprite.body) {
        this.bodySprite.body.label = bodyOptions.label;
      }
      if (bodyOptions.collisionCategory && this.bodySprite.setCollisionCategory) {
        this.bodySprite.setCollisionCategory(bodyOptions.collisionCategory);
      }
      if (bodyOptions.collidesWith && this.bodySprite.setCollidesWith) {
        this.bodySprite.setCollidesWith(bodyOptions.collidesWith);
      }
      if (this.bodySprite.setVisible) {
        this.bodySprite.setVisible(false);
      }
      this.bodySprite.setOrigin(0.5, 0.5);
    }

    this.sprite = scene.add.sprite(x, y, textureKey);
    this.sprite.setOrigin(0.5, 0.5);
    this.sprite.setRotation(this.rotation);
  }

  static ensurePlaceholderTexture(scene, key, width, height, color) {
    if (scene.textures.exists(key)) {
      return;
    }

    const graphics = scene.make.graphics({ x: 0, y: 0, add: false });
    graphics.fillStyle(color, 1);
    graphics.fillRect(0, 0, width, height);
    graphics.generateTexture(key, width, height);
    graphics.destroy();
  }

  capturePreviousState() {
    this.prevX = this.x;
    this.prevY = this.y;
    this.prevRotation = this.rotation;
  }

  syncFromBody(options = {}) {
    const bodySprite = this.bodySprite;
    if (!bodySprite || !bodySprite.body) {
      return;
    }

    this.x = bodySprite.x;
    this.y = bodySprite.y;
    if (options.syncRotation) {
      this.rotation = bodySprite.rotation;
    }
  }

  getInterpolatedRotation(alpha) {
    const delta = Math.atan2(
      Math.sin(this.rotation - this.prevRotation),
      Math.cos(this.rotation - this.prevRotation)
    );
    return this.prevRotation + delta * alpha;
  }

  updateRender(alpha = 1) {
    if (!this.sprite) {
      return;
    }

    const clampedAlpha = Math.max(0, Math.min(1, alpha));
    const renderX = this.prevX + (this.x - this.prevX) * clampedAlpha;
    const renderY = this.prevY + (this.y - this.prevY) * clampedAlpha;
    this.sprite.setPosition(renderX, renderY);
    if (this.syncRenderRotation) {
      this.sprite.setRotation(this.getInterpolatedRotation(clampedAlpha));
    }
  }

  update(options = {}) {
    const alpha = typeof options.alpha === 'number' ? options.alpha : 1;
    this.updateRender(alpha);
  }

  applyMovement(deltaX, deltaY, deltaTime, radius) {
    const mapManager = this.scene?.mapManager;
    let nextX = this.x + deltaX;
    let nextY = this.y + deltaY;
    let resolvedDeltaX = deltaX;
    let resolvedDeltaY = deltaY;

    if (mapManager && typeof mapManager.resolveMovement === 'function' && typeof radius === 'number') {
      const result = mapManager.resolveMovement(this.x, this.y, deltaX, deltaY, radius);
      nextX = result.x;
      nextY = result.y;
      resolvedDeltaX = result.dx;
      resolvedDeltaY = result.dy;
    }

    this.x = nextX;
    this.y = nextY;

    if (
      typeof deltaTime === 'number' &&
      deltaTime > 0 &&
      typeof this.velocityX === 'number' &&
      typeof this.velocityY === 'number'
    ) {
      this.velocityX = resolvedDeltaX / deltaTime;
      this.velocityY = resolvedDeltaY / deltaTime;
    }

    return { x: nextX, y: nextY, dx: resolvedDeltaX, dy: resolvedDeltaY };
  }

  destroy() {
    if (this.bodySprite) {
      this.bodySprite.destroy();
      this.bodySprite = null;
    }
    if (this.sprite) {
      this.sprite.destroy();
      this.sprite = null;
    }
  }
}

export default Entity;
