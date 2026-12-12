import React, { useMemo, useState } from 'react';
import { CalendarCheck2 } from 'lucide-react';
import { useData, useToast } from '../lib/store.jsx';
import { computeOfficial, fmtGpa, isExcluded, effectiveTotal, processScore } from '../lib/grading.js';
import { monthItems, upcoming, thisMonth, fmtMoney, fmtNum, todayISO, weekdayOf, relDays, fmtDate } from '../lib/money.js';
import { togglePaid, currentSemester, needForCourse, lastOil } from '../lib/actions.js';
import { Kpi, Progress, Empty, Modal, NumField, TextField, Field } from '../components/ui.jsx';
import { uid } from '../lib/portal.js';

export function KmModal({ onClose }) {
  const { data, update } = useData();
  const [km, setKm] = useState(data.vehicle.currentKm);
  return (
    <Modal title="Ghi số km hiện tại" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Hủy</button><button className="btn primary" disabled={!km} onClick={() => { update((d) => { d.vehicle.currentKm = km; d.vehicle.currentKmDate = todayISO(); return d; }); onClose(); }}>Lưu</button></>}>
      <NumField label="Số km trên đồng hồ" value={km} onChange={setKm} money placeholder="vd 5.800" hint="Dùng để biết còn bao xa tới lần thay nhớt tiếp theo." />
    </Modal>
  );
}

export function ExtraModal({ onClose, initial }) {
  const { update } = useData();
  const toast = useToast();
  const [f, setF] = useState(initial || { name: '', amount: null, date: todayISO(), note: '' });
  const ok = f.name.trim() && f.amount > 0 && f.date;
  return (
    <Modal title={initial ? 'Sửa khoản phát sinh' : 'Thêm khoản chi phát sinh'} onClose={onClose} footer={<>{initial && <button className="btn danger left" onClick={() => { if (!window.confirm(`Xóa khoản "${initial.name}"?`)) return; update((d) => { d.money.extras = d.money.extras.filter((x) => x.id !== initial.id); delete d.money.paid[`extra:${initial.id}`]; return d; }); onClose(); }}>Xóa</button>}<button className="btn" onClick={onClose}>Hủy</button><button className="btn primary" disabled={!ok} onClick={() => { update((d) => { if (initial) d.money.extras = d.money.extras.map((x) => (x.id === initial.id ? { ...f, name: f.name.trim() } : x)); else d.money.extras.push({ ...f, id: uid(), name: f.name.trim() }); return d; }); toast(initial ? 'Đã lưu.' : 'Đã thêm khoản chi.'); onClose(); }}>Lưu</button></>}>
      <div className="form-grid">
        <TextField className="span-all" label="Tên khoản" value={f.name} onChange={(v) => setF({ ...f, name: v })} placeholder="vd Sửa laptop, mua sách…" />
        <NumField label="Số tiền (₫)" value={f.amount} onChange={(v) => setF({ ...f, amount: v })} money />
        <Field label="Ngày phải chi"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <TextField className="span-all" label="Ghi chú" value={f.note} onChange={(v) => setF({ ...f, note: v })} />
      </div>
    </Modal>
  );
}

export function PayRow({ it, onToggle }) {
  return (
    <div className="pay-row">
      <div className="day-box num"><b>{it.date.slice(8, 10)}</b><span>{weekdayOf(it.date)}</span></div>
      <div style={{ minWidth: 0 }}><div style={{ fontWeight: 600 }}>{it.name}</div><div className="note" style={{ marginTop: 2 }}>{it.sub}</div></div>
      <div className="r"><div className="num" style={{ fontWeight: 600 }}>{fmtMoney(it.amount)}{it.estimated ? '*' : ''}</div><div className="note num" style={{ marginTop: 2, color: it.inDays < 0 ? 'var(--wa)' : undefined }}>{it.inDays !== undefined ? relDays(it.inDays) : fmtDate(it.date)}</div></div>
      <button className={`paid-btn ${it.paid ? 'on' : ''}`} aria-pressed={it.paid} onClick={onToggle}>{it.paid ? '✓ Đã đóng' : 'Đã đóng'}</button>
    </div>
  );
}

