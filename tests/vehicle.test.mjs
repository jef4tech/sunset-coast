import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Vector3 } from 'three';
import { createVehicle } from '../src/vehicle.ts';

const land = (x, z) => Math.abs(x) <= 62 && z >= -25 && z <= 48;
const box = (left, far, right, near) => new Box3(
  new Vector3(left, 0, far), new Vector3(right, 8, near),
);
const sit = vehicle => vehicle.enter(vehicle.pose.x, vehicle.pose.z + 2.4);

function advance(vehicle, frames, throttle, steer = 0, elapsed = 0.05) {
  for (let i = 0; i < frames; i++) vehicle.advance(elapsed, throttle, steer);
}

test('the nearby driver owns the single seat until a successful exit or reset', () => {
  const vehicle = createVehicle(land, []);
  const home = { ...vehicle.pose };
  assert.equal(vehicle.enter(0, 5), false);
  assert.equal(sit(vehicle), true);
  assert.equal(sit(vehicle), false);
  advance(vehicle, 12, 1);
  assert.equal(vehicle.exit(land).kind, 'moving');
  assert.equal(vehicle.occupied, true);
  vehicle.reset();
  assert.deepEqual(vehicle.pose, home);
  assert.equal(vehicle.occupied, false);
  assert.equal(sit(vehicle), true);
});

test('exit uses the other door when the preferred side is next to a wall', () => {
  const wall = box(21.65, -20, 25, -13);
  const vehicle = createVehicle(land, [wall]);
  const clear = (x, z) => land(x, z) && !(x > 21.31 && x < 25.34 && z > -20.34 && z < -12.66);
  assert.equal(sit(vehicle), true);
  const result = vehicle.exit(clear);
  assert.equal(result.kind, 'exited');
  assert.ok(result.point.x < vehicle.pose.x);
  assert.equal(vehicle.overlaps(result.point.x, result.point.z, 0.34), false);
  assert.equal(vehicle.exit(clear).kind, 'empty');
  assert.equal(vehicle.enter(result.point.x, result.point.z), true);
});

test('an obstructed exit preserves the seat and standing checks cover the door path', () => {
  const vehicle = createVehicle(land, []);
  const home = { ...vehicle.pose };
  assert.equal(sit(vehicle), true);
  const candidates = [];
  const result = vehicle.exit((x, z) => {
    candidates.push({ x, z });
    // Standing room beyond the car does not make an obstructed door path safe.
    return !vehicle.overlaps(x, z, 0.05);
  });
  assert.equal(candidates.length, 6);
  assert.equal(result.kind, 'blocked');
  assert.equal(vehicle.occupied, true);
  assert.deepEqual(vehicle.pose, home);
  assert.equal(vehicle.exit(land).kind, 'exited');
});

test('building and shoreline stop the full footprint', () => {
  const vehicle = createVehicle(land, [box(18, -6, 24, 3)]);
  assert.equal(sit(vehicle), true);
  advance(vehicle, 150, 1);
  assert.ok(vehicle.pose.z > -8.2 && vehicle.pose.z <= -8.07);
  advance(vehicle, 150, -1);
  assert.ok(vehicle.pose.z >= -22.93 && vehicle.pose.z < -22.85);
});

test('fixed steps keep motion consistent across different frame intervals', () => {
  const a = createVehicle(land, []);
  const b = createVehicle(land, []);
  sit(a);
  sit(b);
  advance(a, 40, 1, 0, 0.05);
  advance(b, 120, 1, 0, 1 / 60);
  assert.ok(Math.abs(a.pose.z - b.pose.z) <= 0.1);
  assert.ok(Math.abs(a.wheelTravel - b.wheelTravel) <= 0.1);
});
