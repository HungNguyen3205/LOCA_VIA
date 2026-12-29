import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';

export const MAX_MENU_IMAGE_BYTES = 4 * 1024 * 1024;
const MAX_PIXELS = 10_000_000;
const pngSignature = Buffer.from([137,80,78,71,13,10,26,10]);
const keptPng = new Set(['IHDR','PLTE','tRNS','IDAT','IEND']);
const jpegTables = new Set([0xc4,0xdb,0xdd]); // Huffman, quantization and restart interval
export interface MenuImage { mime: 'image/png' | 'image/jpeg'; bytes: Buffer; digest: string }
export interface MenuUpload { buffer?: Buffer; mimetype?: string }

const invalid = (): never => { throw new BadRequestException('AI_IMAGE_INVALID'); };
const dimensions = (width: number, height: number) => {
  if (!width || !height || width > 4096 || height > 4096 || width * height > MAX_PIXELS) invalid();
};

// Strip metadata and retain only chunks needed to decode the pixels.
function cleanPng(data: Buffer) {
  const chunks: Buffer[] = [pngSignature];
  let at = 8;
  let hasPixels = false;
  for (let count = 0; count < 512 && at + 12 <= data.length; count++) {
    const length = data.readUInt32BE(at);
    const end = at + length + 12;
    if (end > data.length) return invalid();
    const type = data.toString('ascii',at+4,at+8);
    if (!/^[A-Za-z]{4}$/.test(type) || (at === 8) !== (type === 'IHDR')) return invalid();
    if (type === 'IHDR') {
      if (length !== 13) return invalid();
      dimensions(data.readUInt32BE(at+8),data.readUInt32BE(at+12));
      if (data[at+18] !== 0 || data[at+19] !== 0 || data[at+20] > 1) return invalid();
    }
    if ((type === 'PLTE' && (!length || length%3!==0 || length>768)) ||
        (type === 'tRNS' && (!length || length>256))) return invalid();
    if (type === 'IDAT' && length) hasPixels = true;
    if (keptPng.has(type)) chunks.push(data.subarray(at,end));
    else if (/^[A-Z]/.test(type)) return invalid(); // unsupported critical chunk
    if (type === 'IEND') return !length && end===data.length && hasPixels ? Buffer.concat(chunks) : invalid();
    at = end;
  }
  return invalid();
}

// Accept baseline single-scan JPEG. APP segments and comments can contain location and other metadata.
function cleanJpeg(data: Buffer) {
  const chunks = [data.subarray(0,2)];
  let at = 2;
  let hasFrame = false;
  for (let count = 0; count < 512 && at + 4 <= data.length && data[at] === 255; count++) {
    const marker = data[at+1];
    const length = data.readUInt16BE(at+2);
    const end = at + 2 + length;
    if (length < 2 || end > data.length) return invalid();
    if (marker === 0xc0) {
      if (hasFrame || length < 11 || data[at+4] !== 8) return invalid();
      dimensions(data.readUInt16BE(at+7),data.readUInt16BE(at+5));
      hasFrame = true;
      chunks.push(data.subarray(at,end));
    } else if (marker === 0xda) {
      if (!hasFrame || length < 8) return invalid();
      for (let cursor = end; cursor + 1 < data.length; cursor++) {
        if (data[cursor] !== 255) continue;
        const next = data[++cursor];
        if (next === 0 || (next >= 0xd0 && next <= 0xd7)) continue;
        if (next === 0xd9 && cursor === data.length-1 && cursor > end+1) {
          chunks.push(data.subarray(at));
          return Buffer.concat(chunks);
        }
        return invalid();
      }
      return invalid();
    } else if (jpegTables.has(marker)) {
      chunks.push(data.subarray(at,end));
    } else if (!(marker >= 0xe0 && marker <= 0xef) && marker !== 0xfe) {
      return invalid();
    }
    at = end;
  }
  return invalid();
}

export function checkedMenuImage(file?: MenuUpload): MenuImage {
  const data = file?.buffer;
  if (!Buffer.isBuffer(data) || data.length < 24 || data.length > MAX_MENU_IMAGE_BYTES) return invalid();
  const png = file?.mimetype === 'image/png' && data.subarray(0,8).equals(pngSignature);
  const jpeg = file?.mimetype === 'image/jpeg' && data[0]===255 && data[1]===216;
  if (!png && !jpeg) return invalid();
  const bytes = png ? cleanPng(data) : cleanJpeg(data);
  return { mime:png ? 'image/png' : 'image/jpeg',bytes,digest:createHash('sha256').update(bytes).digest('hex') };
}
