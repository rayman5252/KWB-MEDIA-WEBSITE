// The 3D scenes: town and dungeon floors, movement and camera.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getModel } from './models.js';
import { THEMES, surface } from './themes.js';
import { chase } from './aggro.js';
import { Dragon } from './boss.js';
import { addTownScenery, CAMERA_LIMIT } from './scenery.js';
import { DepthBlur, SIGNS } from './blur.js';
import { Secrets } from './secrets.js';
import { Atmosphere } from './atmosphere.js';
import { Bats } from './bats.js';

export const TILE = 3;

// The FAL-painted street. Mirrored when repeated, so the seams don't show.
const paving = new Map();
function cobbles(across, along) {
  const key = `${across},${along}`;
  if (!paving.has(key)) {
    const t = new THREE.TextureLoader().load('assets/textures/cobble.jpg');
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping;
    t.repeat.set(across, along);
    t.anisotropy = 8;
    paving.set(key, t);
  }
  return paving.get(key);
}

function noiseTexture(base, mortar, blocks, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = mortar;
  g.fillRect(0, 0, 256, 256);
  const s = 256 / blocks;
  for (let y = 0; y < blocks; y++)
    for (let x = -1; x < blocks; x++) {
      g.fillStyle = base;
      g.globalAlpha = 0.7 + Math.random() * 0.3;
      g.fillRect(x * s + (y % 2) * s / 2 + 2, y * s + 2, s - 4, s - 4);
    }
  g.globalAlpha = 0.18;
  for (let i = 0; i < 1600; i++) {
    g.fillStyle = Math.random() < 0.5 ? '#000' : '#fff';
    g.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}

// A ragged dark-red blot, or a single round drop.
function bloodTexture(blobs) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const dot = (x, y, r) => {
    g.fillStyle = `rgb(${110 + Math.random() * 70}, 0, 0)`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  if (!blobs) dot(64, 64, 60);
  else {
    dot(64, 64, 20);
    for (let i = 0; i < blobs; i++) {
      // Streaks of shrinking drops flung out from the middle.
      const a = Math.random() * Math.PI * 2, far = 18 + Math.random() * 40;
      for (let d = 12; d <= far; d += 6) dot(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, Math.max(2, 10 * (1 - d / far)));
      dot(64 + Math.cos(a) * far, 64 + Math.sin(a) * far, 2 + Math.random() * 3);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// A soft round light, tinted by each sprite that uses it.
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), fade = g.createRadialGradient(32, 32, 1, 32, 32, 32);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export class World {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    // Soft all-round light so the models' own colours show.
    this.environment = new THREE.PMREMGenerator(this.renderer).fromScene(new RoomEnvironment()).texture;
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 200);
    this.scene = new THREE.Scene();
    this.keys = new Set();
    this.yaw = 0;
    this.frozen = true;
    this.things = [];
    this.tweens = [];
    this.time = 0;
    this.onFrame = () => {};

    this.blur = new DepthBlur(this.renderer);
    addEventListener('resize', () => this.resize());
    this.resize();
    addEventListener('keydown', e => this.keys.add(e.code));
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    let drag = null;
    canvas.addEventListener('pointerdown', e => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => {
      if (drag === null || this.frozen) return;
      this.yaw -= (e.clientX - drag) * 0.008;
      drag = e.clientX;
    });
    canvas.addEventListener('pointerup', () => { drag = null; });

    let last = performance.now();
    this.renderer.setAnimationLoop(now => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.update(dt);
      this.draw();
    });
  }

  resize() {
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.blur.resize();
  }

  // Sharp around the hero, soft into the distance. Fights and the dragon reach further back.
  draw() {
    if (!this.hero) return this.renderer.render(this.scene, this.camera);
    const focus = this.camera.position.distanceTo(this.hero.position);
    const huge = this.boss && (this.fighting || this.boss.dead !== null);
    const from = focus + (huge ? 10 : this.fighting ? 6 : this.walls ? 3 : 4);
    this.blur.render(this.scene, this.camera, from, from + (this.walls ? 10 : 16));
  }

  reset(background, fogNear, fogFar, fill) {
    this.scene.traverse(o => { if (o.isInstancedMesh) { o.dispose(); o.geometry.dispose(); } });
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(background);
    this.scene.environment = this.environment;
    this.scene.environmentIntensity = fill;
    this.scene.fog = new THREE.Fog(background, fogNear, fogFar);
    this.things = [];
    this.tweens = [];
    this.boss = null;
    this.walls = null;
    this.secrets = null;
    this.air = this.bats = null;
    this.jolt = this.slow = 0;
    this.portal = null;
    this.cameraLimit = Infinity;
    this.keys.clear();
  }

  addHero(classId, x, z, yaw) {
    this.hero = getModel(`hero_${classId}`, 1.8);
    this.hero.position.set(x, 0, z);
    this.scene.add(this.hero);
    this.yaw = yaw;
    this.snapCamera = true;
  }

  place(name, height, x, z, rot = 0) {
    const o = getModel(name, height);
    o.position.set(x, 0, z);
    o.rotation.y = rot;
    this.scene.add(o);
    return o;
  }

  // A thing the hero can walk up to. radius blocks movement, reach triggers it.
  thing(spec) {
    const t = { radius: 0.7, reach: 2.2, ...spec };
    this.things.push(t);
    return t;
  }

  remove(t) {
    if (t.object) this.scene.remove(t.object);
    this.things = this.things.filter(o => o !== t);
  }

  marker(object, text, color, height) {
    const c = document.createElement('canvas');
    const g = c.getContext('2d'), font = 'bold 30px Georgia';
    g.font = font;
    // As wide as the name needs, so long names are not cut off.
    c.width = Math.max(256, Math.ceil(g.measureText(text).width) + 20); c.height = 64;
    g.font = font; // resizing the canvas clears it
    g.textAlign = 'center';
    g.lineWidth = 6;
    g.strokeStyle = '#000';
    g.strokeText(text, c.width / 2, 42);
    g.fillStyle = color;
    g.fillText(text, c.width / 2, 42);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false }));
    s.scale.set(c.width / 80, 0.8, 1);
    s.position.y = height;
    s.layers.set(SIGNS);
    object.add(s);
  }

  showTown(classId) {
    this.reset('#191824', 18, 55, 0.45);
    this.bounds = 18;
    this.walkable = (x, z) => Math.abs(x) < this.bounds && Math.abs(z) < this.bounds;
    this.scene.add(new THREE.HemisphereLight('#8f9ac0', '#2e261c', 1.1));
    const sun = new THREE.DirectionalLight('#ffe2c8', 1.1);
    sun.position.set(8, 14, 10);
    this.scene.add(sun);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 140),
      new THREE.MeshStandardMaterial({ map: noiseTexture('#3d4a2e', '#343f28', 4, 25) }));
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(5, 80),
      new THREE.MeshStandardMaterial({ map: cobbles(1, 16), color: '#d8cdbd' }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.01, 23);
    this.scene.add(road);
    // Paths from the street to each door, and a cobbled patch round the well.
    for (const [x, z, width, depth] of [[-5, 3, 5, 2.2], [5, 3, 5, 2.2], [-5, -7, 5, 2.2], [4.5, -3, 4, 4]]) {
      const path = new THREE.Mesh(new THREE.PlaneGeometry(width, depth),
        new THREE.MeshStandardMaterial({ map: cobbles(width / 5, depth / 5), color: '#d8cdbd' }));
      path.rotation.x = -Math.PI / 2;
      path.position.set(x, 0.015, z);
      this.scene.add(path);
    }
    for (const o of addTownScenery(this.scene)) this.thing({ reach: 0, ...o });
    this.cameraLimit = CAMERA_LIMIT;

    const building = (name, label, x, z, rot, action, who) => {
      const o = this.place(name, 4.2, x, z, rot);
      this.marker(o, label, '#ffe9b0', 5);
      this.thing({ x, z, radius: 2.4, reach: 4.4, label: action, type: who });
    };
    building('smithy', 'Blacksmith', -9, 3, Math.PI / 2, 'Trade with the blacksmith', 'smith');
    building('store', 'General Store', 9, 3, -Math.PI / 2, 'Shop at the general store', 'store');
    building('tavern', 'The Tavern', -9, -7, Math.PI / 2, 'Rest at the tavern', 'tavern');
    this.place('house', 3.6, 10, -8, -Math.PI / 2);
    this.thing({ x: 10, z: -8, radius: 2.4, reach: 0 });
    // The dungeon arch: no button, just walk into the light.
    this.marker(this.place('gate', 4.2, 0, -15), 'The Dungeon', '#ffe9b0', 5);
    for (const x of [-1.45, 1.45]) this.thing({ x, z: -15, radius: 0.45, reach: 0 }); // the pillars
    this.thing({ x: 0, z: -16.7, radius: 1, reach: 0 });
    this.addPortal(0, -15.35);
    this.place('well', 2, 4.5, -3);
    this.thing({ x: 4.5, z: -3, radius: 1.2, reach: 0 });
    for (const [x, z] of [[-15, 12], [-6, 14], [8, 13], [15, 11], [-16, -2], [16, -1], [-14, -15], [13, -15], [6, -14], [-7, -15]]) {
      this.place('tree', 4, x, z, x);
      this.thing({ x, z, radius: 0.9, reach: 0 });
    }
    this.addHero(classId, 0, 9, 0);
  }

  // A glowing sheet filling the archway. this.portal marks where stepping in counts.
  addPortal(x, z) {
    const shape = new THREE.Shape();
    shape.moveTo(-0.72, 0);
    shape.lineTo(0.72, 0);
    shape.lineTo(0.72, 2.3);
    shape.absarc(0, 2.3, 0.72, 0, Math.PI);
    shape.lineTo(-0.72, 0);
    const uniforms = { uTime: { value: 0 } };
    const sheet = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), new THREE.ShaderMaterial({
      uniforms, transparent: true,
      vertexShader: `varying vec2 vAt;
        void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime; varying vec2 vAt;
        void main() {
          vec2 p = vAt - vec2(0.0, 1.5);
          float d = length(p * vec2(1.3, 0.75)), a = atan(p.y, p.x);
          float swirl = 0.5 + 0.5 * sin(a * 3.0 + d * 7.0 - uTime * 2.6);
          float ripple = 0.5 + 0.5 * sin(d * 11.0 - uTime * 3.4 + sin(a * 5.0 + uTime));
          float heat = clamp(1.25 - d * 0.8, 0.0, 1.0);
          vec3 colour = mix(vec3(0.45, 0.04, 0.0), vec3(1.0, 0.42, 0.05), heat * (0.55 + 0.45 * swirl));
          colour += vec3(1.0, 0.8, 0.35) * (pow(heat, 3.0) + 0.25 * ripple * swirl);
          gl_FragColor = vec4(pow(colour, vec3(2.2)), 0.95);
          #include <colorspace_fragment>
        }`,
    }));
    sheet.position.set(x, 0.02, z);
    sheet.onBeforeRender = () => { uniforms.uTime.value = performance.now() / 1000; };
    this.scene.add(sheet);
    const light = new THREE.PointLight('#ff7a20', 14, 9, 1.6);
    light.position.set(x, 1.6, z + 1.1);
    this.scene.add(light);
    this.portal = { x, z };
  }

  // A townsperson. quests: 'new', 'ready' or null sets the sign over their head.
  addPerson(model, name, x, z, rot, type, quests, height = 1.8) {
    const o = this.place(model, height, x, z, rot);
    const sign = quests === 'ready' ? `? ${name}` : quests === 'new' ? `! ${name}` : name;
    this.marker(o, sign, quests ? '#ffd23a' : '#ffffff', height + 0.6);
    return this.thing({ x, z, radius: height / 3, label: `Talk to ${name}`, type, giver: name, object: o });
  }

  showDungeon(d, classId) {
    const theme = THEMES[d.floor - 1];
    this.reset(theme.sky, 12, 34, 0.25);
    const at = p => [p.x * TILE, p.y * TILE];
    this.walkable = (x, z) => d.grid[Math.round(z / TILE)]?.[Math.round(x / TILE)] === 1;
    this.scene.add(new THREE.HemisphereLight('#6f7098', '#1d140e', 0.8));
    this.lantern = new THREE.PointLight(theme.light, 30, 22, 1.4);
    this.scene.add(this.lantern);

    this.theme = theme;
    this.maze = null;
    this.buildMaze(d);
    this.secrets = new Secrets(this, d);

    const fires = [];
    d.rooms.forEach((r, i) => {
      const x = r.x * TILE, z = r.y * TILE;
      this.place('brazier', 0.9, x, z);
      if (i < 9) {
        const light = new THREE.PointLight('#ff8a30', 14, 14, 1.6);
        light.position.set(x, 2.2, z);
        this.scene.add(light);
        fires.push({ x, z, light });
      } else fires.push({ x, z });
    });

    const stairs = (p, color, label, type) => {
      const [x, z] = at(p);
      const o = new THREE.Group();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.16, 8, 24), new THREE.MeshBasicMaterial({ color }));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.2;
      o.add(ring);
      o.position.set(x, 0, z);
      this.scene.add(o);
      this.marker(o, type === 'up' ? 'Way to town' : 'Stairs down', color, 2.2);
      this.thing({ x, z, radius: 0, reach: 1.6, label, type, object: o });
    };
    stairs(d.stairsUp, '#7fd0ff', 'Return to town', 'up');
    if (d.stairsDown) stairs(d.stairsDown, '#ff9a5a', `Go down to floor ${d.floor + 1}`, 'down');

    for (const c of d.chests) {
      const [x, z] = at(c);
      const object = this.place('chest', 0.9, x, z);
      if (c.quest) this.marker(object, 'Quest', '#ffd23a', 1.8);
      this.thing({ x, z, radius: 0.7, label: 'Open the chest', type: 'chest', data: c, object });
    }
    for (const c of d.captives) {
      const [x, z] = at(c);
      const object = this.place('child', 1.1, x, z);
      this.marker(object, c.name, '#ffd23a', 1.8);
      this.thing({ x, z, radius: 0.5, label: `Rescue ${c.name}`, type: 'captive', data: c, object });
    }
    const heights = { rat: 1, spider: 1.2, goblin: 1.4, skeleton: 1.8, orc: 2.1, wraith: 2, ogre: 2.6, dragon: 4.5 };
    for (const m of d.monsters) {
      const [x, z] = at(m);
      const object = this.place(m.id, heights[m.id] * (m.quest && m.id !== 'dragon' ? 1.35 : 1), x, z);
      if (m.quest) this.marker(object, 'Quest target', '#ff6b5a', heights[m.id] * 1.35 + 0.6);
      const t = this.thing({ x, z, radius: m.id === 'dragon' ? 3 : 0.7, reach: m.id === 'dragon' ? 6 : 2.3,
        type: 'monster', data: m, object, phase: Math.random() * 6 });
      if (m.id === 'dragon') t.boss = this.boss = new Dragon(this.scene, object);
    }
    const [x, z] = at(d.start);
    this.glow ??= glowTexture();
    this.air = new Atmosphere(this.scene, this.glow, fires, this.lantern, { x, z });
    this.bats = new Bats(this.scene, () => this.onSqueak?.());
    // Face the open side of the first room.
    this.addHero(classId, x, z, Math.PI);
  }

  // The floor and wall blocks. An unopened vault is drawn as solid rock and its false wall is left to Secrets.
  buildMaze(d) {
    for (const mesh of this.maze ?? []) { this.scene.remove(mesh); mesh.dispose(); mesh.geometry.dispose(); }
    const v = d.vault && !d.vault.open ? d.vault : null;
    const open = (x, y) => d.grid[y]?.[x] && !(v && Math.abs(x - v.chest.x + v.dx) <= 1 && Math.abs(y - v.chest.y + v.dy) <= 1);
    const floors = [], walls = [];
    for (let y = 0; y < d.h; y++)
      for (let x = 0; x < d.w; x++) {
        if (open(x, y)) floors.push([x, y]);
        else if (!(v && x === v.door.x && y === v.door.y)
          && [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => open(x + dx, y + dy)))) walls.push([x, y]);
      }
    const instanced = (geo, part, cells, height) => {
      const mesh = new THREE.InstancedMesh(geo,
        new THREE.MeshStandardMaterial({ ...surface(this.theme, part), roughness: 0.95 }), cells.length);
      const m = new THREE.Matrix4();
      cells.forEach(([x, y], i) => mesh.setMatrixAt(i, m.makeTranslation(x * TILE, height, y * TILE)));
      this.scene.add(mesh);
      return mesh;
    };
    const ground = instanced(new THREE.PlaneGeometry(TILE, TILE).rotateX(-Math.PI / 2), 'ground', floors, 0);
    this.walls = instanced(new THREE.BoxGeometry(TILE, 2.4, TILE), 'wall', walls, 1.2);
    this.maze = [ground, this.walls];
  }

  blocked(x, z) {
    const r = 0.4;
    if ([[r, r], [-r, r], [r, -r], [-r, -r]].some(([dx, dz]) => !this.walkable(x + dx, z + dz))) return true;
    const p = this.hero.position;
    return this.things.some(t => {
      if (!t.radius) return false;
      const now = Math.hypot(t.x - x, t.z - z);
      // Block only moves that go further into something, so nobody gets stuck.
      return now < t.radius + r && now < Math.hypot(t.x - p.x, t.z - p.z);
    });
  }

  // Plays the hero's attack move over the given seconds. False if the model has none.
  strike(seconds) {
    const strike = this.hero.userData.walk?.strike;
    if (!strike) return false;
    strike.reset().setEffectiveWeight(0).setEffectiveTimeScale(strike.getClip().duration / seconds).play();
    return true;
  }

  // Where the top of an object is on screen, in CSS pixels.
  screenPoint(object) {
    this.camera.updateMatrixWorld();
    const p = object.position.clone();
    p.y = new THREE.Box3().setFromObject(object).max.y + 0.2;
    p.project(this.camera);
    return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight };
  }

  // Blood bursting out of whatever was just hit, then a stain on the floor.
  splat(object, heavy = false) {
    this.blood ??= { drop: bloodTexture(0), splash: bloodTexture(14) };
    const box = new THREE.Box3().setFromObject(object), scene = this.scene;
    const height = box.max.y - object.position.y, size = heavy ? 1.5 : 1;
    const hit = new THREE.Vector3(object.position.x, object.position.y + height * 0.6, object.position.z);
    // Start on the side facing the camera so the body doesn't hide it.
    hit.add(this.camera.position.clone().sub(hit).setLength(0.5));
    const effect = (mesh, seconds, step) => {
      scene.add(mesh);
      this.tweens.push({ t: 0, dur: seconds, step, done: () => { scene.remove(mesh); mesh.material.dispose(); if (mesh.isMesh) mesh.geometry.dispose(); } });
    };
    const sprite = (map) => new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));

    const burst = sprite(this.blood.splash);
    burst.position.copy(hit);
    burst.material.rotation = Math.random() * Math.PI * 2;
    effect(burst, 0.55, k => {
      burst.scale.setScalar(size * (0.5 + 1.4 * (1 - (1 - k) ** 3)));
      burst.material.opacity = Math.min(1, (1 - k) * 1.8);
    });

    for (let i = 0; i < 34 * size; i++) {
      const drop = sprite(this.blood.drop), a = Math.random() * Math.PI * 2, out = 0.6 + Math.random() * 2.6;
      const up = 0.5 + Math.random() * 3.5, seconds = 0.5 + Math.random() * 0.4;
      drop.scale.setScalar((0.05 + Math.random() * 0.11) * size);
      effect(drop, seconds, k => {
        const s = k * seconds;
        drop.position.set(hit.x + Math.cos(a) * out * s, Math.max(0.03, hit.y + up * s - 6 * s * s), hit.z + Math.sin(a) * out * s);
        drop.material.opacity = Math.min(1, (1 - k) * 3);
      });
    }

    const stain = new THREE.Mesh(new THREE.PlaneGeometry(1.7 * size, 1.7 * size),
      new THREE.MeshBasicMaterial({ map: this.blood.splash, color: '#8a8a8a', transparent: true, depthWrite: false }));
    stain.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
    stain.position.set(object.position.x, 0.04, object.position.z);
    effect(stain, 6, k => {
      stain.scale.setScalar(Math.min(1, 0.3 + k * 12));
      stain.material.opacity = Math.min(0.9, (1 - k) * 3);
    });
  }

  // A spell flying from the caster to its target over `seconds`, then bursting.
  cast(kind, from, to, seconds = 0.3) {
    this.glow ??= glowTexture();
    const scene = this.scene;
    const spark = (color, at, size, life, step) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.position.copy(at);
      s.scale.setScalar(size);
      scene.add(s);
      this.tweens.push({ t: 0, dur: life, step: k => step(s, k), done: () => { scene.remove(s); s.material.dispose(); } });
    };
    const start = from.position.clone().setY(1.5);
    const top = new THREE.Box3().setFromObject(to).max.y;
    const end = to.position.clone().setY(Math.min(2.4, to.position.y + (top - to.position.y) * 0.6));
    const rand = () => new THREE.Vector3().randomDirection();
    const burst = (color, count, spread, size, lift = 0) => {
      for (let i = 0; i < count; i++) {
        const v = rand().multiplyScalar(spread * (0.3 + Math.random()));
        spark(color, end, size * (0.5 + Math.random()), 0.5 + Math.random() * 0.4, (s, k) => {
          s.position.copy(end).addScaledVector(v, 1 - (1 - k) ** 2);
          s.position.y += lift * k;
          s.material.opacity = 1 - k;
        });
      }
    };
    // A head with a trail, travelling from a to b; calls done on arrival.
    const bolt = (color, a, b, size, done) => {
      for (let i = 0; i < 12; i++) spark(color, a, size * (1 - i / 16), seconds + i * 0.012, (s, k) => {
        const at = Math.max(0, k * (seconds + i * 0.012) - i * 0.012) / seconds;
        s.position.lerpVectors(a, b, Math.min(1, at));
        if (i === 0 && k === 1) done();
      });
    };

    if (kind === 'lightning') {
      const sky = end.clone().setY(9);
      this.tweens.push({ t: 0, dur: seconds, step: () => {}, done: () => {
        for (let n = 0; n < 3; n++) { // three jagged forks
          let a = sky.clone().add(new THREE.Vector3(n - 1, 0, 0));
          for (let j = 1; j <= 8; j++) {
            const b = sky.clone().lerp(end, j / 8).add(j < 8 ? rand().multiplyScalar(0.7) : new THREE.Vector3());
            for (let q = 0; q < 12; q++) spark('#4f8dff', a.clone().lerp(b, q / 12), 0.24, 0.45, (s, k) => { s.material.opacity = k < 0.3 || (k > 0.5 && k < 0.7) ? 1 : 0.2 * (1 - k); });
            a = b;
          }
        }
        burst('#cfe8ff', 40, 1.6, 0.4);
      } });
    } else if (kind === 'meteor') {
      bolt('#ff7a18', end.clone().add(new THREE.Vector3(3, 8, 2)), end, 2.2, () => {
        burst('#ff5a10', 70, 3, 0.9);
        burst('#ffd060', 30, 1.4, 0.7, 1);
      });
    } else if (kind === 'drain') {
      for (let i = 0; i < 30; i++) { // motes pulled back to the caster
        const off = rand().multiplyScalar(0.8), life = seconds + 0.3 + Math.random() * 0.5;
        spark(i % 2 ? '#b02cff' : '#38ff7a', end, 0.3, life, (s, k) => {
          s.position.lerpVectors(end, start, k * k).addScaledVector(off, Math.sin(k * Math.PI));
          s.material.opacity = Math.min(1, (1 - k) * 4);
        });
      }
    } else if (kind === 'frost') {
      bolt('#8fdcff', start, end, 0.8, () => burst('#bfefff', 50, 1.5, 0.35, -0.6));
    } else bolt('#ff8a20', start, end, 1.1, () => burst('#ff6a10', 45, 1.5, 0.6, 0.5));
  }

  // A spotted trap: a plate ringed in red, so the hero knows to step around it.
  showTrap(trap) {
    if (trap.plate) return;
    const plate = new THREE.Group();
    const flat = (geometry, color, y) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      plate.add(mesh);
    };
    flat(new THREE.CircleGeometry(0.8, 24), '#120c0a', 0.03);
    flat(new THREE.RingGeometry(0.8, 0.98, 32), '#ff3b21', 0.04);
    const inner = { spikes: '#8d929a', flame: '#ff8a20', gas: '#5fe04a' }[trap.kind];
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      const dot = new THREE.CircleGeometry(0.11, 10);
      dot.translate(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0);
      flat(dot, inner, 0.05);
    }
    plate.position.set(trap.x * TILE, 0, trap.y * TILE);
    this.scene.add(plate);
    trap.plate = plate;
  }

  // The trap goes off under the hero.
  springTrap(trap) {
    this.showTrap(trap);
    this.glow ??= glowTexture();
    const at = trap.plate.position;
    if (trap.kind === 'spikes') {
      const iron = new THREE.MeshStandardMaterial({ color: '#9aa0a8', metalness: 0.8, roughness: 0.35 });
      const spikes = new THREE.Group();
      for (let i = 0; i < 12; i++) {
        const a = i * 2.4, r = 0.18 + (i % 4) * 0.17;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.1, 8), iron);
        spike.position.set(Math.cos(a) * r, 0.55, Math.sin(a) * r);
        spikes.add(spike);
      }
      spikes.scale.y = 0.01;
      trap.plate.add(spikes);
      this.tweens.push({ t: 0, dur: 0.18, step: k => { spikes.scale.y = Math.max(0.01, k); }, done: () => {} });
      return;
    }
    const flame = trap.kind === 'flame';
    for (let i = 0; i < 45; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, transparent: true, depthWrite: false,
        color: flame ? (i % 3 ? '#ff5a10' : '#ffd060') : '#4fd62f', blending: flame ? THREE.AdditiveBlending : THREE.NormalBlending }));
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.7;
      const spread = flame ? 0.3 : 1.5, rise = flame ? 1.5 + Math.random() * 2 : 0.4 + Math.random();
      const size = flame ? 0.5 + Math.random() * 0.5 : 0.8 + Math.random() * 0.8, life = 0.6 + Math.random() * (flame ? 0.5 : 1.2);
      this.scene.add(s);
      this.tweens.push({ t: 0, dur: life, step: k => {
        s.position.set(at.x + Math.cos(a) * r * (1 + k * spread), 0.2 + rise * k, at.z + Math.sin(a) * r * (1 + k * spread));
        s.scale.setScalar(size * (0.5 + k));
        s.material.opacity = (flame ? 1 : 0.6) * (1 - k);
      }, done: () => { this.scene.remove(s); s.material.dispose(); } });
    }
  }

  // A quick lunge of one object towards another.
  lunge(from, to, seconds = 0.35) {
    const home = from.position.clone();
    const dir = to.position.clone().sub(home).setLength(0.9);
    this.tweens.push({ t: 0, dur: seconds, step: k => from.position.copy(home).addScaledVector(dir, Math.sin(k * Math.PI)) });
  }

  // Topple over, then fade into the floor.
  fall(object, done) {
    this.tweens.push({ t: 0, dur: 0.7, step: k => { object.rotation.x = -k * k * Math.PI / 2; object.position.y = -k * 0.4; }, done: () => {
      const faded = []; // copies, since monsters of a kind share their materials
      object.traverse(o => {
        if (!o.material) return;
        o.material = o.material.clone();
        o.material.transparent = true;
        faded.push([o.material, o.material.opacity]);
      });
      this.tweens.push({ t: 0, dur: 1.3, step: k => {
        for (const [material, opacity] of faded) material.opacity = opacity * (1 - k);
        object.position.y = -0.4 - k * 0.5;
      }, done: () => { for (const [material] of faded) material.dispose(); done?.(); } });
    } });
  }

  // The weight of a blow: the view jerks, and a critical hit briefly slows everything down.
  impact(strength, crit = false) {
    this.jolt = Math.max(this.jolt, crit ? strength * 2 : strength);
    if (crit) this.slow = 0.7;
  }

  face(t) {
    const p = this.hero.position;
    this.hero.rotation.y = Math.atan2(t.x - p.x, t.z - p.z);
    t.object.rotation.y = Math.atan2(p.x - t.x, p.z - t.z);
  }

  update(dt) {
    if (!this.hero) return;
    if (this.jolt > 0.004) this.jolt *= Math.pow(0.004, dt); else this.jolt = 0;
    if (this.slow > 0) { this.slow -= dt; dt *= 0.3; }
    this.time += dt;
    const p = this.hero.position, k = this.keys;
    let moving = 0;
    if (!this.frozen) {
      this.yaw += ((k.has('KeyA') || k.has('ArrowLeft')) - (k.has('KeyD') || k.has('ArrowRight'))) * 2.6 * dt;
      const move = (k.has('KeyW') || k.has('ArrowUp')) - (k.has('KeyS') || k.has('ArrowDown'));
      moving = move;
      if (move) {
        const step = move * (this.sneaking ? 2.6 : 4.8) * dt, x = p.x - Math.sin(this.yaw) * step, z = p.z - Math.cos(this.yaw) * step;
        if (!this.blocked(x, p.z)) p.x = x;
        if (!this.blocked(p.x, z)) p.z = z;
        p.y = this.hero.userData.walk ? 0 : Math.abs(Math.sin(this.time * 10)) * 0.08;
        // Two footfalls to each walk cycle; without one, go by the clock.
        const gait = this.hero.userData.walk?.action;
        const beat = Math.floor(gait ? gait.time / gait.getClip().duration * 2 : this.time * 3);
        if (beat !== this.beat) { this.beat = beat; this.onStep?.(Boolean(this.sneaking)); }
      } else p.y = 0;
      this.hero.rotation.y = this.yaw + Math.PI;
    }
    const walk = this.hero.userData.walk;
    if (walk) {
      // Ease between standing and walking; play backwards when backing up.
      const weight = walk.action.getEffectiveWeight();
      walk.action.setEffectiveWeight(weight + ((moving ? 1 : 0) - weight) * Math.min(1, dt * 10));
      if (moving) walk.action.timeScale = moving * (this.sneaking ? 0.85 : walk.robe ? 1.25 : 1.5);
      const strike = walk.strike;
      if (strike?.isRunning()) {
        // Ease into and out of the swing so the hero doesn't snap between poses.
        const done = strike.time / strike.getClip().duration;
        strike.setEffectiveWeight(walk.swing * Math.max(0, Math.min(1, done / 0.12, (1 - done) / 0.2)));
      }
      walk.mixer.update(dt);
      if (walk.robe) { // a gentle rise, sway and lean in step with the feet
        const w = walk.action.getEffectiveWeight(), step = walk.action.time / walk.action.getClip().duration * Math.PI * 2;
        walk.robe.position.y = Math.abs(Math.sin(step)) * 0.05 * w;
        walk.robe.rotation.set(0.06 * w, 0, Math.sin(step) * 0.035 * w);
      }
    }
    for (const t of this.things)
      if (t.type === 'monster' && !t.dying) {
        const gait = t.object.userData.walk, charging = t.moving && !this.frozen;
        if (t.boss) { /* the dragon moves itself */ } else if (gait) { // two legs: walk, feet on the floor
          const weight = gait.action.getEffectiveWeight();
          gait.action.setEffectiveWeight(weight + ((charging ? 1 : 0) - weight) * Math.min(1, dt * 8));
          gait.action.timeScale = 1.2;
          gait.mixer.update(dt);
          t.object.position.y = 0;
        } else t.object.position.y = charging ? Math.abs(Math.sin(this.time * 9 + t.phase)) * 0.16 : Math.sin(this.time * 2 + t.phase) * 0.06 + 0.06;
        if (t.mind !== 'unaware' && Math.hypot(t.x - p.x, t.z - p.z) < 9) t.object.rotation.y = Math.atan2(p.x - t.x, p.z - t.z);
      }
    this.boss?.update(dt);
    // A tween may start others as it runs or ends, so those must land in the new list.
    const running = this.tweens;
    this.tweens = [];
    for (const tw of running) {
      tw.t = Math.min(1, tw.t + dt / tw.dur);
      tw.step(tw.t);
      if (tw.t < 1) this.tweens.push(tw);
      else tw.done?.();
    }
    this.lantern?.position.set(p.x, 3, p.z);
    this.secrets?.update(p, this.time);
    this.air?.update(dt, p, this.time);
    this.bats?.update(dt, p, this.yaw, this.frozen || this.fighting); // none set off during a fight
    if (this.air && !this.frozen) this.onAmbience?.(dt, this.fighting);

    // Stand well back for the dragon, and stay there to watch it fall.
    const huge = this.boss && (this.fighting || this.boss.dead !== null);
    // The walls sink into the floor so nothing hides the fight.
    if (this.walls) this.walls.scale.y += ((this.fighting || huge ? 0.04 : 1) - this.walls.scale.y) * Math.min(1, dt * 4);
    const dist = huge ? 10 : 7, side = this.fighting || huge ? 0.6 : 0;
    const want = new THREE.Vector3(p.x + Math.sin(this.yaw + side) * dist, huge ? 7.5 : this.fighting ? 5 : 7.5, p.z + Math.cos(this.yaw + side) * dist);
    want.x = THREE.MathUtils.clamp(want.x, -this.cameraLimit, this.cameraLimit);
    want.z = THREE.MathUtils.clamp(want.z, -this.cameraLimit, this.cameraLimit);
    if (this.snapCamera) { this.camera.position.copy(want); this.snapCamera = false; }
    else this.camera.position.lerp(want, 1 - Math.pow(0.002, dt));
    // In a fight the panel fills the bottom of the screen, so look low to lift the fighters above it.
    const ahead = this.fighting ? 1 : 2;
    this.camera.lookAt(p.x - Math.sin(this.yaw) * ahead, huge ? -0.8 : this.fighting ? -2 : 1, p.z - Math.cos(this.yaw) * ahead);
    // The dragon shakes the room.
    const shake = this.boss?.shake ?? 0;
    if (shake + this.jolt) this.camera.position.add(new THREE.Vector3().randomDirection().multiplyScalar(shake + this.jolt));
    this.onFrame(dt);
  }

  // One monster steps towards the hero, keeping off walls and other things.
  chaseStep(t, dt) {
    const open = (x, z) => {
      const r = 0.5;
      if ([[r, r], [-r, r], [r, -r], [-r, -r]].some(([dx, dz]) => !this.walkable(x + dx, z + dz))) return false;
      return !this.things.some(o => {
        if (o === t || !o.radius) return false;
        const now = Math.hypot(o.x - x, o.z - z);
        return now < o.radius + r && now < Math.hypot(o.x - t.x, o.z - t.z);
      });
    };
    t.moving = chase(t, this.hero.position, dt, open);
    t.object.position.x = t.x;
    t.object.position.z = t.z;
  }

  // The closest thing within reach that does something.
  nearest() {
    const p = this.hero.position;
    let best = null, bestD = Infinity;
    for (const t of this.things) {
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      if (t.type && d < t.reach && d < bestD) { best = t; bestD = d; }
    }
    return best;
  }
}
