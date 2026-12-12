// Cấu trúc dữ liệu của app (lưu thành 1 file JSON trên máy) + chuyển dữ liệu từ app cũ (bản web v6).
import { uid } from './portal.js';
import { todayISO } from './money.js';

export const DATA_VERSION = 7;
export const emptyData = () => ({
  version: DATA_VERSION,
  settings: { theme: 'dark', displayName: '', notify: true, notifyDaysBefore: 1, runInBackground: true, launchAtStartup: false },
  study: { profile: { program: 'Kỹ thuật phần mềm', totalCredits: 150, target: 3.2, hk9Path: 'thuc-tap', studentId: '', className: '' }, curriculum: [], semesters: [], forecast: { letters: {}, improvements: {} }, lastSync: null },
  money: { loans: [], fixed: [], subscriptions: [], extras: [], paid: {} },
  rent: { roomPrice: 0, elecPrice: 0, waterPrice: 0, extras: [], dueDay: 5, billOffset: 1, readings: [] },
  vehicle: { name: 'Xe máy', plate: '', oilMin: 1500, oilMax: 2000, currentKm: null, currentKmDate: null, oilLogs: [], repairs: [] },
  devices: [],
  meta: { updatedAt: {} }
});

const SECTIONS = ['settings', 'study', 'money', 'rent', 'vehicle', 'devices'];

/** Bảo đảm dữ liệu luôn đủ trường (file cũ thiếu trường mới vẫn mở được). */
export function normalize(raw) {
  const d = emptyData();
  if (!raw || typeof raw !== 'object') return d;
  const out = { ...d, ...raw, version: DATA_VERSION };
  for (const k of ['settings', 'money', 'rent', 'vehicle']) out[k] = { ...d[k], ...(raw[k] || {}) };
  out.study = { ...d.study, ...(raw.study || {}) };
  out.study.profile = { ...d.study.profile, ...(raw.study?.profile || {}) };
  out.study.forecast = { ...d.study.forecast, ...(raw.study?.forecast || {}) };
  out.devices = Array.isArray(raw.devices) ? raw.devices : [];
  out.money.paid = out.money.paid || {};
  out.meta = { ...(raw.meta || {}), updatedAt: { ...(raw.meta?.updatedAt || {}) } };
  return out;
}

export const isV6Backup = (raw) => raw && typeof raw === 'object' && !raw.study && ('debtPayments' in raw || 'utilityReadings' in raw || 'maintenance' in raw || 'semesters' in raw);
const ymOf = (y, m) => `${y}-${String(m).padStart(2, '0')}`;

