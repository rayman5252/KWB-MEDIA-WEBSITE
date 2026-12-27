// FAL-made models where they exist, simple shape stand-ins where they don't.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { hangRobe } from './robe.js';

const loaded = new Map();
const walks = new Map(); // walk cycles for rigged models
const attacks = new Map();
let specs = {};

export async function loadModels(onProgress = () => {}) {
  specs = (await (await fetch('assets/list.json')).json()).models;
  const have = await fetch('assets/models/index.json').then(r => r.json()).catch(() => []);
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(have.filter(n => specs[n]).map(async name => {
    try {
      // A rigged copy with a walk cycle is used in place of the still model when there is one.
      const rigged = have.includes(`${name}_walk`);
      const gltf = await loader.loadAsync(`assets/models/${name}${rigged ? '_walk' : ''}.glb`);
      loaded.set(name, gltf.scene);
      if (rigged && gltf.animations[0]) {
        if (specs[name].robe) hangRobe(gltf.scene, gltf.animations[0]);
        if (specs[name].upright !== undefined) standTall(gltf.scene, gltf.animations[0], specs[name].upright);
        walks.set(name, gltf.animations[0]);
      }
      if (rigged && have.includes(`${name}_attack`)) {
        const clip = (await loader.loadAsync(`assets/models/${name}_attack.glb`)).animations[0];
        if (clip) attacks.set(name, inPlace(clip));
      }
    } catch (e) {
      console.warn(`Model ${name} failed to load; using a stand-in.`, e);
    }
    onProgress(++done, have.length);
  }));
}

// The stock walk hunches a heavily armored figure. Carry everything above the hips as it is when
// standing, then lean the lower back by `lean` radians (negative straightens up).
function standTall(scene, walk, lean) {
  for (const track of walk.tracks) {
    const [bone, property] = track.name.split('.');
    if (property !== 'quaternion' || !/^(Spine0?[12]?|neck|Head|(Left|Right)(Shoulder|Arm|ForeArm|Hand))$/.test(bone)) continue;
    const rest = scene.getObjectByName(bone).quaternion.clone();
    if (bone === 'Spine02') rest.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), lean));
    for (let i = 0; i < track.values.length; i += 4) rest.toArray(track.values, i);
  }
}

// Some library moves step forward; hold the hips over the starting spot.
function inPlace(clip) {
  for (const track of clip.tracks)
    if (track.name === 'Hips.position')
      for (let i = 3; i < track.values.length; i += 3) {
        track.values[i] = track.values[0];
        track.values[i + 2] = track.values[2];
      }
  return clip;
}

const mat = color => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true });
function part(group, geo, color, x, y, z) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  group.add(m);
  return m;
}

