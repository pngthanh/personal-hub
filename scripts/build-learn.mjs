// Đóng gói app học thành bộ cài Windows riêng: node scripts/build-learn.mjs [toeic|av2|code ...]
// Cần chạy `vite build` trước (bài học nằm trong dist/<app>, file đồng bộ trong dist/learn).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { build, Platform, Arch } from 'electron-builder';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const apps = JSON.parse(fs.readFileSync(path.join(root, 'learn-desktop/apps.json'), 'utf8'));
const list = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(apps);
const nsisDir = fs.readdirSync(path.join(process.env.HOME, '.cache/electron-builder/nsis-3.0.4.1')).filter((d) => d.startsWith('nsis-3.0.4.1-')).map((d) => path.join(process.env.HOME, '.cache/electron-builder/nsis-3.0.4.1', d))[0];

for (const id of list) {
  const m = apps[id]; if (!m) throw new Error('Không có app: ' + id);
  if (!fs.existsSync(path.join(root, 'dist', id, 'index.html'))) throw new Error('Chưa có dist/' + id + ' — chạy vite build trước.');
  const out = path.join(root, 'release-learn', id);
  fs.rmSync(out, { recursive: true, force: true });
  console.log(`\n== ${m.productName} ${m.version}`);
  await build({
    projectDir: root,
    targets: Platform.WINDOWS.createTarget(['dir'], Arch.x64),
    config: {
      appId: m.appId, productName: m.productName, executableName: m.exe, copyright: '© 2026 Pham Ngoc Thanh',
      directories: { output: out, buildResources: 'build' },
      extends: null,
      files: ['learn-desktop/**', `dist/${id}/**`, 'dist/learn/**', 'package.json', '!dist/assets/**', '!dist/icons/**', '!dist/*.*', '!electron/**', '!src/**', '!public/**', '!tests/**', '!scripts/**', '!supabase/**', '!learn-src/**', ...Object.keys(apps).filter((x) => x !== id).map((x) => `!dist/${x}/**`)],
      extraMetadata: { name: 'pthanh-learn-' + id, productName: m.productName, version: m.version, main: 'learn-desktop/main.cjs', pthubLearnApp: id, description: m.desc },
      asar: true, electronLanguages: ['vi', 'en-US'],
      win: { icon: `build/learn/${id}.ico`, signAndEditExecutable: false }
    }
  });
  const exe = path.join(out, 'win-unpacked', m.exe + '.exe');
  execFileSync('node', [path.join(root, 'scripts/set-exe-icon.mjs'), exe, path.join(root, 'build/learn', id + '.ico'), m.version, m.productName], { stdio: 'inherit' });
  // Tên có dấu tiếng Việt: ghi ra file .nsh (UTF-8 có BOM) thay vì truyền qua dòng lệnh.
  const q = (v) => String(v).replace(/"/g, "'");
  const conf = path.join(root, 'build/learn', id + '.nsh');
  fs.writeFileSync(conf, '\ufeff' + [['APP', id], ['APPNAME', m.productName], ['EXE', m.exe + '.exe'], ['APPID', m.appId], ['VERSION', m.version], ['DESC', m.desc], ['OUTNAME', m.exe]].map(([k, v]) => `!define ${k} "${q(v)}"`).join('\n') + '\n', 'utf8');
  execFileSync(path.join(nsisDir, 'linux/makensis'), ['-V2', `-DCONF=learn\\${id}.nsh`, 'installer-learn.nsi'],
    { cwd: path.join(root, 'build'), env: { ...process.env, NSISDIR: nsisDir, LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' }, stdio: 'inherit' });
  console.log('→', path.join(root, 'release-learn', `${m.exe}-Setup-${m.version}.exe`));
}
