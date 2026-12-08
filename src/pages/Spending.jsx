import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, Landmark, Repeat, CalendarDays } from 'lucide-react';
import { useData, useToast } from '../lib/store.jsx';
import { monthItems, loanStatus, thisMonth, addMonths, fmtMoney, fmtMonth, fmtDate, todayISO, daysInMonth, weekdayOf, daysUntil, relDays, monthOf, isVarying, amountAt, dateInMonth } from '../lib/money.js';
import { togglePaid } from '../lib/actions.js';
import { uid } from '../lib/portal.js';
import { Kpi, Progress, Empty, Modal, NumField, TextField, Field, SelectField, Tabs, PageHead, Seg, ask } from '../components/ui.jsx';
import { ExtraModal } from './Overview.jsx';

function LoanModal({ loan, onClose }) {
  const { update } = useData();
  const [f, setF] = useState(() => loan ? { ...loan, mode: isVarying(loan) ? 'varying' : 'equal', amounts: isVarying(loan) ? [...loan.amounts] : [] } : { name: '', lender: '', total: null, installment: null, periods: 1, dueDay: 1, startMonth: thisMonth(), note: '', mode: 'equal', amounts: [] });
  const set = (x) => setF((p) => {
    const n = { ...p, ...x };
    if (n.mode === 'equal' && ('total' in x || 'periods' in x) && n.total && n.periods && !('installment' in x)) n.installment = Math.round(n.total / n.periods);
    if (n.mode === 'varying') {
      const len = Math.max(1, Math.min(120, Number(n.periods) || 1));
      const a = [...(n.amounts || [])];
      while (a.length < len) a.push(a.length ? a[a.length - 1] : n.installment ?? null);
      n.amounts = a.slice(0, len);
    }
    return n;
  });
  const setAmt = (k, v) => setF((p) => { const a = [...p.amounts]; a[k] = v; return { ...p, amounts: a }; });
  const fillRest = (k) => setF((p) => ({ ...p, amounts: p.amounts.map((x, i) => (i > k ? p.amounts[k] : x)) }));
  const varying = f.mode === 'varying';
  const sum = varying ? f.amounts.reduce((a, x) => a + (Number(x) || 0), 0) : null;
  const ok = f.name.trim() && f.periods >= 1 && f.dueDay >= 1 && f.dueDay <= 31 && /^\d{4}-\d{2}$/.test(f.startMonth) && (varying ? f.amounts.length && f.amounts.every((x) => Number(x) >= 0) && sum > 0 : f.installment > 0);
  const end = f.startMonth && f.periods ? addMonths(f.startMonth, f.periods - 1) : null;
  const save = () => {
    update((d) => {
      const v = { ...f, name: f.name.trim(), needsSetup: false };
      if (varying) { v.amounts = f.amounts.map((x) => Number(x) || 0); v.installment = v.amounts[0]; v.total = sum; } else { delete v.amounts; v.total = f.total || f.installment * f.periods; }
      delete v.mode; delete v.paidBefore;
      if (loan) d.money.loans = d.money.loans.map((x) => (x.id === loan.id ? v : x));
      else { const id = uid(); d.money.loans.push({ ...v, id }); for (let k = 0; k < Math.min(f.paidBefore || 0, f.periods); k++) d.money.paid[`loan:${id}:${addMonths(f.startMonth, k)}`] = { at: new Date().toISOString(), amount: amountAt(v, k) }; }
      return d;
    });
    onClose();
  };
  return (
    <Modal wide={varying} title={loan ? 'Sửa khoản vay' : 'Thêm khoản vay / trả góp'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Hủy</button><button className="btn primary" disabled={!ok} onClick={save}>Lưu</button></>}>
      <div className="form-grid">
        <TextField className="span-all" label="Tên khoản vay" value={f.name} onChange={(v) => set({ name: v })} placeholder="vd SPayLater, Vay bạn A" />
        <TextField className="span-mobile" label="Vay của ai / ở đâu" value={f.lender} onChange={(v) => set({ lender: v })} placeholder="vd Shopee" />
        <Field className="span-mobile" label="Số tiền mỗi kỳ"><Seg label="Kiểu trả" value={f.mode} onChange={(v) => set({ mode: v })} options={[['equal', 'Bằng nhau'], ['varying', 'Mỗi kỳ khác nhau']]} /></Field>
        <NumField label="Số kỳ trả" value={f.periods} onChange={(v) => set({ periods: v })} hint="Trả 1 lần thì để 1" />
        <NumField label="Ngày phải trả hằng tháng" value={f.dueDay} onChange={(v) => set({ dueDay: v })} hint="vd 5 = ngày 5 mỗi tháng" />
        <Field className="span-mobile" label="Tháng trả kỳ đầu tiên" hint={end ? `Kỳ cuối: ${fmtMonth(end)}` : ''}><input type="month" value={f.startMonth} onChange={(e) => set({ startMonth: e.target.value })} /></Field>
        {!varying && <NumField label="Tổng số tiền phải trả (₫)" money value={f.total} onChange={(v) => set({ total: v })} />}
        {!varying && <NumField label="Tiền mỗi kỳ (₫)" money value={f.installment} onChange={(v) => set({ installment: v })} hint="Tự tính từ tổng ÷ số kỳ, sửa được" />}
        {!loan && <NumField label="Đã trả trước đó bao nhiêu kỳ?" value={f.paidBefore ?? 0} onChange={(v) => set({ paidBefore: v })} hint="Các kỳ này tự đánh dấu đã trả" />}
        <TextField className={loan && !varying ? 'span-all' : ''} label="Ghi chú" value={f.note} onChange={(v) => set({ note: v })} />
      </div>
      {varying && <div style={{ border: '1px solid var(--bd)', borderRadius: 12, overflow: 'hidden' }}>
        <div className="tr th" style={{ gridTemplateColumns: '56px 130px minmax(0,1fr) 150px', borderTop: 0 }}><span>Kỳ</span><span>Hạn trả</span><span>Số tiền (₫)</span><span /></div>
        <div style={{ maxHeight: 320, overflow: 'auto' }}>
          {f.amounts.map((a, k) => { const ym = addMonths(f.startMonth, k); return (
            <div key={k} className="tr num" style={{ gridTemplateColumns: '56px 130px minmax(0,1fr) 150px', padding: '6px 20px' }}>
              <span>Kỳ {k + 1}</span><span className="mu">{fmtDate(dateInMonth(ym, f.dueDay))}</span>
              <NumField label="" money value={a} onChange={(v) => setAmt(k, v)} />
              {k < f.amounts.length - 1 ? <button className="link" onClick={() => fillRest(k)}>Dùng cho các kỳ sau</button> : <span />}
            </div>); })}
        </div>
        <div className="tr num" style={{ gridTemplateColumns: '56px 130px minmax(0,1fr) 150px', fontWeight: 700, borderBottom: 0 }}><span /><span>Tổng</span><span>{fmtMoney(sum)}</span><span /></div>
      </div>}
      {varying && <div className="note">Khi mua thêm và số tiền các tháng sau thay đổi, bấm sửa khoản vay rồi chỉnh số tiền từng kỳ.</div>}
    </Modal>
  );
}

