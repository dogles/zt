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

    Entity.ensurePlaceholderTexture(scene, textureKey, width, height, color);
    if (useMatter && scene.matter) {
      this.sprite = scene.matter.add.sprite(x, y, textureKey);
      if (bodyOptions.isStatic) {
        this.sprite.setStatic(true);
      }
      if (bodyOptions.isSensor) {
        this.sprite.setSensor(true);
      }
      if (bodyOptions.shape === 'circle' && typeof bodyOptions.radius === 'number') {
        if (this.sprite.setCircle) {
          this.sprite.setCircle(bodyOptions.radius);
        }
      }
      if (this.sprite.setIgnoreGravity) {
        this.sprite.setIgnoreGravity(true);
      }
      if (this.sprite.setFixedRotation) {
        this.sprite.setFixedRotation();
      }
      if (typeof bodyOptions.frictionAir === 'number' && this.sprite.setFrictionAir) {
        this.sprite.setFrictionAir(bodyOptions.frictionAir);
      }
      if (bodyOptions.label && this.sprite.body) {
        this.sprite.body.label = bodyOptions.label;
      }
      if (bodyOptions.collisionCategory && this.sprite.setCollisionCategory) {
        this.sprite.setCollisionCategory(bodyOptions.collisionCategory);
      }
      if (bodyOptions.collidesWith && this.sprite.setCollidesWith) {
        this.sprite.setCollidesWith(bodyOptions.collidesWith);
      }
    } else {
      this.sprite = scene.add.sprite(x, y, textureKey);
    }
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

  update(options = {}) {
    if (!this.sprite) {
      return;
    }

    const syncRotation = options.syncRotation !== false;

    if (options.syncFromBody && this.sprite.body) {
      this.x = this.sprite.x;
      this.y = this.sprite.y;
      if (options.syncRotationFromBody) {
        this.rotation = this.sprite.rotation;
      }
      if (syncRotation) {
        this.sprite.setRotation(this.rotation);
      }
      return;
    }

    this.sprite.setPosition(this.x, this.y);
    if (syncRotation) {
      this.sprite.setRotation(this.rotation);
    }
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
    if (this.sprite) {
      this.sprite.destroy();
      this.sprite = null;
    }
  }
}

export default Entity;
