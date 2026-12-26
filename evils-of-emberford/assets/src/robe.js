// The auto-rigger treats a long robe as legs, so every step drags the cloth out behind.
// This hangs the robe from the hips and calms the stride so it walks like a robed figure.
import * as THREE from 'three';

const LEG = /(UpLeg|Leg|Foot|ToeBase)$/;

export function hangRobe(scene, walk) {
  scene.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    const bones = mesh.skeleton.bones, hips = bones.findIndex(b => b.name === 'Hips');
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    // Where each foot runs from ankle to toe, in the mesh's own coordinates.
    const at = name => {
      const inverse = mesh.skeleton.boneInverses[bones.findIndex(b => b.name === name)];
      return new THREE.Vector3().setFromMatrixPosition(inverse.clone().invert()).applyMatrix4(mesh.bindMatrixInverse);
    };
    const feet = ['Left', 'Right'].map(side => new THREE.Line3(at(`${side}Foot`), at(`${side}ToeBase`)));
    const point = new THREE.Vector3(), near = new THREE.Vector3(), { smoothstep } = THREE.MathUtils;
    for (let v = 0; v < position.count; v++) {
      // Only the boots follow the feet; the robe, hem and train included, mostly hangs.
      point.fromBufferAttribute(position, v);
      const up = (point.y - min.y) / (max.y - min.y);
      const gap = Math.min(...feet.map(f => {
        f.closestPointToPoint(point, true, near);
        return Math.hypot(near.x - point.x, near.z - point.z);
      })) / (max.y - min.y);
      const boot = (1 - smoothstep(up, 0.04, 0.14)) * (1 - smoothstep(gap, 0.05, 0.1));
      const hang = 0.92 * (1 - boot);
      const weights = new Map();
      const add = (bone, w) => weights.set(bone, (weights.get(bone) ?? 0) + w);
      for (let k = 0; k < 4; k++) {
        const bone = skinIndex.getComponent(v, k), w = skinWeight.getComponent(v, k);
        if (LEG.test(bones[bone].name)) { add(bone, w * (1 - hang)); add(hips, w * hang); } else add(bone, w);
      }
      const top = [...weights].sort((a, b) => b[1] - a[1]).slice(0, 4);
      const total = top.reduce((sum, [, w]) => sum + w, 0) || 1;
      for (let k = 0; k < 4; k++) {
        skinIndex.setComponent(v, k, top[k]?.[0] ?? 0);
        skinWeight.setComponent(v, k, (top[k]?.[1] ?? 0) / total);
      }
    }
    skinIndex.needsUpdate = skinWeight.needsUpdate = true;
  });

  // Shorter steps: pull each leg joint halfway back to its average pose.
  for (const track of walk.tracks) {
    const [bone, property] = track.name.split('.');
    if (property !== 'quaternion' || !LEG.test(bone)) continue;
    const keys = [];
    for (let i = 0; i < track.values.length; i += 4) keys.push(new THREE.Quaternion().fromArray(track.values, i));
    const mean = [0, 0, 0, 0];
    for (const q of keys) {
      const sign = q.dot(keys[0]) < 0 ? -1 : 1;
      q.toArray().forEach((n, k) => { mean[k] += sign * n; });
    }
    const rest = new THREE.Quaternion().fromArray(mean).normalize();
    keys.forEach((q, i) => q.slerp(rest, 0.5).toArray(track.values, i * 4));
  }
}
