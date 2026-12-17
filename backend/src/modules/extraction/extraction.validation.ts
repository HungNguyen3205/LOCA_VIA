import { BadRequestException } from '@nestjs/common';
import {
  evidenceKinds, extractionFields, normalizeVi, relevanceDimensions, type ExtractionDraft,
  type ExtractionField, type ExtractedPrice, type FieldEvidence, type FoodExtractionInput, type RelevanceDimension,
} from '@locavia/shared';
import { cleanText, digest } from '../collector/collector-policy';
import type { MenuImage } from './extraction-image';
import { IMAGE_PROMPT_VERSION, PROMPT_VERSION, SCHEMA_VERSION } from './extraction.prompt';

export class ExtractionError extends Error {
  constructor(readonly code: string, readonly retryable = false) { super(code); }
}

const invalidOutputCodes = new Set(['AI_INVALID_OUTPUT', 'AI_UNGROUNDED_OUTPUT', 'AI_INVALID_JSON', 'AI_INCOMPLETE_OUTPUT']);

export function isInvalidExtractionOutput(code: string | null) {
  return code !== null && invalidOutputCodes.has(code);
}

type Dict = Record<string, unknown>;
interface SourceAddressCandidate extends Dict { facts: Dict }
export interface PreparedExtraction {
  segments: Record<string, string>;
  request: string;
  image?: MenuImage;
  sourceAddressCandidate?: SourceAddressCandidate;
  fingerprintAddressCandidate?: SourceAddressCandidate;
}

const factFields: readonly string[] = extractionFields;
const dimensions: readonly string[] = relevanceDimensions;
const canonicalCategories = new Set([
  'mi-quang','bun-cha-ca','bun-mam','bun-thit-nuong','banh-trang-cuon-thit-heo','banh-xeo','nem-lui',
  'banh-trang-kep','banh-mi','banh-canh','banh-beo','banh-nam','banh-loc','com-ga','com-binh-dan',
  'hai-san','oc','che','an-vat','ca-phe','do-uong-dia-phuong','chao','xoi',
]);
const localSignals: Record<RelevanceDimension, RegExp> = {
  regionalCuisine: /\b(mi quang|my quang|bun cha ca|bun mam|bun thit nuong|banh trang|banh xeo|nem lui|banh beo|banh nam|banh loc|com ga|mon dia phuong|dac san)\b/,
  localOwnership: /\b(gia dinh|gia truyen|doc lap|nguoi dia phuong (mo|lam chu))\b/,
  communityRelevance: /\b(nguoi dan (dia phuong|trong xom)|khach quen|hang xom|cong dong dia phuong)\b/,
  foodTradition: /\b(truyen thong|gia truyen|trong hem|khu dan cu|quan cho|hang rong|cho con|cho han|cho bac my an)\b/,
  affordability: /\b(binh dan|gia phai chang|gia sinh vien|phu hop tui tien|gia de tiep can)\b/,
  longstanding: /\b(lau doi|gia truyen|tu nam \d{4}|(?:hon |tren )?\d+ nam)\b/,
};

export const categoryKey = (text: string) =>
  normalizeVi(text).replace(/\bmy quang\b/g, 'mi quang')
    .replace(/\bhai san binh dan\b/g, 'hai san').replace(/[ -]+/g, '-');

function compact(text: string) {
  return cleanText(text).replace(/\s+/gu, ' ');
}

function object(value: unknown, keys: readonly string[]): Dict {
  if (typeof value !== 'object' || value === null || Array.isArray(value) ||
      Object.keys(value).some((key) => !keys.includes(key))) throw new ExtractionError('AI_INVALID_OUTPUT');
  return value as Dict;
}

function bounded(value: unknown, max: number) {
  if (typeof value !== 'string' || value.length > max || !value.trim()) throw new ExtractionError('AI_INVALID_OUTPUT');
  return compact(value);
}

function array(value: unknown, max: number) {
  if (!Array.isArray(value) || value.length > max) throw new ExtractionError('AI_INVALID_OUTPUT');
  return value as unknown[];
}

