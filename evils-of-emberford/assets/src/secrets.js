// Hidden compartments in the walls, and a false wall with a vault behind it.
import * as THREE from 'three';

const TILE = 3;

// A patch of stonework with one block that doesn't sit right.
function stoneTexture(door) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const [x, y, w, h] = door ? [30, 10, 68, 112] : [34, 46, 60, 36];
  g.strokeStyle = '#000';
  g.lineWidth = 4;
  g.strokeRect(x, y, w, h);
  g.strokeStyle = 'rgba(255,236,200,0.75)'; // worn edge catching the light
  g.lineWidth = 2;
  g.strokeRect(x + 3, y + 3, w - 6, h - 6);
  g.beginPath(); // a crack
  g.moveTo(x + w - 2, y + 4);
  g.lineTo(x + w + 10, y - 6);
  g.lineTo(x + w + 8, y - 16);
  g.stroke();
  g.fillStyle = 'rgba(230,210,170,0.8)'; // grit fallen from the joint
  for (let i = 0; i < 26; i++) g.fillRect(x + Math.random() * w, y + h + 3 + Math.random() * 9, 2, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// What Detect Magic shows: the same block, lit from inside.
function glowTexture(door) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const [x, y, w, h] = door ? [30, 10, 68, 112] : [34, 46, 60, 36];
  g.shadowColor = '#fff';
  g.shadowBlur = 16;
  g.fillStyle = 'rgba(255,255,255,0.4)';
  g.fillRect(x, y, w, h);
  g.strokeStyle = '#fff';
  g.lineWidth = 6;
  g.strokeRect(x, y, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Secrets {
  constructor(world, floor) {
    this.world = world;
    this.floor = floor;
    this.group = new THREE.Group(); // sinks with the walls during fights
    world.scene.add(this.group);
    this.list = [];
    for (const data of floor.secrets) this.add(data);
    if (floor.vault) {
      const v = floor.vault;
      const block = new THREE.Mesh(new THREE.BoxGeometry(TILE, 2.4, TILE), world.walls.material.clone());
      block.position.set(v.door.x * TILE, 1.2, v.door.y * TILE);
      this.group.add(block);
      this.add(v).block = block;
    }
  }

  add(data) {
    const door = Boolean(data.door);
    // The point on the wall face, a hair proud of the stone.
    const x = (data.x + data.dx * 0.49) * TILE, z = (data.y + data.dy * 0.49) * TILE;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4),
      new THREE.MeshBasicMaterial({ map: stoneTexture(door), transparent: true, depthWrite: false, opacity: 0.1 }));
    plate.position.set(x, door ? 1.15 : 1.1, z);
    plate.rotation.y = Math.atan2(-data.dx, -data.dy);
    this.group.add(plate);
    // A twinkle above the wall, so a clue on the far side of it isn't missed.
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ffe9b0', transparent: true, depthWrite: false, opacity: 0 }));
    glint.position.set(x - data.dx * 0.15, 2.7, z - data.dy * 0.15);
    this.group.add(glint);
    const thing = this.world.thing({ x, z, radius: 0, reach: 2, type: 'secret', data,
      label: door ? 'Push the loose wall' : 'Open the hidden compartment' });
    const entry = { data, plate, glint, thing, seen: false, glow: glowTexture(door) };
    this.list.push(entry);
    return entry;
  }

  update(hero, time) {
    this.group.scale.y = this.world.walls.scale.y;
    for (const s of this.list) {
      const gap = Math.hypot(s.thing.x - hero.x, s.thing.z - hero.z);
      const close = THREE.MathUtils.clamp((6 - gap) / 3.5, 0, 1); // barely there far off, plain up close
      if (s.data.found) { // lit by Detect Magic
        const pulse = 0.75 + 0.25 * Math.sin(time * 4);
        s.plate.material.map = s.glow;
        s.plate.material.color.set('#5fd8ff');
        s.plate.material.opacity = pulse;
        s.glint.material.color.set('#5fd8ff');
        s.glint.material.opacity = pulse;
        s.glint.scale.setScalar(0.3);
      } else {
        s.plate.material.opacity = 0.08 + 0.92 * close * close;
        const twinkle = Math.max(0, Math.sin(time * 3 + s.thing.x) ** 9);
        s.glint.material.opacity = close * twinkle;
        s.glint.scale.setScalar(0.14 * twinkle);
      }
    }
  }

  // True once for each secret, when the hero first gets close to it.
  noticed(hero) {
    const s = this.list.find(s => !s.seen && !s.data.found && Math.hypot(s.thing.x - hero.x, s.thing.z - hero.z) < 2.6);
    if (s) s.seen = true;
    return Boolean(s);
  }

  // Detect Magic: everything hidden within a few squares lights up and stays lit.
  detect() {
    const p = this.world.hero.position;
    const near = this.list.filter(s => Math.hypot(s.thing.x - p.x, s.thing.z - p.z) < 4.5 * TILE);
    for (const s of near) s.data.found = true;
    return near.length;
  }

  drop(entry) {
    this.group.remove(entry.plate, entry.glint);
    this.list = this.list.filter(s => s !== entry);
    this.world.remove(entry.thing);
    entry.data.done = true;
  }

  // A compartment has been emptied: leave a dark hole where the stone was.
  empty(thing) {
    const entry = this.list.find(s => s.thing === thing), plate = entry.plate;
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.7), new THREE.MeshBasicMaterial({ color: '#050403' }));
    hole.position.copy(plate.position);
    hole.rotation.copy(plate.rotation);
    this.group.add(hole);
    this.drop(entry);
  }

  openVault(thing) {
    const entry = this.list.find(s => s.thing === thing), v = this.floor.vault, block = entry.block;
    this.drop(entry);
    v.open = true;
    this.floor.grid[v.door.y][v.door.x] = 1;
    this.world.buildMaze(this.floor);
    this.world.tweens.push({ t: 0, dur: 1.4, step: k => { block.position.y = 1.2 - 2.5 * k; }, done: () => this.group.remove(block) });
    const x = v.chest.x * TILE, z = v.chest.y * TILE;
    const object = this.world.place('chest', 0.9, x, z);
    object.rotation.y = Math.atan2(-v.dx, -v.dy);
    this.world.thing({ x, z, radius: 0.7, label: 'Open the chest', type: 'chest', data: { vault: true }, object });
  }
}
