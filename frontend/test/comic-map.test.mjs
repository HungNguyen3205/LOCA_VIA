import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  addComicRoads, applyComicTheme, autoLite, COMIC_LOD, COMIC_RESIDENTIAL_STYLE,
  comicColors, comicResidentialThinFilter,
  getComicLodTier, HAN_RIVER_HIGHLIGHTS,
} from '../src/components/map/comicTheme.ts';
import {
  applyComicStyle, comicInkOpacityForZoom, configureComicRenderer, createTapCombo,
  DRAGON_HEAD_COORDS, isDragonHeadHit, isHanBridgeHit, setupHanBridgeSwing,
  styleDragonBridgeComic, styleHanBridgeComic, styleThuanPhuocOfficesComic, updateComicInkForZoom,
} from '../src/components/map/comic-3d.ts';
import { addPilotArt, buildComicLodItems, COMIC_LANDMARK_CALLOUTS, EAST_BANK_STICKERS, eastBankStickerMarks, foodSoundMarks, inComicZone, inEastBank, PILOT_DISTRICT_STAMPS, PILOT_DOODLES, PILOT_GROUND_STAMPS, pilotPopCaption } from '../src/components/map/comic-pilot.ts';
import { findLandmarkFxByCallout, findLandmarkFxHit, LANDMARK_FX_SPOTS } from '../src/components/map/comic-fx.ts';
import { addTowerFacade, buildDaNangHeroTowersScene, DA_NANG_HERO_TOWERS, decorateThuanPhuocOffices, SPIDER_VERSE_TOWERS } from '../src/components/map/comic-towers.ts';
import { fitRiverCrossing } from '../src/components/map/landmark-grounding.ts';
import { addOverviewArt } from '../src/components/map/comic-overview.ts';

test('Auto Lite only samples rendered motion, including repeated jumpTo calls', t => {
  const listeners = new Map(), container = { dataset: {} };
  let ratio = 1.5, now = 1000;
  t.mock.method(performance, 'now', () => now);
  const previous = globalThis.document;
  globalThis.document = { hidden: false };
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  autoLite({
    on: (key, fn) => listeners.set(key, fn),
    off: key => listeners.delete(key),
    getPixelRatio: () => ratio,
    setPixelRatio: r => { ratio = r; },
    getContainer: () => container,
  });
  function move(interval, count) {
    for (let i = 0; i < count; i++) {
      now += interval;
      listeners.get('move')?.();
      listeners.get('render')?.();
    }
  }
  move(16, 140);
  now += 5000;
  listeners.get('render')();
  move(60, 20);
  assert.equal(ratio, 1.5);
  move(60, 20);
  assert.equal(ratio, 1);
  assert.equal(container.dataset.lite, 'true');
  assert.equal(listeners.size, 0);
});

test('Comic materials preserve textures and share three lighting steps and edge geometry', () => {
  const map = new THREE.Texture();
  const material = new THREE.MeshStandardMaterial({ map, color: 0x257bb4 });
  const root = new THREE.Group();
  const first = new THREE.Mesh(new THREE.BoxGeometry(), [material, material]);
  const second = new THREE.Mesh(first.geometry, material);
  root.add(first, second);
  applyComicStyle(root, { three: THREE });
  applyComicStyle(root, { three: THREE });
  assert.equal(first.children.length, 1);
  assert.equal(first.material[0], second.material);
  assert.equal(second.material.map, map);
  assert.equal(second.material.color.getHex(), 0x257bb4);
  assert.equal(second.material.gradientMap.image.width, 3);
  assert.equal(second.material.gradientMap.magFilter, THREE.NearestFilter);
  assert.equal(first.children[0].geometry, second.children[0].geometry);
});

