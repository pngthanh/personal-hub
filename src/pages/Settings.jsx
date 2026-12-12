import React, { useEffect, useState } from 'react';
import { FolderOpen, Download, Upload, History, Trash2, Cloud, LogOut, RefreshCw } from 'lucide-react';
import { useData, api, useToast } from '../lib/store.jsx';
import { importFile, emptyData } from '../lib/data.js';
import { todayISO } from '../lib/money.js';
import { PageHead, Seg, Switch, NumField, TextField, Field, ask } from '../components/ui.jsx';
import { useCloud } from '../lib/sync.jsx';
import { enterDemo, exitDemo, resetDemo } from '../lib/demo.js';

export const STATUS_TEXT = { off: 'Chưa bật', 'signed-out': 'Chưa đăng nhập', syncing: 'Đang đồng bộ…', ok: 'Đã đồng bộ', offline: 'Chưa có mạng', error: 'Lỗi đồng bộ', choose: 'Chờ bạn chọn dữ liệu' };

export function LoginForm({ compact }) {
  const cloud = useCloud();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const go = async (e) => { e.preventDefault(); setBusy(true); setErr(''); const r = await cloud.signIn(email, pw); setBusy(false); if (r.error) setErr(r.error); };
  return (
    <form onSubmit={go} className="col" style={{ gap: 12 }}>
      <TextField label="Email" type="email" autoComplete="username" value={email} onChange={setEmail} placeholder="Email đăng nhập" />
      <TextField label="Mật khẩu" type="password" autoComplete="current-password" value={pw} onChange={setPw} />
      {err && <div className="callout wa">{err}</div>}
      <button className="btn primary" type="submit" disabled={busy || !email || !pw}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
      {!compact && <div className="note">Dùng đúng email và mật khẩu bạn đăng nhập app web cũ. App không lưu mật khẩu, chỉ giữ phiên đăng nhập trên máy này.</div>}
    </form>
  );
}

