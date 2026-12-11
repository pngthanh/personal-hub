// Chuyển dữ liệu đọc từ cổng sinh viên (trang Kết quả học tập + Chương trình khung) vào dữ liệu của app.
import { inferWeight, processScore, normName, isExcludedName } from './grading.js';

export const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

export function parseSemLabel(label = '') {
  const t = label.replace(/\s+/g, ' ').trim();
  const year = (t.match(/\((\d{4}-\d{4})\)/) || [])[1] || '';
  const rest = t.replace(/\(\d{4}-\d{4}\)/, '').trim();
  if (/GDQP/i.test(rest)) return { year, term: 'GDQP', kind: 'gdqp' };
  if (/PH[ỤU]/i.test(rest)) return { year, term: 'PHU', kind: 'phu' };
  const m = rest.match(/HK\s*(\d)/i);
  return { year, term: m ? `HK${m[1]}` : rest || 'HK?', kind: 'main' };
}
export const courseCodeFromClass = (code = '') => (/^\d{12}$/.test(code) ? code.slice(0, 10) : code);

export function curriculumFromPortal(ctdt = []) {
  return ctdt.map((c) => ({
    code: c.code,
    name: String(c.name).replace(/\s*\*\s*$/, ''),
    excluded: /\*\s*$/.test(c.name) || isExcludedName(c.name),
    credits: Number(c.cr) || 0,
    hk: c.hk,
    type: c.type,
    grpNeed: c.grpNeed,
    nhom: Number(c.nhom) || 0,
    nhomNeed: c.nhomNeed ?? null,
    prereq: c.prereq || ''
  }));
}

function courseFromPortal(g, existing) {
  const tx = (g.tx || []).filter((x) => x !== null && x !== undefined);
  const base = existing ? { ...existing } : { id: uid() };
  const c = {
    ...base,
    code: courseCodeFromClass(g.code),
    classCode: g.code,
    name: g.name,
    credits: Number(g.cr) || base.credits || 0,
    tx: tx.length ? tx : base.tx || [],
    th: g.th ?? base.th ?? null,
    tl: g.tl ?? base.tl ?? null,
    final: g.ck2 ?? g.ck1 ?? base.final ?? null,
    total: g.tk ?? null,
    gp4: g.g4 ?? null,
    letter: g.letter || '',
    note: g.note || base.note || '',
    source: 'portal',
    excluded: isExcludedName(g.name) || /^SHL/i.test(g.code)
  };
  if (c.total !== null) {
    const w = inferWeight(processScore(c), c.final, c.total);
    c.weight = w ?? base.weight ?? 40;
  } else c.weight = base.weight ?? (processScore(c) === null && /đồ án|khóa luận|thực tập/i.test(c.name) ? 0 : 40);
  return c;
}

/** Gộp dữ liệu cổng vào dữ liệu học tập hiện có. Cổng thắng ở cột có điểm; môn nhập tay chưa có trên cổng được giữ lại. */
export function applyPortal(study, raw, now = new Date().toISOString()) {
  const next = { ...study, semesters: (study.semesters || []).map((s) => ({ ...s, courses: [...(s.courses || [])] })) };
  if (raw.ctdt?.length) next.curriculum = curriculumFromPortal(raw.ctdt);
  if (raw.student) next.profile = { ...(next.profile || {}), studentId: raw.student.id || next.profile?.studentId || '', className: raw.student.className || next.profile?.className || '' };
  const byKey = new Map(next.semesters.map((s) => [`${s.year}|${s.term}`, s]));
  let added = 0, updated = 0;
  for (const g of raw.grades || []) {
    if (!g.name) continue;
    const info = parseSemLabel(g.sem);
    const key = `${info.year}|${info.term}`;
    let sem = byKey.get(key);
    if (!sem) { sem = { id: uid(), ...info, courses: [] }; next.semesters.push(sem); byKey.set(key, sem); }
    const code = courseCodeFromClass(g.code);
    const idx = sem.courses.findIndex((c) => (c.code && c.code === code) || (c.classCode && c.classCode === g.code) || normName(c.name) === normName(g.name));
    const isShl = /^SHL/i.test(g.code);
    if (idx >= 0 && isShl && sem.courses[idx].classCode !== g.code) continue;
    if (idx >= 0) { sem.courses[idx] = courseFromPortal(g, sem.courses[idx]); updated++; }
    else { sem.courses.push(courseFromPortal(g)); added++; }
  }
  next.lastSync = now;
  return { study: next, added, updated };
}
