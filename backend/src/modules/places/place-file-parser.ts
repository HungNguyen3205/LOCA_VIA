import { normalizeVi, type MealCategory } from '@locavia/shared';

export interface ParsedMenuItem {
  name: string;
  priceVnd: number | null;
  isSignature: boolean;
  itemType: 'main' | 'side';
}

export interface ParsedImportPlace {
  name: string;
  address: string;
  district: string | null;
  lat: number;
  lng: number;
  mealCategory: MealCategory;
  dishType: string | null;
  signatureDish: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  openingHoursText: string | null;
  sourceUrl: string | null;
  description: string | null;
  isLocal: boolean;
  menuItems: ParsedMenuItem[];
}

export interface ImportPreviewDraft {
  name: string;
  address: string;
  district: string | null;
  lat: number | null;
  lng: number | null;
  mealCategory: MealCategory;
  dishType: string | null;
  signatureDish: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  openingHoursText: string | null;
  sourceUrl: string | null;
  description: string | null;
  isLocal: boolean;
  menuItems: ParsedMenuItem[];
}

export interface ImportPreviewRow {
  rowNumber: number;
  status: 'valid' | 'duplicate' | 'error';
  errors: string[];
  duplicateOf?: { id: string; name: string; address: string; status: string } | null;
  place: ParsedImportPlace | null;
  draft: ImportPreviewDraft;
  rawName: string;
  rawAddress: string;
}

const MAX_IMPORT_ROWS = 300;

