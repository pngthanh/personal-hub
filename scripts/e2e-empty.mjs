import { _electron as electron } from 'playwright-core';
import { rmSync, mkdirSync } from 'node:fs';
const ud = '/tmp/pthub-empty'; rmSync(ud, { recursive: true, force: true }); mkdirSync(ud);
const app = await electron.launch({ args: ['.', '--no-sandbox'], env: { ...process.env, PTHUB_USERDATA: ud } });
const win = await app.firstWindow();
const errs = []; win.on('pageerror', (e) => errs.push(e.message)); win.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await win.waitForSelector('text=Các khoản sắp tới');
for (const n of ['Học tập', 'Chi tiêu', 'Nhà trọ', 'Bảo trì xe', 'Thiết bị & bảo hành', 'Cài đặt', 'Tổng quan']) { await win.getByRole('navigation').getByRole('button', { name: n }).click(); await win.waitForTimeout(150); }
await win.getByRole('navigation').getByRole('button', { name: 'Học tập' }).click();
await win.screenshot({ path: (process.env.E2E_OUT || '/tmp') + '/e2e-empty-study.png' });
const p = win.evaluate(() => window.hub.syncPortal());
const child = await app.waitForEvent('window', { timeout: 10000 });
await win.waitForTimeout(1500);
console.log('sync window url:', child.url());
await child.close();
console.log('sync result:', JSON.stringify(await p));
console.log(errs.length ? 'ERRORS: ' + errs.join(' | ') : 'no renderer errors');
await app.close();