export default function Overview({ go }) {
  const { data, update } = useData();
  const [modal, setModal] = useState(null);
  const off = useMemo(() => computeOfficial(data.study), [data.study]);
  const target = data.study.profile.target || 3.2;
  const total = data.study.profile.totalCredits || 150;
  const month = thisMonth();
  const items = useMemo(() => monthItems(data, month), [data, month]);
  const due = useMemo(() => upcoming(data, 35), [data]);
  const sem = currentSemester(data.study);
  const inProg = sem ? sem.courses.filter((c) => !isExcluded(c) && effectiveTotal(c) === null) : [];
  const withMid = inProg.filter((c) => processScore(c) !== null).length;
  const oil = lastOil(data.vehicle);
  const vmin = data.vehicle.oilMin || 1500, vmax = data.vehicle.oilMax || 2000;
  const cur = Math.max(data.vehicle.currentKm || 0, oil?.km || 0);
  const span = vmax * 1.25;
  const pos = oil ? Math.max(0, Math.min(1, (cur - oil.km) / span)) : 0;
  const now = new Date();
  const hello = now.getHours() < 11 ? 'Chào buổi sáng' : now.getHours() < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  return (
    <div className="page">
      <div className="page-head">
        <div><div className="eyebrow">{now.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div><h1>{hello}{data.settings.displayName ? `, ${data.settings.displayName}` : ''}</h1></div>
        <div className="actions"><button className="btn" onClick={() => setModal('km')}>Ghi số km</button><button className="btn primary" onClick={() => setModal('extra')}>+ Thêm khoản chi</button></div>
      </div>
      <div className="grid4">
        <Kpi label="GPA tích lũy" value={off.C0 ? fmtGpa(off.gpa4) : '—'} unit={`mục tiêu ${fmtGpa(target)}`}>
          <Progress pct={(off.C0 / total) * 100} /><span className="s num">{off.C0} / {total} tín chỉ</span>
        </Kpi>
        <Kpi label={`Tháng ${now.getMonth() + 1} cần chi`} value={fmtMoney(items.reduce((a, i) => a + i.amount, 0))} sub={`${items.length} khoản · ${items.filter((i) => !i.paid).length} chưa đóng`} />
        <Kpi label={sem ? (sem.term ? `Học kỳ ${sem.term.replace('HK', '')} · ${sem.year.replace('-', '–')}` : 'Học kỳ hiện tại') : 'Học kỳ hiện tại'} value={inProg.length ? `${inProg.length} môn` : '—'} unit={inProg.length ? `${inProg.reduce((a, c) => a + Number(c.credits || 0), 0)} tín chỉ` : ''} sub={inProg.length ? `${withMid} môn đã có điểm giữa kỳ` : 'Chưa có môn đang học'} />
        <Kpi label="Thay nhớt gần nhất" value={oil ? `${fmtNum(oil.km)} km` : '—'} sub={oil ? `${fmtDate(oil.date)} · lần tới khoảng ${fmtNum(oil.km + vmin)}–${fmtNum(oil.km + vmax)} km` : 'Chưa ghi lần thay nào'} />
      </div>
      <div className="split-wide">
        <section className="card pad" style={{ paddingBottom: 8 }}>
          <div className="card-head" style={{ marginBottom: 6 }}><div><h2>Các khoản sắp tới</h2><div className="sub">35 ngày tới · xếp theo ngày phải đóng</div></div><button className="link" onClick={() => go({ page: 'money', tab: 'monthly' })}>Xem chi tiêu →</button></div>
          {due.length ? due.slice(0, 8).map((it) => <PayRow key={it.key} it={it} onToggle={() => togglePaid(update, it)} />) : <Empty icon={CalendarCheck2} text="Không có khoản nào sắp tới. Thêm khoản vay, tiền trọ hay gói gia hạn ở mục Chi tiêu." />}
          {due.some((i) => i.estimated) && <div className="note" style={{ padding: '10px 0' }}>* Tiền trọ tạm tính theo giá phòng, ghi điện nước để ra số chính xác.</div>}
        </section>
        <div className="col">
          <section className="card pad">
            <div className="card-head" style={{ marginBottom: 10 }}><h2>Cuối kỳ cần bao nhiêu để được A</h2><button className="link" onClick={() => go({ page: 'study', tab: 'forecast' })}>Dự đoán →</button></div>
            {inProg.length ? inProg.map((c) => {
              const n = needForCourse(c);
              const p = processScore(c);
              return (
                <div key={c.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderTop: '1px solid var(--bd)' }}>
                  <div style={{ minWidth: 0 }}><div style={{ fontWeight: 500 }}>{c.name}</div><div className="note num">{c.credits} TC · {(c.weight ?? 40) === 0 ? '100% điểm cuối' : p !== null ? `giữa kỳ ${p.toFixed(1)}` : 'chưa có giữa kỳ'}</div></div>
                  <span className={`chip ${n.value !== null ? 'ac' : ''} num`} style={{ fontSize: 13 }}>{n.value !== null ? `≥ ${n.text}` : n.text}</span>
                </div>
              );
            }) : <Empty text="Chưa có môn đang học. Thêm ở Học tập → Nhập điểm tay." />}
          </section>
          <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="card-head"><h2>Thay nhớt</h2><button className="link" onClick={() => go({ page: 'vehicle' })}>Nhật ký →</button></div>
            {oil ? <>
              <div className="range"><div className="zone" style={{ left: `${(vmin / span) * 100}%`, width: `${((vmax - vmin) / span) * 100}%` }} /><div className="fill" style={{ width: `${pos * 100}%` }} /><div className="mark" style={{ left: `${pos * 100}%` }} /></div>
              <div className="note num" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{cur > oil.km ? `Hiện ${fmtNum(cur)} km` : `${fmtNum(oil.km)} km (đã thay)`}</span><span>nên thay {fmtNum(oil.km + vmin)}–{fmtNum(oil.km + vmax)}</span></div>
            </> : <Empty text="Ghi lần thay nhớt đầu tiên ở mục Bảo trì xe." />}
          </section>
        </div>
      </div>
      {modal === 'km' && <KmModal onClose={() => setModal(null)} />}
      {modal === 'extra' && <ExtraModal onClose={() => setModal(null)} />}
    </div>
  );
}