test('Comic scale-dependent styling prevents ink collapse below zoom 14.5', t => {
  const prevDoc = globalThis.document;
  const prevImg = globalThis.Image;
  const prevImgData = globalThis.ImageData;
  const prevCS = globalThis.getComputedStyle;
  const fakeCtx = {
    fillStyle: '', strokeStyle: '', lineWidth: 0, lineJoin: '', lineCap: '', font: '', globalAlpha: 1,
    save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
    beginPath() {}, closePath() {}, arc() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {}, fill() {},
    strokeText() {}, fillText() {},
    measureText: () => ({ width: 80 }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  };
  globalThis.document = {
    hidden: false,
    documentElement: {},
    createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx }),
  };
  const imagesLoaded = [];
  globalThis.Image = class {
    set src(v) { this._src = v; imagesLoaded.push(this); }
  };
  globalThis.ImageData = class {
    constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); }
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => 'Be Vietnam Pro' });
  t.after(() => {
    globalThis.document = prevDoc;
    globalThis.Image = prevImg;
    globalThis.ImageData = prevImgData;
    globalThis.getComputedStyle = prevCS;
  });

  const layers = [
    { id: 'background', type: 'background', paint: {} },
    { id: 'landuse_residential', type: 'fill', source: 'openmaptiles', 'source-layer': 'landuse', paint: {} },
    { id: 'park', type: 'fill', source: 'openmaptiles', 'source-layer': 'park', paint: {} },
    { id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', paint: {} },
    { id: 'waterway', type: 'line', source: 'openmaptiles', 'source-layer': 'waterway', paint: {} },
    { id: 'building', type: 'fill', source: 'openmaptiles', 'source-layer': 'building', paint: {} },
    { id: 'highway_path', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 0, paint: {} },
    { id: 'highway_minor', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 8, paint: {} },
    { id: 'highway_major_casing', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 11, paint: {} },
    { id: 'highway_major_inner', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 11, paint: {} },
    { id: 'highway_motorway_casing', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 6, paint: {} },
    { id: 'highway_motorway_inner', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 6, paint: {} },
    { id: 'railway', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 13, paint: {} },
    { id: 'railway_dashline', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', minzoom: 13, paint: { 'line-dasharray': [3, 3] } },
    { id: 'highway-name-minor', type: 'symbol', source: 'openmaptiles', 'source-layer': 'transportation_name', minzoom: 15, paint: {} },
  ];
  const byId = id => layers.find(l => l.id === id);
  const map = {
    getStyle: () => ({ layers }),
    getLayer: id => byId(id),
    addSource() {},
    addImage() {},
    setLight() {},
    on() {},
    off() {},
    once() {},
    getZoom: () => 13,
    getBounds: () => ({ intersects: () => false }),
    getFilter: id => byId(id)?.filter,
    setFilter: (id, f) => { const l = byId(id); if (l) l.filter = f; },
    addLayer(layer, beforeId) {
      const copy = { ...layer, paint: { ...(layer.paint ?? {}) }, layout: { ...(layer.layout ?? {}) } };
      const idx = beforeId ? layers.findIndex(l => l.id === beforeId) : -1;
      if (idx >= 0) layers.splice(idx, 0, copy);
      else layers.push(copy);
    },
    setPaintProperty(id, prop, val) { const l = byId(id); if (l) { l.paint ??= {}; l.paint[prop] = val; } },
    setLayoutProperty(id, prop, val) { const l = byId(id); if (l) { l.layout ??= {}; l.layout[prop] = val; } },
    setLayerZoomRange(id, minz, maxz) { const l = byId(id); if (l) { l.minzoom = minz; l.maxzoom = maxz; } },
  };

  addComicRoads(map, 'openmaptiles', 'transportation', 'railway');
  applyComicTheme(map);
  for (const img of imagesLoaded) img.onload?.();

  // 1. Residential 2D staged minzoom, soft ink fade-in & 50% low-rise thinning
  assert.equal(COMIC_RESIDENTIAL_STYLE.fill.minzoom, 14.5);
  assert.deepEqual(COMIC_RESIDENTIAL_STYLE.fill.opacity, ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.3, 0.96]);
  assert.equal(COMIC_RESIDENTIAL_STYLE.outline.minzoom, 14.8);
  assert.deepEqual(COMIC_RESIDENTIAL_STYLE.outline.width, ['interpolate', ['linear'], ['zoom'], 14.8, 0.35, 16.8, 0.85]);
  assert.deepEqual(COMIC_RESIDENTIAL_STYLE.outline.opacity, ['interpolate', ['linear'], ['zoom'], 14.8, 0, 15.6, 0.7]);
  assert.equal(COMIC_RESIDENTIAL_STYLE.shadow.minzoom, 15.2);
  assert.deepEqual(COMIC_RESIDENTIAL_STYLE.shadow.opacity, ['interpolate', ['linear'], ['zoom'], 15.2, 0, 16.0, 0.28]);
  assert.deepEqual(COMIC_RESIDENTIAL_STYLE.shadow.translate, ['interpolate', ['linear'], ['zoom'], 15.2, ['literal', [1, 1]], 16.0, ['literal', [2.2, 2.2]]]);
  assert.ok(Array.isArray(comicResidentialThinFilter(['get', 'height'])));

  // 2. Road hierarchy: lighter minor & secondary roads, minor deferred to zoom 15.2
  for (const id of ['highway_path', 'highway_minor', 'highway_major_casing', 'highway_major_inner', 'highway_motorway_casing', 'highway_motorway_inner']) {
    assert.equal(byId(id).layout.visibility, 'none', `${id} must be hidden in comic mode`);
  }
  assert.equal(byId('urban-minor-curb').minzoom, 15.2);
  assert.equal(byId('urban-minor-asphalt').minzoom, 15.2);
  assert.equal(byId('urban-minor-curb').paint['line-color'], comicColors.minorCurb);
  assert.deepEqual(byId('urban-minor-asphalt').paint['line-color'], ['interpolate', ['linear'], ['zoom'], 15.2, '#F2E9D5', 16.5, comicColors.minorRoad]);
  assert.deepEqual(byId('urban-minor-asphalt').paint['line-opacity'], ['interpolate', ['linear'], ['zoom'], 15.2, 0, 16.0, 0.95]);
  assert.equal(byId('urban-secondary-asphalt').minzoom, 12.8);
  assert.equal(byId('urban-secondary-curb').minzoom, 13.8);
  assert.equal(byId('urban-secondary-curb').paint['line-color'], comicColors.secondaryCurb);
  assert.equal(byId('urban-major-asphalt').minzoom, 0);
  assert.equal(byId('urban-major-curb').minzoom, 0);
  assert.deepEqual(byId('urban-major-asphalt').paint['line-color'], ['interpolate', ['linear'], ['zoom'], 13.5, '#FFFDF5', 14.0, '#FFFDF5', 14.8, comicColors.asphalt]);
  assert.ok(byId('urban-major-centerline').minzoom >= 14.5);
  assert.ok(byId('urban-riverside-centerline').minzoom >= 14.5);
  assert.ok(byId('railway_dashline').minzoom >= 14.5);

  // 3. Clean zoomed-out palette, thin shoreline, Han River SVG waves, pink/white highlights & brush labels
  assert.equal(byId('background').paint['background-color'], '#FFF6E0');
  assert.equal(byId('water').paint['fill-color'], '#3FC5E8');
  assert.ok(byId('comic-wave-print').minzoom <= 11);
  assert.ok(imagesLoaded.some(i => i._src === '/landmarks/han-river-waves.svg'));
  assert.equal(byId('comic-han-highlights').type, 'line');
  assert.ok(HAN_RIVER_HIGHLIGHTS.features.some(f => f.properties.tone === 'pink'));
  assert.ok(HAN_RIVER_HIGHLIGHTS.features.some(f => f.properties.tone === 'white'));
  assert.ok(byId('comic-han-label'));
  assert.deepEqual(byId('comic-bank').paint['line-width'], ['interpolate', ['linear'], ['zoom'], 12, 0.8, 14.0, 0.8, 14.5, 1.5]);
  assert.equal(byId('comic-streets').minzoom, 14.0);
});