function cleanHeader(h: string): string {
  return normalizeVi(h).replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function looksLikeAttachedMenuLine(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  // Dòng thực đơn gắn sau dòng quán, VD: "Mì bò: 35.000 đồng", "Ram: 5.000 đồng/cây", "Bún mắm - 25k"
  if (/^[-*•]\s*\S+/.test(s)) return true;
  if (/^.+?[:–—-]\s*\d/.test(s)) return true;
  return false;
}

function parseRawCsvGrid(text: string): { rows: string[][]; unclosedQuote: boolean } {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return {
    rows: rows.filter((r) => r.some((c) => c.trim().length > 0)),
    unclosedQuote: inQuotes,
  };
}

/** Tự vá dòng CSV bị thiếu dấu ngoặc kép đóng (VD: `"Thứ 2 - Thứ 7: 07:30 - 21:00,`) để không nuốt mất menu và các quán phía dưới. */
function repairUnclosedQuotes(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const quoteCount = (line.match(/"/g) ?? []).length;
      if (quoteCount % 2 === 1) {
        const trimmedEnd = line.trimEnd();
        if (trimmedEnd.endsWith(',')) {
          return `${trimmedEnd.slice(0, -1)}",`;
        }
        return `${trimmedEnd}"`;
      }
      return line;
    })
    .join('\n');
}

function extractAttachedCoordRow(r: string[]): { lat: number; lng: number; sourceUrl?: string } | null {
  const nonEmptyCells = r.map((c) => c.trim()).filter(Boolean);
  if (nonEmptyCells.length === 2) {
    const lat = Number(nonEmptyCells[0]);
    const lng = Number(nonEmptyCells[1]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }
  if (nonEmptyCells.length === 1) {
    const raw = nonEmptyCells[0];
    const coords = extractCoordsFromText(raw);
    if (coords) {
      return {
        ...coords,
        sourceUrl: /^https?:\/\/[^\s/]+/i.test(raw) ? raw : undefined,
      };
    }
  }
  return null;
}

/** Parse CSV chuẩn RFC 4180 (hỗ trợ BOM UTF-8, dấu ngoặc kép, ô gom cả dòng từ WPS/Excel, tự vá thiếu dấu ngoặc kép, dòng menu và dòng tọa độ đi kèm ngay sau dòng quán). */
export function parseCsv(text: string): Record<string, string>[] {
  let parsed = parseRawCsvGrid(text);
  if (parsed.unclosedQuote) {
    parsed = parseRawCsvGrid(repairUnclosedQuotes(text));
  }
  let nonEmpty = parsed.rows;
  if (nonEmpty.length < 2) return [];

  // Trường hợp WPS Office / Excel lưu toàn bộ nội dung CSV vào riêng cột A (1 ô/dòng chứa dấu phẩy)
  if (nonEmpty[0].filter((c) => c.trim().length > 0).length === 1 && nonEmpty[0][0].includes(',')) {
    const unwrapped = nonEmpty.map((r) => r[0] ?? '').join('\n');
    let reparsed = parseRawCsvGrid(unwrapped);
    if (reparsed.unclosedQuote) {
      reparsed = parseRawCsvGrid(repairUnclosedQuotes(unwrapped));
    }
    if (reparsed.rows.length >= 2 && reparsed.rows[0].length > 1) {
      nonEmpty = reparsed.rows;
    }
  }

  const headers = nonEmpty[0].map(cleanHeader);
  const menuHeaderKey =
    headers.find((h) => h === 'menu' || h === 'thuc_don' || h === 'items' || h === 'dishes') ?? 'menu';
  const latHeaderKey = headers.find((h) => h === 'lat' || h === 'latitude' || h === 'vi_do') ?? 'lat';
  const lngHeaderKey = headers.find((h) => h === 'lng' || h === 'lon' || h === 'longitude' || h === 'kinh_do') ?? 'lng';
  const urlHeaderKey =
    headers.find((h) => h === 'source_url' || h === 'google_maps_url' || h === 'url' || h === 'link') ?? 'source_url';

  const records: Record<string, string>[] = [];
  for (const r of nonEmpty.slice(1)) {
    const firstCell = (r[0] ?? '').trim();
    const restAllEmpty = r.slice(1).every((c) => c.trim() === '');

    // Dòng tọa độ đi kèm ở dưới cùng (VD: "16.07036, 108.15056" hoặc link Google Maps) → gắn vào quán ngay phía trên
    if (records.length > 0) {
      const attachedCoord = extractAttachedCoordRow(r);
      if (attachedCoord) {
        const prev = records[records.length - 1];
        prev[latHeaderKey] = String(attachedCoord.lat);
        prev[lngHeaderKey] = String(attachedCoord.lng);
        if (attachedCoord.sourceUrl && !prev[urlHeaderKey]) {
          prev[urlHeaderKey] = attachedCoord.sourceUrl;
        }
        continue;
      }
    }

    // Trường hợp 1 ô ở cột A chứa cả dòng quán (dấu phẩy) + nhiều dòng menu / tọa độ xuống dòng bên trong ô đó
    if (firstCell && restAllEmpty && firstCell.includes('\n') && firstCell.includes(',')) {
      const subLines = firstCell.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (subLines.length > 0) {
        let subGrid = parseRawCsvGrid(subLines[0]);
        if (subGrid.unclosedQuote) {
          subGrid = parseRawCsvGrid(repairUnclosedQuotes(subLines[0]));
        }
        if (subGrid.rows.length > 0 && subGrid.rows[0].length > 1 && records.length < MAX_IMPORT_ROWS) {
          const rec: Record<string, string> = {};
          headers.forEach((h, idx) => {
            if (h) rec[h] = (subGrid.rows[0][idx] ?? '').trim();
          });
          const extraMenu: string[] = [];
          for (const sl of subLines.slice(1)) {
            const c = extractCoordsFromText(sl);
            if (c) {
              rec[latHeaderKey] = String(c.lat);
              rec[lngHeaderKey] = String(c.lng);
              if (/^https?:\/\/[^\s/]+/i.test(sl) && !rec[urlHeaderKey]) rec[urlHeaderKey] = sl;
            } else if (looksLikeAttachedMenuLine(sl)) {
              extraMenu.push(sl);
            }
          }
          if (extraMenu.length > 0) {
            rec[menuHeaderKey] = rec[menuHeaderKey]
              ? `${rec[menuHeaderKey]}\n${extraMenu.join('\n')}`
              : extraMenu.join('\n');
          }
          records.push(rec);
          continue;
        }
      }
    }

    if (records.length > 0 && firstCell && restAllEmpty && looksLikeAttachedMenuLine(firstCell)) {
      const prev = records[records.length - 1];
      prev[menuHeaderKey] = prev[menuHeaderKey] ? `${prev[menuHeaderKey]}\n${firstCell}` : firstCell;
      continue;
    }

    if (records.length >= MAX_IMPORT_ROWS) break;

    const rec: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) rec[h] = (r[idx] ?? '').trim();
    });
    records.push(rec);
  }
  return records;
}

