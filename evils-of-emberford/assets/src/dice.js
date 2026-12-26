// The d20: a 3D die that tumbles over the fight and lands on the number the rules rolled.
import * as THREE from 'three';

const KEY = 'emberford-dice';
let on = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
export const isOn = () => on;
export function toggle() {
  on = !on;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch {}
}

export const TUMBLE = 800, ROLL_TIME = 1250; // ms until it lands, and until the fight carries on

const CORNERS = [[0.5, 0.93], [0.067, 0.18], [0.933, 0.18]]; // one face's triangle within its cell
const LOOK = { hero: ['#7a1420', '#f4dca0'], monster: ['#1c2430', '#b9d4ee'], crit: ['#b8860b', '#fff6d0'] };

// One picture holding all twenty numbered faces, five across and four down.
function faces([body, ink]) {
  const c = document.createElement('canvas');
  c.width = 1280; c.height = 1024;
  const g = c.getContext('2d');
  for (let i = 0; i < 20; i++) {
    const x = (i % 5) * 256, y = Math.floor(i / 5) * 256, at = ([u, v]) => [x + u * 256, y + (1 - v) * 256];
    g.fillStyle = body;
    g.fillRect(x, y, 256, 256);
    g.strokeStyle = ink;
    g.lineWidth = 8;
    g.beginPath();
    CORNERS.forEach((p, n) => g[n ? 'lineTo' : 'moveTo'](...at(p)));
    g.closePath();
    g.stroke();
    g.fillStyle = ink;
    g.font = 'bold 82px Georgia';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const [cx, cy] = at([0.5, 0.43]);
    g.fillText(i + 1, cx, cy);
    if (i === 5 || i === 8) g.fillRect(cx - 24, cy + 40, 48, 7); // tell 6 from 9
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let die = null;
function build() {
  const box = document.createElement('div');
  box.id = 'dice';
  box.hidden = true;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(170, 170);
  const caption = document.createElement('p');
  box.append(renderer.domElement, caption);
  document.body.append(box);

  const geometry = new THREE.IcosahedronGeometry(1);
  const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  const landing = []; // the turn that brings each face to the front, number upright
  for (let i = 0; i < 20; i++) {
    const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(position, i * 3 + k));
    CORNERS.forEach(([u, v], k) => uv.setXY(i * 3 + k, ((i % 5) + u) / 5, 1 - (Math.floor(i / 5) + 1 - v) / 4));
    const middle = a.clone().add(b).add(c).divideScalar(3), normal = middle.clone().normalize();
    const up = a.clone().sub(middle).normalize(), right = up.clone().cross(normal);
    landing.push(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal).invert()));
  }
  const material = new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.35, metalness: 0.3 });
  const mesh = new THREE.Mesh(geometry, material);
  const scene = new THREE.Scene();
  const light = new THREE.DirectionalLight('#fff', 1.6);
  light.position.set(-2, 3, 4);
  scene.add(mesh, light, new THREE.AmbientLight('#fff', 1.4));
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.z = 4.6;
  const skins = Object.fromEntries(Object.entries(LOOK).map(([k, colors]) => [k, faces(colors)]));
  return { box, caption, renderer, scene, camera, mesh, material, skins, landing, turn: 0 };
}

// who: 'hero' or 'monster'; event carries the rolled number, total, armor class and the result.
export function roll(who, name, event) {
  die ??= build();
  const d = die, mine = ++d.turn, crit = event.roll === 20;
  const hit = event.dmg !== null;
  d.material.map = d.skins[who];
  d.material.needsUpdate = true;
  d.box.hidden = false;
  d.box.className = who;
  d.caption.textContent = `${name}...`;
  const target = d.landing[event.roll - 1];
  const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  const spin = new THREE.Quaternion(), started = performance.now();
  let landed = false;
  const frame = now => {
    if (mine !== d.turn) return; // a newer roll has taken over
    const k = Math.min(1, (now - started) / TUMBLE), left = (1 - k) ** 3;
    d.mesh.quaternion.copy(spin.setFromAxisAngle(axis, left * Math.PI * 7)).multiply(target);
    d.mesh.position.y = Math.abs(Math.sin(k * Math.PI * 3)) * left * 0.6;
    if (k === 1 && !landed) {
      landed = true;
      if (crit) { d.material.map = d.skins.crit; d.box.className = `${who} crit`; }
      d.caption.innerHTML = '';
      const sum = document.createElement('span'), result = document.createElement('b');
      sum.textContent = `${event.total} vs ${event.need}`;
      result.textContent = crit && hit ? 'CRITICAL!' : hit ? 'HIT' : 'MISS';
      result.className = hit ? 'yes' : 'no';
      d.caption.append(sum, result);
    }
    d.renderer.render(d.scene, d.camera);
    if (now - started < ROLL_TIME + 150) requestAnimationFrame(frame);
    else d.box.hidden = true;
  };
  requestAnimationFrame(frame);
}
