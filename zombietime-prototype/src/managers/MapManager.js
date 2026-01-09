/**
 * Map Manager Class
 * Handles procedural map generation and fog of war.
 */

import seedrandom from 'seedrandom';
import { CONSTANTS } from '../constants.js';

const TWO_PI = Math.PI * 2;

const DEFAULT_COLORS = {
  building: 0x2c2c2c,
  obstacle: 0x343434,
};

const DEFAULT_SEED = CONSTANTS.MAP_SEED || 'graveyard';

const buildConfig = (seed, overrides = {}) => {
  const base = {
    seed: seed ?? DEFAULT_SEED,
    mapWidth: CONSTANTS.WORLD_WIDTH,
    mapHeight: CONSTANTS.WORLD_HEIGHT,
    gridCellSize: CONSTANTS.MAP_GRID_CELL_SIZE,
    graveyard: {
      width: CONSTANTS.MAP_GRAVEYARD_WIDTH,
      height: CONSTANTS.MAP_GRAVEYARD_HEIGHT,
      margin: CONSTANTS.MAP_GRAVEYARD_MARGIN,
    },
    buildings: {
      count: CONSTANTS.MAP_BUILDING_COUNT,
      minSize: CONSTANTS.MAP_MIN_BUILDING_SIZE,
      maxSize: CONSTANTS.MAP_MAX_BUILDING_SIZE,
      minSpacing: CONSTANTS.MAP_BUILDING_MIN_SPACING,
    },
    lowObstacles: {
      count: CONSTANTS.MAP_OBSTACLE_COUNT,
      minSize: CONSTANTS.MAP_OBSTACLE_MIN_SIZE,
      maxSize: CONSTANTS.MAP_OBSTACLE_MAX_SIZE,
      minSpacing: CONSTANTS.MAP_OBSTACLE_MIN_SPACING,
    },
    reachableAreaMinRatio: CONSTANTS.MAP_REACHABLE_AREA_MIN_RATIO,
    maxPlacementAttempts: CONSTANTS.MAP_MAX_PLACEMENT_ATTEMPTS,
    maxPlacementRestarts: CONSTANTS.MAP_MAX_PLACEMENT_RESTARTS,
    humanCounts: { total: CONSTANTS.HUMAN_SPAWN_COUNT },
    humanWeights: CONSTANTS.MAP_HUMAN_WEIGHTS,
    distanceBands: CONSTANTS.MAP_DISTANCE_BANDS,
    clusters: CONSTANTS.MAP_HUMAN_CLUSTERS,
    patrol: {
      waypointCountRange: [
        CONSTANTS.MAP_PATROL_WAYPOINT_MIN,
        CONSTANTS.MAP_PATROL_WAYPOINT_MAX,
      ],
      minRouteSpacing: CONSTANTS.MAP_PATROL_MIN_ROUTE_SPACING,
      maxAttempts: CONSTANTS.MAP_PATROL_MAX_ATTEMPTS,
    },
    humanMinSpacing: CONSTANTS.MAP_HUMAN_MIN_SPACING,
    clusterScatterRadius: CONSTANTS.MAP_CLUSTER_SCATTER_RADIUS,
  };

  return {
    ...base,
    ...overrides,
    graveyard: { ...base.graveyard, ...(overrides.graveyard || {}) },
    buildings: { ...base.buildings, ...(overrides.buildings || {}) },
    lowObstacles: { ...base.lowObstacles, ...(overrides.lowObstacles || {}) },
    humanCounts: { ...base.humanCounts, ...(overrides.humanCounts || {}) },
    patrol: { ...base.patrol, ...(overrides.patrol || {}) },
  };
};

const createRng = (seed) => seedrandom(String(seed), { state: true });

const randomInt = (rng, min, max) => {
  return Math.floor(rng() * (max - min + 1)) + min;
};

const randomFloat = (rng, min, max) => {
  return rng() * (max - min) + min;
};

