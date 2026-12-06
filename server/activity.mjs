// Open paths reverse at the end. The traffic route closes around the inner block.
import { SIDEWALKS } from '../src/layout.ts';
const loop = [[-21, 18.5], [-21, 38.5], [21, 38.5], [21, 18.5]];

export const tuning = { pedestrians: 3, traffic: 1, offenceSpeed: 5, repairSeconds: 5 };

export function createActivity(settings) {
  const actors = [];
  function add(kind, path, speed) {
    const [x, z] = path[0];
    actors.push({ kind, path, speed, x, z, heading: 0, next: 1, waiting: 0, travel: 0 });
  }
  for (const path of SIDEWALKS.slice(0, Math.max(0, settings.pedestrians))) add('walker', path, 1.2);
  if (settings.traffic > 0) add('traffic', loop, 3.8);

  function tick(dt, blocked) {
    for (const a of actors) {
      const [tx, tz] = a.path[a.next];
      const dx = tx - a.x, dz = tz - a.z;
      const length = Math.hypot(dx, dz);
      const step = Math.min(length, a.speed * dt);
      const x = a.x + dx * step / (length || 1);
      const z = a.z + dz * step / (length || 1);
      if (blocked(x, z, a.kind)) {
        a.waiting += dt;
        if (a.waiting >= 3) {
          // Yield to the player and resume at a clear waypoint. Actors never pin a player.
          const next = a.path.findIndex(([px,pz]) => !blocked(px,pz,a.kind));
          if (next >= 0) {
            [a.x,a.z] = a.path[next];
            a.next = (next + 1) % a.path.length;
            a.waiting = 0;
          }
        }
        continue;
      }
      a.waiting = 0;
      a.x = x;
      a.z = z;
      a.heading = Math.atan2(-dx, -dz);
      a.travel += step;
      if (step >= length) a.next = (a.next + 1) % a.path.length;
    }
  }
  return { tick, snapshot: () => actors.map(({kind,x,z,heading,travel}) => ({kind,x,z,heading,travel})) };
}
