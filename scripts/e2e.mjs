// Kiểm thử đầu-cuối trên Electron thật (chạy trong xvfb): mở app, lưu file, chuyển trang, nhập điểm tay.
// Chuẩn bị: node scripts/make-sample.mjs /tmp/pthub-ud/data.json (dữ liệu giả lập), rồi chạy trong xvfb.
import { _electron as electron } from 'playwright-core';
import { readFileSync, readdirSync } from 'node:fs';
const ud = '/tmp/pthub-ud';
const app = await electron.launch({ args: ['.', '--no-sandbox'], env: { ...process.env, PTHUB_USERDATA: ud } });
const win = await app.firstWindow();
const errs = [];
win.on('pageerror', (e) => errs.push('pageerror ' + e.message));
win.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await win.waitForSelector('text=Các khoản sắp tới', { timeout: 15000 });
const isDesk = await win.evaluate(() => window.hub?.isDesktop);
console.log('desktop bridge:', isDesk);
await win.screenshot({ path: (process.env.E2E_OUT || '/tmp') + '/e2e-home.png' });
// Đánh dấu đã đóng khoản đầu tiên → phải ghi xuống file
await win.locator('.pay-row .paid-btn').first().click();
await win.waitForTimeout(900);
const saved = JSON.parse(readFileSync(ud + '/data.json', 'utf8'));
console.log('paid keys after click:', Object.keys(saved.money.paid).length);
console.log('backups:', readdirSync(ud + '/backups'));
// Nhập điểm tay (dữ liệu mẫu): cho Bảo trì phần mềm điểm cuối kỳ 8.5 → phải rời danh sách dự đoán
await win.getByRole('navigation').getByRole('button', { name: 'Học tập' }).click();
await win.getByText('Bảo trì phần mềm').first().click();
await win.getByLabel('Điểm cuối kỳ').fill('8.5');
await win.waitForTimeout(200);
const callout = await win.locator('.modal .callout').innerText();
console.log('callout:', callout.replace(/\s+/g, ' '));
await win.getByRole('button', { name: 'Lưu', exact: true }).click();
await win.getByRole('tab', { name: 'Dự đoán & mục tiêu' }).click();
await win.waitForTimeout(300);
const remTitle = await win.locator('h2:has-text("Các môn còn lại")').innerText();
const hasKT = await win.locator('.tr .name', { hasText: 'Bảo trì phần mềm' }).count();
console.log(remTitle, '| Bảo trì còn trong dự đoán:', hasKT);
await win.screenshot({ path: (process.env.E2E_OUT || '/tmp') + '/e2e-forecast.png' });
// Nhà trọ: số cũ tự điền
await win.getByRole('navigation').getByRole('button', { name: 'Nhà trọ' }).click();
const oldE = await win.getByLabel('Điện cũ (số)').inputValue();
console.log('điện cũ tự điền:', oldE);
await win.getByLabel('Điện mới (số)').fill('1400');
await win.getByLabel('Nước mới (khối)').fill('314');
await win.getByRole('button', { name: /Lưu tháng/ }).click();
await win.waitForTimeout(300);
console.log('sau khi lưu, điện cũ tháng sau:', await win.getByLabel('Điện cũ (số)').inputValue());
await win.screenshot({ path: (process.env.E2E_OUT || '/tmp') + '/e2e-rent.png' });
await win.waitForTimeout(700);
const s2 = JSON.parse(readFileSync(ud + '/data.json', 'utf8'));
console.log('readings:', s2.rent.readings.map((r) => r.month + ':' + r.elecOld + '→' + r.elecNew).join(', '));
console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no renderer errors');
await app.close();
