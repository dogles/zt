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
    this.rewindTime = 0;
    this.rewindTargetTime = 0;
    this.rewindCorpseId = null;
    this.rewindReason = null;
    this.isManualRewinding = false;
    this.isReplayForward = false;
    this.isPlaybackPaused = false;
    this.maxSimulationTime = 0;
    this.replayEndTime = 0;
    this.currentTime = 0;
    this.accumulator = 0;
    this.simulationStep = 0;
    this.simulationTime = 0;
    this.fixedStepSeconds =
      CONSTANTS.FIXED_STEP_SECONDS ||
      (CONSTANTS.FIXED_STEP_HZ ? 1 / CONSTANTS.FIXED_STEP_HZ : 1 / 30);
    this.maxStepsPerFrame = CONSTANTS.MAX_SIM_STEPS_PER_FRAME ?? 5;
    this.snapshotIntervalSteps =
      CONSTANTS.SNAPSHOT_INTERVAL_STEPS ??
      Math.max(1, Math.round(this.snapshotInterval / this.fixedStepSeconds));
    this.lastSnapshotStep = -1;
    this.alpha = 0;
    this.lastPlayerZombieAlive = true;
    this.replayLogs = new Map();
  }

  recordSnapshot(entityManager) {
    if (this.isReplayForward || this.isManualRewinding || this.isPlaybackPaused) {
      return;
    }

    if (!entityManager || typeof entityManager.createSnapshot !== 'function') {
      return;
    }

    const snapshot = entityManager.createSnapshot();
    snapshot.time = this.simulationTime;
    snapshot.step = this.simulationStep;
    snapshot.rngState = this.scene?.mapManager?.getRngState?.() ?? null;

    this.snapshots.push(snapshot);
    this.lastSnapshotStep = this.simulationStep;
  }

  startZombieLog(zombie) {
    if (!zombie || !Number.isInteger(zombie.id)) {
      return null;
    }

    const existing = this.replayLogs.get(zombie.id);
    if (existing) {
      zombie.attachReplayLog?.(existing);
      return existing;
    }

    const spawnTime =
      typeof zombie.spawnTime === 'number' ? zombie.spawnTime : this.simulationTime;
    const log = {
      zombieId: zombie.id,
      spawnTime,
      deathTime: null,
      actions: [],
    };
    this.replayLogs.set(zombie.id, log);
    zombie.attachReplayLog?.(log);
    return log;
  }

  attachReplayLog(zombie) {
    if (!zombie || !Number.isInteger(zombie.id)) {
      return;
    }

    let log = this.replayLogs.get(zombie.id);
    if (!log) {
      log = {
        zombieId: zombie.id,
        spawnTime: zombie.spawnTime ?? this.simulationTime,
        deathTime: zombie.deathTime ?? null,
        actions: zombie.actionLog?.actions ?? [],
      };
      this.replayLogs.set(zombie.id, log);
    }

    zombie.attachReplayLog?.(log);
  }

  recordZombieDeath(zombie) {
    if (!zombie || !Number.isInteger(zombie.id)) {
      return;
    }

    const log = this.replayLogs.get(zombie.id);
    if (!log) {
      return;
    }

    log.deathTime = zombie.deathTime;
  }

  beginManualRewind(entityManager) {
    if (this.isRewinding || this.isManualRewinding) {
      return;
    }

    if (!this.snapshots.length) {
      console.warn('SimulationManager: no snapshots available for manual rewind.');
      return;
    }

    this.isManualRewinding = true;
    this.isReplayForward = false;
    this.isPlaybackPaused = false;
    this.rewindTime = this.simulationTime;
    this.currentTime = this.rewindTime;
    this.rewindSpeed =
      CONSTANTS.CHEAT_REWIND_RATE ??
      CONSTANTS.REWIND_SPEED_MULTIPLIER ??
      this.rewindSpeed;
    this.accumulator = 0;

    if (entityManager?.updateRender) {
      entityManager.updateRender(1);
    }
  }

  updateManualRewind(deltaSeconds, entityManager) {
    if (!entityManager || typeof entityManager.applySnapshot !== 'function') {
      return;
    }

    const earliest = this.snapshots[0]?.time ?? 0;
    const rewindStep = deltaSeconds * (this.rewindSpeed || 1);
    this.rewindTime = Math.max(earliest, this.rewindTime - rewindStep);
    this.currentTime = this.rewindTime;
    this.alpha = 1;

    const snapshot = this.getSnapshot(this.rewindTime);
    if (snapshot) {
      entityManager.applySnapshot(snapshot);
      if (entityManager.updateRender) {
        entityManager.updateRender(1);
      }
      if (snapshot.rngState) {
        this.scene?.mapManager?.setRngState?.(snapshot.rngState);
        this.scene.rng = this.scene?.mapManager?.rng ?? this.scene.rng;
      }
    }
  }

  endManualRewind(entityManager) {
    if (!this.isManualRewinding) {
      return;
    }

    this.isManualRewinding = false;
    this.isReplayForward = true;
    this.isPlaybackPaused = false;

    const snapshot = this.getSnapshot(this.rewindTime);
    if (snapshot && entityManager?.applySnapshot) {
      entityManager.applySnapshot(snapshot);
      if (entityManager.updateRender) {
        entityManager.updateRender(1);
      }
      if (snapshot.rngState) {
        this.scene?.mapManager?.setRngState?.(snapshot.rngState);
        this.scene.rng = this.scene?.mapManager?.rng ?? this.scene.rng;
      }
    }

    this.simulationTime = this.rewindTime;
    this.simulationStep = Math.round(this.simulationTime / this.fixedStepSeconds);
    this.accumulator = 0;
    this.currentTime = this.simulationTime;
    this.maxSimulationTime = Math.max(this.maxSimulationTime, this.simulationTime);
    this.replayEndTime = this.maxSimulationTime;

    this.enterReplayMode(entityManager);
  }

  enterReplayMode(entityManager) {
    if (!entityManager?.zombies) {
      return;
    }

    for (const zombie of entityManager.zombies) {
      this.attachReplayLog(zombie);
      zombie.setControlMode?.('replay');
      const elapsed = this.simulationTime - (zombie.spawnTime ?? 0);
      zombie.primeReplay?.(elapsed);
    }
  }

  rewindToTime(targetTime, options = {}) {
    this.startRewind(targetTime, options);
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

    if (this.isManualRewinding) {
      this.updateManualRewind(deltaSeconds, entityManager);
      return this.alpha;
    }

    if (this.isRewinding) {
      this.updateRewind(deltaSeconds, entityManager);
      return this.alpha;
    }

    if (this.isPlaybackPaused) {
      if (entityManager && typeof entityManager.updateRender === 'function') {
        entityManager.updateRender(1);
      }
      return this.alpha;
    }

    if (this.isReplayForward && this.simulationTime >= this.replayEndTime - 1e-4) {
      this.simulationTime = this.replayEndTime;
      this.simulationStep = Math.round(this.simulationTime / this.fixedStepSeconds);
      this.accumulator = 0;
      this.currentTime = this.simulationTime;
      this.isReplayForward = false;
      this.isPlaybackPaused = true;
      if (entityManager && typeof entityManager.updateRender === 'function') {
        entityManager.updateRender(1);
      }
      return this.alpha;
    }

    let steps = 0;
    while (
      this.accumulator >= this.fixedStepSeconds &&
      steps < this.maxStepsPerFrame &&
      !this.isRewinding
    ) {
      if (
        this.isReplayForward &&
        this.simulationTime + this.fixedStepSeconds > this.replayEndTime
      ) {
        const snapshot = this.getSnapshot(this.replayEndTime);
        if (snapshot && entityManager?.applySnapshot) {
          entityManager.applySnapshot(snapshot);
          if (entityManager.updateRender) {
            entityManager.updateRender(1);
          }
        }
        this.simulationTime = this.replayEndTime;
        this.simulationStep = Math.round(this.simulationTime / this.fixedStepSeconds);
        this.accumulator = 0;
        this.currentTime = this.simulationTime;
        this.isReplayForward = false;
        this.isPlaybackPaused = true;
        break;
      }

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

      if (!this.isReplayForward && this.simulationStep % this.snapshotIntervalSteps === 0) {
        this.recordSnapshot(entityManager);
      }

      if (!this.isReplayForward) {
        this.maybeStartRewindFromDeath(entityManager);
      }

      if (!this.isReplayForward && this.simulationTime > this.maxSimulationTime) {
        this.maxSimulationTime = this.simulationTime;
      }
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
    if (!this.snapshots.length) {
      return null;
    }

    for (let i = this.snapshots.length - 1; i >= 0; i -= 1) {
      const snapshot = this.snapshots[i];
      if (snapshot.time <= time) {
        return snapshot;
      }
    }

    return this.snapshots[0];
  }

  startRewind(targetTime, options = {}) {
    if (this.isRewinding || this.isManualRewinding) {
      return;
    }

    if (!this.snapshots.length) {
      console.warn('SimulationManager: no snapshots available for rewind.');
      return;
    }

    const earliest = this.snapshots[0].time;
    const clampedTarget = Math.min(this.simulationTime, targetTime);
    this.rewindTargetTime = Math.max(earliest, clampedTarget);
    this.rewindTarget = this.rewindTargetTime;
    this.rewindTime = this.simulationTime;
    this.rewindSpeed = CONSTANTS.REWIND_SPEED_MULTIPLIER ?? this.rewindSpeed;
    this.rewindCorpseId = options.corpseId ?? null;
    this.rewindReason = options.reason ?? null;
    this.isRewinding = true;
    if (this.scene?.onRewindStart) {
      this.scene.onRewindStart({ targetTime: this.rewindTargetTime, options });
    }
  }

  updateRewind(deltaSeconds, entityManager) {
    if (!entityManager || typeof entityManager.applySnapshot !== 'function') {
      return;
    }

    const rewindStep = deltaSeconds * (this.rewindSpeed || 1);
    this.rewindTime = Math.max(this.rewindTargetTime, this.rewindTime - rewindStep);
    this.currentTime = this.rewindTime;
    this.alpha = 1;

    const snapshot = this.getSnapshot(this.rewindTime);
    if (snapshot) {
      entityManager.applySnapshot(snapshot);
      if (entityManager.updateRender) {
        entityManager.updateRender(1);
      }
      if (snapshot.rngState) {
        this.scene?.mapManager?.setRngState?.(snapshot.rngState);
        this.scene.rng = this.scene?.mapManager?.rng ?? this.scene.rng;
      }
    }

    if (this.rewindTime <= this.rewindTargetTime + 1e-4) {
      this.finishRewind(entityManager);
    }
  }

  finishRewind(entityManager) {
    const snapshot = this.getSnapshot(this.rewindTargetTime);
    if (snapshot && entityManager?.applySnapshot) {
      entityManager.applySnapshot(snapshot);
      if (entityManager.updateRender) {
        entityManager.updateRender(1);
      }
      if (snapshot.rngState) {
        this.scene?.mapManager?.setRngState?.(snapshot.rngState);
        this.scene.rng = this.scene?.mapManager?.rng ?? this.scene.rng;
      }
    }

    this.simulationTime = this.rewindTargetTime;
    this.simulationStep = Math.round(this.simulationTime / this.fixedStepSeconds);
    this.accumulator = 0;
    this.currentTime = this.simulationTime;
    this.isRewinding = false;

    const rewindReason = this.rewindReason;
    let newPlayerZombie = null;
    let rewindCorpse = null;
    if (this.rewindCorpseId && entityManager?.getCorpseById) {
      const corpse = entityManager.getCorpseById(this.rewindCorpseId);
      if (corpse && entityManager.reanimateCorpse) {
        rewindCorpse = corpse;
        newPlayerZombie = entityManager.reanimateCorpse(corpse);
        if (newPlayerZombie) {
          newPlayerZombie.setControlMode?.('player');
          this.startZombieLog(newPlayerZombie);
        }
      }
    }

    const shouldReplay = rewindReason === 'death' || this.rewindCorpseId != null;

    if (entityManager?.zombies) {
      for (const zombie of entityManager.zombies) {
        this.attachReplayLog(zombie);
        if (shouldReplay && zombie !== newPlayerZombie) {
          zombie.setControlMode?.('replay');
          const elapsed = this.simulationTime - (zombie.spawnTime ?? 0);
          zombie.primeReplay?.(elapsed);
        }
      }
    }

    if (newPlayerZombie) {
      entityManager.playerZombie = newPlayerZombie;
      this.lastPlayerZombieAlive = newPlayerZombie.isAlive !== false;
    } else {
      this.lastPlayerZombieAlive = entityManager?.playerZombie?.isAlive !== false;
    }

    if (this.scene?.onRewindComplete) {
      this.scene.onRewindComplete({ corpse: rewindCorpse, reason: rewindReason });
    }

    this.rewindCorpseId = null;
    this.rewindReason = null;
  }

  maybeStartRewindFromDeath(entityManager) {
    if (!entityManager || this.isRewinding || this.isManualRewinding || this.isReplayForward) {
      return;
    }

    const playerZombie = entityManager.playerZombie;
    if (!playerZombie) {
      this.lastPlayerZombieAlive = false;
      return;
    }

    const isAlive = playerZombie.isAlive !== false;

    if (this.lastPlayerZombieAlive && !isAlive) {
      const corpse = entityManager.getOldestUnreanimatedCorpse?.();
      if (!corpse) {
        console.warn('SimulationManager: no corpse available for rewind.');
      } else {
        const targetTime = corpse.createdAt + CONSTANTS.REWIND_TARGET_OFFSET;
        this.startRewind(targetTime, { corpseId: corpse.id, reason: 'death' });
      }
    }

    this.lastPlayerZombieAlive = isAlive;
  }

  getDisplayTime() {
    return this.isRewinding || this.isManualRewinding
      ? this.rewindTime
      : this.simulationTime;
  }
}

export default SimulationManager;
