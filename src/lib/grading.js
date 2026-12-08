// Lõi tính điểm theo quy chế CTUET (đã đối chiếu với cổng sinh viên).
// - Điểm học phần = tổng (điểm thành phần × trọng số), làm tròn 1 chữ số thập phân (làm tròn lên từ .05).
// - Quy đổi: A+ ≥9.5 (4.0), A ≥8.5 (3.8), B+ ≥8.0 (3.5), B ≥7.0 (3.0), C+ ≥6.5 (2.5), C ≥5.5 (2.0), D+ ≥5.0 (1.5), D ≥4.0 (1.0), F <4.0 (0).
// - GPA học kỳ: tính cả môn F. GPA tích lũy: chỉ môn đạt, lấy lần cao nhất. Không tính GDTC, GDQP-AN, Sinh hoạt lớp.

export const SCALE = [
  { letter: 'A+', min: 95, gp: 4.0 },
  { letter: 'A', min: 85, gp: 3.8 },
  { letter: 'B+', min: 80, gp: 3.5 },
  { letter: 'B', min: 70, gp: 3.0 },
  { letter: 'C+', min: 65, gp: 2.5 },
  { letter: 'C', min: 55, gp: 2.0 },
  { letter: 'D+', min: 50, gp: 1.5 },
  { letter: 'D', min: 40, gp: 1.0 },
  { letter: 'F', min: 0, gp: 0 }
];
export const LETTERS = SCALE.map((s) => s.letter);
export const GP = Object.fromEntries(SCALE.map((s) => [s.letter, s.gp]));
export const RANKS = [
  { name: 'Xuất sắc', min: 3.6 },
  { name: 'Giỏi', min: 3.2 },
  { name: 'Khá', min: 2.5 },
  { name: 'Trung bình', min: 2.0 },
  { name: 'Yếu', min: 1.0 },
  { name: 'Kém', min: 0 }
];
export const TERM_ORDER = { HK1: 1, HK2: 2, HK3: 3 };

const isNum = (v) => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v));
export const num = (v) => (isNum(v) ? Number(v) : null);
const tenths = (x) => Math.round(Number(x) * 10);

export const rankOf = (gpa) => RANKS.find((r) => gpa >= r.min - 1e-9)?.name ?? 'Kém';
export function letterOf(total) {
  if (!isNum(total)) return '';
  const t = tenths(total);
  return SCALE.find((s) => t >= s.min).letter;
}
export const gpOf = (total) => (isNum(total) ? GP[letterOf(total)] : null);

/** Điểm quá trình = trung bình các cột thường xuyên, thực hành, tiểu luận (cột nào có thì tính). */
export function processScore(c) {
  const parts = [];
  const tx = (c.tx || []).filter(isNum).map(Number);
  if (tx.length) parts.push(tx.reduce((a, b) => a + b, 0) / tx.length);
  if (isNum(c.th)) parts.push(Number(c.th));
  if (isNum(c.tl)) parts.push(Number(c.tl));
  return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : null;
}

/** Điểm tổng kết từ điểm quá trình, điểm cuối kỳ và trọng số quá trình (%), làm tròn như trường. */
export function computeTotal(process, final, wProcess) {
  if (!isNum(final)) return null;
  const w = isNum(wProcess) ? Number(wProcess) : 40;
  if (w <= 0 || !isNum(process)) return tenths(final) / 10;
  const thousandths = Math.round(Number(process) * 10 * w) + tenths(final) * (100 - w);
  return Math.floor((thousandths + 50) / 100) / 10;
}

/** Tìm trọng số quá trình khớp với điểm tổng kết chính thức (để hiển thị đúng cách trường tính). */
export function inferWeight(process, final, total) {
  if (!isNum(final) || !isNum(total)) return null;
  if (!isNum(process)) return 0;
  for (const w of [40, 50, 30, 60, 20, 70, 0]) if (computeTotal(process, final, w) === tenths(total) / 10) return w;
  return null;
}

/** Điểm cuối kỳ tối thiểu để điểm tổng kết đạt mốc (min theo thang 10, vd 8.5). null = không thể. */
export function minFinal(process, wProcess, minTotal) {
  const target = Math.round(minTotal * 10);
  for (let f = 0; f <= 100; f++) {
    const t = computeTotal(process, f / 10, wProcess);
    if (t !== null && tenths(t) >= target) return f / 10;
  }
  return null;
}

export const isExcludedName = (name = '') => /^\s*(GDQP|Giáo dục quốc phòng|Giáo dục thể chất|Sinh hoạt lớp)/i.test(name) || /\*\s*$/.test(name);
export const normName = (s = '') => s.toLowerCase().normalize('NFC').replace(/\s*\*\s*$/, '').replace(/\s+/g, ' ').trim();

