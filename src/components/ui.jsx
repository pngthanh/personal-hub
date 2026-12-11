import React, { useEffect, useRef, useState } from 'react';
import { X, Inbox } from 'lucide-react';
import { parseNum } from '../lib/money.js';

export function Modal({ title, onClose, children, footer, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', k);
    ref.current?.querySelector('input,select,textarea')?.focus();
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head"><h3>{title}</h3>{onClose && <button className="icon-btn" aria-label="Đóng" onClick={onClose}><X /></button>}</div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export const Field = ({ label, hint, children, className = '' }) => (
  <label className={`field ${className}`}><span>{label}</span>{children}{hint && <span className="hint">{hint}</span>}</label>
);

export function TextField({ label, value, onChange, hint, className, ...p }) {
  return <Field label={label} hint={hint} className={className}><input value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...p} /></Field>;
}

/** Ô số: gõ "1.500.000" hay "1500000" đều được; money=true thì tự thêm dấu chấm. */
export function NumField({ label, value, onChange, money, decimals, hint, className, placeholder, readOnly, ...p }) {
  const fmt = (v) => (v === null || v === undefined || v === '' ? '' : money ? Number(v).toLocaleString('vi-VN') : String(v));
  const [text, setText] = useState(fmt(value));
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setText(fmt(value)); }, [value]);
  return (
    <Field label={label} hint={hint} className={className}>
      <input className="num" inputMode="decimal" value={text} placeholder={placeholder} readOnly={readOnly}
        onFocus={() => { focused.current = true; }}
        onBlur={() => { focused.current = false; setText(fmt(value)); }}
        onChange={(e) => { setText(e.target.value); onChange(parseNum(e.target.value)); }} {...p} />
    </Field>
  );
}

export function SelectField({ label, value, onChange, children, hint, className }) {
  return <Field label={label} hint={hint} className={className}><select value={value ?? ''} onChange={(e) => onChange(e.target.value)}>{children}</select></Field>;
}

export const Kpi = ({ label, value, unit, sub, children, tone, compact }) => (
  <div className={`card kpi ${compact ? 'compact' : ''}`}><span className="l">{label}</span><div className="v num" style={tone ? { color: `var(--${tone})` } : undefined}>{value}{unit && <small>{unit}</small>}</div>{children}{sub && <span className="s">{sub}</span>}</div>
);

export const Empty = ({ text, icon: I = Inbox, action }) => <div className="empty"><I aria-hidden="true" /><div>{text}</div>{action}</div>;

export const Tabs = ({ tabs, value, onChange, label }) => (
  <div className="tabs" role="tablist" aria-label={label}>
    {tabs.map(([k, t]) => <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'on' : ''} onClick={() => onChange(k)}>{t}</button>)}
  </div>
);

export const Seg = ({ options, value, onChange, label }) => (
  <div className="seg" role="group" aria-label={label}>
    {options.map(([k, t]) => <button key={String(k)} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => onChange(k)}>{t}</button>)}
  </div>
);

export const Switch = ({ on, onChange, label }) => <button className={`switch ${on ? 'on' : ''}`} role="switch" aria-checked={!!on} aria-label={label} onClick={() => onChange(!on)} />;

export const PageHead = ({ eyebrow, title, children }) => (
  <div className="page-head"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1></div><div className="actions">{children}</div></div>
);

export const Progress = ({ pct, color }) => <div className="progress"><i style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} /></div>;
export const ask = (msg) => window.confirm(msg);