function FixedModal({ item, onClose }) {
  const { update } = useData();
  const [f, setF] = useState(item || { name: '', amount: null, dueDay: 1, startMonth: thisMonth(), endMonth: '', active: true, note: '' });
  const ok = f.name.trim() && f.amount > 0 && f.dueDay >= 1 && f.dueDay <= 31;
  return (
    <Modal title={item ? 'Sửa khoản cố định' : 'Thêm khoản cố định hằng tháng'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Hủy</button><button className="btn primary" disabled={!ok} onClick={() => { update((d) => { const v = { ...f, name: f.name.trim(), needsSetup: false }; if (item) d.money.fixed = d.money.fixed.map((x) => (x.id === item.id ? v : x)); else d.money.fixed.push({ ...v, id: uid() }); return d; }); onClose(); }}>Lưu</button></>}>
      <div className="form-grid">
        <TextField className="span-all" label="Tên khoản" value={f.name} onChange={(v) => setF({ ...f, name: v })} placeholder="vd Internet, gửi xe, tiền điện thoại" />
        <NumField label="Số tiền mỗi tháng (₫)" money value={f.amount} onChange={(v) => setF({ ...f, amount: v })} />
        <NumField label="Ngày phải đóng" value={f.dueDay} onChange={(v) => setF({ ...f, dueDay: v })} />
        <Field label="Bắt đầu từ tháng"><input type="month" value={f.startMonth || ''} onChange={(e) => setF({ ...f, startMonth: e.target.value })} /></Field>
        <Field label="Kết thúc (để trống nếu không)"><input type="month" value={f.endMonth || ''} onChange={(e) => setF({ ...f, endMonth: e.target.value })} /></Field>
        <TextField className="span-all" label="Ghi chú" value={f.note} onChange={(v) => setF({ ...f, note: v })} />
      </div>
    </Modal>
  );
}

