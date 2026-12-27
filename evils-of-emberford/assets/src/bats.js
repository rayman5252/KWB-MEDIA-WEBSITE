// Now and then a bat, or a few, flaps across the view. Built from a handful of triangles.
import * as THREE from 'three';

const skin = new THREE.MeshBasicMaterial({ color: '#0b0709', side: THREE.DoubleSide, fog: false });
const flat = points => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(([x, z]) => [x, 0, z]), 3));
  return g;
};
// One wing reaching along +x, with the scalloped trailing edge; the nose points along +z.
const WING = flat([[0, 0.1], [0.3, 0.22], [0.3, -0.02], [0, 0.1], [0.3, -0.02], [0, -0.14],
  [0.3, 0.22], [0.75, 0.06], [0.5, -0.06], [0.3, 0.22], [0.5, -0.06], [0.3, -0.02], [0.3, -0.02], [0.22, -0.2], [0, -0.14]]);
const BODY = flat([[0, 0.3], [0.08, 0], [-0.08, 0], [0.08, 0], [0, -0.22], [-0.08, 0],
  [0.02, 0.22], [0.09, 0.36], [0.07, 0.18], [-0.02, 0.22], [-0.09, 0.36], [-0.07, 0.18]]); // the ears

function bat() {
  const body = new THREE.Group(), left = new THREE.Group(), right = new THREE.Group();
  left.add(new THREE.Mesh(WING, skin));
  right.add(new THREE.Mesh(WING, skin));
  right.scale.x = -1;
  body.add(new THREE.Mesh(BODY, skin), left, right);
  return { body, left, right };
}

export class Bats {
  constructor(scene, onSqueak) {
    this.scene = scene;
    this.onSqueak = onSqueak;
    this.flying = [];
    this.wait = 5 + Math.random() * 10; // seconds until the first
  }

  // One to three bats cross over the hero, from one side of the view to the other.
  release(hero, yaw) {
    const side = Math.random() < 0.5 ? 1 : -1, across = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(side);
    const ahead = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    for (let i = 0, n = 1 + Math.floor(Math.random() * 3); i < n; i++) {
      const from = hero.clone().addScaledVector(across, -9 - i * 1.3).addScaledVector(ahead, Math.random() * 3 - 0.5);
      from.y = 2.8 + Math.random();
      const way = across.clone().addScaledVector(ahead, Math.random() * 0.6 - 0.3).normalize();
      const b = bat();
      b.body.scale.setScalar(0.8 + Math.random() * 0.35);
      b.body.position.copy(from);
      b.body.rotation.y = Math.atan2(way.x, way.z);
      this.scene.add(b.body);
      this.flying.push({ ...b, from, way, gone: 0, speed: 6.5 + Math.random() * 2, seed: Math.random() * 6 });
    }
    this.onSqueak?.();
  }

  update(dt, hero, yaw, quiet) {
    if (!quiet && (this.wait -= dt) <= 0) {
      this.wait = 18 + Math.random() * 30;
      this.release(hero, yaw);
    }
    this.flying = this.flying.filter(b => {
      b.gone += dt * b.speed;
      const flap = Math.sin(b.gone * 3.4 + b.seed) * 0.85;
      b.left.rotation.z = flap;
      b.right.rotation.z = -flap;
      b.body.position.copy(b.from).addScaledVector(b.way, b.gone);
      b.body.position.y += Math.sin(b.gone * 0.9 + b.seed) * 0.45 - flap * 0.08; // bobbing, never in a straight line
      if (b.gone < 22) return true;
      this.scene.remove(b.body);
      return false;
    });
  }
}
