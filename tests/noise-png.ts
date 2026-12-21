import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";

/**
 * Builds a valid PNG of photographic-noise pixels, deterministically.
 *
 * The pixels come from counter-mode SHA-256 blocks, so the deflated file
 * stays as large as the picture itself: a 1200x800 picture is a roughly
 * 3.8 MB file that no encoder shortcut can shrink at ingest. That is the
 * shape of paste whose shrinking is still running when the person submits.
 */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeBytes = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])));
  return Buffer.concat([length, typeBytes, data, crc]);
}

function hashBytes(count: number, seed: string): Buffer {
  const out = Buffer.alloc(count);
  let offset = 0;
  let counter = 0;
  while (offset < count) {
    const block = createHash("sha256").update(`${seed}:${counter++}`).digest();
    block.copy(out, offset);
    offset += block.length;
  }
  return out;
}

export function noisePng(width: number, height: number): Buffer {
  const rowBytes = width * 4; // four bytes per RGBA pixel
  const stride = rowBytes + 1;
  const raw = Buffer.alloc(stride * height);
  const pixels = hashBytes(rowBytes * height, "pi-image-paste-test");
  let source = 0;
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0;
    pixels.copy(raw, rowStart + 1, source, source + rowBytes);
    source += rowBytes;
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 6 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}