/** Trích tọa độ (lat, lng) từ chuỗi tọa độ "16.0652, 108.2194" hoặc URL Google Maps. */
export function extractCoordsFromText(raw: string): { lat: number; lng: number } | null {
  if (!raw) return null;
  // Google Maps !3d<lat>!4d<lng> (tọa độ ghim chính xác nhất trong URL Google Maps)
  const pinMatch = raw.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (pinMatch) {
    const lat = Number(pinMatch[1]);
    const lng = Number(pinMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }
  // Google Maps @<lat>,<lng>
  const atMatch = raw.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }
  // Query ?q=lat,lng hoặc ?query=lat,lng hoặc chuỗi "lat, lng"
  const pairMatch = raw.match(/(?:^|[?&=,\s])(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
  if (pairMatch) {
    const lat = Number(pairMatch[1]);
    const lng = Number(pairMatch[2]);
    if (isValidLatLng(lat, lng)) return { lat, lng };
  }
  return null;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180 && !(lat === 0 && lng === 0);
}

function parsePriceVnd(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val) && val >= 0) return Math.round(val);
  if (typeof val !== 'string') return null;
  const s = val.trim().toLowerCase();
  if (!s) return null;
  const kMatch = s.match(/^(\d+(?:[.,]\d+)?)\s*k(?:\b|\/|$)/);
  if (kMatch) return Math.round(Number(kMatch[1].replace(',', '.')) * 1000);
  // Lấy cụm số đầu tiên (VD: "35.000 đồng", "5.000 đồng/cây", "35.000 - 45.000đ")
  const firstNum = s.match(/(\d[\d.,]*)/);
  if (!firstNum) return null;
  const digits = firstNum[1].replace(/[^\d]/g, '');
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) && n >= 0 && n <= 100_000_000 ? n : null;
}

function parseMealCategory(val: unknown): MealCategory {
  if (typeof val !== 'string' || !val.trim()) return 'bua-chinh';
  const norm = normalizeVi(val);
  if (norm === 'an-vat' || norm === 'an vat' || norm.includes('an vat') || norm.includes('trang mieng')) return 'an-vat';
  if (norm === 'quan-nuoc' || norm === 'quan nuoc' || norm.includes('do uong') || norm.includes('ca phe') || norm.includes('tra sua') || norm.includes('nuoc')) {
    return 'quan-nuoc';
  }
  return 'bua-chinh';
}

function inferMenuItemType(rawName: string): { name: string; itemType: 'main' | 'side' } {
  let name = rawName.trim();
  const explicitSide = /\(\s*(?:ăn kèm|an kem|gọi thêm|goi them|side|phụ|phu)\s*\)/i;
  if (explicitSide.test(name)) {
    return { name: name.replace(explicitSide, '').trim(), itemType: 'side' };
  }
  const norm = normalizeVi(name);
  // Gợi ý tự động đồ ăn kèm / gọi thêm phổ biến (VD: "Ram", "Bánh tráng", "Chả thêm", "Trà đá", "Khăn lạnh")
  const isSide =
    /^(ram|banh trang|quay|tra da|khan lanh|nuoc suoi|nuoc ngot|dau hu them|trung them|cha them|thit them|bun them|com them|rau them)$/.test(
      norm,
    ) || /\b(?:goi them|an kem|them)\b/.test(norm);
  return { name, itemType: isSide ? 'side' : 'main' };
}

function parseMenuField(val: unknown): ParsedMenuItem[] {
  if (Array.isArray(val)) {
    return val
      .map((item, idx) => {
        if (typeof item === 'string') {
          const { name, itemType } = inferMenuItemType(item);
          return name ? { name, priceVnd: null, isSignature: idx === 0 && itemType === 'main', itemType } : null;
        }
        if (item && typeof item === 'object') {
          const obj = item as Record<string, unknown>;
          const rawName = String(obj.name ?? obj.dish ?? '').trim();
          if (!rawName) return null;
          const inferred = inferMenuItemType(rawName);
          const explicitType = obj.itemType ?? obj.item_type;
          const itemType: 'main' | 'side' =
            explicitType === 'side' || explicitType === 'main' ? explicitType : inferred.itemType;
          const priceVnd = parsePriceVnd(obj.priceVnd ?? obj.price_vnd ?? obj.price ?? obj.price_min_vnd);
          const isSignature = Boolean(obj.isSignature ?? obj.is_signature ?? (idx === 0 && itemType === 'main'));
          return { name: inferred.name, priceVnd, isSignature, itemType };
        }
        return null;
      })
      .filter((x): x is ParsedMenuItem => x !== null)
      .slice(0, 50);
  }
  if (typeof val === 'string' && val.trim()) {
    return val
      .split(/[;\r\n]+/)
      .map((part, idx) => {
        const trimmed = part.trim().replace(/^[-*•]\s*/, '');
        if (!trimmed) return null;
        const colonIdx = trimmed.lastIndexOf(':');
        if (colonIdx > 0) {
          const { name, itemType } = inferMenuItemType(trimmed.slice(0, colonIdx));
          const priceVnd = parsePriceVnd(trimmed.slice(colonIdx + 1));
          if (name) return { name, priceVnd, isSignature: idx === 0 && itemType === 'main', itemType };
        }
        const dashMatch = trimmed.match(/^(.+?)\s*[-–—]\s*(\d[\d.,\skKđĐa-zA-Z/]*)$/);
        if (dashMatch) {
          const { name, itemType } = inferMenuItemType(dashMatch[1]);
          const priceVnd = parsePriceVnd(dashMatch[2]);
          if (name) return { name, priceVnd, isSignature: idx === 0 && itemType === 'main', itemType };
        }
        const { name, itemType } = inferMenuItemType(trimmed);
        return { name, priceVnd: null, isSignature: idx === 0 && itemType === 'main', itemType };
      })
      .filter((x): x is ParsedMenuItem => x !== null)
      .slice(0, 50);
  }
  return [];
}

