import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import maplibre from 'maplibre-gl'
import ways from '../src/components/map/da-nang-bridges.json' with { type: 'json' }
import { bridgeExtent, bridgeGeometry, createRegionalBridges } from '../src/components/map/regional-bridges.ts'
import { placeModelLabels } from '../src/components/map/landmark-labels.ts'

const project = point => maplibre.MercatorCoordinate.fromLngLat(point)

test('Đà Nẵng cũ / distinct ways, no duplicate GLB crossings or cross-border Tứ Câu', () => {
  assert.equal(new Set(ways.map(w => w.id)).size, ways.length)
  assert.equal(ways.length, 551)
  assert.deepEqual(new Set(ways.map(w => w.kind)), new Set(['road', 'rail', 'walk', 'gold', 'lantern']))
  for (const way of ways) {
    assert.doesNotMatch(way.name ?? '', /Tiên Sơn|Thuận Phước|Rồng|Trần Thị Lý|Sông Hàn|Nguyễn Văn Trỗi|Ngã ba Huế|Tứ Câu/)
    assert.ok(way.width > 0 && way.path.length >= 2)
    for (const [lng, lat] of way.path) assert.ok(lng > 107.85 && lng < 108.32 && lat > 15.93 && lat < 16.2)
  }
})

test('all decks build finite indexed geometry meeting both mapped approaches', () => {
  for (const way of ways) {
    const geometry = bridgeGeometry(T, way, project)
    const pos = geometry.getAttribute('position')
    assert.ok(pos.array.every(Number.isFinite), String(way.id))
    assert.ok(geometry.index.count > 0 && geometry.index.count < 90000)
    assert.equal(geometry.getAttribute('color').count, pos.count)
    const base = project(way.path[0])
    const end = project(way.path.at(-1))
    const unit = base.meterInMercatorCoordinateUnits()
    const edge = i => new T.Vector3().fromBufferAttribute(pos, i)
    assert.ok(edge(0).lerp(edge(3), 0.5).distanceTo(new T.Vector3(0, 0.15, 0)) < 0.001)
    const target = new T.Vector3((end.x - base.x) / unit, 0.15, (end.y - base.y) / unit)
    let connected = false
    for (let i = 0; i < pos.count; i += 4) {
      if (edge(i + 1).lerp(edge(i + 2), 0.5).distanceTo(target) < 0.001) { connected = true; break }
    }
    assert.ok(connected, String(way.id))
    geometry.dispose()
  }
})

test('only visible decks are built, at most three per frame, without a permanent repaint loop', () => {
  const batch = createRegionalBridges(T, ways, project)
  const bounds = new maplibre.LngLatBounds([107.8, 15.91], [108.36, 16.24])
  let frames = 0
  const repaint = () => frames++
  assert.equal(batch.prepare(bounds, 13.99, repaint), 0)
  assert.equal(batch.prepare(bounds, 14, repaint), 3)
  assert.equal(frames, 1)
  const local = new maplibre.LngLatBounds([108.19, 15.998], [108.192, 16.001])
  assert.equal(batch.prepare(local, 18, repaint), 3)
  assert.equal(batch.prepare(local, 18, repaint), 3)
  assert.equal(frames, 1)
  assert.equal(batch.prepare(local, 12, repaint), 0)
  assert.equal(batch.visible.length, 0)
  batch.dispose()
})

test('vector bridge mask restores original road filters on zoom out and cleanup', () => {
  let filter
  const original = ['all', ['==', ['get', 'class'], 'trunk']]
  const map = {
    getZoom: () => 17, getPitch: () => 55, getStyle: () => ({}),
    getLayer: id => id === 'urban-major-asphalt', getFilter: () => original,
    setFilter: (_, next) => { filter = next }, on() {}, off() {},
  }
  const labels = placeModelLabels(map, [], new Map())
  const way = ways.find(w => w.kind === 'gold')
  const decks = [{ way, ...bridgeExtent(way) }]
  labels.setRegionalDecks(decks)
  assert.equal(filter[1], original)
  assert.match(JSON.stringify(filter), /brunnel.*bridge.*within.*MultiPolygon/)
  labels.setRegionalDecks([])
  assert.equal(filter, original)
  labels.setRegionalDecks(decks)
  labels.dispose()
  assert.equal(filter, original)
})
