import type * as Three from 'three'

type ThreeModule = typeof Three
type DisplayScale = { metersPerUnit: number; heightScale?: number; widthScale?: number }
type BankProfile = {
  // Coordinates along +X of the GLB, in displayed metres relative to the map pin.
  left: number
  right: number
  core: number
  sink: number
  across: number
  skew?: [number, number]
}

// OpenFreeMap z14 (2026-12-14), water intersections in the existing local frames.
// +X points west for Dragon and Tran Thi Ly. The pin remains at the same lng/lat.
export const riverBanks: Record<string, BankProfile> = {
  'cau-rong': { left: -284.48, right: 280.63, core: 270, sink: 1.25, across: 0 },
  'cau-song-han': { left: -177.13, right: 163.27, core: 62, sink: 1.15, across: -0.4 },
  'cau-tran-thi-ly': { left: -272.20, right: 242.69, core: 0, sink: 1.6, across: 4.2, skew: [0.701, 0.045] },
  'cau-thuan-phuoc': { left: -369.06, right: 259.09, core: 327.5, sink: 1.35, across: 1.5 },
}

const overlap = 4
const surface = 0.035

export function fitStation(profile: BankProfile, half: number, x: number, z: number, unit: number) {
  const center = (profile.left + profile.right) / 2
  const side = x < 0 ? -1 : 1
  const slope = profile.skew?.[side === -1 ? 0 : 1] ?? 0
  const end = (side < 0 ? profile.left : profile.right) + side * overlap + slope * z
  const span = Math.min(profile.core, half * 0.92, ((profile.right - profile.left) / 2 - 6) / unit)
  if (Math.abs(x) <= span) return center + x * unit
  const t = (Math.abs(x) - span) / (half - span)
  const joint = center + side * span * unit
  return joint + t * (end - joint)
}

type Contact = { x: number; z: number }

// The tile also draws a flat white road below the GLB. Cover just the in-water
// portion with the style's own solid water colour. No changes to road filters.
function addWaterStrip(three: ThreeModule, root: Three.Object3D, profile: BankProfile, color: string,
  width: number, sx: number, sy: number, sz: number) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const water = new three.Color(color)
  const radius = Math.min(24, Math.max(width * sz / 2 + 3.5, 16))
  for (let i = 0; i <= 12; i++) {
    const t = i / 6 - 1
    const z = profile.across + t * radius
    const tint = water.clone().multiplyScalar(1 - 0.15 * (1 - t * t) ** 2)
    for (const side of [0, 1]) {
      const boundary = side ? profile.right : profile.left
      const setback = (side ? -1 : 1) * (profile.skew ? 1.4 : 3)
      const x = boundary + (profile.skew?.[side] ?? 0) * z + setback
      positions.push(x / sx, 0.012 / sy, z / sz)
      colors.push(tint.r, tint.g, tint.b)
    }
    const at = i * 2
    if (i) indices.push(at - 2, at, at - 1, at - 1, at, at + 1)
  }
  const geometry = new three.BufferGeometry()
  geometry.setAttribute('position', new three.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new three.Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  const strip = new three.Mesh(geometry, new three.MeshBasicMaterial({
    vertexColors: true, toneMapped: false, side: three.DoubleSide, depthWrite: false,
  }))
  strip.renderOrder = 1
  strip.userData.waterOverlay = true
  strip.name = 'RiverSurface'
  root.add(strip)
}

