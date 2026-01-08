/**
 * Zombie Entity Class
 * Represents a player-controlled zombie with movement, rotation, and bite mechanics.
 */

export class Zombie {
  constructor(scene, x, y) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.rotation = 0; // radians
    this.velocityX = 0;
    this.velocityY = 0;
    this.health = 100; // Will be set from constants
    this.isAlive = true;
    this.isBiting = false;
    this.biteTimer = 0;
    this.sprite = null; // Will be set when Phaser sprite is created
  }

  update(deltaTime, inputs) {
    // This method will be implemented in Step 8
    // - Update position based on velocity
    // - Update rotation toward mouse
    // - Handle running state
    // - Decay health
  }

  bite(human) {
    // This method will be implemented in Step 11
    // - Start bite animation
    // - Prevent movement
    // - Deal damage to human
  }

  takeDamage(amount) {
    // This method will be implemented in Step 12
    // - Reduce health
    // - Check for death
  }

  die() {
    // This method will be implemented in Step 12
    // - Mark as dead
    // - Create corpse
    // - Trigger reanimation
  }

  replay(action) {
    // This method will be implemented in Step 18
    // - Replay recorded action during rewind
  }
}

export default Zombie;
