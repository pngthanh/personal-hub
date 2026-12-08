import React, { useState } from 'react';
import { Plus, Pencil, Trash2, BatteryMedium, ShieldCheck } from 'lucide-react';
import { useData } from '../lib/store.jsx';
import { fmtDate, todayISO, daysUntil } from '../lib/money.js';
import { uid } from '../lib/portal.js';
import { Modal, TextField, Field, SelectField, PageHead, Empty, ask } from '../components/ui.jsx';

const BATTERY = [['replacementDate', 'Ngày thay pin', 'date'], ['installationStatus', 'Tình trạng lắp'], ['modelName', 'Model pin'], ['ctLabel', 'CT Label'], ['ctChip', 'CT Chip'], ['barcode', 'Barcode'], ['mfgDate', 'Ngày sản xuất pin'], ['designCapacity', 'Dung lượng thiết kế (mAh)'], ['fullChargeCapacity', 'Dung lượng sạc đầy (mAh)'], ['cycleCount', 'Số lần sạc (cycle)'], ['temperature', 'Nhiệt độ']];
const KINDS = ['Điện thoại', 'Laptop', 'Máy tính bảng', 'Tai nghe', 'Đồng hồ', 'Phụ kiện', 'Khác'];

function DeviceModal({ item, onClose }) {
  const { update } = useData();
  const [f, setF] = useState(item || { name: '', kind: KINDS[0], model: '', serial: '', purchaseDate: '', shop: '', warrantyUntil: '', note: '', battery: {} });
  const [showBat, setShowBat] = useState(!!item && Object.values(item.battery || {}).some(Boolean));
  const setB = (k, v) => setF({ ...f, battery: { ...(f.battery || {}), [k]: v } });
  return (
    <Modal wide title={item ? 'Sửa thiết bị' : 'Thêm thiết bị'} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Hủy</button><button className="btn primary" disabled={!f.name.trim()} onClick={() => { update((d) => { if (item) d.devices = d.devices.map((x) => (x.id === item.id ? f : x)); else d.devices.push({ ...f, id: uid() }); return d; }); onClose(); }}>Lưu</button></>}>
      <div className="form-grid three">
        <TextField label="Tên thiết bị" value={f.name} onChange={(v) => setF({ ...f, name: v })} placeholder="vd iPhone 13" />
        <SelectField label="Loại" value={f.kind} onChange={(v) => setF({ ...f, kind: v })}>{KINDS.map((k) => <option key={k}>{k}</option>)}</SelectField>
        <TextField label="Model" value={f.model} onChange={(v) => setF({ ...f, model: v })} />
        <TextField label="Số serial / IMEI" value={f.serial} onChange={(v) => setF({ ...f, serial: v })} />
        <Field label="Ngày mua"><input type="date" value={f.purchaseDate || ''} onChange={(e) => setF({ ...f, purchaseDate: e.target.value })} /></Field>
        <Field label="Bảo hành đến"><input type="date" value={f.warrantyUntil || ''} onChange={(e) => setF({ ...f, warrantyUntil: e.target.value })} /></Field>
        <TextField className="span-all" label="Mua ở / nơi bảo hành" value={f.shop} onChange={(v) => setF({ ...f, shop: v })} />
        <Field label="Ghi chú" className="span-all"><textarea value={f.note || ''} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Số phiếu bảo hành, tình trạng máy…" /></Field>
      </div>
      <label className="check"><input type="checkbox" checked={showBat} onChange={(e) => setShowBat(e.target.checked)} /> Có thông tin pin (thay pin, dung lượng…)</label>
      {showBat && <div className="form-grid three">{BATTERY.map(([k, l, t]) => t === 'date' ? <Field key={k} label={l}><input type="date" value={f.battery?.[k] || ''} onChange={(e) => setB(k, e.target.value)} /></Field> : <TextField key={k} label={l} value={f.battery?.[k] || ''} onChange={(v) => setB(k, v)} />)}</div>}
    </Modal>
  );
}

export default function Devices() {
  const { data, update } = useData();
  const [modal, setModal] = useState(null);
  const today = todayISO();
  return (
    <div className="page">
      <PageHead eyebrow="Giữ thông tin pin, serial, phiếu bảo hành để đi bảo hành" title="Thiết bị & bảo hành"><button className="btn primary" onClick={() => setModal({})}><Plus /> Thêm thiết bị</button></PageHead>
      {data.devices.length ? <div className="device-grid">{data.devices.map((dv) => {
        const left = dv.warrantyUntil ? daysUntil(dv.warrantyUntil, today) : null;
        const bat = dv.battery || {};
        const health = Number(bat.fullChargeCapacity) && Number(bat.designCapacity) ? Math.round((Number(bat.fullChargeCapacity) / Number(bat.designCapacity)) * 100) : null;
        return (
          <section key={dv.id} className="card pad" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="card-head"><div><h2>{dv.name}</h2><div className="sub">{[dv.kind, dv.model].filter(Boolean).join(' · ')}</div></div><div className="actions" style={{ gap: 2 }}><button className="icon-btn" aria-label="Sửa" onClick={() => setModal({ item: dv })}><Pencil /></button><button className="icon-btn danger" aria-label="Xóa" onClick={() => ask(`Xóa thiết bị "${dv.name}"?`) && update((d) => { d.devices = d.devices.filter((x) => x.id !== dv.id); return d; })}><Trash2 /></button></div></div>
            <div>{left === null ? <span className="chip">Chưa ghi hạn bảo hành</span> : left >= 0 ? <span className="chip ok"><ShieldCheck size={12} /> Còn bảo hành {left} ngày · đến {fmtDate(dv.warrantyUntil)}</span> : <span className="chip">Hết bảo hành từ {fmtDate(dv.warrantyUntil)}</span>}</div>
            <dl className="kv num">
              {dv.serial && <><dt>Serial / IMEI</dt><dd>{dv.serial}</dd></>}
              {dv.purchaseDate && <><dt>Ngày mua</dt><dd>{fmtDate(dv.purchaseDate)}</dd></>}
              {dv.shop && <><dt>Nơi mua</dt><dd>{dv.shop}</dd></>}
              {BATTERY.filter(([k]) => bat[k]).map(([k, l, t]) => <React.Fragment key={k}><dt>{l}</dt><dd>{t === 'date' ? fmtDate(bat[k]) : bat[k]}</dd></React.Fragment>)}
              {health !== null && <><dt>Độ chai pin</dt><dd>{health}% dung lượng gốc</dd></>}
            </dl>
            {dv.note && <div className="callout" style={{ whiteSpace: 'pre-line' }}>{dv.note}</div>}
          </section>
        );
      })}</div> : <section className="card"><Empty icon={BatteryMedium} text="Chưa có thiết bị nào. Thông tin pin từ app cũ sẽ hiện ở đây khi bạn nhập file sao lưu cũ." action={<button className="btn primary" onClick={() => setModal({})}><Plus /> Thêm thiết bị</button>} /></section>}
      {modal && <DeviceModal item={modal.item} onClose={() => setModal(null)} />}
    </div>
  );
}
