import * as THREE from 'three';
import { createFollowCamera } from './camera';
import { createCarView } from './car-view';
import { createPlayer } from './player';
import { createVehicle } from './vehicle';
import { buildWaterfront, isOnLand } from './world';
import './style.css';

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const graphicsError = document.querySelector<HTMLElement>('#graphics-error')!;
const hud = document.querySelector<HTMLElement>('#hud')!;
const objective = document.querySelector<HTMLElement>('#objective')!;
const resetButton = document.querySelector<HTMLButtonElement>('#reset')!;
const walkingControls = document.querySelector<HTMLElement>('#walking-controls')!;
const drivingControls = document.querySelector<HTMLElement>('#driving-controls')!;
const vehiclePrompt = document.querySelector<HTMLElement>('#vehicle-prompt')!;
const initialObjective = objective.textContent;
const CONTROLS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight', 'KeyE', 'KeyR']);

function lightWaterfront(scene: THREE.Scene) {
  scene.fog = new THREE.FogExp2(0xe6baa0, 0.0065);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(650, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        horizon: { value: new THREE.Color(0xf5c7a3) },
        zenith: { value: new THREE.Color(0x719da9) },
        sunlight: { value: new THREE.Color(0xffdfaa) },
        sunDirection: { value: new THREE.Vector3(-0.63, 0.21, -0.76).normalize() },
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
        uniform vec3 horizon, zenith, sunlight, sunDirection;
        void main() {
          vec3 direction = normalize(worldPoint - cameraPosition);
          float height = max(direction.y, 0.0);
          vec3 sky = mix(horizon, zenith, smoothstep(0.0, 0.38, height));
          float towardSun = max(dot(direction, sunDirection), 0.0);
          sky = mix(sky, sunlight, pow(towardSun, 19.0) * 0.38);
          sky = mix(sky, vec3(1.0, 0.91, 0.66), smoothstep(0.9995, 0.9997, towardSun));
          gl_FragColor = vec4(sky, 1.0);
          #include <colorspace_fragment>
        }
      `,
    }),
  );
  sky.renderOrder = -1;
  scene.add(sky);
  scene.add(new THREE.HemisphereLight(0xffeedb, 0xacc9e1, 1.4));
  const sun = new THREE.DirectionalLight(0xffd3a0, 2.15);
  sun.position.set(-50, 29, -76);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const shadowView = sun.shadow.camera;
  shadowView.left = -66;
  shadowView.right = 66;
  shadowView.top = 57;
  shadowView.bottom = -57;
  shadowView.far = 210;
  shadowView.updateProjectionMatrix();
  sun.shadow.normalBias = 0.09;
  sun.shadow.bias = -0.0002;
  scene.add(sun);
}

function startScene() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 1, 0.06, 1500);
  lightWaterfront(scene);
  const solids = buildWaterfront(scene);
  const player = createPlayer(scene, solids);
  const vehicle = createVehicle(isOnLand, solids);
  const follow = createFollowCamera(camera, solids);
  const syncCar = createCarView(scene);
  const held = new Set<string>();
  let parkedReached = false;
  let vehicleNotice = '';
  let chaseYaw = 0;
  let previousTime: number | undefined;

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    camera.fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(0.42 / camera.aspect)), 56, 78);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(3_000_000 / (width * height))));
    renderer.setSize(width, height, false);
  }

  function updatePrompt() {
    const message = vehicle.occupied ? vehicleNotice
      : vehicle.canEnter(player.position.x, player.position.z) ? 'E — Enter car' : '';
    if (vehiclePrompt.textContent !== message) vehiclePrompt.textContent = message;
    vehiclePrompt.hidden = !message;
  }

  function updateMode() {
    walkingControls.hidden = vehicle.occupied;
    drivingControls.hidden = !vehicle.occupied;
    objective.textContent = vehicle.occupied ? 'Drive the coastal loop.'
      : parkedReached ? 'Parking reached — explore the waterfront.' : initialObjective;
    updatePrompt();
  }

  function interact() {
    if (!vehicle.occupied) {
      if (!vehicle.enter(player.position.x, player.position.z)) return;
      chaseYaw = player.yaw;
      player.sit();
    } else {
      const result = vehicle.exit(player.canStand);
      if (result.kind !== 'exited') {
        vehicleNotice = result.kind === 'moving' ? 'Stop the car before exiting.'
          : 'No safe space to exit. Move the car or press R to reset.';
        updatePrompt();
        return;
      }
      player.standAt(result.point.x, result.point.z, chaseYaw);
    }
    held.clear();
    vehicleNotice = '';
    updateMode();
  }

  function reset() {
    held.clear();
    previousTime = undefined;
    vehicle.reset();
    player.reset();
    parkedReached = false;
    vehicleNotice = '';
    syncCar(vehicle, 0);
    follow(player.position.x, player.position.z, player.yaw, false);
    updateMode();
  }

  resize();
  reset();
  renderer.render(scene, camera);
  hud.hidden = false;

  resetButton.addEventListener('click', reset);
  window.addEventListener('keydown', event => {
    if (!CONTROLS.has(event.code) || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.repeat) return;
    if (event.code === 'KeyR') reset();
    else if (event.code === 'KeyE') interact();
    else held.add(event.code);
  });
  window.addEventListener('keyup', event => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) held.clear();
    previousTime = undefined;
  });
  renderer.setAnimationLoop(time => {
    const elapsed = previousTime === undefined ? 0 : Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;
    if (vehicle.occupied) {
      const throttle = Number(held.has('KeyW')) - Number(held.has('KeyS'));
      const steering = Number(held.has('KeyD')) - Number(held.has('KeyA'));
      vehicle.advance(elapsed, throttle, steering);
      const headingDelta = vehicle.pose.heading - chaseYaw;
      chaseYaw += Math.atan2(Math.sin(headingDelta), Math.cos(headingDelta)) * (1 - Math.exp(-8 * elapsed));
      follow(vehicle.pose.x, vehicle.pose.z, chaseYaw, true);
      syncCar(vehicle, steering);
    } else {
      if (player.update(elapsed, held, vehicle.overlaps)) {
        parkedReached = true;
        updateMode();
      }
      follow(player.position.x, player.position.z, player.yaw, false);
      updatePrompt();
    }
    renderer.render(scene, camera);
  });
}

try {
  startScene();
} catch (error) {
  canvas.hidden = true;
  hud.hidden = true;
  graphicsError.hidden = false;
  console.error('Sunset Coast could not initialize graphics.', error);
}