/** Chuyển backup JSON của app cũ (PThanh Personal Hub v6) sang dữ liệu mới. Không đụng phần Học tập. */
export function migrateV6(raw, base) {
  const d = normalize(base);
  const report = [];
  const us = raw.utilitySettings || {};
  if (raw.utilityReadings?.length || us.rent) {
    d.rent.roomPrice = Number(us.rent) || d.rent.roomPrice;
    d.rent.elecPrice = Number(us.electricPrice) || d.rent.elecPrice;
    d.rent.waterPrice = Number(us.waterPrice) || d.rent.waterPrice;
    const have = new Set(d.rent.readings.map((r) => r.month));
    for (const r of raw.utilityReadings || []) {
      const month = ymOf(r.year, r.month);
      if (have.has(month)) continue;
      d.rent.readings.push({ id: uid(), month, elecOld: r.electricOld, elecNew: r.electricNew, waterOld: r.waterOld, waterNew: r.waterNew, roomPrice: r.rent, elecPrice: r.electricPrice, waterPrice: r.waterPrice, extras: [] });
    }
    report.push(`${raw.utilityReadings?.length || 0} tháng điện nước`);
  }
  const pays = raw.debtPayments || [];
  for (const t of raw.debtTrackers || []) {
    const ps = pays.filter((p) => p.trackerId === t.id || (!p.trackerId && p.tracker === t.name)).sort((a, b) => a.year - b.year || a.month - b.month);
    const counts = {};
    ps.forEach((p) => { counts[p.amount] = (counts[p.amount] || 0) + 1; });
    const inst = Number(Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0]) || Number(t.totalDebt) || 0;
    const start = ps[0] ? ymOf(ps[0].year, ps[0].month) : todayISO().slice(0, 7);
    const periods = inst ? Math.max(ps.length, Math.ceil((Number(t.totalDebt) || inst) / inst)) : 1;
    const id = uid();
    d.money.loans.push({ id, name: t.name, lender: '', total: Number(t.totalDebt) || inst * periods, installment: inst, periods, dueDay: 1, startMonth: start, note: 'Chuyển từ app cũ · hãy kiểm tra ngày đến hạn', needsSetup: true });
    for (const p of ps) if (p.paid) d.money.paid[`loan:${id}:${ymOf(p.year, p.month)}`] = { at: null, amount: p.amount };
  }
  if (raw.debtTrackers?.length) report.push(`${raw.debtTrackers.length} khoản vay`);
  for (const f of raw.fixedExpenses || []) {
    const ps = pays.filter((p) => p.fixedId === f.id).sort((a, b) => a.year - b.year || a.month - b.month);
    const id = uid();
    d.money.fixed.push({ id, name: f.name, amount: Number(f.amount) || 0, dueDay: 1, startMonth: ps[0] ? ymOf(ps[0].year, ps[0].month) : todayISO().slice(0, 7), active: f.active !== false, note: '', needsSetup: true });
    for (const p of ps) if (p.paid) d.money.paid[`fixed:${id}:${ymOf(p.year, p.month)}`] = { at: null, amount: p.amount };
  }
  if (raw.fixedExpenses?.length) report.push(`${raw.fixedExpenses.length} khoản cố định`);
  const regular = pays.filter((p) => (p.type === 'regular' || !p.type) && !p.trackerId && !p.fixedId && !p.tracker);
  for (const p of regular) {
    const id = uid();
    d.money.extras.push({ id, name: p.name, amount: Number(p.amount) || 0, date: `${ymOf(p.year, p.month)}-01`, note: '' });
    if (p.paid) d.money.paid[`extra:${id}`] = { at: null, amount: p.amount };
  }
  if (regular.length) report.push(`${regular.length} khoản phát sinh`);
  for (const l of raw.maintenance || []) {
    const isOil = l.category === 'oil' || /nhớt/i.test(l.activity || '');
    if (isOil) d.vehicle.oilLogs.push({ id: uid(), date: l.date, km: Number(l.odometer) || null, oil: l.activity && !/^thay nhớt$/i.test(l.activity) ? l.activity : '', cost: Number(l.cost) || 0, place: l.location || '', note: l.notes || '' });
    else d.vehicle.repairs.push({ id: uid(), date: l.date, km: Number(l.odometer) || null, category: 'Khác', title: l.activity || '', cost: Number(l.cost) || 0, place: l.location || '', warrantyUntil: '', note: l.notes || '' });
  }
  if (raw.maintenance?.length) report.push(`${raw.maintenance.length} lần bảo trì xe`);
  const b = raw.battery || {};
  if (Object.values(b).some((v) => v)) {
    d.devices.push({ id: uid(), name: b.deviceName || 'Thiết bị của tôi', kind: 'Điện thoại', model: '', serial: '', purchaseDate: '', shop: '', warrantyUntil: '', note: b.notes || '', battery: { replacementDate: b.replacementDate || '', installationStatus: b.installationStatus || '', modelName: b.modelName || '', ctLabel: b.ctLabel || '', ctChip: b.ctChip || '', barcode: b.barcode || '', mfgDate: b.mfgDate || '', designCapacity: b.designCapacity || '', fullChargeCapacity: b.fullChargeCapacity || '', cycleCount: b.cycleCount || '', temperature: b.temperature || '' } });
    report.push('thông tin pin');
  }
  return { data: d, report };
}

/** Nhập file: file v7 chỉ thay các phần có trong file; file app cũ thì gộp phần tiền/nhà trọ/xe/pin. */
export function importFile(raw, current) {
  if (isV6Backup(raw)) {
    const { data, report } = migrateV6(raw, current);
    return { data, message: 'Đã chuyển từ app cũ: ' + (report.join(', ') || 'không có dữ liệu') };
  }
  if (!raw || typeof raw !== 'object' || !SECTIONS.some((k) => k in raw)) throw new Error('File không đúng định dạng của PThanh Hub.');
  const next = { ...current };
  const names = { settings: 'cài đặt', study: 'học tập', money: 'chi tiêu', rent: 'nhà trọ', vehicle: 'xe', devices: 'thiết bị' };
  const got = SECTIONS.filter((k) => k in raw);
  for (const k of got) next[k] = raw[k];
  return { data: normalize(next), message: 'Đã nhập: ' + got.map((k) => names[k]).join(', ') };
}