// A feathered patch at the waterline. One draw for every footing on the bridge.
function addContacts(three: ThreeModule, root: Three.Object3D, samples: Contact[], sx: number, sy: number, sz: number) {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  const sorted = samples.sort((a, b) => a.x - b.x)
  const shade = new three.Color(0x267696)
  const glint = new three.Color(0xe5fcff)
  for (let i = 0; i < sorted.length;) {
    const start = sorted[i].x
    let end = start, lo = sorted[i].z, hi = lo
    while (i < sorted.length && sorted[i].x - end < 8.5) {
      end = sorted[i].x
      lo = Math.min(lo, sorted[i].z)
      hi = Math.max(hi, sorted[i++].z)
    }
    if (end - start > 36 || hi - lo < 0.5) continue
    const rx = Math.max(1.35, (end - start) / 2)
    const rz = (hi - lo) / 2
    const rings = [[0.55, 0.31], [1.02, 0.27], [1.18, 0.12], [1.26, 0.35], [1.32, 0.09], [1.65, 0]]
    const segments = 24
    const base = vertices.length / 3
    for (let row = 0; row < rings.length; row++) {
      const [radius, alpha] = rings[row]
      for (let j = 0; j < segments; j++) {
        const a = j * 2 * Math.PI / segments
        const r = radius * (1 + 0.035 * Math.cos(5 * a))
        vertices.push(((start + end) / 2 + (rx + 0.48) * r * Math.sin(a)) / sx,
          (surface + 0.035) / sy, ((lo + hi) / 2 + (rz + 0.55) * r * Math.cos(a)) / sz)
        const tint = row === 3 ? glint : shade
        colors.push(tint.r, tint.g, tint.b, alpha * (row === 3 ? Math.sin(a * 2 + 0.8) ** 2 : 1))
        if (row) {
          const u = base + (row - 1) * segments
          const a0 = u + j, a1 = u + (j + 1) % segments
          indices.push(a0, a0 + segments, a1, a1, a0 + segments, a1 + segments)
        }
      }
    }
  }
  if (!indices.length) return
  const geometry = new three.BufferGeometry()
  geometry.setAttribute('position', new three.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new three.Float32BufferAttribute(colors, 4))
  geometry.setIndex(indices)
  const material = new three.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: three.DoubleSide, depthWrite: false, toneMapped: false,
  })
  material.forceSinglePass = true
  const contacts = new three.Mesh(geometry, material)
  contacts.userData.waterOverlay = true
  contacts.name = 'Waterline'
  root.add(contacts)
}

export function adjustDeckClearance(
  root: Three.Object3D,
  deckBottomY: number,
  targetClearanceY: number,
) {
  const drop = deckBottomY - targetClearanceY;
  const pierScaleY = targetClearanceY / deckBottomY;
  if (drop <= 0 || pierScaleY <= 0) return;

  root.traverse((obj) => {
    const mesh = obj as Three.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    if (!box) return;
    if (box.min.y >= deckBottomY - 0.1) {
      // Kết cấu từ gầm dầm trở lên (mặt đường, lan can, tháp, dây văng) → hạ nguyên khối sát mặt nước hơn
      mesh.position.y -= drop;
    } else {
      // Trụ cầu dưới gầm → nén gọn từ mặt nước y = 0 lên sát gầm dầm mới
      mesh.scale.y *= pierScaleY;
    }
  });
}

// The original Tran Thi Ly deck is made of long boxes with vertices only
// at the two banks. Insert sections before bending so its centre stays flat.
// Cable ends follow the road but the cables themselves must stay straight.
function addRampSections(three: ThreeModule, mesh: Three.Mesh, joint: number) {
  const g = mesh.geometry
  const pos = g.getAttribute('position')
  const index = g.index
  if (!index || pos.count % 24 || index.count !== pos.count / 24 * 36) return
  const xyz: number[] = [], uv: number[] = [], faces: number[] = []
  const tex = g.getAttribute('uv')
  for (let base = 0; base < pos.count; base += 24) {
    let lo = Infinity, hi = -Infinity
    for (let i = base; i < base + 24; i++) {
      lo = Math.min(lo, pos.getX(i))
      hi = Math.max(hi, pos.getX(i))
    }
    const xs = [lo, ...[-joint, joint].filter(x => x > lo && x < hi), hi]
    for (let part = 1; part < xs.length; part++) {
      const start = xyz.length / 3
      for (let i = base; i < base + 24; i++) {
        const x = pos.getX(i)
        if (x !== lo && x !== hi) return
        xyz.push(xs[x === lo ? part - 1 : part], pos.getY(i), pos.getZ(i))
        if (tex) uv.push(tex.getX(i), tex.getY(i))
      }
      const first = base / 24 * 36
      for (let i = first; i < first + 36; i++) faces.push(start + index.getX(i) - base)
    }
  }
  if (xyz.length === pos.count * 3) return
  g.setAttribute('position', new three.Float32BufferAttribute(xyz, 3))
  if (tex) g.setAttribute('uv', new three.Float32BufferAttribute(uv, 2))
  g.deleteAttribute('normal')
  g.setIndex(faces)
}

