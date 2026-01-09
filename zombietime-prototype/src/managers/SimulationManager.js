/**
 * Simulation Manager Class
 * Handles time rewinding, state snapshots, and deterministic replay.
 */

import { CONSTANTS } from '../constants.js';

export class SimulationManager {
  constructor(scene) {
    this.scene = scene;
    this.snapshots = []; // Array of state snapshots
    this.lastSnapshotTime = 0;
    this.snapshotInterval = 0.1; // seconds
    this.isRewinding = false;
    this.rewindTarget = 0;
    this.rewindSpeed = 4; // 4x speed
    this.currentTime = 0;
    this.accumulator = 0;
    this.simulationStep = 0;
    this.simulationTime = 0;
    this.fixedStepSeconds =
      CONSTANTS.FIXED_STEP_SECONDS ||
      (CONSTANTS.FIXED_STEP_HZ ? 1 / CONSTANTS.FIXED_STEP_HZ : 1 / 30);
    this.maxStepsPerFrame = CONSTANTS.MAX_SIM_STEPS_PER_FRAME ?? 5;
    this.alpha = 0;
  }

  recordSnapshot() {
    // This method will be implemented in Step 15
    // - Record state of all entities
    // - Store positions, health, actions
    // - Maintain snapshot array with timestamp
  }

  rewindToTime(targetTime) {
    // This method will be implemented in Step 16
    // - Restore game state from snapshot
    // - Begin rewind animation at 4x speed
    // - Pan camera to target corpse
  }

  replayAction(zombie, action) {
    // This method will be implemented in Step 18
    // - Replay zombie's recorded action
    // - Use deterministic RNG for AI decisions
  }

  update(deltaTime, entityManager, inputHandler) {
    const deltaSeconds = Number.isFinite(deltaTime) ? deltaTime : 0;
    if (deltaSeconds > 0) {
      this.accumulator += deltaSeconds;
    }

    let steps = 0;
    while (
      this.accumulator >= this.fixedStepSeconds &&
      steps < this.maxStepsPerFrame &&
      !this.isRewinding
    ) {
      if (entityManager && typeof entityManager.updateSim === 'function') {
        entityManager.updateSim(this.fixedStepSeconds, inputHandler);
      }

      if (this.scene?.matter?.world?.step) {
        this.scene.matter.world.step(this.fixedStepSeconds * 1000);
      }

      if (entityManager && typeof entityManager.syncFromPhysics === 'function') {
        entityManager.syncFromPhysics();
      }

      if (entityManager && typeof entityManager.postPhysicsUpdate === 'function') {
        entityManager.postPhysicsUpdate(this.fixedStepSeconds);
      }

      this.simulationStep += 1;
      this.simulationTime = this.simulationStep * this.fixedStepSeconds;
      this.currentTime = this.simulationTime;
      this.accumulator -= this.fixedStepSeconds;
      steps += 1;
    }

    if (steps === this.maxStepsPerFrame && this.accumulator >= this.fixedStepSeconds) {
      console.warn('SimulationManager: dropping accumulated time to avoid spiral.');
      this.accumulator = 0;
    }

    const rawAlpha =
      this.fixedStepSeconds > 0 ? this.accumulator / this.fixedStepSeconds : 1;
    this.alpha = Math.max(0, Math.min(1, rawAlpha));

    if (entityManager && typeof entityManager.updateRender === 'function') {
      entityManager.updateRender(this.alpha);
    }

    return this.alpha;
  }

  getSnapshot(time) {
    // This method will be implemented in Step 15
    // - Find snapshot at or before given time
  }
}

export default SimulationManager;
