// Đóng gói bộ cài NSIS cho PThanh Hub từ release/win-unpacked. Chạy được trên Windows và Linux.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { projectRoot, findMakensis, nsisEnv } from './build-tools.mjs';

const root = projectRoot(import.meta.url);
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
if (!fs.existsSync(path.join(root, 'release', 'win-unpacked'))) throw new Error('Chưa có release/win-unpacked — chạy electron-builder --win dir trước.');
const nsis = await findMakensis(root);
execFileSync(nsis.path, ['-V2', `-DVERSION=${version}`, 'installer.nsi'], { cwd: path.join(root, 'build'), env: nsisEnv(nsis.env), stdio: 'inherit' });
const out = path.join(root, 'release', `PThanh-Hub-Setup-${version}.exe`);
console.log('→', out, `(${(fs.statSync(out).size / 1048576).toFixed(1)} MB)`);
