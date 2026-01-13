/**
 * Game Constants Configuration
 * All adjustable game values for ZOMBIETIME prototype
 */

const FIXED_STEP_HZ = 60;
const FIXED_STEP_SECONDS = 1 / FIXED_STEP_HZ;
const MATTER_BASE_DELTA = 1000 / FIXED_STEP_HZ;

export const CONSTANTS = {
  // Game world and rendering
  CANVAS_WIDTH: 1920,
  CANVAS_HEIGHT: 1080,
  WORLD_WIDTH: 3840,
  WORLD_HEIGHT: 7680,
  PHYSICS_ENGINE: 'matter', // Using Matter.js for advanced collision and raycasting
  MATTER_BASE_DELTA,
  MATTER_VELOCITY_SCALE: FIXED_STEP_SECONDS, // Convert px/sec to distance per fixed step
  ENTITY_RENDER_DEPTH_LIVING: 2,
  ENTITY_RENDER_DEPTH_CORPSE: 1,

  // Fixed-step simulation
  FIXED_STEP_HZ,
  FIXED_STEP_SECONDS,
  MAX_SIM_STEPS_PER_FRAME: 5,
  SNAPSHOT_INTERVAL_STEPS: 3, // 0.1s at 30hz

  // Zombie mechanics
  ZOMBIE_SPEED: 500, // pixels/second
  ZOMBIE_RUN_SPEED_MULTIPLIER: 2.0,
  ZOMBIE_RUN_COOLDOWN: 0.5, // seconds between run actions
  ZOMBIE_RUN_DURATION: 0.75, // seconds before deceleration starts (includes accel + sustain)
  ZOMBIE_RUN_ACCELERATION: 1500, // pixels/second^2 toward run speed
  ZOMBIE_RUN_DECELERATION: 1000, // pixels/second^2 toward walk speed
  ZOMBIE_ROTATION_SPEED: 360, // degrees/second
  ZOMBIE_RUNNING_ROTATION_REDUCTION: 0.2, // rotation speed multiplier during run bursts
  ZOMBIE_HEALTH_MAX: 100,
  ZOMBIE_HEALTH_DECAY: 1, // per second
  ZOMBIE_HEALTH_DECAY_DISABLED_DURING_BITE: true,
  ZOMBIE_SPRITE_SIZE: 64, // pixels
  ZOMBIE_COLLISION_RADIUS: 32, // pixels
  ZOMBIE_AI_RUN_TRIGGER_RANGE: 512, // pixels

  // Bite mechanics
  BITE_DURATION: 0.66, // seconds
  BITE_DAMAGE_PER_SECOND: 100, // health reduction per second while biting
  BITE_RANGE: 0, // pixels

  // Rewind mechanics
  PLAYER_ZOMBIE_RESPAWN_DELAY : 1, // seconds to increase simulation after each respawn
  REWIND_SPEED_MULTIPLIER: 1,
  REWIND_TRANSITION_DURATION_SECONDS: 1,
  REWIND_CORPSE_SELECTION: 'oldest', // 'oldest', 'newest', 'closest'
  REWIND_USE_CORPSE_TIMESTAMP: true,
  // REWIND_MAX_DURATION_SECONDS: 5,
  SNAPSHOT_INTERVAL: 1, // seconds between state snapshots
  REWIND_TARGET_OFFSET: 0.25, // seconds after corpse creation to rewind to
  CHEAT_REWIND_RATE: 4, // seconds rewound per second while holding the key
  REPLAY_ANGLE_EPS: 0.03, // radians threshold for recording new replay input
  REPLAY_BITE_TOLERANCE: 5, // pixels of replay leniency for bite range checks

  // Fog of war
  FOG_VISIBILITY_RADIUS: 512, // pixels around each zombie
  FOG_PERSIST_ACROSS_REWIND: true,
  FOG_BLUR_STEPS: 8,
  FOG_BLUR_MAX_ALPHA: 0.45,
  FOG_BLUR_FALLOFF_POWER: 2.8,
  FOG_BLUR_CORE_ALPHA: 0.1,
  FOG_BLUR_CORE_RATIO: 0.2,

  // Human mechanics
  HUMAN_ROTATION_SPEED: 270, // degrees/second
  HUMAN_PATROL_SPEED: 300, // pixels/second
  HUMAN_FLEE_SPEED: 480, // pixels/second (must be faster than ZOMBIE_SPEED)
  HUMAN_FLEE_COOLDOWN_SECONDS: 0.3, // delay before switching flee -> idle
  HUMAN_SPRITE_SIZE: 64, // pixels
  HUMAN_COLLISION_RADIUS: 32, // pixels
  HUMAN_RANGED_AIM_TOLERANCE_DEGREES: 5, // degrees to target before firing
  HUMAN_RELOAD_TINT: 0x999999, // tint while reloading

  // Bullets and weapons
  BULLET_SPEED: 1000, // pixels/second
  BULLET_TRAIL_FADE_DURATION: 0.3, // seconds
  BULLET_DAMAGE: 100,

  // Weapon cooldowns and reload
  MELEE_COOLDOWN: 0.5, // seconds
  MELEE_DAMAGE_RANGE: 30, // pixels
  MELEE_DAMAGE_ARC: 90, // degrees
  MELEE_DAMAGE: 100,

  POLICE_PISTOL_COOLDOWN: 0.4, // seconds
  POLICE_PISTOL_ROUNDS: 6,
  POLICE_PISTOL_RELOAD_TIME: 2.0, // seconds
  POLICE_PISTOL_SPREAD: 0.5, // radians of spread per bullet

  SWAT_SHOTGUN_COOLDOWN: 0.5, // seconds
  SWAT_SHOTGUN_ROUNDS: 2,
  SWAT_SHOTGUN_RELOAD_TIME: 3.0, // seconds
  SWAT_SHOTGUN_PELLETS_PER_SHOT: 6,
  SWAT_SHOTGUN_SPREAD: 0.4, // radians of spread cone

  SPEC_OPS_RIFLE_COOLDOWN: 0.1, // seconds
  SPEC_OPS_RIFLE_ROUNDS: 20,
  SPEC_OPS_RIFLE_RELOAD_TIME: 3.0, // seconds
  SPEC_OPS_RIFLE_SPREAD: 0.05, // radians of spread per bullet

  // AI Detection Radii
  CIVILIAN_FLEE_DETECTION_RADIUS: 200, // pixels
  MILITIA_DETECT_RADIUS: 500, // pixels
  POLICE_DETECT_RADIUS: 500, // pixels
  SWAT_DETECT_RADIUS: 500, // pixels
  SPEC_OPS_DETECT_RADIUS: 500, // pixels
  BOMBER_DETECT_RADIUS: 500, // pixels

  // Molotov mechanics
  MOLOTOV_FLIGHT_TIME: 0.5, // seconds to reach target
  MOLOTOV_FIRE_DURATION: 5.0, // seconds fire persists
  MOLOTOV_DAMAGE_RADIUS: 80, // pixels
  MOLOTOV_DAMAGE_PER_SECOND: 30, // health reduction in fire

  // Map generation
  MAP_SEED: 'graveyard-001',
  MAP_BUILDING_COUNT: 40,
  MAP_OBSTACLE_COUNT: 50,
  MAP_MIN_BUILDING_SIZE: 256,
  MAP_MAX_BUILDING_SIZE: 1024,
  MAP_BUILDING_MIN_SPACING: 64,
  MAP_OBSTACLE_MIN_SIZE: 64,
  MAP_OBSTACLE_MAX_SIZE: 64,
  MAP_OBSTACLE_MIN_SPACING: 80,
  MAP_GRID_CELL_SIZE: 64,
  MAP_BORDER_SIZE: 64,
  MAP_GRAVEYARD_WIDTH: 260,
  MAP_GRAVEYARD_HEIGHT: 200,
  MAP_GRAVEYARD_MARGIN: 80,
  MAP_REACHABLE_AREA_MIN_RATIO: 0.55,
  MAP_MAX_PLACEMENT_ATTEMPTS: 1000,
  MAP_MAX_PLACEMENT_RESTARTS: 100,
  MAP_HUMAN_MIN_SPACING: 96,
  MAP_CLUSTER_SCATTER_RADIUS: 80,
  MAP_PATROL_WAYPOINT_MIN: 3,
  MAP_PATROL_WAYPOINT_MAX: 6,
  MAP_PATROL_MIN_ROUTE_SPACING: 128,
  MAP_PATROL_MAX_ATTEMPTS: 12,
  MAP_HUMAN_WEIGHTS: {
    civilian: 0.5,
    police: 0.2,
    swat: 0.1,
    'spec-ops': 0.08,
    militia: 0.08,
    bomber: 0.04,
  },
  MAP_DISTANCE_BANDS: [
    {
      minDistanceRatio: 0,
      maxDistanceRatio: 0.35,
      weightMultipliers: {
        civilian: 1.4,
        police: 0,
        swat: 0.0,
        'spec-ops': 0.0,
        militia: 0.0,
        bomber: 0.0,
      },
    },
    {
      minDistanceRatio: 0.35,
      maxDistanceRatio: 0.7,
      weightMultipliers: {
        civilian: 0.5,
        police: 2.0,
        swat: 0.0,
        'spec-ops': 0.0,
        militia: 0.0,
        bomber: 0.8,
      },
    },
    {
      minDistanceRatio: 0.7,
      maxDistanceRatio: 1,
      weightMultipliers: {
        civilian: 0.3,
        police: 2.0,
        swat: 0.0,
        'spec-ops': 0.0,
        militia: 2.0,
        bomber: 1.0,
      },
    },
  ],
  MAP_HUMAN_CLUSTERS: [
    { types: ['civilian'], sizeRange: [2, 5], behavior: 'stationary', weight: 0.5 },
    { types: ['civilian'], sizeRange: [1, 2], behavior: 'patrol', weight: 0.3 },
    { types: ['police'], sizeRange: [1, 1], behavior: 'stationary', weight: 0.1 },
    { types: ['police', 'swat'], sizeRange: [2, 3], behavior: 'patrol', weight: 0.1 },
  ],

  // Procedural spawning
  HUMAN_SPAWN_COUNT: 150,
  CORPSE_DESPAWN_TIME: 30, // seconds before despawning if not reanimated

  // Game state
  WIN_CONDITION_ALL_HUMANS_INFECTED: true,
  LOSS_CONDITION_NO_CORPSES_AND_HUMANS_REMAIN: true,
};

export default CONSTANTS;
