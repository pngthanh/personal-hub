// Tiền, ngày tháng và lịch các khoản phải chi hằng tháng.
export const fmtMoney = (n) => `${Math.round(Number(n) || 0).toLocaleString('vi-VN')} ₫`;
export const fmtNum = (n) => (n === null || n === undefined || n === '' ? '—' : Number(n).toLocaleString('vi-VN'));
/** Đọc số người dùng gõ: "1.500.000", "1500000", "1,5" (thập phân) đều được. */
export function parseNum(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v).trim().replace(/\s|₫|đ|km/gi, '');
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const pad = (n) => String(n).padStart(2, '0');
export const todayISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const monthOf = (iso) => String(iso || '').slice(0, 7);
export const thisMonth = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export function addMonths(ym, k) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + k, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export function monthsBetween(a, b) {
  const [ya, ma] = a.split('-').map(Number), [yb, mb] = b.split('-').map(Number);
  return (yb - ya) * 12 + (mb - ma);
}
export const daysInMonth = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
export const dateInMonth = (ym, day) => `${ym}-${pad(Math.min(Math.max(1, Number(day) || 1), daysInMonth(ym)))}`;
export const fmtDate = (iso) => { if (!iso) return '—'; const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };
export const fmtMonth = (ym) => { const [y, m] = ym.split('-'); return `Tháng ${Number(m)}/${y}`; };
export const WEEKDAYS = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
export const weekdayOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return WEEKDAYS[new Date(y, m - 1, d).getDay()]; };
export function daysUntil(iso, from = todayISO()) {
  const [y1, m1, d1] = from.split('-').map(Number), [y2, m2, d2] = iso.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}
export const relDays = (n) => (n === 0 ? 'hôm nay' : n === 1 ? 'ngày mai' : n > 0 ? `còn ${n} ngày` : `trễ ${-n} ngày`);

/** Tiền trọ của 1 lần ghi chỉ số. */
export function rentBill(r) {
  const eu = Math.max(0, (Number(r.elecNew) || 0) - (Number(r.elecOld) || 0));
  const wu = Math.max(0, (Number(r.waterNew) || 0) - (Number(r.waterOld) || 0));
  const elec = eu * (Number(r.elecPrice) || 0), water = wu * (Number(r.waterPrice) || 0);
  const extras = (r.extras || []).reduce((a, x) => a + (Number(x.amount) || 0), 0);
  return { eu, wu, elec, water, extras, room: Number(r.roomPrice) || 0, total: (Number(r.roomPrice) || 0) + elec + water + extras };
}

/** Số tiền kỳ thứ k (từ 0) của khoản vay: có bảng số tiền riêng từng kỳ thì lấy theo bảng, không thì lấy tiền mỗi kỳ. */
export const isVarying = (l) => Array.isArray(l.amounts) && l.amounts.length > 0;
export const amountAt = (l, k) => (isVarying(l) && l.amounts[k] !== null && l.amounts[k] !== undefined ? Number(l.amounts[k]) || 0 : Number(l.installment) || 0);
export const loanTotal = (l) => (isVarying(l) ? l.amounts.slice(0, Number(l.periods) || l.amounts.length).reduce((a, x) => a + (Number(x) || 0), 0) : Number(l.total) || (Number(l.installment) || 0) * (Number(l.periods) || 1));

