import * as THREE from 'three';

export function createFollowCamera(camera: THREE.PerspectiveCamera, solids: THREE.Box3[]) {
  const obstacles = solids.map(solid => solid.clone().expandByScalar(0.17));
  const focus = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const view = new THREE.Ray();
  const hit = new THREE.Vector3();

  return function follow(x: number, z: number, yaw: number, driving: boolean) {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    focus.set(x, driving ? 1.35 : 1.505, z);
    const arm = driving ? 8.4 : 6.8;
    offset.set(sin * arm, driving ? 3.3 : 2.35, cos * arm);
    const orbitDistance = offset.length();
    let distance = orbitDistance;
    view.set(focus, offset.normalize());
    for (const solid of obstacles) {
      if (view.intersectBox(solid, hit)) {
        distance = Math.min(distance, focus.distanceTo(hit) - 0.1);
      }
    }
    distance = Math.max(0.12, distance);
    view.at(distance, camera.position);
    // Raise the close camera to keep the subject visible when an obstacle shortens the arm.
    const openView = THREE.MathUtils.smoothstep(distance, 1.3, orbitDistance);
    camera.position.y += (1 - openView) * 1.4;
    const lookAhead = (driving ? 2.55 : 1.65) * openView;
    camera.lookAt(
      focus.x - sin * lookAhead,
      focus.y + THREE.MathUtils.lerp(-0.45, driving ? 0.25 : 0.85, openView),
      focus.z - cos * lookAhead,
    );
  };
}
