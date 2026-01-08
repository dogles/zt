/**
 * Corpse Entity Class
 * Represents a dead human that can be reanimated into a zombie.
 */

export class Corpse {
  constructor(scene, x, y, humanType = 'civilian') {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.humanType = humanType;
    this.createdAt = Date.now(); // Timestamp for ordering reanimation
    this.hasBeenReanimated = false;
    this.sprite = null; // Will be set when Phaser sprite is created
  }

  reanimate() {
    // This method will be implemented in Step 17
    // - Convert corpse to zombie
    // - Trigger rewind to 1s after this corpse was created
    // - Mark as reanimated
  }

  isDestroyed() {
    // This method will be implemented in Step 23
    // - Check if destroyed by fire
    return false;
  }
}

export default Corpse;
