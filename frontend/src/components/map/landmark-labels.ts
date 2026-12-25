import type { ExpressionSpecification, Map } from 'maplibre-gl';
import type { Landmark } from './landmarks';

// Match only the bridge names on Positron, never the connecting streets.
const names: Record<string, string> = {
  'cau-song-han': 'Cầu Sông Hàn',
  'cau-vuot-nga-ba-hue': 'Cầu vượt Ngã ba Huế',
  'cau-nguyen-van-troi': 'Cầu Nguyễn Văn Trỗi',
  'cau-rong': 'Cầu Rồng',
  'cau-thuan-phuoc': 'Cầu Thuận Phước',
  'cau-tran-thi-ly': 'Cầu Trần Thị Lý',
};

export function placeModelLabels(map: Map, landmarks: Landmark[], elements: globalThis.Map<string, HTMLElement>) {
  const roadLayer = 'highway-name-major';
  const original = map.getLayer(roadLayer) ? map.getFilter(roadLayer) : undefined;
  const ready = new Set<string>();
  let active = '';
  function update() {
    const zoom = map.getZoom();
    const pitch = Math.cos(map.getPitch() * Math.PI / 180);
    const labels: string[] = [];
    for (const lm of landmarks) {
      const el = elements.get(lm.id);
      if (el && lm.model3d?.bakedComic) el.hidden = zoom < (lm.model3d.minZoom ?? 12);
      if (!ready.has(lm.id) || !lm.model3d || el?.hidden) continue;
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
    show(id: string) {
      ready.add(id);
      update();
    },
    dispose() {
      map.off('zoom', update);
      map.off('pitch', update);
      map.off('rotate', update);
      if (active && original && map.getStyle() && map.getLayer(roadLayer)) map.setFilter(roadLayer, original);
    },
  };
}
