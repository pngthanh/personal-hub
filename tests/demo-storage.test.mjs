// Kiểm tra chế độ mẫu khi sessionStorage bị chặn, ném lỗi, đầy hoặc dữ liệu hỏng.
// Yêu cầu chung: đã yêu cầu chế độ mẫu (?demo hoặc nút "Xem dữ liệu mẫu") thì không bao giờ rơi về dữ liệu thật.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemo, FLAG_KEY, DEMO_DATA_KEY } from '../src/lib/demo.js';

const BASE = 'https://pngthanh.github.io/personal-hub/';

class MemStorage {
  constructor(fail = {}) { this.m = new Map(); this.fail = fail; this.quota = Infinity; }
  getItem(k) { if (this.fail.get) throw new Error('get blocked'); return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) {
    if (this.fail.set) throw new Error('set blocked');
    if (String(v).length > this.quota) throw new DOMException('quota', 'QuotaExceededError');
    this.m.set(k, String(v));
  }
  removeItem(k) { if (this.fail.remove) throw new Error('remove blocked'); this.m.delete(k); }
}

/** Cửa sổ giả: ghi lại các lần chuyển trang để mô phỏng tải lại. */
function makeWin(href, storage, { blocked = false } = {}) {
  const win = {
    navigations: [], alerts: [], blocked,
    location: { href, replace(p) { win.navigations.push(p); win.location.href = new URL(p, win.location.href).href; } },
    history: { replaceState(_s, _t, p) { win.location.href = new URL(p, win.location.href).href; } },
    alert(m) { win.alerts.push(m); }
  };
  Object.defineProperty(win, 'sessionStorage', { get() { if (win.blocked) throw new DOMException('denied', 'SecurityError'); return storage; } });
  return win;
}
const reload = (win) => createDemo(win); // tạo lại như khi trang tải lại, cùng storage và URL hiện tại

test('bình thường: ?demo bật chế độ mẫu, ghi cờ, GIỮ ?demo trên URL; tải lại vẫn là mẫu', () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo=', s);
  const d = createDemo(w);
  assert.equal(d.mode.demo, true); assert.equal(d.usingMemory, false);
  assert.equal(s.getItem(FLAG_KEY), '1'); assert.equal(w.location.href, BASE + '?demo');
  assert.equal(reload(w).mode.demo, true);
});

test('không có ?demo và không có cờ: chế độ thật', () => {
  assert.equal(createDemo(makeWin(BASE, new MemStorage())).mode.demo, false);
});

for (const [name, opts] of [
  ['sessionStorage bị chặn hoàn toàn', { blocked: true }],
  ['getItem() ném lỗi', { fail: { get: true } }],
  ['setItem() ném lỗi', { fail: { set: true } }]
]) {
  test(`${name}: ?demo vẫn là chế độ mẫu (RAM) và giữ ?demo trên URL để tải lại không lọt sang dữ liệu thật`, async () => {
    const s = new MemStorage(opts.fail); const w = makeWin(BASE + '?demo', s, opts);
    const d = createDemo(w);
    assert.equal(d.mode.demo, true, 'PH-01: không được trả về false');
    assert.equal(d.usingMemory, true);
    assert.ok(new URL(w.location.href).searchParams.has('demo'));
    const data = await d.store.load(); assert.equal(data.meta.demo, true);
    data.settings.displayName = 'Thử';
    assert.deepEqual(await d.store.save(data), { ok: true });
    assert.equal((await d.store.load()).settings.displayName, 'Thử');
    assert.equal(reload(w).mode.demo, true, 'tải lại vẫn ở chế độ mẫu');
  });
}

test('removeItem() ném lỗi: vào, đặt lại, thoát đều không lọt dữ liệu mẫu cũ hay sang dữ liệu thật nhầm', async () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo', s);
  const d = createDemo(w);
  const data = await d.store.load(); data.settings.displayName = 'Đã sửa'; await d.store.save(data);
  s.fail.remove = true;
  // Đặt lại: không xoá được dữ liệu cũ -> sang ?demo=fresh, dùng RAM, dữ liệu mới tinh
  d.resetDemo();
  assert.match(w.navigations.at(-1), /demo=fresh/);
  const d2 = reload(w);
  assert.equal(d2.mode.demo, true); assert.equal(d2.usingMemory, true);
  assert.equal((await d2.store.load()).settings.displayName, '');
  // Thoát: removeItem lỗi nhưng setItem được -> ghi cờ '0' và thoát hẳn
  assert.equal(d2.exitDemo(), true);
  assert.equal(new URL(w.location.href).searchParams.has('demo'), false);
  assert.equal(reload(w).mode.demo, false);
});

