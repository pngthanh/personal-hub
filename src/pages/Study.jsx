import React, { useMemo, useState } from 'react';
import { ChevronRight, Plus, Trash2, RefreshCw, BookOpen, Pencil } from 'lucide-react';
import { useData, useToast } from '../lib/store.jsx';
import { computeOfficial, buildRemaining, project, needAverage, improvementCandidates, sortSemesters, semesterName, effectiveTotal, processScore, letterOf, courseGp, isExcluded, fmtGpa, fmtScore, computeTotal, minFinal, GP, LETTERS, rankOf, normName } from '../lib/grading.js';
import { uid } from '../lib/portal.js';
import { Kpi, Progress, Empty, Modal, NumField, Field, Tabs, Seg, PageHead, ask } from '../components/ui.jsx';

const WEIGHTS = [[40, '40 / 60'], [50, '50 / 50'], [30, '30 / 70'], [0, '100% cuối kỳ']];

function CourseModal({ semId, course, onClose }) {
  const { data, update } = useData();
  const toast = useToast();
  const sems = sortSemesters(data.study.semesters).filter((s) => s.kind === 'main' || !s.kind).reverse();
  const isPortalOfficial = course && course.source === 'portal' && course.total !== null && course.total !== undefined;
  const [sel, setSel] = useState(semId || sems[0]?.id || 'new');
  const [ns, setNs] = useState({ year: guessYear(), term: 'HK1' });
  const [f, setF] = useState(() => ({ code: course?.code || '', name: course?.name || '', credits: course?.credits ?? null, process: course ? processScore(course) : null, final: course?.final ?? null, weight: course?.weight ?? 40, note: course?.note || '' }));
  const curOptions = data.study.curriculum.filter((c) => !c.excluded && c.credits > 0);
  const pickName = (name) => {
    const c = curOptions.find((x) => normName(x.name) === normName(name));
    setF((p) => ({ ...p, name, code: c ? c.code : p.code && normName(p.name) === normName(name) ? p.code : '', credits: c ? c.credits : p.credits, weight: c && /đồ án|thực tập|khóa luận/i.test(c.name) ? 0 : p.weight }));
  };
  const total = f.final !== null ? computeTotal(f.weight > 0 ? f.process : null, f.final, f.weight) : null;
  const valid = f.name.trim() && f.credits > 0 && (sel !== 'new' || (/^\d{4}-\d{4}$/.test(ns.year) && ns.term)) && (f.process === null || (f.process >= 0 && f.process <= 10)) && (f.final === null || (f.final >= 0 && f.final <= 10));
  const save = () => {
    update((d) => {
      let sid = sel;
      if (sel === 'new') {
        const ex = d.study.semesters.find((s) => s.year === ns.year && s.term === ns.term);
        if (ex) sid = ex.id; else { sid = uid(); d.study.semesters.push({ id: sid, year: ns.year, term: ns.term, kind: 'main', courses: [] }); }
      }
      const fields = { code: f.code, name: f.name.trim(), credits: f.credits, tx: f.process !== null && f.weight > 0 ? [f.process] : [], th: null, tl: null, final: f.final, weight: f.weight, note: f.note };
      if (course) {
        for (const s of d.study.semesters) s.courses = s.courses.filter((c) => c.id !== course.id || s.id === sid);
        const s = d.study.semesters.find((x) => x.id === sid);
        const i = s.courses.findIndex((c) => c.id === course.id);
        const merged = { ...(i >= 0 ? s.courses[i] : course), ...fields, total: course.source === 'portal' ? course.total ?? null : null, manualEdit: true };
        if (i >= 0) s.courses[i] = merged; else s.courses.push(merged);
      } else d.study.semesters.find((x) => x.id === sid).courses.push({ id: uid(), ...fields, total: null, gp4: null, letter: '', source: 'manual' });
      return d;
    });
    toast(course ? 'Đã lưu môn học.' : 'Đã thêm môn. Môn này sẽ không còn nằm trong danh sách dự đoán khi có điểm tổng kết.');
    onClose();
  };
  const del = () => { if (!ask(`Xóa môn "${course.name}" khỏi bảng điểm?`)) return; update((d) => { for (const s of d.study.semesters) s.courses = s.courses.filter((c) => c.id !== course.id); return d; }); onClose(); };
  if (isPortalOfficial) {
    return (
      <Modal title={course.name} onClose={onClose} footer={<button className="btn" onClick={onClose}>Đóng</button>}>
        <div className="callout">Môn này đồng bộ từ cổng sinh viên, điểm tổng kết là điểm chính thức của trường nên không sửa ở đây.</div>
        <dl className="kv num">
          <dt>Số tín chỉ</dt><dd>{course.credits}</dd>
          <dt>Điểm quá trình</dt><dd>{fmtScore(processScore(course))}</dd>
          <dt>Cuối kỳ</dt><dd>{fmtScore(course.final)}</dd>
          <dt>Trọng số (quá trình / cuối kỳ)</dt><dd>{course.weight ?? '?'} / {100 - (course.weight ?? 0)}</dd>
          <dt>Tổng kết</dt><dd>{fmtScore(course.total)} · {course.letter} · {fmtGpa(course.gp4, 1)}</dd>
          {course.note && <><dt>Ghi chú</dt><dd>{course.note}</dd></>}
        </dl>
      </Modal>
    );
  }
  return (
    <Modal wide title={course ? 'Sửa môn học' : 'Nhập điểm tay'} onClose={onClose} footer={<>{course && <button className="btn danger left" onClick={del}><Trash2 /> Xóa môn</button>}<button className="btn" onClick={onClose}>Hủy</button><button className="btn primary" disabled={!valid} onClick={save}>Lưu</button></>}>
      <div className="form-grid">
        <Field label="Học kỳ"><select value={sel} onChange={(e) => setSel(e.target.value)}>{sems.map((s) => <option key={s.id} value={s.id}>{semesterName(s)}</option>)}<option value="new">+ Học kỳ mới…</option></select></Field>
        {sel === 'new' ? <div className="form-grid" style={{ gap: 10 }}>
          <Field label="Năm học"><input value={ns.year} onChange={(e) => setNs({ ...ns, year: e.target.value })} placeholder="2026-2027" /></Field>
          <Field label="Kỳ"><select value={ns.term} onChange={(e) => setNs({ ...ns, term: e.target.value })}><option>HK1</option><option>HK2</option><option>HK3</option></select></Field>
        </div> : <div />}
        <Field label="Môn học" className="span-all" hint={f.code ? `Mã ${f.code} · có trong chương trình khung` : 'Chọn từ danh sách để tự điền mã môn và tín chỉ, hoặc gõ tên môn ngoài chương trình.'}>
          <input list="ctdt-list" value={f.name} onChange={(e) => pickName(e.target.value)} placeholder="Gõ để tìm môn, vd Kiểm thử phần mềm" />
          <datalist id="ctdt-list">{curOptions.map((c) => <option key={c.code} value={c.name}>{`${c.credits} TC · HK${c.hk}`}</option>)}</datalist>
        </Field>
        <NumField label="Số tín chỉ" value={f.credits} onChange={(v) => setF({ ...f, credits: v })} />
        <Field label="Trọng số (quá trình / cuối kỳ)"><div className="pill-row">{WEIGHTS.map(([w, t]) => <button type="button" key={w} className={`pill ${f.weight === w ? 'on' : ''}`} onClick={() => setF({ ...f, weight: w })}>{t}</button>)}</div></Field>
        <NumField label="Điểm giữa kỳ / quá trình" decimals value={f.weight === 0 ? null : f.process} readOnly={f.weight === 0} onChange={(v) => setF({ ...f, process: v })} placeholder={f.weight === 0 ? 'Môn này không có' : 'vd 9.1'} />
        <NumField label="Điểm cuối kỳ" decimals value={f.final} onChange={(v) => setF({ ...f, final: v })} placeholder="Để trống nếu chưa thi" />
      </div>
      <div className="callout">
        {total !== null ? <>Điểm tổng kết <b className="num">{total.toFixed(1)}</b> · điểm chữ <b>{letterOf(total)}</b> · hệ 4 <b className="num">{GP[letterOf(total)].toFixed(1)}</b>. Môn sẽ được tính vào GPA chính thức và rời khỏi danh sách dự đoán.</>
          : <>Chưa có điểm cuối kỳ: môn nằm ở mục <b>Dự đoán</b> với nhãn “Đang học”. {f.weight > 0 && f.process !== null && <>Cần cuối kỳ <b className="num">{fmtMin(f.process, f.weight, 8.5)}</b> để được A, <b className="num">{fmtMin(f.process, f.weight, 8.0)}</b> để được B+.</>}</>}
      </div>
    </Modal>
  );
}
const fmtMin = (p, w, t) => { const v = minFinal(p, w, t); return v === null ? 'không thể' : v.toFixed(1); };
function guessYear() { const d = new Date(); const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-${y + 1}`; }

function GpaChart({ off, sems, target }) {
  const pts = sems.map((s) => ({ s, st: off.semStats.find((x) => x.id === s.id) })).filter((x) => x.st?.registered);
  if (!pts.length) return null;
  return (
    <section className="card pad">
      <h2 className="h2" style={{ marginBottom: 4 }}>GPA qua các học kỳ</h2>
      <div className="note" style={{ marginBottom: 14 }}>Cột: GPA học kỳ · nét đứt: mục tiêu {fmtGpa(target)}</div>
      <div className="bars">
        <div className="goal" style={{ bottom: (target / 4) * 150 }} aria-hidden="true" />
        {pts.map(({ s, st }) => <div className="col-b" key={s.id} title={`${semesterName(s)}: GPA kỳ ${fmtGpa(st.gpa4)}, tích lũy ${fmtGpa(st.cumGpa4)}`}><span className="num">{fmtGpa(st.gpa4)}</span><i style={{ height: (st.gpa4 / 4) * 150, background: st.gpa4 >= target ? 'var(--ac)' : 'color-mix(in srgb, var(--ac) 32%, var(--sf))' }} /></div>)}
      </div>
      <div className="bar-labels">{pts.map(({ s }) => <span key={s.id}>{`${s.term}\n${s.year.slice(2, 4)}–${s.year.slice(7, 9)}`}</span>)}</div>
    </section>
  );
}

function Official({ sync }) {
  const { data } = useData();
  const off = useMemo(() => computeOfficial(data.study), [data.study]);
  const [modal, setModal] = useState(null);
  const sems = sortSemesters(data.study.semesters);
  const main = sems.filter((s) => s.kind === 'main' || !s.kind);
  const latestGraded = [...main].reverse().find((s) => s.courses.some((c) => !isExcluded(c) && effectiveTotal(c) !== null));
  const [open, setOpen] = useState(() => new Set(sems.filter((s) => s.courses.some((c) => !isExcluded(c) && effectiveTotal(c) === null) || s.id === latestGraded?.id).map((s) => s.id)));
  const toggle = (id) => setOpen((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const target = data.study.profile.target || 3.2;
  const total = data.study.profile.totalCredits || 150;
  const max = Math.max(1, ...Object.values(off.dist));
  const cols = 'minmax(0,1fr) 40px 64px 64px 72px 72px 48px 48px';
  if (!sems.length) return <section className="card"><Empty icon={BookOpen} text={sync.available ? 'Chưa có bảng điểm. Bấm “Đồng bộ từ cổng SV” để lấy điểm, hoặc nhập file dữ liệu ban đầu trong Cài đặt.' : 'Chưa có bảng điểm. Đồng bộ điểm từ cổng sinh viên trên app laptop, dữ liệu sẽ tự hiện ở đây khi bạn đăng nhập.'} action={sync.available ? <button className="btn primary" onClick={sync.run} disabled={sync.busy}><RefreshCw /> Đồng bộ từ cổng SV</button> : null} /></section>;
  return (
    <>
      <div className="grid4">
        <Kpi label="GPA tích lũy (hệ 4)" value={fmtGpa(off.gpa4)} sub={`Chính xác ${off.gpa4.toFixed(4)} · cần ${fmtGpa(target)} cho mục tiêu`}><div><span className="chip ac">{off.rank}</span></div></Kpi>
        <Kpi label="GPA tích lũy (hệ 10)" value={fmtGpa(off.gpa10)} sub="Theo cách tính của trường" />
        <Kpi label="Tín chỉ tích lũy" value={off.C0} unit={`/ ${total}`}><Progress pct={(off.C0 / total) * 100} /></Kpi>
        <Kpi label="Cần học lại" value={off.stillFailed.length ? `${off.stillFailed.reduce((a, c) => a + c.cr, 0)} TC` : 'Không'} sub={off.stillFailed.length ? off.stillFailed.map((c) => `${c.name} (${c.letter || 'F'})`).join(', ') : 'Không nợ môn nào'} />
      </div>
      <div className="split">
        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head pad"><div><h2>Bảng điểm</h2><div className="sub">Bấm vào môn để xem hoặc sửa · “tay” là điểm bạn tự nhập</div></div><button className="btn sm" onClick={() => setModal({})}><Plus /> Thêm môn</button></div>
          <div className="table">
            <div className="tr th" style={{ gridTemplateColumns: cols }}><span>Môn học</span><span>TC</span><span>Giữa kỳ</span><span>Cuối kỳ</span><span>Trọng số</span><span>Tổng kết</span><span>Hệ 4</span><span>Chữ</span></div>
            {[...sems].reverse().map((s) => {
              const st = off.semStats.find((x) => x.id === s.id);
              const isOpen = open.has(s.id);
              const pending = s.courses.filter((c) => !isExcluded(c) && effectiveTotal(c) === null);
              return (
                <div key={s.id}>
                  <button className={`sem-toggle ${isOpen ? 'open' : ''}`} aria-expanded={isOpen} onClick={() => toggle(s.id)}>
                    <ChevronRight aria-hidden="true" /><b>{semesterName(s)}</b>
                    {pending.length ? <span className="chip wa">Đang học · {pending.reduce((a, c) => a + Number(c.credits || 0), 0)} TC</span> : null}
                    {st?.registered ? <span className="note num">GPA kỳ <b style={{ color: 'var(--tx)' }}>{fmtGpa(st.gpa4)}</b> · tích lũy <b style={{ color: 'var(--tx)' }}>{fmtGpa(st.cumGpa4)}</b></span> : s.kind !== 'main' && s.kind ? <span className="note">không tính GPA</span> : null}
                  </button>
                  {isOpen && <>
                    {s.courses.map((c) => {
                      const t = effectiveTotal(c), ex = isExcluded(c), p = processScore(c);
                      return (
                        <div key={c.id} className={`tr click num ${ex ? 'dim' : ''}`} style={{ gridTemplateColumns: cols }} onClick={() => setModal({ semId: s.id, course: c })} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setModal({ semId: s.id, course: c })}>
                          <span className="name">{c.name}{(c.source === 'manual' || c.manualEdit) && <span className="manual">tay</span>}{ex && <small>Không tính vào GPA</small>}{c.note && !ex && <small>{c.note}</small>}</span>
                          <span data-l="TC">{c.credits}</span><span data-l="GK">{p === null ? '—' : p.toFixed(1)}</span><span data-l="CK" className={c.final === null || c.final === undefined ? 'mu' : ''}>{fmtScore(c.final)}</span>
                          <span data-l="Trọng số" className="mu">{c.weight === null || c.weight === undefined ? '—' : `${c.weight} / ${100 - c.weight}`}</span>
                          <span data-l="Tổng" style={{ fontWeight: 600 }}>{t === null ? <span className="mu">Chờ</span> : t.toFixed(1)}</span>
                          <span data-l="Hệ 4">{t === null ? '—' : fmtGpa(courseGp(c), 1)}</span>
                          <span>{t === null ? '—' : <span className={`letter ${letterOf(t) === 'F' ? 'F' : ''}`}>{letterOf(t)}</span>}</span>
                        </div>
                      );
                    })}
                    {(s.kind === 'main' || !s.kind) && <div style={{ padding: '8px 20px', borderBottom: '1px solid var(--bd)' }}><button className="link" onClick={() => setModal({ semId: s.id })}>+ Thêm môn vào {semesterName(s)}</button></div>}
                  </>}
                </div>
              );
            })}
          </div>
        </section>
        <div className="col">
          <GpaChart off={off} sems={sems.filter((s) => s.kind === 'main' || !s.kind)} target={target} />
          <section className="card pad">
            <h2 className="h2" style={{ marginBottom: 14 }}>Phân bố điểm chữ</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {LETTERS.filter((l) => l !== 'F').map((l) => <div className="dist num" key={l}><b>{l}</b><div className="track"><i style={{ width: `${((off.dist[l] || 0) / max) * 100}%`, background: l.startsWith('A') ? 'var(--ac)' : l.startsWith('B') ? 'var(--ok)' : 'var(--wa)' }} /></div><span className="r mu">{off.dist[l] || 0}</span></div>)}
            </div>
            <div className="note" style={{ marginTop: 12 }}>{off.passed.length} môn tính GPA · {(off.dist['A+'] || 0) + (off.dist.A || 0)} môn đạt A trở lên</div>
          </section>
        </div>
      </div>
      {modal && <CourseModal semId={modal.semId} course={modal.course} onClose={() => setModal(null)} />}
    </>
  );
}

const KIND = { dang: ['Đang học', 'wa'], lai: ['Học lại', 'ac'], chua: ['Chưa học', ''], tc: ['Tự chọn', ''], tn: ['Tốt nghiệp', 'ok'] };
const GROUPS = [['dang', 'Đang học'], ['lai', 'Phải học lại'], ['chua', 'Bắt buộc chưa học'], ['tc', 'Tự chọn còn thiếu'], ['tn', 'Học kỳ 9 · tốt nghiệp']];

function Forecast() {
  const { data, update } = useData();
  const off = useMemo(() => computeOfficial(data.study), [data.study]);
  const rem = useMemo(() => buildRemaining(data.study, off), [data.study, off]);
  const fc = data.study.forecast;
  const target = data.study.profile.target || 3.2;
  const pr = project(off, rem, fc.letters, fc.improvements);
  const need = needAverage(off, rem, target, pr.gains);
  const goal = target * pr.C, buf = pr.S - goal;
  const label = rankOf(target);
  const cands = improvementCandidates(off).slice(0, 5);
  const retake = off.retakeCredits + pr.impCredits;
  const limit = (data.study.profile.totalCredits || 150) * 0.05;
  const dang = rem.items.filter((i) => i.kind === 'dang');
  const [calcKey, setCalcKey] = useState(dang[0]?.key || 'free');
  const ci = dang.find((i) => i.key === calcKey);
  const [calc, setCalc] = useState({});
  const cv = calc[calcKey] || { p: ci?.process ?? null, w: ci?.weight ?? 40 };
  const setCv = (x) => setCalc({ ...calc, [calcKey]: { ...cv, ...x } });
  const setLetter = (key, v) => update((d) => { d.study.forecast.letters[key] = v; return d; });
  const needHint = need === null ? 'Không còn môn nào để dự đoán.' : need > 4 ? 'Không thể đạt, kể cả khi mọi môn còn lại đều A+.' : need >= 3.8 ? 'Phải gần như toàn A+/A.' : need >= 3.65 ? 'Gần như môn nào cũng phải A (từ 8.5).' : need >= 3.4 ? 'Đa số A, được phép vài môn B+.' : need > 0 ? 'B+ trở lên là đủ an toàn.' : 'Đã chắc chắn đạt.';
  const total = data.study.profile.totalCredits || 150;
  const mismatch = pr.C !== total;
  return (
    <>
      <div className="grid3" style={{ gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr)' }}>
        <section className="card kpi" style={{ gap: 12 }}>
          <div className="card-head"><span className="l">Mục tiêu tốt nghiệp</span><Seg label="Mục tiêu" value={target} onChange={(v) => update((d) => { d.study.profile.target = v; return d; })} options={[[2.5, 'Khá 2.50'], [3.2, 'Giỏi 3.20'], [3.6, 'Xuất sắc 3.60']]} /></div>
          <div className="v"><span style={{ color: 'var(--ac)', fontSize: 34 }}>{need === null ? '—' : need > 4 ? '> 4.00' : fmtGpa(Math.max(0, need))}</span><small>trung bình cần trên {rem.remCredits} TC còn lại</small></div>
          <span style={{ fontSize: 13 }}>{needHint}</span>
        </section>
        <section className="card kpi" style={{ gap: 10 }}>
          <span className="l">GPA dự kiến khi tốt nghiệp</span>
          <div className="v"><span style={{ fontSize: 34 }}>{fmtGpa(pr.gpa)}</span><span className={`chip ${buf >= -1e-9 ? 'ok' : 'wa'}`}>{buf >= -1e-9 ? `Đạt ${label}` : `Chưa đạt ${label}`}</span></div>
          <span className="s num" style={{ fontSize: 13 }}>{buf >= -1e-9 ? `Dư ${buf.toFixed(1)} điểm · chịu thêm được ~${Math.floor(buf / 0.9 + 1e-9)} môn 3 TC tụt A → B+` : `Thiếu ${(-buf).toFixed(1)} điểm · cần ~${Math.ceil(-buf / 0.9 - 1e-9)} môn 3 TC lên thêm 1 bậc`}</span>
        </section>
        <section className="card kpi" style={{ gap: 10 }}>
          <span className="l">Tín chỉ học lại (mốc hạ loại 5%)</span>
          <div className="v">{retake}<small>/ {limit.toFixed(1)} TC</small></div>
          <Progress pct={(retake / limit) * 100} color={retake > limit ? 'var(--wa)' : 'var(--ok)'} />
          <span className="s">{retake > limit ? 'Vượt mốc nếu trường tính cả học cải thiện: Giỏi có thể bị hạ xuống Khá.' : off.stillFailed.length ? `${off.stillFailed.map((c) => c.name).join(', ')} (bắt buộc học lại).` : 'Chưa có môn phải học lại.'}</span>
        </section>
      </div>
      {mismatch && <div className="callout wa">Tổng tín chỉ dự kiến là <b>{pr.C}</b>, khác {total} TC của chương trình. Kiểm tra lại chương trình khung (đồng bộ cổng SV) hoặc hướng học kỳ 9.</div>}
      <div className="split">
        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head pad">
            <div><h2>Các môn còn lại · {rem.remCredits} TC</h2><div className="sub">Chọn điểm bạn dự kiến đạt, GPA tính lại ngay. Môn có điểm tổng kết sẽ tự rời danh sách này.</div></div>
            <div className="actions">
              <Seg label="Hướng học kỳ 9" value={data.study.profile.hk9Path} onChange={(v) => update((d) => { d.study.profile.hk9Path = v; return d; })} options={[['thuc-tap', 'Thực tập'], ['khoa-luan', 'Khóa luận'], ['hoc-mon', 'Học môn']]} />
              <button className="btn sm" onClick={() => update((d) => { d.study.forecast = { letters: {}, improvements: {} }; return d; })}>Đặt lại</button>
            </div>
          </div>
          {rem.items.length ? <div className="table">
            <div className="tr th" style={{ gridTemplateColumns: 'minmax(0,1fr) 40px 96px 92px 44px' }}><span>Môn học</span><span>TC</span><span>Trạng thái</span><span>Dự kiến</span><span>Hệ 4</span></div>
            {GROUPS.map(([k, t]) => {
              const its = rem.items.filter((i) => i.kind === k);
              if (!its.length) return null;
              return <div key={k}><div className="group-label">{t}</div>{its.map((i) => {
                const l = fc.letters[i.key] || 'A';
                const sub = i.kind === 'dang' ? ((i.weight ?? 40) === 0 ? '100% điểm cuối kỳ' : i.process !== null ? `Giữa kỳ ${i.process.toFixed(1)} · cần ${fmtMin(i.process, i.weight, SCALE_MIN[l])} cuối kỳ để được ${l}` : 'Chưa có điểm giữa kỳ') : i.sub || (i.kind === 'lai' ? 'Môn bắt buộc bị F' : i.hk ? `Học kỳ ${i.hk} trong chương trình` : '');
                return (
                  <div key={i.key} className="tr num" style={{ gridTemplateColumns: 'minmax(0,1fr) 40px 96px 92px 44px', padding: '8px 20px' }}>
                    <span className="name">{i.name}{sub && <small>{sub}</small>}</span><span data-l="TC">{i.credits}</span>
                    <span><span className={`chip ${KIND[i.kind][1]}`}>{KIND[i.kind][0]}</span></span>
                    <select className="grade-select" aria-label={`Điểm dự kiến ${i.name}`} value={l} onChange={(e) => setLetter(i.key, e.target.value)}>{LETTERS.filter((x) => x !== 'F').map((x) => <option key={x}>{x}</option>)}</select>
                    <span data-l="Hệ 4" style={{ fontWeight: 600 }}>{GP[l].toFixed(1)}</span>
                  </div>
                );
              })}</div>;
            })}
          </div> : <Empty text="Không còn môn nào: bạn đã tích lũy đủ chương trình." />}
        </section>
        <div className="col">
          <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div><h2 className="h2">Cuối kỳ cần bao nhiêu?</h2><div className="sub">Nhập điểm giữa kỳ, app tính điểm thi tối thiểu (làm tròn như trường)</div></div>
            <div className="pill-row">
              {dang.map((i) => <button key={i.key} className={`pill ${calcKey === i.key ? 'on' : ''}`} onClick={() => setCalcKey(i.key)}>{shortName(i.name)}</button>)}
              <button className={`pill ${calcKey === 'free' ? 'on' : ''}`} onClick={() => setCalcKey('free')}>Môn khác</button>
            </div>
            <div className="form-grid">
              <NumField label="Điểm giữa kỳ" decimals value={cv.w === 0 ? null : cv.p} readOnly={cv.w === 0} placeholder={cv.w === 0 ? 'Không có' : 'vd 8.0'} onChange={(v) => setCv({ p: v })} />
              <Field label="Trọng số"><select value={cv.w} onChange={(e) => setCv({ w: Number(e.target.value) })}>{WEIGHTS.map(([w, t]) => <option key={w} value={w}>{t}</option>)}<option value={60}>60 / 40</option><option value={20}>20 / 80</option></select></Field>
            </div>
            <div className="calc-out">{[['A+', 9.5], ['A', 8.5], ['B+', 8.0], ['B', 7.0]].map(([l, t]) => { const ok = cv.w === 0 || (cv.p !== null && cv.p >= 0 && cv.p <= 10); const v = ok ? minFinal(cv.w === 0 ? null : cv.p, cv.w, t) : undefined; return <div key={l}><b>{l}</b><span className="num" style={v === null ? { fontSize: 13, padding: '3px 0' } : undefined}>{v === undefined ? '—' : v === null ? 'Không thể' : v.toFixed(1)}</span></div>; })}</div>
          </section>
          <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div><h2 className="h2">Gợi ý học cải thiện</h2><div className="sub">Trường lấy điểm cao nhất giữa các lần học. Tick để xem GPA thay đổi.</div></div>
            {cands.length ? cands.map((c) => (
              <label className="imp" key={c.key}>
                <input type="checkbox" checked={!!fc.improvements[c.key]} onChange={() => update((d) => { if (d.study.forecast.improvements[c.key]) delete d.study.forecast.improvements[c.key]; else d.study.forecast.improvements[c.key] = 'A'; return d; })} />
                <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 13 }}>{c.name} → A</div><div className="note num">{c.credits} TC · đang {c.letter} ({c.gp.toFixed(1)})</div></div>
                <span className="num" style={{ fontWeight: 700, color: 'var(--ok)' }}>+{c.gainToA.toFixed(1)}</span>
              </label>
            )) : <div className="note">Không có môn nào cần cải thiện.</div>}
            <span className="note">Chưa chắc học cải thiện có bị tính vào mốc 5% hay không, nên hỏi phòng đào tạo trước khi đăng ký.</span>
          </section>
        </div>
      </div>
    </>
  );
}
const SCALE_MIN = { 'A+': 9.5, A: 8.5, 'B+': 8.0, B: 7.0, 'C+': 6.5, C: 5.5, 'D+': 5.0, D: 4.0 };
const shortName = (n) => n.replace('Kỹ thuật phần mềm', 'KTPM').replace(/^(.{22}).+$/, '$1…');

function Curriculum({ sync }) {
  const { data } = useData();
  const off = useMemo(() => computeOfficial(data.study), [data.study]);
  const rem = useMemo(() => buildRemaining(data.study, off), [data.study, off]);
  const cur = data.study.curriculum;
  if (!cur.length) return <section className="card"><Empty icon={BookOpen} text="Chưa có chương trình khung. Đồng bộ cổng SV trên app laptop để lấy về." action={sync.available ? <button className="btn primary" onClick={sync.run} disabled={sync.busy}><RefreshCw /> Đồng bộ từ cổng SV</button> : null} /></section>;
  const passed = new Map(off.passed.map((b) => [b.code, b]));
  const passedByName = new Map(off.passed.map((b) => [normName(b.name), b]));
  const dangKeys = new Set(rem.items.filter((i) => i.kind === 'dang').flatMap((i) => [i.code, 'n:' + normName(i.name)]));
  const failed = new Set(off.stillFailed.map((c) => c.code));
  const status = (c) => {
    const b = passed.get(c.code) || passedByName.get(normName(c.name));
    if (b) return <span className="chip ok">Đạt · {b.letter}</span>;
    if (dangKeys.has(c.code) || dangKeys.has('n:' + normName(c.name))) return <span className="chip wa">Đang học</span>;
    if (failed.has(c.code)) return <span className="chip er">Không đạt · học lại</span>;
    return <span className="chip">Chưa học</span>;
  };
  const hks = [...new Set(cur.map((c) => c.hk))].sort((a, b) => a - b);
  const tot = cur.filter((c) => !c.excluded);
  return (
    <>
      <div className="grid4">
        <Kpi label="Chương trình" value={data.study.profile.totalCredits || 150} unit="tín chỉ" sub={`${tot.filter((c) => c.type === 'BB').reduce((a, c) => a + c.credits, 0)} TC bắt buộc · còn lại tự chọn`} />
        <Kpi label="Đã đạt" value={off.C0} unit="TC" tone="ok" />
        <Kpi label="Đang học" value={rem.items.filter((i) => i.kind === 'dang').reduce((a, i) => a + i.credits, 0)} unit="TC" />
        <Kpi label="Còn phải học" value={rem.items.filter((i) => i.kind !== 'dang').reduce((a, i) => a + i.credits, 0)} unit="TC" />
      </div>
      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="table">
          <div className="tr th" style={{ gridTemplateColumns: 'minmax(0,1fr) 110px 40px 130px 150px' }}><span>Môn học</span><span>Mã</span><span>TC</span><span>Loại</span><span>Trạng thái</span></div>
          {hks.map((hk) => {
            const cs = cur.filter((c) => c.hk === hk);
            return <div key={hk}><div className="group-label">Học kỳ {hk} · {cs.filter((c) => !c.excluded && (c.type === 'BB' || !c.nhom)).reduce((a, c) => a + (c.type === 'BB' ? c.credits : 0), 0)} TC bắt buộc</div>
              {cs.map((c) => <div key={c.code} className={`tr num ${c.excluded ? 'dim' : ''}`} style={{ gridTemplateColumns: 'minmax(0,1fr) 110px 40px 130px 150px' }}>
                <span className="name">{c.name}{c.excluded && <small>Điều kiện tốt nghiệp · không tính GPA</small>}{c.prereq && <small>Học trước: {c.prereq}</small>}</span>
                <span className="mu">{c.code}</span><span data-l="TC">{c.credits}</span>
                <span className="mu">{c.type === 'BB' ? 'Bắt buộc' : c.nhom ? `Tự chọn · nhóm ${c.nhom}` : `Tự chọn (${c.grpNeed} TC)`}</span>
                <span>{status(c)}</span>
              </div>)}
            </div>;
          })}
        </div>
      </section>
    </>
  );
}

export default function Study({ route, sync }) {
  const [tab, setTab] = useState(route.tab || 'official');
  const [modal, setModal] = useState(false);
  const { data } = useData();
  const p = data.study.profile;
  return (
    <div className="page">
      <PageHead eyebrow={[p.program, p.className, `${p.totalCredits || 150} tín chỉ`].filter(Boolean).join(' · ')} title="Học tập">
        <button className="btn" onClick={() => setModal(true)}><Pencil /> Nhập điểm tay</button>
        {sync.available && <button className="btn primary" onClick={sync.run} disabled={sync.busy}><RefreshCw /> {sync.busy ? 'Đang chờ đăng nhập…' : 'Đồng bộ từ cổng SV'}</button>}
      </PageHead>
      <Tabs label="Học tập" value={tab} onChange={setTab} tabs={[['official', 'GPA chính thức'], ['forecast', 'Dự đoán & mục tiêu'], ['curriculum', 'Chương trình khung']]} />
      {tab === 'official' && <Official sync={sync} />}
      {tab === 'forecast' && <Forecast />}
      {tab === 'curriculum' && <Curriculum sync={sync} />}
      {modal && <CourseModal onClose={() => setModal(false)} />}
    </div>
  );
}
