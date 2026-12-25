import type { Map as LibreMap } from 'maplibre-gl';

const ink = '#33261F';

/** Draw at double resolution once per map, then let MapLibre batch the sprites. */
function sprite(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width * 2;
  canvas.height = height * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  ctx.lineCap = ctx.lineJoin = 'round';
  draw(ctx);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function pen(ctx: CanvasRenderingContext2D, path: string, fill = '', width = 1.6, stroke = ink) {
  const shape = new Path2D(path);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill(shape);
  }
  if (width) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(shape);
  }
}

function memo(mint: boolean, title: string, subtitle: string) {
  return sprite(132, 84, ctx => {
    pen(ctx, 'M8 16L129 14V68L114 83H9Z', '#40230D35', 0);
    pen(ctx, 'M4 12L125 11V64L110 79L5 78Z', mint ? '#CDF2DE' : '#FFEFA8', 1.4);
    pen(ctx, 'M110 79L110 64H125Z', mint ? '#83CEB2' : '#F4BC60', 1.2);
    // Gingham washi tape.
    ctx.save();
    ctx.translate(40, 4);
    ctx.rotate(-0.06);
    ctx.fillStyle = '#FFFAE8';
    ctx.fillRect(0, 0, 51, 15);
    ctx.fillStyle = mint ? '#14847566' : '#F44E5166';
    for (let x = 0; x < 51; x += 8) ctx.fillRect(x, 0, 4, 15);
    for (let y = 0; y < 15; y += 8) ctx.fillRect(0, y, 51, 4);
    ctx.strokeStyle = '#49302299';
    ctx.lineWidth = 0.7;
    ctx.strokeRect(0, 0, 51, 15);
    ctx.restore();
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 17px Arial, sans-serif';
    ctx.fillText(title, 64, 41, 78);
    pen(ctx, 'M31 46Q56 43 97 46', '', 1.3);
    ctx.font = 'bold 15px Arial, sans-serif';
    ctx.fillText(subtitle, 64, 63, 102);
    pen(ctx, 'M17 24Q17 33 11 34Q17 35 17 43Q18 35 23 34Q18 33 17 24Z', '#FFFFFF', 1);
    pen(ctx, 'M111 36Q99 24 110 26Q120 19 111 36Z', '#FE7088', 1.1);
  });
}

function duck() {
  return sprite(46, 40, ctx => {
    pen(ctx, 'M2 30Q6 34 13 34M31 35Q40 34 44 30M14 37Q22 39 29 37', '', 2, '#F6FFFF');
    pen(ctx, 'M5 26Q1 32 20 34Q35 35 40 30', '', 1.3, '#186B84');
    pen(ctx, 'M21 17C14 1 40 -4 38 14Q38 19 33 21C40 37 6 37 6 22L4 15Q10 20 21 17Z', '#FFE133', 2);
    pen(ctx, 'M33 15L38 12Q46 13 42 17Q37 20 33 17Z', '#FF842A', 1.4);
    pen(ctx, 'M11 21Q19 18 24 23Q20 33 11 21Z', '#FFBC1E', 1.2);
    pen(ctx, 'M24 10Q26 6 30 6', '', 2.2, '#FFF9D1');
    pen(ctx, 'M32 10v1', '', 3.2);
    pen(ctx, 'M27 15h2', '', 2.7, '#FF9860');
  });
}

function boat() {
  return sprite(60, 46, ctx => {
    pen(ctx, 'M3 33Q13 39 25 38M21 42Q44 43 57 31M2 27L8 30', '', 2, '#FAFFFF');
    pen(ctx, 'M6 21L53 19Q50 36 33 36L16 34Z', '#9E502E', 1.8);
    pen(ctx, 'M5 21Q29 25 54 18L51 24Q28 31 8 25Z', '#FFD389');
    pen(ctx, 'M17 22L18 12H39L42 21Q31 24 17 22Z', '#FFEDC3');
    pen(ctx, 'M13 13L18 8L37 7L43 12Z', '#F16A54');
    pen(ctx, 'M22 16H26V20H22ZM30 16H35V20H30Z', '#528CA0', 1);
    pen(ctx, 'M28 8V2L36 4L28 6', '#FFDA34', 1.3);
    pen(ctx, 'M17 30Q30 33 44 29', '', 1.4, '#FFC780');
  });
}

export function addOverviewArt(map: LibreMap, locale: 'vi' | 'en', detailZoom: number) {
  const vi = locale === 'vi';
  const images = {
    'memo-noodles': memo(false, vi ? 'ĐÓI BỤNG?' : 'HUNGRY?', vi ? 'Mì Quảng nha!' : 'Try Mì Quảng!'),
    'memo-coffee': memo(true, vi ? 'CÀ PHÊ' : 'COFFEE', vi ? 'ngắm sông?' : 'by the river?'),
    'han-duck': duck(),
    'han-boat': boat(),
  };
  for (const [id, image] of Object.entries(images)) map.addImage(id, image, { pixelRatio: 2 });

  const marks: [keyof typeof images, number, number, number, number?][] = [
    ['memo-noodles', 108.2104, 16.0714, -7, 13],
    ['memo-coffee', 108.2374, 16.0678, 6],
    ['han-duck', 108.2246, 16.0885, -6],
    ['han-boat', 108.22735, 16.06955, -14, 13],
    ['han-duck', 108.2282, 16.0642, 5, 14],
    ['han-boat', 108.2264, 16.0578, 9],
  ];
  const id = 'comic-overview-art';
  map.addSource(id, { type: 'geojson', data: {
    type: 'FeatureCollection',
    features: marks.map(([icon, lng, lat, angle, minZoom = 11.8]) => ({
      type: 'Feature', properties: { icon, angle, minZoom },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    })),
  } });
  map.addLayer({
    id, type: 'symbol', source: id, minzoom: 11.8, maxzoom: detailZoom,
    // The bridges are too close together for both stickers in the widest views.
    filter: ['>=', ['zoom'], ['get', 'minZoom']],
    layout: {
      'icon-image': ['get', 'icon'],
      'icon-rotate': ['get', 'angle'],
      'icon-pitch-alignment': 'viewport',
      'icon-rotation-alignment': 'viewport',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-padding': 1,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 12, 0.52, 13.2, 0.8, 14.6, 1],
    },
    paint: {
      'icon-opacity': ['interpolate', ['linear'], ['zoom'], 11.8, 0, 12.35, 1, 14.7, 1, detailZoom, 0],
    },
  });
}
