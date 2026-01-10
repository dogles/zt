# ZOMBIETIME prototype (Phaser 3 + Matter.js)

## Quick start
- `cd zombietime-prototype`
- `npm install`
- `npm run dev`
- Build: `npm run build`
- Preview: `npm run preview`

## Repo layout
- `memory-bank/`: design docs, plans, and progress tracking. Update for major behavior changes.
- `zombietime-prototype/src/`: game code (scenes, entities, managers, constants).
- `zombietime-prototype/assets/`: runtime spritesheets and processed assets.
- `zombietime-prototype/scripts/`: PowerShell sprite pipeline scripts.

## Coding standards
- Use ES modules with explicit relative paths and `.js` extensions; classes typically have both a named export and a default export.
- Keep formatting consistent with existing files: 2-space indentation, semicolons, single quotes, and `const` by default.
- Prefer guard clauses for expected optional cases (e.g., destroyed entities) while enforcing required state with explicit errors.
- Do not guard for cases that are unexpected. Allow the JS runtime to throw exceptions, so that they can be noticed and debugged. (E.g., scene or required sprites/managers should always exist, object member variables should have the presumed type).
- Split simulation and render phases (`updateSim`/`postSimUpdate`/`updateRender`) and keep `prev` state for interpolation.
- Put gameplay tunables in `src/constants.js`; small file-local values (sizes/colors) can be `const` at the top.
- Entity state should be serializable for rewind (`serialize`/`applySnapshot`/`resolveSnapshotReferences`), and Matter bodies should be kept in sync with entity state.

## Core loop and architecture
- `GameScene` owns input, managers, Matter world, camera follow, and debug controls.
- `SimulationManager` runs the fixed-step sim (30hz default), snapshots, rewind, and replay.
- `EntityManager` owns entity lists, deterministic update order, sim vs render phases, collision/bite resolution, and snapshot apply/serialize.
- Entities use Matter bodies for physics but render via sprites; `Entity` tracks prev/current state for interpolation.

## Determinism rules
- Use `scene.rng` (seedrandom) for gameplay randomness. Avoid `Math.random` in sim logic.
- Keep update order deterministic (`EntityManager.sortEntitiesById`).
- Use `src/constants.js` for tunables; avoid hardcoding values in entities/managers.

## Physics and movement
- Matter is stepped manually in `SimulationManager`; set velocities with `MATTER_VELOCITY_SCALE`.
- `GameScene` sets Matter base delta from `FIXED_STEP_HZ`; keep those in sync when tuning.

## Rewind and replay
- Snapshots are taken every `SNAPSHOT_INTERVAL_STEPS` in `SimulationManager`.
- If you add new entity types or state, update:
  - `EntityManager.createSnapshot` / `EntityManager.applySnapshot`
  - `serialize` / `applySnapshot` / `resolveSnapshotReferences` on the entity
  - RNG state capture if new RNG streams are introduced
- Reanimation rewinds to `corpse.createdAt + REWIND_TARGET_OFFSET`; fog persists across rewinds.

## Map generation and fog
- `MapManager` does seeded procgen, collision bodies, and fog of war.
- Buildings block movement and LOS; low obstacles block movement only.

## Assets and sprites
- Runtime assets live in `zombietime-prototype/assets/`.
- Rebuild spritesheets with:
  - `powershell -ExecutionPolicy Bypass -File zombietime-prototype/scripts/build-all-spritesheets.ps1`
- Prefer running scripts over manual spritesheet edits.

## Debug controls (GameScene)
- `D`: toggle Matter debug
- `L`: log scene status
- `K`: kill nearest human
- `I`: toggle zombie invincibility
- `F`: toggle fog visibility
- Hold `R`: manual rewind, release to replay
- `N`: restart with same seed; Shift+`N` uses a new seed
- Mouse aim; mouse button toggles running

## When changing code
- Update `memory-bank/progress.md` with new steps or major mechanics.
- Keep `memory-bank/architecture.md` and technical plans aligned if you change core systems.

## Tooling
- Avoid patch-application workflows (apply_patch) because VS Code Codex shows approval prompts every time; prefer direct file edits via shell commands.

