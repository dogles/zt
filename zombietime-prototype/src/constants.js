/**
 * Game Constants Configuration
 * All adjustable game values for ZOMBIETIME prototype
 */

export const CONSTANTS = {
  // Game world and rendering
  CANVAS_WIDTH: 800,
  CANVAS_HEIGHT: 600,
  WORLD_WIDTH: 2000,
  WORLD_HEIGHT: 2000,
  PHYSICS_ENGINE: 'matter', // Using Matter.js for advanced collision and raycasting

  // Zombie mechanics
  ZOMBIE_SPEED: 100, // pixels/second
  ZOMBIE_RUN_SPEED_MULTIPLIER: 1.5,
  ZOMBIE_ROTATION_SPEED: 180, // degrees/second
  ZOMBIE_RUNNING_ROTATION_REDUCTION: 0.6, // rotation speed multiplier when running
  ZOMBIE_HEALTH_MAX: 100,
  ZOMBIE_HEALTH_DECAY: 1, // per second
  ZOMBIE_HEALTH_DECAY_DISABLED_DURING_BITE: true,
  ZOMBIE_SPRITE_SIZE: 64, // pixels

  // Bite mechanics
  BITE_DURATION: 0.5, // seconds
  BITE_DAMAGE_PER_SECOND: 20, // health reduction per second while biting
  BITE_RANGE: 20, // pixels

  // Rewind mechanics
  REWIND_SPEED_MULTIPLIER: 4,
  SNAPSHOT_INTERVAL: 0.1, // seconds between state snapshots

  // Fog of war
  FOG_VISIBILITY_RADIUS: 150, // pixels around each zombie
  FOG_PERSIST_ACROSS_REWIND: true,

  // Human mechanics
  HUMAN_ROTATION_SPEED: 180, // degrees/second
  HUMAN_PATROL_SPEED: 50, // pixels/second
  HUMAN_FLEE_SPEED: 80, // pixels/second (must be faster than ZOMBIE_SPEED)
  HUMAN_SPRITE_SIZE: 64, // pixels

  // Bullets and weapons
  BULLET_SPEED: 500, // pixels/second
  BULLET_TRAIL_FADE_DURATION: 0.5, // seconds
  BULLET_DAMAGE: 100,

  // Weapon cooldowns and reload
  MELEE_COOLDOWN: 0.5, // seconds
  MELEE_DAMAGE_RANGE: 30, // pixels
  MELEE_DAMAGE_ARC: 90, // degrees
  MELEE_DAMAGE: 100,

  POLICE_PISTOL_COOLDOWN: 0.2, // seconds
  POLICE_PISTOL_ROUNDS: 6,
  POLICE_PISTOL_RELOAD_TIME: 1.0, // seconds
  POLICE_PISTOL_SPREAD: 0.1, // radians of spread per bullet

  SWAT_SHOTGUN_COOLDOWN: 0.3, // seconds
  SWAT_SHOTGUN_ROUNDS: 2,
  SWAT_SHOTGUN_RELOAD_TIME: 2.0, // seconds
  SWAT_SHOTGUN_PELLETS_PER_SHOT: 4,
  SWAT_SHOTGUN_SPREAD: 0.2, // radians of spread cone

  SPEC_OPS_RIFLE_COOLDOWN: 0.1, // seconds
  SPEC_OPS_RIFLE_ROUNDS: 20,
  SPEC_OPS_RIFLE_RELOAD_TIME: 3.0, // seconds
  SPEC_OPS_RIFLE_SPREAD: 0.05, // radians of spread per bullet

  // AI Detection Radii
  CIVILIAN_FLEE_DETECTION_RADIUS: 150, // pixels
  MILITIA_DETECT_RADIUS: 200, // pixels
  POLICE_DETECT_RADIUS: 250, // pixels
  SWAT_DETECT_RADIUS: 250, // pixels
  SPEC_OPS_DETECT_RADIUS: 300, // pixels
  BOMBER_DETECT_RADIUS: 200, // pixels

  // Molotov mechanics
  MOLOTOV_FLIGHT_TIME: 0.5, // seconds to reach target
  MOLOTOV_FIRE_DURATION: 5.0, // seconds fire persists
  MOLOTOV_DAMAGE_RADIUS: 80, // pixels
  MOLOTOV_DAMAGE_PER_SECOND: 30, // health reduction in fire

  // Map generation
  MAP_BUILDING_COUNT: 8,
  MAP_OBSTACLE_COUNT: 12,
  MAP_MIN_BUILDING_SIZE: 50,
  MAP_MAX_BUILDING_SIZE: 120,

  // Procedural spawning
  HUMAN_SPAWN_COUNT: 10,
  CORPSE_DESPAWN_TIME: 30, // seconds before despawning if not reanimated

  // Game state
  WIN_CONDITION_ALL_HUMANS_INFECTED: true,
  LOSS_CONDITION_NO_CORPSES_AND_HUMANS_REMAIN: true,
};

export default CONSTANTS;
