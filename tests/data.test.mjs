import test from 'node:test';
import assert from 'node:assert/strict';
import { migrateV6, importFile, emptyData, normalize } from '../src/lib/data.js';
import { monthItems, loanStatus, rentBill, parseNum, upcoming } from '../src/lib/money.js';

const v6 = {
  version: 6,
  utilitySettings: { rent: 1500000, electricPrice: 3500, waterPrice: 15000 },
  utilityReadings: [{ id: 'a', month: 9, year: 2026, electricOld: 1200, electricNew: 1270, waterOld: 300, waterNew: 305, rent: 1500000, electricPrice: 3500, waterPrice: 15000 }],
  debtTrackers: [{ id: 't1', name: 'SPayLater', type: 'loan', totalDebt: 3672000 }],
  fixedExpenses: [{ id: 'f1', name: 'Internet', amount: 165000, active: true }],
  debtPayments: [
    { id: 'p1', name: 'SPayLater', amount: 612000, type: 'loan', trackerId: 't1', tracker: 'SPayLater', year: 2026, month: 9, paid: true },
    { id: 'p2', name: 'SPayLater', amount: 612000, type: 'loan', trackerId: 't1', tracker: 'SPayLater', year: 2026, month: 10, paid: true },
    { id: 'p3', name: 'Internet', amount: 165000, type: 'fixed', fixedId: 'f1', year: 2026, month: 10, paid: true },
    { id: 'p4', name: 'Mua sách', amount: 90000, type: 'regular', tracker: '', trackerId: '', year: 2026, month: 10, paid: false }
  ],
  maintenance: [{ id: 'm1', category: 'oil', date: '2026-09-20', activity: 'Thay nhớt', odometer: 3400, cost: 120000, location: 'Tiệm', notes: '' }, { id: 'm2', category: 'repair', date: '2026-10-02', activity: 'Thay má phanh', odometer: 4100, cost: 150000, location: 'Honda', notes: '' }],
  battery: { deviceName: 'iPhone 13', replacementDate: '2026-03-01', designCapacity: '3227', fullChargeCapacity: '3150', cycleCount: '210' },
  semesters: [], forecasts: []
};

test('chuyển backup app cũ (v6) sang dữ liệu mới', () => {
  const { data, message } = importFile(v6, emptyData());
  assert.match(message, /khoản vay/);
  const l = data.money.loans[0];
  assert.equal(l.installment, 612000); assert.equal(l.periods, 6); assert.equal(l.startMonth, '2026-09');
  assert.equal(loanStatus(data, l).paidCount, 2);
  assert.equal(data.money.fixed[0].name, 'Internet');
  assert.equal(data.money.extras[0].name, 'Mua sách');
  assert.equal(data.rent.readings[0].month, '2026-09');
  assert.equal(data.vehicle.oilLogs[0].km, 3400);
  assert.equal(data.vehicle.repairs[0].title, 'Thay má phanh');
  assert.equal(data.devices[0].battery.cycleCount, '210');
});

test('file v7 chỉ thay phần có trong file (file dữ liệu ban đầu chỉ có học tập)', () => {
  const cur = normalize({ ...emptyData(), money: { ...emptyData().money, loans: [{ id: 'x', name: 'A', installment: 1, periods: 1, startMonth: '2026-11', dueDay: 3 }] } });
  const { data } = importFile({ version: 7, study: { ...emptyData().study, lastSync: 'x' } }, cur);
  assert.equal(data.money.loans.length, 1);
  assert.equal(data.study.lastSync, 'x');
  assert.throws(() => importFile({ foo: 1 }, cur));
});

test('lịch tháng: trả góp, tiền trọ tháng trước, gói năm', () => {
  const d = normalize(emptyData());
  d.money.loans.push({ id: 'l', name: 'SPL', installment: 612000, periods: 6, dueDay: 3, startMonth: '2026-09' });
  d.money.subscriptions.push({ id: 's', name: 'iCloud', price: 19000, cycle: 'month', anchorDate: '2026-06-12', active: true });
  d.money.subscriptions.push({ id: 'y', name: 'Domain', price: 300000, cycle: 'year', anchorDate: '2025-12-31', active: true });
  d.rent = { ...d.rent, roomPrice: 1500000, elecPrice: 3500, waterPrice: 15000, dueDay: 5, billOffset: 1, readings: [{ id: 'r', month: '2026-11', elecOld: 1332, elecNew: 1400, waterOld: 309, waterNew: 314, roomPrice: 1500000, elecPrice: 3500, waterPrice: 15000, extras: [] }] };
  const dec = monthItems(d, '2026-12');
  assert.deepEqual(dec.map((i) => [i.date, i.name]), [['2026-12-03', 'SPL'], ['2026-12-05', 'Tiền trọ tháng 11/2026'], ['2026-12-12', 'iCloud'], ['2026-12-31', 'Domain']]);
  assert.equal(dec[1].amount, 1500000 + 68 * 3500 + 5 * 15000);
  assert.equal(monthItems(d, '2027-03').some((i) => i.name === 'SPL'), false);
  assert.equal(monthItems(d, '2027-02').find((i) => i.name === 'SPL').sub, 'Trả góp kỳ 6/6');
  assert.equal(monthItems(d, '2027-02').find((i) => i.name === 'SPL').date, '2027-02-03');
  const up = upcoming(d, 35, '2026-11-30');
  assert.equal(up.find((i) => i.date === '2026-12-03').inDays, 3);
  assert.equal(up[0].date, '2026-11-03'); assert.equal(up[0].inDays, -27); // khoản tháng này chưa đóng vẫn hiện
});

test('đọc số kiểu Việt Nam', () => {
  assert.equal(parseNum('1.500.000'), 1500000);
  assert.equal(parseNum('1500000'), 1500000);
  assert.equal(parseNum('8,5'), 8.5);
  assert.equal(parseNum('8.5'), 8.5);
  assert.equal(parseNum(''), null);
  assert.equal(rentBill({ elecOld: 10, elecNew: 20, waterOld: 1, waterNew: 3, elecPrice: 3500, waterPrice: 15000, roomPrice: 100, extras: [{ amount: 5 }] }).total, 100 + 35000 + 30000 + 5);
});

test('khoản vay mỗi kỳ một số tiền khác nhau (SPayLater, TikTok PayLater)', () => {
  const d = normalize(emptyData());
  d.money.loans.push({ id: 't', name: 'TikTok PayLater', periods: 4, dueDay: 10, startMonth: '2026-12', amounts: [198423, 181657, 181657, 153925], installment: 198423 });
  assert.equal(monthItems(d, '2026-12')[0].amount, 198423);
  assert.equal(monthItems(d, '2027-03')[0].amount, 153925);
  assert.equal(monthItems(d, '2027-03')[0].date, '2027-03-10');
  assert.equal(monthItems(d, '2027-04').length, 0);
  const st = loanStatus(d, d.money.loans[0]);
  assert.equal(st.total, 198423 + 181657 * 2 + 153925);
  d.money.paid['loan:t:2026-12'] = { at: null };
  assert.equal(loanStatus(d, d.money.loans[0]).left, 181657 * 2 + 153925);
  assert.equal(loanStatus(d, d.money.loans[0]).next.amount, 181657);
});
