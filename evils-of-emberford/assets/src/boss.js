// Vorrak, the dragon. The still model is bent on the graphics card (wings, neck, tail, chest),
// and all its fire and embers are one batch of points, so it stays cheap.
import * as THREE from 'three';

const BEND = `
uniform float uTime, uFlap, uRear, uStrike, uHurt, uDroop;
uniform mat4 toDragon, fromDragon;
vec3 bend(vec3 p) {
  float side = p.x < 0.0 ? -1.0 : 1.0;
  float wing = smoothstep(0.65, 1.5, abs(p.x)) * smoothstep(1.35, 2.1, p.y);
  float neck = smoothstep(0.6, 2.2, p.z) * smoothstep(1.0, 1.8, p.y) * (1.0 - wing);
  float tail = smoothstep(0.6, 3.2, -p.z);
  float chest = exp(-(pow(p.z - 0.4, 2.0) + pow(p.y - 1.7, 2.0))) * (1.0 - wing);
  // wings swing about the shoulders; the tips lag behind the roots
  float a = (uFlap + 0.12 * sin(uTime * 1.6 - abs(p.x))) * wing * side;
  vec2 d = p.xy - vec2(0.65 * side, 2.3);
  p.xy = vec2(0.65 * side, 2.3) + mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
  p.x += neck * (sin(uTime * 0.8) * 0.28 + sin(uTime * 31.0) * 0.1 * uHurt);
  p.y += neck * (sin(uTime * 1.3) * 0.12 + uRear * 1.0 - uStrike * 0.45 - uDroop * 1.6);
  p.z += neck * (uStrike * 0.8 - uRear * 0.55 - uHurt * 0.4);
  p.x += sin(uTime * 1.7 + p.z * 1.5) * 0.75 * tail * tail * (1.0 - uDroop);
  p.y += max(0.0, sin(uTime * 1.1 + p.z)) * 0.25 * tail * tail;
  p.x *= 1.0 + 0.06 * chest * sin(uTime * 1.6);
  p.y += 0.05 * chest * sin(uTime * 1.6);
  return p;
}
`;

const MOUTH = new THREE.Vector3(0, 2.05, 2.95); // in the dragon's own space
const MAX = 700;

// Rises to 1 and falls back over the life of an action (k from 0 to 1).
const swell = (k, attack = 0.25, release = 0.3) => Math.max(0, Math.min(1, k / attack, (1 - k) / release));