function pick(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== '') {
      return obj[k];
    }
  }
  return undefined;
}

function normalizeRecordKeys(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    out[cleanHeader(k)] = v;
  }
  return out;
}

function extractRawRecords(fileName: string, buffer: Buffer): Record<string, unknown>[] {
  const text = buffer.toString('utf8');
  const lower = fileName.toLowerCase();
  const trimmed = text.replace(/^\uFEFF/, '').trim();
  const isJson = lower.endsWith('.json') || lower.endsWith('.geojson') || trimmed.startsWith('{') || trimmed.startsWith('[');

  if (isJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('File JSON không hợp lệ (sai cú pháp JSON).');
    }
    if (Array.isArray(parsed)) {
      return parsed.slice(0, MAX_IMPORT_ROWS).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
    }
    if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      // Hỗ trợ GeoJSON FeatureCollection xuất từ Google Takeout Saved Places
      if (obj.type === 'FeatureCollection' && Array.isArray(obj.features)) {
        return obj.features.slice(0, MAX_IMPORT_ROWS).map((feat: Record<string, unknown>) => {
          const props = (feat.properties && typeof feat.properties === 'object' ? feat.properties : {}) as Record<string, unknown>;
          const loc = (props.location && typeof props.location === 'object' ? props.location : {}) as Record<string, unknown>;
          const geom = (feat.geometry && typeof feat.geometry === 'object' ? feat.geometry : {}) as Record<string, unknown>;
          const coords = Array.isArray(geom.coordinates) ? geom.coordinates : [];
          return {
            name: loc.name ?? props.Title ?? props.name ?? '',
            address: loc.address ?? props.Address ?? props.address ?? '',
            lng: typeof coords[0] === 'number' ? coords[0] : undefined,
            lat: typeof coords[1] === 'number' ? coords[1] : undefined,
            source_url: props.google_maps_url ?? props['Google Maps URL'] ?? props.url ?? '',
            description: props.Comment ?? props.Note ?? '',
          };
        });
      }
      const list = obj.places ?? obj.locations ?? obj.items ?? obj.data;
      if (Array.isArray(list)) {
        return list.slice(0, MAX_IMPORT_ROWS).filter((x): x is Record<string, unknown> => !!x && typeof x === 'object');
      }
    }
    throw new Error('File JSON phải là mảng quán hoặc GeoJSON FeatureCollection.');
  }

  return parseCsv(text);
}