test('applyComicStyle handles curved BackSide shell, InstancedMesh, and renderer DPR cap', t => {
  const prevWin = globalThis.window;
  globalThis.window = { devicePixelRatio: 3 };
  t.after(() => {
    if (prevWin) globalThis.window = prevWin;
    else delete globalThis.window;
  });

  const standalone = { shadowMap: { enabled: true }, ratio: 3, setPixelRatio(r) { this.ratio = r; } };
  configureComicRenderer(standalone);
  assert.equal(standalone.shadowMap.enabled, false);
  assert.equal(standalone.ratio, 1.5);

  const shared = { shadowMap: { enabled: true }, ratio: 2, setPixelRatio(r) { this.ratio = r; } };
  configureComicRenderer(shared, { sharedCanvas: true });
  assert.equal(shared.shadowMap.enabled, false);
  assert.equal(shared.ratio, 1);

  const root = new THREE.Group();
  const curved = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.MeshStandardMaterial({ color: 0xffc42e }));
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 10, 2), new THREE.MeshStandardMaterial({ color: 0xeeeeee }), 3);
  const m = new THREE.Matrix4();
  for (let i = 0; i < 3; i++) inst.setMatrixAt(i, m.makeTranslation(i * 10, 0, 0));
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(10, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  mural.name = 'LOCAVIA mural';
  root.add(curved, inst, mural);

  applyComicStyle(root, { three: THREE, outline: 'auto' });

  // Smooth sphere automatically gets inverted BackSide shell scaled 1.02
  const shell = curved.children[0];
  assert.ok(shell instanceof THREE.Mesh);
  assert.equal(shell.material.side, THREE.BackSide);
  assert.equal(shell.material.color.getHex(), 0x141414);
  assert.ok(Math.abs(shell.scale.x - 1.02) < 1e-6);

  // InstancedMesh gets 3 ink edge children (1 per building instance)
  assert.equal(inst.children.length, 3);
  assert.ok(inst.children.every(c => c instanceof THREE.LineSegments));

  // Mural preserves unlit MeshBasicMaterial with no outline added
  assert.ok(mural.material instanceof THREE.MeshBasicMaterial);
  assert.equal(mural.children.length, 0);
});

