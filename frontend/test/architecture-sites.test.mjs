import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import maplibre from 'maplibre-gl'
import ways from '../src/components/map/da-nang-bridges.json' with { type: 'json' }
import { ARCHITECTURE, architectureCallouts, architectureViews } from '../src/components/map/architecture-sites.ts'
import { bridgeGeometry } from '../src/components/map/regional-bridges.ts'

test('architectural groups have their own anchors, mobile views and embedded resources', async () => {
  const desktop = architectureViews(false)
  const mobile = architectureViews(true)
  assert.equal(ARCHITECTURE.length, 20)
  assert.equal(new Set(ARCHITECTURE.map(s => s.id)).size, ARCHITECTURE.length)
  assert.equal(new Set(architectureCallouts.map(c => c.id)).size, architectureCallouts.length)
  let total = 0
  let shopBytes = 0
  let monumentBytes = 0
  for (const { id, lat, lng, model3d, callout } of ARCHITECTURE) {
    assert.deepEqual(desktop[id].center, [lng, lat])
    assert.ok(mobile[id].zoom >= model3d.minZoom && mobile[id].zoom < desktop[id].zoom)
    assert.ok(model3d.bakedComic && model3d.metersPerUnit > 0)
    if (callout) assert.deepEqual([callout.lng, callout.lat], [lng, lat])
    const data = await readFile(new URL('../public' + model3d.url, import.meta.url))
    total += data.length
    assert.equal(data.toString('ascii', 0, 4), 'glTF')
    assert.equal(data.readUInt32LE(8), data.length)
    const gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
    if (id === 'da-nang-downtown') {
      assert.equal(callout, undefined, 'No floating sign across the hub')
      assert.deepEqual(gltf.scenes[0].nodes, [0, 1])
      const [wheel, cabins] = gltf.nodes
      assert.deepEqual(wheel, { name: id, mesh: 0 })
      assert.equal(cabins.mesh, 1)
      const translations = cabins.extensions.EXT_mesh_gpu_instancing.attributes.TRANSLATION
      assert.equal(gltf.accessors[translations].count, 64)
      assert.equal(gltf.meshes[1].primitives.length, 1)
      assert.doesNotMatch(JSON.stringify(gltf), /sun_?world/i)
      assert.equal(gltf.images.length, 2)
      assert.ok(data.byteLength < 260 * 1024)
    } else if (id === 'tuong-dai-me-nhu') {
      monumentBytes = data.length
      assert.ok(monumentBytes < 300 * 1024)
      assert.deepEqual(gltf.extensionsRequired, ['KHR_mesh_quantization'])
      assert.deepEqual(gltf.nodes, [{ name: id, mesh: 0, scale: [0.001, 0.001, 0.001] }])
      assert.equal(gltf.meshes[0].primitives.length, 4)
      assert.equal(gltf.images, undefined)
    } else if (id === 'quan-bun-nha-dev') {
      assert.deepEqual(gltf.extensionsRequired, ['KHR_mesh_quantization'])
      assert.deepEqual(gltf.nodes, [{ name: id, mesh: 0, scale: [0.0005, 0.0005, 0.0005] }])
      shopBytes = data.length
      assert.ok(shopBytes < 550 * 1024)
    } else {
      assert.deepEqual(gltf.nodes, [{ name: id, mesh: 0 }])
    }
    assert.equal(gltf.buffers.length, 1)
    assert.equal(gltf.buffers[0].uri, undefined)
    for (const image of gltf.images ?? []) assert.ok(!image.uri && gltf.bufferViews[image.bufferView])
    for (const view of gltf.bufferViews) assert.ok(view.byteOffset + view.byteLength <= gltf.buffers[0].byteLength)
    const parts = gltf.meshes[0].primitives
    assert.ok(parts.length > 0 && parts.length <= 10)
    const positions = parts.map(p => gltf.accessors[p.attributes.POSITION])
    assert.equal(Math.min(...positions.map(p => p.min[1])), 0, id)
    assert.ok(positions.every(p => p.max[1] > 0 && p.count > 0))
    assert.ok(data.byteLength < 700 * 1024, id)
  }
  assert.ok(total - shopBytes - monumentBytes < 3 * 1024 * 1024 + 260 * 1024)
  assert.ok(total < 4 * 1024 * 1024)
})

