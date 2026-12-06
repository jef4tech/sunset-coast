import type { Box3 } from 'three';

type Point = { x: number; z: number };
type VehiclePose = Point & { heading: number };
type GroundCheck = (x: number, z: number) => boolean;

const HOME: VehiclePose = { x: 20.575, z: -16.4, heading: Math.PI };
const HALF_WIDTH = 0.95;
const HALF_LENGTH = 2.07;
const ENTRY_REACH = 1.15;
const EXIT_CLEARANCE = 0.61;
const STOP_THRESHOLD = 0.42;
const FORWARD_LIMIT = 13;
const REVERSE_LIMIT = 4.2;
const STEP = 1 / 120;

function localPoint(pose: VehiclePose, x: number, z: number): Point {
  const sin = Math.sin(pose.heading);
  const cos = Math.cos(pose.heading);
  return { x: pose.x + x * cos + z * sin, z: pose.z - x * sin + z * cos };
}

function hasClearance(pose: VehiclePose, isOnLand: GroundCheck, solids: readonly Box3[], onContact?: (box: Box3) => void) {
  const sin = Math.sin(pose.heading);
  const cos = Math.cos(pose.heading);
  const c = Math.abs(cos);
  const s = Math.abs(sin);
  const extentX = HALF_WIDTH * c + HALF_LENGTH * s;
  const extentZ = HALF_WIDTH * s + HALF_LENGTH * c;
  // The inland drivable ground is rectangular, so these extremes bound every corner.
  if (!isOnLand(pose.x - extentX, pose.z - extentZ)
    || !isOnLand(pose.x + extentX, pose.z + extentZ)) return false;
  return solids.every((solidsBox) => {
    const { min, max } = solidsBox;
    const dx = (min.x + max.x) / 2 - pose.x;
    const dz = (min.z + max.z) / 2 - pose.z;
    const w = (max.x - min.x) / 2;
    const l = (max.z - min.z) / 2;
    // Separating axes of the building box and the rotated vehicle footprint.
    const separated = Math.abs(dx) >= w + extentX
      || Math.abs(dz) >= l + extentZ
      || Math.abs(dx * cos - dz * sin) >= HALF_WIDTH + w * c + l * s
      || Math.abs(dx * sin + dz * cos) >= HALF_LENGTH + w * s + l * c;
    if (!separated) onContact?.(solidsBox);
    return separated;
  });
}

function separation(pose: VehiclePose, x: number, z: number) {
  const dx = x - pose.x;
  const dz = z - pose.z;
  const sin = Math.sin(pose.heading);
  const cos = Math.cos(pose.heading);
  return Math.hypot(
    Math.max(0, Math.abs(dx * cos - dz * sin) - HALF_WIDTH),
    Math.max(0, Math.abs(dx * sin + dz * cos) - HALF_LENGTH),
  );
}

export function createVehicle(isOnLand: GroundCheck, solids: readonly Box3[], home = HOME) {
  const pose = { ...home };
  let occupied = false;
  let speed = 0;
  let wheelTravel = 0;
  let remaining = 0;

  function canEnter(x: number, z: number) {
    return !occupied && separation(pose, x, z) <= ENTRY_REACH;
  }

  function enter(x: number, z: number) {
    if (!canEnter(x, z)) return false;
    occupied = true;
    return true;
  }

  function exit(canStand: GroundCheck) {
    if (!occupied) return { kind: 'empty' } as const;
    if (Math.abs(speed) > STOP_THRESHOLD) return { kind: 'moving' } as const;
    const door = HALF_WIDTH + EXIT_CLEARANCE;
    const bumper = HALF_LENGTH + EXIT_CLEARANCE;
    const choices = [
      [-door, -0.35], [door, -0.35],
      [-door, 0.95], [door, 0.95],
      [0, bumper], [0, -bumper],
    ];
    for (const [x, z] of choices) {
      const point = localPoint(pose, x, z);
      const edge = localPoint(pose,
        Math.max(-HALF_WIDTH, Math.min(HALF_WIDTH, x)),
        Math.max(-HALF_LENGTH, Math.min(HALF_LENGTH, z)));
      // Check the path from the door or bumper as well as the standing position.
      if (!canStand(edge.x, edge.z) || !canStand((edge.x + point.x) / 2, (edge.z + point.z) / 2)
        || !canStand(point.x, point.z)) continue;
      occupied = false;
      speed = 0;
      remaining = 0;
      return { kind: 'exited', point } as const;
    }
    return { kind: 'blocked' } as const;
  }

  function advance(elapsed: number, throttle: number, steer: number, impact?: (box: Box3, speed: number) => void) {
    if (!occupied) return;
    remaining += elapsed;
    while (remaining >= STEP) {
      remaining -= STEP;
      if (!throttle) {
        speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - 4.6 * STEP);
      } else if (speed * throttle < 0) {
        speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - 11 * STEP);
      } else {
        const limit = throttle > 0 ? FORWARD_LIMIT : REVERSE_LIMIT;
        speed = throttle * Math.min(limit, Math.abs(speed) + (throttle > 0 ? 5.8 : 4.4) * STEP);
      }
      if (speed === 0) continue;
      const grip = Math.min(Math.abs(speed) / 2.3, 1) * (1 - 0.36 * Math.abs(speed) / FORWARD_LIMIT);
      const turn = -steer * Math.sign(speed) * grip * 1.95 * STEP;
      const midHeading = pose.heading + turn / 2;
      const next = {
        x: pose.x - Math.sin(midHeading) * speed * STEP,
        z: pose.z - Math.cos(midHeading) * speed * STEP,
        heading: pose.heading + turn,
      };
      if (hasClearance(next, isOnLand, solids, box => impact?.(box, Math.abs(speed)))) {
        Object.assign(pose, next);
        wheelTravel += speed * STEP;
      } else {
        speed = 0;
      }
    }
  }

  function reset(location = home) {
    Object.assign(pose, location);
    occupied = false;
    speed = 0;
    wheelTravel = 0;
    remaining = 0;
  }

  return {
    pose: pose as Readonly<VehiclePose>,
    get occupied() { return occupied; },
    get wheelTravel() { return wheelTravel; },
    inReach(x: number, z: number) { return separation(pose, x, z) <= ENTRY_REACH; },
    advance, canEnter, enter, exit, reset,
    overlaps(x: number, z: number, radius: number) {
      return separation(pose, x, z) < radius;
    },
  };
}