test('Pilot 2D art, ambient/cluster SFX, doodles, and Gen-Z Focus Pop captions', t => {
  const prevDoc = globalThis.document;
  const prevImg = globalThis.Image;
  const prevCS = globalThis.getComputedStyle;
  const fakeCtx = {
    fillStyle: '', strokeStyle: '', lineWidth: 0, lineJoin: '', lineCap: '', font: '', textAlign: '', textBaseline: '',
    save() {}, restore() {}, translate() {}, rotate() {}, transform() {}, scale() {},
    beginPath() {}, closePath() {}, arc() {}, ellipse() {}, moveTo() {}, quadraticCurveTo() {}, lineTo() {},
    fillRect() {}, strokeRect() {}, stroke() {}, fill() {}, strokeText() {}, fillText() {}, drawImage() {},
    measureText: () => ({ width: 120 }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
  };
  globalThis.document = {
    documentElement: {},
    createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx }),
  };
  const pendingImgs = [];
  globalThis.Image = class {
    set src(v) { this._src = v; pendingImgs.push(this); }
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => 'Be Vietnam Pro' });
  t.after(() => {
    globalThis.document = prevDoc;
    globalThis.Image = prevImg;
    globalThis.getComputedStyle = prevCS;
  });

  // Ambient residential SFX fill pilot blocks even when places list is empty
  const emptySounds = foodSoundMarks([]);
  const words = new Set(emptySounds.features.map(f => f.properties.icon));
  for (const expected of ['XÈO XÈO!', 'RỘP RỘP!', 'XÌ XỤP!', 'THƠM NỨC!']) {
    assert.ok(words.has(expected), `Missing comic SFX ${expected}`);
  }

  // Real cluster in pilot zone yields a cluster SFX at the eatery coordinates
  const clustered = foodSoundMarks([
    { id: 'p1', name: 'A', address: '10 Xuân Diệu', dishType: 'banh-xeo', iconKey: 'banh-xeo', location: { lng: 108.21655, lat: 16.08945 } },
    { id: 'p2', name: 'B', address: '12 Xuân Diệu', dishType: 'banh-xeo', iconKey: 'banh-xeo', location: { lng: 108.2166, lat: 16.08948 } },
  ]);
  assert.ok(clustered.features.some(f => f.properties.icon === 'XÈO XÈO!' && f.geometry.coordinates[0] === 108.21655));

  // Gen-Z captions adapt to riverfront, alley, East Bank seafood, dish, and locale
  assert.equal(pilotPopCaption({ id: '1', address: '12 Như Nguyệt', dishType: 'ca-phe', location: { lng: 108.2192, lat: 16.09 } }, 'vi'), 'VIEW SÔNG CHILL!');
  assert.equal(pilotPopCaption({ id: '2', address: 'K15/4 Đống Đa', dishType: 'mi-quang', location: { lng: 108.216, lat: 16.089 } }, 'vi'), 'QUÁN HẺM NGON ĐIÊN!');
  assert.equal(pilotPopCaption({ id: '3', address: '22 Xuân Diệu', dishType: 'banh-xeo', location: { lng: 108.216, lat: 16.089 } }, 'vi'), 'GIÒN RỤM ĐỈNH NÓC!');
  assert.equal(pilotPopCaption({ id: '4', address: 'Lô 8 Võ Nguyên Giáp', dishType: 'hai-san', location: { lng: 108.247, lat: 16.081 } }, 'vi'), 'HẢI SẢN SƠN TRÀ ĐỈNH!');
  assert.equal(pilotPopCaption({ id: '1', address: '12 Như Nguyệt', dishType: 'ca-phe', location: { lng: 108.2192, lat: 16.09 } }, 'en'), 'CHILL RIVER VIEW!');

  // East Bank decorative stickers cover Hải sản, Bánh xèo, Chè and yield near real places
  const allEast = eastBankStickerMarks([]);
  assert.equal(allEast.features.length, EAST_BANK_STICKERS.length);
  const eastKinds = new Set(allEast.features.map(f => f.properties.icon));
  for (const kind of ['hai-san', 'banh-xeo', 'che']) assert.ok(eastKinds.has(kind));
  const yieldedEast = eastBankStickerMarks([
    { id: 'real1', name: 'Hải sản thật', address: 'Phạm Văn Đồng', dishType: 'hai-san', location: { lng: 108.2342, lat: 16.0719 } },
  ]);
  assert.equal(yieldedEast.features.length, EAST_BANK_STICKERS.length - 1);

  // addPilotArt wires ground stencils (including SƠN TRÀ), SFX, 1-atlas doodles (both banks), and East Bank dish stickers
  const layers = [{ id: 'comic-streets', type: 'symbol' }];
  const images = new Set();
  const sources = new Map();
  const mockMap = {
    getLayer: id => layers.find(l => l.id === id),
    addImage: id => images.add(id),
    addSource: (id, src) => sources.set(id, src),
    addLayer: layer => layers.push(layer),
    once() {},
  };
  const originalPath = globalThis.Path2D;
  globalThis.Path2D = class {};
  try {
    addOverviewArt(mockMap, 'vi', COMIC_LOD.detailMinZoom);
  } finally {
    if (originalPath) globalThis.Path2D = originalPath;
    else delete globalThis.Path2D;
  }
  const art = layers.find(l => l.id === 'comic-overview-art');
  const marks = sources.get(art.source).data.features;
  assert.equal(art.maxzoom, COMIC_LOD.detailMinZoom);
  assert.deepEqual(art.paint['icon-opacity'].slice(-2), [COMIC_LOD.detailMinZoom, 0]);
  assert.equal(art.layout['icon-ignore-placement'], true);
  assert.ok(marks.length <= 6 && marks.every(f => images.has(f.properties.icon)));
  assert.deepEqual(new Set(marks.map(f => f.properties.icon)),
    new Set(['memo-noodles', 'memo-coffee', 'han-duck', 'han-boat']));
  addPilotArt(mockMap, []);
  for (const img of pendingImgs) img.onload?.();
  assert.ok(PILOT_GROUND_STAMPS.some(([label]) => label === 'SƠN TRÀ'));
  assert.ok(images.has('SƠN TRÀ'));
  assert.ok(PILOT_DOODLES.some(([, lng, lat]) => inEastBank({ lng, lat })));
  assert.ok(inComicZone({ lng: 108.235, lat: 16.072 }));
  // District stencils visible below zoom 14; zone stencils, SFX, doodles & decorative stickers locked to >= 15.5
  const districtLayer = layers.find(l => l.id === 'pilot-district-stencils');
  assert.ok(districtLayer && districtLayer.minzoom < COMIC_LOD.clusterMinZoom);
  assert.equal(districtLayer.layout['icon-pitch-alignment'], 'map');
  assert.deepEqual(PILOT_DISTRICT_STAMPS.map(([name]) => name), ['HẢI CHÂU', 'SƠN TRÀ']);
  const ground = layers.find(l => l.id === 'pilot-ground-prints');
  assert.equal(ground.minzoom, COMIC_LOD.detailMinZoom);
  assert.equal(ground.layout['icon-pitch-alignment'], 'map');
  assert.equal(ground.layout['icon-rotation-alignment'], 'map');
  const sfxLayer = layers.find(l => l.id === 'pilot-food-sounds');
  assert.equal(sfxLayer.minzoom, COMIC_LOD.detailMinZoom);
  const doodlesLayer = layers.find(l => l.id === 'pilot-doodles');
  assert.equal(doodlesLayer.type, 'symbol');
  assert.equal(doodlesLayer.minzoom, COMIC_LOD.detailMinZoom);
  for (const name of ['doodle-stools', 'doodle-tree', 'doodle-bike', 'doodle-cart']) {
    assert.ok(images.has(name), `Missing atlas sprite ${name}`);
  }
  const eastStickersLayer = layers.find(l => l.id === 'east-bank-dish-stickers');
  assert.equal(eastStickersLayer.type, 'symbol');
  assert.equal(eastStickersLayer.minzoom, COMIC_LOD.detailMinZoom);
  for (const key of ['east-sticker-hai-san', 'east-sticker-banh-xeo', 'east-sticker-che']) {
    assert.ok(images.has(key), `Missing East Bank sticker ${key}`);
  }
  // Raised floating 3D-pop comic landmark callouts stand upright (viewport pitch alignment)
  const calloutLayer = layers.find(l => l.id === 'comic-landmark-callouts');
  assert.ok(calloutLayer && calloutLayer.minzoom < COMIC_LOD.clusterMinZoom);
  assert.equal(calloutLayer.layout['icon-pitch-alignment'], 'viewport');
  assert.equal(calloutLayer.layout['icon-anchor'], 'bottom');
  const calloutLabels = COMIC_LANDMARK_CALLOUTS.map(c => c.label);
  for (const name of ['CHỢ HÀN', 'CHỢ CỒN', 'BIỂN MỸ KHÊ', 'CHÙA LINH ỨNG', 'NGŨ HÀNH SƠN', 'CẦU RỒNG', 'CẦU SÔNG HÀN']) {
    assert.ok(calloutLabels.includes(name), `Missing raised callout ${name}`);
  }
});

