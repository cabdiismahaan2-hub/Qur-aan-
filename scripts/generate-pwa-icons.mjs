import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

// Pure Node.js PNG generator for PWA icons (emerald background + centered gold 8-point rosette)
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const crcVal = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderIconPng(size, safeZoneScale = 0.72) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const maxR = (size / 2) * safeZoneScale;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);

      // Base deep emerald #064E3B
      let r = 6;
      let g = 78;
      let b = 59;
      const a = 255;

      // Two rotated squares forming 8-point star border in antique gold #F59E0B
      const s1 = Math.max(Math.abs(dx), Math.abs(dy));
      const rx = (dx + dy) * Math.SQRT1_2;
      const ry = (dy - dx) * Math.SQRT1_2;
      const s2 = Math.max(Math.abs(rx), Math.abs(ry));

      const outerSq = maxR * 0.78;
      const stroke = Math.max(2, size * 0.04);

      const onSq1 = Math.abs(s1 - outerSq) <= stroke && Math.abs(dx) <= outerSq + stroke && Math.abs(dy) <= outerSq + stroke;
      const onSq2 = Math.abs(s2 - outerSq) <= stroke && Math.abs(rx) <= outerSq + stroke && Math.abs(ry) <= outerSq + stroke;
      const onRing = Math.abs(dist - maxR * 0.42) <= stroke * 0.85;
      const inCenter = dist <= maxR * 0.16;

      if (onSq1 || onSq2 || onRing || inCenter) {
        r = 245;
        g = 158;
        b = 11;
      } else if (dist < maxR * 0.42) {
        r = 6;
        g = 95;
        b = 70;
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const publicDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), renderIconPng(192, 0.78));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), renderIconPng(512, 0.78));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), renderIconPng(512, 0.62));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), renderIconPng(180, 0.76));
console.log('Generated PWA PNG icons in /public');
