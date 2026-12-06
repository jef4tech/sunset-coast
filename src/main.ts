import * as THREE from 'three';
import './style.css';

function startScene(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbcd8e4);

  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(4, 3, 5);
  camera.lookAt(0, 0.5, 0);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshStandardMaterial({ color: 0xcbb28a }),
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0xc65131 }),
  );
  cube.position.y = 0.5;
  scene.add(cube);

  scene.add(new THREE.HemisphereLight(0xfff4e4, 0xa4b7c8, 1.5));
  const sun = new THREE.DirectionalLight(0xffeed4, 2);
  sun.position.set(4, 6, 2);
  scene.add(sun);

  function render() {
    const width = window.innerWidth;
    const height = Math.max(1, window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  }

  render();
  window.addEventListener('resize', render);
}

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const graphicsError = document.querySelector<HTMLElement>('#graphics-error')!;

try {
  startScene(canvas);
} catch (error) {
  canvas.hidden = true;
  graphicsError.hidden = false;
  console.error('Sunset Coast could not initialize graphics.', error);
}
