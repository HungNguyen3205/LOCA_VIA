import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { adjustDeckClearance, bindHillside, fitRiverCrossing } from '../src/components/map/landmark-grounding.ts'

async function load(name) {
  const b = await readFile(new URL('../public/landmarks/' + name + '.glb', import.meta.url))
  assert.ok(b.byteLength < 1024 * 1024)
  return (await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '')).scene
}

function near(value, target) {
  assert.ok(Math.abs(value - target) < 0.005, value + ' vs ' + target)
}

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
