// Chạy thử app học trên Electron: node scripts/e2e-learn.mjs <app>
import { _electron as electron } from 'playwright-core';
import fs from 'node:fs';
const id = process.argv[2] || 'toeic';
const ud = '/tmp/learn-ud-' + id;
fs.rmSync(ud, { recursive: true, force: true });
const app = await electron.launch({ args: ['learn-desktop/main.cjs', '--no-sandbox'], env: { ...process.env, PTHUB_LEARN_APP: id, PTHUB_USERDATA: ud } });
const win = await app.firstWindow();
const errs = []; win.on('pageerror', (e) => errs.push(e.message)); win.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 140)); });
await win.waitForLoadState('load'); await win.waitForTimeout(2500);
const info = await win.evaluate(() => ({ url: location.href, desktop: !!window.pthubDesktop, learnSync: !!window.pthanhLearn, fab: !!document.querySelector('.pl-fab'), text: document.body.innerText.slice(0, 160).replace(/\s+/g, ' ') }));
console.log(id, JSON.stringify(info));
console.log('  title:', await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle()));
await win.screenshot({ path: `${process.env.E2E_OUT || '/tmp'}/X-${id}.png` });
if (id === 'code') {
  // chạy thử code trong Worker: mở bài đầu tiên nếu có nút Vào học
  const b = win.getByRole('button', { name: 'Vào học' }); if (await b.count()) { await b.first().click(); await win.waitForTimeout(1200); await win.screenshot({ path: `${process.env.E2E_OUT || '/tmp'}/X-code-lesson.png` }); }
}
console.log('  lỗi:', errs.filter((e) => !/fonts\.g|pngthanh\.github\.io|ERR_TUNNEL|ERR_NAME|net::/.test(e)).slice(0, 5));
await app.close();
