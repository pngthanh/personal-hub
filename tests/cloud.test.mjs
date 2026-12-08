import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeRemote, sectionsToPush, stampMissing, payloadOf, isEmptyData, changedSections } from '../src/lib/cloud.js';
import { emptyData, normalize } from '../src/lib/data.js';

const T1 = '2026-12-09T01:00:00.000Z', T2 = '2026-12-09T02:00:00.000Z';

test('gộp theo từng phần: phần trên mạng mới hơn thì lấy, cũ hơn thì giữ', () => {
  const local = { ...emptyData(), money: { a: 'local' }, study: { s: 'local' }, meta: { updatedAt: { money: T1, study: T2 } } };
  const remote = { money: { a: 'remote' }, study: { s: 'remote' }, meta: { updatedAt: { money: T2, study: T1 } } };
  const { data, changed } = mergeRemote(local, remote);
  assert.deepEqual(changed, ['money']);
  assert.equal(data.money.a, 'remote'); assert.equal(data.study.s, 'local');
  assert.equal(data.meta.updatedAt.money, T2);
  assert.deepEqual(sectionsToPush(local, remote), ['study']);
});

test('cài đặt không bao giờ lên mạng; phần chưa có mốc thì được gắn mốc', () => {
  const d = normalize({ ...emptyData(), settings: { theme: 'light' } });
  const p = payloadOf(stampMissing(d, T1));
  assert.equal('settings' in p, false);
  assert.equal(p.meta.updatedAt.study, T1);
  assert.equal(p.meta.updatedAt.devices, T1);
});

test('nhận biết dữ liệu trống và phần thay đổi', () => {
  assert.equal(isEmptyData(emptyData()), true);
  const d = normalize(emptyData()); d.money.loans.push({ id: 'x' });
  assert.equal(isEmptyData(d), false);
  assert.deepEqual(changedSections(emptyData(), d), ['money']);
  assert.deepEqual(changedSections(d, structuredClone(d)), []);
});

test('mốc sửa luôn mới hơn mốc cũ dù đồng hồ máy khác chạy nhanh', async () => {
  const { bumpStamp } = await import('../src/lib/cloud.js');
  assert.equal(bumpStamp(undefined, T1), T1);
  assert.equal(bumpStamp(T1, T2), T2);
  assert.equal(bumpStamp(T2, T1), '2026-12-09T02:00:00.001Z');
});
