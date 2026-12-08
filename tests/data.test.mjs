import test from 'node:test';
import assert from 'node:assert/strict';
import { migrateV6, importFile, emptyData, normalize } from '../src/lib/data.js';
import { monthItems, loanStatus, rentBill, parseNum, upcoming } from '../src/lib/money.js';

const v6 = {
  version: 6,
  utilitySettings: { rent: 2000000, electricPrice: 4000, waterPrice: 12000 },
  utilityReadings: [{ id: 'a', month: 9, year: 2026, electricOld: 500, electricNew: 560, waterOld: 96, waterNew: 100, rent: 2000000, electricPrice: 4000, waterPrice: 12000 }],
  debtTrackers: [{ id: 't1', name: 'Trả góp A', type: 'loan', totalDebt: 2400000 }],
  fixedExpenses: [{ id: 'f1', name: 'Internet', amount: 200000, active: true }],
  debtPayments: [
    { id: 'p1', name: 'Trả góp A', amount: 400000, type: 'loan', trackerId: 't1', tracker: 'Trả góp A', year: 2026, month: 9, paid: true },
    { id: 'p2', name: 'Trả góp A', amount: 400000, type: 'loan', trackerId: 't1', tracker: 'Trả góp A', year: 2026, month: 10, paid: true },
    { id: 'p3', name: 'Internet', amount: 200000, type: 'fixed', fixedId: 'f1', year: 2026, month: 10, paid: true },
    { id: 'p4', name: 'Mua sách', amount: 80000, type: 'regular', tracker: '', trackerId: '', year: 2026, month: 10, paid: false }
  ],
  maintenance: [{ id: 'm1', category: 'oil', date: '2026-09-20', activity: 'Thay nhớt', odometer: 2000, cost: 120000, location: 'Tiệm', notes: '' }, { id: 'm2', category: 'repair', date: '2026-10-02', activity: 'Thay má phanh', odometer: 2600, cost: 150000, location: 'Honda', notes: '' }],
  battery: { deviceName: 'Điện thoại mẫu', replacementDate: '2026-03-01', designCapacity: '4000', fullChargeCapacity: '3800', cycleCount: '150' },
  semesters: [], forecasts: []
};

test('chuyển backup app cũ (v6) sang dữ liệu mới', () => {
  const { data, message } = importFile(v6, emptyData());
  assert.match(message, /khoản vay/);
  const l = data.money.loans[0];
  assert.equal(l.installment, 400000); assert.equal(l.periods, 6); assert.equal(l.startMonth, '2026-09');
  assert.equal(loanStatus(data, l).paidCount, 2);
  assert.equal(data.money.fixed[0].name, 'Internet');
  assert.equal(data.money.extras[0].name, 'Mua sách');
  assert.equal(data.rent.readings[0].month, '2026-09');
  assert.equal(data.vehicle.oilLogs[0].km, 2000);
  assert.equal(data.vehicle.repairs[0].title, 'Thay má phanh');
  assert.equal(data.devices[0].battery.cycleCount, '150');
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
  d.money.loans.push({ id: 'l', name: 'Trả góp B', installment: 400000, periods: 6, dueDay: 3, startMonth: '2026-09' });
  d.money.subscriptions.push({ id: 's', name: 'Lưu trữ đám mây', price: 20000, cycle: 'month', anchorDate: '2026-06-12', active: true });
  d.money.subscriptions.push({ id: 'y', name: 'Domain', price: 300000, cycle: 'year', anchorDate: '2025-12-31', active: true });
  d.rent = { ...d.rent, roomPrice: 2000000, elecPrice: 4000, waterPrice: 12000, dueDay: 5, billOffset: 1, readings: [{ id: 'r', month: '2026-11', elecOld: 600, elecNew: 668, waterOld: 101, waterNew: 106, roomPrice: 2000000, elecPrice: 4000, waterPrice: 12000, extras: [] }] };
  const dec = monthItems(d, '2026-12');
  assert.deepEqual(dec.map((i) => [i.date, i.name]), [['2026-12-03', 'Trả góp B'], ['2026-12-05', 'Tiền trọ tháng 11/2026'], ['2026-12-12', 'Lưu trữ đám mây'], ['2026-12-31', 'Domain']]);
  assert.equal(dec[1].amount, 2000000 + 68 * 4000 + 5 * 12000);
  assert.equal(monthItems(d, '2027-03').some((i) => i.name === 'Trả góp B'), false);
  assert.equal(monthItems(d, '2027-02').find((i) => i.name === 'Trả góp B').sub, 'Trả góp kỳ 6/6');
  assert.equal(monthItems(d, '2027-02').find((i) => i.name === 'Trả góp B').date, '2027-02-03');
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

test('khoản vay mỗi kỳ một số tiền khác nhau ', () => {
  const d = normalize(emptyData());
  d.money.loans.push({ id: 't', name: 'Trả góp C', periods: 4, dueDay: 10, startMonth: '2026-12', amounts: [210000, 180000, 180000, 150000], installment: 210000 });
  assert.equal(monthItems(d, '2026-12')[0].amount, 210000);
  assert.equal(monthItems(d, '2027-03')[0].amount, 150000);
  assert.equal(monthItems(d, '2027-03')[0].date, '2027-03-10');
  assert.equal(monthItems(d, '2027-04').length, 0);
  const st = loanStatus(d, d.money.loans[0]);
  assert.equal(st.total, 210000 + 180000 * 2 + 150000);
  d.money.paid['loan:t:2026-12'] = { at: null };
  assert.equal(loanStatus(d, d.money.loans[0]).left, 180000 * 2 + 150000);
  assert.equal(loanStatus(d, d.money.loans[0]).next.amount, 180000);
});
