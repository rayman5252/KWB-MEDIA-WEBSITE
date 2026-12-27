// The air of a dungeon floor: dust in the lantern light, embers off the braziers, and flames that flicker.
import * as THREE from 'three';

const DUST = 260, PER_FIRE = 9, REACH = 9; // dust stays within REACH of the hero

function cloud(scene, glow, count, color, size, opacity, blending) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({ map: glow, color, size, opacity, blending, transparent: true, depthWrite: false }));
  points.frustumCulled = false;
  scene.add(points);
  return geometry.getAttribute('position');
}

// A wandering brightness around 1, never quite repeating.
export const flicker = (time, seed) => 1 + 0.11 * Math.sin(time * 11 + seed) + 0.07 * Math.sin(time * 23.7 + seed * 3) + 0.05 * Math.sin(time * 5.3 + seed * 7);

const wrap = d => ((d + REACH) % (2 * REACH) + 2 * REACH) % (2 * REACH) - REACH;

export class Atmosphere {
  // fires: [{ x, z, light? }] for every brazier on the floor.
  constructor(scene, glow, fires, lantern, at) {
    this.fires = fires;
    this.lantern = lantern;
    this.lights = fires.filter(f => f.light).map((f, i) => ({ light: f.light, base: f.light.intensity, seed: i * 2.1 }));
    this.lanternBase = lantern.intensity;
    this.dust = cloud(scene, glow, DUST, '#d8c4a0', 0.075, 0.45, THREE.NormalBlending);
    for (let i = 0; i < DUST; i++)
      this.dust.setXYZ(i, at.x + (Math.random() - 0.5) * 2 * REACH, 0.2 + Math.random() * 3.3, at.z + (Math.random() - 0.5) * 2 * REACH);
    this.embers = cloud(scene, glow, fires.length * PER_FIRE, '#ff8a2a', 0.18, 1, THREE.AdditiveBlending);
  }

  update(dt, hero, time) {
    const d = this.dust;
    for (let i = 0; i < DUST; i++) {
      const x = d.getX(i) + Math.sin(time * 0.6 + i) * 0.12 * dt, z = d.getZ(i) + Math.cos(time * 0.5 + i * 1.7) * 0.12 * dt;
      let y = d.getY(i) - 0.05 * dt;
      if (y < 0.15) y = 3.5;
      d.setXYZ(i, hero.x + wrap(x - hero.x), y, hero.z + wrap(z - hero.z));
    }
    d.needsUpdate = true;

    this.fires.forEach((f, n) => {
      for (let i = 0; i < PER_FIRE; i++) {
        const k = (time * (0.35 + (i % 3) * 0.08) + i / PER_FIRE + n * 0.37) % 1, a = i * 2.4 + n + time * 0.8;
        const r = 0.12 + k * 0.45;
        this.embers.setXYZ(n * PER_FIRE + i, f.x + Math.cos(a) * r, k > 0.93 ? -5 : 1 + k * 2.1, f.z + Math.sin(a) * r);
      }
    });
    this.embers.needsUpdate = true;

    for (const l of this.lights) l.light.intensity = l.base * flicker(time, l.seed);
    this.lantern.intensity = this.lanternBase * (1 + (flicker(time, 9) - 1) * 0.5);
  }
}
