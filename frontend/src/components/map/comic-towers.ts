import type * as Three from 'three';

type ThreeModule = typeof Three;

export type TowerEmblemKind =
  | 'corn-star'
  | 'dj-sky'
  | 'crown-wave'
  | 'diamond-m'
  | 'bloom'
  | 'crown-spray'
  | 'coin-bolt'
  | 'shop-coffee'
  | 'anchor-hub'
  | 'spray-can'
  | 'bolt-lab';

export interface SpiderVerseTowerSpec {
  id: string;
  /** Tên in trực tiếp lên mặt tiền tòa nhà (1–2 dòng ngắn gọn, sắc nét) */
  lines: readonly string[];
  /** Dòng tag Graffiti phụ phía dưới tên chính */
  tag: string;
  /** Hình vẽ đặc trưng riêng của từng công trình */
  emblem: TowerEmblemKind;
  /** Chiều cao thực trên OpenFreeMap (mét) */
  height: number;
  /** Bảng màu Spider-Verse / Pop-Art cho thân kính & chữ graffiti */
  palette: {
    glassDark: string;
    glassMid: string;
    glassLit: string;
    primary: string;
    secondary: string;
    cyan: string;
  };
  /** Đánh dấu tòa tháp tròn/cong để uốn banner mural ôm theo thân cong */
  curved?: boolean;
  /** Footprint thực trích từ OpenFreeMap z14 ([lng, lat][]) */
  ring: readonly (readonly [number, number])[];
}

export const DA_NANG_TOWERS_ANCHOR = { lng: 108.2242, lat: 16.0722 } as const;
export const DA_NANG_TOWERS_EXTENT: [number, number, number, number] = [108.218, 16.059, 108.233, 16.082];

/** Tòa tháp 131 m góc Đống Đa – Xuân Diệu (Thuận Phước, OSM way 554812110) */
export const BLOOMING_TOWER_SPEC: SpiderVerseTowerSpec = {
  id: 'blooming-tower',
  lines: ['BLOOMING', 'TOWER'],
  tag: 'LOCAVIA · ZINE',
  emblem: 'bloom',
  height: 131,
  palette: {
    glassDark: '#172638',
    glassMid: '#2D4D6B',
    glassLit: '#74C8F2',
    primary: '#FF2E7E',
    secondary: '#FFE033',
    cyan: '#00F0FF',
  },
  ring: [
    [108.2156432, 16.0907637], [108.2160401, 16.0907688], [108.2160455, 16.0902998],
    [108.2155949, 16.0902947], [108.215434, 16.0905111],
  ],
};