const pickWeighted = (rng, items, weightAccessor) => {
  if (!items || items.length === 0) {
    return null;
  }

  const weights = items.map((item) => Math.max(0, weightAccessor(item)));
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);

  if (totalWeight <= 0) {
    return items[0];
  }

  let roll = rng() * totalWeight;
  for (let i = 0; i < items.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) {
      return items[i];
    }
  }

  return items[items.length - 1];
};

const pointInRect = (x, y, rect) => {
  return (
    x >= rect.x &&
    x <= rect.x + rect.width &&
    y >= rect.y &&
    y <= rect.y + rect.height
  );
};

const rectsOverlap = (a, b, padding = 0) => {
  const ax1 = a.x - padding;
  const ay1 = a.y - padding;
  const ax2 = a.x + a.width + padding;
  const ay2 = a.y + a.height + padding;
  const bx1 = b.x;
  const by1 = b.y;
  const bx2 = b.x + b.width;
  const by2 = b.y + b.height;

  return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
};

const expandRect = (rect, radius) => {
  return {
    x: rect.x - radius,
    y: rect.y - radius,
    width: rect.width + radius * 2,
    height: rect.height + radius * 2,
  };
};

const segmentsIntersect = (x1, y1, x2, y2, x3, y3, x4, y4) => {
  const d1x = x2 - x1;
  const d1y = y2 - y1;
  const d2x = x4 - x3;
  const d2y = y4 - y3;

  const denominator = d1x * d2y - d1y * d2x;
  if (denominator === 0) {
    return false;
  }

  const s = ((x1 - x3) * d2y - (y1 - y3) * d2x) / denominator;
  const t = ((x1 - x3) * d1y - (y1 - y3) * d1x) / denominator;

  return s >= 0 && s <= 1 && t >= 0 && t <= 1;
};

const segmentIntersectsRect = (x1, y1, x2, y2, rect) => {
  if (pointInRect(x1, y1, rect) || pointInRect(x2, y2, rect)) {
    return true;
  }

  const left = rect.x;
  const right = rect.x + rect.width;
  const top = rect.y;
  const bottom = rect.y + rect.height;

  return (
    segmentsIntersect(x1, y1, x2, y2, left, top, right, top) ||
    segmentsIntersect(x1, y1, x2, y2, right, top, right, bottom) ||
    segmentsIntersect(x1, y1, x2, y2, right, bottom, left, bottom) ||
    segmentsIntersect(x1, y1, x2, y2, left, bottom, left, top)
  );
};

const buildWalkableGrid = (mapWidth, mapHeight, cellSize, blockers) => {
  const cols = Math.ceil(mapWidth / cellSize);
  const rows = Math.ceil(mapHeight / cellSize);
  const grid = Array.from({ length: rows }, () => Array(cols).fill(true));
  let walkableCount = 0;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cellRect = {
        x: col * cellSize,
        y: row * cellSize,
        width: cellSize,
        height: cellSize,
      };
      const blocked = blockers.some((rect) => rect.blocksMovement && rectsOverlap(cellRect, rect));
      grid[row][col] = !blocked;
      if (!blocked) {
        walkableCount += 1;
      }
    }
  }

  return { grid, cols, rows, walkableCount };
};

const floodFill = (walkableGrid, startCol, startRow) => {
  const rows = walkableGrid.length;
  const cols = rows > 0 ? walkableGrid[0].length : 0;
  const reachable = Array.from({ length: rows }, () => Array(cols).fill(false));
  const distance = Array.from({ length: rows }, () => Array(cols).fill(-1));

  if (
    startCol < 0 ||
    startRow < 0 ||
    startRow >= rows ||
    startCol >= cols ||
    !walkableGrid[startRow][startCol]
  ) {
    return { reachable, distance, reachableCount: 0, maxDistance: 0 };
  }

  const queue = [];
  queue.push([startRow, startCol]);
  reachable[startRow][startCol] = true;
  distance[startRow][startCol] = 0;

  let reachableCount = 1;
  let maxDistance = 0;

  while (queue.length > 0) {
    const [row, col] = queue.shift();
    const baseDistance = distance[row][col];
    const neighbors = [
      [row - 1, col],
      [row + 1, col],
      [row, col - 1],
      [row, col + 1],
    ];

    for (const [nr, nc] of neighbors) {
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) {
        continue;
      }
      if (!walkableGrid[nr][nc] || reachable[nr][nc]) {
        continue;
      }

      reachable[nr][nc] = true;
      distance[nr][nc] = baseDistance + 1;
      maxDistance = Math.max(maxDistance, distance[nr][nc]);
      reachableCount += 1;
      queue.push([nr, nc]);
    }
  }

  return { reachable, distance, reachableCount, maxDistance };
};

