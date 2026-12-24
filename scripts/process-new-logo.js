const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const srcPath = 'C:/Users/ADMIN/.gemini/antigravity/brain/79f405ec-7397-4b65-810f-9ac787e7f9b8/.user_uploaded/media_1794642967469_d31e77c9.jpg';
const destPng = path.join(__dirname, '..', 'public', 'nengtopup-logo.png');
const logoPng = path.join(__dirname, '..', 'public', 'logo.png');
const rounmeowPng = path.join(__dirname, '..', 'public', 'rounmeow-logo.png');

const mask = Buffer.from(
  `<svg width="1024" height="1024"><circle cx="512" cy="512" r="509" fill="#ffffff"/></svg>`
);

async function run() {
  await sharp(srcPath)
    .ensureAlpha()
    .composite([{ input: mask, blend: 'dest-in' }])
    .png({ quality: 100 })
    .toFile(destPng);

  console.log('Created:', destPng);

  // Copy to logo.png and rounmeow-logo.png as fallback
  fs.copyFileSync(destPng, logoPng);
  fs.copyFileSync(destPng, rounmeowPng);
  console.log('Updated logo.png and rounmeow-logo.png');
}

run().catch(console.error);
