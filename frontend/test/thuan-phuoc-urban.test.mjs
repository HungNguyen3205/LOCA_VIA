import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createModelShadows } from '../src/components/map/model-shadows.ts';

test('GLB chỉ chứa ba cao ốc dùng chung một lưới và một lượt vẽ bóng', async () => {
  const bytes = await readFile(new URL('../public/landmarks/thuan-phuoc-offices.glb', import.meta.url));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const { scene } = await new GLTFLoader().parseAsync(buffer, '');
  const buildings = scene.children.filter(mesh => mesh.userData.contactShadow);
  const trees = scene.children.filter(mesh => !mesh.userData.contactShadow);
  assert.equal(trees.length, 0);
  assert.equal(new Set(buildings.map(mesh => mesh.geometry)).size, 1);
  const expected = buildings.reduce((sum, mesh) => sum + (mesh.count ?? 1), 0);
  assert.equal(expected, 3);
  const destination = new THREE.Scene();
  const shadows = createModelShadows(THREE);
  shadows.attach(destination, scene, true, 1);
  assert.equal(destination.children.length, 1);
  const batch = destination.children[0];
  assert.equal(batch.count, expected + trees.reduce((sum, mesh) => sum + mesh.count, 0));
  assert.equal(batch.material.depthWrite, false);
  const matrix = new THREE.Matrix4();
  for (let i = 0; i < batch.count; i++) {
    batch.getMatrixAt(i, matrix);
    assert.ok(Math.abs(matrix.elements[13] - 0.05) < 1e-5);
  }
  shadows.dispose();
});
