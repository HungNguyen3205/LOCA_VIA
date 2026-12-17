import { BadRequestException } from '@nestjs/common';
import { businessStates, relevanceDimensions, type FoodFactValue, type FoodField, type OpeningHours } from '@locavia/shared';

const days = new Set(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
const hoursRange = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]-(?:(?:[01][0-9]|2[0-3]):[0-5][0-9]|24:00)$/;
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown, max: number): value is string => typeof value === 'string' && value.trim().length > 0 &&
  value.length <= max && !/[\u0000-\u001f\u007f]/u.test(value);
const amount = (value: unknown): value is number | null => value === null ||
  (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 100_000_000);
const within = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

export function verifiedValue(field: FoodField, value: unknown): FoodFactValue {
  switch (field) {
    case 'coordinates':
      if (object(value) && within(value.lat, -90, 90) && within(value.lng, -180, 180) &&
        !(value.lat === 0 && value.lng === 0)) return { lat: value.lat, lng: value.lng };
      break;
    case 'price':
      if (object(value) && amount(value.minVnd) && amount(value.maxVnd) && (value.minVnd !== null || value.maxVnd !== null) &&
        (value.minVnd === null || value.maxVnd === null || value.minVnd <= value.maxVnd)) {
        return { minVnd: value.minVnd, maxVnd: value.maxVnd };
      }
      break;
    case 'hours':
      if (object(value) && Object.keys(value).length && Object.entries(value).every(([day, range]) =>
        days.has(day) && typeof range === 'string' && (range === 'closed' || hoursRange.test(range)))) return value as OpeningHours;
      break;
    case 'menu':
      if (Array.isArray(value) && value.length >= 1 && value.length <= 30 && value.every((item) =>
        object(item) && text(item.name, 160) && amount(item.priceVnd) && typeof item.isSignature === 'boolean')) {
        return value.map((item) => ({ name: item.name.trim(), priceVnd: item.priceVnd, isSignature: item.isSignature }));
      }
      break;
    case 'businessStatus':
      if (typeof value === 'string' && businessStates.some((state) => state === value)) return value;
      break;
    case 'category':
      if (typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 40) return value;
      break;
    default:
      if (text(value, field === 'address' ? 300 : relevanceDimensions.some((dimension) => dimension === field) ? 350 : 160)) {
        const candidate = value.trim();
        if ((field === 'name' && candidate.length < 2) || (field === 'address' && candidate.length < 3)) break;
        return candidate;
      }
  }
  throw new BadRequestException('INVALID_VERIFIED_VALUE');
}
