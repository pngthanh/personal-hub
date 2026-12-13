// Đường dẫn của các script đóng gói phải đúng trên Windows (ổ đĩa, khoảng trắng, tiếng Việt) và Linux.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { projectRoot, nsisEnv } from '../scripts/build-tools.mjs';

test('Windows: không còn lỗi C:\\C:\\..., giữ khoảng trắng và chữ có dấu', () => {
  const winFile = 'C:\\Users\\Phạm Ngọc Thanh\\Dự án cá nhân\\personal-hub\\scripts\\build-learn.mjs';
  const url = pathToFileURL(winFile, { windows: true }).href; // file:///C:/Users/Ph%E1%BA%A1m%20...
  assert.match(url, /^file:\/\/\/C:\//);
  // cách cũ: new URL(url).pathname -> "/C:/Users/Ph%E1%BA%A1m%20..." (sai trên Windows)
  assert.ok(new URL(url).pathname.startsWith('/C:/') && new URL(url).pathname.includes('%20'));
  assert.equal(projectRoot(url, { windows: true }), 'C:\\Users\\Phạm Ngọc Thanh\\Dự án cá nhân\\personal-hub');
});

test('Windows: ổ đĩa khác và đường dẫn mạng (UNC)', () => {
  assert.equal(projectRoot(pathToFileURL('D:\\Đồ án\\hub\\scripts\\x.mjs', { windows: true }).href, { windows: true }), 'D:\\Đồ án\\hub');
  assert.equal(projectRoot(pathToFileURL('\\\\may-chu\\chia se\\hub\\scripts\\x.mjs', { windows: true }).href, { windows: true }), '\\\\may-chu\\chia se\\hub');
});

test('Linux/macOS: khoảng trắng và tiếng Việt', () => {
  const file = '/home/thanh/Dự án cá nhân/personal-hub/scripts/build-learn.mjs';
  assert.equal(projectRoot(pathToFileURL(file, { windows: false }).href, { windows: false }), '/home/thanh/Dự án cá nhân/personal-hub');
});

test('thư mục gốc thật của repo này tìm đúng', () => {
  const root = projectRoot(new URL('../scripts/build-tools.mjs', import.meta.url).href);
  assert.ok(fs.existsSync(path.join(root, 'package.json')) && fs.existsSync(path.join(root, 'build', 'installer.nsi')));
});

test('script đóng gói không dùng URL.pathname, HOME, bash hay đường dẫn linux/makensis cố định', () => {
  const dir = new URL('../scripts/', import.meta.url);
  for (const f of ['build-learn.mjs', 'make-installer.mjs', 'build-tools.mjs', 'set-exe-icon.mjs']) {
    const src = fs.readFileSync(new URL(f, dir), 'utf8').replace(/^\s*(\/\/|\*).*$/gm, '');
    assert.ok(!/import\.meta\.url\)\.pathname/.test(src), f + ': URL.pathname');
    assert.ok(!/process\.env\.HOME\b/.test(src), f + ': HOME');
    assert.ok(!/linux\/makensis|'linux'/.test(src), f + ': linux/makensis');
  }
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(!/\bbash\b|\.sh\b/.test(pkg.scripts['dist:win'] + pkg.scripts['dist:learn']));
});

test('nsisEnv: ép UTF-8 trên Linux/macOS, giữ nguyên trên Windows', () => {
  const env = nsisEnv({ NSISDIR: '/x' });
  assert.equal(env.NSISDIR, '/x');
  if (process.platform === 'win32') assert.equal(env.LC_ALL, process.env.LC_ALL);
  else assert.equal(env.LC_ALL, 'C.UTF-8');
});
