import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

fs.copyFileSync(path.join(root, 'index.html'), path.join(distDir, 'index.html'));
if (fs.existsSync(path.join(root, 'kmb_qr_auto.macro'))) {
  fs.copyFileSync(path.join(root, 'kmb_qr_auto.macro'), path.join(distDir, 'kmb_qr_auto.macro'));
}

const publicDir = path.join(root, 'public');
if (fs.existsSync(publicDir)) {
  for (const entry of fs.readdirSync(publicDir)) {
    fs.copyFileSync(path.join(publicDir, entry), path.join(distDir, entry));
  }
}

console.log('Prepared zero-dependency dist/ bundle:', fs.readdirSync(distDir).join(', '));
