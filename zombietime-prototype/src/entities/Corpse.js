/**
 * Corpse Entity Class
 * Represents a dead human that can be reanimated into a zombie.
 */

import { CONSTANTS } from '../constants.js';
import Entity from './Entity.js';

const CORPSE_COLORS = {
  civilian: 0x7f8c8d,
  police: 0x4b5d8c,
  swat: 0x3b3f4a,
  'spec-ops': 0x9ea2a8,
  militia: 0x6f4b2e,
  bomber: 0x8a4b4b,
};

export class Corpse extends Entity {
  constructor(scene, x, y, humanType = 'civilian') {
    const spriteSize = CONSTANTS.HUMAN_SPRITE_SIZE;
    const color = CORPSE_COLORS[humanType] ?? CORPSE_COLORS.civilian;
    super(scene, x, y, {
      textureKey: 'cop-corpse',
      width: spriteSize,
      height: spriteSize,
      color,
      useMatter: true,
      bodyOptions: { isStatic: true, isSensor: true },
    });

    if (this.sprite) {
      this.sprite.setDisplaySize(spriteSize, spriteSize);
    }

    this.humanType = humanType;
    const simTime = scene?.simulationManager?.simulationTime;
    if (typeof simTime === 'number' && Number.isFinite(simTime)) {
      this.createdAt = simTime;
    } else {
      const nowMs = scene?.time?.now ?? Date.now();
      this.createdAt = nowMs / 1000;
    }
    this.hasBeenReanimated = false;
  }

  update() {
    super.update();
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

  serialize() {
    return {
      id: this.id,
      x: this.x,
      y: this.y,
      humanType: this.humanType,
      createdAt: this.createdAt,
      hasBeenReanimated: this.hasBeenReanimated,
    };
  }

  applySnapshot(state) {
    this.x = state.x;
    this.y = state.y;
    this.humanType = state.humanType ?? this.humanType;
    this.createdAt = state.createdAt ?? this.createdAt;
    this.hasBeenReanimated = Boolean(state.hasBeenReanimated);

    if (this.bodySprite?.setPosition) {
      this.bodySprite.setPosition(this.x, this.y);
    }

    this.prevX = this.x;
    this.prevY = this.y;
    this.prevRotation = this.rotation;

    if (this.hasBeenReanimated) {
      this.destroy();
    }
  }
}

export default Corpse;
