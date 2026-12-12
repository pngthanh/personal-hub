// Kiểm thử đồng bộ trên app Electron thật với máy chủ Supabase GIẢ LẬP (chặn mạng, trả lời thay Supabase).
// Máy đã có dữ liệu + trên mạng cũng có dữ liệu → phải hỏi chọn; chọn "máy này" → đẩy lên; laptop khác sửa → kéo về file.
import { _electron as electron } from 'playwright-core';
import { readFileSync } from 'node:fs';
const ud = '/tmp/pthub-ud';
const SECTIONS = ['study', 'money', 'rent', 'vehicle', 'devices'];
const server = { row: JSON.parse(readFileSync(process.argv[2], 'utf8')), rpc: 0 };
const merge = (cur, p) => { const o = structuredClone(cur); o.meta ??= {}; o.meta.updatedAt ??= {};
  for (const s of SECTIONS) { const lt = p.meta?.updatedAt?.[s] || '', rt = o.meta.updatedAt[s] || ''; if (s in p && lt > rt) { o[s] = p[s]; o.meta.updatedAt[s] = lt; } } return o; };
const H = { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const app = await electron.launch({ args: ['.', '--no-sandbox'], env: { ...process.env, PTHUB_USERDATA: ud } });
const win = await app.firstWindow();
await win.route(/https:\/\/test\.supabase\.co\/(auth|rest)\/.*/, async (route, req) => {
  const url = req.url();
  if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: H, body: '' });
  if (url.includes('/auth/v1/token')) {
    const user = { id: 'u1', email: 'thanh@example.com', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
    return route.fulfill({ status: 200, headers: H, body: JSON.stringify({ access_token: 'x.e30.y', token_type: 'bearer', expires_in: 3600, expires_at: 9999999999, refresh_token: 'r', user }) });
  }
  if (url.includes('/rest/v1/rpc/pthanh_hub_v7_merge')) { server.rpc++; server.row = merge(server.row, JSON.parse(req.postData()).p_data); return route.fulfill({ status: 200, headers: H, body: JSON.stringify(server.row) }); }
  if (url.includes('/rest/v1/pthanh_hub_v7')) { const row = { data: server.row, updated_at: '2026-12-09T00:00:00Z' }; return route.fulfill({ status: 200, headers: H, body: JSON.stringify((req.headers().accept || '').includes('vnd.pgrst.object') ? row : [row]) }); }
  return route.fulfill({ status: 404, headers: H, body: '{}' });
});
await win.route(/pngthanh\.github\.io/, (r) => r.fulfill({ status: 404, body: '' }));
await win.route(/wss?:\/\/test\.supabase\.co/, (r) => r.abort());
const errs = []; win.on('pageerror', (e) => errs.push(e.message)); win.on('requestfailed', (r) => console.log('REQFAIL', r.url().slice(0, 80), r.failure()?.errorText));
await win.waitForSelector('text=Các khoản sắp tới', { timeout: 15000 });
await win.reload(); await win.waitForSelector('text=Các khoản sắp tới', { timeout: 15000 });
const localPaid = Object.keys(JSON.parse(readFileSync(ud + '/data.json', 'utf8')).money.paid).length;
await win.getByRole('navigation').getByRole('button', { name: 'Cài đặt' }).click();
await win.waitForTimeout(800); console.log('CFG', await win.evaluate(() => localStorage.getItem('pthanh-hub-cloud-config')), 'SYNCED', await win.evaluate(() => localStorage.getItem('pthanh-hub-synced-user')));
if (await win.getByLabel('Project URL').count() === 0) await win.getByRole('button', { name: 'Đổi máy chủ đồng bộ' }).click();
await win.getByLabel('Project URL').fill('https://test.supabase.co');
await win.getByLabel('Publishable key').fill('sb_publishable_test_key_1234567890');
await win.getByRole('button', { name: 'Lưu cấu hình' }).click();
await win.getByLabel('Email').fill('thanh@example.com'); await win.getByLabel('Mật khẩu').fill('mat-khau');
await win.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
await win.waitForTimeout(2500); await win.screenshot({ path: (process.env.E2E_OUT || '/tmp') + '/e2e-after-login.png' }); console.log('server rpc', server.rpc);
await win.waitForSelector('text=Chọn dữ liệu để dùng', { timeout: 8000 });
await win.screenshot({ path: (process.env.E2E_OUT || '/tmp') + '/e2e-choice.png' });
await win.getByRole('button', { name: 'Dùng dữ liệu máy này' }).click();
await win.waitForTimeout(2500);
console.log('hỏi chọn dữ liệu: có | rpc:', server.rpc, '| server paid =', Object.keys(server.row.money.paid).length, '(máy này', localPaid + ')');
server.row.vehicle.name = 'Xe sửa từ điện thoại'; server.row.meta.updatedAt.vehicle = new Date(Date.parse(server.row.meta.updatedAt.vehicle) + 1000).toISOString(); // máy kia sửa sau đó
await win.getByRole('button', { name: 'Đồng bộ ngay' }).click(); await win.waitForTimeout(1500);
console.log('file trên laptop sau khi kéo về:', JSON.parse(readFileSync(ud + '/data.json', 'utf8')).vehicle.name);
await win.screenshot({ path: (process.env.E2E_OUT || '/tmp') + '/e2e-cloud-settings.png' });
console.log('badge:', await win.locator('.cloud-badge').innerText(), '| lỗi:', errs.length ? errs : 'không');
await app.close();
