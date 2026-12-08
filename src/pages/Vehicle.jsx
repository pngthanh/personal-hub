import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Droplet, Wrench } from 'lucide-react';
import { useData, useToast } from '../lib/store.jsx';
import { fmtMoney, fmtNum, fmtDate, todayISO } from '../lib/money.js';
import { lastOil } from '../lib/actions.js';
import { uid } from '../lib/portal.js';
import { Modal, NumField, TextField, Field, SelectField, Tabs, PageHead, Empty, Kpi, ask } from '../components/ui.jsx';

const CATS = ['Bảo dưỡng định kỳ', 'Lốp / săm', 'Phanh', 'Nhông xích', 'Bugi', 'Bình ắc quy', 'Lọc gió', 'Điện / đèn', 'Nhớt hộp số / láp', 'Thân vỏ', 'Khác'];

function OilModal({ item, onClose }) {
  const { update } = useData();
  const [f, setF] = useState(item || { date: todayISO(), km: null, oil: '', cost: null, place: '', note: '' });
  const ok = f.date && f.km > 0;
  return (
    <Modal title={item ? 'Sửa lần thay nhớt' : 'Ghi lần thay nhớt'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Hủy</button><button className="btn primary" disabled={!ok} onClick={() => { update((d) => { if (item) d.vehicle.oilLogs = d.vehicle.oilLogs.map((x) => (x.id === item.id ? f : x)); else d.vehicle.oilLogs.push({ ...f, id: uid() }); if ((d.vehicle.currentKm || 0) < f.km) { d.vehicle.currentKm = f.km; d.vehicle.currentKmDate = f.date; } return d; }); onClose(); }}>Lưu</button></>}>
      <div className="form-grid">
        <Field label="Ngày thay"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <NumField label="Số km lúc thay" money value={f.km} onChange={(v) => setF({ ...f, km: v })} placeholder="vd 5.000" />
        <TextField label="Loại nhớt" value={f.oil} onChange={(v) => setF({ ...f, oil: v })} placeholder="vd 10W-40 · 0.8 L" />
        <NumField label="Chi phí (₫)" money value={f.cost} onChange={(v) => setF({ ...f, cost: v })} />
        <TextField label="Nơi thay" value={f.place} onChange={(v) => setF({ ...f, place: v })} />
        <TextField label="Ghi chú" value={f.note} onChange={(v) => setF({ ...f, note: v })} />
      </div>
    </Modal>
  );
}

function RepairModal({ item, onClose }) {
  const { update } = useData();
  const [f, setF] = useState(item || { date: todayISO(), km: null, category: CATS[0], title: '', cost: null, place: '', warrantyUntil: '', note: '' });
  const ok = f.date && (f.title.trim() || f.category);
  return (
    <Modal wide title={item ? 'Sửa lần bảo trì' : 'Ghi bảo trì / sửa chữa'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Hủy</button><button className="btn primary" disabled={!ok} onClick={() => { update((d) => { if (item) d.vehicle.repairs = d.vehicle.repairs.map((x) => (x.id === item.id ? f : x)); else d.vehicle.repairs.push({ ...f, id: uid() }); return d; }); onClose(); }}>Lưu</button></>}>
      <div className="form-grid three">
        <Field label="Ngày"><input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <NumField label="Số km (nếu nhớ)" money value={f.km} onChange={(v) => setF({ ...f, km: v })} />
        <SelectField label="Hạng mục" value={f.category} onChange={(v) => setF({ ...f, category: v })}>{CATS.map((c) => <option key={c}>{c}</option>)}</SelectField>
        <TextField className="span-all" label="Sửa / thay gì" value={f.title} onChange={(v) => setF({ ...f, title: v })} placeholder="vd Thay má phanh trước, thay lốp sau Michelin" />
        <NumField label="Chi phí (₫)" money value={f.cost} onChange={(v) => setF({ ...f, cost: v })} />
        <TextField label="Nơi sửa" value={f.place} onChange={(v) => setF({ ...f, place: v })} />
        <Field label="Bảo hành đến (nếu có)"><input type="date" value={f.warrantyUntil || ''} onChange={(e) => setF({ ...f, warrantyUntil: e.target.value })} /></Field>
        <TextField className="span-all" label="Ghi chú" value={f.note} onChange={(v) => setF({ ...f, note: v })} />
      </div>
    </Modal>
  );
}