// Run once after any deck adjustment. Work in root coordinates even for nested,
// transformed meshes. A flat map has no water depth buffer to hide submerged caps.
export function fitRiverCrossing(three: ThreeModule, root: Three.Object3D, id: string,
  scale: DisplayScale, waterColor?: string) {
  const profile = riverBanks[id]
  if (!profile || root.userData.fittedRiver) return
  const sx = scale.metersPerUnit
  const sy = sx * (scale.heightScale ?? 1)
  const sz = sx * (scale.widthScale ?? 1)
  root.updateMatrixWorld(true)
  const bounds = new three.Box3().setFromObject(root, true)
  const half = (bounds.max.x - bounds.min.x) / 2
  if (!Number.isFinite(half) || half < 1 || Math.min(sx, sy, sz) <= 0) return
  const origin = (bounds.max.x + bounds.min.x) / 2
  // Leave a short lip at street level and retain the 5-unit central girder clearance.
  const road = id === 'cau-tran-thi-ly' ? root.getObjectByName('Road_deck') : undefined
  const rampStart = 94
  const rampDrop = road && half > rampStart
    ? Math.max(0, (new three.Box3().setFromObject(road, true).max.y - bounds.min.y) * sy - profile.sink - 0.35)
    : 0
  const samples: Contact[] = []
  const used = new Set<Three.BufferGeometry>()
  const point = new three.Vector3()
  const meshes: Three.Mesh[] = []
  root.traverse(o => { if ((o as Three.Mesh).isMesh) meshes.push(o as Three.Mesh) })
  // Preserve instanced source buffers before the first edit.
  for (const mesh of meshes) {
    if (used.has(mesh.geometry)) mesh.geometry = mesh.geometry.clone()
    used.add(mesh.geometry)
  }
  for (const mesh of meshes) {
    const deckPart = rampDrop > 0 && /^(Deck_girder|Deck_fascia|Road_deck|Walkways|Road_edge_lines|Guardrails|Lane_dashes|Median_lines)/.test(mesh.name)
    if (deckPart) addRampSections(three, mesh, rampStart)
    const g = mesh.geometry
    const firstContact = samples.length
    const pos = g.getAttribute('position')
    const inverse = mesh.matrixWorld.clone().invert()
    const submerged = new Uint8Array(pos.count)
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
      const x = point.x - origin
      const z = point.z * sz + profile.across
      const along = fitStation(profile, half, x, z, sx)
      const level = (point.y - bounds.min.y) * sy - profile.sink
      const t = rampDrop ? Math.max(0, (Math.abs(x) - rampStart) / (half - rampStart)) : 0
      const h = level - Math.min(rampDrop, Math.max(0, level * 0.98)) * t
      if (h <= surface) {
        submerged[i] = 1
        if (along > profile.left + 6 && along < profile.right - 6) samples.push({ x: along, z })
      }
      point.set(along / sx, Math.max(surface, h) / sy, z / sz).applyMatrix4(inverse)
      pos.setXYZ(i, point.x, point.y, point.z)
    }
    // Drop flat underwater plates, including non-indexed meshes. Keep the upper
    // part of mixed meshes, e.g. the Thuan Phuoc pylon can share a pier batch.
    const idx = g.index
    const count = idx?.count ?? pos.count
    const visible: number[] = []
    if (!g.groups.length && submerged.includes(1)) {
      for (let i = 0; i < count; i += 3) {
        const a = idx?.getX(i) ?? i, b = idx?.getX(i + 1) ?? i + 1, c = idx?.getX(i + 2) ?? i + 2
        if (!(submerged[a] && submerged[b] && submerged[c])) visible.push(a, b, c)
      }
      if (visible.length !== count) g.setIndex(visible)
      if (!visible.length) mesh.visible = false
    }
    if (!mesh.visible) samples.length = firstContact
    if (deckPart) g.computeVertexNormals()
    pos.needsUpdate = true
    g.computeBoundingBox()
    g.computeBoundingSphere()
  }
  if (waterColor) addWaterStrip(three, root, profile, waterColor, bounds.max.z - bounds.min.z, sx, sy, sz)
  addContacts(three, root, samples, sx, sy, sz)
  root.userData.fittedRiver = true
}

// Scale only the terrain. The feet of every building follow the same flat
// terrace, so changing zoom never stretches the statue or opens a seam.
export function bindHillside(root: Three.Object3D) {
  const hill = root.getObjectByName('SonTraRelief')
  const buildings = root.getObjectByName('LinhUngArchitecture')
  if (!hill || !buildings) return undefined
  const level = buildings.position.y
  return (zoom: number) => {
    const t = Math.max(0, Math.min(1, (zoom - 12.5) / 3))
    const elevation = 0.4 + 0.6 * t * t * (3 - 2 * t)
    hill.scale.y = elevation
    buildings.position.y = level * elevation
  }
}
