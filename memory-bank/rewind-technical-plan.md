# Time Rewinding Technical Plan

## Goals
- Implement rewind, reanimation, and replay for the time-loop core loop.
- Maintain deterministic behavior given the same seed and player input.
- Run simulation at fixed 30hz (configurable), render at frame rate with interpolation.
- Keep fog-of-war persistent across rewinds (per design doc).
- Provide a simple on-screen clock for simulation time.
- Ensure bullet trails survive bullet impact and are consistent during replay.

## Scope
- SimulationManager, EntityManager, Zombie/Human/Corpse integration.
- Snapshot capture, rewind playback, reanimation, replay handoff.
- Fixed-step tick loop with render interpolation.
- Bullet trail lifetime decoupled from bullet lifetime.
- Clock UI in GameScene.
- No extra UI polish or VFX beyond placeholders.

## Fixed-Step Simulation Model
- Use a fixed step `FIXED_STEP_SECONDS = 1 / FIXED_STEP_HZ` (default 30hz).
- Accumulate real time; while accumulator >= FIXED_STEP_SECONDS, advance simulation by one step.
- Store previous and current sim state for render interpolation.
- Render uses `alpha = accumulator / FIXED_STEP_SECONDS` to lerp positions and rotations.
- All simulation timestamps use step index or `simulationTime = step * FIXED_STEP_SECONDS` to avoid drift.

## Timeline Concepts
- simulationStep: integer tick counter.
- simulationTime: seconds derived from simulationStep.
- snapshotTime: time stored per snapshot (same as simulationTime at capture).
- rewindTargetTime: corpse.createdAt + REWIND_TARGET_OFFSET (1.0s).
- renderAlpha: interpolation factor between last and current sim states.

## Rewind Policy (what gets rewound)
- Rewind: zombies, humans, bullets, corpses, fires, AI and weapon state, bullet trails.
- Persist across rewind: fog-of-war (explicit in design doc).
- Corpse rule: if rewind passes before a corpse was created, it is removed; it only exists if the simulation recreates it.

## Data Model

### Entity IDs
- Add a unique, monotonic integer id to Entity and store it on all entities.
- IDs are used to match entities when applying snapshots.

### Snapshot Schema
Store snapshots every SNAPSHOT_INTERVAL (suggest: every N steps, e.g. 3 steps for 0.1s at 30hz):

```
{
  time: number,
  step: number,
  rngState: object,
  zombies: [
    {
      id, x, y, rotation, velocityX, velocityY, currentSpeed, runPhase, runCooldownTimer, lastRunInput, health,
      isDead, isBiting, biteTimer,
      biteTargetId,
      spawnTime,
      controlMode
    }
  ],
  humans: [
    {
      id, x, y, rotation, health, type,
      patrolRoute, patrolIndex,
      aiState,
      weaponState
    }
  ],
  corpses: [
    { id, x, y, humanType, createdAt, hasBeenReanimated, isDestroyed }
  ],
  bullets: [
    { id, x, y, vx, vy, ownerId, createdAt }
  ],
  trails: [
    { id, x, y, age, maxAge }
  ],
  fires: [
    { id, x, y, createdAt, duration }
  ],
  globals: {
    playerZombieId,
    invincibilityEnabled,
    fogEnabled
  }
}
```

Notes:
- weaponState should include ammo, reloadTimer, cooldownTimer, and any spread seed offset.
- aiState should cover patrol, flee, attack state and target ids if used.
- trails are short-lived visual segments; they outlive bullets.
- If any entity type is intended to persist across rewinds, exclude it from snapshots and treat it as external state.

### Action Log Schema (per player-controlled zombie)
Record player intent, not per-tick positions:

```
{
  zombieId,
  spawnTime,
  deathTime,
  actions: [
    { time, type: 'input', angle, isRunning },
    { time, type: 'biteStart', targetId }
  ]
}
```

- Only append when input changes (angle delta > threshold or run input press/release).
- `isRunning` represents the run input state; run bursts are derived from input + cooldown rules and end when deceleration completes.
- Optional `biteStart` entries are used to detect replay invalidation when a target is missing.

## Snapshot Recording and Pruning
- SimulationManager owns simulationStep, simulationTime, and snapshot buffer.
- Record snapshots on a fixed cadence: every N steps based on SNAPSHOT_INTERVAL and FIXED_STEP_SECONDS.
- Store rngState via seedrandom state API at capture time.
- Keep snapshots sorted by time; prune any snapshot with time < oldestUnreanimatedCorpse.createdAt.
- If no unreanimated corpses exist, keep a small rolling window for debug and rewind tests.

