import { effectiveTotal, isExcluded, sortSemesters, processScore, minFinal } from './grading.js';

export function togglePaid(update, item) {
  update((d) => {
    if (d.money.paid[item.key]) delete d.money.paid[item.key];
    else d.money.paid[item.key] = { at: new Date().toISOString(), amount: item.amount };
    return d;
  });
}

/** Học kỳ "hiện tại": học kỳ mới nhất còn môn chưa có điểm tổng kết, nếu không thì học kỳ chính mới nhất. */
export function currentSemester(study) {
  const main = sortSemesters(study.semesters).filter((s) => s.kind === 'main' || !s.kind);
  const open = main.filter((s) => s.courses.some((c) => !isExcluded(c) && effectiveTotal(c) === null));
  return open[open.length - 1] || main[main.length - 1] || null;
}

/** Điểm cuối kỳ cần cho 1 môn đang học để đạt điểm chữ (mặc định A). */
export function needForCourse(c, minTotal = 8.5) {
  const w = c.weight ?? 40, p = processScore(c);
  if (w > 0 && p === null) return { text: 'chưa có giữa kỳ', value: null };
  const v = minFinal(w > 0 ? p : null, w, minTotal);
  return v === null ? { text: 'không thể', value: null } : { text: v.toFixed(1), value: v };
}

export const lastOil = (vehicle) => [...(vehicle.oilLogs || [])].filter((l) => l.km).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.km - a.km)[0] || null;
