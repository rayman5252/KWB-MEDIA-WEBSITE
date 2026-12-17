import * as THREE from '../vendor/three.module.js';
import { getLook, TEAM_COLORS, spriteRotationZ } from './looks.js';
import { createEffects } from './effects.js';
import { BUILDINGS } from '../data/defs.js';
import { canSee, isEventVisible } from '../sim/vision.js';

const VIEWER = 0; // the human is always player 0

export const ZOOM_MIN = 0.35, ZOOM_MAX = 2.6;
const CAM_H = 26, CAM_D = 16;           // fixed tilt: camera offset above/behind the look-at point at zoom 1
const BAR_TILT = -Math.atan2(CAM_H, CAM_D);

// Deterministic value noise for the ground texture.
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Ground: a seamless FAL texture tiled over the map, broken up with large soft blotches, plus craters and a glow under each
// base. If the image cannot load, the old procedural noise ground is painted instead.
function groundTexture(game, imageUrl) {
  const S = game.map.w > 64 ? 4096 : 2048, k = S / 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;

  function procedural() {
    const P = 1024, small = document.createElement('canvas'); small.width = small.height = P;
    const sc = small.getContext('2d'), img = sc.createImageData(P, P);
    for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) {
      const n = vnoise(x / 90, y / 90) * 0.55 + vnoise(x / 28, y / 28) * 0.3 + vnoise(x / 7, y / 7) * 0.15;
      const dust = vnoise(x / 200 + 9, y / 200 + 4);
      const i = (y * P + x) * 4;
      img.data[i] = 52 + n * 46 + dust * 22; img.data[i + 1] = 46 + n * 38 + dust * 8; img.data[i + 2] = 70 + n * 40; img.data[i + 3] = 255;
    }
    sc.putImageData(img, 0, 0); ctx.drawImage(small, 0, 0, S, S);
  }
  function tiles(img) {
    const R = Math.round(game.map.w / 16), T = S / R; // R x R repeats across the map: one repeat covers 16 tiles
    for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) ctx.drawImage(img, x * T, y * T, T, T);
    // soft large blotches hide the repetition
    const N = 64, b = document.createElement('canvas'); b.width = b.height = N;
    const bc = b.getContext('2d'), bi = bc.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = 190 + 65 * (vnoise(x / 9 + 3, y / 9 + 7) * 0.65 + vnoise(x / 3.5, y / 3.5) * 0.35);
      const i = (y * N + x) * 4; bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = Math.min(255, v); bi.data[i + 3] = 255;
    }
    bc.putImageData(bi, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(b, 0, 0, S, S); ctx.restore();
  }
  function decorate() {
    const px = S / game.map.w;
    ctx.save(); ctx.scale(k, k);
    for (let i = 0, n = Math.round(70 * (game.map.w / 64) ** 2); i < n; i++) { // craters
      const x = hash(i, 1) * 1024, y = hash(i, 2) * 1024, r = 8 + hash(i, 3) * 26;
      ctx.strokeStyle = 'rgba(15,12,28,0.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.stroke();
      ctx.strokeStyle = 'rgba(190,170,210,0.12)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x - 2, y - 2, r + 1, 0, 6.28); ctx.stroke();
    }
    ctx.restore();
    // damp dark banks along the mercury river (the line x + y = 64 in map coordinates)
    if (game.map.fords.length) for (const [w, a] of [[px * 6.2, 0.16], [px * 4.6, 0.2], [px * 3.4, 0.22]]) { // the legacy diagonal river; big maps get their wet banks from the river shader
      ctx.strokeStyle = `rgba(14,12,28,${a})`; ctx.lineWidth = w; ctx.lineCap = 'butt';
      ctx.beginPath(); ctx.moveTo(-px, 65 * px); ctx.lineTo(65 * px, -px); ctx.stroke();
    }
    game.map.starts.slice(0, game.players.length).forEach((s, i) => { // landing glow under each HQ, in the army's colour
      const hex = TEAM_COLORS[i] ?? 0xffffff, col = `${(hex >> 16) & 255},${(hex >> 8) & 255},${hex & 255}`;
      const g = ctx.createRadialGradient((s.x + 0.5) * px, (s.y + 0.5) * px, 10, (s.x + 0.5) * px, (s.y + 0.5) * px, px * 6);
      g.addColorStop(0, `rgba(${col},0.28)`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    });
  }
  ctx.fillStyle = '#3a3048'; ctx.fillRect(0, 0, S, S); decorate(); // shown at once; replaced when the image arrives
  if (imageUrl) {
    const img = new Image();
    img.onload = () => { tiles(img); decorate(); tex.needsUpdate = true; };
    img.onerror = () => { console.warn('[ground] texture failed to load, using procedural ground'); procedural(); decorate(); tex.needsUpdate = true; };
    img.src = imageUrl;
  } else { procedural(); decorate(); }
  return tex;
}