function SubModal({ item, onClose }) {
  const { update } = useData();
  const [f, setF] = useState(item || { name: '', price: null, cycle: 'month', anchorDate: todayISO(), autoRenew: true, method: '', active: true, note: '' });
  const ok = f.name.trim() && f.price >= 0 && f.anchorDate;
  return (
    <Modal title={item ? 'Sửa gói gia hạn' : 'Thêm gói dịch vụ / gia hạn'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Hủy</button><button className="btn primary" disabled={!ok} onClick={() => { update((d) => { const v = { ...f, name: f.name.trim() }; if (item) d.money.subscriptions = d.money.subscriptions.map((x) => (x.id === item.id ? v : x)); else d.money.subscriptions.push({ ...v, id: uid() }); return d; }); onClose(); }}>Lưu</button></>}>
      <div className="form-grid">
        <TextField className="span-all" label="Tên gói" value={f.name} onChange={(v) => setF({ ...f, name: v })} placeholder="vd iCloud+ 50 GB, eSIM, Spotify" />
        <NumField label="Giá mỗi lần gia hạn (₫)" money value={f.price} onChange={(v) => setF({ ...f, price: v })} />
        <SelectField label="Chu kỳ" value={f.cycle} onChange={(v) => setF({ ...f, cycle: v })}><option value="month">Hằng tháng</option><option value="year">Hằng năm</option></SelectField>
        <Field label="Ngày gia hạn (lần gần nhất hoặc sắp tới)" hint={f.cycle === 'month' ? `Gia hạn ngày ${Number(f.anchorDate.slice(8, 10))} mỗi tháng` : `Gia hạn ngày ${fmtDate(f.anchorDate).slice(0, 5)} mỗi năm`}><input type="date" value={f.anchorDate} onChange={(e) => setF({ ...f, anchorDate: e.target.value })} /></Field>
        <TextField label="Trả bằng" value={f.method} onChange={(v) => setF({ ...f, method: v })} placeholder="vd thẻ Visa, MoMo" />
        <label className="check span-all"><input type="checkbox" checked={f.autoRenew} onChange={(e) => setF({ ...f, autoRenew: e.target.checked })} /> Tự động gia hạn (tự trừ tiền)</label>
      </div>
    </Modal>
  );
}

function Calendar({ ym, items }) {
  const first = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1, 1).getDay();
  const lead = (first + 6) % 7, n = daysInMonth(ym), today = todayISO();
  const by = {};
  for (const i of items) { const d = Number(i.date.slice(8, 10)); by[d] = by[d] || []; by[d].push(i); }
  const cells = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  return (
    <section className="card pad" style={{ paddingBottom: 14 }}>
      <h2 className="h2" style={{ fontSize: 15, marginBottom: 12 }}>Lịch {fmtMonth(ym).toLowerCase()}</h2>
      <div className="cal-head"><span>T2</span><span>T3</span><span>T4</span><span>T5</span><span>T6</span><span>T7</span><span>CN</span></div>
      <div className="cal num">{cells.map((d, i) => {
        if (!d) return <div key={i} />;
        const its = by[d] || [], iso = `${ym}-${String(d).padStart(2, '0')}`;
        const done = its.length && its.every((x) => x.paid);
        return <div key={i} className={`${its.length ? 'due' : ''} ${done ? 'done' : ''} ${iso === today ? 'today' : ''}`} title={its.map((x) => `${x.name}: ${fmtMoney(x.amount)}`).join('\n')}>{d}{its.length ? <i /> : null}</div>;
      })}</div>
    </section>
  );
}

