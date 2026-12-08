// Dữ liệu mẫu CHỈ để chụp màn hình kiểm tra giao diện (không giao cho người dùng).
import { readFileSync, writeFileSync } from 'node:fs';
import { emptyData, normalize } from '../src/lib/data.js';
const seed = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const d = normalize({ ...emptyData(), study: seed.study });
d.money.loans.push({ id: 'l1', name: 'SPayLater', lender: 'Shopee', total: 3672000, installment: 612000, periods: 6, dueDay: 3, startMonth: '2026-09', note: '' });
d.money.loans.push({ id: 'l2', name: 'Vay bạn', lender: 'Minh', total: 1600000, installment: 400000, periods: 4, dueDay: 15, startMonth: '2026-11', note: '' });
d.money.subscriptions.push({ id: 's1', name: 'iCloud+ 50 GB', price: 19000, cycle: 'month', anchorDate: '2026-06-12', autoRenew: true, method: 'Visa', active: true });
d.money.subscriptions.push({ id: 's2', name: 'eSIM', price: 100000, cycle: 'month', anchorDate: '2026-08-20', autoRenew: false, method: '', active: true });
d.money.paid['loan:l1:2026-09'] = { at: null }; d.money.paid['loan:l1:2026-10'] = { at: null }; d.money.paid['loan:l1:2026-11'] = { at: null };
d.rent = { ...d.rent, roomPrice: 1500000, elecPrice: 3500, waterPrice: 15000, dueDay: 5, billOffset: 1, extras: [{ id: 'x1', name: 'Wifi + rác', amount: 50000 }], readings: [{ id: 'r9', month: '2026-09', elecOld: 1200, elecNew: 1270, waterOld: 300, waterNew: 305, roomPrice: 1500000, elecPrice: 3500, waterPrice: 15000, extras: [{ name: 'Wifi + rác', amount: 50000 }] }, { id: 'r10', month: '2026-10', elecOld: 1270, elecNew: 1332, waterOld: 305, waterNew: 309, roomPrice: 1500000, elecPrice: 3500, waterPrice: 15000, extras: [{ name: 'Wifi + rác', amount: 50000 }] }] };
d.vehicle.oilLogs.push({ id: 'o1', date: '2026-11-25', km: 5000, oil: '10W-40 · 0.8 L', cost: 120000, place: 'Tiệm gần nhà trọ', note: '' }, { id: 'o2', date: '2026-09-20', km: 3400, oil: '10W-40 · 0.8 L', cost: 120000, place: 'Tiệm gần nhà trọ', note: '' });
d.vehicle.currentKm = 5000;
d.vehicle.repairs.push({ id: 'p1', date: '2026-10-02', km: 4100, category: 'Phanh', title: 'Thay má phanh trước', cost: 150000, place: 'Honda', warrantyUntil: '2027-01-02', note: '' });
d.devices.push({ id: 'd1', name: 'iPhone 13', kind: 'Điện thoại', model: 'A2633', serial: '', purchaseDate: '2024-05-10', shop: 'TGDĐ', warrantyUntil: '2027-03-01', note: 'Thay pin chính hãng', battery: { replacementDate: '2026-03-01', designCapacity: '3227', fullChargeCapacity: '3150', cycleCount: '210' } });
writeFileSync(process.argv[3], JSON.stringify(d));
console.log('sample ok');
