// Builds assets/icon.png and assets/icon.ico from the DAK Media Photos site logo.
const fs = require('node:fs');
const sharp = require('sharp');

(async () => {
  const res = await fetch('https://photos.dakmediaproductions.com/icon.png');
  const logo = Buffer.from(await res.arrayBuffer());
  const sizes = [256, 128, 64, 48, 32, 16];
  const pngs = await Promise.all(sizes.map(s => sharp(logo).resize(s, s, { kernel: 'lanczos3' }).png().toBuffer()));
  fs.writeFileSync('assets/icon.png', pngs[0]);
  const header = Buffer.alloc(6 + 16 * sizes.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(sizes.length, 4);
  let offset = header.length;
  sizes.forEach((s, i) => {
    const at = 6 + 16 * i;
    header[at] = s % 256;
    header[at + 1] = s % 256;
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(pngs[i].length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += pngs[i].length;
  });
  fs.writeFileSync('assets/icon.ico', Buffer.concat([header, ...pngs]));
})();
