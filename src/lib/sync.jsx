import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useData, useToast, api } from './store.jsx';
import { bumpStamp, resolveConfig, saveConfig, clearConfig, payloadOf, stampMissing, mergeRemote, sectionsToPush, isEmptyData, SYNC_SECTIONS, TABLE, MERGE_FN, OLD_TABLE } from './cloud.js';
import { migrateV6 } from './data.js';
import { Modal } from '../components/ui.jsx';

const SYNCED_KEY = 'pthanh-hub-synced-user';
const Ctx = createContext(null);
export const useCloud = () => useContext(Ctx);

function RealCloudProvider({ children }) {
  const { update, getLatest, cloudHook } = useData();
  const toast = useToast();
  const [cfg, setCfg] = useState(null);
  const [cfgLoaded, setCfgLoaded] = useState(false);
  const [client, setClient] = useState(null);
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('off');
  const [lastSync, setLastSync] = useState(null);
  const [error, setError] = useState('');
  const [choice, setChoice] = useState(null);
  const pushTimer = useRef(null), pullTimer = useRef(null), busy = useRef(false), pending = useRef(false), ready = useRef(false), channel = useRef(null);
  const uid = session?.user?.id;

  useEffect(() => { resolveConfig().then((c) => { setCfg(c); setCfgLoaded(true); }); }, []);
  useEffect(() => {
    if (!cfg) { setClient(null); setStatus('off'); return; }
    // Nạp thư viện Supabase khi cần (chỉ ở chế độ thật): chế độ mẫu không tải thư viện này.
    let c, sub, gone = false;
    import('@supabase/supabase-js').then(({ createClient }) => {
      if (gone) return;
      try { c = createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }); } catch (e) { setError(e.message); setStatus('error'); return; }
      setClient(c);
      c.auth.getSession().then(({ data }) => { setSession(data.session || null); setStatus(data.session ? 'syncing' : 'signed-out'); });
      sub = c.auth.onAuthStateChange((_e, s) => { setSession(s || null); if (!s) { ready.current = false; setStatus('signed-out'); } }).data;
    }).catch((e) => { if (!gone) { setError(e.message); setStatus('error'); } });
    return () => { gone = true; sub?.subscription.unsubscribe(); c?.removeAllChannels(); };
  }, [cfg]);

  const applyRemote = useCallback((remote) => {
    const { data, changed } = mergeRemote(getLatest(), remote);
    if (changed.length) update(() => data, { remote: true });
    return changed;
  }, [getLatest, update]);

  const fetchRemote = useCallback(async () => {
    const { data, error: e } = await client.from(TABLE).select('data, updated_at').eq('user_id', uid).maybeSingle();
    if (e) throw e;
    return data?.data || null;
  }, [client, uid]);

  const push = useCallback(async () => {
    if (!client || !uid || !ready.current) return;
    if (busy.current) { pending.current = true; return; }
    busy.current = true; setStatus('syncing');
    try {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new Error('offline');
      const local = getLatest();
      const { data: merged, error: e } = await client.rpc(MERGE_FN, { p_data: payloadOf(local) });
      if (e) throw e;
      applyRemote(merged);
      setLastSync(new Date()); setError(''); setStatus('ok');
    } catch (e) {
      const off = e.message === 'offline' || /fetch|network/i.test(e.message || '');
      setStatus(off ? 'offline' : 'error'); setError(off ? 'Chưa có mạng, sẽ gửi lại khi có mạng.' : e.message);
      clearTimeout(pushTimer.current); pushTimer.current = setTimeout(() => push(), 30000);
    } finally {
      busy.current = false;
      if (pending.current) { pending.current = false; setTimeout(() => push(), 200); }
    }
  }, [client, uid, getLatest, applyRemote]);

  const schedulePush = useCallback(() => { clearTimeout(pushTimer.current); pushTimer.current = setTimeout(() => push(), 1200); }, [push]);
  useEffect(() => { cloudHook.current = schedulePush; return () => { cloudHook.current = null; }; }, [cloudHook, schedulePush]);

  const pull = useCallback(async () => {
    if (!client || !uid || !ready.current) return;
    try {
      const remote = await fetchRemote();
      applyRemote(remote);
      if (sectionsToPush(getLatest(), remote).length) schedulePush();
      setLastSync(new Date()); setError(''); setStatus('ok');
    } catch (e) { setStatus(/fetch|network/i.test(e.message || '') ? 'offline' : 'error'); setError(e.message); }
  }, [client, uid, fetchRemote, applyRemote, getLatest, schedulePush]);
  const schedulePull = useCallback(() => { clearTimeout(pullTimer.current); pullTimer.current = setTimeout(() => pull(), 400); }, [pull]);

  const takeRemote = useCallback((remote) => {
    update((d) => { for (const s of SYNC_SECTIONS) if (remote[s] !== undefined) d[s] = remote[s]; d.meta = { ...(d.meta || {}), updatedAt: { ...(remote.meta?.updatedAt || {}) } }; return d; }, { remote: true });
  }, [update]);
  // Dữ liệu máy này thắng: mốc mỗi phần phải lớn hơn mốc trên mạng (kể cả khi đồng hồ máy kia chạy nhanh).
  const pushLocalAsNewest = useCallback((remote) => {
    const now = new Date().toISOString();
    update((d) => { d.meta = { ...(d.meta || {}), updatedAt: Object.fromEntries(SYNC_SECTIONS.map((s) => [s, bumpStamp(remote?.meta?.updatedAt?.[s], now)])) }; return d; }, { remote: true });
  }, [update]);

  // Lần đầu đăng nhập trên máy này: quyết định lấy dữ liệu trên mạng hay trên máy.
  useEffect(() => {
    if (!client || !uid) return;
    let cancelled = false;
    (async () => {
      setStatus('syncing');
      try {
        const remote = await fetchRemote();
        if (cancelled) return;
        const local = getLatest();
        const first = localStorage.getItem(SYNCED_KEY) !== uid;
        if (!remote || isEmptyData(remote)) { if (first) pushLocalAsNewest(remote); else update((d) => stampMissing(d), { remote: true }); }
        else if (first && isEmptyData(local)) takeRemote(remote);
        else if (first) { setChoice(remote); setStatus('choose'); return; }
        else { applyRemote(remote); }
        localStorage.setItem(SYNCED_KEY, uid);
        ready.current = true;
        setTimeout(() => push(), 50);
      } catch (e) { setStatus('error'); setError(e.message); }
    })();
    return () => { cancelled = true; };
  }, [client, uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Nghe thay đổi từ thiết bị khác.
  useEffect(() => {
    if (!client || !uid) return;
    const ch = client.channel(`hub-${uid}`).on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: `user_id=eq.${uid}` }, () => schedulePull()).subscribe();
    channel.current = ch;
    const onFocus = () => { if (document.visibilityState === 'visible') schedulePull(); };
    const onOnline = () => schedulePush();
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('online', onOnline);
    const iv = setInterval(() => schedulePull(), 120000);
    return () => { client.removeChannel(ch); document.removeEventListener('visibilitychange', onFocus); window.removeEventListener('online', onOnline); clearInterval(iv); };
  }, [client, uid, schedulePull, schedulePush]);

  const resolveChoice = async (which) => {
    const remote = choice;
    setChoice(null);
    if (which === 'remote') { try { await api.backupNow?.(); } catch { /* bỏ qua */ } takeRemote(remote); } else pushLocalAsNewest(remote);
    localStorage.setItem(SYNCED_KEY, uid);
    ready.current = true;
    setTimeout(() => push(), 50);
    toast(which === 'remote' ? 'Đã lấy dữ liệu trên mạng về máy này.' : 'Đã đưa dữ liệu của máy này lên mạng.');
  };

  const signIn = async (email, password) => {
    if (!client) return { error: 'Chưa có cấu hình máy chủ đồng bộ.' };
    const { error: e } = await client.auth.signInWithPassword({ email: email.trim(), password });
    if (e) return { error: /invalid/i.test(e.message) ? 'Sai email hoặc mật khẩu.' : e.message };
    return {};
  };
  const signOut = async () => { ready.current = false; await client?.auth.signOut(); setStatus('signed-out'); };
  const setConfig = (c) => { if (c) { saveConfig(c); setCfg({ ...c, from: 'saved' }); } else { clearConfig(); setCfg(null); } };
  const syncNow = async () => { await pull(); await push(); };
  const importOldApp = async () => {
    const { data: row, error: e } = await client.from(OLD_TABLE).select('data').eq('user_id', uid).maybeSingle();
    if (e) throw e;
    if (!row?.data) return 'Không thấy dữ liệu của app web cũ trên tài khoản này.';
    let msg = '';
    update((d) => { const r = migrateV6(row.data, d); msg = r.report.join(', '); return r.data; });
    return 'Đã lấy từ app web cũ: ' + (msg || 'không có gì mới');
  };

  const value = { cfg, cfgLoaded, session, user: session?.user || null, status, lastSync, error, signIn, signOut, setConfig, syncNow, importOldApp, configured: !!cfg };
  return (
    <Ctx.Provider value={value}>
      {children}
      {choice && (
        <Modal title="Chọn dữ liệu để dùng" footer={<><button className="btn" onClick={() => resolveChoice('local')}>Dùng dữ liệu máy này</button><button className="btn primary" onClick={() => resolveChoice('remote')}>Dùng dữ liệu trên mạng</button></>}>
          <div className="callout">Tài khoản này đã có dữ liệu trên mạng (từ máy khác), và máy này cũng có dữ liệu riêng. Bạn muốn dùng bên nào?</div>
          <div className="note">• <b>Dữ liệu trên mạng</b>: thay dữ liệu máy này bằng bản trên mạng (máy này tự sao lưu trước, khôi phục được trong Cài đặt).<br />• <b>Dữ liệu máy này</b>: đưa dữ liệu của máy này lên mạng, thiết bị khác sẽ nhận bản này.</div>
        </Modal>
      )}
    </Ctx.Provider>
  );
}

// Chế độ dữ liệu mẫu: không tạo client Supabase, không đăng nhập, không gửi/nhận gì.
const DEMO_CLOUD = { cfg: null, cfgLoaded: true, session: null, user: null, status: 'demo', lastSync: null, error: null, configured: false,
  signIn: async () => ({ ok: false }), signOut: async () => {}, setConfig: () => {}, syncNow: () => {}, importOldApp: async () => ({ ok: false }) };
export function CloudProvider({ children }) {
  if (api.isDemo) return <Ctx.Provider value={DEMO_CLOUD}>{children}</Ctx.Provider>;
  return <RealCloudProvider>{children}</RealCloudProvider>;
}
