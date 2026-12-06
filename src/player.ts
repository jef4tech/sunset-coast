import * as THREE from 'three';
import { PARKING, SPAWN, inside, isOnGround } from './world';

const RADIUS = 0.34;
const SPEED = 4.0;
const TURN_SPEED = 1.8;
const CONTROLS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'KeyR']);

export function createPlayer(scene: THREE.Scene, camera: THREE.PerspectiveCamera, solids: THREE.Box3[]) {
  const avatar = new THREE.Group();
  avatar.name = 'Player';
  scene.add(avatar);
  const box = new THREE.BoxGeometry();
  const head = new THREE.SphereGeometry(0.5, 10, 8);
  const shirt = new THREE.MeshStandardMaterial({ color: 0xcc593c });
  const denim = new THREE.MeshStandardMaterial({ color: 0x294959 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb57555 });
  const shoes = new THREE.MeshStandardMaterial({ color: 0xefe2c7 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x403335 });

  function shape(
    parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material,
    x: number, y: number, z: number, w: number, h: number, d: number,
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    parent.add(mesh);
  }

  shape(avatar, box, shirt, 0, 1.1, 0, 0.43, 0.53, 0.26);
  shape(avatar, head, skin, 0, 1.5, 0, 0.26, 0.33, 0.26);
  shape(avatar, head, hair, 0, 1.63, 0.015, 0.275, 0.18, 0.27);
  const legs: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.11, 0.81, 0);
    shape(leg, box, denim, 0, -0.345, 0, 0.17, 0.69, 0.19);
    shape(leg, box, shoes, 0, -0.75, -0.047, 0.175, 0.12, 0.28);
    avatar.add(leg);
    legs.push(leg);
    const arm = new THREE.Group();
    arm.position.set(side * 0.275, 1.31, 0);
    shape(arm, box, shirt, 0, -0.12, 0, 0.14, 0.25, 0.19);
    shape(arm, box, skin, 0, -0.36, 0, 0.12, 0.26, 0.13);
    avatar.add(arm);
    arms.push(arm);
  }

  const held = new Set<string>();
  const cameraSolids = solids.map(solid => solid.clone().expandByScalar(0.17));
  const focus = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const view = new THREE.Ray();
  const hit = new THREE.Vector3();
  let yaw = 0;
  let stride = 0;
  let parkingReached = false;

  function canWalk(x: number, z: number) {
    if (!isOnGround(x, z, RADIUS)) return false;
    return solids.every(({ min, max }) => {
      const closestX = THREE.MathUtils.clamp(x, min.x, max.x);
      const closestZ = THREE.MathUtils.clamp(z, min.z, max.z);
      return (x - closestX) ** 2 + (z - closestZ) ** 2 >= RADIUS ** 2;
    });
  }

  function placeCamera() {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    focus.copy(avatar.position).addScaledVector(camera.up, 1.47);
    offset.set(sin * 6.8, 2.35, cos * 6.8);
    const orbitDistance = offset.length();
    let distance = orbitDistance;
    view.set(focus, offset.normalize());
    for (const solid of cameraSolids) {
      if (view.intersectBox(solid, hit)) {
        distance = Math.min(distance, focus.distanceTo(hit) - 0.1);
      }
    }
    distance = Math.max(0.12, distance);
    view.at(distance, camera.position);
    // Lift the close camera and aim back at the avatar as an obstacle shortens the orbit.
    const openView = THREE.MathUtils.smoothstep(distance, 1.3, orbitDistance);
    camera.position.y += (1 - openView) * 1.4;
    const lookAhead = 1.65 * openView;
    camera.lookAt(
      focus.x - sin * lookAhead,
      focus.y + THREE.MathUtils.lerp(-0.45, 0.85, openView),
      focus.z - cos * lookAhead,
    );
  }

  function pose(swing: number) {
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = -swing * 0.68;
    arms[1].rotation.x = swing * 0.68;
  }

  function clearHeld() {
    held.clear();
  }

  function reset() {
    clearHeld();
    avatar.position.set(SPAWN.x, 0.035, SPAWN.z);
    avatar.rotation.y = 0;
    yaw = 0;
    stride = 0;
    parkingReached = false;
    pose(0);
    placeCamera();
  }

  function bindInput(onReset: () => void) {
    window.addEventListener('keydown', event => {
      if (!CONTROLS.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (event.repeat) return;
      if (event.code === 'KeyR') onReset();
      else held.add(event.code);
    });
    window.addEventListener('keyup', event => held.delete(event.code));
    window.addEventListener('blur', clearHeld);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearHeld();
    });
  }

  function update(elapsed: number) {
    yaw += (Number(held.has('ArrowLeft')) - Number(held.has('ArrowRight'))) * TURN_SPEED * elapsed;
    const forward = Number(held.has('KeyW')) - Number(held.has('KeyS'));
    const right = Number(held.has('KeyD')) - Number(held.has('KeyA'));
    const inputLength = Math.hypot(forward, right);
    const position = avatar.position;
    const { x, z } = position;

    if (inputLength > 0) {
      const step = SPEED * elapsed / inputLength;
      const sin = Math.sin(yaw);
      const cos = Math.cos(yaw);
      const dx = (right * cos - forward * sin) * step;
      const dz = (-right * sin - forward * cos) * step;
      // Resolve each axis so movement slides naturally along straight walls.
      if (canWalk(x + dx, z)) position.x += dx;
      if (canWalk(position.x, z + dz)) position.z += dz;
    }

    const moved = Math.hypot(position.x - x, position.z - z);
    if (moved > 0) {
      avatar.rotation.y = Math.atan2(x - position.x, z - position.z);
      stride += moved * 8;
    }
    pose(moved > 0 ? Math.sin(stride) * 0.43 : 0);
    placeCamera();

    if (!parkingReached && inside(PARKING, position.x, position.z)) {
      parkingReached = true;
      return true;
    }
    return false;
  }

  reset();
  return { update, reset, bindInput };
}