test('Cầu Sông Hàn Toon cables (#FFE033 / #FF2E7E), centered 90-degree swing lerp, and 5-tap combo', async () => {
  const bytes = await readFile(new URL('../public/landmarks/cau-song-han.glb', import.meta.url));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const { scene } = await new GLTFLoader().parseAsync(buffer, '');

  fitRiverCrossing(THREE, scene, 'cau-song-han', { metersPerUnit: 0.83, heightScale: 1.15, widthScale: 0.95 }, '#3FC5E8');
  styleHanBridgeComic(THREE, scene);
  applyComicStyle(scene, { three: THREE, outline: 'auto' });

  const cables = scene.getObjectByName('Dây_văng');
  const cableColors = [];
  cables.traverse(o => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshToonMaterial) {
      cableColors.push(o.material.color.getHex());
    }
  });
  assert.ok(cableColors.includes(0xFFE033), 'Inner stay cables should be comic yellow #FFE033');
  assert.ok(cableColors.includes(0xFF2E7E), 'Outer stay cables should be comic pink #FF2E7E');

  const swing = setupHanBridgeSwing(THREE, scene);
  assert.ok(swing, 'Should build swing controller for Nhịp_quay');
  const pivot = scene.getObjectByName('HanBridgeSwingPivot');
  assert.ok(pivot, 'Pivot group should exist');
  assert.ok(Math.abs(pivot.position.x - (-8.349)) < 0.05);

  // Tween/Lerp opens smoothly to 90 degrees and stops requesting repaints once settled
  swing.setTargetAngle(Math.PI / 2);
  let moving = true;
  for (let i = 0; i < 160 && moving; i++) moving = swing.step(33);
  assert.equal(moving, false);
  assert.ok(Math.abs(swing.getAngle() - Math.PI / 2) < 0.005);
  assert.ok(Math.abs(pivot.rotation.y - Math.PI / 2) < 0.005);

  // Tween/Lerp closes smoothly back to 0 degrees
  swing.setTargetAngle(0);
  moving = true;
  for (let i = 0; i < 160 && moving; i++) moving = swing.step(33);
  assert.equal(moving, false);
  assert.equal(swing.getAngle(), 0);

  // 5 consecutive taps within 1.5s trigger Easter Egg; long gap resets combo
  let clock = 1000;
  const combo = createTapCombo(5, 1500, () => clock);
  for (let i = 0; i < 4; i++) {
    assert.equal(combo.tap(), false);
    clock += 250;
  }
  assert.equal(combo.tap(), true);
  assert.equal(combo.count(), 0);
  assert.equal(combo.tap(), false);
  clock += 2000;
  assert.equal(combo.tap(), false);
  assert.equal(combo.count(), 1);

  // Bridge hit test matches bridge span and rejects distant map taps
  assert.equal(isHanBridgeHit({ lng: 108.22684, lat: 16.07215 }, 15), true);
  assert.equal(isHanBridgeHit({ lng: 108.2259, lat: 16.07205 }, 15), true);
  assert.equal(isHanBridgeHit({ lng: 108.235, lat: 16.074 }, 15), false);
});