export function createRenderer(canvas, game) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0a14);
  scene.fog = new THREE.FogExp2(0x0b0a14, 0.007);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 300);
  const cam = { x: 8, z: 8, zoom: 1 };

  scene.add(new THREE.HemisphereLight(0xaab4ff, 0x3a2a40, 0.9));
  const sun = new THREE.DirectionalLight(0xffe2c4, 2.1);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 140 });
  sun.shadow.bias = -0.0006;
  scene.add(sun, sun.target);

  // terrain: rebuilt whenever a new game has a different map size
  let W = 0, H = 0, rockMat, glowMesh, mercury, marshMat, updateFog; const T = new THREE.Group(); scene.add(T);
  function buildTerrain() {
  W = game.map.w; H = game.map.h;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: groundTexture(game, 'assets/art/ground.webp'), roughness: 1, metalness: 0 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, 0, H / 2); ground.receiveShadow = true; T.add(ground);
  const void_ = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: 0x0b0a14 }));
  void_.rotation.x = -Math.PI / 2; void_.position.set(W / 2, -0.06, H / 2); T.add(void_);
  // rocks on blocked tiles
  const rockTiles = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (game.map.blocked[y * W + x] && !game.map.river[y * W + x]) rockTiles.push([x, y]); // river tiles are water, not rock
  // Rocks: dark obsidian with FAL-made glowing cyan/violet veins. The texture is also the emissive map, so only the veins glow, and the glow pulses.
  const rockGeo = new THREE.IcosahedronGeometry(0.62, 0).toNonIndexed(); // per-face planar UVs on the dominant axis: no seams on flat-shaded facets
  { const pos = rockGeo.attributes.position, uv = new Float32Array(pos.count * 2), n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
      n.subVectors(b, a).cross(c.clone().sub(a)); const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
      for (let k = 0; k < 3; k++) { const v = [a, b, c][k]; const [u, w] = ax >= ay && ax >= az ? [v.y, v.z] : ay >= az ? [v.x, v.z] : [v.x, v.y]; uv[(i + k) * 2] = u * 0.9; uv[(i + k) * 2 + 1] = w * 0.9; }
    }
    rockGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, flatShading: true, roughness: 0.55, metalness: 0.25, emissive: 0xffffff, emissiveIntensity: 1.4 });
  new THREE.TextureLoader().load('assets/art/rock.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; rockMat.map = rockMat.emissiveMap = t; rockMat.needsUpdate = true; }, undefined, () => { console.warn('[rocks] texture failed to load, using plain rock'); rockMat.emissiveIntensity = 0; rockMat.color.set(0x4a4560); });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, Math.max(1, rockTiles.length));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), col = new THREE.Color();
  rockTiles.forEach(([x, y], i) => {
    const r1 = hash(x, y), r2 = hash(y, x + 7), r3 = hash(x + 3, y + 5);
    e3.set(r1 * 3, r2 * 6, r3 * 3); q.setFromEuler(e3);
    m4.compose(new THREE.Vector3(x + 0.5 + (r1 - 0.5) * 0.2, 0.25 + r2 * 0.25, y + 0.5 + (r2 - 0.5) * 0.2), q, new THREE.Vector3(1 + r1 * 0.25, 0.9 + r3 * 1.1, 1 + r2 * 0.25));
    rocks.setMatrixAt(i, m4); rocks.setColorAt(i, col.setHSL(0.5 + r3 * 0.3, 0.2, 0.9 + r1 * 0.1)); // tint between teal and violet
  });
  rocks.castShadow = rocks.receiveShadow = true; T.add(rocks);
  // a soft additive glow on the ground under every rock, so the formations seem to leak light
  const glowCv = document.createElement('canvas'); glowCv.width = glowCv.height = 64;
  { const g2 = glowCv.getContext('2d'), gr = g2.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64); }
  glowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(glowCv), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55, fog: false }), Math.max(1, rockTiles.length));
  rockTiles.forEach(([x, y], i) => {
    m4.compose(new THREE.Vector3(x + 0.5, 0.045, y + 0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1));
    glowMesh.setMatrixAt(i, m4); glowMesh.setColorAt(i, col.setHSL(0.5 + hash(y, x + 3) * 0.28, 0.9, 0.55));
  });
  glowMesh.renderOrder = 2; glowMesh.raycast = () => {}; T.add(glowMesh);

  // fog of war: one small texture stretched over the map. Black = never seen, dim = explored, clear = in sight.
  const fogCanvas = document.createElement('canvas'); fogCanvas.width = W; fogCanvas.height = H;
  const fogCtx = fogCanvas.getContext('2d'), fogImg = fogCtx.createImageData(W, H);
  const fogTex = new THREE.CanvasTexture(fogCanvas); fogTex.minFilter = fogTex.magFilter = THREE.LinearFilter; fogTex.generateMipmaps = false;
  const fogMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: fogTex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, fog: false }));
  fogMesh.rotation.x = -Math.PI / 2; fogMesh.position.set(W / 2, 0.035, H / 2); fogMesh.renderOrder = 5; fogMesh.raycast = () => {};
  T.add(fogMesh);
  updateFog = function () {
    const p = game.players[VIEWER], d = fogImg.data;
    for (let i = 0; i < W * H; i++) { d[i * 4] = 6; d[i * 4 + 1] = 5; d[i * 4 + 2] = 14; d[i * 4 + 3] = p.visible[i] ? 0 : p.explored[i] ? 140 : 247; }
    fogCtx.putImageData(fogImg, 0, 0); fogTex.needsUpdate = true;
  }

  // marsh: FAL-made fern texture laid over the marsh tiles. The tile mask is a small texture stretched over the map, so its edges are soft;
  // noise roughens them, and the fronds sway a little. Units can wade through it at half speed.
  const maskData = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) maskData[i] = game.map.marsh && game.map.marsh[i] ? 255 : 0;
  const maskTex = new THREE.DataTexture(maskData, W, H, THREE.RedFormat); maskTex.minFilter = maskTex.magFilter = THREE.LinearFilter; maskTex.needsUpdate = true;
  const fernTex = new THREE.DataTexture(new Uint8Array([120, 40, 110, 255]), 1, 1); fernTex.needsUpdate = true;
  marshMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uSize: { value: new THREE.Vector2(W, H) }, uMask: { value: maskTex }, uTex: { value: fernTex } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      varying vec3 vW; uniform float uTime; uniform vec2 uSize; uniform sampler2D uMask, uTex;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 p = vW.xz;
        float m = texture2D(uMask, p / uSize).r;
        if (m < 0.05) discard;
        float n = vnoise(p * 2.3) * 0.6 + vnoise(p * 6.0) * 0.4;
        float a = smoothstep(0.42, 0.62, m + (n - 0.5) * 0.45);   // ragged, organic edge
        if (a <= 0.0) discard;
        vec2 sway = vec2(sin(p.y * 1.7 + uTime * 0.8), cos(p.x * 1.5 + uTime * 0.7)) * 0.006;
        vec3 fern = texture2D(uTex, p * 0.16 + sway).rgb * 1.25;
        vec3 fern2 = texture2D(uTex, p * 0.27 + 0.5 - sway).rgb;
        vec3 col = mix(fern, fern2, 0.35);
        float glow = pow(max(0.0, dot(col, vec3(0.5, 0.2, 0.3)) - 0.45), 1.5);
        col += vec3(0.5, 0.15, 0.6) * glow * (0.6 + 0.4 * sin(uTime * 1.3 + p.x * 0.7 + p.y * 0.5)); // faint pulsing bioluminescence
        col = mix(vec3(0.05, 0.02, 0.07), col, smoothstep(0.42, 0.9, m + (n - 0.5) * 0.3)); // dark wet mud toward the edge
        gl_FragColor = vec4(col, a * 0.96);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  new THREE.TextureLoader().load('assets/art/marsh.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; marshMat.uniforms.uTex.value = t; }, undefined, () => console.warn('[marsh] texture failed to load, using flat colour'));
  const marshMesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), marshMat);
  marshMesh.rotation.x = -Math.PI / 2; marshMesh.position.set(W / 2, 0.028, H / 2); marshMesh.renderOrder = 1; marshMesh.raycast = () => {}; T.add(marshMesh);

  // mercury river: a FAL-made liquid-metal texture, scrolled along the river in two opposing layers, bent by moving ripples,
  // with a bright glinting shore line and a shallow, rippling ford. Everything is computed from world position, so it needs no geometry.
  const rivData = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) rivData[i] = game.map.river[i] ? 255 : 0;
  const rivTex = new THREE.DataTexture(rivData, W, H, THREE.RedFormat); rivTex.minFilter = rivTex.magFilter = THREE.LinearFilter; rivTex.needsUpdate = true;
  const mercTex = new THREE.DataTexture(new Uint8Array([150, 160, 185, 255]), 1, 1); mercTex.needsUpdate = true; // plain silver until the image arrives
  new THREE.TextureLoader().load('assets/art/mercury.webp', t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; mercury.uniforms.uTex.value = t; }, undefined, () => console.warn('[river] texture failed to load, using plain silver'));
  mercury = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uSize: { value: new THREE.Vector2(W, H) }, uTex: { value: mercTex }, uBig: { value: game.map.fords.length ? 0 : 1 }, uRiv: { value: rivTex } },
    vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      varying vec3 vW; uniform float uTime, uBig; uniform vec2 uSize; uniform sampler2D uTex, uRiv;
      void main() {
        vec2 p = vW.xz;
        if (p.x < 0.0 || p.y < 0.0 || p.x > uSize.x || p.y > uSize.y) discard;
        float cs, c, t, edge, ford;
        if (uBig > 0.5) { // big maps: the river is a tile mask (a cross of bands with open fords), softened by texture filtering
          float m = texture2D(uRiv, p / uSize).r;
          edge = smoothstep(0.05, 0.45, m); if (edge <= 0.0) discard;
          cs = (1.0 - m) * 2.2; c = cs * 0.7071; t = (p.x - p.y) * 0.7071; ford = 0.0;
        } else {
          cs = p.x + p.y - 64.0;                 // across the river in x+y units (the banks sit near +-2.2)
          c = cs * 0.7071; t = (p.x - p.y) * 0.7071; // real tile distances: across / along
          edge = smoothstep(2.6, 2.1, abs(cs));
          if (edge <= 0.0) discard;
          ford = max(1.0 - smoothstep(5.0, 7.0, abs((p.x - p.y) + 20.0)), 1.0 - smoothstep(5.0, 7.0, abs((p.x - p.y) - 20.0)));
        }
        float mid = 1.0 - smoothstep(0.0, 1.0, abs(cs) / 2.4);  // 1 in the middle of the channel, 0 at the banks
        // two texture layers drifting along the river in opposite directions, bent by slow ripples
        vec2 q = vec2(t, c) * 0.12;
        vec2 bend = vec2(sin(c * 1.7 + uTime * 0.9), cos(t * 1.3 - uTime * 0.7)) * 0.012;
        vec3 a = texture2D(uTex, q + bend + vec2(uTime * 0.045, 0.0)).rgb;
        vec3 b = texture2D(uTex, q * 1.7 + 0.37 - bend + vec2(-uTime * 0.03, uTime * 0.012)).rgb;
        vec3 col = mix(a, b, 0.45);
        col = pow(col, vec3(0.8)) * (1.15 + 0.6 * mid);            // brighter in the deep channel
        float spark = pow(max(0.0, dot(col, vec3(0.33)) - 0.62) * 3.2, 2.0); // metal glints ride the bright patches
        col += vec3(0.7, 0.8, 1.0) * spark * (0.5 + 0.5 * sin(uTime * 2.0 + t * 3.1 + c * 2.3));
        float bank = smoothstep(1.55, 2.15, abs(cs)) * (1.0 - smoothstep(2.15, 2.6, abs(cs)));
        col = mix(col, vec3(0.1, 0.12, 0.22), bank * 0.6);           // wet dark bank
        float shore = smoothstep(1.25, 1.55, abs(cs)) * (1.0 - smoothstep(1.55, 1.9, abs(cs)));
        col += vec3(0.55, 0.75, 1.0) * shore * (0.35 + 0.25 * sin(uTime * 1.6 + t * 1.8)); // glowing shoreline
        float rings = 0.5 + 0.5 * sin(c * 7.0 - uTime * 2.4 + sin(t * 0.9) * 2.0); // ripple lines in the ford
        col = mix(col, vec3(0.7, 0.85, 1.0), ford * (0.18 + 0.32 * rings * rings));
        float a2 = mix(0.97, 0.45, ford) * edge;                          // fords are shallow: the ground shows through
        gl_FragColor = vec4(col, a2);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(W, H), mercury); // covers the map; the shader draws only the band
  river.rotation.x = -Math.PI / 2; river.position.set(W / 2, 0.03, H / 2); river.renderOrder = 1; river.raycast = () => {};
  T.add(river);
  builtSize = W;
  }
  function clearTerrain() { // free the old map's meshes and textures
    for (const o of [...T.children]) { T.remove(o); o.traverse(n => { if (n.geometry) n.geometry.dispose(); const ms = n.material ? [].concat(n.material) : []; for (const m of ms) { for (const t of [m.map, m.emissiveMap]) if (t) t.dispose(); if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u.value && u.value.isTexture) u.value.dispose(); m.dispose(); } if (n.isInstancedMesh) n.dispose(); }); }
  }
  let builtSize = 0;
  buildTerrain();

  const effects = createEffects(THREE, scene);
  const objs = new Map(); // entity id -> { group, kind, px,py,cx,cy, ring, bar, fg, ... }
  let selection = new Set(), lastTick = -1, ghost = null, lastTime = performance.now();
  const aim = new Map();

  const ringGeo = new THREE.RingGeometry(0.86, 1, 28);
  const barBg = new THREE.PlaneGeometry(1, 0.12), barFg = new THREE.PlaneGeometry(1, 0.12);
  const barBgMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6, depthTest: false });
  const barFgMat = hp => new THREE.MeshBasicMaterial({ color: hp, transparent: true, depthTest: false }); // transparent so it draws AFTER the dark backing (opaque ones draw first and got dimmed by it)

  // One texture, plane, disc and material per kind/team, shared by every entity of that kind: spawning units must not
  // load or allocate anything new, and nothing per-entity needs disposing when it dies.
  const shared = new Map();
  const memo = (key, make) => { if (!shared.has(key)) shared.set(key, make()); return shared.get(key); };
  const textures = new Map();
  const loadTexture = url => {
    if (!textures.has(url)) textures.set(url, new Promise((res, rej) => new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, rej)));
    return textures.get(url);
  };

  function applyImageLook(o, look) {
    // Optional FAL art: units lie flat on the ground and rotate with heading; buildings are tilted billboards.
    if (!look.imageUrl) return;
    loadTexture(look.imageUrl).then(tex => {
      if (!objs.has(o.id) || objs.get(o.id) !== o) return; // died or restarted before the image arrived
      const isBuilding = !!BUILDINGS[o.kind] || o.kind === 'patch'; // patches are upright billboards too
      const size = isBuilding ? (BUILDINGS[o.kind] ? BUILDINGS[o.kind].size * 1.4 : 1.0) * look.imageScale : 1.0 * look.imageScale;
      const plane = new THREE.Mesh(memo(`plane${size}`, () => new THREE.PlaneGeometry(size, size)), memo(`mat${look.imageUrl}`, () => new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.05 })));
      if (isBuilding) { plane.rotation.x = BAR_TILT; plane.position.y = size / 2.4; }
      else { plane.rotation.x = -Math.PI / 2; plane.rotation.z = spriteRotationZ(0); plane.position.y = 0.05; }
      // one image serves both teams, so mark the team with a translucent disc on the ground under it
      const discR = isBuilding ? (BUILDINGS[o.kind] ? BUILDINGS[o.kind].size * 0.6 * Math.min(1, look.imageScale) : 0.6) : Math.max(0.45, size * 0.42);
      const disc = new THREE.Mesh(memo(`disc${discR}`, () => new THREE.CircleGeometry(discR, 20)), memo(`team${o.team}`, () => new THREE.MeshBasicMaterial({ color: o.team, transparent: true, opacity: 0.4, depthWrite: false })));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.03;
      o.body.visible = false; if (o.kind !== 'patch') o.group.add(disc); o.group.add(plane); o.image = plane;
    }).catch(() => console.warn(`[look] image for ${o.kind} failed to load, using placeholder`, look.imageUrl));
  }

  function makeObj(e) {
    const look = getLook(e.kind, game.players[e.owner] && game.players[e.owner].faction);
    const group = new THREE.Group();
    const body = look.create(THREE, TEAM_COLORS[e.owner]);
    group.add(body);
    const o = { id: e.id, kind: e.kind, team: TEAM_COLORS[e.owner], group, body, look, cx: e.x, cy: e.y, px: e.x, py: e.y, built: true, heading: 0 };
    // selection ring + health bar (flat on ground / facing the camera)
    const radius = e.size ? e.size * 0.72 : 0.5;
    o.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x59ff8a, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    o.ring.rotation.x = -Math.PI / 2; o.ring.position.y = 0.04; o.ring.scale.setScalar(radius); o.ring.visible = false; group.add(o.ring);
    if (e.type !== 'patch') {
      o.bar = new THREE.Group(); o.bar.position.y = (look.height || 1) + 0.4; o.bar.rotation.x = BAR_TILT;
      const w = e.size ? e.size * 0.9 : 0.8; o.barW = w;
      const bg = new THREE.Mesh(barBg, barBgMat); bg.scale.x = w; bg.renderOrder = 10;
      o.fg = new THREE.Mesh(barFg, barFgMat(e.owner === 0 ? 0x59ff8a : 0xff5a4a)); o.fg.renderOrder = 11; o.fg.position.z = 0.001;
      o.bar.add(bg, o.fg); o.bar.visible = false; group.add(o.bar);
    }
    group.userData.entityId = e.id;
    o.ring.raycast = () => {}; if (o.bar) o.bar.traverse(m => { m.raycast = () => {}; });
    scene.add(group); objs.set(e.id, o);
    applyImageLook(o, look);
    return o;
  }

  function disposeObj(o) { // free the per-entity GPU resources (the placeholder body and ring); art and bars are shared
    scene.remove(o.group);
    o.body.traverse(m => { m.geometry?.dispose(); for (const mat of [].concat(m.material || [])) mat.dispose(); });
    o.ring.material.dispose();
    if (o.flag) o.flag.traverse(m => { m.geometry?.dispose(); m.material?.dispose(); });
  }

  // rally flag: shown while the building is selected; a pole and pennant at the rally point plus a line back to the building
  function makeFlag() {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xffd24a, depthTest: false, transparent: true });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), mat); pole.position.y = 0.65;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), new THREE.MeshBasicMaterial({ color: 0xffd24a, side: THREE.DoubleSide, depthTest: false, transparent: true })); cloth.position.set(0.3, 1.1, 0);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.45, 24), new THREE.MeshBasicMaterial({ color: 0xffd24a, side: THREE.DoubleSide, depthTest: false, transparent: true })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineDashedMaterial({ color: 0xffd24a, dashSize: 0.4, gapSize: 0.3, depthTest: false, transparent: true, opacity: 0.8 }));
    g.add(pole, cloth, ring, line); g.userData.line = line; g.renderOrder = 6; g.traverse(m => { m.renderOrder = 6; }); g.raycast = () => {}; g.traverse(m => { m.raycast = () => {}; });
    return g;
  }

  function syncEntities(alpha) {
    const ticked = game.tick !== lastTick; lastTick = game.tick;
    if (ticked) updateFog();
    for (const [id, o] of objs) if (!game.entities.has(id)) { disposeObj(o); objs.delete(id); }
    for (const e of game.entities.values()) {
      const o = objs.get(e.id) || makeObj(e);
      if (ticked) { o.px = o.cx; o.py = o.cy; o.cx = e.x; o.cy = e.y; }
      const x = o.px + (o.cx - o.px) * alpha, y = o.py + (o.cy - o.py) * alpha;
      o.group.position.set(x, 0, y);
      o.group.visible = canSee(game, VIEWER, e);
      if (e.type === 'unit') {
        if (e.heading !== undefined) { // shortest-arc smoothing of facing
          let d = e.heading - o.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); o.heading += d * 0.3;
        }
        o.body.rotation.y = -o.heading;
        if (o.image) o.image.rotation.z = spriteRotationZ(o.heading); // art faces UP in the image; heading 0 = +x
        const turret = o.body.getObjectByName('turret');
        if (turret) { const a = aim.get(e.id); turret.rotation.y = a === undefined ? 0 : -(a - o.heading); }
      }
      if (e.type === 'building') {
        const bt = o.body.getObjectByName('turret'); if (bt) { const a = aim.get(e.id); bt.rotation.y = a === undefined ? 0 : -a; }
        const frac = e.built ? 1 : 0.15 + 0.85 * (e.progress / BUILDINGS[e.kind].buildTicks);
        o.body.scale.y = frac;
        if (o.built !== e.built) { o.built = e.built; o.body.traverse(m => { if (m.material) { m.material = m.material.clone(); m.material.transparent = !e.built; m.material.opacity = e.built ? 1 : 0.7; } }); }
      }
      if (e.type === 'patch') o.body.scale.setScalar(Math.max(0.35, Math.sqrt(e.ore / 1500)));
      const sel = selection.has(e.id);
      o.ring.visible = sel;
      if (e.type === 'building' && e.owner === VIEWER) {
        const show = sel && e.rally;
        if (show && !o.flag) { o.flag = makeFlag(); o.group.add(o.flag); }
        if (o.flag) {
          o.flag.visible = !!show;
          if (show) {
            const lx = e.rally.x - x, lz = e.rally.y - y, [pole, cloth, ring, ln] = o.flag.children;
            pole.position.set(lx, 0.65, lz); cloth.position.set(lx + 0.3, 1.1, lz); ring.position.set(lx, 0.05, lz);
            const key = `${lx.toFixed(2)},${lz.toFixed(2)}`;
            if (o.flagKey !== key) { o.flagKey = key; ln.geometry.dispose(); ln.geometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.06, 0), new THREE.Vector3(lx, 0.06, lz)]); ln.computeLineDistances(); }
          }
        }
      }
      if (o.bar) { o.bar.visible = (sel || e.hp < e.maxHp) && (e.owner === VIEWER || game.players[VIEWER].visible[Math.floor(e.y) * game.map.w + Math.floor(e.x)] === 1); o.fg.scale.x = Math.max(0.001, o.barW * e.hp / e.maxHp); o.fg.position.x = -(o.barW - o.fg.scale.x) / 2; }
    }
  }

  function applyCamera() {
    const k = cam.zoom;
    camera.position.set(cam.x, CAM_H * k, cam.z + CAM_D * k);
    camera.lookAt(cam.x, 0, cam.z);
    sun.position.set(cam.x + 18, 40, cam.z + 12); sun.target.position.set(cam.x, 0, cam.z);
  }

  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  const dims = () => ({ w: canvas.clientWidth || 1, h: canvas.clientHeight || 1 });

  const api = {
    scene, camera, effects,
    resize() { const { w, h } = dims(); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    setCamera(x, z, zoom) { cam.x = x; cam.z = z; if (zoom !== undefined) cam.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom)); applyCamera(); },
    getCamera() { return { ...cam }; },
    setGame(g) { for (const o of objs.values()) disposeObj(o); objs.clear(); aim.clear(); selection = new Set(); lastTick = -1; game = g; lastTick = -1; clearTerrain(); buildTerrain(); if (ghost) { scene.remove(ghost.group); ghost = null; } },
    setSelection(ids) { selection = new Set(ids); },
    onEvents(events) {
      effects.handle(events.filter(ev => isEventVisible(game, VIEWER, ev)));
      for (const ev of events) if (ev.type === 'shot') aim.set(ev.from, Math.atan2(ev.ty - ev.y, ev.tx - ev.x));
    },
    ping(x, y, color) { effects.ping(x, y, color); },
    setGhost(g) {
      if (ghost) { scene.remove(ghost.group); ghost = null; }
      if (!g) return;
      const size = BUILDINGS[g.kind].size, group = new THREE.Group();
      const body = getLook(g.kind, game.players[0].faction).create(THREE, TEAM_COLORS[0]);
      body.traverse(m => { if (m.material) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.5; m.castShadow = false; } });
      const foot = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ color: g.ok ? 0x59ff8a : 0xff4a4a, transparent: true, opacity: 0.35 }));
      foot.rotation.x = -Math.PI / 2; foot.position.y = 0.06;
      group.add(body, foot); group.position.set(g.tx + size / 2, 0, g.ty + size / 2);
      scene.add(group); ghost = { group };
    },
    pickGround(sx, sy) {
      const { w, h } = dims(); ndc.set(sx / w * 2 - 1, -(sy / h * 2 - 1));
      ray.setFromCamera(ndc, camera);
      return ray.ray.intersectPlane(plane, hit) ? { x: hit.x, y: hit.z } : null;
    },
    // Entity under a screen point: units by screen-space proximity, then buildings/crystals by mesh ray, then footprint.
    pickEntity(sx, sy) {
      let best = null, bd = 22;
      for (const e of game.entities.values()) {
        if (e.type !== 'unit' || !canSee(game, VIEWER, e)) continue;
        const s = api.worldToScreen(e.x, e.y, 0.4);
        const d = Math.hypot(s.x - sx, s.y - sy);
        if (d < bd) { bd = d; best = e.id; }
      }
      if (best !== null) return best;
      const { w, h } = dims(); ndc.set(sx / w * 2 - 1, -(sy / h * 2 - 1)); ray.setFromCamera(ndc, camera);
      const groups = []; for (const o of objs.values()) if ((o.kind in BUILDINGS || o.kind === 'patch') && o.group.visible) groups.push(o.group);
      const hits = ray.intersectObjects(groups, true);
      for (const hit of hits) {
        let n = hit.object; while (n && !n.userData.entityId) n = n.parent;
        if (n) return n.userData.entityId;
      }
      const p = api.pickGround(sx, sy); if (!p) return null;
      const occ = game.occ[Math.floor(p.y) * W + Math.floor(p.x)] || null;
      return occ && canSee(game, VIEWER, game.entities.get(occ)) ? occ : null;
    },
    worldToScreen(x, y, h = 0) {
      const { w, h: ch } = dims(); const v = new THREE.Vector3(x, h, y).project(camera);
      return { x: (v.x + 1) / 2 * w, y: (1 - v.y) / 2 * ch, visible: v.z < 1 };
    },
    render(alpha = 1) {
      const now = performance.now(), dt = Math.min(0.1, (now - lastTime) / 1000); lastTime = now;
      mercury.uniforms.uTime.value = marshMat.uniforms.uTime.value = now / 1000; rockMat.emissiveIntensity = rockMat.emissiveMap ? 3.4 + 1.2 * Math.sin(now / 900) : 0; glowMesh.material.opacity = 0.55 + 0.15 * Math.sin(now / 900); syncEntities(alpha); effects.update(dt);
      renderer.render(scene, camera);
    },
  };
  api.resize(); applyCamera();
  return api;
}