/** Điểm tổng kết có hiệu lực của 1 môn: điểm chính thức (cổng) hoặc tự tính từ thành phần (nhập tay). */
export function effectiveTotal(c) {
  if (isNum(c.total)) return Number(c.total);
  if (!isNum(c.final)) return null;
  return computeTotal(processScore(c), c.final, c.weight ?? 40);
}
export function courseGp(c) {
  const t = effectiveTotal(c);
  if (t === null) return null;
  return isNum(c.gp4) && isNum(c.total) ? Number(c.gp4) : gpOf(t);
}
export const isExcluded = (c) => !!c.excluded || isExcludedName(c.name) || /^SHL/i.test(c.code || '');

export function semesterSortKey(s) {
  const y = Number(String(s.year || '').slice(0, 4)) || 0;
  const k = s.kind && s.kind !== 'main' ? 9 : TERM_ORDER[s.term] || 5;
  return y * 10 + k;
}
export const sortSemesters = (sems) => [...(sems || [])].sort((a, b) => semesterSortKey(a) - semesterSortKey(b));
export const semesterName = (s) => (s.kind === 'gdqp' ? 'Giáo dục quốc phòng' : s.kind === 'phu' ? 'Học kỳ phụ' : `Học kỳ ${String(s.term || '').replace('HK', '')}`) + (s.year ? ` · ${s.year.replace('-', '–')}` : '');

const courseKey = (c) => c.code || 'n:' + normName(c.name);

/** Tính GPA chính thức: theo học kỳ và tích lũy. */
export function computeOfficial(study) {
  const sems = sortSemesters(study.semesters);
  const best = new Map();
  const failed = new Map();
  const semStats = [];
  for (const s of sems) {
    let reg = 0, pass = 0, s4 = 0, s10 = 0;
    for (const c of s.courses || []) {
      if (isExcluded(c)) continue;
      const t = effectiveTotal(c);
      if (t === null) continue;
      const cr = Number(c.credits) || 0, gp = courseGp(c);
      reg += cr; s4 += gp * cr; s10 += t * cr;
      if (t >= 4) pass += cr; else failed.set(courseKey(c), { ...c, cr });
      const k = courseKey(c), prev = best.get(k);
      if (!prev || t > prev.total) best.set(k, { code: c.code, name: c.name, credits: cr, total: t, gp, letter: letterOf(t), semId: s.id });
    }
    let cc = 0, c4 = 0, c10 = 0;
    for (const b of best.values()) if (b.total >= 4) { cc += b.credits; c4 += b.gp * b.credits; c10 += b.total * b.credits; }
    semStats.push({ id: s.id, registered: reg, passed: pass, gpa4: reg ? s4 / reg : null, gpa10: reg ? s10 / reg : null, cumCredits: cc, cumGpa4: cc ? c4 / cc : null, cumGpa10: cc ? c10 / cc : null });
  }
  let C0 = 0, S0 = 0, S10 = 0;
  const passed = [];
  for (const b of best.values()) if (b.total >= 4) { C0 += b.credits; S0 += b.gp * b.credits; S10 += b.total * b.credits; passed.push(b); }
  const stillFailed = [...failed.entries()].filter(([k]) => !(best.get(k)?.total >= 4)).map(([, c]) => c);
  const retakeKeys = new Set(failed.keys());
  const retakeCredits = [...retakeKeys].reduce((a, k) => a + (best.get(k)?.credits ?? failed.get(k).cr), 0);
  const dist = {};
  for (const b of passed) dist[b.letter] = (dist[b.letter] || 0) + 1;
  return { C0, S0, gpa4: C0 ? S0 / C0 : 0, gpa10: C0 ? S10 / C0 : 0, rank: rankOf(C0 ? S0 / C0 : 0), best, passed, stillFailed, retakeCredits, semStats, dist };
}

