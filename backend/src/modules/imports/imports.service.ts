import { BadRequestException, Injectable } from '@nestjs/common';
import type {
  ImportDryRunResponse,
  ImportJobRecord,
  ImportValidationIssue,
  NormalizedPlaceCandidate,
} from '@locavia/shared';
import crypto from 'node:crypto';
import { Db } from '../../database/db.service';
import type { ImportDryRunDto } from './imports.dto';

const MAX_ROWS = 500;

const CSV_TEMPLATE = [
  'name,name_en,address,district,lat,lng,dish_type,icon_key,price_min_vnd,price_max_vnd,opening_hours,description,signature_dishes,source,source_url,verification_note',
  '"Mì Quảng mẫu","Sample Mi Quang","(điền địa chỉ thật)","Hải Châu",16.0678,108.2208,mi-quang,mi-quang,30000,50000,"06:00-14:00","Dữ liệu mẫu – thay bằng quán thật đã xác minh","Mì Quảng gà;Mì Quảng tôm thịt","field_survey","","Chờ xác minh thực tế"',
].join('\n');

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsv(content: string): Record<string, string>[] {
  const lines = content
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    throw new BadRequestException('Tệp CSV cần có dòng tiêu đề và ít nhất 1 dòng dữ liệu.');
  }
  if (lines.length - 1 > MAX_ROWS) {
    throw new BadRequestException(`Vượt quá giới hạn tối đa ${MAX_ROWS} dòng mỗi lần kiểm tra.`);
  }
  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h) row[h] = cols[idx] ?? '';
    });
    return row;
  });
}

function parseJsonRows(content: string): Record<string, string>[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new BadRequestException('Nội dung JSON không hợp lệ.');
  }
  const arr = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { restaurants?: unknown }).restaurants)
      ? (parsed as { restaurants: unknown[] }).restaurants
      : null;
  if (!arr) {
    throw new BadRequestException('JSON phải là một mảng đối tượng hoặc chứa trường "restaurants".');
  }
  if (arr.length === 0) {
    throw new BadRequestException('Tệp JSON không có bản ghi nào.');
  }
  if (arr.length > MAX_ROWS) {
    throw new BadRequestException(`Vượt quá giới hạn tối đa ${MAX_ROWS} bản ghi mỗi lần kiểm tra.`);
  }
  return arr.map((item) => {
    const rec: Record<string, string> = {};
    if (typeof item === 'object' && item !== null) {
      for (const [k, v] of Object.entries(item)) {
        rec[k] = v === null || v === undefined ? '' : Array.isArray(v) ? v.join(';') : String(v);
      }
    }
    return rec;
  });
}

function normalizeNameForDup(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');
}

function parseOptionalNumber(val: string): number | null {
  if (!val || !val.trim()) return null;
  const num = Number(val.trim());
  return Number.isFinite(num) ? num : null;
}

@Injectable()
export class ImportsService {
  constructor(private readonly db: Db) {}

  async findAll(): Promise<ImportJobRecord[]> {
    const rows = await this.db.query<{
      id: string;
      file_name: string;
      created_by: string;
      total_rows: number | null;
      ok_rows: number | null;
      errors: unknown;
      created_at: Date;
    }>(
      `SELECT id, file_name, created_by, total_rows, ok_rows, errors, created_at
       FROM import_jobs
       ORDER BY created_at DESC
       LIMIT 200`,
    );
    return rows.map((r) => ({
      id: r.id,
      fileName: r.file_name,
      createdBy: r.created_by,
      totalRows: r.total_rows ?? 0,
      okRows: r.ok_rows ?? 0,
      errors: Array.isArray(r.errors) ? r.errors : [],
      createdAt: r.created_at.toISOString(),
    }));
  }

  getTemplateCsv(): string {
    return CSV_TEMPLATE;
  }

