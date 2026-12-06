import * as THREE from 'three';

// Distances are in metres. +X runs along the coast and -Z points out to sea.
export type Area = { left: number; right: number; near: number; far: number };

export const SPAWN = { x: 0, z: 5 };
export const PARKING: Area = { left: 5, right: 23, near: -6, far: -19 };
export const LAND: Area = { left: -62, right: 62, near: 48, far: -25 };
export const PIER: Area = { left: -22, right: -6, near: -21, far: -57 };
export const QUAY: Area = { left: 37, right: 57, near: -21, far: -34 };
const WALKABLE = [LAND, PIER, QUAY];

export function inside(area: Area, x: number, z: number, inset = 0) {
  return (
    x >= area.left + inset &&
    x <= area.right - inset &&
    z >= area.far + inset &&
    z <= area.near - inset
  );
}

export function isOnGround(x: number, z: number, radius: number) {
  return WALKABLE.some((area) => inside(area, x, z, radius));
}

export function isOnLand(x: number, z: number) {
  return inside(LAND, x, z);
}

export const palms = [
  [-10.5, -4.5, 6.4, -0.45],
  [12.2, 1.8, 6.3, 0.62],
  [17.8, -10.7, 7.2, 0.56],
  [-23.5, -13, 6.5, -0.56],
  [30, -12, 7.5, 0.46],
  [46, -13, 6.4, 0.38],
  [-10, 10.2, 6, -0.34],
  [10, 10.2, 6.7, 0.35],
];
export const buildings = [
  [31, 3, 10, 10, 7, 0xdf9a80],
  [-30, 1, 12, 10, 8.1, 0x9fbdb4],
  [-7, 29, 10, 8, 8.5, 0xe0af83],
  [7, 29, 10, 8, 6.4, 0x9eb7ac],
] as const;
export const signs = [
  ['Pier parking', 'P   ↑', 9.2, -6.15, 4.9, '#274e53'],
  ['Sunset Pier', 'BOARDWALK  ↑', -12, -12.1, 3.8, '#944b3e'],
  ['Marina overlook', 'WATERFRONT  ↑', 46, -21, 4.3, '#345c63'],
] as const;
export function collisionBoxes() {
  const boxes: THREE.Box3[] = [];
  function add(x: number, y: number, z: number, w: number, h: number, d: number) {
    boxes.push(
      new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, z), new THREE.Vector3(w, h, d)),
    );
  }
  for (const [x, z, w, d, h] of buildings) add(x, h / 2, z, w, h, d);
  for (const [, , x, z, w] of signs) {
    for (const side of [-0.34, 0.34]) add(x + w * side, 0.68, z, 0.12, 1.36, 0.16);
  }
  for (const [x, z] of palms) add(x, 0.5, z, 0.34, 1, 0.34);
  for (const [x, z] of palms.slice(0, 2)) add(x, 0.17, z, 2.65, 0.34, 2.35);
  add(-14, 0.58, -46, 9, 1.16, 4.8);
  return boxes;
}