const ADDRESS_LABEL = /^(?:[\s\p{P}\p{S}\uFE0F]*(?:địa\s+chỉ|đ\s*\/\s*c)\s*:\s*|\s*[📍📌]\uFE0F?\s*)/iu;
const ADDRESS_DETAILS = /^(?:([\p{L}][^:()]{1,119}?)\s+[-–—]\s+)?(\d{1,5}\p{L}?(?:[/-]\d{1,5}\p{L}?)*\s+\p{L}[^()]{1,200})(?:\s*\([^()]*\))?\s*$/u;
const BUSINESS_LOCATION = /(?:^|[^\p{L}\p{N}])(?:quán|tiệm|nhà hàng)\s+[^\n.!?,]{0,65}?(?:ngay\s+góc|ngay\s+số|nằm\s+ở|ở)\s+(?:số\s+)?(?=\d)/giu;
const INLINE_STREET_ADDRESS = /^\d{1,5}\p{L}?(?:[/-]\d{1,5}\p{L}?)*\s+(?:(?:đường|Đường|phố|Phố)\s+)?\p{Lu}[\p{L}\p{M}]*(?:\s+\p{Lu}[\p{L}\p{M}]*){1,4}(?:\s+\d{1,3}\b)?(?=$|[^\p{L}\p{N}/-])/u;
const HOURS_LINE = /^(?:[\s\p{P}\p{S}\uFE0F]*(?:giờ\s+mở\s+cửa|thời\s+gian)\s*:\s*|\s*[⏰🕒]\uFE0F?\s*)((?:[01]?\d|2[0-3])[h:][0-5]\d\s*(?:[-–—]|đến)\s*(?:[01]?\d|2[0-3])[h:][0-5]\d)\s*$/iu;
const SHORT_HOURS_LINE = /^(?:[\s\p{P}\p{S}\uFE0F]*(?:giờ\s+mở\s+cửa|thời\s+gian)\s*:\s*|\s*[⏰🕒]\uFE0F?\s*)((?:[01]?\d|2[0-3])(?:h(?:[0-5]\d)?|:[0-5]\d)\s*(?:[-–—]|đến)\s*(?:[01]?\d|2[0-3])(?:h(?:[0-5]\d)?|:[0-5]\d))(?:\s+ẩn bớt)?\s*$/iu;
const DA_NANG_ADDRESS_AREA = /,\s*(?:(?:quận|huyện|phường|xã)\s+)?(?:hải châu|thanh khê|sơn trà|ngũ hành sơn|liên chiểu|cẩm lệ|hòa vang|hoà vang|hòa xuân|hoà xuân)[.!]?$/iu;

function addressInProse(text: string) {
  const matches = [...text.matchAll(BUSINESS_LOCATION)];
  if (matches.length !== 1) return;
  const match = matches[0];
  const address = INLINE_STREET_ADDRESS.exec(text.slice(match.index + match[0].length))?.[0];
  if (!address) return;
  const candidate: SourceAddressCandidate = {
    anchor: { segment: 'body', excerpt: compact(match[0] + address) },
    facts: { address: { value: address, quote: address, kind: 'explicit' } },
    menu: [], local: {}, conflicts: {},
  };
  return { candidate, fingerprintCandidate: undefined };
}