/** Tất cả khoản phải chi trong tháng ym (YYYY-MM), xếp theo ngày. */
export function monthItems(data, ym) {
  const m = data.money || {}, paid = m.paid || {}, out = [];
  for (const l of m.loans || []) {
    if (!l.startMonth || l.archived) continue;
    const k = monthsBetween(l.startMonth, ym), n = Number(l.periods) || 1;
    if (k < 0 || k >= n) continue;
    const key = `loan:${l.id}:${ym}`;
    out.push({ key, kind: 'loan', kindLabel: 'Khoản vay', ref: l.id, name: l.name, sub: n > 1 ? `Trả góp kỳ ${k + 1}/${n}` + (l.lender ? ` · ${l.lender}` : '') : 'Trả 1 lần' + (l.lender ? ` · ${l.lender}` : ''), date: dateInMonth(ym, l.dueDay), amount: amountAt(l, k) });
  }
  for (const f of m.fixed || []) {
    if (f.active === false || (f.startMonth && ym < f.startMonth) || (f.endMonth && ym > f.endMonth)) continue;
    out.push({ key: `fixed:${f.id}:${ym}`, kind: 'fixed', kindLabel: 'Cố định', ref: f.id, name: f.name, sub: `Hằng tháng ngày ${f.dueDay || 1}` + (f.note ? ` · ${f.note}` : ''), date: dateInMonth(ym, f.dueDay), amount: Number(f.amount) || 0 });
  }
  for (const s of m.subscriptions || []) {
    if (s.active === false || !s.anchorDate) continue;
    const am = monthOf(s.anchorDate), day = Number(s.anchorDate.slice(8, 10));
    if (ym < am) continue;
    if (s.cycle === 'year' && ym.slice(5) !== am.slice(5)) continue;
    out.push({ key: `sub:${s.id}:${ym}`, kind: 'sub', kindLabel: 'Gia hạn', ref: s.id, name: s.name, sub: (s.autoRenew ? 'Tự gia hạn' : 'Gia hạn thủ công') + (s.cycle === 'year' ? ' · hằng năm' : ' · hằng tháng') + (s.method ? ` · ${s.method}` : ''), date: dateInMonth(ym, day), amount: Number(s.price) || 0 });
  }
  const r = data.rent || {};
  if ((Number(r.roomPrice) || 0) > 0 || (r.readings || []).length) {
    const usage = addMonths(ym, -(r.billOffset ?? 1));
    const reading = (r.readings || []).find((x) => x.month === usage);
    const [uy, um] = usage.split('-');
    const bill = reading ? rentBill(reading) : null;
    const est = (Number(r.roomPrice) || 0) + (r.extras || []).reduce((a, x) => a + (Number(x.amount) || 0), 0);
    out.push({ key: `rent:${usage}`, kind: 'rent', kindLabel: 'Nhà trọ', name: `Tiền trọ tháng ${Number(um)}/${uy}`, sub: bill ? `Phòng + điện ${bill.eu} số + nước ${bill.wu} khối` : 'Chưa ghi điện nước · đang tính tiền phòng', date: dateInMonth(ym, r.dueDay || 5), amount: bill ? bill.total : est, estimated: !bill });
  }
  for (const e of m.extras || []) if (monthOf(e.date) === ym) out.push({ key: `extra:${e.id}`, kind: 'extra', kindLabel: 'Phát sinh', ref: e.id, name: e.name, sub: e.note || 'Khoản 1 lần', date: e.date, amount: Number(e.amount) || 0 });
  for (const it of out) { it.paid = !!paid[it.key]; it.paidAt = paid[it.key]?.at || null; }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

/** Các khoản chưa đóng: còn lại của tháng này + tháng sau, trong `days` ngày tới. */
export function upcoming(data, days = 35, today = todayISO()) {
  const ym = monthOf(today);
  const items = [...monthItems(data, ym), ...monthItems(data, addMonths(ym, 1))];
  return items.filter((i) => !i.paid && daysUntil(i.date, today) <= days).map((i) => ({ ...i, inDays: daysUntil(i.date, today) }));
}

export function loanStatus(data, l) {
  const n = Number(l.periods) || 1, paid = data.money?.paid || {};
  const rows = [];
  for (let k = 0; k < n; k++) {
    const ym = addMonths(l.startMonth, k), key = `loan:${l.id}:${ym}`;
    rows.push({ k: k + 1, ym, key, date: dateInMonth(ym, l.dueDay), amount: amountAt(l, k), paid: !!paid[key] });
  }
  const paidCount = rows.filter((r) => r.paid).length;
  const paidSum = rows.filter((r) => r.paid).reduce((a, r) => a + r.amount, 0);
  const total = isVarying(l) ? rows.reduce((a, r) => a + r.amount, 0) : Number(l.total) || rows.reduce((a, r) => a + r.amount, 0);
  return { rows, paidCount, n, paidSum, total, left: Math.max(0, total - paidSum), next: rows.find((r) => !r.paid) || null };
}
