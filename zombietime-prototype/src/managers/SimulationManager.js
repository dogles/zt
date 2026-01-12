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
    this.rewindSpeed = 4; // 4x speed
    this.defaultRewindSpeed = CONSTANTS.REWIND_SPEED_MULTIPLIER ?? this.rewindSpeed;
    this.rewindTargetTime = 0;
    this.rewindReason = null;
    this.pendingRewindRequest = null;
    this.isGameOver = false;
    this.isPlaybackPaused = false;
    this.maxSimulationTime = 0;
    this.replayEndTime = 0;
    this.currentTime = 0;
    this.accumulator = 0;
    this.simulationStep = 0;
    this.simulationTime = 0;
    this.nextRespawnTime = 0;
    this.numRespawns = 0;
    this.fixedStepSeconds =
      CONSTANTS.FIXED_STEP_SECONDS ||
      (CONSTANTS.FIXED_STEP_HZ ? 1 / CONSTANTS.FIXED_STEP_HZ : 1 / 30);
    this.maxStepsPerFrame = CONSTANTS.MAX_SIM_STEPS_PER_FRAME ?? 5;
    this.alpha = 0;
    this.lastPlayerZombieAlive = true;
    this.replayLogs = new Map();
    this.lastReanimationTime = 0;
  }

  recordSnapshot(entityManager) {
    if (this.isRewinding || this.isPlaybackPaused) {
      return;
    }

    const snapshot = entityManager.createSnapshot();
    snapshot.time = this.simulationTime;
    snapshot.step = this.simulationStep;
    snapshot.rngState = this.scene.mapManager.getRngState();

    this.snapshots.push(snapshot);
    this.lastSnapshotStep = this.simulationStep;
  }

  startZombieLog(zombie) {
    if (!zombie || !Number.isInteger(zombie.id)) {
      return null;
    }

    const spawnTime =
      typeof zombie.spawnTime === 'number' ? zombie.spawnTime : this.simulationTime;
    const log = {
      zombieId: zombie.id,
      spawnTime,
      deathTime: null,
      states: [],
    };
    this.replayLogs.set(zombie.id, log);
    this.attachReplayLog(zombie);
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
        states: zombie.actionLog?.states ?? [],
      };
      this.replayLogs.set(zombie.id, log);
    }

    zombie.attachReplayLog(log);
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

  startManualRewind() {
    this.startRewind(0, { reason: "debug" });
    this.rewindSpeed = CONSTANTS.CHEAT_REWIND_RATE;
  }

  startRewind(targetTime, options = {}) {
    if (this.isRewinding) {
      return;
    }

    if (!this.snapshots.length) {
      return;
    }

    this.isGameOver = false;

    const earliest = this.snapshots[0].time;
    const clampedTarget = Math.min(this.simulationTime, targetTime);
    this.rewindTargetTime = Math.max(earliest, clampedTarget);
    this.accumulator = 0;

    this.pendingRewindRequest = null;
    const timeDelta = Math.max(this.simulationTime - this.rewindTargetTime, 1e-4);
    const transitionDuration =
      Math.max(CONSTANTS.REWIND_TRANSITION_DURATION_SECONDS ?? 1, 1e-3);
    const requiredSpeed = timeDelta / transitionDuration;
    this.rewindSpeed = Math.max(this.defaultRewindSpeed, requiredSpeed);
    this.rewindReason = options.reason ?? null;
    this.isRewinding = true;
    this.scene.onRewindStart({ targetTime: this.rewindTargetTime, options });

    this.scene.entityManager.updateRender(1);
  }

  updateRewind(deltaSeconds) {
    const rewindStep = deltaSeconds * this.rewindSpeed;
    const newTime = Math.max(this.rewindTargetTime, this.simulationTime - rewindStep);

    this.applySnapshot(this.consumeSnapshotsUntil(newTime));
    if (this.simulationTime <= this.rewindTargetTime + 1e-4) {
      this.finishRewind();
    }
  }

  finishRewind() {
    if (!this.isRewinding) {
      return;
    }

    this.applySnapshot(this.consumeSnapshotsUntil(this.simulationTime));
    this.isRewinding = false;

    const entityManager = this.scene.entityManager;
    const rewindReason = this.rewindReason;
    let newPlayerZombie = null;
    if (this.rewindReason === 'death') {
      newPlayerZombie = entityManager.respawnPlayerZombie();
      if (newPlayerZombie) {
        newPlayerZombie.setControlMode('player');
        this.startZombieLog(newPlayerZombie);
      }
    }

    for (const zombie of entityManager.zombies) {
      this.attachReplayLog(zombie);
      if (zombie !== newPlayerZombie) {
        zombie.setControlMode('replay');
      }
    }

    if (newPlayerZombie) {
      entityManager.playerZombie = newPlayerZombie;
      this.lastPlayerZombieAlive = newPlayerZombie.isAlive !== false;
      this.lastReanimationTime = this.simulationTime;
    } else {
      this.lastPlayerZombieAlive = entityManager.playerZombie?.isAlive !== false;
    }

    this.scene.onRewindComplete({ reason: rewindReason });
    this.rewindReason = null;
  }

  applySnapshot(snapshot) {
    this.simulationTime = snapshot.time;
    this.currentTime = this.simulationTime;
    this.simulationStep = snapshot.step;
    this.accumulator = 0;
    this.alpha = 1;

    this.scene.entityManager.applySnapshot(snapshot);
    if (snapshot.rngState) {
      this.scene.mapManager.setRngState(snapshot.rngState);
      this.scene.rng = this.scene.mapManager.rng;
    }

    this.scene.entityManager.updateRender(1);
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
    // Record initial snapshot if none exist
    if (!this.snapshots.length) {
      this.recordSnapshot(entityManager);
    }

    const deltaSeconds = Number.isFinite(deltaTime) ? deltaTime : 0;
    if (deltaSeconds > 0) {
      this.accumulator += deltaSeconds;
    }

    if (this.isRewinding) {
      this.updateRewind(deltaSeconds);
      return this.alpha;
    }

    if (this.isPlaybackPaused) {
      entityManager.updateRender(1);
      return this.alpha;
    }

    let steps = 0;

    while (
      this.accumulator >= this.fixedStepSeconds &&
      steps < this.maxStepsPerFrame &&
      !this.isRewinding
    ) {
      if (this.isGameOver) {
        break;
      }

      entityManager.updateSim(this.fixedStepSeconds, inputHandler);

      this.scene.matter.world.step(this.fixedStepSeconds * 1000);

      entityManager.syncFromPhysics();

      entityManager.postPhysicsUpdate(this.fixedStepSeconds);

      this.simulationStep += 1;
      this.simulationTime = this.simulationStep * this.fixedStepSeconds;
      this.currentTime = this.simulationTime;
      this.accumulator -= this.fixedStepSeconds;
      steps += 1;

      this.recordSnapshot(entityManager);
      this.maybeStartRewindFromDeath(entityManager);

      this.maxSimulationTime = Math.max(this.simulationTime, this.maxSimulationTime);
    }

    if (steps === this.maxStepsPerFrame && this.accumulator >= this.fixedStepSeconds) {
      console.warn('SimulationManager: dropping accumulated time to avoid spiral.');
      this.accumulator = 0;
    }

    if (this.isGameOver) {
      if (entityManager) {
        entityManager.updateRender(1);
      }
      return this.alpha;
    }

    const rawAlpha =
      this.fixedStepSeconds > 0 ? this.accumulator / this.fixedStepSeconds : 1;
    this.alpha = Math.max(0, Math.min(1, rawAlpha));

    entityManager.updateRender(this.alpha);

    return this.alpha;
  }

  consumeSnapshotsUntil(time) {
    if (!this.snapshots.length) {
      return null;
    }

    while (this.snapshots.length > 0) {
      const snapshot = this.snapshots[this.snapshots.length - 1];
      if (snapshot.time > time) {
        this.snapshots.pop();
      } else {
        break;
      }
    }

    return this.snapshots[this.snapshots.length - 1];
  }

  computeRewindTargetTimeFromCorpse(corpse) {
    let earliestReanimationTime = corpse.createdAt + Math.max(0, CONSTANTS.REWIND_TARGET_OFFSET ?? 0);
    earliestReanimationTime = Math.max(earliestReanimationTime, this.simulationTime - (CONSTANTS.REWIND_MAX_DURATION_SECONDS ?? 0));
    earliestReanimationTime = Math.max(earliestReanimationTime, this.lastReanimationTime + 1);
    return earliestReanimationTime

    // const snapshotEarliest = this.snapshots[0]?.time ?? 0;
    // const earliestAllowed = Math.max(snapshotEarliest, (this.lastReanimationTime + 1) ?? 0);
    // const useCorpseTimestamp = Boolean(CONSTANTS.REWIND_USE_CORPSE_TIMESTAMP ?? true);
    // const baseCorpseTime =
    //   useCorpseTimestamp && corpse && typeof corpse.createdAt === 'number'
    //     ? corpse.createdAt + Math.max(0, CONSTANTS.REWIND_TARGET_OFFSET ?? 0)
    //     : this.simulationTime;
    // const maxDuration = Math.max(0, CONSTANTS.REWIND_MAX_DURATION_SECONDS ?? 5);
    // const latestAllowed = Math.max(0, this.simulationTime - maxDuration);
    // const windowStart = Math.max(earliestAllowed, latestAllowed);
    // const windowEnd = this.simulationTime;
    // const clampedCorpseTime = Math.max(windowStart, Math.min(baseCorpseTime, windowEnd));
    // return clampedCorpseTime;
  }

  maybeStartRewindFromDeath(entityManager) {
    if (
      this.isRewinding ||
      this.isGameOver ||
      !entityManager
    ) {
      return;
    }

    const playerZombie = entityManager.playerZombie;
    if (!playerZombie) {
      this.lastPlayerZombieAlive = false;
      return;
    }

    const isAlive = playerZombie.isAlive !== false;

    if (this.lastPlayerZombieAlive && !isAlive) {
      if (this.numRespawns > 0) {
        this.numRespawns--;
        const targetTime = this.nextRespawnTime;
        this.nextRespawnTime += CONSTANTS.PLAYER_ZOMBIE_RESPAWN_DELAY;
        this.startRewind(targetTime, { reason: 'death' });
      } else {
        this.triggerGameOver();
      }

      // const corpse = entityManager.getCorpseToReanimate(playerZombie.sprite.x, playerZombie.sprite.y);
      // if (corpse) {
      //   this.pendingRewindRequest = null;
      //   const targetTime = this.computeRewindTargetTimeFromCorpse(corpse);
      //   this.startRewind(targetTime, { corpseId: corpse.id, reason: 'death' });
      // } else {
      //   const hasOtherLiving = entityManager.zombies.some(
      //     (zombie) => zombie && zombie !== playerZombie && zombie.isAlive
      //   );
      //   if (hasOtherLiving) {
      //     if (!this.pendingRewindRequest) {
      //       this.pendingRewindRequest = { reason: 'death' };
      //       console.log(
      //         'SimulationManager: waiting for a corpse before rewinding player death.'
      //       );
      //     }
      //   } else {
      //     this.triggerGameOver();
      //   }
      // }
    }

    this.lastPlayerZombieAlive = isAlive;
  }

  handleCorpseAdded(corpse, entityManager) {
    if (
      !corpse ||
      this.isGameOver ||
      this.isRewinding
    ) {
      return;
    }

    const playerZombie = entityManager?.playerZombie;
    if (!playerZombie || playerZombie.isAlive) {
      this.pendingRewindRequest = null;
      return;
    }

    this.pendingRewindRequest = null;
    const targetTime = this.computeRewindTargetTimeFromCorpse(corpse);
    this.startRewind(targetTime, { corpseId: corpse.id, reason: 'death' });
  }

  triggerGameOver() {
    if (this.isGameOver) {
      return;
    }

    this.pendingRewindRequest = null;
    this.isRewinding = false;
    this.isPlaybackPaused = true;
    this.accumulator = 0;
    this.alpha = 1;
    this.isGameOver = true;

    this.scene.onGameOver?.();
  }

  getDisplayTime() {
    return this.simulationTime;
  }
}

export default SimulationManager;
