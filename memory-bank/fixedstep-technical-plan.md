# Fixed-Step Simulation Technical Plan

## Goals
- Run the game simulation at a fixed tick rate (default 30hz, configurable).
- Decouple simulation state from visual state so rendering can occur at frame rate.
- Support multiple simulation ticks per frame when frame rate drops.
- Interpolate visuals between the previous and current simulation states.
- Provide deterministic results for replay and rewind systems.

## Scope
- GameScene update loop and SimulationManager responsibilities.
- EntityManager simulation update vs render update split.
- Entity state structure changes to track sim vs render values.
- Matter.js stepping integration (manual fixed-step).
- UI clock driven by simulation time (rendered separately).

## Core Concepts
- **Simulation state**: authoritative, only updated on fixed ticks.
- **Visual state**: derived each frame by interpolating between previous and current sim states.
- **Accumulator**: real-time remainder used to determine how many sim ticks to run per frame.
- **Alpha**: interpolation factor `alpha = accumulator / FIXED_STEP_SECONDS`.

## Constants
- `FIXED_STEP_HZ = 30`
- `FIXED_STEP_SECONDS = 1 / FIXED_STEP_HZ`
- `MAX_SIM_STEPS_PER_FRAME` (prevents spiral of death)
- `SNAPSHOT_INTERVAL_STEPS` (ties snapshot cadence to fixed steps)

## State Separation

### Per-Entity Simulation State
Store values used by gameplay logic:
```
{
  simX, simY, simRotation,
  simVelocityX, simVelocityY,
  simHealth, simFlags,
  simTimers
}
```

### Per-Entity Render State
Derived from sim data for visuals:
```
{
  renderX, renderY, renderRotation,
  renderSpriteFrame,
  renderAlpha
}
```

### Previous/Current Sim State
- Each tick, copy current sim state to a `prev` snapshot.
- Update sim state during the tick.
- Rendering lerps between `prev` and `current` sim values.

## Fixed-Step Loop Algorithm
1. `accumulator += deltaSeconds`
2. `steps = 0`
3. While `accumulator >= FIXED_STEP_SECONDS` and `steps < MAX_SIM_STEPS_PER_FRAME`:
   - `simulationStep++`
   - `simulationTime = simulationStep * FIXED_STEP_SECONDS`
   - `EntityManager.updateSim(FIXED_STEP_SECONDS)`
   - `SimulationManager.updateSim(FIXED_STEP_SECONDS)`
   - `accumulator -= FIXED_STEP_SECONDS`
   - `steps++`
4. `alpha = accumulator / FIXED_STEP_SECONDS`
5. `EntityManager.updateRender(alpha)`
6. Render UI (clock, overlays) using `simulationTime`.

## Input Handling
- Sample input each frame into an `InputState` buffer.
- Simulation ticks consume the latest `InputState`.
- Player replay logs record input changes on tick boundaries.

## Matter.js Integration
- Disable automatic physics stepping and update Matter manually.
- Each simulation tick:
  - Apply forces/velocities to bodies.
  - Step Matter engine using fixed dt (`FIXED_STEP_SECONDS`).
  - Copy body positions/angles into sim state.
- Render pass interpolates between prev/current body positions; sprites follow interpolated values.

## Snapshot and Rewind Integration
- Snapshots store simulation state only (never render state).
- Rewind restores simulation state at snapshot boundaries.
- Render interpolation uses adjacent snapshots when rewinding or fast-forwarding.

## EntityManager Changes
- Split `updateAll` into:
  - `updateSim(dt)` for authoritative logic.
  - `updateRender(alpha)` for visual interpolation and sprite updates.
- Update order stays deterministic by entity id.

## SimulationManager Changes
- Owns accumulator, simulationStep/time, and tick cadence.
- Emits snapshot capture events on `SNAPSHOT_INTERVAL_STEPS`.
- Exposes `getSimulationTime()` for UI clock.

## UI Clock
- Clock reads simulationTime each render.
- During rewind, display rewindTime as the current simulation time.

## Edge Cases
- If `steps == MAX_SIM_STEPS_PER_FRAME`, drop remaining accumulator and log a warning.
- Clamp `alpha` to [0, 1] to avoid visual extrapolation.
- Ensure snapshot interval aligns to fixed steps to prevent drift.

## Validation Tests
- Force low frame rate and verify multiple sim ticks per frame.
- Log simulationStep and confirm stable 30hz cadence.
- Validate interpolation by inspecting smooth visuals when sim ticks are 30hz.
- Confirm gameplay determinism when replaying the same input log.
- Verify rewind restores sim state and renders interpolated visuals during rewind.

## Implementation Steps (Suggested)
1. Add fixed-step constants to `src/constants.js`.
2. Update GameScene loop to use accumulator and call sim/render updates separately.
3. Add prev/current sim state tracking to Entity base class and managers.
4. Split EntityManager update into sim vs render.
5. Configure Matter.js manual stepping with fixed dt.
6. Update SimulationManager to use fixed steps and snapshot cadence.
7. Add clock UI bound to simulationTime/rewindTime.
