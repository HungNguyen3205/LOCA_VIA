import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('four authored landmarks fit in 1.2 MiB together and contain only the displayed mesh', async () => {
  const names = [
    'danang-city-hall-graffiti-zine',
    'cung-the-thao-tien-son-danang',
    'cau-nguyen-van-troi-danang',
    'cau-vuot-nga-ba-hue',
  ];
  let total = 0;
  for (const name of names) {
    const file = await readFile(new URL('../public/landmarks/' + name + '.glb', import.meta.url));
    total += file.length;
    assert.equal(file.readUInt32LE(8), file.length, name);
    const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    assert.deepEqual(gltf.scenes[gltf.scene].nodes, [0], name);
    assert.equal(gltf.nodes.length, 1, name);
    assert.equal(gltf.nodes[0].mesh, 0, name);
    assert.equal(gltf.meshes.length, 1, name);
    assert.ok(gltf.images.every(image => image.mimeType === 'image/webp' && Number.isInteger(image.bufferView)), name);
  }
  assert.ok(total <= 1.2 * 1024 * 1024, 'Check for full-resolution textures or unused geometry');
});

test('market GLBs keep only the main architecture and a level Chợ Cồn sign', async () => {
  for (const id of ['con', 'han']) {
    const file = await readFile(new URL('../public/landmarks/cho-' + id + '-da-nang.glb', import.meta.url));
    assert.ok(file.length < 200 * 1024);
    const end = 20 + file.readUInt32LE(12);
    const gltf = JSON.parse(file.toString('utf8', 20, end));
    assert.equal(gltf.nodes.length, 1);
    assert.equal(gltf.meshes.length, 1);
    const primitives = gltf.meshes[0].primitives;
    assert.ok(primitives.length <= 8);
    assert.ok(gltf.images.every(image => image.mimeType === 'image/webp'));
    if (id !== 'con') continue;

    const sign = primitives.find(p => gltf.materials[p.material].name === 'Cho_Con_Sign');
    assert.ok(sign);
    const pos = gltf.accessors[sign.attributes.POSITION];
    const view = gltf.bufferViews[pos.bufferView];
    const start = end + 8 + view.byteOffset + (pos.byteOffset ?? 0);
    assert.equal(pos.componentType, 5122); // signed, quantized XYZ
    const heights = new Set(), depths = new Set();
    for (let i = 0; i < pos.count; i++) {
      const offset = start + i * view.byteStride;
      heights.add(file.readInt16LE(offset + 2));
      depths.add(file.readInt16LE(offset + 4));
    }
    assert.equal(heights.size, 2, 'The top and bottom edges must stay level');
    assert.ok(depths.size > 2, 'The lettering should still wrap around the corner');
  }
});

test('APEC and the exhibition centre use compact, self-contained geometry and textures', async () => {
  for (const id of ['cong-vien-apec', 'trung-tam-hoi-cho-trien-lam']) {
    const file = await readFile(new URL('../public/landmarks/' + id + '-da-nang.glb', import.meta.url));
    assert.equal(file.readUInt32LE(8), file.length);
    assert.ok(file.length < 360 * 1024, id);
    const gltf = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    const parts = gltf.meshes.flatMap(mesh => mesh.primitives);
    assert.ok(parts.length <= 4);
    assert.ok(parts.every(part => gltf.accessors[part.attributes.POSITION].componentType === 5122));
    assert.ok(gltf.images.every(image => image.mimeType === 'image/webp' && Number.isInteger(image.bufferView)));
    if (id === 'trung-tam-hoi-cho-trien-lam') {
      // A shadow over the combined bounding box would cover the whole forecourt.
      assert.deepEqual(gltf.nodes.filter(n => n.extras.contactShadow).map(n => n.name), ['Structure', 'Gate']);
    }
  }
});