function Monthly({ ym, setYm, openModal }) {
  const { data, update } = useData();
  const items = useMemo(() => monthItems(data, ym), [data, ym]);
  const total = items.reduce((a, i) => a + i.amount, 0), paid = items.filter((i) => i.paid).reduce((a, i) => a + i.amount, 0);
  const loans = data.money.loans.filter((l) => !l.archived).map((l) => ({ l, st: loanStatus(data, l) })).filter((x) => x.st.left > 0);
  const nextUnpaid = items.find((i) => !i.paid);
  const today = todayISO();
  return (
    <>
      <div className="grid4">
        <Kpi label={`Tổng phải chi ${fmtMonth(ym).toLowerCase()}`} value={fmtMoney(total)} sub={`${items.length} khoản`} />
        <Kpi label="Đã đóng" value={fmtMoney(paid)} tone="ok" sub={`${items.filter((i) => i.paid).length} / ${items.length} khoản`} />
        <Kpi label="Còn phải đóng" value={fmtMoney(total - paid)} sub={nextUnpaid ? `Gần nhất: ngày ${Number(nextUnpaid.date.slice(8))} (${nextUnpaid.name})` : 'Đã đóng hết'} />
        <Kpi label="Nợ vay còn lại" value={fmtMoney(loans.reduce((a, x) => a + x.st.left, 0))} sub={`${loans.length} khoản vay đang trả`} />
      </div>
      <div className="split">
        <section className="card" style={{ overflow: 'hidden' }}>
          <div className="card-head pad"><div><h2>Các khoản {fmtMonth(ym).toLowerCase()}</h2><div className="sub">Xếp theo ngày phải đóng · bấm để đánh dấu đã đóng</div></div></div>
          {items.length ? <div className="table">
            <div className="tr th" style={{ gridTemplateColumns: '64px minmax(0,1fr) 96px 130px 116px' }}><span>Ngày</span><span>Khoản</span><span>Loại</span><span className="r">Số tiền</span><span /></div>
            {items.map((it) => {
              const dd = daysUntil(it.date, today);
              return (
                <div key={it.key} className={`tr pay ${it.paid ? 'dim' : ''}`} style={{ gridTemplateColumns: '64px minmax(0,1fr) 96px 130px 116px' }}>
                  <div className="num"><div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.2 }}>{it.date.slice(8, 10)}</div><div className="note">{weekdayOf(it.date)}</div></div>
                  <span className="name" style={{ fontWeight: 600, cursor: it.kind === 'extra' || it.kind === 'loan' ? 'pointer' : undefined }} title={it.kind === 'extra' || it.kind === 'loan' ? 'Bấm để sửa' : undefined} onClick={it.kind === 'extra' ? () => openModal('extra', data.money.extras.find((x) => x.id === it.ref)) : it.kind === 'loan' ? () => openModal('loan', data.money.loans.find((x) => x.id === it.ref)) : undefined}>{it.name}<small>{it.sub}{!it.paid && monthOf(today) === ym ? ` · ${relDays(dd)}` : ''}</small></span>
                  <span><span className="chip">{it.kindLabel}</span></span>
                  <span className="r num" style={{ fontWeight: 600 }}>{fmtMoney(it.amount)}{it.estimated ? '*' : ''}</span>
                  <button className={`paid-btn ${it.paid ? 'on' : ''}`} aria-pressed={it.paid} onClick={() => togglePaid(update, it)}>{it.paid ? '✓ Đã đóng' : 'Đánh dấu'}</button>
                </div>
              );
            })}
            <div className="tr" style={{ gridTemplateColumns: '64px minmax(0,1fr) 96px 130px 116px', fontWeight: 700, border: 0 }}><span /><span>Tổng</span><span /><span className="r num">{fmtMoney(total)}</span><span /></div>
          </div> : <Empty icon={CalendarDays} text="Tháng này chưa có khoản nào." action={<button className="btn primary" onClick={() => openModal('menu')}><Plus /> Thêm khoản</button>} />}
          {items.some((i) => i.estimated) && <div className="note" style={{ padding: '0 20px 14px' }}>* Tiền trọ tạm tính theo giá phòng. Ghi điện nước ở mục Nhà trọ để ra số chính xác.</div>}
        </section>
        <div className="col">
          <Calendar ym={ym} items={items} />
          <section className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 className="h2" style={{ fontSize: 15 }}>Khoản vay đang trả</h2>
            {loans.length ? loans.map(({ l, st }) => (
              <div key={l.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13 }}><b style={{ fontWeight: 600 }}>{l.name}</b><span className="mu num">đã trả {st.paidCount}/{st.n} kỳ</span></div>
                <Progress pct={(st.paidSum / st.total) * 100} />
                <div className="note num" style={{ display: 'flex', justifyContent: 'space-between', gap: '2px 10px', flexWrap: 'wrap' }}><span>Ngày {l.dueDay} hằng tháng · {st.next ? `kỳ tới ${fmtMoney(st.next.amount)}` : 'đã trả hết'}</span><span>còn {fmtMoney(st.left)}</span></div>
              </div>
            )) : <div className="note">Không có khoản vay nào đang trả.</div>}
          </section>
        </div>
      </div>
    </>
  );
}