function explicitAddressCandidate(text: string, hasCityHint: boolean) {
  const lines = text.split(/\r?\n/u);
  const labelledLines = lines.flatMap((line, index) => ADDRESS_LABEL.test(line) ? [index] : []);
  if (labelledLines.length === 0) return addressInProse(text);
  if (labelledLines.length !== 1) return;

  const index = labelledLines[0];
  const line = lines[index];
  const details = ADDRESS_DETAILS.exec(line.replace(ADDRESS_LABEL, ''));
  if (!details) return;
  const name = details[1] ? compact(details[1]) : null;
  const address = compact(details[2]);
  const cityConfirmed = hasCityHint || /(?:^|[\s,])đà nẵng[.!]?$/iu.test(address);
  if (!cityConfirmed && !DA_NANG_ADDRESS_AREA.test(address)) return;
  const nameHasMarker = name && name.split(' ').slice(1).some((word) => /^\p{Lu}+$/u.test(word));
  // A name repeated in the description can also identify the venue on the address line.
  if (name && !nameHasMarker && !lines.slice(0, index).some((part) => compact(part).toLowerCase().includes(name.toLowerCase()))) return;

  const nextLine = lines[index + 1] ?? '';
  const legacyHours = HOURS_LINE.exec(nextLine)?.[1];
  const hours = legacyHours ?? SHORT_HOURS_LINE.exec(nextLine)?.[1];
  const facts: Dict = {};
  if (name) facts.name = { value: name, quote: name, kind: 'explicit' };
  facts.address = { value: address, quote: address, kind: 'explicit' };
  const candidate: SourceAddressCandidate = {
    anchor: { segment: 'body', excerpt: compact(line) },
    facts, menu: [], local: {}, conflicts: {},
  };
  const withHours = (value: string): SourceAddressCandidate => ({
    ...candidate, anchor: { segment: 'body', excerpt: compact(line + '\n' + nextLine) },
    facts: { ...facts, hours: { value: compact(value), quote: compact(value), kind: 'explicit' } },
  });
  return {
    candidate: hours ? withHours(hours) : candidate,
    fingerprintCandidate: cityConfirmed && nameHasMarker ? (legacyHours ? withHours(legacyHours) : candidate) : undefined,
  };
}

export function prepareExtraction(input: FoodExtractionInput, area: string | undefined, maxInputChars: number, image?: MenuImage): PreparedExtraction {
  const sections = input.metadata?.intake === 'discovery' && Array.isArray(input.metadata.intakeSections)
    ? input.metadata.intakeSections.filter((item): item is string => typeof item === 'string').slice(0, 5) : [];

  const videoWithTitle = input.metadata?.intake === 'tiktok' && input.metadata.titleProvidedByAdmin === true && input.title
    ? [
      'Tiêu đề video\n' + input.title,
      input.cleanedText && input.cleanedText !== input.title && 'Thông tin video\n' + input.cleanedText,
      input.transcript && 'Bản chép lời video\n' + input.transcript,
    ].filter(Boolean).join('\n\n')
    : undefined;
  const parts: Array<[string, string | undefined]> = [
    ['body', videoWithTitle ?? (sections.length ? undefined : input.cleanedText)],
    ['transcript', videoWithTitle ? undefined : input.transcript], ['title', input.title],
    ...sections.map((section, index): [string, string] => ['article_' + (index + 1), section]),
    ['notes', input.observations?.notes], ['placeNames', input.observations?.placeNames?.join('\n')],
    ['dishes', input.observations?.dishes?.join('\n')], ['priceNotes', input.observations?.priceNotes],
    ['hashtags', input.hashtags?.join(' ')],
  ];
  const restaurants = input.metadata?.restaurants;
  if (Array.isArray(restaurants)) restaurants.forEach((value, index) => {
    parts.push(['restaurant_' + (index + 1), JSON.stringify(value)]);
  });
  if (typeof input.metadata?.description === 'string') parts.push(['metadataDescription', input.metadata.description]);
  const segments = Object.fromEntries(parts.flatMap(([key, value]) => value && compact(value) ? [[key, compact(value)]] : []));
  if (!image && !Object.keys(segments).some((key) => !['title', 'hashtags'].includes(key))) throw new BadRequestException('AI_INPUT_REQUIRED');
  const request = JSON.stringify({ platform: input.platform, geographicHint: area ? compact(area) : undefined, segments });
  if (request.length > maxInputChars) throw new BadRequestException('AI_INPUT_TOO_LARGE');
  const sourceAddress = !image && input.platform === 'facebook' && input.cleanedText
    ? explicitAddressCandidate(input.cleanedText, normalizeVi(area ?? '') === 'da nang') : undefined;
  return { segments, request, image, sourceAddressCandidate: sourceAddress?.candidate,
    fingerprintAddressCandidate: sourceAddress?.fingerprintCandidate };
}