function Oil({ open }) {
  const { data, update } = useData();
  const v = data.vehicle;
  const logs = useMemo(() => [...v.oilLogs].sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.km || 0) - (a.km || 0)), [v.oilLogs]);
  const last = lastOil(v);
  const [kmText, setKm] = useState(null);
  const cur = kmText ?? Math.max(v.currentKm || 0, last?.km || 0);
  const vmin = v.oilMin || 1500, vmax = v.oilMax || 2000, span = vmax * 1.25;
  const ran = last ? cur - last.km : 0, pos = last ? Math.max(0, Math.min(1, ran / span)) : 0;
  const msg = !last ? '' : ran < vmin ? `Đã đi ${fmtNum(ran)} km từ lần thay. Còn khoảng ${fmtNum(vmin - ran)} km nữa tới mốc ${fmtNum(last.km + vmin)}.` : ran <= vmax ? `Đang trong khoảng nên thay nhớt (đã đi ${fmtNum(ran)} km).` : `Đã đi ${fmtNum(ran)} km, quá khoảng ${fmtNum(last.km + vmin)}–${fmtNum(last.km + vmax)}.`;
  const year = String(new Date().getFullYear());
  const yLogs = logs.filter((l) => l.date?.startsWith(year));
  const gaps = logs.map((l, i) => (logs[i + 1]?.km && l.km ? l.km - logs[i + 1].km : null));
  const avg = gaps.filter((x) => x > 0);
  return (
    <>
      <div className="split-wide" style={{ gridTemplateColumns: 'minmax(0,1.6fr) minmax(0,1fr)' }}>
        <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {last ? <>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 16 }}>
              <div><div className="note" style={{ fontSize: 13 }}>Lần thay gần nhất</div><div className="num" style={{ fontSize: 26, fontWeight: 700, marginTop: 4 }}>{fmtDate(last.date)} · {fmtNum(last.km)} km</div><div className="note" style={{ fontSize: 13, marginTop: 4 }}>{[last.oil, last.cost ? fmtMoney(last.cost) : '', last.place].filter(Boolean).join(' · ') || '—'}</div></div>
              <div className="r"><div className="note" style={{ fontSize: 13 }}>Nên thay lần tới khoảng</div><div className="num" style={{ fontSize: 26, fontWeight: 700, marginTop: 4, color: 'var(--wa)' }}>{fmtNum(last.km + vmin)} – {fmtNum(last.km + vmax)} km</div><div className="note" style={{ fontSize: 13, marginTop: 4 }}>tức đi thêm {fmtNum(vmin)} – {fmtNum(vmax)} km</div></div>
            </div>
            <div>
              <div className="range"><div className="zone" style={{ left: `${(vmin / span) * 100}%`, width: `${((vmax - vmin) / span) * 100}%` }} /><div className="fill" style={{ width: `${pos * 100}%` }} /><div className="mark" style={{ left: `${pos * 100}%` }} /></div>
              <div className="range-labels num"><span style={{ left: 0 }}>{fmtNum(last.km)}</span><span style={{ left: `${(vmin / span) * 100}%` }}>{fmtNum(last.km + vmin)}</span><span style={{ left: `${(vmax / span) * 100}%` }}>{fmtNum(last.km + vmax)}</span><span style={{ left: '100%' }}>{fmtNum(last.km + span)}</span></div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 14, paddingTop: 16, borderTop: '1px solid var(--bd)' }}>
              <div style={{ width: 200 }}><NumField label="Số km hiện tại trên đồng hồ" money value={cur} onChange={(x) => setKm(x)} /></div>
              {kmText !== null && kmText !== v.currentKm && <button className="btn sm" onClick={() => { update((d) => { d.vehicle.currentKm = kmText; d.vehicle.currentKmDate = todayISO(); return d; }); setKm(null); }}>Lưu số km</button>}
              <div style={{ flex: 1, minWidth: 220, paddingBottom: 10 }}>{msg}{v.currentKmDate && kmText === null ? <span className="note"> (ghi ngày {fmtDate(v.currentKmDate)})</span> : null}</div>
            </div>
          </> : <Empty icon={Droplet} text="Chưa ghi lần thay nhớt nào." action={<button className="btn primary" onClick={() => open('oil')}><Plus /> Ghi lần thay nhớt</button>} />}
        </section>
        <div className="col">
          <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 className="h2" style={{ fontSize: 15 }}>Khoảng thay nhớt của bạn</h2>
            <div className="form-grid">
              <NumField label="Từ (km)" money value={v.oilMin} onChange={(x) => update((d) => { d.vehicle.oilMin = x || 0; return d; })} />
              <NumField label="Đến (km)" money value={v.oilMax} onChange={(x) => update((d) => { d.vehicle.oilMax = x || 0; return d; })} />
            </div>
            <span className="note">Chỉ hiển thị để bạn tự canh, không bật nhắc nhở.</span>
          </section>
          <div className="grid3" style={{ gap: 10 }}>
            <Kpi compact label={`Năm ${year}`} value={`${yLogs.length} lần`} />
            <Kpi compact label="Chi cho nhớt" value={fmtMoney(yLogs.reduce((a, l) => a + (Number(l.cost) || 0), 0))} />
            <Kpi compact label="TB mỗi lần" value={avg.length ? `${fmtNum(Math.round(avg.reduce((a, b) => a + b, 0) / avg.length))} km` : '—'} />
          </div>
        </div>
      </div>
      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head pad"><h2>Lịch sử thay nhớt</h2><button className="btn sm" onClick={() => open('oil')}><Plus /> Ghi lần thay</button></div>
        {logs.length ? <div className="table">
          <div className="tr th" style={{ gridTemplateColumns: '110px 100px 100px minmax(0,1fr) 120px minmax(0,1fr) 76px' }}><span>Ngày</span><span>Số km</span><span>Đi được</span><span>Loại nhớt</span><span className="r">Chi phí</span><span>Nơi thay</span><span /></div>
          {logs.map((l, i) => (
            <div key={l.id} className="tr num" style={{ gridTemplateColumns: '110px 100px 100px minmax(0,1fr) 120px minmax(0,1fr) 76px' }}>
              <b style={{ fontWeight: 600 }}>{fmtDate(l.date)}</b><span data-l="Km">{fmtNum(l.km)}</span><span data-l="Đi được" className="mu">{gaps[i] ? `${fmtNum(gaps[i])} km` : '—'}</span><span data-l="Nhớt">{l.oil || '—'}</span><span className="r">{l.cost ? fmtMoney(l.cost) : '—'}</span><span className="mu">{l.place || '—'}{l.note ? ` · ${l.note}` : ''}</span>
              <span className="actions" style={{ gap: 2 }}><button className="icon-btn" aria-label="Sửa" onClick={() => open('oil', l)}><Pencil /></button><button className="icon-btn danger" aria-label="Xóa" onClick={() => ask('Xóa lần thay nhớt này?') && update((d) => { d.vehicle.oilLogs = d.vehicle.oilLogs.filter((x) => x.id !== l.id); return d; })}><Trash2 /></button></span>
            </div>
          ))}
        </div> : <Empty text="Chưa có lịch sử." />}
      </section>
    </>
  );
}

