import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutDashboard, GraduationCap, WalletCards, House, Bike, BatteryMedium, Settings as SettingsIcon, Search, Cloud, CloudOff, Menu, X } from 'lucide-react';
import { useData, api, useToast } from './lib/store.jsx';
import { enterDemo, exitDemo, resetDemo, demoMode } from './lib/demo.js';
import { upcoming, fmtMoney } from './lib/money.js';
import { applyPortal } from './lib/portal.js';
import { sortSemesters, semesterName } from './lib/grading.js';
import Overview from './pages/Overview.jsx';
import Study from './pages/Study.jsx';
import Spending from './pages/Spending.jsx';
import Rent from './pages/Rent.jsx';
import Vehicle from './pages/Vehicle.jsx';
import Devices from './pages/Devices.jsx';
import Settings, { LoginForm, STATUS_TEXT } from './pages/Settings.jsx';
import { useCloud } from './lib/sync.jsx';

const NavCtx = createContext(null);
export const useNav = () => useContext(NavCtx);

const PAGES = [
  ['home', 'Tổng quan', LayoutDashboard], ['study', 'Học tập', GraduationCap], ['money', 'Chi tiêu', WalletCards],
  ['rent', 'Nhà trọ', House], ['vehicle', 'Bảo trì xe', Bike], ['devices', 'Thiết bị & bảo hành', BatteryMedium]
];

function useSystemDark() {
  const [dark, setDark] = useState(() => window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true);
  useEffect(() => { const m = window.matchMedia?.('(prefers-color-scheme: dark)'); const f = (e) => setDark(e.matches); m?.addEventListener('change', f); return () => m?.removeEventListener('change', f); }, []);
  return dark;
}

/** Đồng bộ cổng SV: dùng chung cho mọi nút "Đồng bộ". */
export function usePortalSync() {
  const { data, update } = useData();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const r = await api.syncPortal();
      if (!r?.ok) { toast(r?.error || 'Không đồng bộ được.', 'err'); return; }
      const preview = applyPortal(data.study, r.data);
      update((d) => { d.study = applyPortal(d.study, r.data).study; return d; });
      toast(`Đồng bộ xong: ${preview.updated} môn cập nhật, ${preview.added} môn mới, chương trình khung ${r.data.ctdt?.length || 0} môn.`);
    } catch (e) { toast('Lỗi đồng bộ: ' + e.message, 'err'); } finally { setBusy(false); }
  };
  return { busy, run, lastSync: data.study.lastSync, available: !!api.isDesktop };
}

function SearchBox({ go }) {
  const { data } = useData();
  const [q, setQ] = useState(''), [open, setOpen] = useState(false), [sel, setSel] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); ref.current?.focus(); setOpen(true); } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase(); if (!s) return [];
    const out = [];
    const add = (label, where, to) => { if (label.toLowerCase().includes(s)) out.push({ label, where, to }); };
    PAGES.forEach(([k, t]) => add(t, 'Trang', { page: k }));
    add('Cài đặt', 'Trang', { page: 'settings' });
    for (const sem of sortSemesters(data.study.semesters)) for (const c of sem.courses) add(c.name, semesterName(sem), { page: 'study', tab: 'official' });
    for (const c of data.study.curriculum) if (!out.some((o) => o.label === c.name)) add(c.name, 'Chương trình khung', { page: 'study', tab: 'curriculum' });
    for (const l of data.money.loans) add(l.name, 'Khoản vay', { page: 'money', tab: 'loans' });
    for (const f of data.money.fixed) add(f.name, 'Khoản cố định', { page: 'money', tab: 'recurring' });
    for (const x of data.money.subscriptions) add(x.name, 'Gói gia hạn', { page: 'money', tab: 'recurring' });
    for (const x of data.money.extras) add(x.name, 'Khoản phát sinh', { page: 'money', tab: 'monthly', month: x.date.slice(0, 7) });
    for (const r of data.vehicle.repairs) add(r.title || r.category, 'Sửa xe', { page: 'vehicle', tab: 'repairs' });
    for (const dv of data.devices) add(dv.name, 'Thiết bị', { page: 'devices' });
    return out.slice(0, 12);
  }, [q, data]);
  const choose = (r) => { go(r.to); setQ(''); setOpen(false); ref.current?.blur(); };
  return (
    <>
      <label className="search">
        <Search size={15} aria-hidden="true" />
        <input ref={ref} aria-label="Tìm nhanh" placeholder="Tìm môn học, khoản chi, thiết bị…" value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); setSel(0); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setSel((x) => Math.min(x + 1, results.length - 1)); } if (e.key === 'ArrowUp') { e.preventDefault(); setSel((x) => Math.max(x - 1, 0)); } if (e.key === 'Enter' && results[sel]) choose(results[sel]); if (e.key === 'Escape') { setOpen(false); e.target.blur(); } }} />
        <kbd>Ctrl K</kbd>
      </label>
      {open && q && <div className="search-results">{results.length ? results.map((r, i) => <button key={i} className={i === sel ? 'sel' : ''} onMouseDown={() => choose(r)}>{r.label}<small>{r.where}</small></button>) : <div className="note" style={{ padding: 12 }}>Không tìm thấy “{q}”.</div>}</div>}
    </>
  );
}