test('Mẹ Nhu stays inside the Điện Biên Phủ roundabout with the stairs facing Trần Cao Vân', async () => {
  const site = ARCHITECTURE.find(s => s.id === 'tuong-dai-me-nhu')
  const bytes = await readFile(new URL('../public' + site.model3d.url, import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
  const bounds = new THREE.Box3().setFromObject(scene, true)
  assert.ok(bounds.min.y === 0 && bounds.max.y > 16 && bounds.max.y < 17)
  const p = new THREE.Vector3()
  let radius = 0
  scene.traverse(obj => {
    if (!obj.isMesh) return
    const position = obj.geometry.attributes.position
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(obj.matrixWorld)
      radius = Math.max(radius, Math.hypot(p.x, p.z) * site.model3d.metersPerUnit)
    }
  })
  // Arc endpoints in order from the north road. Leave room for the asphalt on all four sides.
  for (const [lng, lat] of [[108.1833106, 16.0655022], [108.183161, 16.0654377],
    [108.1833818, 16.0650205], [108.1834978, 16.0650738]]) {
    const margin = Math.hypot((lng - site.lng) * 106935, (lat - site.lat) * 111320) - radius
    assert.ok(margin > 9 && margin < 10.5)
  }
  const angle = THREE.MathUtils.degToRad(site.model3d.rotationDeg)
  assert.ok(Math.sin(angle) < -0.3 && -Math.cos(angle) > 0.9)
})

test('Quán bún nhà Dev faces both streets and keeps the family and open gate in the model', async () => {
  const site = ARCHITECTURE.find(s => s.id === 'quan-bun-nha-dev')
  assert.equal(site.model3d.metersPerUnit, 1)
  assert.ok(site.model3d.minZoom >= 16)
  assert.ok(new maplibre.LngLatBounds(site.extent).contains([site.lng, site.lat]))
  assert.ok(site.callout.maxZoom < architectureViews(true)[site.id].zoom)
  const bytes = await readFile(new URL('../public' + site.model3d.url, import.meta.url))
  const loader = new GLTFLoader()
  // Decode the actual quantized geometry in Node without requiring a browser image decoder.
  loader.register(() => ({ name: 'testTextures', loadTexture: async () => new THREE.Texture() }))
  const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
  const parts = new Map()
  scene.traverse(obj => { if (obj.isMesh) parts.set(obj.material.name, obj) })
  assert.ok(parts.size <= 8)
  const bounds = name => new THREE.Box3().setFromObject(parts.get(name), true)
  assert.ok(bounds('Chi_9_Ban_Bun').max.y > 1.5 && bounds('Anh_Cuong_Bung_Khay').max.y > 1.6)
  // Looking in from Hòa An 3, the right side of the cart sits against the yellow planter.
  const cart = bounds('Xe_bun')
  const wallGap = 4.26 - cart.max.x
  assert.ok(wallGap >= 0 && wallGap < 0.2)
  assert.ok(cart.min.z < 2.42 && cart.max.z > 2.42)
  const vendor = bounds('Chi_9_Ban_Bun').getCenter(new THREE.Vector3())
  assert.ok(vendor.x > cart.min.x && vendor.x < cart.max.x && vendor.z < cart.min.z)
  const awning = bounds('Mai_bat')
  assert.ok(awning.min.x < cart.min.x && awning.max.x > cart.max.x)
  const gate = parts.get('Cong_Xep_Va_Hang_Rao')
  const point = new THREE.Vector3()
  gate.updateWorldMatrix(true, false)
  const positions = gate.geometry.attributes.position
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i).applyMatrix4(gate.matrixWorld)
    assert.ok(point.x <= 7.71, 'Gate stays on the lot')
    assert.ok(point.z >= -1.08 || point.z <= -3.2, 'Gate leaves the centre passage clear')
  }
  // Project the OSM junction onto the local gate (+X) and cart (+Z) axes.
  const dx = (108.1764603 - site.lng) * 106935
  const dy = (16.0580766 - site.lat) * 111320
  const a = THREE.MathUtils.degToRad(site.model3d.rotationDeg)
  const lot = new THREE.Box3().setFromObject(scene, true)
  assert.ok(Math.abs(dx * Math.cos(a) + dy * Math.sin(a) - lot.max.x - 5.3) < 0.5)
  assert.ok(Math.abs(dx * Math.sin(a) - dy * Math.cos(a) - lot.max.z - 5.8) < 0.5)
})

test('Ba Na uses four detached buildings and only the existing curved Golden Bridge', () => {
  const cluster = ARCHITECTURE.filter(s => s.lng < 108)
  assert.deepEqual(cluster.map(s => s.id).sort(),
    ['ba-na-lang-phap', 'ba-na-lau-dai-mat-trang', 'ba-na-linh-ung', 'ba-na-nhat-thuc'])
  const gold = ways.filter(w => w.kind === 'gold')
  assert.equal(gold.length, 1)
  for (const site of cluster) for (const [lng, lat] of gold[0].path) {
    assert.ok(Math.hypot((site.lng - lng) * 106890, (site.lat - lat) * 111195) > 150)
  }
  const mesh = bridgeGeometry(THREE, gold[0], p => maplibre.MercatorCoordinate.fromLngLat(p))
  mesh.computeBoundingBox()
  assert.ok(mesh.boundingBox.max.y > 19)
  assert.ok(mesh.index.count / 3 < 16000)
  mesh.dispose()
})