function Repairs({ open }) {
  const { data, update } = useData();
  const [cat, setCat] = useState('all');
  const list = [...data.vehicle.repairs].filter((r) => cat === 'all' || r.category === cat).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const year = String(new Date().getFullYear());
  const used = [...new Set(data.vehicle.repairs.map((r) => r.category))];
  return (
    <>
      <div className="grid3">
        <Kpi label="Tổng số lần ghi" value={data.vehicle.repairs.length} />
        <Kpi label={`Chi phí năm ${year}`} value={fmtMoney(data.vehicle.repairs.filter((r) => r.date?.startsWith(year)).reduce((a, r) => a + (Number(r.cost) || 0), 0))} />
        <Kpi label="Còn bảo hành" value={data.vehicle.repairs.filter((r) => r.warrantyUntil && r.warrantyUntil >= todayISO()).length} sub="Phụ tùng còn hạn bảo hành" />
      </div>
      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head pad">
          <div className="pill-row"><button className={`pill ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>Tất cả</button>{used.map((c) => <button key={c} className={`pill ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>{c}</button>)}</div>
          <button className="btn sm" onClick={() => open('repair')}><Plus /> Ghi bảo trì</button>
        </div>
        {list.length ? <div className="table">
          <div className="tr th" style={{ gridTemplateColumns: '110px 90px minmax(0,1.6fr) 120px minmax(0,1fr) 76px' }}><span>Ngày</span><span>Số km</span><span>Sửa / thay gì</span><span className="r">Chi phí</span><span>Nơi sửa · bảo hành</span><span /></div>
          {list.map((r) => (
            <div key={r.id} className="tr num" style={{ gridTemplateColumns: '110px 90px minmax(0,1.6fr) 120px minmax(0,1fr) 76px' }}>
              <b style={{ fontWeight: 600 }}>{fmtDate(r.date)}</b><span data-l="Km">{r.km ? fmtNum(r.km) : '—'}</span>
              <span className="name">{r.title || r.category}<small>{r.category}{r.note ? ` · ${r.note}` : ''}</small></span>
              <span className="r">{r.cost ? fmtMoney(r.cost) : '—'}</span>
              <span className="mu">{r.place || '—'}{r.warrantyUntil ? <div className="note">BH đến {fmtDate(r.warrantyUntil)}</div> : null}</span>
              <span className="actions" style={{ gap: 2 }}><button className="icon-btn" aria-label="Sửa" onClick={() => open('repair', r)}><Pencil /></button><button className="icon-btn danger" aria-label="Xóa" onClick={() => ask('Xóa lần bảo trì này?') && update((d) => { d.vehicle.repairs = d.vehicle.repairs.filter((x) => x.id !== r.id); return d; })}><Trash2 /></button></span>
            </div>
          ))}
        </div> : <Empty icon={Wrench} text="Chưa ghi lần sửa chữa nào." />}
      </section>
    </>
  );
}

export default function Vehicle({ route }) {
  const { data, update } = useData();
  const [tab, setTab] = useState(route.tab || 'oil');
  const [modal, setModal] = useState(null);
  const open = (type, item) => setModal({ type, item });
  return (
    <div className="page">
      <PageHead eyebrow={[data.vehicle.name, data.vehicle.plate].filter(Boolean).join(' · ') || 'Xe của bạn'} title="Bảo trì xe">
        <button className="btn primary" onClick={() => open(tab === 'oil' ? 'oil' : 'repair')}><Plus /> {tab === 'oil' ? 'Ghi lần thay nhớt' : 'Ghi bảo trì'}</button>
      </PageHead>
      <Tabs label="Bảo trì xe" value={tab} onChange={setTab} tabs={[['oil', 'Thay nhớt'], ['repairs', 'Bảo trì & sửa chữa']]} />
      {tab === 'oil' ? <Oil open={open} /> : <Repairs open={open} />}
      {modal?.type === 'oil' && <OilModal item={modal.item} onClose={() => setModal(null)} />}
      {modal?.type === 'repair' && <RepairModal item={modal.item} onClose={() => setModal(null)} />}
    </div>
  );
}
