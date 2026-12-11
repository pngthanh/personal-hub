/*
 * PThanh Learn – lớp đồng bộ cho các app học (Pre TOEIC, Anh văn căn bản 2, Bơi Không Phao).
 *
 * Các app này được viết cho Claude: chúng lưu tiến độ qua `window.claude.use('db')`.
 * File này tạo một `window.claude` giả, lưu vào Supabase (cùng project với PThanh Hub),
 * nên app chạy được trên GitHub Pages mà không cần tài khoản Claude.
 *
 * Hỗ trợ: use('db')  → db.doc(path) / db.collection(path).doc(key) với get / set / update / delete / onSnapshot
 *         use('user') → user.id()
 *         còn lại (tts, sample…) → null, app tự dùng giọng đọc của máy.
 *
 * Cách gắn: <script src="../learn/supabase.js"></script>
 *           <script src="../learn/claude-shim.js" data-app="toeic" data-name="Pre TOEIC" data-bottom-mobile="0"></script>
 */
(function () {
  'use strict';
  const me = document.currentScript;
  const APP = me.dataset.app;
  const APP_NAME = me.dataset.name || 'App học';
  const BOTTOM_MOBILE = Number(me.dataset.bottomMobile || 0);
  const TABLE = 'pthanh_learn_docs';
  const PAGES_CONFIG = 'https://pngthanh.github.io/personal-hub/config.json';
  const DESKTOP = !!(window.pthubDesktop && window.pthubDesktop.isDesktop); // đang chạy trong app Windows
  const CFG_KEY = 'pthanh-hub-cloud-config';
  // Khóa tiến độ trong máy của từng app: xóa khi nhập tiến độ từ file để app lấy bản trên mạng.
  const LOCAL_KEYS = { toeic: ['pretoeic-app-v1'], av2: ['av2-progress-v1'], code: ['bkp.state.v1'] };

  let client = null, session = null, cfg = null, readyP = null, channel = null;
  const listeners = new Map(); // path -> Set({cb, ecb})

  /* ---------- cấu hình + đăng nhập ---------- */
  async function resolveConfig() {
    try { const c = JSON.parse(localStorage.getItem(CFG_KEY) || 'null'); if (c && c.url && c.key) return c; } catch (e) { /* bỏ qua */ }
    // Bản web: config.json nằm cạnh PThanh Hub. App Windows: lấy từ trang GitHub rồi nhớ lại để lần sau mất mạng vẫn dùng được.
    for (const src of DESKTOP ? [PAGES_CONFIG] : ['../config.json', PAGES_CONFIG]) {
      try {
        const r = await fetch(src, { cache: 'no-store' });
        if (r.ok) {
          const c = await r.json();
          if (c && c.url && c.key) { if (DESKTOP) localStorage.setItem(CFG_KEY, JSON.stringify({ url: c.url, key: c.key })); return { url: c.url, key: c.key }; }
        }
      } catch (e) { /* mất mạng */ }
    }
    return null;
  }
  function ready() {
    if (!readyP) readyP = (async () => {
      cfg = await resolveConfig();
      if (!cfg || !window.supabase) { badge('off'); return null; }
      client = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
      try { const { data } = await client.auth.getSession(); session = data.session || null; } catch (e) { session = null; }
      client.auth.onAuthStateChange((_ev, s) => { session = s || null; badge(); });
      badge();
      return client;
    })();
    return readyP;
  }
  const uid = () => session && session.user && session.user.id;

  /* ---------- kho tài liệu (giống db của Claude) ---------- */
  const err = (code, message) => Object.assign(new Error(message || code), { code });
  const waitOnline = () => navigator.onLine ? Promise.resolve() : new Promise((r) => addEventListener('online', r, { once: true }));
  const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
  function snapOf(path, row) {
    const data = row ? row.data : undefined;
    return { id: path.split('/').pop(), exists: !!row, data: () => clone(data), metadata: { fromCache: false, hasPendingWrites: false } };
  }
  async function getRow(path) {
    await waitOnline();
    const { data, error } = await client.from(TABLE).select('data,updated_at').eq('user_id', uid()).eq('app', APP).eq('path', path).maybeSingle();
    if (error) throw err('unavailable', error.message);
    return data || null;
  }
  async function setRow(path, value) {
    badge('saving'); // màu cam: đang lưu hoặc đang chờ có mạng
    await waitOnline();
    const row = { user_id: uid(), app: APP, path, data: clone(value), updated_at: new Date().toISOString() };
    const { error } = await client.from(TABLE).upsert(row, { onConflict: 'user_id,app,path' });
    if (error) { badge('err'); throw err('unavailable', error.message); }
    badge('ok');
  }
  async function delRow(path) {
    await waitOnline();
    const { error } = await client.from(TABLE).delete().eq('user_id', uid()).eq('app', APP).eq('path', path);
    if (error) throw err('unavailable', error.message);
  }
  function deliver(path, row) {
    const s = snapOf(path, row);
    for (const l of listeners.get(path) || []) { try { l.cb(s); } catch (e) { console.error(e); } }
  }
  async function refresh(path) {
    try { deliver(path, await getRow(path)); badge('ok'); }
    catch (x) { for (const l of listeners.get(path) || []) { try { l.ecb && l.ecb(x); } catch (e) { /* bỏ qua */ } } }
  }
  function ensureChannel() {
    if (channel || !client || !uid()) return;
    channel = client.channel('learn-' + APP + '-' + uid())
      .on('postgres_changes', { event: '*', schema: 'public', table: TABLE, filter: 'user_id=eq.' + uid() }, (p) => {
        const row = p.new && p.new.app ? p.new : null;
        if (row && row.app === APP && listeners.has(row.path)) deliver(row.path, row);
      })
      .subscribe();
  }
  const rel = (p) => { const pre = 'data/users/' + uid() + '/'; p = String(p).replace(/^\/+|\/+$/g, ''); return p.startsWith(pre) ? p.slice(pre.length) : p; };
  function docApi(p) {
    const path = rel(p);
    return Object.freeze({
      id: path.split('/').pop(), path,
      get: async () => snapOf(path, await getRow(path)),
      set: (v) => setRow(path, v),
      update: async (patch) => { const cur = await getRow(path); await setRow(path, Object.assign({}, cur ? cur.data : {}, patch)); },
      delete: () => delRow(path),
      onSnapshot: (cb, ecb) => {
        let set = listeners.get(path); if (!set) listeners.set(path, (set = new Set()));
        const l = { cb, ecb }; set.add(l); ensureChannel(); refresh(path);
        return () => set.delete(l);
      }
    });
  }
  const dbApi = Object.freeze({ doc: docApi, collection: (p) => Object.freeze({ doc: (k) => docApi(String(p).replace(/\/+$/, '') + '/' + k) }) });
  const userApi = Object.freeze({ id: async () => uid(), name: async () => (session && session.user && session.user.email) || '' });

  // Máy khác sửa trong lúc app chạy nền: mở lại thì lấy bản mới.
  const resync = () => { if (!client || !uid()) return; for (const path of listeners.keys()) refresh(path); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resync(); });
  addEventListener('online', resync);

  window.claude = Object.freeze({
    use: async (name) => {
      if (name !== 'db' && name !== 'user') return null;
      await ready();
      if (!client || !uid()) return null;
      return name === 'db' ? dbApi : userApi;
    }
  });

  /* ---------- nút ☁ + bảng đăng nhập ---------- */
  const css = `
  .pl-fab{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:2147483000;width:42px;height:42px;border-radius:50%;border:1px solid rgba(0,0,0,.12);background:#fff;color:#1f2937;box-shadow:0 4px 14px rgba(0,0,0,.18);display:grid;place-items:center;cursor:pointer;font:600 18px/1 system-ui,-apple-system,"Segoe UI",sans-serif;padding:0}
  .pl-fab i{position:absolute;right:3px;top:3px;width:10px;height:10px;border-radius:50%;background:#9ca3af;border:2px solid #fff}
  .pl-fab.ok i{background:#16a34a}.pl-fab.saving i{background:#f59e0b}.pl-fab.err i{background:#dc2626}
  @media (max-width:820px){.pl-fab{bottom:calc(${14 + BOTTOM_MOBILE}px + env(safe-area-inset-bottom,0px))}}
  .pl-bg{position:fixed;inset:0;z-index:2147483001;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;padding:16px}
  .pl-card{width:100%;max-width:380px;background:#fff;color:#111827;border-radius:16px;box-shadow:0 20px 50px rgba(0,0,0,.3);padding:20px;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;max-height:90vh;overflow:auto}
  @media (max-width:820px){.pl-bg{align-items:flex-end;padding:0}.pl-card{max-width:none;border-radius:18px 18px 0 0;padding-bottom:calc(20px + env(safe-area-inset-bottom,0px))}}
  .pl-card h3{margin:0 0 4px;font-size:18px}.pl-card p{margin:6px 0;color:#4b5563;font-size:14px}
  .pl-card label{display:block;margin:10px 0 4px;font-size:13px;font-weight:600;color:#374151}
  .pl-card input{width:100%;box-sizing:border-box;font-size:16px;padding:10px 12px;border:1px solid #d1d5db;border-radius:10px;background:#fff;color:#111827}
  .pl-card input:focus{outline:2px solid #6366f1;border-color:transparent}
  .pl-row{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}
  .pl-btn{flex:1;min-width:120px;border:1px solid #d1d5db;background:#fff;color:#111827;border-radius:10px;padding:10px 12px;font:600 14px system-ui,sans-serif;cursor:pointer}
  .pl-btn.pri{background:#4f46e5;border-color:#4f46e5;color:#fff}.pl-btn:disabled{opacity:.6}
  .pl-msg{margin-top:10px;padding:8px 10px;border-radius:8px;font-size:13px}.pl-msg.e{background:#fef2f2;color:#b91c1c}.pl-msg.i{background:#eef2ff;color:#3730a3}
  .pl-who{display:flex;align-items:center;gap:8px;background:#f3f4f6;border-radius:10px;padding:10px 12px;margin:10px 0;font-size:14px;word-break:break-all}
  .pl-who b{color:#16a34a}.pl-small{font-size:12px;color:#6b7280}.pl-link{color:#4f46e5;text-decoration:none;font-weight:600}`;
  let fab = null, state = 'off';
  function badge(s) {
    if (s) state = s; else state = !cfg ? 'off' : uid() ? (state === 'saving' || state === 'err' ? state : 'ok') : 'off';
    if (!fab) return;
    fab.className = 'pl-fab ' + state;
    fab.title = !cfg ? 'Chưa cài đồng bộ' : !uid() ? 'Chưa đăng nhập – tiến độ chỉ lưu trên máy này' : state === 'err' ? 'Chưa lưu được lên mạng, sẽ thử lại' : 'Đang đồng bộ: ' + (session.user.email || '');
  }
  function mountFab() {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    fab = document.createElement('button'); fab.type = 'button'; fab.setAttribute('aria-label', 'Đồng bộ tiến độ'); fab.innerHTML = '☁<i></i>';
    fab.addEventListener('click', openPanel); document.body.appendChild(fab); badge();
    // Bấm vào chỗ báo trạng thái đồng bộ có sẵn trong app cũng mở bảng này.
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-sync],#syncDot,#syncNote,#syncTxt')) openPanel(); });
  }
  const h = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function openPanel() {
    ready().then(() => {
      const bg = document.createElement('div'); bg.className = 'pl-bg';
      bg.addEventListener('click', (e) => { if (e.target === bg) bg.remove(); });
      const card = document.createElement('div'); card.className = 'pl-card'; card.setAttribute('role', 'dialog'); bg.appendChild(card);
      document.body.appendChild(bg);
      render(card, bg);
    });
  }
  function render(card, bg) {
    const close = '<button class="pl-btn" data-a="close">Đóng</button>';
    if (!cfg) {
      card.innerHTML = `<h3>Cài đồng bộ</h3><p>Chưa lấy được cấu hình Supabase. Bạn dán <b>Project URL</b> và <b>Publishable key</b> (Supabase → Project Settings → API).</p>
        <label for="pl-u">Project URL</label><input id="pl-u" placeholder="https://xxxx.supabase.co">
        <label for="pl-k">Publishable key</label><input id="pl-k" placeholder="sb_publishable_…">
        <div class="pl-row"><button class="pl-btn pri" data-a="savecfg">Lưu</button>${close}</div>`;
    } else if (!uid()) {
      card.innerHTML = `<h3>Đồng bộ tiến độ</h3><p>Đăng nhập để học tiếp trên laptop và điện thoại. Dùng <b>cùng tài khoản với PThanh Hub</b>. Chưa đăng nhập thì tiến độ chỉ lưu trên máy này.</p>
        <form data-f="login"><label for="pl-e">Email</label><input id="pl-e" type="email" autocomplete="username" required>
        <label for="pl-p">Mật khẩu</label><input id="pl-p" type="password" autocomplete="current-password" required>
        <div class="pl-row"><button class="pl-btn pri" type="submit">Đăng nhập</button>${close}</div></form>
        <div class="pl-msg" hidden></div>`;
    } else {
      card.innerHTML = `<h3>Đồng bộ tiến độ</h3>
        <div class="pl-who"><b>●</b><span>Đang đồng bộ với <b style="color:inherit">${h(session.user.email)}</b></span></div>
        <p>Học trên máy nào thì máy kia tự cập nhật. Mất mạng vẫn học được, có mạng lại sẽ tự gửi lên.</p>
        <div class="pl-row"><button class="pl-btn" data-a="import">Nhập tiến độ từ file…</button><button class="pl-btn" data-a="logout">Đăng xuất</button></div>
        <div class="pl-row">${close}</div>
        <p class="pl-small">Nhập file tiến độ: dùng file <i>tien-do-hoc.json</i> chuyển từ bản trên Claude. Sẽ thay tiến độ của cả 3 app học.</p>
        <p class="pl-small">${DESKTOP ? 'App Windows' : '<a class="pl-link" href="../">← Mở PThanh Hub</a>'} · ${h(APP_NAME)}</p>
        <div class="pl-msg" hidden></div><input type="file" accept=".json,application/json" hidden>`;
    }
    const msg = (t, kind) => { const m = card.querySelector('.pl-msg'); if (!m) return; m.hidden = !t; m.className = 'pl-msg ' + (kind || 'i'); m.textContent = t || ''; };
    card.querySelectorAll('[data-a="close"]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); bg.remove(); }));
    const sc = card.querySelector('[data-a="savecfg"]');
    if (sc) sc.addEventListener('click', () => {
      const url = card.querySelector('#pl-u').value.trim(), key = card.querySelector('#pl-k').value.trim();
      if (!/^https:\/\/.+\.supabase\.co\/?$/.test(url) || key.length < 20) { alert('URL hoặc key chưa đúng.'); return; }
      localStorage.setItem(CFG_KEY, JSON.stringify({ url: url.replace(/\/$/, ''), key })); location.reload();
    });
    const f = card.querySelector('[data-f="login"]');
    if (f) {
      setTimeout(() => card.querySelector('#pl-e').focus(), 50);
      f.addEventListener('submit', async (e) => {
        e.preventDefault(); const btn = f.querySelector('button[type=submit]'); btn.disabled = true; msg('Đang đăng nhập…');
        try {
          const { error } = await client.auth.signInWithPassword({ email: card.querySelector('#pl-e').value.trim(), password: card.querySelector('#pl-p').value });
          if (error) throw error;
          msg('Đăng nhập xong, đang tải tiến độ…'); setTimeout(() => location.reload(), 300);
        } catch (x) {
          btn.disabled = false;
          const t = String((x && x.message) || x);
          msg(/invalid login/i.test(t) ? 'Sai email hoặc mật khẩu.' : /fetch|network/i.test(t) ? 'Không có mạng hoặc máy chủ đang khởi động. Thử lại sau ít phút.' : 'Không đăng nhập được: ' + t, 'e');
        }
      });
    }
    const lo = card.querySelector('[data-a="logout"]');
    if (lo) lo.addEventListener('click', async () => { if (!confirm('Đăng xuất? Tiến độ vẫn còn trên mạng, đăng nhập lại là có.')) return; try { await client.auth.signOut(); } catch (e) { /* bỏ qua */ } location.reload(); });
    const im = card.querySelector('[data-a="import"]'), fi = card.querySelector('input[type=file]');
    if (im) {
      im.addEventListener('click', () => fi.click());
      fi.addEventListener('change', async () => {
        const file = fi.files && fi.files[0]; if (!file) return;
        try {
          const j = JSON.parse(await file.text());
          const apps = j && j.pthanh_learn_export === 1 && j.apps;
          if (!apps || typeof apps !== 'object') throw new Error('File không đúng loại (cần file tiến độ học).');
          const names = { toeic: 'Pre TOEIC', av2: 'Anh văn căn bản 2', code: 'Bơi Không Phao' };
          const list = Object.keys(apps).filter((a) => names[a]);
          if (!list.length) throw new Error('File không có tiến độ của app nào.');
          if (!confirm('Thay tiến độ hiện tại của: ' + list.map((a) => names[a]).join(', ') + ' bằng tiến độ trong file?')) return;
          msg('Đang nhập…'); await waitOnline();
          const rows = [];
          for (const a of list) for (const [path, data] of Object.entries(apps[a] || {})) rows.push({ user_id: uid(), app: a, path, data, updated_at: new Date().toISOString() });
          const { error } = await client.from(TABLE).upsert(rows, { onConflict: 'user_id,app,path' });
          if (error) throw new Error(error.message);
          for (const a of list) for (const k of LOCAL_KEYS[a] || []) { try { localStorage.removeItem(k); } catch (e) { /* bỏ qua */ } }
          msg('Đã nhập tiến độ. Đang tải lại…'); setTimeout(() => location.reload(), 500);
        } catch (x) { msg(String((x && x.message) || x), 'e'); }
        fi.value = '';
      });
    }
  }

  /* ---------- PWA: chạy được khi mất mạng ---------- */
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    addEventListener('load', () => { navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* bỏ qua */ }); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountFab); else mountFab();
  ready();
})();
