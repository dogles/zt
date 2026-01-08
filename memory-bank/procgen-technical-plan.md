# ZOMBIETIME Procedural Generation Technical Plan

## Goals
- Deterministic, seed-based map generation.
- Rectangular buildings that block movement and line-of-sight (LOS).
- Low-lying obstacles that block movement but not LOS.
- Dedicated spawn zone for the initial zombie ("The Graveyard").
- Humans spawned outside buildings, all reachable from the graveyard via walkable paths.
- Human type distribution driven by weighted config.
- Human clustering based on per-type cluster templates.
- Patrol routes avoid buildings and avoid patrol-to-patrol collisions.
- Difficulty increases with distance from the graveyard.

## Architecture Overview
Map generation lives in `MapManager` and produces a `MapData` bundle consumed by:
- `GameScene` (initial spawn, camera bounds).
- `EntityManager` (spawn zombies/humans, register obstacles).
- `Human` AI (patrol paths, LOS checks).

Core inputs:
- `seed` (string or number; use `seedrandom`).
- `MapConfig` (counts, sizes, weights, clustering rules, patrol rules).

Core outputs:
- Building rects (movement + LOS blockers).
- Low obstacle rects (movement blockers only).
- Graveyard rect + spawn point.
- Reachability grid.
- Human spawn list + patrol routes.

## Data Structures
```
MapRect: { x, y, width, height, blocksMovement, blocksLOS }
MapData: {
  seed,
  graveyard: { x, y, width, height, spawn: { x, y } },
  buildings: MapRect[],
  lowObstacles: MapRect[],
  walkableGrid: boolean[][],
  reachableGrid: boolean[][],
  humans: Array<{
    type, x, y, patrolRoute?: Array<{ x, y }>, groupId
  }>
}
```

## Generation Pipeline
1. Initialize RNG with `seed`.
2. Reserve the graveyard region and its spawn point.
3. Place buildings (rectangles) with separation constraints.
4. Place low obstacles (rectangles) with separation constraints.
5. Build the walkable grid (blocked by movement blockers).
6. Flood-fill from the graveyard to produce `reachableGrid`.
7. Spawn humans using weighted distributions, clustering rules, and difficulty bands.
8. Build patrol routes on walkable cells (avoid buildings and other patrol routes).
9. Validate all constraints; retry with deterministic sub-seed if needed.

## Algorithms

### Building Placement
- Buildings are axis-aligned rectangles.
- Sample size within `[minSize, maxSize]`.
- Reject if intersecting other buildings, low obstacles, graveyard, or map margins.
- Iterative reachability gate:
  - Place a building candidate and recompute reachable ratio from the graveyard.
  - If reachable ratio drops below the configured threshold, reject and resample.
  - Retry per-building up to `maxPlacementAttempts`; only after `maxPlacementAttempts` fails for `maxPlacementRestarts` cycles do we restart the whole map.
- Store as `{ blocksMovement: true, blocksLOS: true }`.

### Low-Obstacle Placement
- Similar sampling to buildings, but smaller sizes.
- Reject if overlapping buildings, graveyard, or other low obstacles.
- Store as `{ blocksMovement: true, blocksLOS: false }`.

### Walkability Grid
- Use a grid cell size (e.g., 16 or 32 pixels).
- Mark cells blocked if they intersect any `blocksMovement` rect.
- Flood-fill from the graveyard spawn cell to compute `reachableGrid`.
- If reachable area < configured threshold, retry generation.

### Human Spawning (Weighted + Clusters)
- Load weights from config (e.g., `{ civilian: 0.5, police: 0.2, swat: 0.1, ... }`).
- Apply distance-based weight multipliers using distance bands from graveyard.
- Use cluster templates per type:
  - Example: civilians spawn in stationary groups of 2-5 or patrol groups of 1-2.
  - Example: police spawn solo or with 1 swat/spec-ops.
- Select reachable grid cells for cluster centers, then scatter members with a min spacing.
- Reject placements that overlap buildings/low obstacles or other humans.

### Patrol Route Generation
- For patrol groups, generate 3-6 waypoints on reachable cells.
- Use grid-based A* between waypoints to ensure no building collision.
- Enforce minimum distance between routes to reduce human-human collisions.
- If a valid route cannot be found after N attempts, downgrade to stationary.

### Difficulty Gradient
- Compute normalized distance `d` from graveyard using shortest-path distance on the walkable grid (0 near, 1 far).
- Adjust weights by `d`:
  - Near: favor civilians/police.
  - Mid: introduce militia/swat.
  - Far: favor spec-ops and group spawns.
- Ensure "civilian groups behind armed guards" via cluster templates that pair civilians with armed types in mid/far bands.

## Configuration (MapConfig)
```
{
  seed,
  mapWidth, mapHeight,
  gridCellSize,
  graveyard: { x, y, width, height },
  buildings: { count, minSize, maxSize, minSpacing },
  lowObstacles: { count, minSize, maxSize, minSpacing },
  reachableAreaMinRatio,
  maxPlacementAttempts,
  maxPlacementRestarts,
  humanCounts: { total },
  humanWeights: { civilian, police, swat, specOps, militia, bomber },
  distanceBands: [
    { maxDistanceRatio, weightMultipliers: { ... } }
  ],
  clusters: [
    { types: ['civilian'], sizeRange: [2, 5], behavior: 'stationary', weight: 0.6 },
    { types: ['civilian'], sizeRange: [1, 2], behavior: 'patrol', weight: 0.4 },
    { types: ['police'], sizeRange: [1, 1], behavior: 'stationary', weight: 0.6 },
    { types: ['police', 'swat'], sizeRange: [2, 3], behavior: 'patrol', weight: 0.4 }
  ],
  patrol: { waypointCountRange, minRouteSpacing, maxAttempts }
}
```

## Validation Checklist
- Buildings/obstacles do not overlap and are inside bounds.
- Graveyard is clear of blockers.
- All humans are on reachable cells.
- Patrol routes do not intersect blockers or overlap other patrol routes.
- Distribution matches configured weights within tolerance.
- Deterministic: same seed produces identical `MapData`.

## Integration Notes
- `MapManager.generateMap(seed, config)` returns `MapData`.
- `MapManager.isBlocked(x1, y1, x2, y2)` uses `blocksLOS` rects only.
- Store `blocksMovement` bodies for collision; `blocksLOS` for raycast-only.
- Log the seed and counts for debugging/validation.