test('không gỡ được cờ (remove và set đều lỗi): ở lại chế độ mẫu và báo người dùng', () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo', s);
  const d = createDemo(w);
  s.fail.remove = true; s.fail.set = true;
  assert.equal(d.exitDemo(), false);
  assert.equal(w.alerts.length, 1);
  assert.equal(reload(w).mode.demo, true);
});

test('storage đầy: lưu chuyển sang RAM, vẫn là dữ liệu mẫu', async () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo', s);
  const d = createDemo(w); s.quota = 10;
  const data = await d.store.load(); data.settings.displayName = 'Đầy';
  assert.deepEqual(await d.store.save(data), { ok: true });
  assert.equal(d.usingMemory, true);
  assert.equal((await d.store.load()).settings.displayName, 'Đầy');
  assert.equal(s.getItem(DEMO_DATA_KEY), null);
});

test('dữ liệu mẫu bị hỏng hoặc không có dấu demo: tạo lại bộ mẫu, không dùng', async () => {
  for (const bad of ['{hỏng', JSON.stringify({ study: {}, meta: {} }), 'null']) {
    const s = new MemStorage(); s.setItem(FLAG_KEY, '1'); s.setItem(DEMO_DATA_KEY, bad);
    const d = createDemo(makeWin(BASE, s));
    const data = await d.store.load();
    assert.equal(data.meta.demo, true); assert.ok(data.study.semesters.length > 0);
  }
});

test('nút "Xem dữ liệu mẫu": luôn đi qua ?demo, kể cả khi storage bị chặn', () => {
  for (const blocked of [false, true]) {
    const w = makeWin(BASE, new MemStorage(), { blocked });
    createDemo(w).enterDemo();
    assert.ok(new URL(w.location.href).searchParams.has('demo'));
    assert.equal(reload(w).mode.demo, true);
  }
});

test('đặt lại khi bình thường: xoá dữ liệu đã sửa, vẫn ở chế độ mẫu', async () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo', s);
  const d = createDemo(w);
  const data = await d.store.load(); data.settings.displayName = 'X'; await d.store.save(data);
  d.resetDemo();
  assert.equal(await d.store.save(data).then(r => r.ok), true); // lưu lúc đang tải lại bị bỏ qua
  assert.equal(s.getItem(DEMO_DATA_KEY), null);
  const d2 = reload(w); assert.equal(d2.mode.demo, true);
  assert.equal((await d2.store.load()).settings.displayName, '');
});

test('thoát khi bình thường: gỡ cờ và dữ liệu mẫu, tải lại là chế độ thật', async () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo', s);
  const d = createDemo(w); await d.store.save(await d.store.load());
  assert.equal(d.exitDemo(), true);
  assert.equal(s.getItem(FLAG_KEY), null); assert.equal(s.getItem(DEMO_DATA_KEY), null);
  assert.equal(reload(w).mode.demo, false);
});

test('nhiều tab: mỗi tab một sessionStorage, tab thật không bị bật chế độ mẫu', () => {
  const real = makeWin(BASE, new MemStorage()), demo = makeWin(BASE + '?demo', new MemStorage());
  assert.equal(createDemo(demo).mode.demo, true);
  assert.equal(createDemo(real).mode.demo, false);
});

test('bộ lưu mẫu chỉ dùng hai khoá riêng, không đụng khoá dữ liệu thật', async () => {
  const s = new MemStorage(); const d = createDemo(makeWin(BASE + '?demo', s));
  await d.store.save(await d.store.load());
  assert.deepEqual([...s.m.keys()].sort(), [DEMO_DATA_KEY, FLAG_KEY].sort());
});