function CloudSection() {
  const cloud = useCloud();
  const toast = useToast();
  const [cfg, setCfg] = useState({ url: '', key: '' });
  const [showCfg, setShowCfg] = useState(false);
  if (!cloud.cfgLoaded) return null;
  return (
    <section className="card">
      <div className="card-head pad"><div><h2><Cloud size={17} style={{ verticalAlign: -3, marginRight: 6 }} />Đồng bộ laptop ↔ điện thoại</h2><div className="sub">Dữ liệu lưu trên máy và tự đồng bộ qua tài khoản của bạn (Supabase).</div></div>{cloud.user && <span className={`chip ${cloud.status === 'ok' ? 'ok' : cloud.status === 'error' ? 'er' : 'wa'}`}>{STATUS_TEXT[cloud.status] || cloud.status}</span>}</div>
      {!cloud.configured || showCfg ? (
        <div style={{ padding: '0 20px 20px' }} className="col">
          <div className="callout">App chưa có địa chỉ máy chủ đồng bộ. Thường app tự lấy từ trang web của bạn; nếu chưa được, dán <b>Project URL</b> và <b>Publishable key</b> trong Supabase → Project Settings → API vào đây.</div>
          <div className="form-grid"><TextField label="Project URL" value={cfg.url} onChange={(v) => setCfg({ ...cfg, url: v })} placeholder="https://xxxx.supabase.co" /><TextField label="Publishable key" value={cfg.key} onChange={(v) => setCfg({ ...cfg, key: v })} placeholder="sb_publishable_… hoặc eyJ…" /></div>
          <div className="actions"><button className="btn primary" disabled={!/^https:\/\/.+/.test(cfg.url) || cfg.key.length < 20} onClick={() => { cloud.setConfig(cfg); setShowCfg(false); }}>Lưu cấu hình</button>{showCfg && <button className="btn" onClick={() => setShowCfg(false)}>Hủy</button>}</div>
        </div>
      ) : !cloud.user ? (
        <div style={{ padding: '0 20px 20px', maxWidth: 420 }}><LoginForm /></div>
      ) : (
        <>
          <div className="setting"><div><div className="t">{cloud.user.email}</div><div className="d">{cloud.lastSync ? `Lần đồng bộ gần nhất: ${cloud.lastSync.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Đang kết nối…'}{cloud.error ? ` · ${cloud.error}` : ''}</div></div><div className="actions"><button className="btn sm" onClick={() => cloud.syncNow()}><RefreshCw /> Đồng bộ ngay</button><button className="btn sm" onClick={() => ask('Đăng xuất? Dữ liệu vẫn còn trên máy này, chỉ ngừng đồng bộ.') && cloud.signOut()}><LogOut /> Đăng xuất</button></div></div>
          <div className="setting"><div><div className="t">Lấy dữ liệu từ app web cũ</div><div className="d">Chuyển tiền trọ, khoản vay, xe, pin đang lưu trên mạng của app cũ sang đây. Có thể bị trùng nếu bạn đã nhập file backup cũ rồi.</div></div><button className="btn sm" onClick={async () => { if (!ask('Lấy dữ liệu app web cũ và gộp vào? (App tự sao lưu trước)')) return; try { await api.backupNow(); toast(await cloud.importOldApp()); } catch (e) { toast('Không lấy được: ' + e.message, 'err'); } }}>Lấy dữ liệu cũ</button></div>
        </>
      )}
      {cloud.configured && !showCfg && <div style={{ padding: '0 20px 16px' }}><button className="link" onClick={() => setShowCfg(true)}>Đổi máy chủ đồng bộ{cloud.cfg?.from === 'build' ? ' (đang dùng cấu hình sẵn của trang web)' : ''}</button></div>}
    </section>
  );
}

export default function Settings() {
  const { data, update, replace } = useData();
  const toast = useToast();
  const [info, setInfo] = useState(null);
  const [backups, setBackups] = useState([]);
  const s = data.settings;
  const set = (x) => update((d) => { Object.assign(d.settings, x); return d; });
  const refresh = () => { api.info().then(setInfo); api.listBackups().then(setBackups); };
  useEffect(refresh, []);
  const doImport = async () => {
    const f = await api.importData();
    if (!f) return;
    try {
      const raw = JSON.parse(f.text);
      const { data: next, message } = importFile(raw, data);
      if (!ask(`${message}.\n\nTiếp tục nhập file "${f.name}"? (App tự sao lưu dữ liệu hiện tại trước.)`)) return;
      await api.backupNow();
      replace(next);
      toast(message);
      refresh();
    } catch (e) { toast('Không đọc được file: ' + e.message, 'err'); }
  };
  const restore = async (b) => {
    if (!ask(`Khôi phục bản sao lưu ${b.name}? Dữ liệu hiện tại sẽ được sao lưu trước rồi thay bằng bản này.`)) return;
    await api.backupNow();
    const raw = await api.restoreBackup(b.name);
    if (raw) { replace(raw); toast('Đã khôi phục.'); refresh(); }
  };
  return (
    <div className="page" style={{ maxWidth: 920 }}>
      <PageHead eyebrow="Giao diện, nhắc nhở, dữ liệu trên máy" title="Cài đặt" />
      {api.isDemo ? <section className="card demo-card">
        <div className="card-head pad"><div><h2>Đang xem dữ liệu mẫu</h2><div className="sub">Toàn bộ dữ liệu ở đây là giả lập. Thay đổi chỉ lưu trong tab này, không đồng bộ lên mạng và không đụng tới dữ liệu thật.</div></div></div>
        <div className="setting"><div><div className="t">Đặt lại dữ liệu mẫu</div><div className="d">Bỏ mọi thay đổi, quay về bộ dữ liệu mẫu ban đầu</div></div><button className="btn sm" onClick={resetDemo}>Đặt lại</button></div>
        <div className="setting"><div><div className="t">Thoát chế độ mẫu</div><div className="d">Xoá dữ liệu mẫu và quay về dữ liệu của bạn</div></div><button className="btn sm primary" onClick={exitDemo}>Thoát</button></div>
      </section> : <CloudSection />}
      <section className="card">
        <div className="card-head pad"><h2>Giao diện & hệ thống</h2></div>
        <div className="setting"><div><div className="t">Tên hiển thị</div><div className="d">Dùng trong lời chào ở Tổng quan (chỉ lưu trên máy này)</div></div><div style={{ width: 220 }}><TextField label="" aria-label="Tên hiển thị" value={s.displayName || ''} onChange={(v) => set({ displayName: v.slice(0, 40) })} placeholder="VD: Thanh" /></div></div>
        <div className="setting"><div><div className="t">Giao diện</div><div className="d">Sáng, tối hoặc theo cài đặt của Windows</div></div><Seg label="Giao diện" value={s.theme} onChange={(v) => set({ theme: v })} options={[['dark', 'Tối'], ['light', 'Sáng'], ['system', 'Theo Windows']]} /></div>
        {api.isDesktop && <>
        <div className="setting"><div><div className="t">Thông báo Windows khi tới hạn đóng tiền</div><div className="d">Báo trước và vào đúng ngày phải đóng (trả góp, tiền trọ, gia hạn…)</div></div><Switch label="Thông báo" on={s.notify} onChange={(v) => set({ notify: v })} /></div>
        {s.notify && <div className="setting"><div><div className="t">Báo trước</div><div className="d">Số ngày báo trước ngày phải đóng</div></div><Seg label="Báo trước" value={s.notifyDaysBefore} onChange={(v) => set({ notifyDaysBefore: v })} options={[[0, 'Đúng ngày'], [1, '1 ngày'], [2, '2 ngày'], [3, '3 ngày']]} /></div>}
        <div className="setting"><div><div className="t">Chạy nền khi đóng cửa sổ</div><div className="d">App thu nhỏ xuống khay hệ thống (góc phải thanh taskbar) để vẫn báo được hạn đóng tiền</div></div><Switch label="Chạy nền" on={s.runInBackground} onChange={(v) => set({ runInBackground: v })} /></div>
        <div className="setting"><div><div className="t">Khởi động cùng Windows</div><div className="d">Tự mở (thu nhỏ) khi bật máy</div></div><Switch label="Khởi động cùng Windows" on={s.launchAtStartup} onChange={(v) => set({ launchAtStartup: v })} /></div>
        </>}
      </section>
      <section className="card">
        <div className="card-head pad"><h2>Học tập</h2></div>
        <div className="setting"><div><div className="t">Tổng tín chỉ chương trình</div><div className="d">Dùng để tính tiến độ và dự đoán</div></div><div style={{ width: 120 }}><NumField label="" value={data.study.profile.totalCredits} onChange={(v) => update((d) => { d.study.profile.totalCredits = v || 150; return d; })} /></div></div>
        <div className="setting"><div><div className="t">Hướng học kỳ 9</div><div className="d">Thực tập tốt nghiệp, khóa luận, hoặc học các môn thay thế</div></div><Seg label="Hướng học kỳ 9" value={data.study.profile.hk9Path} onChange={(v) => update((d) => { d.study.profile.hk9Path = v; return d; })} options={[['thuc-tap', 'Thực tập'], ['khoa-luan', 'Khóa luận'], ['hoc-mon', 'Học môn']]} /></div>
      </section>
      <section className="card">
        <div className="card-head pad"><div><h2>{api.isDesktop ? 'Dữ liệu trên máy' : 'Dữ liệu'}</h2><div className="sub num">{api.isDesktop ? info?.dataPath || '…' : 'Lưu trong trình duyệt và đồng bộ qua tài khoản'}</div></div>{api.isDesktop && <button className="btn sm" onClick={() => api.openDataFolder()}><FolderOpen /> Mở thư mục</button>}</div>
        <div className="setting"><div><div className="t">Xuất file sao lưu</div><div className="d">Lưu toàn bộ dữ liệu ra 1 file JSON (cất lên Drive, USB…)</div></div><button className="btn sm" onClick={() => api.exportData(data, `PThanh-Hub-${todayISO()}.json`).then((r) => r?.ok && toast('Đã xuất file.'))}><Download /> Xuất file</button></div>
        {!api.isDemo && <div className="setting"><div><div className="t">Nhập file</div><div className="d">File của app này, file dữ liệu ban đầu, hoặc file “Xuất backup” của app cũ (bản web) để chuyển tiền trọ, khoản vay, xe, pin sang</div></div><button className="btn sm" onClick={doImport}><Upload /> Chọn file…</button></div>}

        {api.isDesktop && <div className="setting" style={{ alignItems: 'flex-start' }}><div><div className="t">Bản sao lưu tự động</div><div className="d">Mỗi ngày tự lưu 1 bản, giữ 30 bản gần nhất</div></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
            <button className="btn sm" onClick={() => api.backupNow().then((r) => { if (r?.ok) { toast('Đã sao lưu.'); refresh(); } })} disabled={!api.isDesktop}><History /> Sao lưu ngay</button>
            {backups.slice(0, 5).map((b) => <button key={b.name} className="link num" onClick={() => restore(b)}>Khôi phục {b.label}</button>)}
          </div>
        </div>}
      </section>
      {!api.isDemo && <section className="card">
        <div className="setting"><div><div className="t">Xem dữ liệu mẫu</div><div className="d">Mở app với dữ liệu giả lập để thử tính năng. Dữ liệu của bạn giữ nguyên, thoát ra là quay lại.</div></div><button className="btn sm" onClick={enterDemo}>Xem dữ liệu mẫu</button></div>
      </section>}
      <section className="card">
        <div className="setting"><div><div className="t" style={{ color: 'var(--er)' }}>Xóa toàn bộ dữ liệu</div><div className="d">{api.isDesktop ? 'App tự sao lưu trước khi xóa, khôi phục lại được ở trên.' : 'Nên xuất file trước.'} Nếu đang đăng nhập, dữ liệu trên mạng và các máy khác cũng bị xóa theo.</div></div><button className="btn sm danger" onClick={async () => { if (!ask('Xóa toàn bộ dữ liệu trong app?')) return; await api.backupNow(); replace({ ...emptyData(), settings: data.settings }); toast('Đã xóa. Có bản sao lưu ngay trước khi xóa.'); refresh(); }}><Trash2 /> Xóa sạch</button></div>
      </section>
      <div className="note" style={{ textAlign: 'center' }}>PThanh Hub {info?.version || ''} · lưu trên máy, đồng bộ khi đăng nhập</div>
    </div>
  );
}
