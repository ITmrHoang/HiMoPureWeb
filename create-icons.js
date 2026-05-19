// Simple icon generator - no dependencies needed
// Run: node create-icons.js
const fs = require('fs');
const path = require('path');

// Minimal valid PNG files (solid color placeholder icons)
// For production, replace with proper designed icons

function createSimplePNG(size) {
  // Create a minimal PNG with a solid purple pixel pattern
  // PNG structure: signature + IHDR + IDAT + IEND

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);  // width
  ihdrData.writeUInt32BE(size, 4);  // height
  ihdrData.writeUInt8(8, 8);        // bit depth
  ihdrData.writeUInt8(2, 9);        // color type (RGB)
  ihdrData.writeUInt8(0, 10);       // compression
  ihdrData.writeUInt8(0, 11);       // filter
  ihdrData.writeUInt8(0, 12);       // interlace

  const ihdr = createChunk('IHDR', ihdrData);

  // Raw image data (uncompressed for simplicity)
  // Each row: filter byte (0) + RGB pixels
  const rawRows = [];
  for (let y = 0; y < size; y++) {
    const row = [0]; // filter: none
    for (let x = 0; x < size; x++) {
      // Simple shield icon pattern
      const cx = size / 2;
      const cy = size / 2;
      const dx = Math.abs(x - cx) / cx;
      const dy = (y - cy * 0.3) / (size * 0.7);

      // Circle background
      const dist = Math.sqrt(((x - cx) / cx) ** 2 + ((y - cy) / cy) ** 2);

      if (dist > 1.0) {
        // Transparent (white for RGB)
        row.push(255, 255, 255);
      } else if (dist > 0.9) {
        // Border
        row.push(75, 52, 212); // dark purple
      } else {
        // Inside circle
        const shieldX = Math.abs(x - cx) / (size * 0.35);
        const shieldY = (y - size * 0.2) / (size * 0.6);

        if (shieldY >= 0 && shieldY <= 1 && shieldX <= (1 - shieldY * 0.4)) {
          // Shield area - white
          // Check for X mark in center
          const markDx = Math.abs(x - cx);
          const markDy = Math.abs(y - cy);
          const onDiag1 = Math.abs(markDx - markDy) < size * 0.06;
          const inMarkArea = markDx < size * 0.15 && markDy < size * 0.15;

          if (onDiag1 && inMarkArea) {
            row.push(231, 76, 60); // red X
          } else {
            row.push(255, 255, 255); // white shield
          }
        } else {
          // Purple background
          row.push(108, 92, 231);
        }
      }
    }
    rawRows.push(Buffer.from(row));
  }

  const rawData = Buffer.concat(rawRows);

  // Compress with zlib
  const zlib = require('zlib');
  const compressed = zlib.deflateSync(rawData);

  const idat = createChunk('IDAT', compressed);
  const iend = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdr, idat, iend]);
}

function createChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, 'ascii');
  const crcData = Buffer.concat([typeBuffer, data]);

  // CRC32
  const crc = crc32(crcData);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc, 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      if (crc & 1) {
        crc = (crc >>> 1) ^ 0xEDB88320;
      } else {
        crc = crc >>> 1;
      }
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

// Generate icons
[16, 48, 128].forEach(size => {
  const png = createSimplePNG(size);
  const filePath = path.join(__dirname, 'icons', `icon${size}.png`);
  fs.writeFileSync(filePath, png);
  console.log(`✅ icon${size}.png (${png.length} bytes)`);
});

console.log('\nDone! Now load the extension in chrome://extensions');
