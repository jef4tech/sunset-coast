import * as THREE from 'three';
import { createPlayer } from './player';
import { buildWaterfront } from './world';
import './style.css';

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const graphicsError = document.querySelector<HTMLElement>('#graphics-error')!;
const hud = document.querySelector<HTMLElement>('#hud')!;
const objective = document.querySelector<HTMLElement>('#objective')!;
const resetButton = document.querySelector<HTMLButtonElement>('#reset')!;
const initialObjective = objective.textContent;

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
  const player = createPlayer(scene, camera, solids);

  function resize() {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    camera.aspect = width / height;
    camera.fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan(0.42 / camera.aspect)), 56, 78);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2, Math.sqrt(3_000_000 / (width * height))));
    renderer.setSize(width, height, false);
  }

  resize();
  renderer.render(scene, camera);
  hud.hidden = false;

  function reset() {
    player.reset();
    objective.textContent = initialObjective;
  }

  resetButton.addEventListener('click', reset);
  player.bindInput(reset);
  window.addEventListener('resize', resize);
  let previousTime: number | undefined;
  document.addEventListener('visibilitychange', () => {
    previousTime = undefined;
  });
  renderer.setAnimationLoop(time => {
    const elapsed = previousTime === undefined ? 0 : Math.min((time - previousTime) / 1000, 0.05);
    previousTime = time;
    if (player.update(elapsed)) {
      objective.textContent = 'Parking reached — explore the waterfront.';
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
