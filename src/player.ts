import * as THREE from 'three';
export function createPlayer(scene: THREE.Scene) {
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

  function pose(swing: number) {
    legs[0].rotation.x = swing;
    legs[1].rotation.x = -swing;
    arms[0].rotation.x = -swing * 0.68;
    arms[1].rotation.x = swing * 0.68;
  }

  return { avatar, pose };
}
