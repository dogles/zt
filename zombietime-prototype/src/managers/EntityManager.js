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
    this.zombies.push(zombie);

    if (!this.playerZombie) {
      this.playerZombie = zombie;
    }
  }

  addHuman(human) {
    this.humans.push(human);
  }

  addCorpse(corpse) {
    this.corpses.push(corpse);
    this.corpses.sort((a, b) => a.createdAt - b.createdAt);
  }

  addBullet(bullet) {
    // This method will be implemented in Step 14
    // - Add bullet to list
  }

  addFire(fire) {
    // This method will be implemented in Step 23
    // - Add fire to list
  }

  updateAll(deltaTime, inputs) {
    for (const zombie of this.zombies) {
      const inputSource = zombie === this.playerZombie ? inputs : null;
      zombie.update(deltaTime, inputSource);
    }

    for (const human of this.humans) {
      human.update(deltaTime, this.zombies);
    }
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