  dryRun(dto: ImportDryRunDto): ImportDryRunResponse {
    const rawRows = dto.fileType === 'csv' ? parseCsv(dto.content) : parseJsonRows(dto.content);
    const candidates: NormalizedPlaceCandidate[] = [];
    const allIssues: ImportValidationIssue[] = [];
    const seenNames = new Map<string, number>();

    rawRows.forEach((raw, index) => {
      const rowNumber = index + 1;
      const issues: ImportValidationIssue[] = [];
      const name = (raw.name ?? '').trim();
      const address = (raw.address ?? '').trim();
      const district = (raw.district ?? '').trim() || null;
      const dishType = (raw.dish_type ?? raw.dishType ?? '').trim() || null;
      const iconKey = (raw.icon_key ?? raw.iconKey ?? '').trim() || dishType;
      const openingHours = (raw.opening_hours ?? raw.openingHours ?? '').trim() || null;
      const description = (raw.description ?? '').trim() || null;
      const source = (raw.source ?? '').trim() || null;
      const sourceUrl = (raw.source_url ?? raw.sourceUrl ?? '').trim() || null;

      const lat = parseOptionalNumber(raw.lat ?? raw.latitude ?? '');
      const lng = parseOptionalNumber(raw.lng ?? raw.longitude ?? '');
      const priceMin = parseOptionalNumber(raw.price_min_vnd ?? raw.price_min ?? '');
      const priceMax = parseOptionalNumber(raw.price_max_vnd ?? raw.price_max ?? '');
      const signatureDishes = (raw.signature_dishes ?? '')
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);

      if (!name || name.length < 2) {
        issues.push({
          rowNumber,
          field: 'name',
          code: 'REQUIRED_NAME',
          severity: 'error',
          message: 'Thiếu tên quán ăn (tối thiểu 2 ký tự).',
          suggestion: 'Bổ sung cột name.',
        });
      }
      if (!address) {
        issues.push({
          rowNumber,
          field: 'address',
          code: 'REQUIRED_ADDRESS',
          severity: 'error',
          message: 'Thiếu địa chỉ quán ăn.',
          suggestion: 'Bổ sung địa chỉ thực tế hoặc ghi chú rõ.',
        });
      }
      if (lat === null || lng === null) {
        issues.push({
          rowNumber,
          field: 'lat/lng',
          code: 'MISSING_COORDINATES',
          severity: 'warning',
          message: 'Chưa có tọa độ (lat/lng). Không thể hiển thị lên bản đồ nếu thiếu tọa độ.',
          suggestion: 'Xác minh tọa độ thực tế trước khi xuất bản.',
        });
      } else if (lat < 15.8 || lat > 16.3 || lng < 107.7 || lng > 108.6) {
        issues.push({
          rowNumber,
          field: 'lat/lng',
          code: 'OUT_OF_DANANG_BOUNDS',
          severity: 'warning',
          message: 'Tọa độ nằm ngoài phạm vi khu vực Đà Nẵng.',
          suggestion: 'Kiểm tra lại thứ tự vĩ độ (lat ~16.0) và kinh độ (lng ~108.2).',
        });
      }

      if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
        issues.push({
          rowNumber,
          field: 'price_min_vnd',
          code: 'INVALID_PRICE_RANGE',
          severity: 'error',
          message: 'Giá thấp nhất (price_min_vnd) đang lớn hơn giá cao nhất (price_max_vnd).',
        });
      }

      let duplicateSuspectOfRow: number | null = null;
      if (name) {
        const norm = normalizeNameForDup(name);
        if (seenNames.has(norm)) {
          duplicateSuspectOfRow = seenNames.get(norm)!;
          issues.push({
            rowNumber,
            field: 'name',
            code: 'POTENTIAL_DUPLICATE_IN_BATCH',
            severity: 'warning',
            message: `Nghi ngờ trùng tên với dòng #${duplicateSuspectOfRow} trong cùng tệp.`,
            suggestion: 'Kiểm tra xem đây là chi nhánh khác hay bản ghi trùng.',
          });
        } else {
          seenNames.set(norm, rowNumber);
        }
      }

      const missingFields: string[] = [];
      if (!district) missingFields.push('district');
      if (lat === null || lng === null) missingFields.push('coordinates');
      if (!dishType) missingFields.push('dish_type');
      if (priceMin === null && priceMax === null) missingFields.push('price_range');
      if (!openingHours) missingFields.push('opening_hours');
      if (!source) missingFields.push('source');

      const totalTracked = 8;
      const presentCount =
        (name ? 1 : 0) +
        (address ? 1 : 0) +
        (district ? 1 : 0) +
        (lat !== null && lng !== null ? 1 : 0) +
        (dishType ? 1 : 0) +
        (priceMin !== null || priceMax !== null ? 1 : 0) +
        (openingHours ? 1 : 0) +
        (source ? 1 : 0);
      const completenessScore = Math.round((presentCount / totalTracked) * 100);

      const hasError = issues.some((i) => i.severity === 'error');
      const hasWarning = issues.some((i) => i.severity === 'warning');
      const rowStatus = hasError ? 'error' : hasWarning ? 'warning' : 'valid';

      allIssues.push(...issues);
      candidates.push({
        rowNumber,
        name,
        nameEn: (raw.name_en ?? '').trim() || null,
        address,
        district,
        lat,
        lng,
        dishType,
        iconKey,
        priceMinVnd: priceMin !== null ? Math.round(priceMin) : null,
        priceMaxVnd: priceMax !== null ? Math.round(priceMax) : null,
        openingHours,
        description,
        signatureDishes,
        source,
        sourceUrl,
        completenessScore,
        missingFields,
        issues,
        duplicateSuspectOfRow,
        rowStatus,
        raw,
      });
    });

    const validRows = candidates.filter((c) => c.rowStatus === 'valid').length;
    const warningRows = candidates.filter((c) => c.rowStatus === 'warning').length;
    const errorRows = candidates.filter((c) => c.rowStatus === 'error').length;
    const duplicateSuspectRows = candidates.filter((c) => c.duplicateSuspectOfRow !== null).length;

    return {
      previewToken: crypto.createHash('sha256').update(dto.content).digest('hex').slice(0, 16),
      fileName: dto.fileName,
      fileType: dto.fileType,
      totalRows: candidates.length,
      validRows,
      warningRows,
      errorRows,
      duplicateSuspectRows,
      eligibleForReviewRows: validRows + warningRows,
      rows: candidates,
      issues: allIssues,
      confirmSupported: false,
      confirmBlockedReason:
        'Ghi vào food_places từ file nhập chưa được làm – hiện chỉ kiểm tra (dry-run).',
    };
  }
}