const cellToWorld = (col, row, cellSize) => {
  return {
    x: col * cellSize + cellSize / 2,
    y: row * cellSize + cellSize / 2,
  };
};

const clampToBounds = (value, min, max) => {
  return Math.max(min, Math.min(max, value));
};

const getDistanceMultiplier = (distanceRatio, distanceBands) => {
  if (!distanceBands || distanceBands.length === 0) {
    return {};
  }

  const sortedBands = [...distanceBands].sort(
    (a, b) => a.maxDistanceRatio - b.maxDistanceRatio
  );

  for (const band of sortedBands) {
    if (distanceRatio <= band.maxDistanceRatio) {
      return band.weightMultipliers || {};
    }
  }

  return sortedBands[sortedBands.length - 1].weightMultipliers || {};
};

const isLineBlocked = (x1, y1, x2, y2, blockers) => {
  for (const rect of blockers) {
    if (!rect.blocksMovement) {
      continue;
    }
    if (segmentIntersectsRect(x1, y1, x2, y2, rect)) {
      return true;
    }
  }
  return false;
};

const isPointBlocked = (x, y, blockers) => {
  for (const rect of blockers) {
    if (!rect.blocksMovement) {
      continue;
    }
    if (pointInRect(x, y, rect)) {
      return true;
    }
  }
  return false;
};

const isPointReachable = (x, y, reachableGrid, cellSize) => {
  if (!reachableGrid || reachableGrid.length === 0) {
    return false;
  }

  const row = Math.floor(y / cellSize);
  const col = Math.floor(x / cellSize);
  if (
    row < 0 ||
    col < 0 ||
    row >= reachableGrid.length ||
    col >= reachableGrid[0].length
  ) {
    return false;
  }

  return reachableGrid[row][col];
};

const isPointTooClose = (x, y, points, minSpacing) => {
  const minSpacingSq = minSpacing * minSpacing;
  return points.some((point) => {
    const dx = point.x - x;
    const dy = point.y - y;
    return dx * dx + dy * dy < minSpacingSq;
  });
};

const getCellDistanceRatio = (x, y, cellSize, distanceGrid, maxDistance) => {
  if (!distanceGrid || maxDistance <= 0) {
    return 0;
  }

  const row = Math.floor(y / cellSize);
  const col = Math.floor(x / cellSize);
  if (
    row < 0 ||
    col < 0 ||
    row >= distanceGrid.length ||
    col >= distanceGrid[0].length
  ) {
    return 0;
  }

  const distance = distanceGrid[row][col];
  if (distance < 0) {
    return 0;
  }

  return distance / maxDistance;
};

export class MapManager {
  constructor(scene) {
    this.scene = scene;
    this.buildings = [];
    this.lowObstacles = [];
    this.movementBlockers = [];
    this.buildingBodies = [];
    this.obstacleBodies = [];
    this.fogOfWar = null;
    this.fogBrush = null;
    this.fogBrushRadius = 0;
    this.fogHidden = false;
    this.mapData = null;
    this.rng = null;
    this.collisionCategories = this.createCollisionCategories();
  }

  createCollisionCategories() {
    if (!this.scene?.matter?.world) {
      return null;
    }

    const world = this.scene.matter.world;
    return {
      building: world.nextCategory(),
      obstacle: world.nextCategory(),
      actor: world.nextCategory(),
      bullet: world.nextCategory(),
    };
  }