## Rewind Flow
1. Player-controlled zombie dies.
2. EntityManager selects oldest unreanimated corpse that is not destroyed.
3. SimulationManager computes rewindTargetTime = corpse.createdAt + REWIND_TARGET_OFFSET.
4. Enter rewind mode:
   - Disable player input and stop the fixed-step sim update.
   - Stop camera follow and pan toward corpse position.
5. Rewind playback:
   - Decrease rewindTime by delta * REWIND_SPEED_MULTIPLIER.
   - On each frame, apply the snapshot at or before rewindTime.
   - Interpolate between adjacent snapshots for smooth render.
6. When rewindTime <= rewindTargetTime:
   - Apply the target snapshot.
   - Restore rngState from that snapshot.
   - Exit rewind mode.

## Reanimation and Control Handoff
- Convert the target corpse into a new zombie at its position.
- Mark corpse as reanimated and remove its sprite and body.
- Set new zombie controlMode = 'player', health = full, spawnTime = rewindTargetTime.
- All previously player-controlled zombies switch to controlMode = 'replay'.
- Camera resumes follow on the new player zombie.

## Replay System
- Zombie supports controlMode: 'player', 'replay', 'ai'.
- While in 'player', record input actions and optional biteStart events.
- While in 'replay':
  - Compute elapsed = simulationTime - spawnTime.
  - Apply the last input action <= elapsed.
  - If a biteStart action becomes invalid (target missing or out of range) or the log ends, switch to AI and discard remaining log.
- When elapsed > deathTime (recorded), mark replay finished:
  - If zombie is still alive, switch to AI and discard remaining log.
  - If zombie is dead, do nothing.

## Determinism and AI Divergence
- Use seedrandom for all RNG (map gen, AI decisions, weapon spread).
- Snapshot includes rngState so rewind restores the same RNG stream.
- Keep update order deterministic (stable by id) for EntityManager updates.
- Human AI uses deterministic inputs; it should replay exactly when player inputs do not change the local environment.
- If player actions introduce new zombies within AI interest ranges, divergence is expected and acceptable.

## Bullet Trails
- Bullet trails have their own lifetime and persist after bullet impact.
- Trails are created as lightweight segments or particles each sim step a bullet moves.
- Trails are stored in snapshots and reconstructed on apply so they appear during replay and rewind.
- Bullet destruction does not destroy trail segments already created.

## UI: Simulation Clock
- Add a simple digital clock in GameScene (Phaser Text).
- Display simulationTime (seconds or mm:ss) and update each render.
- During rewind, display rewindTime so the clock visibly counts backward.

## Edge Cases and Failure Modes
- No available corpses: trigger loss state, no rewind.
- Selected corpse destroyed by fire: skip it and choose the next oldest.
- rewindTargetTime earlier than earliest snapshot: clamp to earliest snapshot and log warning.
- Missing entities when applying snapshot: create or destroy to match snapshot contents.
- Snapshot interval must align to fixed step to avoid drift (eg 3 steps at 30hz for 0.1s).

## Integration Points
- `src/managers/SimulationManager.js`: fixed-step loop integration, recordSnapshot, getSnapshotAtTime, applySnapshot, startRewind, updateRewind.
- `src/managers/EntityManager.js`: add entity ids, stable update ordering, snapshot apply, create, destroy.
- `src/entities/Zombie.js`: controlMode, action log recording, replay input application, optional biteStart logging.
- `src/entities/Human.js`: expose AI and weapon state for serialization; deterministic AI inputs.
- `src/entities/Corpse.js`: createdAt, hasBeenReanimated; corpses rewound normally.
- `src/entities/Bullet.js`: decouple trail lifetime; emit trail segments and serialize trail state.
- `src/entities/Fire.js`: include in snapshots; fires rewind like other entities.
- `src/scenes/GameScene.js`: wire SimulationManager update, camera pan and follow during rewind, and clock UI.
- `src/constants.js`: add FIXED_STEP_HZ, FIXED_STEP_SECONDS, SNAPSHOT_INTERVAL_STEPS, REWIND_TARGET_OFFSET, BULLET_TRAIL_LIFETIME, REPLAY_ANGLE_EPS.

## Validation Tests
- Log simulationStep to confirm fixed 30hz and snapshot cadence.
- Trigger manual rewind and verify entities, corpses, fires, and trails restore correctly.
- Kill a zombie, confirm rewind to oldest corpse +1s, and new player zombie spawn.
- Verify prior zombies replay inputs and switch to AI when replay ends or invalidates.
- Repeat the same inputs with the same seed and confirm consistent outcomes.
- Verify the clock tracks simulationTime and counts backward during rewind.
- Fire bullets into walls and confirm trails persist to impact point and fade.