export class Dragon {
  constructor(scene, object) {
    this.scene = scene;
    this.object = object;
    this.time = 0;
    this.acts = {};
    this.shake = 0;
    this.dead = null;
    this.u = Object.fromEntries(['uTime', 'uFlap', 'uRear', 'uStrike', 'uHurt', 'uDroop'].map(n => [n, { value: 0 }]));

    object.updateMatrixWorld(true);
    object.traverse(mesh => {
      if (!mesh.isMesh) return;
      const toDragon = object.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
      mesh.material = mesh.material.clone();
      mesh.material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, this.u, { toDragon: { value: toDragon }, fromDragon: { value: toDragon.clone().invert() } });
        shader.vertexShader = BEND + shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed = (fromDragon * vec4(bend((toDragon * vec4(transformed, 1.0)).xyz), 1.0)).xyz;');
      };
      mesh.material.customProgramCacheKey = () => 'dragon';
      mesh.frustumCulled = false;
    });

    this.parts = [];
    const geo = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['color', 3], ['size', 1]])
      geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(MAX * size), size));
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { scale: { value: 500 } },
      vertexShader: `attribute float size; attribute vec3 color; uniform float scale; varying vec3 c;
        void main() { c = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 c; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(pow(c * (1.0 - d * d), vec3(2.2)), 1.0);
        #include <colorspace_fragment>
        }`,
    }));
    this.points.frustumCulled = false;
    this.points.onBeforeRender = renderer => { this.points.material.uniforms.scale.value = renderer.getDrawingBufferSize(new THREE.Vector2()).y; };
    this.light = new THREE.PointLight('#ff5a18', 12, 16, 1.5);
    scene.add(this.points, this.light);
  }

  spark(position, velocity, life, size, gravity = 0) {
    if (this.parts.length < MAX) this.parts.push({ p: position, v: velocity, age: 0, life, size, gravity });
  }

  burst(at, count, speed, size) {
    for (let i = 0; i < count; i++)
      this.spark(at.clone(), new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.3 + Math.random())), 0.6 + Math.random() * 0.9, size, 3);
  }

  roar() { this.acts.roar = { t: 0, dur: 1.8 }; }
  hurt(heavy) { this.acts.hurt = { t: 0, dur: heavy ? 0.8 : 0.5 }; }
  breathe(target) { this.acts.breath = { t: 0, dur: 1.3, target: new THREE.Vector3(target.x, 1.1, target.z) }; }
  die() { this.dead = 0; this.acts = {}; }

  update(dt) {
    this.time += dt;
    const k = {};
    for (const [name, a] of Object.entries(this.acts)) {
      a.t += dt;
      k[name] = a.t / a.dur;
      if (a.t >= a.dur) { delete this.acts[name]; delete k[name]; }
    }
    const roar = k.roar === undefined ? 0 : swell(k.roar);
    const breath = k.breath;
    // Breathing fire: rear back first, then throw the head forward.
    const rear = breath === undefined ? 0 : swell(breath / 0.35, 0.8, 0.4);
    const strike = breath === undefined ? 0 : swell((breath - 0.25) / 0.75, 0.2, 0.35);
    const hurt = k.hurt === undefined ? 0 : swell(k.hurt, 0.15, 0.6);
    const droop = this.dead === null ? 0 : Math.min(1, (this.dead += dt) / 1.6);
    const flare = Math.max(roar, rear, strike * 0.7);

    this.u.uTime.value = this.time;
    this.u.uRear.value = Math.max(rear, roar);
    this.u.uStrike.value = strike;
    this.u.uHurt.value = hurt;
    this.u.uDroop.value = droop;
    this.u.uFlap.value = Math.sin(this.time * (1.5 + 7 * roar)) * (0.14 + 0.3 * roar) + flare * 0.35 - droop * 1.1;

    const body = this.object;
    body.position.y = this.dead === null ? roar * 0.25 : -droop * 0.5;
    body.rotation.z = this.dead === null ? Math.sin(this.time * 40) * 0.015 * hurt : droop * droop * 0.45;
    body.updateMatrixWorld();

    this.shake = Math.max(roar * 0.16, strike * 0.07, this.dead === null ? 0 : (1 - droop) * 0.2);
    const mouth = body.localToWorld(MOUTH.clone().add(new THREE.Vector3(Math.sin(this.time * 0.8) * 0.28, rear * 1.0 - strike * 0.45, strike * 0.8 - rear * 0.55)));

    if (strike > 0.3) {
      const aim = this.acts.breath.target.clone().sub(mouth), far = aim.length();
      aim.normalize();
      for (let i = 0; i < 14; i++) { // a widening cone of flame
        const spread = new THREE.Vector3().randomDirection().multiplyScalar(0.26);
        const speed = far / 0.42 * (0.35 + Math.random() * 0.85);
        this.spark(mouth.clone(), aim.clone().add(spread).multiplyScalar(speed), 0.4 + Math.random() * 0.25, 0.65);
      }
    }
    if (this.dead === null) {
      if (Math.random() < dt * 14) { // embers drifting up round it
        const at = body.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 6, 0.1, (Math.random() - 0.5) * 6));
        this.spark(at, new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.5 + Math.random(), (Math.random() - 0.5) * 0.3), 2.5, 0.09);
      }
      if (Math.random() < dt * 8) this.spark(mouth.clone(), new THREE.Vector3(0, 0.5, 0), 0.8, 0.14); // smoulder
    } else if (this.dead < 2) this.burst(body.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3)), 4, 2, 0.16);

    this.light.position.copy(mouth);
    this.light.intensity = this.dead === null ? 12 + Math.sin(this.time * 5) * 3 + strike * 70 + roar * 25 : 40 * (1 - droop);
    this.draw(dt);
  }

  draw(dt) {
    const { position, color, size } = this.points.geometry.attributes;
    this.parts = this.parts.filter(s => (s.age += dt) < s.life);
    this.parts.forEach((s, i) => {
      s.v.y -= s.gravity * dt;
      s.p.addScaledVector(s.v, dt);
      const k = s.age / s.life;
      position.setXYZ(i, s.p.x, s.p.y, s.p.z);
      color.setXYZ(i, 1 - k * 0.5, 0.75 * (1 - k) ** 1.5, 0.25 * (1 - k) ** 3); // yellow cooling to red
      size.setX(i, s.size * (1 + k * 1.5) * (1 - k * k * 0.6));
    });
    this.points.geometry.setDrawRange(0, this.parts.length);
    position.needsUpdate = color.needsUpdate = size.needsUpdate = true;
  }
}
