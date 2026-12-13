// Tiện ích dùng chung cho các script đóng gói, chạy được trên Windows, Linux và macOS.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

/**
 * Thư mục gốc dự án từ import.meta.url của một file trong scripts/.
 * Dùng fileURLToPath, không dùng URL.pathname: trên Windows pathname là "/C:/..." nên ghép
 * đường dẫn sẽ thành "C:\C:\...", và ký tự có dấu / khoảng trắng còn ở dạng %XX.
 * Tham số windows chỉ để kiểm thử cách xử lý đường dẫn Windows khi chạy trên máy khác.
 */
export function projectRoot(metaUrl, { windows = process.platform === 'win32' } = {}) {
  const p = windows ? path.win32 : path.posix;
  return p.resolve(p.dirname(fileURLToPath(metaUrl, { windows })), '..');
}

/**
 * Tìm makensis đúng hệ điều hành bằng chính hàm của electron-builder (bản đang khoá trong lockfile):
 * Windows → <NSIS>\Bin\makensis.exe, Linux → <NSIS>/linux/makensis, macOS → <NSIS>/mac/makensis.
 * Máy chưa có NSIS thì electron-builder tự tải gói nsis-3.0.4.1 (có kiểm checksum) vào cache của nó.
 * Muốn dùng NSIS cài sẵn: đặt ELECTRON_BUILDER_NSIS_DIR=<thư mục NSIS>, hoặc MAKENSIS=<đường dẫn makensis>.
 */
export async function findMakensis(root) {
  let found;
  if (process.env.MAKENSIS) found = { path: process.env.MAKENSIS, env: {} };
  else {
    const require = createRequire(path.join(root, 'package.json'));
    const { getMakeNsisPath } = require('app-builder-lib/out/toolsets/windows.js');
    found = await getMakeNsisPath(undefined, undefined);
  }
  // Node trên Windows không chạy trực tiếp .cmd/.bat nếu không qua shell; yêu cầu trỏ tới makensis.exe.
  if (process.platform === 'win32' && /\.(cmd|bat)$/i.test(found.path)) {
    throw new Error(`Hãy trỏ tới makensis.exe (vd C:\\Program Files (x86)\\NSIS\\Bin\\makensis.exe), không phải ${found.path}`);
  }
  return found;
}

/** Biến môi trường để chạy makensis: trên Linux/macOS ép UTF-8 để tên tiếng Việt trong .nsh/.nsi không bị lỗi. */
export function nsisEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  if (process.platform !== 'win32') Object.assign(env, { LC_ALL: 'C.UTF-8', LANG: 'C.UTF-8' });
  return env;
}