function Loans({ openModal }) {
  const { data, update } = useData();
  const [openId, setOpenId] = useState(null);
  const all = data.money.loans.map((l) => ({ l, st: loanStatus(data, l) }));
  if (!all.length) return <section className="card"><Empty icon={Landmark} text="Chưa có khoản vay nào. Thêm SPayLater, vay bạn bè… để app tự xếp lịch trả từng tháng." action={<button className="btn primary" onClick={() => openModal('loan')}><Plus /> Thêm khoản vay</button>} /></section>;
  return (
    <div className="col">
      {all.map(({ l, st }) => (
        <section className="card" key={l.id} style={{ overflow: 'hidden' }}>
          <div className="card-head pad">
            <div style={{ minWidth: 0 }}><h2>{l.name} {st.left === 0 && <span className="chip ok">Đã trả xong</span>} {l.needsSetup && <span className="chip wa">Cần đặt ngày trả</span>}</h2><div className="sub num">{l.lender ? `${l.lender} · ` : ''}{isVarying(l) ? 'mỗi kỳ khác nhau' : `${fmtMoney(l.installment)}/kỳ`} · ngày {l.dueDay} hằng tháng · {fmtMonth(l.startMonth)} → {fmtMonth(addMonths(l.startMonth, (l.periods || 1) - 1))}</div></div>
            <div className="actions"><button className="icon-btn" aria-label="Sửa" onClick={() => openModal('loan', l)}><Pencil /></button><button className="icon-btn danger" aria-label="Xóa" onClick={() => ask(`Xóa khoản vay "${l.name}" và lịch trả của nó?`) && update((d) => { d.money.loans = d.money.loans.filter((x) => x.id !== l.id); for (const k of Object.keys(d.money.paid)) if (k.startsWith(`loan:${l.id}:`)) delete d.money.paid[k]; return d; })}><Trash2 /></button></div>
          </div>
          <div style={{ padding: '0 20px 16px', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 16, alignItems: 'center' }}>
            <div><Progress pct={(st.paidSum / st.total) * 100} /><div className="note num" style={{ marginTop: 6 }}>Đã trả {fmtMoney(st.paidSum)} / {fmtMoney(st.total)} · {st.paidCount}/{st.n} kỳ{st.next ? ` · kỳ tới ${fmtDate(st.next.date)}` : ''}</div></div>
            <div className="r"><div className="note">Còn nợ</div><div className="num" style={{ fontSize: 20, fontWeight: 700 }}>{fmtMoney(st.left)}</div></div>
          </div>
          <button className={`sem-toggle ${openId === l.id ? 'open' : ''}`} style={{ borderTop: '1px solid var(--bd)', borderBottom: 0 }} onClick={() => setOpenId(openId === l.id ? null : l.id)}><ChevronRight aria-hidden="true" /><b>Lịch trả từng kỳ</b></button>
          {openId === l.id && <div className="table">{st.rows.map((r) => (
            <div key={r.key} className={`tr num ${r.paid ? 'dim' : ''}`} style={{ gridTemplateColumns: '60px minmax(0,1fr) 130px 116px', borderTop: '1px solid var(--bd)', borderBottom: 0 }}>
              <span>Kỳ {r.k}</span><span>{fmtDate(r.date)} · {weekdayOf(r.date)}</span><span className="r" style={{ fontWeight: 600 }}>{fmtMoney(r.amount)}</span>
              <button className={`paid-btn ${r.paid ? 'on' : ''}`} onClick={() => togglePaid(update, r)}>{r.paid ? '✓ Đã trả' : 'Đánh dấu'}</button>
            </div>
          ))}</div>}
        </section>
      ))}
    </div>
  );
}