test('Cầu Rồng 3D bản Toon (#FFC928, đỏ san hô, xanh ngọc, mực #141414) và hit-test đầu rồng khè lửa', async () => {
  const bytes = await readFile(new URL('../public/landmarks/cau-rong.glb', import.meta.url));
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const { scene } = await new GLTFLoader().parseAsync(buffer, '');

  fitRiverCrossing(THREE, scene, 'cau-rong', { metersPerUnit: 0.85, heightScale: 1.15, widthScale: 0.9 }, '#3FC5E8');
  styleDragonBridgeComic(THREE, scene);
  applyComicStyle(scene, { three: THREE, outline: 'auto' });

  const dragonGold = scene.getObjectByName('Gold');
  const redPaving = scene.getObjectByName('Red_paving');
  const railing = scene.getObjectByName('Railing');
  const hangers = scene.getObjectByName('Thanh_treo');
  assert.ok(dragonGold.material instanceof THREE.MeshToonMaterial);
  assert.equal(dragonGold.material.color.getHex(), 0xFFC928);
  assert.equal(redPaving.material.color.getHex(), 0xEC5B49);
  assert.equal(railing.material.color.getHex(), 0x27B59B);
  assert.ok(dragonGold.children.some(c => c.name === 'comic-outline-edges' || c.name === 'comic-outline-shell'));
  // Fine dense parts (railing, vertical hangers) skip black ink lines so aerial views never turn black
  assert.equal(railing.children.length, 0);
  hangers.traverse(o => { if (o instanceof THREE.Mesh) assert.equal(o.children.length, 0); });

  // Zoom-dependent ink fade hides 3D black lines completely from above (zoom <= 14.5) and fades in close-up
  assert.equal(comicInkOpacityForZoom(14.0), 0);
  assert.ok(comicInkOpacityForZoom(15.5) > 0 && comicInkOpacityForZoom(15.5) < 0.42);
  assert.equal(comicInkOpacityForZoom(17.0), 0.42);
  updateComicInkForZoom(scene, 14.0);
  scene.traverse(o => {
    if (o.name === 'comic-outline-edges' || o.name === 'comic-outline-shell') assert.equal(o.visible, false);
  });
  updateComicInkForZoom(scene, 16.8);
  assert.equal(dragonGold.children.find(c => c.name === 'comic-outline-edges' || c.name === 'comic-outline-shell').visible, true);

  // 3 Thuận Phước office towers get 3 distinct vibrant Comic colors
  const officeGroup = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(10, 30, 10), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    b.userData.contactShadow = true;
    officeGroup.add(b);
  }
  styleThuanPhuocOfficesComic(THREE, officeGroup);
  const officeColors = officeGroup.children.map(m => m.material.color.getHex());
  assert.equal(new Set(officeColors).size, 3);

  // Head tap triggers near the western mouth end and ignores middle/tail of the bridge
  assert.equal(isDragonHeadHit({ lng: DRAGON_HEAD_COORDS[0], lat: DRAGON_HEAD_COORDS[1] }, 16), true);
  assert.equal(isDragonHeadHit({ lng: 108.2272, lat: 16.06115 }, 16), false);
  assert.equal(isDragonHeadHit({ lng: 108.2292, lat: 16.0612 }, 16), false);
});