function CloudBadge({ go }) {
  const cloud = useCloud();
  if (!cloud?.configured) return null;
  const on = cloud.user && ['ok', 'syncing'].includes(cloud.status);
  const I = on ? Cloud : CloudOff;
  return (
    <button className="cloud-badge" onClick={() => go('settings')} title={cloud.user ? `${STATUS_TEXT[cloud.status] || ''}${cloud.error ? ' · ' + cloud.error : ''}` : 'Đăng nhập để đồng bộ với điện thoại'}>
      <I size={15} aria-hidden="true" style={{ color: on ? 'var(--ok)' : cloud.status === 'error' ? 'var(--er)' : 'var(--mu)' }} />
      <span>{cloud.user ? (cloud.status === 'syncing' ? 'Đang đồng bộ…' : cloud.status === 'ok' ? 'Đã đồng bộ' : STATUS_TEXT[cloud.status]) : 'Chưa đăng nhập'}</span>
    </button>
  );
}

function DemoBar() {
  return (
    <div className="demo-bar" role="status">
      <span className="demo-tag">MẪU</span>
      <span className="demo-txt">Đang xem <b>dữ liệu mẫu</b> · {demoMode.usingMemory ? 'trình duyệt chặn bộ nhớ tab nên thay đổi mất khi tải lại' : 'thay đổi chỉ lưu tạm trong tab này'}</span>
      <span className="demo-act"><button className="btn sm" onClick={resetDemo}>Đặt lại</button><button className="btn sm primary" onClick={exitDemo}>Thoát</button></span>
    </div>
  );
}

function LoginScreen({ onSkip }) {
  return (
    <div className="login-screen">
      <div className="card pad login-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}><div className="logo" style={{ width: 34, height: 34, fontSize: 14, borderRadius: 10 }}>PT</div><b style={{ fontSize: 18 }}>PThanh Hub</b></div>
        <div className="note" style={{ marginBottom: 16 }}>Đăng nhập để xem và sửa dữ liệu, đồng bộ với app trên laptop.</div>
        <LoginForm compact />
        <div className="login-or"><span>hoặc</span></div>
        <button className="btn demo-btn" onClick={enterDemo}>Xem dữ liệu mẫu</button>
        <div className="note" style={{ marginTop: 6, textAlign: 'center' }}>Dữ liệu giả lập, không cần tài khoản.</div>
        <button className="link" style={{ marginTop: 12 }} onClick={onSkip}>Dùng không đăng nhập (dữ liệu lưu trong trình duyệt)</button>
      </div>
    </div>
  );
}

const TABS = [['home', 'Tổng quan', LayoutDashboard], ['study', 'Học tập', GraduationCap], ['money', 'Chi tiêu', WalletCards], ['rent', 'Nhà trọ', House]];
const MORE = [['vehicle', 'Bảo trì xe', Bike], ['devices', 'Thiết bị & bảo hành', BatteryMedium], ['settings', 'Cài đặt', SettingsIcon]];

function TabBar({ route, go, dueSoon }) {
  const [more, setMore] = useState(false);
  const inMore = MORE.some(([k]) => k === route.page);
  return (
    <>
      {more && <div className="sheet-bg" onClick={() => setMore(false)}><div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Thêm mục">
        <div className="card-head" style={{ padding: '4px 4px 10px' }}><b>Thêm</b><button className="icon-btn" aria-label="Đóng" onClick={() => setMore(false)}><X /></button></div>
        {MORE.map(([k, t, I]) => <button key={k} className={`sheet-item ${route.page === k ? 'on' : ''}`} onClick={() => { go(k); setMore(false); }}><I aria-hidden="true" />{t}</button>)}
      </div></div>}
      <nav className="tabbar" aria-label="Điều hướng">
        {TABS.map(([k, t, I]) => <button key={k} className={route.page === k ? 'on' : ''} aria-current={route.page === k ? 'page' : undefined} onClick={() => go(k)}><span className="ti"><I aria-hidden="true" />{k === 'money' && dueSoon > 0 && <i className="tb-badge">{dueSoon}</i>}</span>{t}</button>)}
        <button className={inMore ? 'on' : ''} onClick={() => setMore(true)}><span className="ti"><Menu aria-hidden="true" /></span>Thêm</button>
      </nav>
    </>
  );
}

