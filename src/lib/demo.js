// Chế độ dữ liệu mẫu: cho người xem lần đầu thấy app hoạt động thế nào mà không cần đăng nhập.
// Dữ liệu ở đây hoàn toàn giả lập (tên môn, điểm, số tiền đều tự tạo) và chỉ lưu trong sessionStorage
// của tab đang mở: không đọc/ghi dữ liệu thật, không đồng bộ lên Supabase, đóng tab là mất.
import { emptyData, normalize } from './data.js';
import { monthItems } from './money.js';

const FLAG_KEY = 'pthanh-hub-demo-mode';
export const DEMO_DATA_KEY = 'pthanh-hub-demo-data';

const ss = () => { try { return window.sessionStorage; } catch { return null; } };

/** Bật chế độ mẫu nếu URL có ?demo (rồi xoá tham số khỏi thanh địa chỉ) hoặc tab này đang ở chế độ mẫu. */
export function detectDemo() {
  if (typeof window === 'undefined') return false;
  const s = ss(); if (!s) return false;
  try {
    const u = new URL(window.location.href);
    if (u.searchParams.has('demo')) {
      s.setItem(FLAG_KEY, '1');
      u.searchParams.delete('demo');
      window.history.replaceState(null, '', u.pathname + u.search + u.hash);
    }
  } catch { /* bỏ qua */ }
  return s.getItem(FLAG_KEY) === '1';
}
export const IS_DEMO = detectDemo();

// Khi đặt lại / thoát: chặn lần lưu cuối lúc tải lại trang (beforeunload) để dữ liệu mẫu cũ không bị ghi lại.
let closing = false;
export function enterDemo() { ss()?.setItem(FLAG_KEY, '1'); ss()?.removeItem(DEMO_DATA_KEY); window.location.reload(); }
export function exitDemo() { closing = true; ss()?.removeItem(FLAG_KEY); ss()?.removeItem(DEMO_DATA_KEY); window.location.reload(); }
export function resetDemo() { closing = true; ss()?.removeItem(DEMO_DATA_KEY); window.location.reload(); }

/** Bộ lưu trữ cho chế độ mẫu: thay cho localStorage / file data.json của dữ liệu thật. */
export const demoStore = {
  load: async () => {
    try { const raw = JSON.parse(ss()?.getItem(DEMO_DATA_KEY) || 'null'); if (raw?.meta?.demo) return raw; } catch { /* hỏng thì tạo lại */ }
    return makeDemoData();
  },
  save: async (d) => { if (closing) return { ok: true }; try { ss()?.setItem(DEMO_DATA_KEY, JSON.stringify({ ...d, meta: { ...(d.meta || {}), demo: true } })); return { ok: true }; } catch { return { ok: false }; } }
};

/* ---------------- tạo dữ liệu mẫu ---------------- */