test('Thẻ món xuất hiện ở zoom đầu, tránh chồng khi xem xa và bung đủ khi phóng gần', () => {
  assert.equal(getComicLodTier(13.9), 'overview');
  assert.equal(getComicLodTier(14.0), 'cluster');
  assert.equal(getComicLodTier(15.49), 'cluster');
  assert.equal(getComicLodTier(15.5), 'detail');

  // 12 dense places in Hải Châu core + 13 dense places in Sơn Trà
  const samplePlaces = [
    ...Array.from({ length: 12 }, (_, i) => ({
      id: `hc-${i}`,
      name: `Quán Hải Châu ${i}`,
      address: 'Hải Châu',
      dishType: 'mi-quang',
      location: { lng: 108.220 + (i % 4) * 0.0003, lat: 16.066 + Math.floor(i / 4) * 0.0003 },
    })),
    ...Array.from({ length: 13 }, (_, i) => ({
      id: `st-${i}`,
      name: `Quán Sơn Trà ${i}`,
      address: 'Sơn Trà',
      dishType: 'hai-san',
      location: { lng: 108.236 + (i % 4) * 0.0003, lat: 16.071 + Math.floor(i / 4) * 0.0003 },
    })),
  ];

  const project = ({ lng, lat }) => ({ x: (lng - 108.21) * 18000, y: (16.08 - lat) * 18000 });
  const viewport = { width: 900, height: 600 };
  for (const zoom of [12, 13.5, 14.6]) {
    const cards = buildComicLodItems(samplePlaces, zoom, project, viewport);
    assert.deepEqual(cards.map(place => place.id), ['hc-0', 'st-0']);
    assert.equal(cards[0], samplePlaces[0]);
  }
  assert.equal(buildComicLodItems(samplePlaces, 15.5, project, viewport).length, 25);
  assert.deepEqual(buildComicLodItems([], 13, project, viewport), []);
});

