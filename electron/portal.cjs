// Đồng bộ cổng sinh viên CTUET: mở cửa sổ đăng nhập, bạn tự đăng nhập, app đọc 2 trang Kết quả học tập + Chương trình khung.
// App KHÔNG lưu tài khoản/mật khẩu; phiên đăng nhập nằm trong bộ nhớ tạm và bị xóa sau khi đọc xong.
const { BrowserWindow, session } = require('electron');

const ORIGIN = 'https://sinhvien.ctuet.edu.vn';
const LOGIN = ORIGIN + '/sinh-vien-dang-nhap.html';
const PARTITION = 'ctuet-sync';

const SCRAPER = `(async () => {
  const num = (s) => { s = (s || '').trim(); return s === '' ? null : Number(s.replace(',', '.')); };
  const get = async (u) => new DOMParser().parseFromString(await (await fetch(u, { credentials: 'include' })).text(), 'text/html');
  const d = await get('/ket-qua-hoc-tap.html');
  let sem = null; const grades = [];
  for (const tr of d.querySelectorAll('table tbody tr')) {
    const c = [...tr.cells].map((x) => x.textContent.trim());
    if (!c.length) continue;
    const first = c[0].replace(/\\s+/g, ' ');
    if (/^\\(\\d{4}-\\d{4}\\)/.test(first)) { sem = first; continue; }
    if (c.length >= 17 && /^\\d+$/.test(c[0])) grades.push({ sem, code: c[1], name: c[2].replace(/\\s+/g, ' '), cr: num(c[3]), tx: c.slice(4, 9).map(num).filter((x) => x != null), tl: num(c[9]), th: num(c[10]), ck1: num(c[12]), ck2: num(c[13]), tk: num(c[16]), g4: num(c[17]), letter: c[18] || '', note: c[20] || '' });
  }
  const d2 = await get('/chuong-trinh-khung.html');
  const tbl = d2.querySelector('table'); let hk = null, grp = null; const ctdt = [];
  if (tbl) for (const tr of tbl.querySelectorAll('tr')) {
    const c = [...tr.cells].map((x) => x.textContent.replace(/\\s+/g, ' ').trim());
    if (!c.length) continue;
    if (/^Học kỳ \\d/.test(c[0])) { hk = Number(c[0].match(/\\d+/)[0]); continue; }
    if (/^Học phần (bắt buộc|tự chọn)/.test(c[0])) { grp = { type: c[0].includes('bắt') ? 'BB' : 'TC', need: num(c[1]) }; continue; }
    if (c.length >= 9 && /^\\d+$/.test(c[0]) && grp) ctdt.push({ hk, type: grp.type, grpNeed: grp.need, name: c[1], code: c[2], prereq: c[3], cr: num(c[4]), lt: num(c[5]), th: num(c[6]), nhom: num(c[7]), nhomNeed: num(c[8]), registered: tr.classList.contains('colorSTLichHoc'), pass: !!tr.querySelector('.check'), fail: !!tr.querySelector('.no-check') });
  }
  const txt = d2.body ? d2.body.textContent.replace(/\\s+/g, ' ') : '';
  const student = { id: (txt.match(/Mã sinh viên:\\s*([A-Za-z0-9]+)/) || [])[1] || '', className: (txt.match(/Lớp học:\\s*([A-Za-z0-9]+)/) || [])[1] || '' };
  return { student, grades, ctdt };
})()`;

function sync(parent) {
  return new Promise((resolve) => {
    const w = new BrowserWindow({
      parent, width: 1100, height: 820, autoHideMenuBar: true, title: 'Đăng nhập cổng sinh viên · app sẽ tự đọc điểm sau khi bạn đăng nhập',
      webPreferences: { partition: PARTITION, contextIsolation: true, nodeIntegration: false, sandbox: true }
    });
    let done = false, reading = false;
    const timer = setTimeout(() => finish({ ok: false, error: 'Hết 10 phút chờ đăng nhập. Bấm đồng bộ lại nhé.' }), 10 * 60 * 1000);
    function finish(r) {
      if (done) return;
      done = true; clearTimeout(timer);
      session.fromPartition(PARTITION).clearStorageData().catch(() => {});
      if (!w.isDestroyed()) w.destroy();
      resolve(r);
    }
    async function check() {
      if (done || reading || w.isDestroyed()) return;
      const url = w.webContents.getURL();
      if (!url.startsWith(ORIGIN) || /dang-nhap|login/i.test(url)) return;
      if (!/\/(dashboard|ket-qua-hoc-tap|chuong-trinh-khung|thong-tin-sinh-vien|lich-theo-tuan)/i.test(url)) return;
      reading = true;
      try {
        w.setTitle('Đang đọc bảng điểm và chương trình khung…');
        const data = await w.webContents.executeJavaScript(SCRAPER, true);
        if (!data || (!data.grades?.length && !data.ctdt?.length)) finish({ ok: false, error: 'Đã đăng nhập nhưng không đọc được bảng điểm. Có thể cổng sinh viên đã đổi giao diện.' });
        else finish({ ok: true, data });
      } catch (e) { finish({ ok: false, error: 'Lỗi khi đọc dữ liệu: ' + e.message }); }
    }
    w.webContents.on('did-finish-load', check);
    w.webContents.on('did-navigate-in-page', check);
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.on('closed', () => finish({ ok: false, error: 'Bạn đã đóng cửa sổ đăng nhập.' }));
    w.loadURL(LOGIN).catch((e) => finish({ ok: false, error: 'Không mở được cổng sinh viên (kiểm tra mạng): ' + e.message }));
  });
}

module.exports = { sync, SCRAPER };
