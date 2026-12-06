import * as THREE from 'three';
import type { createVehicle } from './vehicle';

export function createCarView(scene: THREE.Scene) {
  const car = new THREE.Group();
  car.name = 'Civilian car';
  scene.add(car);

  const cube = new THREE.BoxGeometry();
  const tire = new THREE.CylinderGeometry(0.32, 0.32, 0.23, 14);
  const hub = new THREE.CylinderGeometry(0.15, 0.15, 0.025, 12);
  const cabin = new THREE.CylinderGeometry(0.81, 1, 1, 4, 1, false, Math.PI / 4);
  const paint = (color: number, roughness = 0.75) => new THREE.MeshStandardMaterial({ color, roughness });
  const body = paint(0x2a8b82, 0.53);
  const glass = paint(0x315864, 0.34);
  const rubber = paint(0x252833);
  const trim = paint(0xd5ccc2, 0.43);
  const ivory = paint(0xffe4b2);
  const red = paint(0xb53b34);

  function part(
    material: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number,
    geometry: THREE.BufferGeometry = cube, parent: THREE.Object3D = car,
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // The hood and grille face local -Z, with red lamps and a plate at the rear.
  part(rubber, 0, 0.38, 0, 1.55, 0.32, 3.83);
  part(body, 0, 0.68, 0, 1.76, 0.42, 3.98);
  part(body, 0, 0.9, -0.92, 1.68, 0.09, 1.91);
  part(glass, 0, 1.125, 0.23, 1.08, 0.52, 1.57, cabin);
  part(ivory, 0, 1.4, 0.23, 1.24, 0.09, 1.78);
  part(trim, 0, 0.44, -2.005, 1.77, 0.11, 0.1);
  part(trim, 0, 0.45, 2.005, 1.77, 0.11, 0.1);
  part(rubber, 0, 0.67, -2.0, 0.76, 0.22, 0.048);
  part(ivory, 0, 0.63, 2.002, 0.32, 0.13, 0.044);

  const wheels: { pivot: THREE.Group; axle: THREE.Group; front: boolean }[] = [];
  for (const side of [-1, 1]) {
    part(ivory, side * 0.881, 0.72, 0.05, 0.016, 0.044, 2.16);
    part(trim, side * 0.77, 0.924, -0.29, 0.22, 0.1, 0.16);
    part(ivory, side * 0.63, 0.75, -2.003, 0.34, 0.18, 0.058);
    part(red, side * 0.63, 0.73, 2.002, 0.31, 0.16, 0.058);
    for (const z of [-1.21, 1.23]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.82, 0.32, z);
      car.add(pivot);
      const axle = new THREE.Group();
      pivot.add(axle);
      part(rubber, 0, 0, 0, 1, 1, 1, tire, axle).rotation.z = Math.PI / 2;
      part(trim, side * 0.121, 0, 0, 1, 1, 1, hub, axle).rotation.z = Math.PI / 2;
      part(rubber, side * 0.136, 0.057, 0, 0.013, 0.105, 0.032, cube, axle);
      wheels.push({ pivot, axle, front: z < 0 });
    }
  }

  return function sync(vehicle: ReturnType<typeof createVehicle>, steering: number) {
    car.position.set(vehicle.pose.x, 0.035, vehicle.pose.z);
    car.rotation.y = vehicle.pose.heading;
    for (const wheel of wheels) {
      if (wheel.front) wheel.pivot.rotation.y = -steering * 0.35;
      wheel.axle.rotation.x = -vehicle.wheelTravel / 0.32;
    }
  };
}