/** 7 tòa nhà cao tầng biểu tượng dọc trục Sông Hàn – Bạch Đằng – Trần Phú – Trần Hưng Đạo */
export const DA_NANG_HERO_TOWERS: readonly SpiderVerseTowerSpec[] = [
  {
    id: 'trung-tam-hanh-chinh',
    lines: ['TRUNG TÂM', 'HÀNH CHÍNH'],
    tag: 'TRÁI BẮP · ĐÀ NẴNG',
    emblem: 'corn-star',
    height: 167,
    curved: true,
    palette: {
      glassDark: '#113047',
      glassMid: '#1F638C',
      glassLit: '#74C8F2',
      primary: '#FFE033',
      secondary: '#FF2E7E',
      cyan: '#00F0FF',
    },
    ring: [
      [108.222719, 16.07697], [108.222719, 16.077032], [108.222735, 16.077074],
      [108.222799, 16.077146], [108.222966, 16.077182], [108.223051, 16.077135],
      [108.223089, 16.077053], [108.223094, 16.076976], [108.223078, 16.076909],
      [108.223025, 16.076816], [108.222874, 16.076816], [108.222805, 16.076831],
      [108.222772, 16.076857], [108.22274, 16.076898],
    ],
  },
  {
    id: 'novotel-sky36',
    lines: ['NOVOTEL', 'SKY 36'],
    tag: 'ROOFTOP · HAN RIVER',
    emblem: 'dj-sky',
    height: 166,
    curved: true,
    palette: {
      glassDark: '#1B1438',
      glassMid: '#37296E',
      glassLit: '#B89BF5',
      primary: '#FF2E7E',
      secondary: '#00F0FF',
      cyan: '#FFE033',
    },
    ring: [
      [108.22332, 16.077393], [108.22332, 16.077419], [108.223513, 16.077439],
      [108.223609, 16.077439], [108.223717, 16.077414], [108.223786, 16.077367],
      [108.223819, 16.077336], [108.223819, 16.077269], [108.223786, 16.077177],
      [108.223749, 16.07712], [108.223674, 16.077074], [108.223475, 16.077043],
      [108.223363, 16.077037],
    ],
  },
  {
    id: 'melia-vinpearl',
    lines: ['MELIÁ', 'VINPEARL'],
    tag: 'EAST BANK · RIVERFRONT',
    emblem: 'crown-wave',
    height: 162,
    palette: {
      glassDark: '#162B3A',
      glassMid: '#2D5F75',
      glassLit: '#6ED4B3',
      primary: '#FFE033',
      secondary: '#FF6B4A',
      cyan: '#00F0FF',
    },
    ring: [
      [108.22921, 16.071058], [108.229215, 16.071259], [108.229703, 16.071249],
      [108.229698, 16.070811], [108.229516, 16.070816], [108.229521, 16.071053],
    ],
  },
  {
    id: 'm-landmark',
    lines: ['M LANDMARK'],
    tag: 'MARRIOTT · BẠCH ĐẰNG',
    emblem: 'diamond-m',
    height: 150,
    palette: {
      glassDark: '#23192D',
      glassMid: '#4A315E',
      glassLit: '#FF8A7A',
      primary: '#FFE033',
      secondary: '#FF2E7E',
      cyan: '#00F0FF',
    },
    ring: [
      [108.224044, 16.072218], [108.224065, 16.072218], [108.22406, 16.072295],
      [108.224816, 16.072342], [108.224843, 16.072115], [108.224124, 16.072058],
      [108.224114, 16.072161], [108.224076, 16.072156], [108.224071, 16.072192],
      [108.224044, 16.072187],
    ],
  },
  {
    id: 'crowne-plaza',
    lines: ['CROWNE', 'PLAZA'],
    tag: 'CITY CENTRE · HẢI CHÂU',
    emblem: 'crown-spray',
    height: 114,
    palette: {
      glassDark: '#1E243B',
      glassMid: '#3C4873',
      glassLit: '#FFA96B',
      primary: '#FF2E7E',
      secondary: '#FFE033',
      cyan: '#00F0FF',
    },
    ring: [
      [108.221641, 16.07497], [108.221962, 16.075037],
      [108.222032, 16.074713], [108.221716, 16.074646],
    ],
  },
  {
    id: 'vietinbank-tower',
    lines: ['VIETINBANK'],
    tag: 'TOWER · TRẦN QUỐC TOẢN',
    emblem: 'coin-bolt',
    height: 107,
    palette: {
      glassDark: '#102845',
      glassMid: '#1C518C',
      glassLit: '#74C8F2',
      primary: '#FFE033',
      secondary: '#FF3D5A',
      cyan: '#00F0FF',
    },
    ring: [
      [108.222129, 16.066661], [108.222504, 16.066625],
      [108.222472, 16.066341], [108.222102, 16.066377],
    ],
  },
  {
    id: 'indochina-mall',
    lines: ['INDOCHINA', 'MALL'],
    tag: '74 BẠCH ĐẰNG · CHILL',
    emblem: 'shop-coffee',
    height: 74,
    palette: {
      glassDark: '#26231F',
      glassMid: '#594A38',
      glassLit: '#FFD859',
      primary: '#FF8A7A',
      secondary: '#FFE033',
      cyan: '#3FC5E8',
    },
    ring: [
      [108.224768, 16.069836], [108.224714, 16.070053], [108.22473, 16.070063],
      [108.224736, 16.070089], [108.224865, 16.070094], [108.224908, 16.069836],
      [108.224902, 16.069821],
    ],
  },
];

export const SPIDER_VERSE_TOWERS: readonly SpiderVerseTowerSpec[] = [
  BLOOMING_TOWER_SPEC,
  ...DA_NANG_HERO_TOWERS,
];

interface OfficeMuralSpec {
  lines: readonly string[];
  tag: string;
  emblem: TowerEmblemKind;
  palette: SpiderVerseTowerSpec['palette'];
}

