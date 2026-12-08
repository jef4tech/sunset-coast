import * as THREE from 'three';
import { LAND, PIER, QUAY, PARKING, PLAZA, SIDEWALKS, signs, palms, buildings, collisionBoxes, type Area } from './layout';

export function buildWaterfront(scene: THREE.Scene) {

  const cube = new THREE.BoxGeometry();
  const pole = new THREE.CylinderGeometry(0.5, 0.5, 1, 8);
  const leaf = new THREE.SphereGeometry(0.5, 7, 4);
  const up = new THREE.Vector3(0, 1, 0);
  const direction = new THREE.Vector3();
  const paint = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const sand = paint(0xe5c49b);
  const concrete = paint(0xd0c0a8);
  const pavers = paint(0xe3cdb4);
  const terracotta = paint(0xb66d54);
  const navy = paint(0x254654);
  const cream = paint(0xf6e0b9);
  const wood = paint(0xb5825f);
  const darkWood = paint(0x775e52);
  const asphalt = paint(0x5c6267);
  const lane = paint(0xe8c994);
  const teal = paint(0x387a75);
  const glass = paint(0x46737c);
  const palmLight = paint(0x68865c);
  const palmDark = paint(0x426f55);
  const coral = paint(0xd27564);

  function piece(
    geometry: THREE.BufferGeometry, material: THREE.Material,
    x: number, y: number, z: number, width: number, height: number, depth: number,
  ) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(width, height, depth);
    scene.add(mesh);
    return mesh;
  }

  function box(
    material: THREE.Material, x: number, y: number, z: number,
    width: number, height: number, depth: number, solid = false,
  ) {
    const mesh = piece(cube, material, x, y, z, width, height, depth);
    mesh.castShadow = solid;
    mesh.receiveShadow = true;

    return mesh;
  }

  function surface(material: THREE.Material, area: Area, y = 0, depth = 0.04) {
    box(material, (area.left + area.right) / 2, y - depth / 2, (area.near + area.far) / 2,
      area.right - area.left, depth, area.near - area.far);
  }

  function bar(material: THREE.Material, from: THREE.Vector3, to: THREE.Vector3, diameter: number) {
    direction.subVectors(to, from);
    const mesh = piece(pole, material, (from.x + to.x) / 2, (from.y + to.y) / 2,
      (from.z + to.z) / 2, diameter, direction.length(), diameter);
    mesh.quaternion.setFromUnitVectors(up, direction.normalize());
    return mesh;
  }

  function lettering(title: string, detail: string, color: string) {
    const panel = document.createElement('canvas');
    panel.width = 512;
    panel.height = 192;
    const ink = panel.getContext('2d')!;
    ink.fillStyle = color;
    ink.fillRect(0, 0, panel.width, panel.height);
    ink.strokeStyle = '#f8dcac';
    ink.lineWidth = 3;
    ink.strokeRect(13, 13, 486, 166);
    ink.fillStyle = '#fff2d8';
    ink.textAlign = 'center';
    ink.font = '700 57px Georgia';
    ink.fillText(title, 256, detail ? 83 : 116, 460);
    ink.font = '700 27px system-ui';
    ink.fillText(detail, 256, 139);
    const map = new THREE.CanvasTexture(panel);
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map });
  }

  function sign(title: string, detail: string, x: number, z: number, width: number, color: string) {
    const height = width * 192 / 512;
    box(navy, x, 1.35, z, width, 0.14, 0.17);
    for (const offset of [-0.34, 0.34]) {
      box(navy, x + width * offset, 0.68, z, 0.12, 1.36, 0.16, true);
    }
    const face = lettering(title, detail, color);
    piece(new THREE.PlaneGeometry(), face, x, 1.35 + height / 2, z + 0.09, width, height, 1);
    box(navy, x, 1.35 + height / 2, z, width, height, 0.14);
  }

  function palm(x: number, z: number, height: number, lean: number) {
    const bottom = new THREE.Vector3(x, 0, z);
    const top = new THREE.Vector3(x + lean, height, z);
    const trunk = bar(darkWood, bottom, top, 0.32);
    trunk.castShadow = true;
    for (let i = 0; i < 7; i++) {
      const angle = i * Math.PI * 2 / 7;
      const frond = piece(leaf, i % 2 ? palmLight : palmDark,
        top.x + Math.sin(angle) * 0.7, top.y - 0.13, top.z + Math.cos(angle) * 0.7,
        0.78, 0.38, 2.6);
      frond.rotation.set(0.29, angle, 0, 'YXZ');
      frond.castShadow = true;
    }
  }

  surface(sand, LAND, 0, 0.42);
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(2800, 1400),
    new THREE.ShaderMaterial({
      uniforms: {
        deep: { value: new THREE.Color(0x356f81) },
        shallows: { value: new THREE.Color(0x70b7ad) },
        horizon: { value: new THREE.Color(0xd9b8a6) },
      },
      vertexShader: `
        varying vec3 worldPoint;
        void main() {
          worldPoint = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 worldPoint;
        uniform vec3 deep, shallows, horizon;
        void main() {
          float bank = -worldPoint.z - 25.0;
          vec3 color = mix(shallows, deep, smoothstep(0.0, 83.0, bank));
          float ripple = sin(worldPoint.z * 2.7 + sin(worldPoint.x * 0.44) * 0.85);
          float distanceToEye = length(cameraPosition - worldPoint);
          float rippleFade = 1.0 - smoothstep(22.0, 110.0, distanceToEye);
          color += vec3(0.07, 0.08, 0.07) * pow(max(ripple, 0.0), 9.0) * rippleFade;
          float foam = 1.0 - smoothstep(0.11, 0.66, abs(bank - 0.9 - sin(worldPoint.x * 0.33) * 0.32));
          color = mix(color, vec3(0.77, 0.85, 0.77), foam * 0.57);
          color = mix(color, horizon, smoothstep(45.0, 420.0, distanceToEye));
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.27, -724.99);
  scene.add(water);

  // Plaza, promenade and distinct paving along the parking route.
  surface(concrete, { left: -62, right: 62, far: -13, near: -9 }, 0.018);
  surface(pavers, PLAZA, 0.02);
  for (const [[x1,z],[x2]] of SIDEWALKS) {
    surface(concrete, { left:x1-1, right:x2+1, far:z-0.85, near:z+0.85 }, 0.018);
  }
  for (const x of [PLAZA.left, PLAZA.right]) {
    box(teal, x, 0.05, 1.5, 0.16, 0.01, 21);
  }
  for (const z of [PLAZA.far, PLAZA.near]) {
    box(teal, 0, 0.05, z, 34, 0.01, 0.16);
  }
  for (let x = -16; x <= 16; x += 4) {
    box(terracotta, x, 0.024, 1.5, 0.035, 0.006, 20.8);
  }
  for (let z = -8; z <= 11; z += 3) {
    box(terracotta, 0, 0.024, z, 33.9, 0.006, 0.035);
  }
  surface(terracotta, { left: 2.5, right: 7, far: -7, near: 3.5 }, 0.034);
  surface(terracotta, { left: -17, right: -12, far: -25, near: -9 }, 0.033);
  for (const z of [2, -1, -4]) {
    const paintLeft = box(cream, 4.48, 0.041, z, 0.095, 0.008, 0.6);
    const paintRight = box(cream, 4.91, 0.041, z, 0.095, 0.008, 0.6);
    paintLeft.rotation.y = -0.78;
    paintRight.rotation.y = 0.78;
  }

  surface(asphalt, PARKING, 0.029);
  for (let x = 6; x <= 22; x += 2.65) {
    box(cream, x, 0.037, -16.45, 0.07, 0.008, 4.6);
  }
  box(lane, 14, 0.039, -8, 17.2, 0.008, 0.1);
  surface(asphalt, { left: 19, right: 24.5, far: -6.1, near: 15 }, 0.028);

  const roads: Area[] = [
    { left: -62, right: 62, far: 13, near: 21 },
    { left: -24.5, right: -17.5, far: 20.9, near: 42 },
    { left: 17.5, right: 24.5, far: 20.9, near: 42 },
    { left: -17.5, right: 17.5, far: 35, near: 42 },
  ];
  for (const road of roads) surface(asphalt, road, 0.025);
  // Flush pavers and kerbs stop at crossings and the parking driveway.
  for (const [left, right, far, near, edge] of [
    [-42, -1.65, 9, 13, 13],
    [1.65, 19, 9, 13, 13],
    [24.5, 46, 9, 13, 13],
    [-17.5, -1.65, 21, 24.9, 21],
    [1.65, 17.5, 21, 24.9, 21],
  ]) {
    surface(pavers, { left, right, far, near }, 0.052);
    box(cream, (left + right) / 2, 0.055, edge === 13 ? edge - 0.13 : edge + 0.13,
      right - left, 0.014, 0.26);
  }
  // Continue the crossing across the two curb breaks to the plaza and shop pavement.
  for (const [far, near] of [[PLAZA.near, 13], [21, 24.9]]) {
    surface(concrete, { left: -1.65, right: 1.65, far, near }, 0.052);
  }
  // Bridge the parking driveway with a flush concrete apron so the north sidewalk continues cleanly.
  surface(concrete, { left: 19, right: 24.5, far: 9, near: 13 }, 0.038, 0.02);
  for (let x = -59; x < 60; x += 5) {
    if (Math.abs(x) > 2.6 && Math.abs(Math.abs(x) - 21) > 4) {
      box(lane, x, 0.032, 17, 2.2, 0.008, 0.095);
    }
  }
  for (const x of [-21, 21]) {
    for (const z of [24, 29, 34]) box(lane, x, 0.032, z, 0.095, 0.008, 2.1);
  }
  for (const x of [-14, -7, 0, 7, 14]) box(lane, x, 0.032, 38.5, 2.4, 0.008, 0.095);
  for (let z = 13.7; z < 21; z += 1.1) box(cream, 0, 0.036, z, 3, 0.008, 0.53);

  // Walkable deck and the masonry quay share the beach's floor height.
  surface(wood, PIER, 0.04, 0.56);
  surface(concrete, QUAY, 0.035, 0.65);
  for (let z = -56.5; z < -24; z += 0.66) {
    box(darkWood, -14, 0.043, z, 15.9, 0.007, 0.024);
  }
  for (const x of [-21.85, -6.15]) {
    box(cream, x, 1.04, -40.9, 0.14, 0.13, 31.8);
    box(darkWood, x, 0.42, -40.9, 0.09, 0.1, 31.8);
    for (let z = -56; z < -24; z += 4.5) {
      box(darkWood, x, 0.35, z, 0.18, 1.7, 0.18);
    }
  }
  box(cream, -14, 1.04, -56.85, 16, 0.13, 0.14);
  box(cream, 47, 0.95, -33.85, 20, 0.13, 0.14);
  for (const x of [37.15, 56.85]) box(cream, x, 0.95, -29.5, 0.14, 0.13, 8.7);
  for (const x of [39, 43, 47, 51, 55]) box(teal, x, 0.46, -33.85, 0.19, 0.98, 0.19);
  for (const x of [37.15, 56.85]) {
    for (const z of [-31, -27]) box(teal, x, 0.46, z, 0.19, 0.98, 0.19);
  }

  // Twin rims and open spokes keep the wheel recognisable against the sky.
  const wheel = new THREE.Vector3(-14, 10.8, -46);
  const ring = new THREE.TorusGeometry(8.5, 0.16, 8, 52);
  const gondolaColors = [teal, coral, cream];
  for (const side of [-0.48, 0.48]) {
    piece(ring, cream, wheel.x, wheel.y, wheel.z + side, 1, 1, 1);
    const hub = new THREE.Vector3(wheel.x, wheel.y, wheel.z + side);
    for (let i = 0; i < 10; i++) {
      const angle = i * Math.PI * 2 / 10;
      const x = wheel.x + Math.cos(angle) * 8.5;
      const y = wheel.y + Math.sin(angle) * 8.5;
      bar(navy, hub, new THREE.Vector3(x, y, wheel.z + side), 0.075);
      if (side < 0) continue;
      const material = gondolaColors[i % gondolaColors.length];
      box(material, x, y - 0.64, wheel.z, 1.38, 0.52, 1.35);
      box(cream, x, y - 0.02, wheel.z, 1.45, 0.13, 1.42);
      for (const edge of [-0.57, 0.57]) {
        box(material, x + edge, y - 0.32, wheel.z + 0.59, 0.085, 0.65, 0.085);
      }
    }
  }
  for (const side of [-1.6, 1.6]) {
    const axle = new THREE.Vector3(wheel.x, wheel.y, wheel.z + side);
    for (const x of [-18.2, -9.8]) {
      bar(teal, new THREE.Vector3(x, 0.25, wheel.z + side), axle, 0.48);
    }
  }
  const hub = piece(pole, coral, wheel.x, wheel.y, wheel.z, 1.7, 3.6, 1.7);
  hub.rotation.x = Math.PI / 2;
  box(teal, wheel.x, 0.58, wheel.z, 9, 1.16, 4.8, true);
  box(cream, wheel.x, 1.18, wheel.z, 9.1, 0.12, 4.9);

  const signPlane = new THREE.PlaneGeometry();
  function shopFascia(name: string, width: number, background: string) {
    const height = 0.98;
    const panel = document.createElement('canvas');
    panel.width = Math.round(width * 128);
    panel.height = Math.round(height * 128);
    const ink = panel.getContext('2d')!;
    ink.fillStyle = background;
    ink.fillRect(0, 0, panel.width, panel.height);
    ink.fillStyle = '#fff0d2';
    for (const y of [7, panel.height - 10]) ink.fillRect(10, y, panel.width - 20, 3);
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.font = 'bold 79px Georgia, serif';
    ink.fillText(name, panel.width / 2, panel.height / 2, panel.width - 64);
    const map = new THREE.CanvasTexture(panel);
    map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map });
  }

  function building([x, z, width, depth, height, color, facing, shop]: typeof buildings[number]) {
    const material = paint(color);
    box(material, x, height / 2, z, width, height, depth, true);
    box(cream, x, height, z, width + 0.35, 0.3, depth + 0.35);
    box(material, x, height + 0.35, z, width * 0.58, 0.7, depth * 0.7);
    box(cream, x, height + 0.75, z, width * 0.61, 0.18, depth * 0.74);
    for (const side of [-1, 1]) {
      const front = z + depth / 2 * side;
      box(cream, x, 2.6, front, width + 0.18, 0.16, 0.18);
      box(glass, x, 1.06, front, 1.25, 2.12, 0.05);
      for (let offset = 1.9; offset < width / 2 - 0.4; offset += 1.8) {
        for (const column of [-offset, offset]) {
          for (let y = 1.65; y < height - 0.7; y += shop && side === facing ? 4.8 : 2.05) {
            box(glass, x + column, y, front, 0.84, 1.12, 0.065);
            box(cream, x + column, y - 0.59, front, 0.99, 0.11, 0.14);
          }
        }
      }
    }
    const front = z + depth * facing / 2;
    if (shop) {
      const canopy = shop === 'Juniper Market' ? teal : terracotta;
      for (const side of [-1, 1]) {
        box(glass, x + side * width * 0.24, 1.48, front + facing * 0.075, width * 0.28, 1.9, 0.11);
      }
      for (let i = 0; i < 9; i++) {
        box(i % 2 ? cream : canopy, x + (i - 4) * width * 0.095,
          2.67, front + facing * 0.43, width * 0.095, 0.16, 0.86).rotation.x = facing * 0.13;
      }
      // Align the painted fascia with the awning beneath it.
      const signWidth = width * 0.855;
      box(cream, x, 3.27, front + facing * 0.065, signWidth + 0.12, 1.08, 0.13);
      const face = shopFascia(shop, signWidth, canopy === teal ? '#275651' : '#864937');
      const label = piece(signPlane, face, x, 3.27, front + facing * 0.14, signWidth, 0.98, 1);
      label.rotation.y = facing < 0 ? Math.PI : 0;
    } else {
      for (const offset of [-1.9, 1.9]) {
        box(cream, x + offset, 3.1, front + facing * 0.34, 1.8, 0.16, 0.78);
        box(navy, x + offset, 3.48, front + facing * 0.72, 1.72, 0.09, 0.08);
        for (const post of [-0.76, 0, 0.76]) {
          box(navy, x + offset + post, 3.32, front + facing * 0.72, 0.06, 0.4, 0.06);
        }
      }
    }
  }
  for (const frontage of buildings) building(frontage);
  for (const [title, detail, x, z, w, color] of signs) sign(title, detail, x, z, w, color);
  for (const [x, z, height, lean] of palms) palm(x, z, height, lean);
  for (const x of [-10.5, 12.2]) {
    const z = x < 0 ? -4.5 : 1.8;
    box(terracotta, x, 0.17, z, 2.65, 0.34, 2.35, true);
    box(palmDark, x, 0.34, z, 2.35, 0.08, 2.06);
  }

  return collisionBoxes();
}
