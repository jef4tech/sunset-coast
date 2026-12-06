import * as THREE from 'three';
import { createPlayer } from './player';
import { createCarView } from './car-view';
import type { createFollowCamera } from './camera';

type Pose = { id: string; x: number; z: number; heading: number };
type Person = Pose & { yaw: number; parked: boolean; notice: string; nearby: string | null };
type Car = Pose & { driver: string | null; travel: number; steer: number };
type State = { players: Person[]; cars: Car[] };
const angle = (a: number, b: number, t: number) =>
  a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

function nameplate() {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 72;
  const ink = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(2.4, 0.45, 1);
  let previous = '';
  return {
    sprite,
    set(text: string) {
      if (text === previous) return;
      previous = text;
      ink.fillStyle = '#193942';
      ink.fillRect(0, 0, 384, 72);
      ink.fillStyle = '#fff0d8';
      ink.font = 'bold 38px system-ui';
      ink.textAlign = 'center';
      ink.fillText(text, 192, 50);
      texture.needsUpdate = true;
    },
  };
}

export function playSession(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  renderer: THREE.WebGLRenderer,
  follow: ReturnType<typeof createFollowCamera>,
) {
  const element = (id: string) => document.getElementById(id)!;
  const status = element('session'),
    prompt = element('vehicle-prompt');
  const people = Array.from({ length: 2 }, () => {
    const person = createPlayer(scene);
    const label = nameplate();
    label.sprite.position.y = 2.1;
    person.avatar.add(label.sprite);
    return { ...person, label, id: '', stride: 0 };
  });
  const cars = Array.from({ length: 2 }, () => {
    const view = createCarView(scene);
    const label = nameplate();
    label.sprite.position.y = 1.95;
    view.car.add(label.sprite);
    return { ...view, label, initialized: false };
  });
  let state: State = { players: [], cars: [] };
  let id = '',
    seq = 0,
    lastHeard = 0,
    lastFrame = 0,
    yaw = 0;
  let socket: WebSocket;
  const held = new Set<string>();
  const axes = () => ({
    forward: Number(held.has('KeyW')) - Number(held.has('KeyS')),
    right: Number(held.has('KeyD')) - Number(held.has('KeyA')),
    turn: Number(held.has('ArrowLeft')) - Number(held.has('ArrowRight')),
  });
  function send(type: string, fields: Record<string, unknown> = {}) {
    if (id && socket.readyState === WebSocket.OPEN)
      socket.send(JSON.stringify({ type, seq: ++seq, ...fields }));
  }
  function clear() {
    held.clear();
    send('input', axes());
  }
  const self = () => state.players.find((p) => p.id === id);
  const owned = () => state.cars.find((c) => c.driver === id);
  function connect() {
    status.textContent = 'Connecting…';
    const address = import.meta.env.VITE_SESSION_URL || 'ws://' + location.hostname + ':8787';
    socket = new WebSocket(address);
    lastHeard = performance.now();
    socket.onmessage = (event) => {
      lastHeard = performance.now();
      const m = JSON.parse(event.data);
      if (m.type === 'welcome') {
        id = m.id;
        seq = 0;
        return;
      }
      if (m.type !== 'state') return;
      const before = owned()?.id;
      state = m;
      if (before !== owned()?.id) clear();
      const me = self();
      if (!me) return;
      status.textContent = 'Connected · ' + id + ' · ' + state.players.length + '/2';
      const driving = !!owned();
      element('driving-controls').hidden = !driving;
      element('walking-controls').hidden = driving;
      element('objective').textContent = driving
        ? 'Drive the coastal loop.'
        : me.parked
          ? 'Parking reached — explore the waterfront.'
          : 'Find the pier parking.';
      const nearby = state.cars.find((c) => c.id === me.nearby);
      if (driving) prompt.textContent = me.notice;
      else if (nearby) prompt.textContent = nearby.driver ? 'Vehicle occupied' : 'E — Enter car';
      else prompt.textContent = '';
      prompt.hidden = !prompt.textContent;
    };
    socket.onclose = (event) => {
      id = '';
      held.clear();
      state = { players: [], cars: [] };
      status.textContent =
        'Disconnected · ' + (event.reason || 'session unavailable') + ' · retrying';
      prompt.hidden = true;
      element('objective').textContent = 'Waiting for the local session.';
      element('driving-controls').hidden = true;
      element('walking-controls').hidden = true;
      setTimeout(connect, 2000);
    };
  }
  connect();
  setInterval(() => {
    if (performance.now() - lastHeard > 5500 && socket.readyState <= WebSocket.OPEN) {
      status.textContent = 'Disconnected · session timed out';
      held.clear();
      id = '';
      prompt.hidden = true;
      socket.close();
    } else send('input', axes());
  }, 100);
  function reset() {
    clear();
    send('reset');
  }
  element('reset').onclick = reset;
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowLeft', 'ArrowRight'];
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || ![...keys, 'KeyE', 'KeyR'].includes(e.code)) return;
    e.preventDefault();
    if (e.repeat || !self()) return;
    if (e.code === 'KeyR') reset();
    else if (e.code === 'KeyE') {
      clear();
      if (owned()) send('exit');
      else if (self()?.nearby) send('enter', { car: self()!.nearby });
    } else {
      held.add(e.code);
      send('input', axes());
    }
  });
  window.addEventListener('keyup', (e) => {
    if (held.delete(e.code)) send('input', axes());
  });
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear();
  });
  follow(0, 5, 0, false);
  renderer.setAnimationLoop((time) => {
    const dt = Math.min((time - lastFrame) / 1000, 0.1);
    lastFrame = time;
    const t = 1 - Math.exp(-22 * dt);
    state.cars.forEach((s, i) => {
      const v = cars[i],
        p = v.car.position;
      const blend = !v.initialized || Math.hypot(p.x - s.x, p.z - s.z) > 5 ? 1 : t;
      v.sync(
        THREE.MathUtils.lerp(p.x, s.x, blend),
        THREE.MathUtils.lerp(p.z, s.z, blend),
        angle(v.car.rotation.y, s.heading, blend),
        s.travel,
        s.steer,
      );
      v.label.set(s.driver ? s.id + ' · ' + s.driver : s.id);
      v.initialized = true;
    });
    cars.forEach((v, i) => {
      v.car.visible = !!state.cars[i];
    });
    people.forEach((v, i) => {
      const s = state.players[i];
      v.avatar.visible = !!s && !state.cars.some((c) => c.driver === s.id);
      if (!s) {
        v.id = '';
        return;
      }
      const p = v.avatar.position;
      const distance = Math.hypot(p.x - s.x, p.z - s.z);
      const blend = v.id !== s.id || distance > 4 ? 1 : t;
      v.id = s.id;
      v.label.set(s.id);
      v.label.sprite.visible = s.id !== id;
      v.stride += distance * blend * 8;
      v.pose(distance > 0.01 ? Math.sin(v.stride) * 0.43 : 0);
      p.set(THREE.MathUtils.lerp(p.x, s.x, blend), 0.035, THREE.MathUtils.lerp(p.z, s.z, blend));
      v.avatar.rotation.y = angle(v.avatar.rotation.y, s.heading, blend);
      if (s.id === id) {
        const ci = state.cars.findIndex((c) => c.driver === id);
        const target = ci >= 0 ? cars[ci].car.position : p;
        yaw = angle(yaw, s.yaw, ci >= 0 ? 1 - Math.exp(-8 * dt) : blend);
        follow(target.x, target.z, yaw, ci >= 0);
      }
    });
    renderer.render(scene, camera);
  });
}