// Số ngẫu nhiên có hạt giống cố định: lần nào tạo cũng ra cùng bộ điểm.
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const r1 = (x) => Math.round(x * 10) / 10;
const pad = (n) => String(n).padStart(2, '0');
const ymOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const dayISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// Chương trình học mẫu (150 tín chỉ): [học kỳ, tên môn, tín chỉ]. Tên môn chung chung, mã môn tự đặt.
const PROGRAM = [
  [1, 'Nhập môn lập trình', 3], [1, 'Toán cao cấp', 3], [1, 'Tiếng Anh 1', 3], [1, 'Nhập môn Kỹ thuật phần mềm', 2], [1, 'Kỹ năng mềm', 2], [1, 'Pháp luật đại cương', 2],
  [2, 'Kỹ thuật lập trình', 3], [2, 'Toán rời rạc', 3], [2, 'Tiếng Anh 2', 3], [2, 'Đại số tuyến tính', 3], [2, 'Triết học', 3],
  [3, 'Cấu trúc dữ liệu', 3], [3, 'Lập trình hướng đối tượng', 3], [3, 'Cơ sở dữ liệu', 3], [3, 'Xác suất thống kê', 3], [3, 'Kinh tế chính trị', 2],
  [4, 'Giải thuật', 3], [4, 'Mạng máy tính', 3], [4, 'Hệ điều hành', 3], [4, 'Phân tích thiết kế hệ thống', 3], [4, 'Chủ nghĩa xã hội khoa học', 2],
  [5, 'Lập trình web', 3], [5, 'Công nghệ phần mềm', 3], [5, 'Hệ quản trị cơ sở dữ liệu', 3], [5, 'Kiến trúc máy tính', 3], [5, 'Lịch sử Đảng', 2], [5, 'Đồ án 1', 2],
  [6, 'Lập trình di động', 3], [6, 'Kiểm thử phần mềm', 3], [6, 'Lập trình web nâng cao', 3], [6, 'Tư tưởng Hồ Chí Minh', 2], [6, 'An toàn thông tin', 3], [6, 'Đồ án 2', 2],
  [7, 'Bảo trì phần mềm', 3], [7, 'Quản lý dự án phần mềm', 3], [7, 'Điện toán đám mây', 3], [7, 'Đồ án 3', 2], [7, 'Đồ họa máy tính', 3],
  [8, 'Phát triển ứng dụng IoT', 3], [8, 'Thiết kế giao diện người dùng', 2], [8, 'DevOps cơ bản', 3], [8, 'Đồ án 4', 2], [8, 'Kiến trúc phần mềm', 3],
  [8, 'Học máy ứng dụng', 3], [8, 'Khởi nghiệp', 2], [8, 'Tiếng Anh chuyên ngành', 3], [8, 'Hệ thống phân tán', 3], [8, 'Chuyên đề công nghệ mới', 3], [8, 'Phát triển ứng dụng doanh nghiệp', 3]
];
const ELECTIVE_7 = [['Blockchain căn bản', 3], ['Xử lý ảnh', 3], ['Phân tích dữ liệu', 3]]; // chọn 6 tín chỉ
const code = (i) => `MAU${String(101 + i)}`;

/**
 * Tạo bộ dữ liệu mẫu đầy đủ 5 phần. Ngày tháng tính theo `now` để lúc nào mở cũng có
 * "khoản sắp tới", "thay nhớt gần nhất"… trông như thật.
 */
