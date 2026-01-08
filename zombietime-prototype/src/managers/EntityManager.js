/**
 * Entity Manager Class
 * Manages all game entities (zombies, humans, corpses, bullets, etc.)
 */

export class EntityManager {
  constructor(scene) {
    this.scene = scene;
    this.zombies = [];
    this.humans = [];
    this.corpses = [];
    this.bullets = [];
    this.fires = [];
    this.playerZombie = null; // Currently controlled zombie
  }

  addZombie(zombie) {
    // This method will be implemented in Step 8
    // - Add zombie to list
    // - Set as player zombie if first
  }

  addHuman(human) {
    // This method will be implemented in Step 9
    // - Add human to list
  }

  addCorpse(corpse) {
    // This method will be implemented in Step 10
    // - Add corpse to list
    // - Order by creation time
  }

  addBullet(bullet) {
    // This method will be implemented in Step 14
    // - Add bullet to list
  }

  addFire(fire) {
    // This method will be implemented in Step 23
    // - Add fire to list
  }

  updateAll(deltaTime) {
    // This method will be implemented throughout implementation
    // - Update all entities
    // - Handle collisions
    // - Remove dead entities
  }

  getOldestUnreanimatedCorpse() {
    // This method will be implemented in Step 17
    // - Return oldest corpse not yet reanimated
  }

  getEntityAt(x, y, radius = 10) {
    // This method will be implemented for testing
    // - Return entity at approximate location
  }
}

export default EntityManager;
