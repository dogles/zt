/**
 * Bullet Entity Class
 * Represents a projectile fired by ranged weapons.
 */

export class Bullet {
  constructor(scene, x, y, vx, vy, damage = 10) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.velocityX = vx;
    this.velocityY = vy;
    this.damage = damage;
    this.isActive = true;
    this.sprite = null; // Will be set when Phaser sprite is created
    this.trail = []; // Trail particles for visual effect
  }

  update(deltaTime) {
    // This method will be implemented in Step 14
    // - Update position
    // - Check collision with obstacles
    // - Check collision with entities
    // - Update trail
  }

  onHit(target) {
    // This method will be implemented in Step 14
    // - Deal damage to target
    // - Deactivate bullet
  }
}

export default Bullet;