function standIn(shape, color) {
  const g = new THREE.Group();
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  if (shape === 'person') {
    part(g, new THREE.CylinderGeometry(0.25, 0.42, 1, 7), color, 0, 0.75, 0);
    part(g, new THREE.IcosahedronGeometry(0.27, 0), '#d8ab87', 0, 1.5, 0);
    part(g, box(0.16, 0.3, 0.2), '#3a2c22', -0.16, 0.15, 0);
    part(g, box(0.16, 0.3, 0.2), '#3a2c22', 0.16, 0.15, 0);
    part(g, box(0.08, 0.8, 0.08), '#b9bcc4', 0.45, 0.95, 0.1);
    part(g, box(0.07, 0.07, 0.07), '#111111', -0.09, 1.53, 0.24);
    part(g, box(0.07, 0.07, 0.07), '#111111', 0.09, 1.53, 0.24);
  } else if (shape === 'beast') {
    part(g, new THREE.IcosahedronGeometry(0.6, 0), color, 0, 0.6, -0.1).scale.set(1, 0.75, 1.35);
    part(g, new THREE.IcosahedronGeometry(0.35, 0), color, 0, 0.8, 0.75);
    for (const x of [-0.55, 0.55]) for (const z of [-0.45, 0.35]) part(g, box(0.14, 0.45, 0.14), color, x, 0.22, z);
    part(g, box(0.08, 0.08, 0.08), '#ff3322', -0.14, 0.9, 1.05);
    part(g, box(0.08, 0.08, 0.08), '#ff3322', 0.14, 0.9, 1.05);
  } else if (shape === 'building') {
    part(g, box(3, 2, 2.6), color, 0, 1, 0);
    part(g, new THREE.ConeGeometry(2.5, 1.5, 4), '#5a2a22', 0, 2.75, 0).rotation.y = Math.PI / 4;
    part(g, box(0.7, 1.2, 0.1), '#2b1a10', 0, 0.6, 1.33);
    for (const x of [-0.95, 0.95]) part(g, box(0.5, 0.5, 0.1), '#ffd98a', x, 1.25, 1.33);
  } else if (shape === 'gate') {
    for (const x of [-1.5, 1.5]) part(g, box(0.9, 3.4, 1.1), color, x, 1.7, 0);
    part(g, box(4.4, 0.9, 1.3), color, 0, 3.7, 0);
    part(g, box(2.1, 3.2, 0.2), '#050307', 0, 1.6, -0.2);
  } else if (shape === 'tree') {
    part(g, new THREE.CylinderGeometry(0.18, 0.28, 1.2, 6), '#5b4027', 0, 0.6, 0);
    part(g, new THREE.IcosahedronGeometry(1, 0), color, 0, 1.9, 0);
  } else if (shape === 'brazier') {
    part(g, new THREE.CylinderGeometry(0.1, 0.25, 1, 6), color, 0, 0.5, 0);
    part(g, new THREE.CylinderGeometry(0.4, 0.2, 0.3, 8), color, 0, 1.1, 0);
    const flame = part(g, new THREE.ConeGeometry(0.28, 0.6, 6), '#ff9a2a', 0, 1.5, 0);
    flame.material.emissive.set('#ff7a10');
  } else {
    part(g, box(1.1, 0.6, 0.8), color, 0, 0.3, 0);
    part(g, box(1.16, 0.2, 0.86), '#caa23a', 0, 0.7, 0);
  }
  return g;
}

// A model standing on the ground, centred, scaled to the given height.
export function getModel(name, height) {
  const spec = specs[name] ?? { shape: 'box', color: '#888888' };
  const inner = loaded.has(name) ? cloneSkinned(loaded.get(name)) : standIn(spec.shape, spec.color);
  // A moving skeleton can leave its resting bounds, so don't let it be culled.
  inner.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
  inner.rotation.y = spec.yaw ?? 0;
  inner.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(inner, walks.has(name));
  const size = bounds.getSize(new THREE.Vector3()), c = bounds.getCenter(new THREE.Vector3());
  const scale = height / (size.y || 1);
  inner.position.set(-c.x, -bounds.min.y, -c.z);
  const scaler = new THREE.Group();
  scaler.scale.setScalar(scale);
  scaler.add(inner);
  const outer = new THREE.Group();
  outer.add(scaler);
  if (walks.has(name)) {
    const mixer = new THREE.AnimationMixer(inner), action = mixer.clipAction(walks.get(name));
    action.setEffectiveWeight(0).play();
    outer.userData.walk = { mixer, action };
    if (spec.robe) outer.userData.walk.robe = scaler; // swayed by hand as it walks
    if (attacks.has(name)) {
      const strike = mixer.clipAction(attacks.get(name));
      strike.setLoop(THREE.LoopOnce);
      outer.userData.walk.strike = strike;
      outer.userData.walk.swing = spec.swing ?? 1; // how much of the attack move to use
    }
  }
  // Generated braziers are made unlit: the fire is added here so it glows properly.
  if (name === 'brazier' && loaded.has(name)) {
    const width = size.x * scale;
    for (const [r, h, color] of [[0.16, 0.45, '#ff6a10'], [0.09, 0.62, '#ffb040']]) {
      const flame = new THREE.Mesh(new THREE.ConeGeometry(r * width, h * width, 7),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
      // Flicker each time it is drawn.
      flame.onBeforeRender = () => { flame.scale.y = 1 + Math.sin(performance.now() / 90 + flame.id) * 0.18; };
      flame.position.y = height * 0.85 + (h * width) / 2;
      outer.add(flame);
    }
  }
  return outer;
}
