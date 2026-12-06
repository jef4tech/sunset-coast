import { createVehicle } from '../src/vehicle.ts';
import { collisionBoxes, footprint, inside, isOnGround, isOnLand, MARKER, PARKING, PLAZA, SPAWN } from '../src/layout.ts';
import { randomUUID } from 'node:crypto';
import { createActivity, tuning } from './activity.mjs';

const neutral = { forward: 0, right: 0, turn: 0 };
const radius = 0.34;
const axis = (value) => value === 0 || value === -1 || value === 1;

export function createSession(options = {}) {
  const settings = { ...tuning, ...options };
  const activity = createActivity(settings);
  const marker = footprint(MARKER.x, MARKER.z, MARKER.width, MARKER.depth);
  let damaged = false, repairTime = 0, lastIncident = null;
  const identities = new Map();
  const solids = collisionBoxes();
  solids.push(marker);
  const drivingSolids = [...solids, footprint((PLAZA.left+PLAZA.right)/2,(PLAZA.far+PLAZA.near)/2,
    PLAZA.right-PLAZA.left, PLAZA.near-PLAZA.far)];
  const players = new Map();
  const cars = [20.575, 12.625].map((x, i) => ({
    id: 'Car ' + (i + 1),
    driver: null,
    homeX: x,
    model: createVehicle(isOnLand, drivingSolids, { x, z: -16.4, heading: Math.PI }),
  }));
  let serial = 0;

  function clearGround(x, z, except) {
    return (
      isOnGround(x, z, radius) &&
      solids.every(
        ({ min, max }) =>
          Math.hypot(Math.max(min.x - x, 0, x - max.x), Math.max(min.z - z, 0, z - max.z)) >=
          radius,
      ) &&
      cars.every((c) => c === except || !c.model.overlaps(x, z, radius))
    );
  }

  function spawn(p) {
    const other = [...players.values()].find((q) => q !== p);
    let x = SPAWN.x;
    while (!clearGround(x, SPAWN.z) || (other && Math.hypot(other.x - x, other.z - SPAWN.z) < 1.5))
      x += 1.6;
    Object.assign(p, {
      x,
      z: SPAWN.z,
      yaw: 0,
      heading: 0,
      input: neutral,
      parked: false,
      notice: '',
    });
  }

  function join(token) {
    if (players.size >= 2) return null;
    let identity = identities.get(token);
    if (identity && players.has(identity.id)) return null;
    if (!identity) {
      identity = { id: 'Player ' + ++serial, token: randomUUID(), wanted: false };
      identities.set(identity.token, identity);
    }
    const p = { id: identity.id, identity, sequence: 0, heard: 0 };
    spawn(p);
    players.set(p.id, p);
    return p.id;
  }

  function release(car) {
    // A recovery must never place the car on top of the other participant or car.
    const crowded =
      cars.some(
        (c) => c !== car && Math.hypot(c.model.pose.x - car.homeX, c.model.pose.z + 16.4) < 4.7,
      ) ||
      [...players.values()].some(
        (p) => p.id !== car.driver && Math.hypot(p.x - car.homeX, p.z + 16.4) < 2.7,
      );
    car.model.reset(crowded ? { ...car.model.pose } : undefined);
    car.driver = null;
  }
  function leave(id) {
    const car = cars.find((c) => c.driver === id);
    if (car) release(car);
    players.delete(id);
  }

  function receive(id, m, now) {
    const p = players.get(id);
    if (!p || !m || typeof m !== 'object' || !Number.isSafeInteger(m.seq) || m.seq <= p.sequence)
      return;
    const car = cars.find((c) => c.driver === id);
    switch (m.type) {
      case 'input':
        if (!axis(m.forward) || !axis(m.right) || !axis(m.turn) || Object.keys(m).length !== 5)
          return;
        p.input = { forward: m.forward, right: m.right, turn: m.turn };
        p.heard = now;
        break;
      case 'enter': {
        if (Object.keys(m).length !== 3) return;
        const target = cars.find((c) => c.id === m.car);
        if (!target || car || !target.model.inReach(p.x, p.z)) break;
        if (target.driver) p.notice = 'Vehicle occupied';
        else if (target.model.enter(p.x, p.z)) {
          target.driver = id;
          p.input = neutral;
          p.notice = '';
        }
        break;
      }
      case 'exit': {
        if (Object.keys(m).length !== 2) return;
        if (!car) break;
        const result = car.model.exit((x, z) => clearGround(x, z, car));
        if (result.kind === 'exited') {
          Object.assign(p, result.point, {
            yaw: car.model.pose.heading,
            heading: car.model.pose.heading,
            input: neutral,
            notice: '',
          });
          car.driver = null;
        } else
          p.notice =
            result.kind === 'moving'
              ? 'Stop the car before exiting.'
              : 'No safe space to exit. Move the car or reset.';
        break;
      }
      case 'reset':
        if (Object.keys(m).length !== 2) return;
        if (car) release(car);
        spawn(p);
        break;
      default:
        return;
    }
    p.sequence = m.seq;
  }

  function tick(dt, now) {
    for (const p of players.values()) {
      if (now - p.heard > 400) p.input = neutral;
      const { forward, right, turn } = p.input;
      const car = cars.find((c) => c.driver === p.id);
      if (car) {
        car.model.advance(dt, forward, right, (obstacle, speed) => {
          if (obstacle !== marker || damaged || speed < settings.offenceSpeed) return;
          damaged = true;
          repairTime = 0;
          p.identity.wanted = true;
          lastIncident = { number: (lastIncident?.number ?? 0) + 1, driver: p.id, car: car.id };
        });
        Object.assign(p, car.model.pose);
        p.yaw = p.heading;
      } else {
        p.yaw += turn * 1.8 * dt;
        const step = (4 * dt) / (Math.hypot(forward, right) || 1);
        const dx = (right * Math.cos(p.yaw) - forward * Math.sin(p.yaw)) * step;
        const dz = (-right * Math.sin(p.yaw) - forward * Math.cos(p.yaw)) * step;
        const x = p.x,
          z = p.z;
        if (clearGround(x + dx, z)) p.x += dx;
        if (clearGround(p.x, z + dz)) p.z += dz;
        if (p.x !== x || p.z !== z) {
          p.heading = Math.atan2(x - p.x, z - p.z);
          p.notice = '';
        }
        p.parked ||= inside(PARKING, p.x, p.z);
      }
    }
    if (damaged) {
      const nearby = cars.some(c => c.model.overlaps(MARKER.x, MARKER.z, 3));
      repairTime = nearby ? 0 : repairTime + dt;
      if (repairTime >= settings.repairSeconds) damaged = false;
    }
    activity.tick(dt, (x,z,kind) => {
      const gap = kind === 'traffic' ? 3.2 : 0.9;
      return cars.some(c => c.model.overlaps(x,z,gap)) ||
        [...players.values()].some(p => Math.hypot(x-p.x,z-p.z) < gap);
    });
  }

  function snapshot() {
    return {
      type: 'state',
      actors: activity.snapshot(), damaged, lastIncident,
      players: [...players.values()].map(({ id, x, z, heading, yaw, parked, notice, identity }) => ({
        wanted: identity.wanted, protected: inside(PLAZA,x,z),
        id,
        x,
        z,
        heading,
        yaw,
        parked,
        notice,
        nearby:
          cars
            .filter((c) => c.model.inReach(x, z))
            .sort(
              (a, b) =>
                Math.hypot(x - a.model.pose.x, z - a.model.pose.z) -
                Math.hypot(x - b.model.pose.x, z - b.model.pose.z),
            )[0]?.id ?? null,
      })),
      cars: cars.map(({ id, driver, model }) => ({
        id,
        driver,
        ...model.pose,
        travel: model.wheelTravel,
        steer: players.get(driver)?.input.right ?? 0,
      })),
    };
  }
  return { join, leave, receive, tick, snapshot, tokenFor: id => players.get(id)?.identity.token };
}
