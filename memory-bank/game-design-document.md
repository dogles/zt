# "ZOMBIETIME" GAME DESIGN DOC

## OVERVIEW 

The player takes the role of zombies infecting a city, starting from a single zombie. Time-rewinding mechanics allow you to create a horde of zombies out of your "ghost replays".

## GAME LOOP

* The player starts as a single ZOMBIE that emerges from the ground at a predefined location on the map.
* As a ZOMBIE, the player finds and bite HUMAN NPC's, which kills the HUMAN and leaves behind a CORPSE.
* Some HUMANS will attack ZOMBIES, potentially killing them.
* Once the player's ZOMBIE has died, the game simulation rewinds to 1 second after a CORPSE was created.
* The CORPSE that was created least-recently and has not yet been REANIMATED is automatically chosen.
* That CORPSE is REANIMATED, becoming a ZOMBIE that the player now controls.
* All ZOMBIES that were previously controlled by the player replay their prior actions on that timeline.
* If a ZOMBIE reaches the end of its replay without dying (because e.g. the HUMAN that previously killed them is already dead), they are then  simulated by simple a wander/attack AI.
* The ZOMBIE and HUMAN AIs are deterministic; given a simulation state X, absent any player involvement, the proceeding simulation state Y should always be the same.

The player's goal is to infect all HUMANs on the map. If HUMANS are still on the map and there are no CORPSES left to reanimate, the player loses.

## PLAY SPACE

* The game map is presented in a scrolling top-down 2D view.
* Procedurally-placed buildings and other objects serve as movement obstacles and line-of-sight blockers.
* HUMANS are placed in the world procedurally, some with procedural patrol routes.
* Fog-of-war is employed to limit the player's visibility.
	* Each ZOMBIE clears the fog in a radius around it.
	* The fog is NOT affected by time rewinding: i.e., an unobscured area remains unobscured even when time is rewound.
* Procedural generation details:
	* Map generation is seed-based and deterministic.
	* Buildings are rectangles that block movement and LOS.
	* Low-lying obstacles block movement but do not block LOS.
	* The initial ZOMBIE spawns in a dedicated "Graveyard" zone.
	* Humans spawn only in reachable areas (from the graveyard) and never inside buildings.
	* Human type distribution and clustering are driven by weighted configuration.
	* Difficulty increases with distance from the graveyard (more dangerous types farther out).

## ZOMBIE MECHANICS

* The camera is centered on the ZOMBIE the player is currently controlling.
* A ZOMBIE always moves forward, unless blocked by an obstacle.
* While controlled by the player, a ZOMBIE will rotate its heading toward the mouse cursor's location, at a fixed degrees/second rate.
* ZOMBIES are movement obstacles to each other.
* A mouse button press triggers a RUN burst: the ZOMBIE accelerates to run speed, rotates more slowly during the burst, then immediately decelerates back to normal speed. Burst duration is derived from the acceleration/deceleration rates, with a brief cooldown (~2s) between activations.
* When a ZOMBIE collides with a HUMAN, it will BITE.
	* The BITE sequence takes a moment of time (~0.5 seconds) to complete.
	* The ZOMBIE is immobile and cannot take any other actions while the BITE is performed.
	* A ZOMBIE can BITE a HUMAN that is in the middle of a BITE sequence.
		* Other ZOMBIES currently BITING the HUMAN restart their BITE sequence.		
	* Once all BITE sequences on a HUMAN have finished, the HUMAN becomes a CORPSE.
* A ZOMBIE has a limited number of hitpoints, dying once it reaches zero.	
* ZOMBIE hitpoints automatically decrease slowly over time, unless in the middle of a BITE sequence.
* Hitpoints are restored to full every time the ZOMBIE completes a BITE sequence.
* When the ZOMBIE the player is controlling dies, and there are still CORPSES available to reanimate, the REANIMATION sequence begins.
	* There is no player input during the REANIMATION.
	* During REANIMATION, the game simulation is rewound at ~4x speed to the point in time, 1 second after the CORPSE was created.
	* While the game simulation is rewound, the camera pans to center on the CORPSE.
	* The CORPSE becomes a ZOMBIE, now controlled by the PLAYER.

## HUMAN BEHAVIOR

* HUMANS are NPCs controlled by the game AI. Some are spawned as stationary, while others have predetermined PATROL routes, moving along the route at a fixed speed. 
* HUMANS can rotate their heading at a fixed rate (degrees/second).
* HUMANS can carry WEAPONS, which define their combat behavior.
	* Each WEAPON has a COOLDOWN stat, indicating the minimum delay between attacks.
	* MELEE weapons deal damage in an arc centered around the HUMAN's current heading, killing all ZOMBIES within a certain (small) distance that are within line of sight (LOS).
	* RANGED weapons fire BULLETs in a straight line.
		* Bullets travel at very high velocity, killing the first ZOMBIE or HUMAN it hits.
		* Bullets are blocked/destroyed by map obstacles.
		* Bullets leave a fading visual trail of their path.
		* Ranged weapons carry a certain number of ROUNDS, depending on the weapon.
		* Once all ROUNDS are depleted, the HUMAN will automatically RELOAD.
		* Reloading the weapon takes some duration, depending on the weapon.
		* While reloading, the HUMAN is immobile and cannot attack.

* There are a variety of HUMAN types that will be spanwed on the map.
	* CIVILIAN: Unarmed. Will flee zombies within line of sight (LOS) within a certain radius. 
		* ZOMBIES must RUN in order to catch up with a fleeing CIVILIAN.
	* BOMBER: Armed with a MOLOTOV. Will throw a single MOLOTOV at the location of the first ZOMBIE seen within LOS within a certain radius, then revert to CIVILIAN behavior.
		* The MOLOTOV will fly over other units and land at the destination.
		* Upon landing, the MOLOTOV will burst into a FIRE.
		* A FIRE will kill anything that collides with its radius. It lasts several seconds, then expires.
		* FIRES will also destroy any CORPSE they collide with, so they cannot be used for REANIMATION.
	* MILITIA: Armed with a melee AX. Will move toward zombies within LOS/radius and attack once in range.
	* POLICE: Carries a PISTOL. Will turn toward and fire bullets at the nearest ZOMBIE within a certain radius.
		* Small amount of randomized (deterministic) spread is applied to each bullet's trajectory.
		* The PISTOL carries 6 ROUNDS, with small COOLDOWN and a ~1 second RELOAD.
	* SWAT: Carries a double-barrel SHOTGUN. Will turn toward and fire bullets at the nearest ZOMBIE within a certain radius.
		* Each attack with the SHOTGUN fires several bullets with randomized (deterministic) spread within a cone.
		* The SHOTGUN carries 2 ROUNDS, with small COOLDOWN and a ~2 second RELOAD.
	* SPEC-OPS: Carries an automatic RIFLE. Will turn toward and fire bullets at the nearest ZOMBIE within a certain radius.
		* The RIFLE caries 20 rounds, with very low COOLDOWN and ~3 second RELOAD.
