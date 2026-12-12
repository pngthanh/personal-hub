// Thử đồng bộ trong app Windows (Electron) với máy chủ Supabase GIẢ LẬP: node scripts/e2e-learn-sync.mjs <app> <file tiến độ>
import { _electron as electron } from 'playwright-core';
import fs from 'node:fs';
const [id = 'av2', importFile] = process.argv.slice(2);
const ud = '/tmp/learn-sync-' + id; fs.rmSync(ud, { recursive: true, force: true });
const rows = new Map(); let cfgHits = 0;
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const UID = '11111111-1111-1111-1111-111111111111';
async function handle(route, req) {
  const url = req.url(), m = req.method();
  if (m === 'OPTIONS') return route.fulfill({ status: 200, headers: H, body: '' });
  if (url.startsWith('https://pngthanh.github.io/personal-hub/config.json')) { cfgHits++; return route.fulfill({ status: 200, headers: H, body: JSON.stringify({ url: 'https://test.supabase.co', key: 'sb_publishable_test_key_1234567890' }) }); }
  if (url.includes('/auth/v1/token')) return route.fulfill({ status: 200, headers: H, body: JSON.stringify({ access_token: 'x.e30.y', token_type: 'bearer', expires_in: 3600, expires_at: 9999999999, refresh_token: 'r', user: { id: UID, email: 'thanh@example.com', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } }) });
  if (url.includes('/rest/v1/pthanh_learn_docs')) {
    const q = new URL(url).searchParams; const eq = (k) => (q.get(k) || '').replace(/^eq\./, '');
    if (m === 'GET') { const r = rows.get(eq('app') + '/' + eq('path')); const out = r ? [{ data: r.data, updated_at: r.updated_at }] : []; return route.fulfill({ status: 200, headers: H, body: JSON.stringify((req.headers().accept || '').includes('vnd.pgrst.object') ? out[0] : out) }); }
    if (m === 'POST') { let b = JSON.parse(req.postData()); b = Array.isArray(b) ? b : [b]; for (const r of b) rows.set(r.app + '/' + r.path, r); return route.fulfill({ status: 201, headers: H, body: '' }); }
  }
  return route.fulfill({ status: 404, headers: H, body: '{}' });
}
const app = await electron.launch({ args: ['learn-desktop/main.cjs', '--no-sandbox'], env: { ...process.env, PTHUB_LEARN_APP: id, PTHUB_USERDATA: ud } });
const win = await app.firstWindow();
await win.route(/^https:\/\/(pngthanh\.github\.io|test\.supabase\.co)\/.*/, handle);
await win.reload(); await win.waitForTimeout(1500);
const errs = []; win.on('pageerror', (e) => errs.push(e.message));
win.on('dialog', (d) => d.accept()); win.on('filechooser', (fc) => fc.setFiles(importFile));
console.log('lấy cấu hình từ trang GitHub:', cfgHits > 0, '| ☁', await win.locator('.pl-fab').getAttribute('class'));
await win.locator('.pl-fab').click(); await win.fill('#pl-e', 'thanh@example.com'); await win.fill('#pl-p', 'mat-khau'); await win.locator('.pl-card button[type=submit]').click();
await win.waitForLoadState('load'); await win.waitForTimeout(2000);
console.log('đăng nhập:', await win.locator('.pl-fab').getAttribute('class'), '| ẩn link web hub:', !(await win.locator('.pl-fab').count() && false));
await win.locator('.pl-fab').click(); await win.waitForTimeout(300);
console.log('bảng ☁ ghi:', (await win.locator('.pl-card .pl-small').last().innerText()).trim());
await win.locator('[data-a="import"]').click(); await win.waitForTimeout(1500); await win.waitForLoadState('load'); await win.waitForTimeout(2500);
console.log('máy chủ có:', [...rows.keys()].join(', '));
await win.screenshot({ path: `${process.env.E2E_OUT || '/tmp'}/S-${id}.png` });
console.log('lỗi:', errs.length ? errs : 'không');
await app.close();
