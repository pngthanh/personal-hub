import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { emptyData, normalize } from './data.js';
import { bumpStamp, changedSections } from './cloud.js';
import { IS_DEMO, demoStore } from './demo.js';

// Cầu nối với Electron (preload). Chạy trên trình duyệt (khi phát triển) thì dùng localStorage.
const LS_KEY = 'pthanh-hub-v7';
const realApi = typeof window !== 'undefined' && window.hub ? window.hub : {
  isDesktop: false,
  load: async () => { try { return JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch { return null; } },
  save: async (d) => { localStorage.setItem(LS_KEY, JSON.stringify(d)); return { ok: true }; },
  exportData: async (d, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); a.download = name; a.click(); return { ok: true }; },
  importData: () => new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => { const f = i.files[0]; if (!f) return res(null); const r = new FileReader(); r.onload = () => res({ text: r.result, name: f.name }); r.readAsText(f); }; i.click(); }),
  syncPortal: async () => ({ ok: false, error: 'Đồng bộ cổng sinh viên chỉ chạy trong app trên máy tính.' }),
  info: async () => ({ dataPath: 'localStorage (trình duyệt)', backupDir: '', version: 'web' }),
  listBackups: async () => [], restoreBackup: async () => null, backupNow: async () => ({ ok: false }), openDataFolder: async () => {},
  setReminders: () => {}, applySettings: () => {}, setTheme: () => {}
};
const webExport = async (d, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); a.download = name; a.click(); return { ok: true }; };
// Chế độ dữ liệu mẫu: không đụng tới localStorage/data.json thật, không sao lưu, không đồng bộ cổng trường, không thông báo.
const demoApi = {
  isDesktop: false, isDemo: true, isElectron: typeof window !== 'undefined' && !!window.hub,
  load: demoStore.load, save: demoStore.save, exportData: webExport, importData: async () => null,
  syncPortal: async () => ({ ok: false, error: 'Chế độ dữ liệu mẫu không đồng bộ cổng sinh viên.' }),
  info: async () => ({ dataPath: 'Dữ liệu mẫu (chỉ trong tab này)', backupDir: '', version: 'demo' }),
  listBackups: async () => [], restoreBackup: async () => null, backupNow: async () => ({ ok: false }), openDataFolder: async () => {},
  setReminders: () => {}, applySettings: () => {}, setTheme: (t) => { if (typeof window !== 'undefined') window.hub?.setTheme?.(t); }
};
export const api = IS_DEMO ? demoApi : realApi;


const Ctx = createContext(null);
export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [saveState, setSaveState] = useState('saved');
  const timer = useRef(null), latest = useRef(null);
  useEffect(() => { api.load().then((raw) => { const d = normalize(raw || emptyData()); latest.current = d; setData(d); }); }, []);
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (!latest.current) return;
    const r = await api.save(latest.current);
    setSaveState(r?.ok === false ? 'error' : 'saved');
  }, []);
  const cloudHook = useRef(null);
  /** opts.remote = true: dữ liệu đến từ mạng, không đánh dấu "vừa sửa" để khỏi gửi ngược lên. */
  const update = useCallback((fn, opts = {}) => {
    setData((prev) => {
      let next = typeof fn === 'function' ? fn(structuredClone(prev)) ?? prev : fn;
      if (!opts.remote) {
        const ch = changedSections(prev, next);
        if (ch.length) {
          const now = new Date().toISOString();
          next = { ...next, meta: { ...(next.meta || {}), updatedAt: { ...(next.meta?.updatedAt || {}) } } };
          // Mốc mới luôn lớn hơn mốc cũ của phần đó (phòng khi đồng hồ điện thoại và laptop lệch nhau).
          for (const s of ch) next.meta.updatedAt[s] = bumpStamp(next.meta.updatedAt[s], now);
          setTimeout(() => cloudHook.current?.(), 0);
        }
      }
      latest.current = next;
      setSaveState('saving');
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 400);
      return next;
    });
  }, [flush]);
  const getLatest = useCallback(() => latest.current, []);
  useEffect(() => { const f = () => flush(); window.addEventListener('beforeunload', f); api.onFlush?.(flush); return () => window.removeEventListener('beforeunload', f); }, [flush]);
  if (!data) return <div className="boot">Đang mở dữ liệu…</div>;
  return <Ctx.Provider value={{ data, update, saveState, getLatest, cloudHook, replace: (d) => update(() => normalize({ ...d, meta: latest.current?.meta })) }}>{children}</Ctx.Provider>;
}
export const useData = () => useContext(Ctx);

const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, tone = 'ok') => {
    const id = Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 3800);
  }, []);
  return <ToastCtx.Provider value={push}>{children}<div className="toasts" role="status">{items.map((t) => <div key={t.id} className={`toast ${t.tone}`}>{t.text}</div>)}</div></ToastCtx.Provider>;
}
export const useToast = () => useContext(ToastCtx);