/** Danh sách môn còn lại để dự đoán: đang học + bắt buộc chưa học/học lại + nhóm tự chọn còn thiếu + học kỳ 9. */
export function buildRemaining(study, official = computeOfficial(study)) {
  const passedKeys = new Set(official.passed.map((b) => b.code || 'n:' + normName(b.name)));
  const passedNames = new Set(official.passed.map((b) => normName(b.name)));
  const isPassed = (cur) => passedKeys.has(cur.code) || passedNames.has(normName(cur.name));
  const items = [];
  const inProgress = new Set();
  for (const s of sortSemesters(study.semesters)) {
    for (const c of s.courses || []) {
      if (isExcluded(c) || effectiveTotal(c) !== null) continue;
      if (passedKeys.has(c.code) || passedNames.has(normName(c.name))) continue;
      const k = courseKey(c);
      if (inProgress.has(k)) continue;
      inProgress.add(k); if (c.code) inProgress.add(c.code); inProgress.add('n:' + normName(c.name));
      items.push({ key: 'c:' + k, kind: 'dang', code: c.code, name: c.name, credits: Number(c.credits) || 0, process: processScore(c), weight: c.weight ?? (processScore(c) === null && /đồ án|khóa luận|thực tập/i.test(c.name) ? 0 : 40), semId: s.id, courseId: c.id });
    }
  }
  const inProg = (cur) => inProgress.has(cur.code) || inProgress.has('n:' + normName(cur.name));
  const failedKeys = new Set(official.stillFailed.map((c) => courseKey(c)).concat(official.stillFailed.map((c) => 'n:' + normName(c.name))));
  const cur = (study.curriculum || []).filter((c) => !isExcludedName(c.name) && Number(c.credits) > 0);
  for (const c of cur.filter((c) => c.type === 'BB')) {
    if (isPassed(c) || inProg(c)) continue;
    const lai = failedKeys.has(c.code) || failedKeys.has('n:' + normName(c.name));
    items.push({ key: 'c:' + c.code, kind: lai ? 'lai' : 'chua', code: c.code, name: c.name, credits: Number(c.credits), hk: c.hk });
  }
  const groups = new Map();
  for (const c of cur.filter((c) => c.type === 'TC' && !c.nhom)) {
    const g = groups.get(c.hk) || { hk: c.hk, need: Number(c.grpNeed) || 0, have: 0, options: [] };
    if (isPassed(c) || inProg(c)) g.have += Number(c.credits); else g.options.push(c.name);
    groups.set(c.hk, g);
  }
  for (const g of groups.values()) {
    const left = g.need - g.have;
    if (left > 0) items.push({ key: 'tc:' + g.hk, kind: 'tc', name: `Tự chọn học kỳ ${g.hk}`, sub: g.options.join(' · '), credits: left, hk: g.hk });
  }
  const pathGroup = { 'hoc-mon': 1, 'thuc-tap': 2, 'khoa-luan': 3 }[study.profile?.hk9Path || 'thuc-tap'];
  const choice = cur.filter((c) => c.type === 'TC' && Number(c.nhom) === pathGroup);
  if (choice.length) {
    const need = Number(choice[0].nhomNeed || choice[0].grpNeed) || 0;
    const have = choice.filter((c) => isPassed(c) || inProg(c)).reduce((a, c) => a + Number(c.credits), 0);
    let left = need - have;
    for (const c of choice) {
      if (left <= 0) break;
      if (isPassed(c) || inProg(c)) continue;
      items.push({ key: 'c:' + c.code, kind: 'tn', code: c.code, name: c.name, credits: Math.min(Number(c.credits), left), hk: c.hk });
      left -= Number(c.credits);
    }
  }
  const remCredits = items.reduce((a, i) => a + i.credits, 0);
  return { items, remCredits };
}

/** Dự đoán GPA tốt nghiệp từ điểm chữ dự kiến của từng môn còn lại + các môn học cải thiện. */
export function project(official, remaining, letters = {}, improvements = {}, fallback = 'A') {
  let S = official.S0, gains = 0, impCredits = 0;
  for (const it of remaining.items) S += it.credits * GP[letters[it.key] || fallback];
  for (const b of official.passed) {
    const to = improvements[b.code || 'n:' + normName(b.name)];
    if (to && GP[to] > b.gp) { gains += (GP[to] - b.gp) * b.credits; impCredits += b.credits; }
  }
  S += gains;
  const C = official.C0 + remaining.remCredits;
  return { S, C, gpa: C ? S / C : 0, gains, impCredits };
}
export function needAverage(official, remaining, target, gains = 0) {
  const C = official.C0 + remaining.remCredits;
  if (!remaining.remCredits) return null;
  return (target * C - official.S0 - gains) / remaining.remCredits;
}
export function improvementCandidates(official) {
  return official.passed
    .filter((b) => b.gp < 3.8)
    .map((b) => ({ key: b.code || 'n:' + normName(b.name), name: b.name, credits: b.credits, letter: b.letter, gp: b.gp, gainToA: +(b.credits * (3.8 - b.gp)).toFixed(2) }))
    .sort((a, b) => b.gainToA - a.gainToA);
}
export const fmtGpa = (x, d = 2) => (x === null || x === undefined || Number.isNaN(x) ? '—' : (Math.round(x * 10 ** d + 1e-9) / 10 ** d).toFixed(d));
export const fmtScore = (x) => (isNum(x) ? Number(x).toFixed(1) : '—');