export function extractionFingerprint(prepared: PreparedExtraction, providerKey: string, model: string) {
  const inputs = [providerKey, model, PROMPT_VERSION, SCHEMA_VERSION, prepared.request];
  if (prepared.image) inputs.push(IMAGE_PROMPT_VERSION, prepared.image.mime, prepared.image.digest);
  // Keep the request identity when improved local parsing recovers an older failed job.
  if (prepared.fingerprintAddressCandidate) inputs.push(JSON.stringify(prepared.fingerprintAddressCandidate));
  return digest(JSON.stringify(inputs));
}

export function parseVndPrice(text: string, defaultBasis: ExtractedPrice['basis'] = 'unspecified'): ExtractedPrice {
  const clean = compact(text);
  const normal = clean.toLowerCase();
  const basis = /khuyến mãi|ưu đãi|giảm giá|promotion/i.test(normal) ? 'promotion'
    : /(?:\/|mỗi|một)\s*người|\/person/i.test(normal) ? 'person' : defaultBasis;
  const price = normal.replace(/(?:\/|mỗi|một)\s*người|\/person|\/(?:phần|món|tô|suất)|khuyến mãi|ưu đãi|giảm giá|promotion/gi, '').trim();
  const pattern = /^(\d+(?:[.,]\d+)*)\s*(k|nghìn|ngàn|vnd|vnđ|đ|₫|đồng)?(?:\s*(?:[-–—]|đến)\s*(\d+(?:[.,]\d+)*)\s*(k|nghìn|ngàn|vnd|vnđ|đ|₫|đồng)?)?$/iu;
  const match = pattern.exec(price);
  function amount(value: string | undefined, unit: string | undefined) {
    if (!value) return null;
    const thousands = !!unit && /^(k|nghìn|ngàn)$/i.test(unit);
    const normalized = thousands && /^\d+[,.]\d{1,2}$/.test(value) ? value.replace(',', '.')
      : /^\d{1,3}(?:[.,]\d{3})+$/.test(value) ? value.replace(/[.,]/g, '') : value;
    const result = Number(normalized) * (thousands ? 1000 : 1);
    return Number.isSafeInteger(result) && result >= (unit ? 1 : 1000) && result <= 100_000_000 ? result : null;
  }
  const lo = amount(match?.[1], match?.[2] ?? match?.[4]);
  const hi = match?.[3] ? amount(match[3], match[4] ?? match[2]) : lo;
  return { text: clean, minVnd: lo !== null && hi !== null && lo <= hi ? lo : null,
    maxVnd: lo !== null && hi !== null && lo <= hi ? hi : null, basis, currency: 'VND' };
}

function annotatedPrice(price: string, quote: string) {
  const after = quote.slice(quote.indexOf(price) + price.length);
  const perPerson = /^\s*\/\s*người\b/i.exec(after)?.[0];
  const contextual = price + (perPerson && !/\/\s*người/i.test(price) ? perPerson : '');
  return /khuyến mãi|ưu đãi|giảm giá/i.test(quote) && !/khuyến mãi|ưu đãi|giảm giá/i.test(contextual)
    ? contextual + ' ' + (quote.match(/khuyến mãi|ưu đãi|giảm giá/i)?.[0] ?? '')
    : contextual;
}