export const THUAN_PHUOC_OFFICE_ART: readonly OfficeMuralSpec[] = [
  {
    lines: ['THUẬN PHƯỚC', 'HUB'],
    tag: 'RIVERSIDE · ZINE',
    emblem: 'anchor-hub',
    palette: {
      glassDark: '#152B3E', glassMid: '#2D6085', glassLit: '#74C8F2',
      primary: '#FFE033', secondary: '#FF2E7E', cyan: '#00F0FF',
    },
  },
  {
    lines: ['XUÂN DIỆU', 'STUDIO'],
    tag: 'STREET ART · DN',
    emblem: 'spray-can',
    palette: {
      glassDark: '#2B1B36', glassMid: '#593372', glassLit: '#FFD859',
      primary: '#FF2E7E', secondary: '#FFE033', cyan: '#00F0FF',
    },
  },
  {
    lines: ['LOCAVIA', 'TOWER'],
    tag: 'FOOD MAP · HQ',
    emblem: 'bolt-lab',
    palette: {
      glassDark: '#2D1D1E', glassMid: '#6E3538', glassLit: '#FF8A7A',
      primary: '#FFE033', secondary: '#00F0FF', cyan: '#FF2E7E',
    },
  },
];

/** Vẽ biểu tượng đặc trưng phong cách Spider-Verse / Graffiti Pop-Art ngay trên mặt tiền tòa nhà. */
function drawEmblem(ctx: CanvasRenderingContext2D, kind: TowerEmblemKind, cx: number, cy: number, r: number, pal: SpiderVerseTowerSpec['palette']) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Vòng halo halftone tròn sau biểu tượng
  ctx.fillStyle = pal.cyan;
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.arc(6, 6, r * 1.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 8;

  if (kind === 'corn-star') {
    // Quả bắp cách điệu + ngôi sao vàng (Tòa nhà Trái Bắp – Trung tâm Hành chính Đà Nẵng)
    ctx.fillStyle = '#FFE033';
    ctx.beginPath();
    ctx.ellipse(0, 6, r * 0.56, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hạt bắp lưới chéo comic
    ctx.strokeStyle = '#C97B00';
    ctx.lineWidth = 3.5;
    for (let y = -r * 0.45; y <= r * 0.55; y += r * 0.28) {
      ctx.beginPath(); ctx.moveTo(-r * 0.42, y); ctx.lineTo(r * 0.42, y); ctx.stroke();
    }
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 7;
    // Hai lá bắp ôm chân
    ctx.fillStyle = '#8CE64C';
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, r * 0.92); ctx.quadraticCurveTo(-r * 0.95, r * 0.2, -r * 0.35, -r * 0.1);
    ctx.quadraticCurveTo(-r * 0.45, r * 0.45, -r * 0.1, r * 0.92); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.55, r * 0.92); ctx.quadraticCurveTo(r * 0.95, r * 0.2, r * 0.35, -r * 0.1);
    ctx.quadraticCurveTo(r * 0.45, r * 0.45, r * 0.1, r * 0.92); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Ngôi sao trên đỉnh
    drawStar(ctx, 0, -r * 0.72, 5, r * 0.34, r * 0.16, '#FF2E7E');
  } else if (kind === 'dj-sky') {
    // Đĩa vinyl DJ + sóng âm rooftop (Novotel SKY36)
    ctx.fillStyle = '#141414';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#00F0FF'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.64, -0.6, 2.3); ctx.stroke();
    ctx.strokeStyle = '#FF2E7E';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.46, 2.4, 5.4); ctx.stroke();
    ctx.fillStyle = '#FF2E7E'; ctx.strokeStyle = '#141414'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FFE033';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2); ctx.fill();
    // Cột sóng âm equalizer 2 bên
    ctx.fillStyle = '#FFE033';
    for (let i = -2; i <= 2; i++) {
      const h = (3 - Math.abs(i)) * r * 0.22;
      ctx.fillRect(i * r * 0.24 - 6, r * 0.92 - h * 0.4, 12, h * 0.45);
    }
  } else if (kind === 'crown-wave' || kind === 'crown-spray') {
    // Vương miện Pop-Art 3 đỉnh + sóng biển / vệt sơn
    ctx.fillStyle = '#FFE033';
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, r * 0.35);
    ctx.lineTo(-r * 0.95, -r * 0.45);
    ctx.lineTo(-r * 0.36, -r * 0.05);
    ctx.lineTo(0, -r * 0.72);
    ctx.lineTo(r * 0.36, -r * 0.05);
    ctx.lineTo(r * 0.95, -r * 0.45);
    ctx.lineTo(r * 0.85, r * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Ngọc nhấn trên 3 đỉnh
    for (const [x, y, c] of [[-r * 0.95, -r * 0.52, '#FF2E7E'], [0, -r * 0.8, '#00F0FF'], [r * 0.95, -r * 0.52, '#FF2E7E']] as const) {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(x, y, r * 0.13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (kind === 'crown-wave') {
      ctx.strokeStyle = '#00F0FF'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(-r * 0.9, r * 0.68); ctx.quadraticCurveTo(-r * 0.45, r * 0.38, 0, r * 0.68);
      ctx.quadraticCurveTo(r * 0.45, r * 0.96, r * 0.9, r * 0.68); ctx.stroke();
    } else {
      // Vệt sơn nhỏ giọt graffiti
      ctx.fillStyle = '#FF2E7E';
      for (const [x, h] of [[-r * 0.55, r * 0.45], [-r * 0.05, r * 0.62], [r * 0.48, r * 0.38]] as const) {
        ctx.fillRect(x, r * 0.36, 12, h);
      }
    }
  } else if (kind === 'diamond-m') {
    // Kim cương lấp lánh + chữ M Wildstyle (M Landmark)
    ctx.fillStyle = '#00F0FF';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92); ctx.lineTo(r * 0.88, -r * 0.15);
    ctx.lineTo(0, r * 0.92); ctx.lineTo(-r * 0.88, -r * 0.15);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#FF2E7E';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92); ctx.lineTo(r * 0.42, -r * 0.15); ctx.lineTo(0, r * 0.92); ctx.lineTo(-r * 0.42, -r * 0.15);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.font = `italic 1000 ${Math.round(r * 1.05)}px "Arial Black", Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#141414'; ctx.lineWidth = 10; ctx.strokeText('M', 0, 4);
    ctx.fillStyle = '#FFE033'; ctx.fillText('M', 0, 4);
  } else if (kind === 'bloom') {
    // Bông hoa Pop-Art 6 cánh bùng nổ (Blooming Tower)
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.fillStyle = i % 2 === 0 ? '#FF2E7E' : '#FFE033';
      ctx.beginPath(); ctx.ellipse(0, -r * 0.52, r * 0.28, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = '#00F0FF';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (kind === 'coin-bolt' || kind === 'bolt-lab') {
    // Tia sét Pop-Art + vòng đồng xu năng lượng
    ctx.fillStyle = kind === 'coin-bolt' ? '#FFE033' : '#00F0FF';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = kind === 'coin-bolt' ? '#FF2E7E' : '#FFE033';
    ctx.beginPath();
    ctx.moveTo(r * 0.16, -r * 0.72); ctx.lineTo(-r * 0.42, r * 0.06); ctx.lineTo(r * 0.02, r * 0.06);
    ctx.lineTo(-r * 0.18, r * 0.74); ctx.lineTo(r * 0.46, -r * 0.08); ctx.lineTo(r * 0.02, -r * 0.08);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (kind === 'shop-coffee') {
    // Túi shopping + ly cà phê ven sông (Indochina Mall)
    ctx.fillStyle = '#FF8A7A';
    ctx.fillRect(-r * 0.65, -r * 0.25, r * 1.05, r * 1.05);
    ctx.strokeRect(-r * 0.65, -r * 0.25, r * 1.05, r * 1.05);
    ctx.beginPath(); ctx.arc(-r * 0.12, -r * 0.25, r * 0.32, Math.PI, 0); ctx.stroke();
    // Ly cà phê nhỏ phía trước
    ctx.fillStyle = '#FFE033';
    ctx.beginPath();
    ctx.moveTo(r * 0.1, r * 0.05); ctx.lineTo(r * 0.78, r * 0.05);
    ctx.lineTo(r * 0.68, r * 0.82); ctx.lineTo(r * 0.2, r * 0.82);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (kind === 'anchor-hub') {
    // Mỏ neo ven sông Hàn
    ctx.strokeStyle = '#FFE033'; ctx.lineWidth = 14;
    ctx.beginPath(); ctx.moveTo(0, -r * 0.65); ctx.lineTo(0, r * 0.68); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.3); ctx.lineTo(r * 0.45, -r * 0.3); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.62, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
    ctx.strokeStyle = '#141414'; ctx.lineWidth = 5;
    ctx.fillStyle = '#FF2E7E';
    ctx.beginPath(); ctx.arc(0, -r * 0.68, r * 0.22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    // Bình xịt sơn Graffiti (spray-can)
    ctx.rotate(-0.18);
    ctx.fillStyle = '#FF2E7E';
    ctx.fillRect(-r * 0.42, -r * 0.3, r * 0.84, r * 1.08);
    ctx.strokeRect(-r * 0.42, -r * 0.3, r * 0.84, r * 1.08);
    ctx.fillStyle = '#FFE033';
    ctx.fillRect(-r * 0.42, r * 0.05, r * 0.84, r * 0.38);
    ctx.strokeRect(-r * 0.42, r * 0.05, r * 0.84, r * 0.38);
    ctx.fillStyle = '#FFF6E0';
    ctx.fillRect(-r * 0.16, -r * 0.62, r * 0.32, r * 0.32);
    ctx.strokeRect(-r * 0.16, -r * 0.62, r * 0.32, r * 0.32);
  }
  ctx.restore();
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, points: number, outerR: number, innerR: number, fill: string) {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 6;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Tạo texture mặt kính Comic + chấm halftone cho thân tòa nhà cao tầng. */
function makeGlassTexture(T: ThreeModule, pal: SpiderVerseTowerSpec['palette']) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = pal.glassDark;
  ctx.fillRect(0, 0, 256, 512);

  // Dải kính kiến trúc 8 cột × 24 tầng
  for (let col = 0; col < 8; col++) {
    for (let row = 0; row < 24; row++) {
      const x = 6 + col * 31;
      const y = 8 + row * 21;
      const hash = (col * 7 + row * 13) % 11;
      ctx.fillStyle = hash === 0 ? pal.glassLit : hash % 3 === 0 ? pal.glassMid : '#274056';
      ctx.fillRect(x, y, 25, 16);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.fillRect(x, y, 3, 16);
    }
  }
  // Lớp Ben-Day halftone nhẹ theo phong cách Spider-Verse
  ctx.fillStyle = 'rgba(20, 20, 20, 0.22)';
  for (let x = 4; x < 256; x += 12) {
    for (let y = 4; y < 512; y += 12) {
      ctx.beginPath();
      ctx.arc(x + ((y / 12) % 2 ? 6 : 0), y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

/**
 * Tạo mural Spider-Verse / Graffiti Zine in thẳng tên tòa nhà (chồng màu lệch CMYK + halftone + vệt sơn)
 * cùng hình vẽ đặc trưng của từng công trình.
 */
export function makeSpiderVerseMuralTexture(
  T: ThreeModule,
  spec: Pick<SpiderVerseTowerSpec, 'lines' | 'tag' | 'emblem' | 'palette'>,
) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const { palette: pal } = spec;

  // 1. Nền tranh mural Graffiti khung truyện tranh nghiêng năng lượng Spider-Verse
  ctx.fillStyle = '#141414';
  ctx.fillRect(14, 14, 488, 488);
  ctx.fillStyle = pal.glassDark;
  ctx.fillRect(6, 6, 488, 488);

  // Vệt chéo comic speed-slash nền sau
  ctx.save();
  ctx.beginPath();
  ctx.rect(10, 10, 480, 480);
  ctx.clip();
  ctx.fillStyle = pal.secondary;
  ctx.globalAlpha = 0.2;
  ctx.beginPath(); ctx.moveTo(-20, 110); ctx.lineTo(520, 20); ctx.lineTo(520, 165); ctx.lineTo(-20, 250); ctx.closePath(); ctx.fill();
  ctx.fillStyle = pal.primary;
  ctx.globalAlpha = 0.22;
  ctx.beginPath(); ctx.moveTo(-20, 320); ctx.lineTo(520, 225); ctx.lineTo(520, 340); ctx.lineTo(-20, 430); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;

  // Chấm Ben-Day halftone đậm ở góc trên & dưới
  ctx.fillStyle = pal.cyan;
  ctx.globalAlpha = 0.24;
  for (let x = 18; x < 484; x += 18) {
    for (let y = 18; y < 145; y += 18) {
      const radius = Math.max(1.2, 4.4 - y / 38);
      ctx.beginPath(); ctx.arc(x + ((y / 18) % 2 ? 9 : 0), y, radius, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = pal.primary;
  for (let x = 18; x < 484; x += 18) {
    for (let y = 365; y < 484; y += 18) {
      const radius = Math.max(1.2, (y - 340) / 36);
      ctx.beginPath(); ctx.arc(x + ((y / 18) % 2 ? 9 : 0), y, radius, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Vệt sơn phun dọc sau chữ
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = [pal.primary, pal.secondary, pal.cyan][i % 3];
    ctx.globalAlpha = 0.45;
    ctx.fillRect(28 + i * 19, 240 + Math.sin(i * 5) * 32, 7, 130 + Math.cos(i * 3) * 44);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // 2. Hình vẽ đặc trưng công trình (nửa trên mural)
  drawEmblem(ctx, spec.emblem, 250, 142, 84, pal);

  // 3. Tên tòa nhà in lớn kiểu Spider-Verse Graffiti (chồng màu lệch Cyan / Magenta / Vàng / Viền đen)
  ctx.save();
  ctx.translate(252, 336);
  ctx.transform(1, -0.08, -0.14, 1, 0, 0);
  const family = typeof globalThis.getComputedStyle === 'function' && typeof globalThis.document !== 'undefined'
    ? (globalThis.getComputedStyle(globalThis.document.documentElement).getPropertyValue('--font-be-vietnam') || 'Arial Black')
    : 'Arial Black';
  const fontSize = spec.lines.length > 1 ? 68 : 74;
  ctx.font = `italic 1000 ${fontSize}px ${family}, "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const maxW = 438;
  const lineGap = 68;

  spec.lines.forEach((line, idx) => {
    const y = (idx - (spec.lines.length - 1) / 2) * lineGap;
    // Lớp lệch CMYK Spider-Verse (Cyan trái, Magenta phải)
    ctx.fillStyle = pal.cyan;
    ctx.fillText(line, -8, y - 4, maxW);
    ctx.fillStyle = pal.secondary;
    ctx.fillText(line, 9, y + 6, maxW);
    // Viền mực đen dày + bóng cứng
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 22;
    ctx.strokeText(line, 4, y + 7, maxW);
    ctx.strokeText(line, 0, y, maxW);
    // Mặt chữ rực nổi
    ctx.fillStyle = idx === 0 ? pal.primary : '#FFF6E0';
    ctx.fillText(line, 0, y, maxW);
    // Đường highlight mảnh trắng
    ctx.strokeStyle = '#FFF6E0';
    ctx.lineWidth = 2.5;
    ctx.strokeText(line, -1, y - 2, maxW);
  });

  // Dòng tag phụ Graffiti đóng khung bên dưới
  const tagY = (spec.lines.length > 1 ? 82 : 66);
  ctx.font = `italic 900 28px ${family}, Arial, sans-serif`;
  ctx.fillStyle = '#141414';
  ctx.fillRect(-190, tagY - 22, 384, 44);
  ctx.fillStyle = pal.secondary;
  ctx.fillRect(-196, tagY - 27, 384, 44);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 5;
  ctx.strokeRect(-196, tagY - 27, 384, 44);
  ctx.fillStyle = '#141414';
  ctx.fillText(spec.tag, -4, tagY - 4, 360);
  ctx.restore();

  // Khung viền truyện tranh đậm quanh mural
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 488, 488);

  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}

/** Tạo mặt cong banner nhẹ ôm quanh tháp tròn (Trung tâm Hành chính, Novotel SKY36). */
function createCurvedMuralBanner(T: ThreeModule, radius: number, height: number, arcRad: number, centerAngle: number, mat: Three.Material) {
  // CylinderGeometry thetaStart = 0 tại +Z; xoay mặt ngoài hướng ra ngoài đúng theo centerAngle = atan2(outX, outZ)
  const geo = new T.CylinderGeometry(radius, radius, height, 14, 1, true, centerAngle - arcRad / 2, arcRad);
  const mesh = new T.Mesh(geo, mat);
  mesh.name = 'LOCAVIA mural';
  return mesh;
}

/**
 * Xây dựng 1 tòa tháp 3D có mặt kính Comic + mural Spider-Verse Graffiti in thẳng tên & hình vẽ đặc trưng
 * lên hai mặt tiền rộng/dễ thấy nhất (hướng ra ngoài FrontSide, không bao giờ bị ngược chữ).
 */
export function buildSpiderVerseTower(
  T: ThreeModule,
  spec: SpiderVerseTowerSpec,
  anchor: { lng: number; lat: number },
): Three.Group {
  const group = new T.Group();
  group.name = `spiderverse-tower-${spec.id}`;
  const meter = 111_195;
  const xScale = meter * Math.cos((anchor.lat * Math.PI) / 180);

  const points = spec.ring.map(([lng, lat]) =>
    new T.Vector3((lng - anchor.lng) * xScale, 0, (anchor.lat - lat) * meter));
  const box = new T.Box3().setFromPoints(points);
  const center = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());

  // Nới nhẹ 1.035x để ôm sát bên ngoài khối OpenMapTiles extrusion mà không z-fighting
  for (const p of points) p.sub(center).multiplyScalar(1.035).add(center);

  // 1. Vỏ kính Comic bao quanh thân tháp
  const xyz: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  let perimeter = 0;
  const segLengths = points.map((a, i) => a.distanceTo(points[(i + 1) % points.length]));
  const totalPerim = segLengths.reduce((s, d) => s + d, 0) || 1;

  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const j = xyz.length / 3;
    const u0 = (perimeter / totalPerim) * 4;
    perimeter += segLengths[i];
    const u1 = (perimeter / totalPerim) * 4;
    xyz.push(a.x, 0, a.z, b.x, 0, b.z, b.x, spec.height, b.z, a.x, spec.height, a.z);
    uv.push(u0, 0, u1, 0, u1, 1, u0, 1);
    indices.push(j, j + 1, j + 2, j, j + 2, j + 3);
  }
  const wallGeo = new T.BufferGeometry();
  wallGeo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  wallGeo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  wallGeo.setIndex(indices);
  wallGeo.computeVertexNormals();

  const sleeve = new T.Mesh(wallGeo, new T.MeshBasicMaterial({ map: makeGlassTexture(T, spec.palette), side: T.DoubleSide }));
  sleeve.name = `tower-sleeve-${spec.id}`;
  group.add(sleeve);

  // Nắp mái phẳng để tòa tháp kín khối khi nhìn từ trên cao (kể cả ở zoom 13.5–14.5 trước khi fill-extrusion bật).
  if (points.length >= 3) {
    const roofShape = new T.Shape();
    points.forEach((p, idx) => {
      if (idx === 0) roofShape.moveTo(p.x, -p.z);
      else roofShape.lineTo(p.x, -p.z);
    });
    roofShape.closePath();
    const roofGeo = new T.ShapeGeometry(roofShape);
    roofGeo.rotateX(-Math.PI / 2);
    const roof = new T.Mesh(roofGeo, new T.MeshStandardMaterial({ color: spec.palette.glassLit }));
    roof.position.y = spec.height + 0.15;
    roof.name = `tower-roof-${spec.id}`;
    group.add(roof);
  }

  // 2. Mural Spider-Verse Graffiti in tên & hình vẽ đặc trưng (giữ unlit FrontSide để luôn sáng rực, đúng chiều chữ 360°)
  const muralMat = new T.MeshBasicMaterial({
    map: makeSpiderVerseMuralTexture(T, spec),
    side: T.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  if (spec.curved) {
    // Tháp tròn/cong (Trung tâm Hành chính, Novotel SKY36): uốn 2 banner mural lớn ôm 2 phía (Đông hướng sông & Nam/Tây)
    const radius = Math.max(size.x, size.z) * 0.53 + 0.9;
    const bannerH = Math.min(spec.height * 0.48, radius * 2.25);
    const bannerY = spec.height * 0.68;
    for (const angle of [0.35, Math.PI + 0.35]) {
      const banner = createCurvedMuralBanner(T, radius, bannerH, Math.PI * 0.72, angle, muralMat);
      banner.position.set(center.x, bannerY, center.z);
      group.add(banner);
    }
  } else {
    // Tháp vuông/đa giác: chọn 2 mặt tiền rộng nhất hướng ra ngoài đối diện nhau
    type EdgeCandidate = { a: Three.Vector3; b: Three.Vector3; len: number; out: Three.Vector3 };
    const edges: EdgeCandidate[] = points.map((a, i) => {
      const b = points[(i + 1) % points.length];
      const mid = new T.Vector3().addVectors(a, b).multiplyScalar(0.5);
      // Vector pháp tuyến ngang hướng ra khỏi tâm tòa nhà
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const n1 = new T.Vector3(-dz, 0, dx).normalize();
      const toOut = new T.Vector3().subVectors(mid, center);
      if (n1.dot(toOut) < 0) n1.negate();
      return { a, b, len: a.distanceTo(b), out: n1 };
    }).sort((e1, e2) => e2.len - e1.len);

    const chosen: EdgeCandidate[] = [];
    for (const edge of edges) {
      if (edge.len < 12) continue;
      // Tránh đặt 2 mural cùng 1 phía (dot < 0.35)
      if (chosen.every(c => c.out.dot(edge.out) < 0.35)) {
        chosen.push(edge);
        if (chosen.length >= 2) break;
      }
    }

    for (const face of chosen) {
      const w = Math.min(face.len * 0.92, spec.height * 0.65);
      const h = Math.min(w * 1.02, spec.height * 0.54);
      const mural = new T.Mesh(new T.PlaneGeometry(w, h), muralMat);
      mural.name = 'LOCAVIA mural';
      const mid = new T.Vector3().addVectors(face.a, face.b).multiplyScalar(0.5);
      mural.position.set(mid.x + face.out.x * 0.85, spec.height * 0.68, mid.z + face.out.z * 0.85);
      // PlaneGeometry pháp tuyến gốc là +Z -> rotation.y = atan2(out.x, out.z) đảm bảo mặt chữ luôn hướng ra ngoài, đúng trái->phải!
      mural.rotation.y = Math.atan2(face.out.x, face.out.z);
      group.add(mural);
    }
  }

  return group;
}

/** Xây dựng toàn bộ cụm 7 tòa tháp biểu tượng trung tâm Đà Nẵng trong 1 Scene nhẹ (0 file .glb tải thêm). */
export function buildDaNangHeroTowersScene(T: ThreeModule): Three.Group {
  const root = new T.Group();
  root.name = 'da-nang-hero-towers';
  for (const spec of DA_NANG_HERO_TOWERS) {
    root.add(buildSpiderVerseTower(T, spec, DA_NANG_TOWERS_ANCHOR));
  }
  return root;
}

/** Gắn trực tiếp mural Spider-Verse Graffiti (tên & hình đặc trưng) lên mặt tiền 3 tòa văn phòng 3D Thuận Phước. */
export function decorateThuanPhuocOffices(T: ThreeModule, root: Three.Object3D) {
  let idx = 0;
  const targets: Three.Mesh[] = [];
  root.traverse(node => {
    if (node instanceof T.Mesh && node.userData.contactShadow) targets.push(node);
  });

  for (const mesh of targets) {
    const spec = THUAN_PHUOC_OFFICE_ART[idx % THUAN_PHUOC_OFFICE_ART.length];
    idx++;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const b = mesh.geometry.boundingBox;
    if (!b) continue;
    const size = b.getSize(new T.Vector3());
    const center = b.getCenter(new T.Vector3());
    const muralMat = new T.MeshBasicMaterial({
      map: makeSpiderVerseMuralTexture(T, spec),
      side: T.FrontSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    // Đặt mural lên 2 mặt rộng (trục +Z và -Z của khối cục bộ) ở nửa trên tòa nhà
    const w = size.x * 0.84;
    const h = size.y * 0.56;
    const y = b.min.y + size.y * 0.66;
    for (const dir of [1, -1]) {
      const plane = new T.Mesh(new T.PlaneGeometry(w, h), muralMat);
      plane.name = 'LOCAVIA mural';
      plane.position.set(center.x, y, center.z + dir * (size.z / 2 + 0.008));
      plane.rotation.y = dir === 1 ? 0 : Math.PI;
      mesh.add(plane);
    }
  }
}

export function addTowerFacade(T: ThreeModule, root: Three.Object3D, landmark: { lng: number; lat: number }) {
  root.add(buildSpiderVerseTower(T, BLOOMING_TOWER_SPEC, landmark));
}
