// The village backdrop: palisade, outlying cottages, forest and street clutter.
// Everything is a very simple shape drawn in batches, so it costs little.
import * as THREE from 'three';

export const WALL = 19.5;
export const CAMERA_LIMIT = 21; // nothing taller than the wall sits inside this, so the view stays clear

export function addTownScenery(scene) {
  let seed = 7;
  const rand = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const obstacles = [];
  const dummy = new THREE.Object3D();

  // One draw call for every copy of a shape. spots: {x, y, z, ry, rz, sx, sy, sz, color}
  const batch = (geometry, color, spots, glow = false) => {
    const material = glow ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true });
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    spots.forEach((s, i) => {
      dummy.position.set(s.x, s.y ?? 0, s.z);
      dummy.rotation.set(0, s.ry ?? 0, s.rz ?? 0);
      dummy.scale.set(s.sx ?? 1, s.sy ?? s.sx ?? 1, s.sz ?? s.sx ?? 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (s.shade) mesh.setColorAt(i, new THREE.Color(s.shade, s.shade, s.shade));
    });
    scene.add(mesh);
  };
  const lift = (spots, y) => spots.map(s => ({ ...s, y: (s.y ?? 0) + y * (s.sy ?? s.sx ?? 1) }));

  // Palisade of sharpened logs all round, with a shut gate where the road leaves.
  const logs = [];
  for (let d = -WALL; d <= WALL; d += 0.55)
    for (const [x, z] of [[d, -WALL], [d, WALL], [-WALL, d], [WALL, d]])
      if (!(z === WALL && Math.abs(x) < 2.8)) logs.push({ x, z, sy: rand(0.85, 1.1), sx: 1, shade: rand(0.65, 1) });
  batch(new THREE.CylinderGeometry(0.27, 0.3, 1.5, 6), '#5a4330', lift(logs, 0.75));
  batch(new THREE.ConeGeometry(0.27, 0.45, 6), '#6b5138', lift(logs, 1.72));
  batch(new THREE.BoxGeometry(0.5, 2.6, 0.5), '#46331f', [-2.8, 2.8].map(x => ({ x, y: 1.3, z: WALL })));
  batch(new THREE.BoxGeometry(5.4, 1.4, 0.2), '#3a2a1a', [{ x: 0, y: 0.75, z: WALL }]);
  batch(new THREE.BoxGeometry(5.6, 0.16, 0.3), '#1f1a16', [0.4, 1.15].map(y => ({ x: 0, y, z: WALL })));

  // Cottages beyond the wall, so the village seems to carry on.
  const homes = [[-24, 14], [-25, 4], [-23, -6], [-25, -18], [-15, -24], [-5, -25], [7, -24], [17, -25], [24, -15], [25, -3], [23, 8], [25, 18], [14, 24], [-13, 25], [-23, 24], [9, 31], [-9, 33]]
    .map(([x, z]) => ({ x, z, ry: Math.atan2(-x, -z) + rand(-0.3, 0.3), sx: rand(0.85, 1.2), shade: rand(0.7, 1) }));
  batch(new THREE.BoxGeometry(3.4, 2.2, 2.8), '#8a7e6c', lift(homes, 1.1));
  batch(new THREE.ConeGeometry(2.75, 1.9, 4).rotateY(Math.PI / 4).scale(1.05, 1, 0.9), '#3b3036', lift(homes, 3.1));
  batch(new THREE.BoxGeometry(0.4, 1.2, 0.4).translate(0.9, 0, 0), '#4a4048', lift(homes, 3.4));
  for (const x of [-0.9, 0.9]) batch(new THREE.BoxGeometry(0.5, 0.55, 0.05).translate(x, 0, 1.42), '#ffbe5c', lift(homes, 1.2), true);
  batch(new THREE.BoxGeometry(0.65, 1.2, 0.05).translate(0, 0, 1.42), '#2a1c12', lift(homes, 0.6));

  // Pine forest out to the horizon.
  const pines = [];
  for (let gx = -52; gx <= 52; gx += 2.6)
    for (let gz = -52; gz <= 56; gz += 2.6) {
      const x = gx + rand(-1.1, 1.1), z = gz + rand(-1.1, 1.1), edge = Math.max(Math.abs(x), Math.abs(z));
      if (edge < 22.5 || (z > 0 && Math.abs(x) < 4) || homes.some(h => Math.hypot(h.x - x, h.z - z) < 3.4)) continue;
      if (edge < 28 && rand() < 0.35) continue;
      pines.push({ x, z, ry: rand(0, 6), sx: rand(0.8, 1.45), shade: rand(0.55, 1) });
    }
  batch(new THREE.CylinderGeometry(0.18, 0.28, 1.2, 5), '#3d2e22', lift(pines, 0.6));
  batch(new THREE.ConeGeometry(1.45, 2.4, 6), '#27402f', lift(pines, 2.1));
  batch(new THREE.ConeGeometry(1.05, 2.1, 6), '#2e4a36', lift(pines, 3.3));

  // Grass tufts and stones break up the flat ground.
  const tufts = [], stones = [];
  for (let i = 0; i < 1400; i++) {
    const x = rand(-19, 19), z = rand(-19, 19);
    if (Math.abs(x) < 2.9) continue;
    tufts.push({ x, y: 0.1, z, ry: rand(0, 6), rz: rand(-0.3, 0.3), sx: rand(0.6, 1.5), shade: rand(0.7, 1.2) });
    if (i % 9 === 0) stones.push({ x: x + rand(-1, 1), y: 0.03, z: z + rand(-1, 1), ry: rand(0, 6), sx: rand(0.5, 1.6), sy: 0.6, shade: rand(0.6, 1) });
  }
  batch(new THREE.ConeGeometry(0.09, 0.28, 3), '#506238', tufts);
  batch(new THREE.DodecahedronGeometry(0.14), '#6d6a66', stones);

  // Lamp posts along the street. Their glow is painted on, not a real light.
  const lamps = [];
  for (const z of [13, 6, -5, -9.5]) for (const x of [-3.1, 3.1]) lamps.push({ x, z });
  batch(new THREE.CylinderGeometry(0.07, 0.11, 2.4, 6), '#241c16', lift(lamps, 1.2));
  batch(new THREE.OctahedronGeometry(0.22), '#ffc466', lift(lamps, 2.55), true);
  const halo = document.createElement('canvas');
  halo.width = halo.height = 64;
  const g = halo.getContext('2d'), fade = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,180,80,0.55)');
  fade.addColorStop(1, 'rgba(255,140,40,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  const glowMap = new THREE.CanvasTexture(halo);
  glowMap.colorSpace = THREE.SRGBColorSpace;
  const glow = new THREE.SpriteMaterial({ map: glowMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const pool = new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.45 });
  const disc = new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2);
  for (const l of lamps) {
    const s = new THREE.Sprite(glow);
    s.position.set(l.x, 2.55, l.z);
    s.scale.setScalar(1.7);
    const floor = new THREE.Mesh(disc, pool);
    floor.position.set(l.x, 0.03, l.z);
    scene.add(s, floor);
    obstacles.push({ x: l.x, z: l.z, radius: 0.2 });
  }

  // Barrels and crates beside the buildings.
  const barrels = [], crates = [];
  for (const [x, z] of [[-9, 6.3], [9.2, 6.3], [-9.2, -10.3], [10, -11.2], [-4, -15.5]]) {
    barrels.push({ x, z, shade: rand(0.8, 1) }, { x: x + 0.75, z: z + rand(-0.2, 0.2), sx: 0.85, shade: rand(0.7, 1) });
    crates.push({ x: x - 0.9, z, ry: rand(0, 1), shade: rand(0.8, 1.1) });
    obstacles.push({ x, z, radius: 1.1 });
  }
  batch(new THREE.CylinderGeometry(0.33, 0.33, 0.9, 9), '#6a4a2a', lift(barrels, 0.45));
  batch(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 9), '#2a2622', [0.2, 0.7].flatMap(y => lift(barrels, y)));
  batch(new THREE.BoxGeometry(0.75, 0.75, 0.75), '#7a5c38', lift(crates, 0.38));

  return obstacles;
}
