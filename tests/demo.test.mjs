import test from 'node:test';
import assert from 'node:assert/strict';
import { makeDemoData, IS_DEMO } from '../src/lib/demo.js';
import { payloadOf } from '../src/lib/cloud.js';
import { computeOfficial, buildRemaining, needAverage } from '../src/lib/grading.js';
import { upcoming, monthItems } from '../src/lib/money.js';

const NOW = new Date('2026-12-13T10:00:00');

test('dữ liệu mẫu có đủ 5 phần và được đánh dấu là mẫu', () => {
  const d = makeDemoData(NOW);
  assert.equal(d.meta.demo, true);
  assert.ok(d.study.semesters.length >= 7 && d.study.curriculum.length > 40);
  assert.ok(d.money.loans.length && d.money.subscriptions.length && d.money.fixed.length);
  assert.equal(d.rent.readings.length, 3);
  assert.ok(d.vehicle.oilLogs.length && d.vehicle.repairs.length);
  assert.ok(d.devices.length >= 2);
  assert.equal(IS_DEMO, false); // chạy ngoài trình duyệt thì không bật chế độ mẫu
});

test('dữ liệu mẫu cố định: tạo 2 lần ra cùng kết quả', () => {
  assert.deepEqual(makeDemoData(NOW), makeDemoData(NOW));
});

test('dữ liệu mẫu đủ để xem GPA, dự đoán và lịch chi tiêu', () => {
  const d = makeDemoData(NOW);
  const o = computeOfficial(d.study), r = buildRemaining(d.study, o);
  assert.equal(o.C0 + r.remCredits, d.study.profile.totalCredits);
  assert.ok(o.gpa4 > 2.8 && o.gpa4 < 3.2, 'GPA mẫu dưới mục tiêu một chút để thấy phần dự đoán');
  assert.ok(o.retakeCredits > 0, 'có môn học lại');
  assert.ok(r.items.some((i) => i.kind === 'dang'), 'có môn đang học');
  assert.ok(needAverage(o, r, 3.2) < 4);
  assert.ok(monthItems(d, '2026-12').length >= 5);
  assert.ok(upcoming(d, 35, '2026-12-13').length > 0);
});

test('không bao giờ gửi dữ liệu mẫu lên mạng', () => {
  assert.throws(() => payloadOf(makeDemoData(NOW)), /mẫu/);
});