/* ---------- PH-02: mất trạng thái demo khi sessionStorage mất sau khi đã vào chế độ mẫu ---------- */
const hasDemo = (w) => new URL(w.location.href).searchParams.has('demo');

test('PH-02 (1): vào ?demo bình thường, sau đó sessionStorage bị chặn rồi tải lại → vẫn là chế độ mẫu', async () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo', s);
  const d = createDemo(w); await d.store.save(await d.store.load());
  assert.ok(hasDemo(w));
  w.blocked = true;
  const d2 = reload(w);
  assert.equal(d2.mode.demo, true); assert.equal(d2.usingMemory, true);
  assert.equal((await d2.store.load()).meta.demo, true);
});

test('PH-02 (2): vào ?demo bình thường, sessionStorage bị xoá rồi tải lại → vẫn là chế độ mẫu', async () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo', s);
  const d = createDemo(w); await d.store.save(await d.store.load());
  s.m.clear();
  const d2 = reload(w);
  assert.equal(d2.mode.demo, true);
  assert.equal(s.getItem(FLAG_KEY), '1', 'cờ được ghi lại');
  assert.equal((await d2.store.load()).meta.demo, true);
});

test('PH-02 (3): đặt lại, sau đó sessionStorage bị chặn rồi tải lại → vẫn là chế độ mẫu, dữ liệu mới', async () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo', s);
  const d = createDemo(w);
  const data = await d.store.load(); data.settings.displayName = 'Cũ'; await d.store.save(data);
  d.resetDemo();
  const d2 = reload(w);
  assert.equal(d2.mode.demo, true); assert.ok(hasDemo(w));
  assert.equal(new URL(w.location.href).searchParams.get('demo'), '', 'đặt lại xong URL về ?demo, không lặp lại đặt lại');
  assert.equal((await d2.store.load()).settings.displayName, '');
  w.blocked = true;
  const d3 = reload(w);
  assert.equal(d3.mode.demo, true);
  assert.equal((await d3.store.load()).settings.displayName, '', 'không khôi phục dữ liệu mẫu cũ');
});

test('PH-02: storage bị chặn/xoá giữa chừng (không tải lại) thì vẫn lưu được, không ném lỗi', async () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo', s);
  const d = createDemo(w);
  const data = await d.store.load(); data.settings.displayName = 'Giữa chừng';
  w.blocked = true;
  assert.deepEqual(await d.store.save(data), { ok: true });
  assert.equal((await d.store.load()).settings.displayName, 'Giữa chừng');
  w.blocked = false; s.m.clear();
  assert.deepEqual(await d.store.save(data), { ok: true });
});

test('PH-02: chỉ có cờ (ai đó tự xoá ?demo khỏi URL) → vẫn là mẫu và URL được thêm lại ?demo', () => {
  const s = new MemStorage(); s.setItem(FLAG_KEY, '1'); const w = makeWin(BASE, s);
  assert.equal(createDemo(w).mode.demo, true);
  assert.ok(hasDemo(w));
});

test('PH-02: đặt lại nhiều lần và tải lại nhiều lần vẫn giữ ?demo; chỉ thoát mới bỏ', async () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?x=1&demo', s);
  for (let i = 0; i < 3; i++) { createDemo(w).resetDemo(); assert.equal(reload(w).mode.demo, true); assert.ok(hasDemo(w)); }
  assert.equal(new URL(w.location.href).searchParams.get('x'), '1', 'giữ tham số khác');
  assert.equal(reload(w).exitDemo(), true);
  assert.equal(hasDemo(w), false);
  assert.equal(new URL(w.location.href).searchParams.get('x'), '1');
  assert.equal(reload(w).mode.demo, false);
});

test('PH-02: thoát khi storage bị chặn vẫn thoát được, sau đó là chế độ thật', () => {
  const s = new MemStorage(); const w = makeWin(BASE + '?demo', s);
  const d = createDemo(w); w.blocked = true;
  assert.equal(d.exitDemo(), true);
  assert.equal(hasDemo(w), false);
  w.blocked = false; s.m.clear();
  assert.equal(reload(w).mode.demo, false);
});
