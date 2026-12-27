import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CART_PLACE, NHU_NGUYET_CARTS } from '../src/components/map/comic-pilot.ts';
import { createModelShadows } from '../src/components/map/model-shadows.ts';

test('Như Nguyệt has one local food card anchored to the cart row', () => {
  assert.equal(CART_PLACE.name, 'Cá viên chiên Như Nguyệt');
  assert.match(CART_PLACE.id, /^preview-/);
  assert.deepEqual(CART_PLACE.location, { lng: NHU_NGUYET_CARTS.lng, lat: NHU_NGUYET_CARTS.lat });
  assert.equal(CART_PLACE.dishType, 'ca-vien-chien');
  assert.ok(CART_PLACE.priceMinVnd == null && CART_PLACE.openingHours == null);
});

test('Như Nguyệt uses ten spaced cart instances and one batch of contact shadows', async () => {
  const bytes = await readFile(new URL('../public' + NHU_NGUYET_CARTS.model3d.url, import.meta.url));
  assert.ok(bytes.length < 160 * 1024);
  const loader = new GLTFLoader();
  // Node has no browser image decoder. Keep the original mesh and instance buffers.
  loader.register(() => ({ name: 'EXT_texture_webp', loadTexture: async () => new THREE.Texture() }));
  const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '');
  const bodies = scene.getObjectByName('CartBody');
  const seating = scene.getObjectByName('Seating');
  assert.ok(bodies.isInstancedMesh && seating.isInstancedMesh);
  assert.equal(bodies.count, 10);
  assert.equal(seating.count, bodies.count);
  assert.deepEqual(seating.instanceMatrix.array, bodies.instanceMatrix.array);
  assert.ok(scene.children.length <= 8);
  const transform = new THREE.Matrix4();
  let previous = -Infinity;
  for (let i = 0; i < bodies.count; i++) {
    bodies.getMatrixAt(i, transform);
    const point = new THREE.Vector3().setFromMatrixPosition(transform);
    assert.ok(point.x - previous > 4.7 && Math.abs(point.x) <= 25.1);
    assert.ok(Math.abs(point.z) <= 0.25);
    previous = point.x;
  }
  const destination = new THREE.Scene();
  const shadows = createModelShadows(THREE);
  shadows.attach(destination, scene, true, 1);
  assert.equal(destination.children.length, 1);
  const batch = destination.children[0];
  assert.equal(batch.count, bodies.count + seating.count);
  assert.equal(batch.material.depthWrite, false);
  for (let i = 0; i < batch.count; i++) {
    batch.getMatrixAt(i, transform);
    assert.ok(Math.abs(transform.elements[13] - 0.05) < 1e-5);
  }
  shadows.dispose();
});