export function parsePlacesFile(fileName: string, buffer: Buffer): {
  rowNumber: number;
  rawName: string;
  rawAddress: string;
  errors: string[];
  place: ParsedImportPlace | null;
  draft: ImportPreviewDraft;
}[] {
  const records = extractRawRecords(fileName, buffer);
  return records.map((rawObj, index) => {
    const rec = normalizeRecordKeys(rawObj);
    const errors: string[] = [];

    const name = String(pick(rec, ['name', 'ten', 'ten_quan', 'title', 'restaurant', 'place_name']) ?? '').trim();
    const address = String(pick(rec, ['address', 'dia_chi', 'vicinity', 'location_address']) ?? '').trim();
    const districtRaw = pick(rec, ['ward', 'phuong', 'district', 'quan', 'khu_vuc']);
    const district = districtRaw ? String(districtRaw).trim() : null;

    const sourceRaw = String(pick(rec, ['source_url', 'google_maps_url', 'url', 'link', 'maps_url', 'nguon']) ?? '').trim();
    const sourceUrl = /^https?:\/\/[^\s/]+/i.test(sourceRaw) ? sourceRaw : null;

    let lat = Number(pick(rec, ['lat', 'latitude', 'vi_do']));
    let lng = Number(pick(rec, ['lng', 'lon', 'longitude', 'kinh_do']));
    if (!isValidLatLng(lat, lng)) {
      const coordCandidate = String(pick(rec, ['coordinates', 'toa_do', 'coord', 'latlng']) ?? '') || sourceRaw;
      const extracted = extractCoordsFromText(coordCandidate);
      if (extracted) {
        lat = extracted.lat;
        lng = extracted.lng;
      }
    }

    if (!name) errors.push('Thiếu tên quán');
    if (!address) errors.push('Thiếu địa chỉ');
    if (!isValidLatLng(lat, lng)) errors.push('Thiếu hoặc sai tọa độ (lat, lng)');

    const dishTypeRaw = pick(rec, ['dish_type', 'icon_key', 'nhom_mon', 'loai_mon', 'category']);
    const dishType = dishTypeRaw ? normalizeVi(String(dishTypeRaw)).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || null : null;
    const mealCategory = parseMealCategory(pick(rec, ['meal_category', 'phan_loai', 'nhom_quan']));

    const menuItems = parseMenuField(pick(rec, ['menu', 'thuc_don', 'items', 'dishes']));
    const mainMenu = menuItems.filter((m) => m.itemType !== 'side');
    const sigRaw = pick(rec, ['signature_dish', 'mon_dac_trung', 'mon_chinh']);
    const signatureDish = sigRaw ? String(sigRaw).trim() : (mainMenu[0]?.name ?? menuItems[0]?.name ?? null);

    // Ưu tiên tính khoảng giá theo món chính (tránh đồ ăn kèm 5k làm tụt giá quán)
    const mainPrices = mainMenu.map((m) => m.priceVnd).filter((p): p is number => typeof p === 'number');
    const allPrices = menuItems.map((m) => m.priceVnd).filter((p): p is number => typeof p === 'number');
    const menuPrices = mainPrices.length ? mainPrices : allPrices;
    let priceMinVnd = parsePriceVnd(pick(rec, ['price_min_vnd', 'price_min', 'gia_tu', 'gia_thap_nhat']));
    let priceMaxVnd = parsePriceVnd(pick(rec, ['price_max_vnd', 'price_max', 'gia_den', 'gia_cao_nhat']));
    if (priceMinVnd == null && menuPrices.length) priceMinVnd = Math.min(...menuPrices);
    if (priceMaxVnd == null && menuPrices.length) priceMaxVnd = Math.max(...menuPrices);
    if (priceMinVnd == null || priceMaxVnd == null) {
      errors.push('Thiếu giá từ / giá đến');
    } else if (priceMinVnd > priceMaxVnd) {
      errors.push('Giá tối thiểu lớn hơn giá tối đa');
    }

    const hoursRaw = pick(rec, ['opening_hours', 'hours', 'gio_mo_cua', 'gio']);
    let openingHoursText: string | null = null;
    if (typeof hoursRaw === 'string' && hoursRaw.trim()) {
      openingHoursText = hoursRaw.trim();
    } else if (hoursRaw && typeof hoursRaw === 'object') {
      const firstVal = Object.values(hoursRaw as Record<string, unknown>).find((v) => typeof v === 'string' && v.trim());
      if (typeof firstVal === 'string') openingHoursText = firstVal.trim();
    }
    if (!openingHoursText) {
      errors.push('Thiếu giờ mở cửa');
    }

    const descRaw = pick(rec, ['description', 'mo_ta', 'note', 'notes', 'ghi_chu']);
    const description = descRaw ? String(descRaw).trim().slice(0, 500) : null;
    const localRaw = pick(rec, ['is_local', 'local', 'quan_local']);
    const isLocal =
      localRaw === true ||
      (typeof localRaw === 'string' && /^(true|1|yes|co|có|local|#local)$/i.test(localRaw.trim()));

    const hasValidCoords = isValidLatLng(lat, lng);
    const draft: ImportPreviewDraft = {
      name: name.slice(0, 160),
      address: address.slice(0, 300),
      district: district ? district.slice(0, 80) : null,
      lat: hasValidCoords ? lat : null,
      lng: hasValidCoords ? lng : null,
      mealCategory,
      dishType: dishType ? dishType.slice(0, 40) : null,
      signatureDish: signatureDish ? signatureDish.slice(0, 120) : null,
      priceMinVnd,
      priceMaxVnd,
      openingHoursText: openingHoursText ? openingHoursText.slice(0, 80) : null,
      sourceUrl: sourceUrl ? sourceUrl.slice(0, 400) : null,
      description,
      isLocal,
      menuItems,
    };

    const place: ParsedImportPlace | null =
      errors.length === 0 && hasValidCoords
        ? { ...draft, lat, lng }
        : null;

    return {
      rowNumber: index + 1,
      rawName: name,
      rawAddress: address,
      errors,
      place,
      draft,
    };
  });
}
