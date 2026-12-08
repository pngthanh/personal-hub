import test from 'node:test';
import assert from 'node:assert/strict';
import { computeOfficial, buildRemaining, project, needAverage, computeTotal, minFinal, inferWeight, processScore, effectiveTotal, sortSemesters, fmtGpa, letterOf } from '../src/lib/grading.js';

test('làm tròn: 0.5×8.7 + 0.5×6.0 = 7.35 → 7.4', () => {
  assert.equal(computeTotal(8.7, 6.0, 50), 7.4);
  assert.equal(computeTotal(5.9, 6.2, 40), 6.1);
  assert.equal(inferWeight(9.3, 5.5, 7.4), 50);
});

test('điểm cuối kỳ tối thiểu', () => {
  assert.equal(minFinal(9.1, 40, 8.5), 8.1);
  assert.equal(minFinal(9.1, 40, 8.0), 7.2);
  assert.equal(minFinal(8.3, 40, 8.5), 8.6);
  assert.equal(minFinal(7.9, 40, 8.5), 8.9);
  assert.equal(minFinal(7.9, 40, 9.5), null);
  assert.equal(minFinal(null, 0, 8.5), 8.5);
});
