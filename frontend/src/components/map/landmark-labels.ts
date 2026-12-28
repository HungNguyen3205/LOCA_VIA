import type { ExpressionSpecification, Map } from 'maplibre-gl';
import type { DeckExtent } from './regional-bridges';
import type { Landmark } from './landmarks';

// Match only the bridge names on Positron, never the connecting streets.
const names: Record<string, string> = {
  'cau-song-han': 'Cầu Sông Hàn',
  'cau-vuot-nga-ba-hue': 'Cầu vượt Ngã ba Huế',
  'cau-tien-son': 'Cầu Tiên Sơn',
  'cau-nguyen-van-troi': 'Cầu Nguyễn Văn Trỗi',
  'cau-rong': 'Cầu Rồng',
  'cau-thuan-phuoc': 'Cầu Thuận Phước',
  'cau-tran-thi-ly': 'Cầu Trần Thị Lý',
};

// Restrict the replacement to the two bridge carriageways. The approaches and
// the roads crossing underneath on both banks must remain visible.
const outsideTienSonDeck: ExpressionSpecification = ['!', ['all',
  ['==', ['get', 'brunnel'], 'bridge'],
  ['==', ['get', 'class'], 'trunk'],
  ['within', { type: 'Polygon', coordinates: [[
    [108.2330, 16.0346], [108.2384, 16.0346], [108.2384, 16.0362],
    [108.2330, 16.0362], [108.2330, 16.0346],
  ]] }],
]];

export function placeModelLabels(
  map: Map, landmarks: Landmark[], elements: globalThis.Map<string, HTMLElement>,
  comicNames?: ReadonlySet<string>,
) {
  const roadLayer = 'highway-name-major';
  const original = map.getLayer(roadLayer) ? map.getFilter(roadLayer) : undefined;
  const deckLayers = [
    'urban-major-curb', 'urban-major-asphalt', 'urban-major-centerline',
    'urban-secondary-curb', 'urban-secondary-asphalt', 'urban-secondary-centerline',
    'urban-minor-curb', 'urban-minor-asphalt', 'railway', 'railway_dashline',
  ].filter(id => map.getLayer(id)).map(id => ({ id, filter: map.getFilter(id) ?? null }));
  const pathNames = ['highway-name-path', 'highway-name-minor'].filter(id => map.getLayer(id))
    .map(id => ({ id, filter: map.getFilter(id) ?? null }));
  let regionalNames: string[] = [];
  let deckHidden = false;
  let deckKey = '';
  let outsideRegional: ExpressionSpecification | undefined;
  function hideFlatDeck(hide: boolean, changed = false) {
    if (deckHidden === hide && !changed) return;
    deckHidden = hide;
    for (const { id, filter } of deckLayers) {
      if (!map.getLayer(id)) continue;
      const tests: ExpressionSpecification[] = [];
      if (hide && id.startsWith('urban-major-')) tests.push(outsideTienSonDeck);
      if (outsideRegional) tests.push(outsideRegional);
      map.setFilter(id, tests.length ? ['all', (filter ?? true) as ExpressionSpecification, ...tests] : filter);
    }
  }
  function setRegionalDecks(decks: readonly DeckExtent[]) {
    const key = decks.map(d => d.way.id).join(',');
    if (deckKey === key) return;
    deckKey = key;
    // Only hide bridge features, leaving roads at ground level and the approaches intact.
    const coordinates = decks.map(({ west, east, north, south }) => [[
      [west, south], [east, south], [east, north], [west, north], [west, south],
    ]]);
    outsideRegional = decks.length ? ['!', ['all',
      ['==', ['get', 'brunnel'], 'bridge'],
      ['within', { type: 'MultiPolygon', coordinates }],
    ]] : undefined;
    hideFlatDeck(deckHidden, true);
    // Keep the native label when there is no replacement plaque.
    const next = [...new Set(decks.map(d => d.way.name)
      .filter((n): n is string => !!n && !!comicNames?.has(n.toUpperCase())))];
    if (next.join('|') === regionalNames.join('|')) return;
    regionalNames = next;
    for (const { id, filter } of pathNames) {
      if (map.getLayer(id)) map.setFilter(id, regionalNames.length
        ? ['all', (filter ?? true) as ExpressionSpecification,
          ['!', ['in', ['get', 'name'], ['literal', regionalNames]]]]
        : filter);
    }
    update();
  }
  const ready = new Set<string>();
  let active = '';
  function update() {
    const zoom = map.getZoom();
    const pitch = Math.cos(map.getPitch() * Math.PI / 180);
    const labels: string[] = [...regionalNames];
    let showTienSon = false;
    for (const lm of landmarks) {
      const el = elements.get(lm.id);
      if (el && lm.model3d?.bakedComic) el.hidden = zoom < (lm.model3d.minZoom ?? 12);
      if (!ready.has(lm.id) || !lm.model3d || el?.hidden) continue;
      if (lm.id === 'cau-tien-son') showTienSon = true;
      const label = elements.get(lm.id)?.querySelector<HTMLElement>('.landmark__label');
      if (!label) continue;
      const px = (512 * 2 ** zoom) / (40030229 * Math.cos(lm.lat * Math.PI / 180));
      if (names[lm.id]) {
        if (zoom >= 13.5) labels.push(names[lm.id], lm.en);
        const a = (lm.model3d.rotationDeg + map.getBearing()) * Math.PI / 180;
        const slope = Math.abs(Math.tan(a)) * pitch;
        // Offset the label normal to the projected deck, also in 360° view.
        const side = slope > 1;
        const radius = px * (lm.id === 'cau-tran-thi-ly' ? 19 : lm.id === 'cau-thuan-phuoc' ? 9 : 15);
        const down = 10 + radius * pitch / Math.max(0.25, Math.abs(Math.cos(a))) + slope * 44;
        label.style.transform = side
          ? `translate(calc(50% + ${16 + radius + 12 / slope}px), 50%)`
          : `translateY(calc(100% + ${down}px))`;
      } else if (lm.id === 'linh-ung') {
        label.style.transform = `translateY(calc(100% + ${6 + Math.max(0, 17 * px * pitch - 24 * px * Math.sin(map.getPitch() * Math.PI / 180))}px))`;
      }
    }
    hideFlatDeck(showTienSon);
    const next = labels.join('|');
    if (Array.isArray(original) && (original[0] === 'match' || original[0] === 'all') && active !== next && map.getLayer(roadLayer)) {
      active = next;
      map.setFilter(roadLayer, labels.length
        ? ['all', original as ExpressionSpecification,
          ['!', ['in', ['get', 'name'], ['literal', labels]]],
          ['!', ['in', ['coalesce', ['get', 'name_en'], ''], ['literal', labels]]],
        ]
        : original);
    }
  }
  update();
  map.on('zoom', update);
  map.on('pitch', update);
  map.on('rotate', update);
  return {
    setRegionalDecks,
    show(id: string) {
      ready.add(id);
      update();
    },
    dispose() {
      map.off('zoom', update);
      map.off('pitch', update);
      map.off('rotate', update);
      if (map.getStyle() && regionalNames.length) {
        for (const { id, filter } of pathNames) if (map.getLayer(id)) map.setFilter(id, filter);
      }
      outsideRegional = undefined;
      if (map.getStyle()) hideFlatDeck(false, Boolean(deckKey));
      if (active && original && map.getStyle() && map.getLayer(roadLayer)) map.setFilter(roadLayer, original);
    },
  };
}
