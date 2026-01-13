import { CONSTANTS } from '../constants.js';
import Entity from '../entities/Entity.js';
import Bullet from '../entities/Bullet.js';

export class Weapon {
	constructor({ type, owner, damage, cooldown, engagementRange = Infinity }) {
		this.type = type;
		this.owner = owner;
		this.engagementRange = engagementRange;
		this.damage = damage;
		this.cooldown = cooldown;
		this.cooldownRemaining = 0;
	}

	update(deltaTime) {
		this.cooldownRemaining = Math.max(0, this.cooldownRemaining - deltaTime);
	}

	ready() {
		return this.cooldownRemaining <= 0;
	}

	shouldFreezeOwnerMovement() {
		return false;
	}

	fire() {
		this.cooldownRemaining = this.cooldown;

		this.owner.velocityX = 0;
		this.owner.velocityY = 0;
		if (this.owner.usesPhysics) {
			this.owner.bodySprite.setVelocity(0, 0);
		}
	}

	canEngage(target) {
		if (!target.isAlive) {
			return false;
		}

		if (this.engagementRange < Infinity) {
			const dx = target.x - this.owner.x;
			const dy = target.y - this.owner.y;
			const distance = Math.hypot(dx, dy);
			if (distance > this.engagementRange) {
				return false;
			}
		}
		return true;
	}

	shouldFireAt(target) {
		if (!this.canEngage(target)) {
			//console.log('cannot engage');
			return false;
		}

		const dx = target.x - this.owner.x;
		const dy = target.y - this.owner.y;
		const targetAngle = Math.atan2(dy, dx);

		const aimDiffRadians = Math.atan2(
			Math.sin(targetAngle - this.owner.rotation),
			Math.cos(targetAngle - this.owner.rotation)
		);
		const aimDiffDegrees = Math.abs((aimDiffRadians * 180) / Math.PI);
		const aimTolerance = CONSTANTS.HUMAN_RANGED_AIM_TOLERANCE_DEGREES ?? 5;

		if (aimDiffDegrees >= aimTolerance) {
			//console.log('angle offset');
			return false;
		}
		
		const startX = this.owner.x;
		const startY = this.owner.y;
		const endX = target.x;
		const endY = target.y;

		const buildingImpact = this.owner.scene.mapManager?.getSegmentImpactPoint(
			startX,
			startY,
			endX,
			endY
		);
		if (buildingImpact && buildingImpact.fraction < 1) {
			//console.log('building impact');
			return false;
		}

		const humanBlock = this.owner.scene.entityManager.findFirstHumanBlocker(
			this.owner,
			startX,
			startY,
			endX,
			endY
		);
		if (humanBlock) {
			//console.log('human blocker');
			return false;
		}

		return true;
	}

	isReloading() { return false; }

	writeState(state) {
		state.cooldownRemaining = this.cooldownRemaining;
	}

	readState(state) {
		this.cooldownRemaining = state.cooldownRemaining;
	}
}

export class MeleeWeapon extends Weapon {
	constructor({ owner, cooldown, damage, range, arc }) {
		super({ type: 'melee', owner, damage, cooldown, engagementRange: range });
		this.arc = arc;
	}

	shouldFireAt(target) {
		const dx = target.x - this.owner.x;
		const dy = target.y - this.owner.y;
		const distance = Math.hypot(dx, dy);
		if (distance > this.engagementRange) {
			return false;
		}
		return super.shouldFireAt(target);
	}

	shouldFreezeOwnerMovement() {
		return !this.ready();
	}

	fire() {
		super.fire();

		const entityManager = this.owner.scene.entityManager;
		const targets = [...entityManager.zombies, ...entityManager.humans];

		for (const target of targets) {
			if (target === this.owner) {
				continue;
			}

			const dx = target.x - this.owner.x;
			const dy = target.y - this.owner.y;
			const distance = Math.hypot(dx, dy);
			if (distance > this.engagementRange) {
				continue;
			}

			const targetAngle = Math.atan2(dy, dx);
			const arcRadians = (this.arc * Math.PI) / 180;
			const angleDiff = Math.atan2(
				Math.sin(targetAngle - this.owner.rotation),
				Math.cos(targetAngle - this.owner.rotation)
			);
			if (Math.abs(angleDiff) > arcRadians / 2) {
				continue;
			}
			target.takeDamage(this.damage, this);
		}
	}
}

export class RangedWeapon extends Weapon {
	constructor({ owner, cooldown, reloadTime, rounds, spread, pellets = 1, damage }) {
		super({ type: 'ranged', owner, damage, cooldown });
		this.reloadTime = reloadTime;
		this.rounds = rounds;
		this.spread = spread;
		this.pellets = pellets;
		this.damage = damage;
		this.cooldownRemaining = 0;
		this.reloadRemaining = 0;
		this.pendingReload = false;
		this.roundsRemaining = rounds;
	}

	update(deltaTime) {
		super.update(deltaTime);
		if (!this.isReloading() && this.pendingReload && this.cooldownRemaining === 0) {
			this.pendingReload = false;
			if (this.reloadTime > 0) {
				this.reloadRemaining = this.reloadTime;
			} else {
				this.roundsRemaining = this.rounds;
			}
		}

		if (this.reloadRemaining > 0) {
			this.reloadRemaining = Math.max(0, this.reloadRemaining - deltaTime);
			if (this.reloadRemaining === 0) {
				this.roundsRemaining = this.rounds;
			}
		}
	}

	shouldFreezeOwnerMovement() {
		return this.isReloading();
	}

	isReloading() {
		return this.reloadRemaining > 0;
	}

	ready() {
		console.log('ready', this.cooldownRemaining, this.isReloading(), this.roundsRemaining);
		return super.ready() && !this.isReloading() && this.roundsRemaining > 0;
	}

	fire() {
		super.fire();

		const baseAngle = this.owner.rotation;
		const pellets = this.pellets || 1;

		for (let i = 0; i < pellets; i += 1) {
			const spread = (this.owner.getRandom() * 2 - 1) * this.spread;
			const angle = baseAngle + spread;
			this.spawnBullet(angle, CONSTANTS.BULLET_SPEED, this.damage);
		}

		this.roundsRemaining -= 1;
		if (this.roundsRemaining === 0) {
			this.pendingReload = true;
		}
	}

	spawnBullet(angle, speed, damage, kind = 'bullet') {
		const vx = Math.cos(angle) * speed;
		const vy = Math.sin(angle) * speed;
		const bullet = new Bullet(this.owner.scene, this.owner.x, this.owner.y, vx, vy, damage, {
			owner: this.owner,
			kind,
		});
		this.owner.scene.entityManager.addBullet(bullet);
	}

	writeState(state) {
		super.writeState(state);
		state.reloadRemaining = this.reloadRemaining;
		state.pendingReload = this.pendingReload;
		state.roundsRemaining = this.roundsRemaining;
	}

	readState(state) {
		super.readState(state);
		this.reloadRemaining = state.reloadRemaining ?? this.reloadRemaining;
		this.pendingReload = state.pendingReload ?? this.pendingReload;
		this.roundsRemaining = state.roundsRemaining ?? this.roundsRemaining;
	}
}

export default Weapon;