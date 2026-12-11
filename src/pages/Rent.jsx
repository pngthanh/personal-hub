import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Pencil, Zap, Droplets, House } from 'lucide-react';
import { useData, useToast } from '../lib/store.jsx';
import { rentBill, fmtMoney, fmtMonth, thisMonth, addMonths, fmtNum } from '../lib/money.js';
import { uid } from '../lib/portal.js';
import { NumField, Field, PageHead, Seg, Empty, ask } from '../components/ui.jsx';

export default function Rent() {
  const { data, update } = useData();
  const toast = useToast();
  const r = data.rent;
  const readings = useMemo(() => [...r.readings].sort((a, b) => b.month.localeCompare(a.month)), [r.readings]);
  const defaultMonth = () => { const last = readings[0]?.month; if (!last) return thisMonth(); const nx = addMonths(last, 1); return nx > thisMonth() ? thisMonth() : nx; };
  const blank = (month) => {
    const ex = r.readings.find((x) => x.month === month);
    if (ex) return { ...ex, editingId: ex.id };
    const prev = r.readings.find((x) => x.month === addMonths(month, -1));
    return { month, elecOld: prev ? prev.elecNew : null, waterOld: prev ? prev.waterNew : null, elecNew: null, waterNew: null, auto: !!prev };
  };
  const [f, setF] = useState(() => blank(defaultMonth()));
  const [unlock, setUnlock] = useState(false);
  const setR = (x) => update((d) => { Object.assign(d.rent, x); return d; });
  const prices = f.editingId ? { roomPrice: f.roomPrice, elecPrice: f.elecPrice, waterPrice: f.waterPrice, extras: f.extras || [] } : { roomPrice: r.roomPrice, elecPrice: r.elecPrice, waterPrice: r.waterPrice, extras: r.extras };
  const bill = rentBill({ ...f, ...prices });
  const valid = f.month && f.elecNew !== null && f.waterNew !== null && f.elecOld !== null && f.waterOld !== null && f.elecNew >= f.elecOld && f.waterNew >= f.waterOld;
  const save = () => {
    update((d) => {
      const rec = { id: f.editingId || uid(), month: f.month, elecOld: f.elecOld, elecNew: f.elecNew, waterOld: f.waterOld, waterNew: f.waterNew, ...prices };
      d.rent.readings = [...d.rent.readings.filter((x) => x.month !== f.month && x.id !== rec.id), rec];
      return d;
    });
    toast(`Đã lưu điện nước ${fmtMonth(f.month).toLowerCase()}: ${fmtMoney(bill.total)}.`);
    const next = addMonths(f.month, 1);
    setUnlock(false);
    setF({ month: next, elecOld: f.elecNew, waterOld: f.waterNew, elecNew: null, waterNew: null, auto: true });
  };
  const payMonth = addMonths(f.month, r.billOffset ?? 1);
  const lockedOld = f.auto && !unlock && !f.editingId;
  return (
    <div className="page">
      <PageHead eyebrow="Tiền phòng, điện, nước · tự lấy số cũ từ tháng trước" title="Nhà trọ" />
      <div className="split" style={{ gridTemplateColumns: 'minmax(0,1fr) 380px' }}>
        <div className="col">
          <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card-head"><div><h2>{f.editingId ? 'Sửa chỉ số' : 'Ghi chỉ số điện nước'}</h2><div className="sub">Số cũ tự lấy từ số mới của tháng trước, bạn chỉ cần nhập số mới</div></div>
              <Field label="Tháng"><input type="month" value={f.month} onChange={(e) => { setUnlock(false); setF(blank(e.target.value)); }} className="month-in" /></Field></div>
            <div className="form-grid four">
              <NumField label="Điện cũ (số)" value={f.elecOld} readOnly={lockedOld} onChange={(v) => setF({ ...f, elecOld: v })} hint={lockedOld ? `Lấy từ ${fmtMonth(addMonths(f.month, -1)).toLowerCase()}` : ''} />
              <NumField label="Điện mới (số)" value={f.elecNew} onChange={(v) => setF({ ...f, elecNew: v })} placeholder="Số mới" />
              <NumField label="Nước cũ (khối)" value={f.waterOld} readOnly={lockedOld} onChange={(v) => setF({ ...f, waterOld: v })} hint={lockedOld ? `Lấy từ ${fmtMonth(addMonths(f.month, -1)).toLowerCase()}` : ''} />
              <NumField label="Nước mới (khối)" value={f.waterNew} onChange={(v) => setF({ ...f, waterNew: v })} placeholder="Số mới" />
            </div>
            {lockedOld && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setUnlock(true)}>Sửa số cũ (khi thay đồng hồ hoặc chủ trọ ghi khác)</button>}
            {(f.elecNew !== null && f.elecOld !== null && f.elecNew < f.elecOld) || (f.waterNew !== null && f.waterOld !== null && f.waterNew < f.waterOld) ? <div className="callout wa">Số mới đang nhỏ hơn số cũ, kiểm tra lại giúp mình.</div> : null}
            <div className="grid4" style={{ gap: 10 }}>
              <div className="callout"><div className="note">Phòng</div><b className="num">{fmtMoney(bill.room)}</b></div>
              <div className="callout"><div className="note"><Zap size={12} /> Điện {bill.eu} số × {fmtNum(prices.elecPrice)}</div><b className="num">{fmtMoney(bill.elec)}</b></div>
              <div className="callout"><div className="note"><Droplets size={12} /> Nước {bill.wu} khối × {fmtNum(prices.waterPrice)}</div><b className="num">{fmtMoney(bill.water)}</b></div>
              <div className="callout"><div className="note">Phí khác</div><b className="num">{fmtMoney(bill.extras)}</b></div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
              <div><div className="note">Tổng tiền trọ {fmtMonth(f.month).toLowerCase()} · đóng ngày {r.dueDay || 5}/{Number(payMonth.slice(5))}</div><div className="num" style={{ fontSize: 28, fontWeight: 700 }}>{fmtMoney(bill.total)}</div></div>
              <div className="actions">{f.editingId && <button className="btn" onClick={() => setF(blank(defaultMonth()))}>Hủy sửa</button>}<button className="btn primary" disabled={!valid} onClick={save}>Lưu {fmtMonth(f.month).toLowerCase()}</button></div>
            </div>
          </section>
          <section className="card" style={{ overflow: 'hidden' }}>
            <div className="card-head pad"><h2>Lịch sử</h2><span className="note">{readings.length} tháng</span></div>
            {readings.length ? <div className="table">
              <div className="tr th" style={{ gridTemplateColumns: '120px minmax(0,1fr) minmax(0,1fr) 130px 76px' }}><span>Tháng</span><span>Điện</span><span>Nước</span><span className="r">Tổng</span><span /></div>
              {readings.map((x) => { const b = rentBill(x); return (
                <div key={x.id} className="tr num" style={{ gridTemplateColumns: '120px minmax(0,1fr) minmax(0,1fr) 130px 76px' }}>
                  <b style={{ fontWeight: 600 }}>{fmtMonth(x.month)}</b>
                  <span data-l="Điện">{fmtNum(x.elecOld)} → {fmtNum(x.elecNew)} <span className="mu">· {b.eu} số</span></span>
                  <span data-l="Nước">{fmtNum(x.waterOld)} → {fmtNum(x.waterNew)} <span className="mu">· {b.wu} khối</span></span>
                  <span className="r" style={{ fontWeight: 600 }}>{fmtMoney(b.total)}</span>
                  <span className="actions" style={{ gap: 2 }}><button className="icon-btn" aria-label="Sửa" onClick={() => { setUnlock(true); setF({ ...x, editingId: x.id }); }}><Pencil /></button><button className="icon-btn danger" aria-label="Xóa" onClick={() => ask(`Xóa chỉ số ${fmtMonth(x.month).toLowerCase()}?`) && update((d) => { d.rent.readings = d.rent.readings.filter((y) => y.id !== x.id); return d; })}><Trash2 /></button></span>
                </div>); })}
            </div> : <Empty icon={House} text="Chưa ghi tháng nào. Lần đầu nhập cả số cũ và số mới, các tháng sau số cũ tự điền." />}
          </section>
        </div>
        <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div><h2 className="h2">Giá & hạn đóng</h2><div className="sub">Áp dụng cho các tháng ghi mới. Tháng đã lưu giữ nguyên giá cũ.</div></div>
          <NumField label="Tiền phòng mỗi tháng (₫)" money value={r.roomPrice} onChange={(v) => setR({ roomPrice: v || 0 })} />
          <div className="form-grid">
            <NumField label="Giá điện (₫/số)" money value={r.elecPrice} onChange={(v) => setR({ elecPrice: v || 0 })} />
            <NumField label="Giá nước (₫/khối)" money value={r.waterPrice} onChange={(v) => setR({ waterPrice: v || 0 })} />
          </div>
          <NumField label="Ngày đóng tiền hằng tháng" value={r.dueDay} onChange={(v) => setR({ dueDay: Math.min(31, Math.max(1, v || 1)) })} />
          <Field label="Tiền của tháng nào đóng vào ngày đó?"><Seg label="Kỳ đóng" value={r.billOffset ?? 1} onChange={(v) => setR({ billOffset: v })} options={[[1, 'Tháng trước'], [0, 'Tháng hiện tại']]} /></Field>
          <div className="note">Ví dụ: điện nước tháng 11 đóng vào ngày {r.dueDay || 5}/{(r.billOffset ?? 1) ? 12 : 11}. Khoản này tự hiện ở mục Chi tiêu.</div>
          <div style={{ borderTop: '1px solid var(--bd)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="card-head"><b style={{ fontWeight: 600 }}>Phí khác hằng tháng</b><button className="link" onClick={() => setR({ extras: [...r.extras, { id: uid(), name: '', amount: 0 }] })}><Plus size={13} /> Thêm phí</button></div>
            {r.extras.map((x, i) => (
              <div key={x.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 120px 34px', gap: 8, alignItems: 'end' }}>
                <Field label={i === 0 ? 'Tên phí' : ''}><input value={x.name} placeholder="vd Wifi, rác" onChange={(e) => setR({ extras: r.extras.map((y) => (y.id === x.id ? { ...y, name: e.target.value } : y)) })} /></Field>
                <NumField label={i === 0 ? 'Số tiền' : ''} money value={x.amount} onChange={(v) => setR({ extras: r.extras.map((y) => (y.id === x.id ? { ...y, amount: v || 0 } : y)) })} />
                <button className="icon-btn danger" aria-label="Xóa phí" style={{ marginBottom: 3 }} onClick={() => setR({ extras: r.extras.filter((y) => y.id !== x.id) })}><Trash2 /></button>
              </div>
            ))}
            {!r.extras.length && <div className="note">Chưa có (wifi, rác, giữ xe…).</div>}
          </div>
        </section>
      </div>
    </div>
  );
}