export function makeDemoData(now = new Date()) {
  const d = normalize(emptyData());
  const rand = rng(20261213);
  const startYear = now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1; // năm học hiện tại
  const year = (k) => `${startYear - 3 + k}-${startYear - 2 + k}`;

  /* --- Học tập --- */
  d.study.profile = { ...d.study.profile, program: 'Kỹ thuật phần mềm (chương trình mẫu)', totalCredits: 150, target: 3.2, hk9Path: 'thuc-tap', studentId: 'SV-MAU-001', className: 'Lớp mẫu' };
  const curriculum = PROGRAM.map(([hk, name, credits], i) => ({ code: code(i), name, credits, hk, type: 'BB', grpNeed: 0, nhom: 0, nhomNeed: null, excluded: false, prereq: '' }));
  ELECTIVE_7.forEach(([name, credits], i) => curriculum.push({ code: `MAUTC${i + 1}`, name, credits, hk: 7, type: 'TC', grpNeed: 6, nhom: 0, nhomNeed: null, excluded: false, prereq: '' }));
  curriculum.push({ code: 'MAUTT1', name: 'Thực tập tốt nghiệp', credits: 10, hk: 9, type: 'TC', grpNeed: 10, nhom: 2, nhomNeed: 10, excluded: false, prereq: '' });
  d.study.curriculum = curriculum;

  const course = (i, sem, tx, final, extra = {}) => ({ id: `demo-${sem}-${i}`, code: code(i), classCode: '', name: PROGRAM[i][1], credits: PROGRAM[i][2], tx: [tx], th: null, tl: null, final, total: null, gp4: null, letter: '', note: '', source: 'manual', excluded: false, weight: /^Đồ án/.test(PROGRAM[i][1]) ? 0 : 40, ...extra });
  const graded = (i, sem, lo = 6.0, hi = 9.2) => course(i, sem, r1(lo + rand() * (hi - lo) + 0.4), r1(lo + rand() * (hi - lo)));
  const terms = [['HK1', 0, 1], ['HK2', 0, 2], ['HK1', 1, 3], ['HK2', 1, 4], ['HK1', 2, 5], ['HK2', 2, 6]];
  const semesters = terms.map(([term, k, hk]) => {
    const id = `demo-${year(k)}-${term}`;
    const courses = PROGRAM.map((p, i) => [p, i]).filter(([p]) => p[0] === hk).map(([, i]) => graded(i, id));
    return { id, year: year(k), term, kind: 'main', courses };
  });
  // Một môn bị F rồi học lại ở học kỳ hè để thấy cách tính "điểm cao nhất".
  const iRoiRac = PROGRAM.findIndex((p) => p[1] === 'Toán rời rạc');
  const hk2 = semesters[1];
  hk2.courses = hk2.courses.map((c) => (c.code === code(iRoiRac) ? { ...c, tx: [5.0], final: 2.5 } : c));
  semesters.splice(2, 0, { id: `demo-${year(0)}-HK3`, year: year(0), term: 'HK3', kind: 'main', courses: [course(iRoiRac, `${year(0)}-HK3`, 7.5, 6.6)] });
  // Môn tự chọn học kỳ 7 (đã học 1 môn, còn thiếu 3 tín chỉ).
  semesters[semesters.length - 1].courses.push({ id: 'demo-tc1', code: 'MAUTC1', classCode: '', name: 'Blockchain căn bản', credits: 3, tx: [8.0], th: null, tl: null, final: 7.6, total: null, gp4: null, letter: '', note: '', source: 'manual', excluded: false, weight: 40 });
  // Học kỳ hiện tại: mới có điểm quá trình, cuối kỳ chưa thi (để thử "cuối kỳ cần bao nhiêu").
  const curId = `demo-${year(3)}-HK1`;
  const cur = PROGRAM.map((p, i) => [p, i]).filter(([p]) => p[0] === 7).map(([p, i]) => course(i, curId, p[1] === 'Đồ án 3' ? null : r1(7 + rand() * 2.2), p[1] === 'Đồ án 3' ? 8.8 : null));
  cur.forEach((c) => { if (c.tx[0] === null) c.tx = []; });
  semesters.push({ id: curId, year: year(3), term: 'HK1', kind: 'main', courses: cur });
  d.study.semesters = semesters;

  /* --- Chi tiêu --- */
  const thisM = new Date(now.getFullYear(), now.getMonth(), 1);
  const ym = (n) => ymOf(addMonths(thisM, n));
  d.money.loans = [
    { id: 'demo-l1', name: 'Trả góp laptop', lender: 'Cửa hàng mẫu', amounts: [], installment: 850000, total: 850000 * 12, periods: 12, dueDay: 10, startMonth: ym(-4), note: 'Dữ liệu mẫu' },
    { id: 'demo-l2', name: 'Mượn bạn', lender: 'Bạn A', amounts: [500000, 500000, 300000], installment: 500000, total: 1300000, periods: 3, dueDay: 25, startMonth: ym(0), note: 'Mỗi kỳ trả số tiền khác nhau' }
  ];
  d.money.fixed = [{ id: 'demo-f1', name: 'Internet', amount: 180000, dueDay: 8, startMonth: ym(-6), endMonth: '', active: true, note: '' }];
  d.money.subscriptions = [
    { id: 'demo-s1', name: 'Nghe nhạc trực tuyến', price: 59000, cycle: 'month', anchorDate: `${ym(-3)}-15`, autoRenew: true, method: 'Thẻ', active: true, note: '' },
    { id: 'demo-s2', name: 'Lưu trữ đám mây', price: 45000, cycle: 'month', anchorDate: `${ym(-8)}-03`, autoRenew: true, method: 'Ví điện tử', active: true, note: '' },
    { id: 'demo-s3', name: 'Tên miền cá nhân', price: 280000, cycle: 'year', anchorDate: `${ym(2)}-20`, autoRenew: false, method: '', active: true, note: '' }
  ];
  d.money.extras = [{ id: 'demo-e1', name: 'Mua giáo trình', amount: 120000, date: dayISO(addDays(now, 4)), note: 'Khoản 1 lần' }];
  const paid = {};
  for (let k = -4; k < 0; k++) { paid[`loan:demo-l1:${ym(k)}`] = { at: null }; paid[`fixed:demo-f1:${ym(k)}`] = { at: null }; paid[`sub:demo-s1:${ym(k)}`] = { at: null }; paid[`sub:demo-s2:${ym(k)}`] = { at: null }; }
  d.money.paid = paid;

  /* --- Nhà trọ --- */
  const rent = { roomPrice: 1800000, elecPrice: 3800, waterPrice: 12000 };
  d.rent = { ...d.rent, ...rent, extras: [{ id: 'demo-x1', name: 'Rác + wifi chung', amount: 60000 }], dueDay: 5, billOffset: 1, readings: [] };
  let e = 820, w = 140;
  for (let k = -3; k <= -1; k++) {
    const eu = 70 + Math.round(rand() * 30), wu = 4 + Math.round(rand() * 2);
    d.rent.readings.push({ id: `demo-r${k}`, month: ym(k), elecOld: e, elecNew: e + eu, waterOld: w, waterNew: w + wu, ...rent, extras: [{ name: 'Rác + wifi chung', amount: 60000 }] });
    e += eu; w += wu;
  }

  /* --- Bảo trì xe --- */
  d.vehicle = { ...d.vehicle, name: 'Xe máy (mẫu)', plate: '', oilMin: 1500, oilMax: 2000, currentKm: 12650, currentKmDate: dayISO(addDays(now, -2)), oilLogs: [
    { id: 'demo-o3', date: dayISO(addDays(now, -24)), km: 11800, oil: '10W-40 · 0.8 L', cost: 110000, place: 'Tiệm mẫu', note: '' },
    { id: 'demo-o2', date: dayISO(addDays(now, -92)), km: 10050, oil: '10W-40 · 0.8 L', cost: 110000, place: 'Tiệm mẫu', note: '' },
    { id: 'demo-o1', date: dayISO(addDays(now, -160)), km: 8300, oil: '10W-30 · 0.8 L', cost: 100000, place: 'Tiệm mẫu', note: '' }
  ], repairs: [
    { id: 'demo-p2', date: dayISO(addDays(now, -40)), km: 11500, category: 'Phanh', title: 'Thay má phanh trước', cost: 160000, place: 'Tiệm mẫu', warrantyUntil: dayISO(addDays(now, 50)), note: '' },
    { id: 'demo-p1', date: dayISO(addDays(now, -130)), km: 9000, category: 'Lốp', title: 'Thay lốp sau', cost: 380000, place: 'Tiệm mẫu', warrantyUntil: '', note: '' }
  ] };

  /* --- Thiết bị & bảo hành --- */
  d.devices = [
    { id: 'demo-d1', name: 'Laptop học tập (mẫu)', kind: 'Laptop', model: 'Mẫu 14"', serial: '', purchaseDate: dayISO(addDays(now, -300)), shop: 'Cửa hàng mẫu', warrantyUntil: dayISO(addDays(now, 430)), note: 'Đang trả góp', battery: null },
    { id: 'demo-d2', name: 'Điện thoại (mẫu)', kind: 'Điện thoại', model: 'Mẫu X', serial: '', purchaseDate: dayISO(addDays(now, -700)), shop: 'Cửa hàng mẫu', warrantyUntil: dayISO(addDays(now, 30)), note: 'Sắp hết bảo hành', battery: { replacementDate: dayISO(addDays(now, -120)), designCapacity: '4000', fullChargeCapacity: '3820', cycleCount: '180' } },
    { id: 'demo-d3', name: 'Tai nghe (mẫu)', kind: 'Phụ kiện', model: '', serial: '', purchaseDate: dayISO(addDays(now, -500)), shop: 'Cửa hàng mẫu', warrantyUntil: dayISO(addDays(now, -135)), note: 'Đã hết bảo hành', battery: null }
  ];

  const today = dayISO(now);
  for (const it of monthItems(d, ym(0))) if (it.date < today) d.money.paid[it.key] = { at: null };

  d.settings = { ...d.settings, displayName: '', notify: false, launchAtStartup: false };
  d.meta = { updatedAt: {}, demo: true };
  return d;
}
