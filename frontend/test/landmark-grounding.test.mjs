import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { placeModelLabels } from '../src/components/map/landmark-labels.ts'
import { adjustDeckClearance, bindHillside, fitRiverCrossing } from '../src/components/map/landmark-grounding.ts'

async function load(name) {
  const b = await readFile(new URL('../public/landmarks/' + name + '.glb', import.meta.url))
  assert.ok(b.byteLength < 1024 * 1024)
  return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '')).scene
}

function near(value, target) {
  assert.ok(Math.abs(value - target) < 0.005, value + ' vs ' + target)
}

test('Cầu Tiên Sơn / một lưới, hai đầu hạ về đường và thân cầu nâng trên sông', async () => {
  const root = await load('cau-tien-son')
  const [deck] = root.children
  assert.equal(root.children.length, 1)
  assert.ok(deck.isMesh && !Array.isArray(deck.material) && !deck.material.map)
  assert.ok(deck.geometry.index.count / 3 < 10000)
  root.updateMatrixWorld(true)
  const bounds = new THREE.Box3().setFromObject(root, true)
  near(bounds.min.x, -264.5)
  near(bounds.max.x, 264.5)
  assert.ok(bounds.min.y >= 0)
  const pos = deck.geometry.getAttribute('position')
  const v = new THREE.Vector3()
  const road = [[], [], []]
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(deck.matrixWorld)
    if (Math.abs(v.z) < 9 || Math.abs(v.z) > 11) continue
    if (v.x === bounds.min.x) road[0].push(v.y)
    if (Math.abs(v.x) < 10) road[1].push(v.y)
    if (v.x === bounds.max.x) road[2].push(v.y)
  }
  assert.ok(road.every(points => points.length))
  assert.ok(Math.max(...road[0], ...road[2]) < 0.6)
  assert.ok(Math.max(...road[1]) > 10)
})

test('Tiên Sơn / chỉ ẩn đường phẳng khi đã tải cầu, khôi phục khi thu nhỏ và tháo lớp', () => {
  const id = 'cau-tien-son'
  const layer = 'urban-major-asphalt'
  const original = ['all', ['==', ['get', 'class'], 'trunk']]
  let zoom = 16
  let filter = original
  const handlers = new Map()
  const map = {
    getZoom: () => zoom, getPitch: () => 45, getBearing: () => 0,
    getLayer: key => key === layer, getStyle: () => ({}),
    getFilter: () => filter, setFilter: (_, next) => { filter = next },
    on: (event, fn) => handlers.set(event, fn), off: event => handlers.delete(event),
  }
  const elements = new Map([[id, { querySelector: () => null }]])
  const labels = placeModelLabels(map, [{ id, model3d: { minZoom: 13.5, bakedComic: true } }], elements)
  assert.equal(filter, original)
  labels.show(id)
  assert.equal(filter[1], original)
  assert.match(JSON.stringify(filter), /within/)
  zoom = 13
  handlers.get('zoom')()
  assert.equal(filter, original)
  zoom = 16
  handlers.get('zoom')()
  assert.notEqual(filter, original)
  labels.dispose()
  assert.equal(filter, original)
  assert.equal(handlers.size, 0)
})

const bridges = [
  ['cau-rong', .85, 1.15, .9, -288.48, 284.63],
  ['cau-song-han', .83, 1.15, .95, -181.13, 167.27],
  ['cau-thuan-phuoc', .48, 1.45, 1.65, -373.06, 263.09],
  ['cau-tran-thi-ly', 2.16, .85, .65, -276.20, 246.69],
]

for (const [id, metersPerUnit, heightScale, widthScale, left, right] of bridges) {
  test(id + ' / mép nước, mặt đường và chân trụ', async () => {
    const root = await load(id)
    const skew = id === 'cau-tran-thi-ly'
    if (skew) adjustDeckClearance(root, 22, 5)
    const size = new THREE.Box3().setFromObject(root, true)
    const scale = { metersPerUnit, heightScale, widthScale }
    fitRiverCrossing(THREE, root, id, scale, '#7cc8ef')
    const count = root.children.length
    fitRiverCrossing(THREE, root, id, scale, '#7cc8ef')
    assert.equal(root.children.length, count)
    assert.ok(root.getObjectByName('RiverSurface'))
    assert.ok(root.getObjectByName('Waterline'))
    const sx = metersPerUnit, sy = sx * heightScale, sz = sx * widthScale
    root.scale.set(sx, sy, sz)
    root.updateMatrixWorld(true)
    const extent = new THREE.Box3()
    const p = new THREE.Vector3()
    root.traverseVisible(obj => {
      if (!obj.isMesh || ['Waterline', 'RiverSurface'].includes(obj.name)) return
      const pos = obj.geometry.getAttribute('position')
      const normal = obj.geometry.getAttribute('normal')
      assert.equal(normal.count, pos.count)
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld)
        assert.ok(Number.isFinite(p.x + p.y + p.z))
        extent.expandByPoint(p)
      }
    })
    near(extent.min.y, .035)
    near(extent.max.z - extent.min.z, (size.max.z - size.min.z) * sz)
    if (!skew) {
      near(extent.min.x, left)
      near(extent.max.x, right)
      return
    }
    assert.equal(root.getObjectByName('Pier_footings').visible, false)
    const deck = root.getObjectByName('Road_deck')
    const pos = deck.geometry.getAttribute('position')
    const ends = [[], []]
    let crown = 0
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(deck.matrixWorld)
      if (Math.abs(p.x) < 235) { crown = Math.max(crown, p.y); continue }
      const side = p.x < 0 ? 0 : 1
      near(p.x, side === 0 ? left + .701 * p.z : right + .045 * p.z)
      ends[side].push(p.y)
    }
    near(crown, (24.6 - 17) * sy - 1.6)
    for (const end of ends) near(Math.max(...end), .35)
  })
}

test('Linh Ứng / tháp, điện và tượng di chuyển cùng mặt đồi', async () => {
  const scene = await load('linh-ung-son-tra')
  const update = bindHillside(scene)
  const hill = scene.getObjectByName('SonTraSlopes')
  const buildings = scene.getObjectByName('LinhUngArchitecture')
  assert.equal(buildings.children[1].children.length, 2)
  for (const z of [12, 14, 16, 13]) {
    update(z)
    scene.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(buildings, true)
    near(bounds.max.y - bounds.min.y, 67)
    for (const [x, depth] of [[0, 0], [-13, -62], [-48, -49], [-47, -21], [22, -67], [50, -63]]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 120, depth), new THREE.Vector3(0, -1, 0))
      near(ray.intersectObject(hill)[0].point.y, bounds.min.y)
    }
  }
})
