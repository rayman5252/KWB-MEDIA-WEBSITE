// Depth of field: the scene is drawn off screen, then anything well beyond the hero is softened.
// Name signs live on their own layer and are drawn afterwards, so they stay sharp.
import * as THREE from 'three';

export const SIGNS = 1;

export class DepthBlur {
  constructor(renderer) {
    this.renderer = renderer;
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
    const material = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: {
        tColor: { value: this.target.texture }, tDepth: { value: this.target.depthTexture },
        texel: { value: new THREE.Vector2() }, radius: { value: 8 },
        near: { value: 0.1 }, far: { value: 200 }, from: { value: 12 }, to: { value: 26 },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tColor, tDepth; uniform vec2 texel; uniform float radius, near, far, from, to;
        varying vec2 vUv;
        float blurAt(vec2 at) { // 0 sharp, 1 fully soft
          float z = texture2D(tDepth, at).x;
          float distance = near * far / (far - z * (far - near));
          return smoothstep(from, to, distance);
        }
        void main() {
          float amount = blurAt(vUv);
          vec4 sum = vec4(texture2D(tColor, vUv).rgb, 1.0);
          if (amount > 0.02)
            for (int i = 1; i <= 32; i++) {
              float r = sqrt(float(i) / 32.0), a = float(i) * 2.39996;
              vec2 at = vUv + vec2(cos(a), sin(a)) * r * amount * radius * texel;
              float w = clamp(blurAt(at) / amount, 0.05, 1.0); // sharp things don't smear into the haze
              sum += vec4(texture2D(tColor, at).rgb, 1.0) * w;
            }
          gl_FragColor = vec4(sum.rgb / sum.a, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.uniforms = material.uniforms;
    this.quad = new THREE.Scene();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    mesh.frustumCulled = false;
    this.quad.add(mesh);
    this.flat = new THREE.Camera();
  }

  resize() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.target.setSize(size.x, size.y);
    this.uniforms.texel.value.set(1 / size.x, 1 / size.y);
    this.uniforms.radius.value = size.y * 0.009;
  }

  // Things closer than `from` stay sharp; by `to` they are as soft as they get.
  render(scene, camera, from, to) {
    const r = this.renderer, u = this.uniforms;
    u.from.value = from; u.to.value = to; u.near.value = camera.near; u.far.value = camera.far;
    camera.layers.set(0);
    r.setRenderTarget(this.target);
    r.render(scene, camera);
    r.setRenderTarget(null);
    r.render(this.quad, this.flat);
    const background = scene.background;
    scene.background = null;
    r.autoClear = false;
    camera.layers.set(SIGNS);
    r.render(scene, camera);
    camera.layers.set(0);
    r.autoClear = true;
    scene.background = background;
  }
}
