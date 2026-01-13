/**
 * Map Manager Class
 * Handles procedural map generation and fog of war.
 */

import seedrandom from 'seedrandom';
import { CONSTANTS } from '../constants.js';

const TWO_PI = Math.PI * 2;

const DEFAULT_COLORS = {
  building: 0x8b4513,
  obstacle: 0x2c2c2c,
};

const DEFAULT_SEED = CONSTANTS.MAP_SEED || 'graveyard';


const HEATMAP_ALPHA = 0.35;
const HEATMAP_BLOCKED_ALPHA = 0.25;
const HEATMAP_EMPTY_ALPHA = 0.08;
const HEATMAP_BLOCKED_COLOR = 0x111111;

const buildConfig = (seed, overrides = {}) => {
  const base = {
    seed: seed ?? DEFAULT_SEED,
    mapWidth: CONSTANTS.WORLD_WIDTH,
    mapHeight: CONSTANTS.WORLD_HEIGHT,
    gridCellSize: CONSTANTS.MAP_GRID_CELL_SIZE,
    borderSize: CONSTANTS.MAP_BORDER_SIZE,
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
  const EPSILON = 1e-10;
  if (Math.abs(denominator) < EPSILON) {
    return false;
  }

  const s = ((x3 - x1) * d2y - (y3 - y1) * d2x) / denominator;
  const t = ((x3 - x1) * d1y - (y3 - y1) * d1x) / denominator;
  return s >= 0 && s <= 1.0 && t >= 0 && t <= 1.0;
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

const getSegmentAabbIntersectionFraction = (x1, y1, x2, y2, rect) => {
  if (!rect || typeof rect.width !== 'number' || typeof rect.height !== 'number') {
    return null;
  }

  const minX = Math.min(rect.x, rect.x + rect.width);
  const maxX = Math.max(rect.x, rect.x + rect.width);
  const minY = Math.min(rect.y, rect.y + rect.height);
  const maxY = Math.max(rect.y, rect.y + rect.height);
  let tMin = 0;
  let tMax = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const epsilon = 1e-6;

  const updateInterval = (origin, delta, minBound, maxBound) => {
    if (Math.abs(delta) < epsilon) {
      return origin >= minBound && origin <= maxBound;
    }
    const inv = 1 / delta;
    let t1 = (minBound - origin) * inv;
    let t2 = (maxBound - origin) * inv;
    if (t1 > t2) {
      const temp = t1;
      t1 = t2;
      t2 = temp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    return tMin <= tMax;
  };

  if (!updateInterval(x1, dx, minX, maxX) || !updateInterval(y1, dy, minY, maxY)) {
    return null;
  }

  if (tMax < 0 || tMin > 1) {
    return null;
  }

  return Math.max(tMin, 0);
};


const getSegmentSegmentIntersectionParameter = (x1, y1, x2, y2, x3, y3, x4, y4) => {
  const d1x = x2 - x1;
  const d1y = y2 - y1;
  const d2x = x4 - x3;
  const d2y = y4 - y3;

  const denominator = d1x * d2y - d1y * d2x;
  if (denominator === 0) {
    return null;
  }

  const s = ((x1 - x3) * d2y - (y1 - y3) * d2x) / denominator;
  const t = ((x1 - x3) * d1y - (y1 - y3) * d1x) / denominator;

  if (s < 0 || s > 1 || t < 0 || t > 1) {
    return null;
  }

  return s;
};

const getAlignedCellRange = (minSize, maxSize, cellSize) => {
  const minCells = Math.max(1, Math.ceil(minSize / cellSize));
  const maxCells = Math.max(minCells, Math.floor(maxSize / cellSize));
  return { minCells, maxCells };
};

const getAlignedPositionRange = (minPos, maxPos, cellSize) => {
  const minCell = Math.ceil(minPos / cellSize);
  const maxCell = Math.floor(maxPos / cellSize);
  return { minCell, maxCell };
};

const hashGridCell = (col, row) => {
  const colSeed = Math.imul(col + 1, 73856093);
  const rowSeed = Math.imul(row + 1, 19349663);
  return (colSeed ^ rowSeed) >>> 0;
};

const buildWalkableGrid = (mapWidth, mapHeight, cellSize, blockers = [], options = {}) => {
  const cols = Math.ceil(mapWidth / cellSize);
  const rows = Math.ceil(mapHeight / cellSize);
  const grid = Array.from({ length: rows }, () => Array(cols).fill(true));
  let walkableCount = 0;
  const borderSize = options.borderSize ?? 0;

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const cellRect = {
        x: col * cellSize,
        y: row * cellSize,
        width: cellSize,
        height: cellSize,
      };
      let blocked = false;

      if (borderSize > 0) {
        blocked =
          cellRect.x < borderSize ||
          cellRect.y < borderSize ||
          cellRect.x + cellRect.width > mapWidth - borderSize ||
          cellRect.y + cellRect.height > mapHeight - borderSize;
      }

      if (!blocked && blockers.length > 0) {
        blocked = blockers.some((rect) => rect.blocksMovement && rectsOverlap(cellRect, rect));
      }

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

const clamp01 = (value) => {
  return Math.max(0, Math.min(1, value));
};

const getDistanceMultiplier = (distanceRatio, distanceBands) => {
  if (!distanceBands || distanceBands.length === 0) {
    return {};
  }

  const sortedBands = [...distanceBands].sort(
    (a, b) => a.maxDistanceRatio - b.maxDistanceRatio
  );

  for (const band of sortedBands) {
    if (distanceRatio >= band.minDistanceRatio && distanceRatio <= band.maxDistanceRatio) {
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
    this.borderBlocks = [];
    this.navGrid = null;
    this.humanDistanceGrid = null;
    this.humanDistanceMax = 0;
    this.zombieDensityGrid = null;
    this.zombieDensityGridMax = 0;
    this.heatmapGraphics = this.scene.add.graphics();
    this.heatmapGraphics.setDepth(9);
    this.heatmapGraphics.setVisible(false);
    this.heatmapVisible = false;
    this.buildingBodies = [];
    this.obstacleBodies = [];
    this.borderBodies = [];
    this.fogOfWar = null;
    this.fogBrush = null;
    this.fogBrushRadius = 0;
    this.fogHidden = false;
    this.mapData = null;
    this.rng = null;
    this.collisionCategories = this.createCollisionCategories();
  }

  createCollisionCategories() {
    const world = this.scene.matter.world;
    return {
      building: world.nextCategory(),
      obstacle: world.nextCategory(),
      actor: world.nextCategory(),
      bullet: world.nextCategory(),
    };
  }

  getRngState() {
    return this.rng ? this.rng.state() : null;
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
      borderSize: config.borderSize,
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
      borderSize: config.borderSize,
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
    const cellSize = config.gridCellSize;
    const borderSize = config.borderSize ?? 0;
    const margin = Math.max(config.graveyard.margin, borderSize);
    const { minCells, maxCells } = getAlignedCellRange(minSize, maxSize, cellSize);

    for (let attempt = 0; attempt < config.maxPlacementAttempts; attempt += 1) {
      const width = randomInt(rng, minCells, maxCells) * cellSize;
      const height = randomInt(rng, minCells, maxCells) * cellSize;
      const xRange = getAlignedPositionRange(margin, mapWidth - width - margin, cellSize);
      const yRange = getAlignedPositionRange(margin, mapHeight - height - margin, cellSize);
      if (xRange.maxCell < xRange.minCell || yRange.maxCell < yRange.minCell) {
        continue;
      }
      const x = randomInt(rng, xRange.minCell, xRange.maxCell) * cellSize;
      const y = randomInt(rng, yRange.minCell, yRange.maxCell) * cellSize;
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
        movementRects,
        { borderSize: config.borderSize }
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

    const mapWidth = mapData.mapWidth ?? CONSTANTS.WORLD_WIDTH;
    const mapHeight = mapData.mapHeight ?? CONSTANTS.WORLD_HEIGHT;
    const borderSize = mapData.borderSize ?? CONSTANTS.MAP_BORDER_SIZE;
    this.borderBlocks = this.createBorderBlocks(mapWidth, mapHeight, borderSize);

    this.movementBlockers = [
      ...mapData.buildings,
      ...mapData.lowObstacles,
      ...this.borderBlocks,
    ].filter((rect) => rect.blocksMovement);

    this.clearObstacleBodies();
    this.clearBorderBodies();
    this.createObstacleBodies(mapData.buildings, DEFAULT_COLORS.building, {
      isBuilding: true,
      category: this.collisionCategories.building,
      collidesWith: [this.collisionCategories.actor, this.collisionCategories.bullet],
    });
    this.createObstacleBodies(mapData.lowObstacles, DEFAULT_COLORS.obstacle, {
      isBuilding: false,
      category: this.collisionCategories.obstacle,
      collidesWith: [this.collisionCategories.actor],
    });
    this.createBorderBodies(this.borderBlocks);
    this.rebuildNavigationGrid();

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

  createBorderBlocks(mapWidth, mapHeight, borderSize) {
    if (!borderSize || borderSize <= 0) {
      return [];
    }

    const safeHeight = Math.max(0, mapHeight - borderSize * 2);

    return [
      {
        x: 0,
        y: 0,
        width: mapWidth,
        height: borderSize,
        blocksMovement: true,
        blocksLOS: false,
      },
      {
        x: 0,
        y: mapHeight - borderSize,
        width: mapWidth,
        height: borderSize,
        blocksMovement: true,
        blocksLOS: false,
      },
      {
        x: 0,
        y: borderSize,
        width: borderSize,
        height: safeHeight,
        blocksMovement: true,
        blocksLOS: false,
      },
      {
        x: mapWidth - borderSize,
        y: borderSize,
        width: borderSize,
        height: safeHeight,
        blocksMovement: true,
        blocksLOS: false,
      },
    ].filter((rect) => rect.width > 0 && rect.height > 0);
  }

  clearBorderBodies() {
    for (const body of this.borderBodies) {
      if (body && body.destroy) {
        body.destroy();
      }
    }
    this.borderBodies = [];
  }

  createBorderBodies(rects) {
    if (!rects || rects.length === 0) {
      return;
    }

    for (const rect of rects) {
      const shape = this.scene.add.rectangle(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2,
        rect.width,
        rect.height,
        0x000000,
        0
      );
      shape.setDepth(0);
      shape.setVisible(false);
      this.scene.matter.add.gameObject(shape, { isStatic: true });
      if (shape.body) {
        shape.body.label = 'border';
      }
      if (shape.setCollisionCategory) {
        shape.setCollisionCategory(this.collisionCategories.building);
      }
      if (shape.setCollidesWith) {
        shape.setCollidesWith([this.collisionCategories.actor]);
      }
      this.borderBodies.push(shape);
    }
  }

  rebuildNavigationGrid() {
    const mapWidth = this.mapData?.mapWidth ?? CONSTANTS.WORLD_WIDTH;
    const mapHeight = this.mapData?.mapHeight ?? CONSTANTS.WORLD_HEIGHT;
    const cellSize = this.mapData?.gridCellSize ?? CONSTANTS.MAP_GRID_CELL_SIZE;
    const nav = buildWalkableGrid(
      mapWidth,
      mapHeight,
      cellSize,
      this.movementBlockers
    );
    this.navGrid = { ...nav, cellSize };
    this.humanDistanceGrid = null;
    this.humanDistanceMax = 0;
    this.zombieDensityGrid = null;    
    this.zombieDensityGridMax = 0;
    if (this.heatmapVisible) {
      this.renderHeatmap();
    }
  }

  updateZombieDensityGrid(zombies) {
    if (!this.navGrid) {
      this.rebuildNavigationGrid();
    }
    const navGrid = this.navGrid;
    if (!navGrid) {
      return;
    }

    const { grid, cols, rows, cellSize } = navGrid;
    const heats = Array.from({ length: rows }, () => Array(cols).fill(0));
    const queue = [];

    let max = 0;
    for (const zombie of zombies) {
      if (!zombie || !zombie.isAlive) {
        continue;
      }
      const cell = this.getNavCell(zombie.x, zombie.y, cellSize, rows, cols);
      if (!cell) {
        continue;
      }
      const { row, col } = cell;
      if (!grid[row][col]) {
        continue;
      }
      if (heats[row][col] === 0) {
        queue.push([row, col]);
      }
      heats[row][col] += 1.0;
      max = Math.max(max, heats[row][col]);
    }

    let index = 0;
    while (index < queue.length) {
      const [row, col] = queue[index];
      index += 1;
      const baseHeat = heats[row][col] * 0.95;
      const neighbors = [
        [row - 1, col],
        [row + 1, col],
        [row, col - 1],
        [row, col + 1],
        [row - 1, col - 1],
        [row - 1, col + 1],
        [row + 1, col - 1],
        [row + 1, col + 1]
      ];

      for (const [nr, nc] of neighbors) {
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) {
          continue;
        }        
        if (!grid[nr][nc]) {
          continue;
        }
        if (heats[nr][nc] < baseHeat) {
          heats[nr][nc] = baseHeat;
          queue.push([nr, nc]);
        }
      }
    }

    this.zombieDensityGrid = heats;
    this.zombieDensityGridMax = max;

    if (this.heatmapVisible) {
      this.renderHeatmap();
    } 
  }

  updateHumanDistanceGrid(humans, inputs) {
    if (!this.navGrid) {
      this.rebuildNavigationGrid();
    }
    const navGrid = this.navGrid;
    if (!navGrid) {
      return;
    }

    const { grid, cols, rows, cellSize } = navGrid;
    const distances = Array.from({ length: rows }, () => Array(cols).fill(-1));
    const queue = [];

    const cell = this.getNavCell(inputs.mouseX, inputs.mouseY, cellSize, rows, cols);
    if (cell) {
      const {row, col} = cell;
      distances[row][col] = 0;
      queue.push([row, col]);
    }

    // for (const human of humans) {
    //   if (!human || !human.isAlive) {
    //     continue;
    //   }
    //   const cell = this.getNavCell(human.x, human.y, cellSize, rows, cols);
    //   if (!cell) {
    //     continue;
    //   }
    //   const { row, col } = cell;
    //   if (!grid[row][col]) {
    //     continue;
    //   }
    //   if (distances[row][col] >= 0) {
    //     continue;
    //   }
    //   distances[row][col] = 5;
    //   queue.push([row, col]);
    // }

    let maxDistance = 0;
    let index = 0;
    while (index < queue.length) {
      const [row, col] = queue[index];
      index += 1;
      const baseDistance = distances[row][col];
      const neighbors = [
        [row - 1, col],
        [row + 1, col],
        [row, col - 1],
        [row, col + 1],
        [row - 1, col - 1],
        [row - 1, col + 1],
        [row + 1, col - 1],
        [row + 1, col + 1]
      ];

      for (const [nr, nc] of neighbors) {
        if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) {
          continue;
        }
        if ((grid[row][col] && !grid[nr][nc]) || (distances[nr][nc] >= 0 && distances[nr][nc] <= baseDistance + 1)) {
          continue;
        }
        distances[nr][nc] = baseDistance + 1;
        maxDistance = Math.max(maxDistance, distances[nr][nc]);
        queue.push([nr, nc]);
      }
    }

    this.humanDistanceGrid = distances;
    this.humanDistanceMax = maxDistance;

    if (this.heatmapVisible) {
      this.renderHeatmap();
    }
  }

  getNavigationGrid() {
    return this.navGrid;
  }

  getHumanDistanceGrid() {
    return this.humanDistanceGrid;
  }

  getZombieDensityGrid() {
    return this.zombieDensityGrid;
  }

  getNavCell(x, y, cellSize, rows, cols) {
    const size = cellSize ?? this.navGrid?.cellSize ?? CONSTANTS.MAP_GRID_CELL_SIZE;
    const row = Math.floor(y / size);
    const col = Math.floor(x / size);
    const maxRows = rows ?? this.navGrid?.rows ?? 0;
    const maxCols = cols ?? this.navGrid?.cols ?? 0;

    if (row < 0 || col < 0 || row >= maxRows || col >= maxCols) {
      return null;
    }

    return { row, col };
  }

  getHumanDistanceAtCell(row, col) {
    const grid = this.humanDistanceGrid;
    if (!grid || row < 0 || col < 0 || row >= grid.length || col >= grid[0].length) {
      return -1;
    }

    return grid[row][col];
  }

  getZombieDensityAtCell(row, col) {
    const grid = this.zombieDensityGrid;
    if (!grid || row < 0 || col < 0 || row >= grid.length || col >= grid[0].length) {
      return -1;
    }

    return grid[row][col];
  }

  getCellFallbackAngle(row, col) {
    const hash = hashGridCell(col, row);
    const normalized = (hash % 360) / 360;
    return normalized * TWO_PI;
  }

  setHeatmapVisible(visible) {
    this.heatmapVisible = Boolean(visible);
    if (this.heatmapGraphics) {
      this.heatmapGraphics.setVisible(this.heatmapVisible);
      if (!this.heatmapVisible) {
        this.heatmapGraphics.clear();
      }
    }

    if (this.heatmapVisible) {
      this.renderHeatmap();
    }
  }

  renderHeatmap() {
    if (!this.heatmapGraphics || !this.navGrid) {
      return;
    }

    const distanceGrid = this.humanDistanceGrid;
    if (!distanceGrid) {
      return;
    }

    const { grid, rows, cols, cellSize } = this.navGrid;
    const maxDistance = this.humanDistanceMax;

    this.heatmapGraphics.clear();

    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const x = col * cellSize;
        const y = row * cellSize;

        if (!grid[row][col]) {
          this.heatmapGraphics.fillStyle(HEATMAP_BLOCKED_COLOR, HEATMAP_BLOCKED_ALPHA);
          this.heatmapGraphics.fillRect(x, y, cellSize, cellSize);
          continue;
        }

        const distance = distanceGrid[row][col];
        if (distance < 0) {
          this.heatmapGraphics.fillStyle(0x000000, HEATMAP_EMPTY_ALPHA);
          this.heatmapGraphics.fillRect(x, y, cellSize, cellSize);
          continue;
        }

        const t = clamp01(maxDistance > 0 ? distance / maxDistance : 0);
        const r = Math.round(255 * (1 - t));
        const g = Math.round(255 * t);
        const color = (r << 16) | (g << 8);
        this.heatmapGraphics.fillStyle(color, HEATMAP_ALPHA);
        this.heatmapGraphics.fillRect(x, y, cellSize, cellSize);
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

  getSegmentImpactPoint(x1, y1, x2, y2) {
    if (!this.buildings || this.buildings.length === 0) {
      return null;
    }

    let closestFraction = null;
    const dx = x2 - x1;
    const dy = y2 - y1;

    for (const rect of this.buildings) {
      if (!rect?.blocksLOS) {
        continue;
      }

      const fraction = getSegmentAabbIntersectionFraction(x1, y1, x2, y2, rect);
      if (fraction == null) {
        continue;
      }

      if (closestFraction === null || fraction < closestFraction) {
        closestFraction = fraction;
      }
    }

    if (closestFraction === null) {
      return null;
    }

    return {
      x: x1 + dx * closestFraction,
      y: y1 + dy * closestFraction,
      fraction: closestFraction,
    };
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
