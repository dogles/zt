/**
 * Human Entity Class
 * Base class for all human NPCs with AI behavior and weapons.
 */

export class Human {
  constructor(scene, x, y, type = 'civilian') {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.type = type; // 'civilian', 'police', 'swat', 'spec-ops', 'militia', 'bomber'
    this.rotation = 0; // radians
    this.velocityX = 0;
    this.velocityY = 0;
    this.health = 100;
    this.isAlive = true;
    this.weapon = null; // Will be set based on type
    this.patrolRoute = null;
    this.sprite = null; // Will be set when Phaser sprite is created
  }

  update(deltaTime, zombies) {
    // This method will be implemented in Step 9
    // - AI behavior (patrol, flee, attack)
    // - Rotation toward target
    // - Weapon management
  }

  attack(target) {
    // This method will be implemented in Step 13
    // - Fire weapon at target
    // - Apply cooldown
  }

  takeDamage(amount) {
    // This method will be implemented in Step 13
    // - Reduce health
    // - Check for death
  }

  die() {
    // This method will be implemented in Step 10
    // - Mark as dead
    // - Create corpse at this location
  }
}

export default Human;