  getRngState() {
    if (this.rng && typeof this.rng.state === 'function') {
      return this.rng.state();
    }
    return null;
  }

  setRngState(state) {
    if (!state) {
      return;
    }
    this.rng = seedrandom('', { state });
  }

  generateMap(seed = DEFAULT_SEED, overrides = {}) {
    const config = buildConfig(seed, overrides);
    let mapData = null;

    for (let restart = 0; restart <= config.maxPlacementRestarts; restart += 1) {
      const rng = createRng(`${config.seed}-r${restart}`);
      const attempt = this.generateMapWithRng(rng, config);

      if (attempt) {
        this.rng = rng;
        mapData = attempt;
        break;
      }
    }

    if (!mapData) {
      console.warn('MapManager: failed to generate map, falling back to empty map.');
      mapData = this.createEmptyMapData(config);
    }

    this.applyMapData(mapData);
    console.log('MapManager: map generated', {
      seed: mapData.seed,
      buildings: mapData.buildings.length,
      obstacles: mapData.lowObstacles.length,
      humans: mapData.humans.length,
    });
    return mapData;
  }

  generateMapWithRng(rng, config) {
    const mapWidth = config.mapWidth;
    const mapHeight = config.mapHeight;
    const graveyard = this.createGraveyard(config);
    const buildings = [];
    const lowObstacles = [];

    for (let i = 0; i < config.buildings.count; i += 1) {
      const rect = this.placeRectWithReachability(rng, config, buildings, graveyard);
      if (!rect) {
        return null;
      }
      buildings.push(rect);
    }

    for (let i = 0; i < config.lowObstacles.count; i += 1) {
      const rect = this.placeRect(rng, config, [...buildings, ...lowObstacles], graveyard, {
        minSize: config.lowObstacles.minSize,
        maxSize: config.lowObstacles.maxSize,
        minSpacing: config.lowObstacles.minSpacing,
        blocksMovement: true,
        blocksLOS: false,
      });
      if (!rect) {
        return null;
      }
      lowObstacles.push(rect);
    }

    const movementRects = [...buildings, ...lowObstacles];
    const { grid, cols, rows, walkableCount } = buildWalkableGrid(
      mapWidth,
      mapHeight,
      config.gridCellSize,
      movementRects
    );
    const spawnCell = this.getSpawnCell(graveyard.spawn, config.gridCellSize);
    const flood = floodFill(grid, spawnCell.col, spawnCell.row);
    const reachableRatio =
      walkableCount > 0 ? flood.reachableCount / walkableCount : 0;
    if (reachableRatio < config.reachableAreaMinRatio) {
      return null;
    }

    const reachableCells = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        if (flood.reachable[row][col]) {
          reachableCells.push({ row, col });
        }
      }
    }

    const mapData = {
      seed: config.seed,
      graveyard,
      buildings,
      lowObstacles,
      walkableGrid: grid,
      reachableGrid: flood.reachable,
      distanceGrid: flood.distance,
      humans: [],
      reachableCells,
      gridCellSize: config.gridCellSize,
      mapWidth,
      mapHeight,
      maxDistance: flood.maxDistance,
    };

    mapData.humans = this.spawnHumans(rng, config, mapData, movementRects);

    if (mapData.humans.length < config.humanCounts.total) {
      return null;
    }

    return mapData;
  }

  createEmptyMapData(config) {
    const graveyard = this.createGraveyard(config);
    return {
      seed: config.seed,
      graveyard,
      buildings: [],
      lowObstacles: [],
      walkableGrid: [],
      reachableGrid: [],
      distanceGrid: [],
      humans: [],
      reachableCells: [],
      gridCellSize: config.gridCellSize,
      mapWidth: config.mapWidth,
      mapHeight: config.mapHeight,
      maxDistance: 0,
    };
  }

  createGraveyard(config) {
    const width = config.graveyard.width;
    const height = config.graveyard.height;
    const margin = config.graveyard.margin;
    const mapWidth = config.mapWidth;
    const mapHeight = config.mapHeight;

    const x = Math.floor((mapWidth - width) / 2);
    const y = Math.floor((mapHeight - height) / 2);
    const spawn = {
      x: clampToBounds(x + width / 2, margin, mapWidth - margin),
      y: clampToBounds(y + height / 2, margin, mapHeight - margin),
    };

    return {
      x,
      y,
      width,
      height,
      spawn,
    };
  }

  getSpawnCell(spawn, cellSize) {
    return {
      col: Math.floor(spawn.x / cellSize),
      row: Math.floor(spawn.y / cellSize),
    };
  }

  placeRect(rng, config, existingRects, graveyard, options) {
    const {
      minSize,
      maxSize,
      minSpacing,
      blocksMovement,
      blocksLOS,
    } = options;
    const mapWidth = config.mapWidth;
    const mapHeight = config.mapHeight;

    for (let attempt = 0; attempt < config.maxPlacementAttempts; attempt += 1) {
      const width = randomInt(rng, minSize, maxSize);
      const height = randomInt(rng, minSize, maxSize);
      const x = randomInt(rng, config.graveyard.margin, mapWidth - width - config.graveyard.margin);
      const y = randomInt(rng, config.graveyard.margin, mapHeight - height - config.graveyard.margin);
      const rect = {
        x,
        y,
        width,
        height,
        blocksMovement,
        blocksLOS,
      };

      if (rectsOverlap(rect, graveyard, minSpacing)) {
        continue;
      }

      let overlaps = false;
      for (const other of existingRects) {
        if (rectsOverlap(rect, other, minSpacing)) {
          overlaps = true;
          break;
        }
      }

      if (overlaps) {
        continue;
      }

      return rect;
    }

    return null;
  }

  placeRectWithReachability(rng, config, existingBuildings, graveyard) {
    for (let attempt = 0; attempt < config.maxPlacementAttempts; attempt += 1) {
      const rect = this.placeRect(rng, config, existingBuildings, graveyard, {
        minSize: config.buildings.minSize,
        maxSize: config.buildings.maxSize,
        minSpacing: config.buildings.minSpacing,
        blocksMovement: true,
        blocksLOS: true,
      });

      if (!rect) {
        return null;
      }

      const movementRects = [...existingBuildings, rect];
      const { grid, walkableCount } = buildWalkableGrid(
        config.mapWidth,
        config.mapHeight,
        config.gridCellSize,
        movementRects
      );
      const spawnCell = this.getSpawnCell(graveyard.spawn, config.gridCellSize);
      const flood = floodFill(grid, spawnCell.col, spawnCell.row);
      const ratio = walkableCount > 0 ? flood.reachableCount / walkableCount : 0;
      if (ratio >= config.reachableAreaMinRatio) {
        return rect;
      }
    }

    return null;
  }

  spawnHumans(rng, config, mapData, movementRects) {
    const totalHumans = config.humanCounts.total;
    const spawns = [];
    const existingRoutes = [];
    let groupId = 0;
    let attempts = 0;

    const reachableCells = mapData.reachableCells;
    if (reachableCells.length === 0) {
      return spawns;
    }

    while (spawns.length < totalHumans && attempts < totalHumans * config.maxPlacementAttempts) {
      const remaining = totalHumans - spawns.length;
      const cluster = pickWeighted(rng, config.clusters, (item) => item.weight ?? 1);
      if (!cluster) {
        break;
      }

      const sizeMin = cluster.sizeRange?.[0] ?? 1;
      const sizeMax = cluster.sizeRange?.[1] ?? sizeMin;
      const clusterSize = Math.min(remaining, randomInt(rng, sizeMin, sizeMax));

      const centerCell = reachableCells[randomInt(rng, 0, reachableCells.length - 1)];
      const center = cellToWorld(centerCell.col, centerCell.row, config.gridCellSize);

      if (isPointTooClose(center.x, center.y, spawns, config.humanMinSpacing)) {
        attempts += 1;
        continue;
      }

      const clusterSpawns = [];
      let clusterFailed = false;
      for (let i = 0; i < clusterSize; i += 1) {
        let placed = false;
        for (let attempt = 0; attempt < config.maxPlacementAttempts; attempt += 1) {
          const radius = randomFloat(rng, 0, config.clusterScatterRadius);
          const angle = randomFloat(rng, 0, TWO_PI);
          const x = clampToBounds(
            center.x + Math.cos(angle) * radius,
            0,
            config.mapWidth
          );
          const y = clampToBounds(
            center.y + Math.sin(angle) * radius,
            0,
            config.mapHeight
          );

          if (isLineBlocked(center.x, center.y, x, y, movementRects)) {
            continue;
          }

          const spacingPoints = [...spawns, ...clusterSpawns];
          if (isPointTooClose(x, y, spacingPoints, config.humanMinSpacing)) {
            continue;
          }

          if (isPointBlocked(x, y, movementRects)) {
            continue;
          }

          if (!isPointReachable(x, y, mapData.reachableGrid, config.gridCellSize)) {
            continue;
          }

          const distanceRatio = getCellDistanceRatio(
            x,
            y,
            config.gridCellSize,
            mapData.distanceGrid,
            mapData.maxDistance
          );
          const multipliers = getDistanceMultiplier(distanceRatio, config.distanceBands);
          const allowedTypes = Array.isArray(cluster.types) && cluster.types.length > 0
            ? cluster.types
            : Object.keys(config.humanWeights);
          const type = pickWeighted(rng, allowedTypes, (typeKey) => {
            const base = config.humanWeights[typeKey] ?? 0;
            const multiplier = multipliers[typeKey] ?? 1;
            return base * multiplier;
          });

          if (!type) {
            continue;
          }

          clusterSpawns.push({
            type,
            x,
            y,
            groupId,
            patrolRoute: null,
          });
          placed = true;
          break;
        }

        if (!placed) {
          clusterFailed = true;
          break;
        }
      }

      if (clusterFailed) {
        attempts += 1;
        continue;
      }

      if (cluster.behavior === 'patrol') {
        const route = this.generatePatrolRoute(
          rng,
          config,
          center,
          reachableCells,
          movementRects,
          existingRoutes
        );
        if (route) {
          clusterSpawns.forEach((spawn) => {
            spawn.patrolRoute = route;
          });
          existingRoutes.push(route);
        }
      }

      spawns.push(...clusterSpawns);
      groupId += 1;
    }

    return spawns;
  }

  generatePatrolRoute(rng, config, center, reachableCells, movementRects, existingRoutes) {
    const waypointMin = config.patrol.waypointCountRange?.[0] ?? 3;
    const waypointMax = config.patrol.waypointCountRange?.[1] ?? waypointMin;

    for (let attempt = 0; attempt < config.patrol.maxAttempts; attempt += 1) {
      const waypointCount = randomInt(rng, waypointMin, waypointMax);
      const route = [];
      let lastPoint = center;
      let routeFailed = false;

      for (let i = 0; i < waypointCount; i += 1) {
        let waypoint = null;
        for (let pickAttempt = 0; pickAttempt < config.maxPlacementAttempts; pickAttempt += 1) {
          const candidateCell = reachableCells[randomInt(rng, 0, reachableCells.length - 1)];
          const candidate = cellToWorld(
            candidateCell.col,
            candidateCell.row,
            config.gridCellSize
          );
          const distanceFromCenter = Math.hypot(candidate.x - center.x, candidate.y - center.y);
          if (distanceFromCenter > config.clusterScatterRadius * 2) {
            continue;
          }

          if (isPointBlocked(candidate.x, candidate.y, movementRects)) {
            continue;
          }

          if (isLineBlocked(lastPoint.x, lastPoint.y, candidate.x, candidate.y, movementRects)) {
            continue;
          }

          if (isPointTooClose(candidate.x, candidate.y, route, config.patrol.minRouteSpacing)) {
            continue;
          }

          if (
            existingRoutes.some((existingRoute) =>
              isPointTooClose(candidate.x, candidate.y, existingRoute, config.patrol.minRouteSpacing)
            )
          ) {
            continue;
          }

          waypoint = candidate;
          break;
        }

        if (!waypoint) {
          routeFailed = true;
          break;
        }

        route.push(waypoint);
        lastPoint = waypoint;
      }

      if (!routeFailed && route.length === waypointCount) {
        return route;
      }
    }

    return null;
  }

  applyMapData(mapData) {
    this.mapData = mapData;
    this.buildings = mapData.buildings;
    this.lowObstacles = mapData.lowObstacles;
    this.movementBlockers = [...mapData.buildings, ...mapData.lowObstacles].filter(
      (rect) => rect.blocksMovement
    );

    this.clearObstacleBodies();
    this.createObstacleBodies(mapData.buildings, DEFAULT_COLORS.building, {
      isBuilding: true,
      category: this.collisionCategories?.building,
      collidesWith: this.collisionCategories
        ? [this.collisionCategories.actor, this.collisionCategories.bullet]
        : undefined,
    });
    this.createObstacleBodies(mapData.lowObstacles, DEFAULT_COLORS.obstacle, {
      isBuilding: false,
      category: this.collisionCategories?.obstacle,
      collidesWith: this.collisionCategories ? [this.collisionCategories.actor] : undefined,
    });

    this.initializeFog();
  }

  clearObstacleBodies() {
    const allBodies = [...this.buildingBodies, ...this.obstacleBodies];
    for (const body of allBodies) {
      if (body && body.destroy) {
        body.destroy();
      }
    }
    this.buildingBodies = [];
    this.obstacleBodies = [];
  }

  createObstacleBodies(rects, color, options = {}) {
    if (!this.scene || !this.scene.add || !this.scene.matter) {
      return;
    }

    const { isBuilding = false, category, collidesWith } = options;

    for (const rect of rects) {
      const shape = this.scene.add.rectangle(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
        rect.width,
        rect.height,
        color
      );
      shape.setDepth(1);
      shape.setStrokeStyle(1, 0x222222, 1);
      this.scene.matter.add.gameObject(shape, { isStatic: true });
      shape.setData('isBuilding', isBuilding);
      if (shape.body) {
        shape.body.label = isBuilding ? 'building' : 'obstacle';
      }
      if (category && shape.setCollisionCategory) {
        shape.setCollisionCategory(category);
      }
      if (collidesWith && shape.setCollidesWith) {
        shape.setCollidesWith(collidesWith);
      }
      if (isBuilding) {
        this.buildingBodies.push(shape);
      } else {
        this.obstacleBodies.push(shape);
      }
    }
  }

  resolveMovement(x, y, deltaX, deltaY, radius) {
    if (!this.movementBlockers || this.movementBlockers.length === 0) {
      return { x: x + deltaX, y: y + deltaY, dx: deltaX, dy: deltaY };
    }

    const targetX = x + deltaX;
    const targetY = y + deltaY;
    let resolvedX = targetX;
    let resolvedY = targetY;
    let finalDeltaX = deltaX;
    let finalDeltaY = deltaY;
    const epsilon = 0.001;

    if (deltaX !== 0) {
      let candidateX = resolvedX;
      for (const rect of this.movementBlockers) {
        const expanded = expandRect(rect, radius);
        if (y < expanded.y || y > expanded.y + expanded.height) {
          continue;
        }
        if (deltaX > 0) {
          if (x < expanded.x && targetX > expanded.x) {
            candidateX = Math.min(candidateX, expanded.x - epsilon);
          }
        } else if (deltaX < 0) {
          const rightEdge = expanded.x + expanded.width;
          if (x > rightEdge && targetX < rightEdge) {
            candidateX = Math.max(candidateX, rightEdge + epsilon);
          }
        }
      }

      if (candidateX !== resolvedX) {
        resolvedX = candidateX;
        finalDeltaX = resolvedX - x;
      }
    }

    if (deltaY !== 0) {
      let candidateY = resolvedY;
      for (const rect of this.movementBlockers) {
        const expanded = expandRect(rect, radius);
        if (resolvedX < expanded.x || resolvedX > expanded.x + expanded.width) {
          continue;
        }
        if (deltaY > 0) {
          if (y < expanded.y && targetY > expanded.y) {
            candidateY = Math.min(candidateY, expanded.y - epsilon);
          }
        } else if (deltaY < 0) {
          const bottomEdge = expanded.y + expanded.height;
          if (y > bottomEdge && targetY < bottomEdge) {
            candidateY = Math.max(candidateY, bottomEdge + epsilon);
          }
        }
      }

      if (candidateY !== resolvedY) {
        resolvedY = candidateY;
        finalDeltaY = resolvedY - y;
      }
    }

    return { x: resolvedX, y: resolvedY, dx: finalDeltaX, dy: finalDeltaY };
  }

  initializeFog() {
    if (!this.scene) {
      return;
    }

    const width = this.mapData?.mapWidth ?? CONSTANTS.WORLD_WIDTH;
    const height = this.mapData?.mapHeight ?? CONSTANTS.WORLD_HEIGHT;

    if (this.fogOfWar) {
      this.fogOfWar.destroy();
      this.fogOfWar = null;
    }

    this.fogOfWar = this.scene.add.renderTexture(0, 0, width, height);
    this.fogOfWar.setOrigin(0, 0);
    this.fogOfWar.setDepth(10);
    this.fogOfWar.setVisible(!this.fogHidden);
    this.fogOfWar.fill(0x000000, 1);

    const radius = CONSTANTS.FOG_VISIBILITY_RADIUS;
    if (!this.fogBrush || this.fogBrushRadius !== radius) {
      if (this.fogBrush?.destroy) {
        this.fogBrush.destroy();
      }
      this.fogBrush = this.createFogBrush(radius);
      this.fogBrushRadius = radius;
    }
  }

  updateFog(zombies) {
    if (this.fogHidden || !this.fogOfWar || !this.fogBrush || !Array.isArray(zombies)) {
      return;
    }

    for (const zombie of zombies) {
      if (!zombie || !zombie.isAlive) {
        continue;
      }
      this.fogOfWar.erase(this.fogBrush, zombie.x, zombie.y);
    }
  }

  setFogHidden(hidden) {
    this.fogHidden = Boolean(hidden);
    if (this.fogOfWar) {
      this.fogOfWar.setVisible(!this.fogHidden);
    }
  }

  createFogBrush(radius) {
    const graphics = this.scene.make.graphics({ x: 0, y: 0, add: false });
    const steps = CONSTANTS.FOG_BLUR_STEPS;
    const maxAlpha = CONSTANTS.FOG_BLUR_MAX_ALPHA;
    const falloffPower = CONSTANTS.FOG_BLUR_FALLOFF_POWER;

    for (let i = steps; i >= 1; i -= 1) {
      const t = i / steps;
      const alpha = Math.pow(1 - t, falloffPower) * maxAlpha;
      graphics.fillStyle(0xffffff, alpha);
      graphics.fillCircle(0, 0, radius * t);
    }

    graphics.fillStyle(0xffffff, CONSTANTS.FOG_BLUR_CORE_ALPHA);
    graphics.fillCircle(0, 0, radius * CONSTANTS.FOG_BLUR_CORE_RATIO);
    return graphics;
  }

  isBlocked(x1, y1, x2, y2) {
    if (!this.buildings || this.buildings.length === 0) {
      return false;
    }

    for (const rect of this.buildings) {
      if (rect.blocksLOS && segmentIntersectsRect(x1, y1, x2, y2, rect)) {
        return true;
      }
    }

    return false;
  }
}

export default MapManager;