export function coordinates(value: string | null) {
  const pair = /^(-?\d+\.\d+)\s*[,;]\s*(-?\d+\.\d+)$/.exec(value ?? '');
  if (!pair) return null;
  const lat = Number(pair[1]);
  const lng = Number(pair[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export function listValues(value: string | null) {
  return value?.split(';').map((item) => item.trim()).filter(Boolean) ?? [];
}

const DISH_INTRO = /^[\s\p{P}\p{S}]*(?:món(?:\s+chính)?\s*:\s*|(?:quán\s+)?(?:chuyên\s+)?(?:bán|phục vụ)\s+|(?:(?:sáng|trưa|chiều|tối)(?:\s+(?:nay|mai))?\s+)?(?:(?:đi|ghé)\s+)?(?:ăn|thử)\s+)/iu;
const DISH_WORD = /^(?:bánh|bún|cơm|cháo|chè|gỏi|hủ tiếu|lẩu|mì|mỳ|miến|nem|ốc|phở|súp|xôi)(?=\s|$)/iu;
const DISH_END = /[.,!?;]|\p{Extended_Pictographic}|\s+(?:ở|tại|của|ngon|giá|và|nha|nè|thôi|h+i{2,})(?=\s|$)/iu;

function dishFromSourceLead(text: string | undefined) {
  if (!text) return;
  for (const line of cleanText(text).split('\n').filter((part) => part.trim()).slice(0, 3)) {
    const intro = DISH_INTRO.exec(line);
    if (!intro) continue;
    const dish = line.slice(intro[0].length).split(DISH_END, 1)[0].trim();
    if (dish.length <= 80 && DISH_WORD.test(dish) && /^[\p{L}\p{M}\s-]+$/u.test(dish)) return dish;
  }
}

export function suggestDishName(candidate: ValidatedCandidate, sourceLead?: string) {
  const listedDish = listValues(candidate.draft.fields.dishes).find((dish) =>
    candidate.evidence.some((item) => item.field === 'dishes' && item.kind === 'explicit' && item.excerpt.includes(dish)));
  const menuDish = candidate.draft.menu.find((dish, index) =>
    candidate.evidence.some((item) => item.field === `menu.${index + 1}` && item.kind === 'explicit' && item.excerpt.includes(dish.name)))?.name;
  const dish = listedDish ?? menuDish ?? dishFromSourceLead(sourceLead);
  return dish ? dish[0].toLocaleUpperCase('vi') + dish.slice(1) : undefined;
}

export interface ValidatedCandidate {
  draft: ExtractionDraft;
  evidence: FieldEvidence[];
  conflicts: ExtractionField[];
  local: Partial<Record<RelevanceDimension, string>>;
  extractionMethod?: 'source-address-line';
}

export function validateExtractionOutput(
  value: unknown, sourceId: string, prepared: PreparedExtraction, maxCandidates: number,
): ValidatedCandidate[] {
  const root = object(value, prepared.image ? ['candidates', 'imageTranscript'] : ['candidates']);
  let segments = prepared.segments;
  if (prepared.image) {
    if (typeof root.imageTranscript !== 'string' || root.imageTranscript.length > 9000) throw new ExtractionError('AI_INVALID_OUTPUT');
    segments = { ...segments, menuImage: compact(root.imageTranscript) };
  }
  const modelRows = array(root.candidates, maxCandidates);
  const fallback = maxCandidates > 0 ? prepared.sourceAddressCandidate : undefined;
  if (!fallback) return validateCandidateRows(modelRows, sourceId, segments);
  if (modelRows.length > 0) {
    try {
      return validateCandidateRows(modelRows, sourceId, segments);
    } catch (error) {
      if (!(error instanceof ExtractionError) || error.code !== 'AI_UNGROUNDED_OUTPUT') throw error;
    }
  }
  // Discard the model response and validate the candidate built solely from the source.
  return validateCandidateRows([fallback], sourceId, segments)
    .map((candidate) => ({ ...candidate, extractionMethod: 'source-address-line' }));
}

function validateCandidateRows(rows: unknown[], sourceId: string, segments: Record<string, string>): ValidatedCandidate[] {
  const anchors: Array<{ segment: string; excerpt: string; identifier: string }> = [];
  const results = rows.flatMap((row): ValidatedCandidate[] => {
    const candidate = object(row, ['anchor', 'facts', 'menu', 'local', 'conflicts']);
    const anchor = object(candidate.anchor, ['segment', 'excerpt']);
    const segment = bounded(anchor.segment, 60);
    const excerpt = bounded(anchor.excerpt, 6000);
    if (!Object.hasOwn(segments, segment) || !segments[segment].includes(excerpt)) {
      throw new ExtractionError('AI_UNGROUNDED_OUTPUT');
    }
    const facts = object(candidate.facts, factFields);
    const fields = Object.fromEntries(extractionFields.map((key) => [key, null])) as ExtractionDraft['fields'];
    const evidence: FieldEvidence[] = [];
    const verificationFields: ExtractionField[] = [];
    let nameWithoutEvidence = false;
    const addEvidence = (field: FieldEvidence['field'], quote: string, kind: FieldEvidence['kind']) => {
      evidence.push({ field, sourceId, segment, excerpt: quote, kind, verificationRequired: true });
    };
    for (const field of extractionFields) {
      if (facts[field] === undefined || facts[field] === null) continue;
      const fact = object(facts[field], ['value', 'quote', 'kind']);
      const text = bounded(fact.value, field === 'description' ? 300 : 240);
      const quote = bounded(fact.quote, 750);
      const kind = fact.kind as FieldEvidence['kind'];
      if (!evidenceKinds.includes(kind)) throw new ExtractionError('AI_INVALID_OUTPUT');
      const values = field === 'dishes' || field === 'aliases' ? listValues(text) : [text];
      if (!excerpt.includes(quote) || (kind === 'explicit' && (!values.length || values.some((v) => !quote.includes(v))))) {
        if (field === 'name') nameWithoutEvidence = true;
        verificationFields.push(field);
        continue;
      }
      addEvidence(field, quote, kind);
      if (kind === 'explicit') {
        if (field === 'coordinates' && !coordinates(text)) throw new ExtractionError('AI_INVALID_OUTPUT');
        if (field === 'phone' && !/^\+?[\d ().-]{7,28}$/.test(text)) throw new ExtractionError('AI_INVALID_OUTPUT');
        fields[field] = field === 'price' ? annotatedPrice(text, quote) : text;
      } else verificationFields.push(field);
    }
    const name = fields.name && fields.name.length >= 2 ? fields.name : null;
    const address = fields.address && (INLINE_STREET_ADDRESS.test(fields.address) ||
      (ADDRESS_LABEL.test(excerpt) && ADDRESS_DETAILS.test(fields.address))) ? fields.address : null;
    const identifier = name ?? address;
    if (!identifier) {
      if (nameWithoutEvidence) throw new ExtractionError('AI_UNGROUNDED_OUTPUT');
      return [];
    }
    if (!name) {
      fields.name = null;
      verificationFields.push('name');
    }
    anchors.push({ segment, excerpt, identifier });
    const rawMenu = array(candidate.menu, 25).flatMap((value) => {
      const item = object(value, ['name', 'price', 'quote']);
      const name = bounded(item.name, 120);
      const quote = bounded(item.quote, 750);
      const price = item.price === null ? null : bounded(item.price, 100);
      if (!excerpt.includes(quote) || !quote.includes(name)) return [];
      return [{ name, price: price && quote.includes(price) ? price : null, quote }];
    });
    const menu = rawMenu.map((item, index) => {
      if (item.price) {
        const nameAt = item.quote.indexOf(item.name);
        const priceAt = item.quote.indexOf(item.price);
        const between = nameAt < priceAt ? item.quote.slice(nameAt + item.name.length, priceAt)
          : item.quote.slice(priceAt + item.price.length, nameAt);
        if (rawMenu.some((other, at) => at !== index &&
            (other.name !== item.name && between.includes(other.name) ||
             other.price && other.price !== item.price && between.includes(other.price)))) {
          throw new ExtractionError('AI_MIXED_CANDIDATES');
        }
      }
      addEvidence(`menu.${index + 1}`, item.quote, 'explicit');
      return { name: item.name, price: item.price ? parseVndPrice(annotatedPrice(item.price, item.quote), 'dish') : null };
    });
    const local: ValidatedCandidate['local'] = {};
    const localInput = object(candidate.local, dimensions);
    for (const dimension of relevanceDimensions) {
      if (localInput[dimension] === undefined) continue;
      const quote = bounded(localInput[dimension], 750);
      if (!excerpt.includes(quote) || !localSignals[dimension].test(normalizeVi(quote))) continue;
      local[dimension] = quote;
      addEvidence(`local.${dimension}`, quote, 'explicit');
    }
    const conflicts = object(candidate.conflicts, factFields);
    const conflicting: ExtractionField[] = [];
    for (const field of extractionFields) {
      if (conflicts[field] === undefined) continue;
      const quotes = new Set(array(conflicts[field], 4).map((quote) => bounded(quote, 750)));
      if (quotes.size < 2) throw new ExtractionError('AI_INVALID_OUTPUT');
      verificationFields.push(field);
      const fromSource = [...quotes].filter((quote) => excerpt.includes(quote));
      if (fromSource.length < 2) continue;
      conflicting.push(field);
      for (const quote of fromSource) addEvidence(field, quote, 'ambiguous');
      fields[field] = null;
    }
    if (segment === 'menuImage') verificationFields.push(...extractionFields.filter((field) => !!fields[field]));
    return [{
      draft: { fields, menu, verificationFields: [...new Set(verificationFields)] },
      evidence, conflicts: conflicting, local,
    }];
  });
  const matchName = (value: string) => ' ' + normalizeVi(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
  for (const [index, anchor] of anchors.entries()) {
    if (anchors.some((other, at) => at !== index &&
      (other.segment === anchor.segment && other.excerpt === anchor.excerpt ||
       matchName(other.identifier) !== matchName(anchor.identifier) && matchName(anchor.excerpt).includes(matchName(other.identifier))))) {
      throw new ExtractionError('AI_MIXED_CANDIDATES');
    }
  }
  return results;
}

export function validateHumanEdit(value: unknown, original: ExtractionDraft): ExtractionDraft {
  try {
    const edit = object(value, ['fields', 'menu', 'verificationFields']);
    const updatedFields = object(edit.fields, factFields);
    const fields = { ...original.fields };
    for (const field of extractionFields) {
      if (updatedFields[field] === undefined) continue;
      fields[field] = updatedFields[field] === null ? null : bounded(updatedFields[field], field === 'description' ? 300 : 240);
    }
    if (fields.coordinates && !coordinates(fields.coordinates)) throw new ExtractionError('AI_INVALID_EDIT');
    const menu = array(edit.menu, 25).map((value) => {
      const item = object(value, ['name', 'price']);
      return { name: bounded(item.name, 120),
        price: item.price === null ? null : parseVndPrice(bounded(item.price, 100), 'dish') };
    });
    const verificationFields = array(edit.verificationFields, extractionFields.length);
    if (verificationFields.some((value) => typeof value !== 'string' || !factFields.includes(value))) throw new ExtractionError('AI_INVALID_EDIT');
    return { fields, menu, verificationFields: [...new Set([
      ...(verificationFields as ExtractionField[]),
      ...extractionFields.filter((field) => fields[field] !== original.fields[field]),
    ])] };
  } catch {
    throw new BadRequestException('AI_INVALID_EDIT');
  }
}

export function toImportRow(draft: ExtractionDraft, sourceUrl?: string) {
  const f = draft.fields;
  const position = coordinates(f.coordinates);
  const price = f.price && parseVndPrice(f.price);
  const category = f.category ? categoryKey(f.category) : null;
  const range = price && price.basis === 'unspecified' ? price : null;
  return {
    name: f.name, address: f.address, district: f.area, lat: position?.lat ?? null, lng: position?.lng ?? null,
    dish_type: category && canonicalCategories.has(category) ? category : null, description: f.description,
    price_min_vnd: range?.minVnd ?? null, price_max_vnd: range?.maxVnd ?? null, opening_hours: f.hours,
    signature_dishes: [...new Set([...listValues(f.dishes), ...draft.menu.map((item) => item.name)])].join(';'),
    source: 'ai_extraction', source_url: sourceUrl,
  };
}