export default function App() {
  const { data, saveState } = useData();
  const cloud = useCloud();
  const sysDark = useSystemDark();
  const [route, setRoute] = useState({ page: 'home' });
  const [skipLogin, setSkipLogin] = useState(() => { try { return sessionStorage.getItem('pthanh-skip-login') === '1'; } catch { return false; } });
  const go = (r) => setRoute(typeof r === 'string' ? { page: r } : r);
  const theme = data.settings.theme === 'system' ? (sysDark ? 'dark' : 'light') : data.settings.theme;
  const sync = usePortalSync();
  useEffect(() => {
    api.setTheme(theme);
    document.documentElement.className = `th-${theme}`;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#151A21' : '#FFFFFF');
  }, [theme]);
  useEffect(() => { api.applySettings(data.settings); }, [data.settings]);
  const due = useMemo(() => upcoming(data, 40), [data]);
  useEffect(() => {
    api.setReminders(due.map((i) => ({ key: i.key, date: i.date, title: i.name, body: `${fmtMoney(i.amount)} · ${i.sub}` })));
  }, [due]);
  const dueSoon = due.filter((i) => i.inDays <= 3).length;
  const P = { home: Overview, study: Study, money: Spending, rent: Rent, vehicle: Vehicle, devices: Devices, settings: Settings }[route.page] || Overview;
  const sinceSync = data.study.lastSync ? new Date(data.study.lastSync) : null;
  if (!api.isDesktop && cloud?.configured && cloud.status === 'signed-out' && !skipLogin) {
    return <div className={`app th-${theme}`}><LoginScreen onSkip={() => { try { sessionStorage.setItem('pthanh-skip-login', '1'); } catch { /* bị chặn: chỉ bỏ qua trong lần mở này */ } setSkipLogin(true); }} /></div>;
  }
  return (
    <NavCtx.Provider value={{ route, go }}>
      <div className={`app th-${theme} ${api.isDesktop || api.isElectron ? 'desktop' : 'web'}${api.isDemo ? ' is-demo' : ''}`}>
        <header className={`titlebar ${api.isDesktop || api.isElectron ? '' : 'web'}`}>
          <div className="brand"><div className="logo">PT</div>PThanh Hub</div>
          <SearchBox go={go} />
          <div className="right"><CloudBadge go={go} /><span className="save-state"><span className={`save-dot ${saveState}`} />{api.isDemo ? 'Dữ liệu mẫu' : saveState === 'saving' ? 'Đang lưu…' : saveState === 'error' ? 'Lỗi lưu file' : 'Đã lưu trên máy'}</span></div>
        </header>
        {api.isDemo && <DemoBar />}
        <div className="body">
          <nav className="nav" aria-label="Điều hướng chính">
            <span className="nav-label">Quản lý</span>
            {PAGES.map(([k, t, I]) => (
              <button key={k} className={route.page === k ? 'on' : ''} aria-current={route.page === k ? 'page' : undefined} onClick={() => go(k)}>
                <I aria-hidden="true" />{t}{k === 'money' && dueSoon > 0 && <span className="badge-n" title="Khoản đến hạn trong 3 ngày">{dueSoon}</span>}
              </button>
            ))}
            <span className="nav-label gap">Hệ thống</span>
            <button className={route.page === 'settings' ? 'on' : ''} onClick={() => go('settings')}><SettingsIcon aria-hidden="true" />Cài đặt</button>
            {sync.available ? <div className="sync-card">
              <div className="t"><span className={`dot ${sinceSync ? '' : 'off'}`} />Cổng sinh viên</div>
              <span className="note">{sinceSync ? `Đồng bộ ${sinceSync.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}` : 'Chưa đồng bộ lần nào'}</span>
              <button className="btn sm" disabled={sync.busy} onClick={sync.run}>{sync.busy ? 'Đang chờ đăng nhập…' : 'Đồng bộ điểm'}</button>
            </div> : api.isDemo ? <div className="sync-card"><div className="t"><span className="dot demo" />Dữ liệu mẫu</div><span className="note">Không đồng bộ, không lưu lâu dài</span><button className="btn sm" onClick={exitDemo}>Thoát chế độ mẫu</button></div> : <div className="sync-card"><div className="t"><span className={`dot ${cloud?.user ? '' : 'off'}`} />{cloud?.user ? 'Đang đồng bộ online' : 'Chưa đăng nhập'}</div><span className="note">{cloud?.user ? cloud.user.email : 'Vào Cài đặt để đăng nhập'}</span></div>}
            <div className="nav-foot">{api.isDemo ? 'Chế độ dữ liệu mẫu · không đụng dữ liệu thật' : cloud?.user ? 'Lưu trên máy · đồng bộ với thiết bị khác' : api.isDesktop ? 'Dữ liệu lưu trên máy · tự sao lưu mỗi ngày' : 'Dữ liệu lưu trong trình duyệt'}</div>
          </nav>
          <main className="main" key={route.page}><P route={route} go={go} sync={sync} /></main>
        </div>
        <TabBar route={route} go={go} dueSoon={dueSoon} />
      </div>
    </NavCtx.Provider>
  );
}