function Recurring({ openModal }) {
  const { data, update } = useData();
  const today = todayISO();
  const nextOf = (s) => {
    let ym = thisMonth();
    for (let k = 0; k < 14; k++) { const its = monthItems({ ...data, money: { ...data.money, loans: [], fixed: [], extras: [], subscriptions: [s] }, rent: {} }, addMonths(ym, k)); const it = its.find((i) => i.date >= today); if (it) return it.date; }
    return null;
  };
  return (
    <div className="grid2" style={{ alignItems: 'start' }}>
      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head pad"><div><h2>Gói dịch vụ & gia hạn</h2><div className="sub">eSIM, iCloud+… hiện ở tháng có ngày gia hạn</div></div><button className="btn sm" onClick={() => openModal('sub')}><Plus /> Thêm gói</button></div>
        {data.money.subscriptions.length ? data.money.subscriptions.map((s) => { const n = nextOf(s); return (
          <div key={s.id} className={`tr ${s.active === false ? 'dim' : ''}`} style={{ gridTemplateColumns: 'minmax(0,1fr) 120px 76px', borderTop: '1px solid var(--bd)', borderBottom: 0 }}>
            <span className="name">{s.name} {s.autoRenew && <span className="chip ac">Tự gia hạn</span>}<small className="num">{fmtMoney(s.price)}/{s.cycle === 'year' ? 'năm' : 'tháng'}{s.method ? ` · ${s.method}` : ''}</small></span>
            <span className="num" style={{ fontSize: 13 }}>{n ? <>{fmtDate(n)}<div className="note">{relDays(daysUntil(n, today))}</div></> : '—'}</span>
            <span className="actions" style={{ gap: 2 }}><button className="icon-btn" aria-label="Sửa" onClick={() => openModal('sub', s)}><Pencil /></button><button className="icon-btn danger" aria-label="Xóa" onClick={() => ask(`Xóa gói "${s.name}"?`) && update((d) => { d.money.subscriptions = d.money.subscriptions.filter((x) => x.id !== s.id); return d; })}><Trash2 /></button></span>
          </div>); }) : <Empty icon={Repeat} text="Chưa có gói nào." />}
      </section>
      <section className="card" style={{ overflow: 'hidden' }}>
        <div className="card-head pad"><div><h2>Khoản cố định hằng tháng</h2><div className="sub">Internet, gửi xe… lặp lại mỗi tháng cùng ngày</div></div><button className="btn sm" onClick={() => openModal('fixed')}><Plus /> Thêm khoản</button></div>
        {data.money.fixed.length ? data.money.fixed.map((f) => (
          <div key={f.id} className={`tr ${f.active === false ? 'dim' : ''}`} style={{ gridTemplateColumns: 'minmax(0,1fr) 120px 76px', borderTop: '1px solid var(--bd)', borderBottom: 0 }}>
            <span className="name">{f.name} {f.needsSetup && <span className="chip wa">Cần đặt ngày</span>}<small className="num">Từ {fmtMonth(f.startMonth || thisMonth())}{f.endMonth ? ` đến ${fmtMonth(f.endMonth)}` : ''}</small></span>
            <span className="num" style={{ fontSize: 13 }}>{fmtMoney(f.amount)}<div className="note">ngày {f.dueDay} hằng tháng</div></span>
            <span className="actions" style={{ gap: 2 }}><button className="icon-btn" aria-label="Sửa" onClick={() => openModal('fixed', f)}><Pencil /></button><button className="icon-btn danger" aria-label="Xóa" onClick={() => ask(`Xóa khoản "${f.name}"?`) && update((d) => { d.money.fixed = d.money.fixed.filter((x) => x.id !== f.id); return d; })}><Trash2 /></button></span>
          </div>)) : <Empty icon={Repeat} text="Chưa có khoản cố định nào." />}
      </section>
    </div>
  );
}

function History({ go }) {
  const { data } = useData();
  const months = useMemo(() => {
    const out = [];
    for (let k = 0; k < 12; k++) { const ym = addMonths(thisMonth(), -k); const its = monthItems(data, ym); if (its.length) out.push({ ym, its, total: its.reduce((a, i) => a + i.amount, 0), paid: its.filter((i) => i.paid).reduce((a, i) => a + i.amount, 0) }); }
    return out;
  }, [data]);
  const max = Math.max(1, ...months.map((m) => m.total));
  if (!months.length) return <section className="card"><Empty text="Chưa có lịch sử chi tiêu." /></section>;
  return (
    <section className="card" style={{ overflow: 'hidden' }}>
      <div className="card-head pad"><div><h2>12 tháng gần nhất</h2><div className="sub">Bấm một tháng để xem chi tiết</div></div></div>
      <div className="tr th" style={{ gridTemplateColumns: '120px minmax(0,1fr) 140px 140px 100px' }}><span>Tháng</span><span>Tổng</span><span className="r">Phải chi</span><span className="r">Đã đóng</span><span className="r">Chưa đóng</span></div>
      {months.map((m) => (
        <div key={m.ym} className="tr click num" style={{ gridTemplateColumns: '120px minmax(0,1fr) 140px 140px 100px' }} onClick={() => go(m.ym)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && go(m.ym)}>
          <b style={{ fontWeight: 600 }}>{fmtMonth(m.ym)}</b>
          <Progress pct={(m.total / max) * 100} />
          <span className="r">{fmtMoney(m.total)}</span><span className="r" style={{ color: 'var(--ok)' }}>{fmtMoney(m.paid)}</span><span className="r">{m.its.filter((i) => !i.paid).length} khoản</span>
        </div>
      ))}
    </section>
  );
}