test('Spider-Verse / Graffiti Zine towers print real building names and iconic art onto 3D facades', t => {
  const prevDoc = globalThis.document;
  const prevCS = globalThis.getComputedStyle;
  const drawnTexts = [];
  const fakeCtx = {
    fillStyle: '', strokeStyle: '', lineWidth: 0, lineJoin: '', lineCap: '', font: '', textAlign: '', textBaseline: '', globalAlpha: 1,
    save() {}, restore() {}, translate() {}, rotate() {}, transform() {}, clip() {},
    beginPath() {}, closePath() {}, arc() {}, ellipse() {}, rect() {}, moveTo() {}, quadraticCurveTo() {}, lineTo() {},
    fillRect() {}, strokeRect() {}, stroke() {}, fill() {},
    strokeText() {},
    fillText(txt) { drawnTexts.push(String(txt)); },
    measureText: () => ({ width: 120 }),
  };
  globalThis.document = {
    documentElement: {},
    createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx }),
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: () => 'Be Vietnam Pro' });
  t.after(() => {
    globalThis.document = prevDoc;
    globalThis.getComputedStyle = prevCS;
  });

  const skyline = buildDaNangHeroTowersScene(THREE);
  assert.equal(skyline.children.length, DA_NANG_HERO_TOWERS.length);
  assert.equal(SPIDER_VERSE_TOWERS.length, 8);

  // Every hero skyscraper prints outward-facing FrontSide Spider-Verse murals + solid roof cap
  for (const tower of skyline.children) {
    const murals = tower.children.filter(c => c.name === 'LOCAVIA mural');
    const roofs = tower.children.filter(c => c.name.startsWith('tower-roof-'));
    assert.ok(murals.length >= 1, `${tower.name} must have Spider-Verse mural`);
    assert.equal(roofs.length, 1, `${tower.name} must have solid roof cap`);
    assert.ok(murals.every(m => m.material.side === THREE.FrontSide));
  }

  // Applying Comic style preserves unlit Spider-Verse murals while converting roofs/sleeves
  applyComicStyle(skyline, { three: THREE, outline: 'edges', edgeAngle: 45, outlineOpacity: 0.36 });
  skyline.traverse(obj => {
    if (obj.name === 'LOCAVIA mural') assert.ok(obj.material instanceof THREE.MeshBasicMaterial);
  });

  // Blooming Tower + 3 Thuận Phước office towers also receive Spider-Verse facades
  const pilotRoot = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    b.userData.contactShadow = true;
    pilotRoot.add(b);
  }
  decorateThuanPhuocOffices(THREE, pilotRoot);
  addTowerFacade(THREE, pilotRoot, { lng: 108.21655, lat: 16.093 });
  assert.equal(pilotRoot.children[0].children.filter(c => c.name === 'LOCAVIA mural').length, 2);
  assert.ok(pilotRoot.getObjectByName('spiderverse-tower-blooming-tower'));

  for (const expected of ['TRUNG TÂM', 'HÀNH CHÍNH', 'NOVOTEL', 'SKY 36', 'MELIÁ', 'M LANDMARK', 'BLOOMING', 'VIETINBANK', 'INDOCHINA']) {
    assert.ok(drawnTexts.includes(expected), `Expected printed tower name "${expected}"`);
  }
});

test('Interactive 2D Comic Landmark FX registry covers 9 landmarks with valid atlas cells and i18n keys', async () => {
  const vi = JSON.parse(await readFile(new URL('../messages/vi.json', import.meta.url), 'utf8'));
  const en = JSON.parse(await readFile(new URL('../messages/en.json', import.meta.url), 'utf8'));

  assert.equal(LANDMARK_FX_SPOTS.length, 9);
  const usedAtlasCells = new Set();
  for (const spot of LANDMARK_FX_SPOTS) {
    assert.ok(vi.map.fx[spot.messageKey], `Missing vi translation map.fx.${spot.messageKey}`);
    assert.ok(en.map.fx[spot.messageKey], `Missing en translation map.fx.${spot.messageKey}`);
    assert.equal(spot.durationMs, 2000);
    if (spot.atlas) {
      const [col, row] = spot.atlas;
      assert.ok(col >= 0 && col < 5 && row >= 0 && row < 2);
      const key = `${col},${row}`;
      assert.ok(!usedAtlasCells.has(key), `Duplicate atlas cell ${key}`);
      usedAtlasCells.add(key);
    }
  }
  assert.equal(usedAtlasCells.size, 8);

  // Only the authored City Hall GLB remains interactive in this block.
  assert.equal(findLandmarkFxHit({ lng: 108.22288, lat: 16.07698 }, 16)?.id, 'trung-tam-hanh-chinh-corn');
  assert.equal(findLandmarkFxHit({ lng: 108.22359, lat: 16.07728 }, 16), null);
  assert.equal(findLandmarkFxHit({ lng: 108.21573, lat: 16.09057 }, 16), null);
  assert.equal(findLandmarkFxHit({ lng: 108.2475, lat: 16.0617 }, 15)?.id, 'bien-my-khe-wave');
  assert.equal(findLandmarkFxHit({ lng: 108.200, lat: 16.020 }, 15), null);
  assert.equal(findLandmarkFxByCallout('callout-cho-han')?.id, 'cho-han-feast');
  assert.equal(findLandmarkFxByCallout('callout-cong-vien-bien-dong')?.id, 'cong-vien-bien-dong-pigeons');
});
