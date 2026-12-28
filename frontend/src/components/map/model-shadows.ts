import type * as Three from 'three';

/** One texture for the map, one instanced shadow draw for each visible model scene. */
export function createModelShadows(T: typeof Three) {
  const size = 48;
  const rgba = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1);
    const t = Math.max(0, Math.min(1, (1 - r) / 0.55));
    rgba[(y * size + x) * 4 + 3] = Math.round(255 * t * t * (3 - 2 * t));
  }
  const texture = new T.DataTexture(rgba, size, size);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  const material = new T.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.25,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, toneMapped: false });
  const plane = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  return {
    attach(scene: Three.Scene, root: Three.Object3D, perInstance: boolean, unitY: number) {
      root.updateMatrixWorld(true);
      const matrices: Three.Matrix4[] = [];
      function stamp(bounds: Three.Box3, world: Three.Matrix4, canopy = false) {
        const center = bounds.getCenter(new T.Vector3());
        const span = bounds.getSize(new T.Vector3());
        const transform = world.clone().multiply(new T.Matrix4().makeTranslation(center.x, 0, center.z))
          .multiply(new T.Matrix4().makeScale(span.x * 1.42, 1, span.z * 1.42));
        if (canopy) {
          transform.elements[12] -= Math.hypot(transform.elements[0], transform.elements[2]) * 0.16;
        }
        transform.elements[13] = 0.05 / unitY;
        matrices.push(transform);
      }
      if (perInstance) {
        root.traverse(obj => {
          // Awnings, lights and signs share the carts' transforms and need no extra shadow.
          if (!(obj instanceof T.Mesh) || obj.userData.contactShadow === false) return;
          obj.geometry.computeBoundingBox();
          const bounds = obj.geometry.boundingBox;
          if (!bounds) return;
          if (obj instanceof T.InstancedMesh) {
            const local = new T.Matrix4();
            for (let i = 0; i < obj.count; i++) {
              obj.getMatrixAt(i, local);
              stamp(bounds, obj.matrixWorld.clone().multiply(local), !obj.userData.contactShadow);
            }
          } else stamp(bounds, obj.matrixWorld);
        });
      } else stamp(new T.Box3().setFromObject(root), new T.Matrix4());
      if (!matrices.length) return;
      const batch = new T.InstancedMesh(plane, material, matrices.length);
      batch.name = 'Ground contact shadows';
      matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
      batch.instanceMatrix.needsUpdate = true;
      batch.frustumCulled = false;
      scene.add(batch);
    },
    dispose() { texture.dispose(); material.dispose(); plane.dispose(); },
  };
}