export default function Spending({ route }) {
  const [tab, setTab] = useState(route.tab || 'monthly');
  const [ym, setYm] = useState(route.month || thisMonth());
  const [modal, setModal] = useState(null);
  const openModal = (type, item) => setModal({ type, item });
  const close = () => setModal(null);
  return (
    <div className="page">
      <PageHead eyebrow="Trả góp, tiền trọ, gói gia hạn · gom theo từng tháng" title="Chi tiêu">
        {tab === 'monthly' && <div className="actions" style={{ gap: 0, border: '1px solid var(--bd)', borderRadius: 10, background: 'var(--sf)', height: 40 }}>
          <button className="icon-btn" style={{ height: 38, width: 40 }} aria-label="Tháng trước" onClick={() => setYm(addMonths(ym, -1))}><ChevronLeft /></button>
          <button className="link num" style={{ color: 'var(--tx)', fontWeight: 600, padding: '0 8px' }} onClick={() => setYm(thisMonth())} title="Về tháng này">{fmtMonth(ym)}</button>
          <button className="icon-btn" style={{ height: 38, width: 40 }} aria-label="Tháng sau" onClick={() => setYm(addMonths(ym, 1))}><ChevronRight /></button>
        </div>}
        <button className="btn primary" onClick={() => openModal('menu')}><Plus /> Thêm khoản</button>
      </PageHead>
      <Tabs label="Chi tiêu" value={tab} onChange={setTab} tabs={[['monthly', 'Hàng tháng'], ['loans', 'Khoản vay'], ['recurring', 'Gói dịch vụ & cố định'], ['history', 'Lịch sử']]} />
      {tab === 'monthly' && <Monthly ym={ym} setYm={setYm} openModal={openModal} />}
      {tab === 'loans' && <Loans openModal={openModal} />}
      {tab === 'recurring' && <Recurring openModal={openModal} />}
      {tab === 'history' && <History go={(m) => { setYm(m); setTab('monthly'); }} />}
      {modal?.type === 'menu' && <Modal title="Thêm khoản gì?" onClose={close}>
        <div className="col" style={{ gap: 10 }}>
          {[['loan', 'Khoản vay / trả góp', 'SPayLater, vay bạn… trả theo kỳ, mỗi tháng 1 ngày cố định'], ['sub', 'Gói dịch vụ / gia hạn', 'eSIM, iCloud+… tự gia hạn theo tháng hoặc năm'], ['fixed', 'Khoản cố định hằng tháng', 'Internet, gửi xe… cùng số tiền, cùng ngày mỗi tháng'], ['extra', 'Khoản phát sinh 1 lần', 'Chi một lần vào một ngày cụ thể']].map(([k, t, d]) => (
            <button key={k} className="imp" style={{ textAlign: 'left', border: '1px solid var(--bd)' }} onClick={() => openModal(k)}><div><div style={{ fontWeight: 600 }}>{t}</div><div className="note">{d}</div></div></button>
          ))}
          <div className="note">Tiền trọ hằng tháng tự hiện ở đây sau khi bạn cài giá phòng ở mục Nhà trọ.</div>
        </div>
      </Modal>}
      {modal?.type === 'loan' && <LoanModal loan={modal.item} onClose={close} />}
      {modal?.type === 'fixed' && <FixedModal item={modal.item} onClose={close} />}
      {modal?.type === 'sub' && <SubModal item={modal.item} onClose={close} />}
      {modal?.type === 'extra' && <ExtraModal initial={modal.item} onClose={close} />}
    </div>
  );
}
