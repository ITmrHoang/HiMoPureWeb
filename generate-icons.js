// ============================================
// Generate PNG icons from canvas
// Run: node generate-icons.js
// ============================================
const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

const sizes = [16, 48, 128];

function drawIcon(size) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const s = size; // shorthand

  // Background circle with gradient
  const bgGrad = ctx.createLinearGradient(0, 0, s, s);
  bgGrad.addColorStop(0, '#6c5ce7');
  bgGrad.addColorStop(1, '#4834d4');

  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2);
  ctx.fillStyle = bgGrad;
  ctx.fill();

  // Shield shape
  const cx = s / 2;
  const cy = s * 0.48;
  const sw = s * 0.5;  // shield width
  const sh = s * 0.55; // shield height

  ctx.beginPath();
  ctx.moveTo(cx, cy - sh / 2);
  ctx.quadraticCurveTo(cx + sw / 2, cy - sh / 2, cx + sw / 2, cy - sh / 6);
  ctx.lineTo(cx + sw / 2, cy + sh / 6);
  ctx.quadraticCurveTo(cx + sw / 2, cy + sh / 2 - sh / 8, cx, cy + sh / 2);
  ctx.quadraticCurveTo(cx - sw / 2, cy + sh / 2 - sh / 8, cx - sw / 2, cy + sh / 6);
  ctx.lineTo(cx - sw / 2, cy - sh / 6);
  ctx.quadraticCurveTo(cx - sw / 2, cy - sh / 2, cx, cy - sh / 2);
  ctx.closePath();

  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Block symbol (X) inside shield
  const xSize = s * 0.12;
  ctx.strokeStyle = '#e74c3c';
  ctx.lineWidth = Math.max(s * 0.06, 1.5);
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(cx - xSize, cy - xSize + s * 0.02);
  ctx.lineTo(cx + xSize, cy + xSize + s * 0.02);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx + xSize, cy - xSize + s * 0.02);
  ctx.lineTo(cx - xSize, cy + xSize + s * 0.02);
  ctx.stroke();

  return canvas.toBuffer('image/png');
}

// Tạo icon cho mỗi size
sizes.forEach(size => {
  const buffer = drawIcon(size);
  const filePath = path.join(__dirname, 'icons', `icon${size}.png`);
  fs.writeFileSync(filePath, buffer);
  console.log(`✅ Created ${filePath} (${buffer.length} bytes)`);
});

console.log('\nDone! Icons generated successfully.');
