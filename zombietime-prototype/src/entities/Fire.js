/**
 * Fire Entity Class
 * Represents a fire area created by Molotov weapons.
 */

export class Fire {
  constructor(scene, x, y, duration = 5.0, damageRadius = 80) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.duration = duration;
    this.damageRadius = damageRadius;
    this.damagePerSecond = 30;
    this.createdAt = Date.now();
    this.sprite = null; // Will be set when Phaser sprite is created
    this.particles = null; // Will be particle emitter
  }

  update(deltaTime) {
    // This method will be implemented in Step 23
    // - Check if expired
    // - Damage entities in radius
    // - Update particle effect
  }

  isExpired() {
    // This method will be implemented in Step 23
    return (Date.now() - this.createdAt) / 1000 > this.duration;
  }

  getDamageInRadius(x, y, radius) {
    // This method will be implemented in Step 23
    // - Return damage amount if target is in radius, else 0
  }
}

export default Fire;
