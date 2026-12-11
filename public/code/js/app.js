{
'use strict';
const APP = window.APP || { stages: [], lessons: {}, cheats: [] };
const STAGES = APP.stages, LES = APP.lessons, CHEATS = APP.cheats || [];

/* ---------- utils ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const z2 = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate());
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
const viDate = s => { const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y; };
const viShort = s => { const [, m, d] = s.split('-'); return d + '/' + m; };
const fmtMin = m => { m = Math.round(m || 0); const h = Math.floor(m / 60), r = m % 60; return h ? h + 'g' + (r ? ' ' + z2(r) + 'p' : '') : r + 'p'; };
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let toastT = 0;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200); }

/* ---------- tiny markdown ---------- */
function mdInline(s) {
  return String(s).split(/(`[^`]+`)/g).map(p => {
    if (/^`[^`]+`$/.test(p)) return '<code>' + esc(p.slice(1, -1)) + '</code>';
    return esc(p).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
      .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }).join('');
}
function md(src) {
  const L = String(src || '').replace(/\r/g, '').split('\n');
  const isUl = l => /^\s*[-*] /.test(l), isOl = l => /^\s*\d+[.)] /.test(l);
  let out = '', i = 0;
  while (i < L.length) {
    const l = L[i];
    if (/^```/.test(l)) { const b = []; i++; while (i < L.length && !/^```/.test(L[i])) b.push(L[i++]); i++; out += '<pre><code>' + esc(b.join('\n')) + '</code></pre>'; continue; }
    if (!l.trim()) { i++; continue; }
    if (/^#{2,4} /.test(l)) { out += '<h3>' + mdInline(l.replace(/^#+ /, '')) + '</h3>'; i++; continue; }
    if (/^\|/.test(l)) {
      const rows = []; while (i < L.length && /^\|/.test(L[i])) rows.push(L[i++]);
      const cells = r => r.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.trim());
      let h = '<div class="scroll"><table>';
      rows.forEach((r, k) => { if (/^\|[\s:|-]+$/.test(r.trim())) return; const tg = k === 0 ? 'th' : 'td'; h += '<tr>' + cells(r).map(c => `<${tg}>${mdInline(c)}</${tg}>`).join('') + '</tr>'; });
      out += h + '</table></div>'; continue;
    }
    if (/^> ?/.test(l)) { const b = []; while (i < L.length && /^> ?/.test(L[i])) b.push(L[i++].replace(/^> ?/, '')); out += '<blockquote>' + md(b.join('\n')) + '</blockquote>'; continue; }
    if (isUl(l) || isOl(l)) {
      const ol = isOl(l), test = ol ? isOl : isUl, items = [];
      while (i < L.length) {
        const x = L[i];
        if (test(x)) { items.push(x.replace(/^\s*(?:[-*]|\d+[.)]) /, '')); i++; }
        else if (items.length && /^\s{2,}\S/.test(x)) { items[items.length - 1] += ' ' + x.trim(); i++; }
        else break;
      }
      out += (ol ? '<ol>' : '<ul>') + items.map(x => '<li>' + mdInline(x) + '</li>').join('') + (ol ? '</ol>' : '</ul>'); continue;
    }
    const b = []; while (i < L.length && L[i].trim() && !/^(```|> ?|\||#{2,4} )/.test(L[i]) && !isUl(L[i]) && !isOl(L[i])) b.push(L[i++]);
    out += '<p>' + b.map(mdInline).join(' ') + '</p>';
  }
  return out;
}

/* ---------- state & persistence ---------- */
const LS = 'bkp.state.v1';
function fresh() { const t = today(); return { v: 1, updatedAt: 0, settings: { start: t, target: addDays(t, 182), goal: 180, coach: true }, les: {}, ex: {}, cards: {}, log: {}, exam: {}, examRun: null }; }
function normalize(s) { const f = fresh(); s = Object.assign(f, s || {}); s.settings = Object.assign(fresh().settings, s.settings || {}); for (const k of ['les', 'ex', 'cards', 'log', 'exam']) if (!s[k] || typeof s[k] !== 'object') s[k] = {}; return s; }
function loadLocal() { try { const r = localStorage.getItem(LS); return r ? normalize(JSON.parse(r)) : null; } catch { return null; } }
let S = loadLocal() || fresh();
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { } };
const lsGet = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsDel = k => { try { localStorage.removeItem(k); } catch { } };

let db = null, uid = null, pushBusy = false, pushAgain = false, pushT = 0, pushDue = 0;
function save(kind) {
  S.updatedAt = Date.now(); lsSet(LS, JSON.stringify(S));
  if (!db) return;
  const delay = kind === 'tick' ? 300000 : 2000, due = Date.now() + delay;
  if (pushT && pushDue <= due) return;
  clearTimeout(pushT); pushDue = due; pushT = setTimeout(pushRemote, delay);
}
async function pushRemote() {
  pushT = 0; if (!db) return;
  if (pushBusy) { pushAgain = true; return; }
  pushBusy = true;
  try { await progRef().set(JSON.parse(JSON.stringify(S))); setSync('ok'); }
  catch (e) { if (e && e.code === 'unavailable') { pushAgain = true; } else if (e && (e.code === 'invalid_argument' || e.code === 'revoked')) { db = null; setSync('local'); } }
  pushBusy = false;
  if (pushAgain) { pushAgain = false; setTimeout(pushRemote, 1500 + Math.random() * 1000); }
}
function flush() { if (pushT) { clearTimeout(pushT); pushRemote(); } }
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && db) initRemote(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
const progRef = () => db.collection('data/users/' + uid).doc('progress');
const docRef = key => db.collection('data/users/' + uid).doc(key);
function setSync(st) { const d = $('#syncDot'); if (!d) return; d.className = 'dot' + (st === 'ok' ? ' ok' : st === 'slow' ? ' warn' : ''); d.title = st === 'ok' ? 'Đã đồng bộ với tài khoản của bạn (bấm để xem)' : st === 'slow' ? 'Chưa kết nối được, đang lưu trên trình duyệt này' : 'Đang lưu trên trình duyệt này'; }

const capCache = {};
function cap(name) {
  if (capCache[name]) return capCache[name];
  capCache[name] = (async () => {
    for (let k = 0; k < 4; k++) { const c = window.claude; if (c && typeof c.use === 'function') { try { return await c.use(name); } catch { return null; } } await new Promise(r => setTimeout(r, 700)); }
    return null;
  })();
  return capCache[name];
}
async function initRemote() {
  setSync('local');
  const [dbx, user] = await Promise.all([cap('db'), cap('user')]);
  if (!dbx || !user) return;
  let id = null; try { id = await user.id(); } catch { }
  if (!id) return;
  db = dbx; uid = id;
  const slow = setTimeout(() => setSync('slow'), 10000);
  try {
    const snap = await progRef().get(); clearTimeout(slow);
    if (snap.exists) {
      const r = snap.data();
      if (r && (r.updatedAt || 0) > (S.updatedAt || 0)) { S = normalize(JSON.parse(JSON.stringify(r))); lsSet(LS, JSON.stringify(S)); route(); toast('Đã tải tiến độ từ tài khoản của bạn'); }
      else if ((S.updatedAt || 0) > (r.updatedAt || 0)) pushRemote();
    } else if (S.updatedAt) pushRemote();
    setSync('ok');
  } catch (e) { clearTimeout(slow); db = null; setSync('local'); }
}
/* per-exercise code and interview answers: local first, account copy second */
const textT = {};
function saveText(key, val) {
  lsSet('bkp.t.' + key, val);
  if (!db) return;
  clearTimeout(textT[key]);
  textT[key] = setTimeout(() => { docRef(key).set({ c: val, t: Date.now() }).catch(() => { }); }, 3000);
}
function getText(key) { return lsGet('bkp.t.' + key); }
async function getTextRemote(key) { if (!db) return null; try { const s = await docRef(key).get(); return s.exists ? (s.data().c ?? null) : null; } catch { return null; } }

/* ---------- study clock (counts only active, visible time) ---------- */
let lastAct = Date.now(), accSec = 0;
['keydown', 'pointerdown', 'wheel', 'touchstart', 'scroll'].forEach(e => addEventListener(e, () => { lastAct = Date.now(); }, { passive: true, capture: true }));
setInterval(() => {
  if (document.visibilityState !== 'visible' || Date.now() - lastAct > 5 * 60000) return;
  accSec += 15;
  if (accSec >= 60) { accSec -= 60; const t = today(); S.log[t] = (S.log[t] || 0) + 1; save('tick'); updateClock(); }
}, 15000);
function updateClock() { const c = $('#todayClock'); if (c) c.textContent = fmtMin(S.log[today()] || 0); }
function streak() {
  let d = today(), n = 0;
  if ((S.log[d] || 0) < 30) d = addDays(d, -1);
  while ((S.log[d] || 0) >= 30) { n++; d = addDays(d, -1); }
  return n;
}

/* ---------- curriculum helpers ---------- */
const ORDER = [];
STAGES.forEach(st => st.lessons.forEach(([id, title]) => ORDER.push({ id, title, stage: st })));
const lessonTitle = id => (LES[id] && LES[id].title) || (ORDER.find(o => o.id === id) || {}).title || id;
const stageOf = id => (ORDER.find(o => o.id === id) || {}).stage;
const avail = id => !!(LES[id] && (LES[id].sections || LES[id].ex || LES[id].quiz));
const eidOf = (L, e) => L.id + '-' + e.id;
function units(L) {
  let tot = 0, got = 0;
  const ls = S.les[L.id] || {};
  for (const e of (L.ex || [])) { tot++; if (S.ex[eidOf(L, e)]?.p) got++; }
  for (const c of (L.cmd || [])) { tot++; if (S.ex[eidOf(L, c)]?.p) got++; }
  (L.tasks || []).forEach((t, i) => { tot++; if (ls.tasks && ls.tasks[i]) got++; });
  if (L.quiz && L.quiz.length) { tot += 2; const q = ls.quiz; if (q && q.best / q.n >= 0.8) got += 2; }
  if (L.exam) { tot += 2; const r = S.exam[L.id]; if (r) got += 2 * Math.min(1, (r.best || 0) / 0.6); }
  if (!tot) { tot = 1; if (ls.read) got = 1; }
  return { tot, got, frac: got / tot, done: got >= tot - 1e-9 };
}
const lessonFrac = id => avail(id) ? units(LES[id]).frac : 0;
const stageFrac = st => st.lessons.length ? st.lessons.reduce((a, [id]) => a + lessonFrac(id), 0) / st.lessons.length : 0;
const partA = () => STAGES.filter(s => s.part === 'A');
function currentStage() { return partA().find(s => stageFrac(s) < 1 - 1e-9) || partA()[partA().length - 1]; }
function nextLesson() {
  for (const o of ORDER) { if (o.stage.part !== 'A') continue; if (!avail(o.id)) return { ...o, soon: true }; if (!units(LES[o.id]).done) return o; }
  return null;
}
function plan() {
  const A = partA(), W = A.reduce((a, s) => a + s.weeks, 0);
  const start = S.settings.start, total = Math.max(14, daysBetween(start, S.settings.target));
  let acc = 0;
  const ranges = A.map(s => { const a = acc; acc += s.weeks; return { id: s.id, from: addDays(start, Math.round(a / W * total)), to: addDays(start, Math.round(acc / W * total) - 1) }; });
  return { ranges, W, total };
}
function plannedStage() { const { ranges } = plan(), t = today(); for (const r of ranges) if (t <= r.to) return r.id; return ranges[ranges.length - 1].id; }
function delta() {
  const { W, total } = plan();
  const pos = partA().reduce((a, s) => a + s.weeks * stageFrac(s), 0);
  const el = clamp(daysBetween(S.settings.start, today()), 0, total);
  return Math.round((pos - el / total * W) * total / W);
}
function checkLessonDone(L) {
  const ls = S.les[L.id] = S.les[L.id] || {};
  if (!ls.done && units(L).done) { ls.done = Date.now(); toast('Hoàn thành bài ' + L.id + '. Giỏi lắm!'); }
}

/* ---------- terms & spaced repetition ---------- */
const TERMS = {};
for (const id in LES) for (const t of (LES[id].terms || [])) { const k = 't:' + norm(t[0]); if (!TERMS[k]) TERMS[k] = { en: t[0], vi: t[1], note: t[2] || '', lid: id }; }
const IVQ = {};
for (const id in LES) (LES[id].iv || []).forEach((q, i) => { IVQ['iv:' + id + ':' + i] = { ...q, lid: id }; });
const INT = { 1: 1, 2: 3, 3: 7, 4: 16, 5: 35 };
function rate(cardId, r) {
  const c = S.cards[cardId] || { b: 0 }; const t = today();
  if (r === 0) { c.b = 1; c.d = addDays(t, 1); }
  else if (r === 1) { c.b = Math.max(1, c.b); c.d = addDays(t, c.b >= 2 ? 2 : 1); }
  else { c.b = Math.min(5, c.b + 1); c.d = addDays(t, INT[c.b]); }
  S.cards[cardId] = c; save();
}
const dueCards = pre => Object.entries(S.cards).filter(([k, c]) => k.startsWith(pre) && c.d <= today() && (pre !== 't:' || TERMS[k]) && (pre !== 'iv:' || IVQ[k]));
const dueRedo = () => Object.entries(S.ex).filter(([, x]) => x.redo && x.redo <= today()).map(([k]) => k);

/* ---------- capabilities: speech + AI ---------- */
const SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 4V5L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>';
async function speak(text) {
  const t = await cap('tts');
  if (t) { try { await t.speak(text, { language: 'en', rate: 0.9 }); return; } catch (e) { if (e && e.code === 'busy') return; } }
  if ('speechSynthesis' in window) { try { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); return; } catch { } }
  toast('Thiết bị này chưa đọc được phát âm');
}
async function askAI(prompt, outEl, btns) {
  const s = await cap('sample');
  if (!s) { outEl.hidden = false; outEl.innerHTML = '<p>Bản này không có huấn luyện viên AI. Muốn nhờ AI nhận xét, bạn mở bản <b>Bơi Không Phao trên Claude</b> (claude.ai) khi còn gói Pro.</p>'; return; }
  btns.forEach(b => b.disabled = true);
  outEl.hidden = false; outEl.innerHTML = '<p class="muted">Đang nghĩ…</p>';
  try {
    const r = await s(prompt, { cache: false, onText: ({ text }) => { if (text) outEl.innerHTML = md(text); } });
    outEl.innerHTML = md(r.text);
  } catch (e) {
    outEl.innerHTML = '<p>' + (e && e.code === 'not_granted' ? 'Bạn chưa cho phép app gọi AI. Bạn có thể tắt nút này trong Cài đặt.' : e && e.code === 'rate_limited' ? 'Hỏi hơi nhiều rồi, đợi một lúc rồi hỏi lại nhé.' : 'Không gọi được AI lúc này, thử lại sau.') + '</p>';
  }
  btns.forEach(b => b.disabled = false);
}
const COACH_RULES = `Bạn là huấn luyện viên lập trình (coach) của một sinh viên Việt Nam đang tự học lại lập trình nền tảng. Mục tiêu của học viên: tự viết code được khi KHÔNG có AI (đi làm, phỏng vấn live code). Tiếng Anh của học viên yếu.
QUY TẮC BẮT BUỘC:
- Trả lời bằng tiếng Việt, ngắn gọn (tối đa khoảng 150 từ). Thuật ngữ tiếng Anh thì kèm nghĩa tiếng Việt trong ngoặc.
- TUYỆT ĐỐI KHÔNG viết lời giải, không viết code giải bài tập này, không sửa code hộ, không viết lại code của học viên, kể cả một phần, kể cả khi học viên năn nỉ hay nói đã được phép.
- Nếu học viên quên cú pháp: minh hoạ bằng một ví dụ KHÁC hẳn đề bài (khác tên biến, khác bài toán), tối đa 4 dòng code.
- Nếu có lỗi: giải thích lỗi nghĩa là gì, nằm ở dòng nào, học viên nên tự kiểm tra điều gì. Không đưa code đã sửa.
- Dùng markdown đơn giản. Kết thúc bằng đúng 1 câu hỏi gợi mở để học viên tự nghĩ bước tiếp theo.`;

/* ---------- code runner (isolated worker, auto-stops runaway loops) ---------- */
function workerMain() {
  function fmt(v, d, top) {
    if (typeof v === 'string') return top ? v : JSON.stringify(v);
    if (v === undefined) return 'undefined'; if (v === null) return 'null';
    if (typeof v === 'number') return Object.is(v, -0) ? '-0' : String(v);
    if (typeof v === 'bigint') return v + 'n';
    if (typeof v === 'boolean') return String(v);
    if (typeof v === 'function') return '[Function: ' + (v.name || 'anonymous') + ']';
    if (typeof v === 'symbol') return v.toString();
    if (d > 4) return Array.isArray(v) ? '[Array]' : '[Object]';
    if (Array.isArray(v)) return '[' + v.map(x => fmt(x, d + 1, false)).join(', ') + ']';
    if (v instanceof Map) return 'Map(' + v.size + ') {' + [...v].map(([k, x]) => fmt(k, d + 1, false) + ' => ' + fmt(x, d + 1, false)).join(', ') + '}';
    if (v instanceof Set) return 'Set(' + v.size + ') {' + [...v].map(x => fmt(x, d + 1, false)).join(', ') + '}';
    if (v instanceof Error) return v.name + ': ' + v.message;
    if (v instanceof Date) return v.toISOString();
    const ks = Object.keys(v); if (!ks.length) return '{}';
    return '{ ' + ks.map(k => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)) + ': ' + fmt(v[k], d + 1, false)).join(', ') + ' }';
  }
  function eq(a, b) {
    if (typeof a === 'number' && typeof b === 'number') return (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) < 1e-9 || a === b;
    if (a === b) return true;
    if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => eq(x, b[i]));
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every(k => Object.prototype.hasOwnProperty.call(b, k) && eq(a[k], b[k]));
  }
  function lineOf(e) { const m = String(e && e.stack || '').match(/(?:<anonymous>|Function):(\d+):(\d+)/); return m ? Math.max(1, +m[1] - 2) : null; }
  function ser(e) { return e instanceof Error ? { name: e.name, message: e.message, line: lineOf(e) } : { name: 'Giá trị bị throw', message: fmt(e, 0, true), line: null }; }
  self.onmessage = ev => {
    const { code, mode, fn, tests } = ev.data; const logs = []; let cur = null;
    const push = t => (...a) => { if (logs.length < 400) logs.push({ t, s: a.map(x => fmt(x, 0, true)).join(' '), k: cur }); };
    const con = { log: push('log'), info: push('log'), debug: push('log'), table: push('log'), warn: push('w'), error: push('e') };
    let ret, err = null; const results = [];
    try { ret = new Function('console', mode === 'fn' ? code + '\n;return (typeof ' + fn + ' !== "undefined") ? ' + fn + ' : undefined;' : code)(con); }
    catch (e) { err = ser(e); }
    if (!err && mode === 'fn') {
      if (typeof ret !== 'function') err = { name: 'Thiếu hàm', message: 'Không tìm thấy hàm ' + fn + '. Bạn có đổi tên hàm hay xoá mất dòng khai báo không?', line: null };
      else tests.forEach((t, i) => {
        cur = i; const shown = t[0].map(x => fmt(x, 0, false)).join(', ');
        try { const got = ret(...structuredClone(t[0])); results.push({ ok: eq(got, t[1]), args: shown, want: fmt(t[1], 0, false), got: fmt(got, 0, false) }); }
        catch (e) { results.push({ ok: false, args: shown, want: fmt(t[1], 0, false), error: ser(e) }); }
      });
    }
    self.postMessage({ logs, err, results });
  };
}
const WORKER_URL = URL.createObjectURL(new Blob(['(' + workerMain.toString() + ')()'], { type: 'text/javascript' }));
function runCode(code, opt = {}) {
  return new Promise(res => {
    try { acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true }); }
    catch (e) { return res({ syntax: { name: 'SyntaxError', message: String(e.message).replace(/\s*\(\d+:\d+\)$/, ''), line: e.loc ? e.loc.line : null }, logs: [], results: [] }); }
    let w; try { w = new Worker(WORKER_URL); } catch { return res({ err: { name: 'Lỗi trình duyệt', message: 'Trình duyệt chặn chạy code ở đây.' }, logs: [], results: [] }); }
    let done = false;
    const fin = r => { if (done) return; done = true; clearTimeout(t); w.terminate(); res(r); };
    const t = setTimeout(() => fin({ timeout: true, logs: [], results: [] }), opt.timeout || 2500);
    w.onmessage = e => fin(e.data);
    w.onerror = e => { e.preventDefault(); fin({ err: { name: 'Error', message: e.message || 'Lỗi không xác định' }, logs: [], results: [] }); };
    w.postMessage({ code, mode: opt.mode || 'free', fn: opt.fn, tests: opt.tests || [] });
  });
}
const ERRS = [
  [/^(.+) is not defined$/, m => `Tên <code>${esc(m[1])}</code> chưa được khai báo. Kiểm tra: đã khai báo bằng <code>let</code>, <code>const</code> hay <code>function</code> chưa; có gõ sai chính tả hay sai hoa thường không (JavaScript coi <code>total</code> và <code>Total</code> là hai tên khác nhau); có dùng biến bên ngoài phạm vi (scope) của nó không.`],
  [/Cannot read propert(?:y|ies) of (undefined|null)(?: \(reading '(.*)'\))?/, m => `Bạn đang lấy thuộc tính${m[2] ? ' <code>' + esc(m[2]) + '</code>' : ''} từ một giá trị đang là <code>${m[1]}</code>. Thứ đứng trước dấu chấm chưa có giá trị như bạn nghĩ. In nó ra bằng <code>console.log</code>, hoặc kiểm tra chỉ số mảng có vượt quá độ dài không.`],
  [/Cannot set propert(?:y|ies) of (undefined|null)/, m => `Bạn gán thuộc tính cho một giá trị đang là <code>${m[1]}</code>. Object hoặc mảng đó chưa được tạo.`],
  [/^(.+) is not a function$/, m => `<code>${esc(m[1])}</code> không phải là hàm nên không gọi bằng <code>()</code> được. Hay gặp: gõ sai tên phương thức (<code>lenght</code>, <code>toUppercase</code>), gọi phương thức của mảng trên một chuỗi hay số, hoặc biến đó đang chứa giá trị khác.`],
  [/Assignment to constant variable/, () => `Bạn gán lại giá trị cho một biến khai báo bằng <code>const</code>. Biến nào cần thay đổi thì khai báo bằng <code>let</code>.`],
  [/Identifier '(.+)' has already been declared/, m => `Tên <code>${esc(m[1])}</code> bị khai báo hai lần trong cùng một phạm vi. Xoá một dòng khai báo hoặc đổi tên.`],
  [/Cannot access '(.+)' before initialization/, m => `Bạn dùng <code>${esc(m[1])}</code> trước dòng khai báo nó. Với <code>let</code> và <code>const</code>, phải khai báo trước rồi mới dùng.`],
  [/Maximum call stack size exceeded/, () => `Hàm gọi lại chính nó mãi không dừng (đệ quy thiếu điều kiện dừng), hoặc hai hàm gọi qua lại vô tận.`],
  [/is not iterable/, () => `Bạn dùng <code>for...of</code> hoặc dấu <code>...</code> trên một giá trị không duyệt được (số, object thường, <code>undefined</code>).`],
  [/Reduce of empty array with no initial value/, () => `Gọi <code>reduce</code> trên mảng rỗng mà không có giá trị khởi đầu. Truyền thêm tham số thứ hai cho <code>reduce</code>.`],
  [/Invalid array length/, () => `Độ dài mảng không hợp lệ (âm hoặc không phải số nguyên).`],
  [/is not a constructor/, () => `Bạn dùng <code>new</code> với một thứ không phải class hay hàm khởi tạo.`],
  [/Unexpected end of input|Unterminated template/, () => `Code kết thúc khi vẫn còn thiếu dấu đóng, thường là quên <code>}</code> hoặc <code>)</code>, hoặc chưa đóng dấu <code>\`</code>. Đếm từng cặp ngoặc từ trên xuống.`],
  [/Unterminated string constant|Invalid or unexpected token|Unexpected character/, () => `Có chuỗi chưa đóng dấu nháy, hoặc có ký tự lạ (hay gặp: dấu nháy cong “ ” copy từ Word thay vì nháy thẳng " ').`],
  [/Assigning to rvalue|Invalid left-hand side/, () => `Vế trái của dấu <code>=</code> phải là một biến. Có thể bạn muốn so sánh (<code>===</code>) chứ không phải gán (<code>=</code>).`],
  [/Unexpected keyword|Unexpected token|Unexpected (string|number|identifier)|missing \) after/, () => `Có ký tự hoặc từ nằm sai chỗ. Hay gặp: thiếu hoặc thừa dấu ngoặc <code>( ) { } [ ]</code>, thiếu dấu phẩy giữa các phần tử hay đối số, viết <code>if x > 1</code> mà quên ngoặc tròn, hoặc dùng từ khoá sai chỗ. Nhìn kỹ dòng được báo và cả dòng ngay phía trên.`],
];
function explainErr(msg) { for (const [re, f] of ERRS) { const m = String(msg).match(re); if (m) return f(m); } return ''; }
function errBox(err) {
  const ex = explainErr(err.message);
  return `<div class="box err"><h4>${esc(err.name)}${err.line ? ' · dòng ' + err.line : ''}</h4><p class="mono">${esc(err.message)}</p>${ex ? '<p><b>Nghĩa là:</b> ' + ex + '</p>' : '<p>Đọc kỹ tên lỗi và dòng được báo, in giá trị ra bằng <code>console.log</code> để xem chuyện gì xảy ra.</p>'}</div>`;
}
const TIMEOUT_BOX = `<div class="box err"><h4>Code chạy quá lâu nên bị dừng</h4><p>Gần như chắc chắn có <b>vòng lặp vô hạn</b>: kiểm tra điều kiện dừng của <code>while</code>/<code>for</code>, và biến đếm có thật sự tăng hoặc giảm sau mỗi vòng không.</p></div>`;
function logsHtml(logs, onlyFree) {
  const L = (logs || []).filter(l => !onlyFree || l.k == null);
  if (!L.length) return '';
  return '<pre class="out">' + L.map(l => `<span class="${l.t === 'e' ? 'e' : l.t === 'w' ? 'w' : ''}">${esc(l.s)}</span>`).join('\n') + '</pre>';
}

/* ---------- editor ---------- */
function makeEditor(host, value, o = {}) {
  const cm = CodeMirror(host, {
    value, mode: o.mode || 'javascript', lineNumbers: true, indentUnit: 2, tabSize: 2, indentWithTabs: false, lineWrapping: false,
    autoCloseBrackets: true, matchBrackets: true, styleActiveLine: true, viewportMargin: Infinity, readOnly: !!o.readOnly,
    extraKeys: {
      'Ctrl-Enter': () => o.onRun && o.onRun(), 'Cmd-Enter': () => o.onRun && o.onRun(),
      Tab: c => c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection('  ', 'end'),
      'Shift-Tab': c => c.indentSelection('subtract'), 'Ctrl-/': 'toggleComment', 'Cmd-/': 'toggleComment',
    },
  });
  if (o.noPaste) cm.on('beforeChange', (c, ch) => {
    const big = ch.origin === '+input' && ch.text.join('\n').length > 40;
    if (ch.origin === 'paste' || ch.origin === 'drop' || big) { ch.cancel(); toast('Khung bài tập chặn dán: tự gõ nhé. Cần tra cú pháp thì mở Sổ tay.'); }
  });
  if (o.onChange) cm.on('change', () => o.onChange(cm.getValue()));
  cm.errMark = null;
  return cm;
}
function markLine(cm, line) { if (cm.errMark != null) { cm.removeLineClass(cm.errMark, 'background', 'errline'); cm.errMark = null; } if (line && line <= cm.lineCount()) { cm.addLineClass(line - 1, 'background', 'errline'); cm.errMark = line - 1; } }

/* ---------- routing ---------- */
const UI = { tab: {}, ex: {}, last: {}, redoStarted: {} };
let CMS = [];
function setView(html) { CMS = []; const v = $('#view'); v.innerHTML = html; }
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'homnay';
  const navKey = h.startsWith('bai-') ? 'lotrinh' : h;
  $$('.nav a').forEach(a => a.setAttribute('aria-current', a.getAttribute('href') === '#' + navKey ? 'page' : 'false'));
  if (h.startsWith('bai-')) vLesson(h.slice(4));
  else (VIEWS[h] || vToday)();
  updateClock();
  window.scrollTo(0, 0);
}
addEventListener('hashchange', route);

/* ---------- metro strip ---------- */
function metroStrip() {
  const cur = currentStage(), pl = plannedStage();
  const st = partA().map(s => {
    const f = stageFrac(s), done = f >= 1 - 1e-9, isCur = s === cur;
    return `<a class="mst ${done ? 'done' : ''} ${isCur ? 'cur' : ''} ${s.id === pl ? 'plan' : ''}" href="#lotrinh" title="${esc(s.title)}: ${Math.round(f * 100)}%"><span class="stop"></span><span class="no">Ga ${s.id}</span><span class="nm">${esc(s.short || s.title)}</span>${isCur ? '<span class="here">Bạn ở đây</span>' : ''}</a>`;
  }).join('');
  return `<div class="metro" role="img" aria-label="Lộ trình dạng tuyến metro, bạn đang ở ga ${cur.id}"><div class="mline">${st}</div></div>
  <div class="legend"><span><i style="background:var(--blue)"></i>Đã xong</span><span><i style="border:4px solid var(--amber)"></i>Bạn đang ở</span><span><i style="box-shadow:0 0 0 3px var(--ink);background:var(--bg)"></i>Theo lịch nên ở</span></div>`;
}

/* ---------- views ---------- */
function vToday() {
  const t = today(), mins = S.log[t] || 0, goal = S.settings.goal;
  const nl = nextLesson(), d = delta(), cur = currentStage();
  const pr = plan().ranges.find(r => r.id === plannedStage());
  const dueT = dueCards('t:').length, dueI = dueCards('iv:').length, dueR = dueRedo().length;
  const week = [...Array(7)].map((_, i) => addDays(t, i - 6));
  const wmax = Math.max(goal, ...week.map(x => S.log[x] || 0));
  const status = d >= 2 ? `Bạn đang <b>nhanh hơn lịch ${d} ngày</b>.` : d <= -2 ? `Bạn đang <b>chậm hơn lịch ${-d} ngày</b>. Hôm nay cố thêm chút nhé.` : 'Bạn đang <b>đúng lịch</b>.';
  setView(`
  <div class="lhead"><div><h1>Hôm nay, ${viShort(t)}</h1><p class="muted" style="margin:0">Theo lịch, từ ${viShort(pr.from)} đến ${viShort(pr.to)} bạn học Ga ${pr.id}. ${status}</p></div>
  <div class="row"><span class="chip">Đích: thực tập ${viDate(S.settings.target)}</span></div></div>
  ${metroStrip()}
  <div class="grid g4" style="margin-top:24px">
    <div class="card" style="grid-column:span 2;min-width:min(100%,300px)"><h3>Học tiếp</h3>
      ${nl ? `<p style="margin:0 0 4px" class="muted">Ga ${nl.stage.id} · ${esc(nl.stage.title)}</p><p style="font-size:22px;font-weight:800;margin:0 0 12px;line-height:1.2">${esc(nl.id)} · ${esc(lessonTitle(nl.id))}</p>
      ${nl.soon ? '<p class="muted">Bài này đang được soạn. Trong lúc chờ, bạn ôn lại các bài cũ hoặc làm lại bài thi cuối chặng.</p>' : `<a class="btn pri" href="#bai-${esc(nl.id)}">Vào học</a>`}` : '<p>Bạn đã học hết nội dung hiện có. Tuyệt vời!</p>'}
    </div>
    <div class="card"><h3>Ôn tập đến hạn</h3><p class="big">${dueT + dueI + dueR}</p><p class="muted" style="margin:4px 0 10px">${dueT} thẻ thuật ngữ · ${dueR} bài làm lại · ${dueI} câu phỏng vấn</p><a class="btn sm" href="#ontap">Ôn ngay</a></div>
    <div class="card"><h3>Đã học hôm nay</h3><p class="big">${fmtMin(mins)}</p><div class="bar" style="margin:10px 0 6px"><span style="width:${clamp(mins / goal * 100, 0, 100)}%;background:${mins >= goal ? 'var(--green)' : 'var(--blue)'}"></span></div><p class="muted" style="margin:0">Mục tiêu ${fmtMin(goal)} · chuỗi ${streak()} ngày</p></div>
  </div>
  <div class="grid g2" style="margin-top:16px">
    <div class="card"><h3>7 ngày qua</h3><div class="hours" style="height:110px">${week.map(x => `<div class="${(S.log[x] || 0) >= goal ? 'goal' : ''}" style="height:${(S.log[x] || 0) / wmax * 100}%" title="${viShort(x)}: ${fmtMin(S.log[x] || 0)}"></div>`).join('')}</div>
      <div class="row" style="justify-content:space-between;font-size:13px;color:var(--soft)">${week.map(x => `<span>${viShort(x).slice(0, 2)}</span>`).join('')}</div></div>
    <div class="card"><h3>Luật không phao</h3><ul class="md" style="margin:0;padding-left:1.2em">
      <li>Tự gõ mọi dòng code. Bí thì đi theo thứ tự: Sổ tay → gợi ý → hỏi huấn luyện viên → lời giải.</li>
      <li>Gặp lỗi: đọc tên lỗi và số dòng trước, rồi mới bấm "Giải thích".</li>
      <li>Tắt Copilot và mọi AI gợi ý code trong VS Code cho tới Ga 10.</li></ul></div>
  </div>`);
}

function vRoadmap() {
  const cur = currentStage(), { ranges } = plan();
  const stageBlock = s => {
    const f = stageFrac(s), done = f >= 1 - 1e-9, r = ranges.find(x => x.id === s.id);
    const items = s.lessons.map(([id, title]) => {
      const a = avail(id), u = a ? units(LES[id]) : null;
      const chip = !a ? '<span class="chip soon">Đang soạn</span>' : u.done ? '<span class="chip ok">Xong</span>' : u.got ? `<span class="chip cur">${Math.round(u.frac * 100)}%</span>` : '<span class="chip">Chưa học</span>';
      return `<li>${a ? `<a href="#bai-${esc(id)}">${esc(id)} · ${esc(lessonTitle(id))}</a>` : `<span style="flex:1 1 200px">${esc(id)} · ${esc(title)}</span>`}${chip}</li>`;
    }).join('');
    return `<div class="vst ${done ? 'done' : ''} ${s === cur ? 'cur' : ''}"><span class="stop"></span><details ${s === cur ? 'open' : ''}>
      <summary><h3>Ga ${s.id} · ${esc(s.title)}</h3>${r ? `<span class="chip">${viShort(r.from)} – ${viShort(r.to)}</span>` : `<span class="chip">Phần B</span>`}<span class="chip ${done ? 'ok' : ''}">${Math.round(f * 100)}%</span></summary>
      <div class="bar" style="margin:10px 0"><span style="width:${f * 100}%"></span></div>
      <p style="margin:0 0 6px">${esc(s.goal)}</p>
      <p style="margin:8px 0 4px;font-weight:700">Học xong làm được</p><ul class="md" style="margin:0;padding-left:1.2em">${s.can.map(c => '<li>' + esc(c) + '</li>').join('')}</ul>
      <ul class="llist">${items}</ul></details></div>`;
  };
  setView(`<div class="lhead"><div><h1>Lộ trình</h1><p class="muted" style="margin:0">Phần A gồm ${partA().length} ga, chia theo lịch từ ${viDate(S.settings.start)} đến ngày thực tập ${viDate(S.settings.target)}. Đổi ngày trong <a href="#caidat">Cài đặt</a>.</p></div></div>
  <h2 style="margin-top:18px">Phần A: nền tảng để đi thực tập, phỏng vấn</h2>
  <div class="vline">${partA().map(stageBlock).join('')}</div>
  <h2 style="margin-top:28px">Phần B: nâng cao, học trong lúc thực tập</h2>
  <div class="vline b">${STAGES.filter(s => s.part === 'B').map(stageBlock).join('')}</div>`);
}

/* ---------- lesson ---------- */
function inExam(L) { return S.examRun && S.examRun.lid === L.id && S.examRun.end > Date.now(); }
function vLesson(id) {
  const L = LES[id];
  if (!L || !avail(id)) { setView(`<h1>${esc(id)} · ${esc(lessonTitle(id))}</h1><div class="empty">Bài này đang được soạn. Quay lại <a href="#lotrinh">Lộ trình</a>.</div>`); return; }
  let added = false;
  for (const t of (L.terms || [])) { const k = 't:' + norm(t[0]); if (!S.cards[k]) { S.cards[k] = { b: 0, d: today() }; added = true; } }
  const ls = S.les[id] = S.les[id] || {}; if (!ls.seen) { ls.seen = Date.now(); added = true; }
  if (added) save();
  const st = stageOf(id), idx = ORDER.findIndex(o => o.id === id), next = ORDER[idx + 1], prev = ORDER[idx - 1];
  const tabs = [];
  if (L.sections) tabs.push(['ly', 'Lý thuyết']);
  if (L.tasks && L.tasks.length) tabs.push(['may', 'Trên máy bạn']);
  if (L.cmd && L.cmd.length) tabs.push(['lenh', 'Gõ lệnh (' + L.cmd.length + ')']);
  if (L.ex && L.ex.length) tabs.push(['bt', (L.exam ? 'Bài thi (' : 'Bài tập (') + L.ex.length + ')']);
  if (L.quiz && L.quiz.length) tabs.push(['quiz', 'Quiz (' + L.quiz.length + ')']);
  if (L.iv && L.iv.length) tabs.push(['pv', 'Phỏng vấn (' + L.iv.length + ')']);
  if (L.terms && L.terms.length) tabs.push(['tu', 'Thuật ngữ']);
  let tab = UI.tab[id] || (L.exam ? 'bt' : tabs[0][0]);
  if (!tabs.some(t => t[0] === tab)) tab = tabs[0][0];
  const u = units(L);
  setView(`<p class="muted" style="margin:0 0 6px"><a href="#lotrinh">Lộ trình</a> › Ga ${st.id} · ${esc(st.title)}</p>
  <div class="lhead"><div><h1>${esc(id)} · ${esc(L.title)}</h1><div class="row"><span class="chip">Khoảng ${fmtMin(L.min || 60)}</span><span class="chip ${u.done ? 'ok' : u.got ? 'cur' : ''}">${u.done ? 'Đã hoàn thành' : 'Tiến độ ' + Math.round(u.frac * 100) + '%'}</span></div></div>
  <div class="row">${prev ? `<a class="btn sm" href="#bai-${esc(prev.id)}">← Bài trước</a>` : ''}${next ? `<a class="btn sm" href="#bai-${esc(next.id)}">Bài sau →</a>` : ''}</div></div>
  ${L.intro ? '<div class="md">' + md(L.intro) + '</div>' : ''}
  <div class="tabs" role="tablist">${tabs.map(([k, n]) => `<button class="tab" role="tab" data-tab="${k}" aria-selected="${k === tab}">${esc(n)}</button>`).join('')}</div>
  <div id="tabBody"></div>`);
  $$('.tab').forEach(b => b.addEventListener('click', () => { UI.tab[id] = b.dataset.tab; vLesson(id); }));
  const body = $('#tabBody');
  ({ ly: tabTheory, may: tabTasks, lenh: tabCmd, bt: tabEx, quiz: tabQuiz, pv: tabIv, tu: tabTerms })[tab](L, body);
}
function tabTheory(L, body) {
  body.innerHTML = L.sections.map((s, si) => `<section class="sec"><h2>${esc(s.h)}</h2>${s.blocks.map((b, bi) => b.t === 'md' ? '<div class="md">' + md(b.s) + '</div>' :
    `<div class="play" data-code="${si}-${bi}"><div class="bar2"><span>Thử nghiệm: sửa thoải mái rồi bấm Chạy (Ctrl+Enter)</span><span class="row"><button class="btn sm" data-reset>Khôi phục</button><button class="btn sm pri" data-run>Chạy ▶</button></span></div><div class="ed"></div><div class="o"></div></div>`).join('')}</section>`).join('')
    + `<div class="row" style="margin-top:10px"><button class="btn pri" id="goPractice">Đọc xong, sang thực hành →</button></div>`;
  $$('.play', body).forEach(p => {
    const [si, bi] = p.dataset.code.split('-').map(Number), orig = L.sections[si].blocks[bi].s;
    const out = $('.o', p);
    const run = async () => {
      const r = await runCode(cm.getValue(), { mode: 'free' }); markLine(cm, (r.syntax || r.err || {}).line);
      out.innerHTML = r.syntax ? errBox(r.syntax) : r.timeout ? TIMEOUT_BOX : (logsHtml(r.logs) || '<pre class="out muted">(Không có gì được in ra. Dùng console.log để in giá trị.)</pre>') + (r.err ? errBox(r.err) : '');
    };
    const cm = makeEditor($('.ed', p), orig, { onRun: run }); CMS.push(cm);
    $('[data-run]', p).addEventListener('click', run);
    $('[data-reset]', p).addEventListener('click', () => { cm.setValue(orig); out.innerHTML = ''; markLine(cm, null); });
  });
  $('#goPractice').addEventListener('click', () => {
    const ls = S.les[L.id]; if (!ls.read) { ls.read = Date.now(); save(); }
    const order = ['may', 'lenh', 'bt', 'quiz', 'pv'];
    UI.tab[L.id] = order.find(k => (k === 'may' && L.tasks?.length) || (k === 'lenh' && L.cmd?.length) || (k === 'bt' && L.ex?.length) || (k === 'quiz' && L.quiz?.length) || (k === 'pv' && L.iv?.length)) || 'ly';
    vLesson(L.id);
  });
}
function tabTasks(L, body) {
  const ls = S.les[L.id]; ls.tasks = ls.tasks || {};
  body.innerHTML = `<p class="muted">Làm từng bước trên máy của bạn (Windows), xong bước nào tick bước đó. Không có AI ở đây: kẹt thì đọc lại phần Lý thuyết hoặc mở Sổ tay.</p>
  <ul class="tasks">${L.tasks.map((t, i) => `<li><input type="checkbox" id="tk${i}" ${ls.tasks[i] ? 'checked' : ''}><label for="tk${i}" class="md" style="font-weight:400">${md(t)}</label></li>`).join('')}</ul>`;
  $$('input[type=checkbox]', body).forEach((c, i) => c.addEventListener('change', () => { ls.tasks[i] = c.checked ? 1 : 0; save(); checkLessonDone(L); }));
}
const normCmd = s => String(s).trim().replace(/^\$\s*/, '').replace(/\s+/g, ' ').replace(/'/g, '"');
function tabCmd(L, body) {
  body.innerHTML = `<p class="muted">Gõ đúng lệnh bạn sẽ gõ vào terminal (Git Bash). Gõ tay, không dán. Sai 2 lần thì có gợi ý, sai 3 lần thì xem được đáp án.</p>` +
    L.cmd.map(c => { const k = eidOf(L, c), x = S.ex[k] || {}; return `<div class="card" style="margin-bottom:14px" data-c="${esc(c.id)}">
    <div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(c.title)}</h3><span class="chip ${x.p ? 'ok' : ''}">${x.p ? 'Đúng rồi' : 'Chưa làm'}</span></div>
    <div class="md">${md(c.prompt)}</div>
    <div class="cmdin"><span class="prompt">$</span><input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Lệnh của bạn"><button class="btn pri sm" data-chk>Kiểm tra</button></div><div class="fb"></div></div>`; }).join('');
  $$('[data-c]', body).forEach(card => {
    const c = L.cmd.find(z => z.id === card.dataset.c), k = eidOf(L, c), inp = $('input', card), fb = $('.fb', card);
    inp.addEventListener('paste', e => { e.preventDefault(); toast('Gõ tay nhé, ô này chặn dán.'); });
    const check = () => {
      const v = normCmd(inp.value); if (!v) return;
      const x = S.ex[k] = S.ex[k] || { a: 0 }; x.a = (x.a || 0) + 1;
      const ok = (c.answers || []).some(a => normCmd(a) === v) || (c.regex && new RegExp(c.regex).test(v));
      if (ok) { if (!x.p) x.p = Date.now(); save(); fb.innerHTML = `<div class="box pass"><h4>Chính xác</h4>${c.explain ? '<div class="md">' + md(c.explain) + '</div>' : ''}</div>`; $('.chip', card).className = 'chip ok'; $('.chip', card).textContent = 'Đúng rồi'; checkLessonDone(L); }
      else { save(); fb.innerHTML = `<div class="box err"><h4>Chưa đúng (lần ${x.a})</h4>${x.a >= 2 && c.hint ? '<p><b>Gợi ý:</b> ' + mdInline(c.hint) + '</p>' : ''}${x.a >= 3 ? `<p><b>Đáp án:</b> <code>${esc(c.answers[0])}</code>. Gõ lại cho thuộc tay nhé.</p>` : ''}</div>`; }
    };
    $('[data-chk]', card).addEventListener('click', check);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') check(); });
  });
}

/* exercises */
function tabEx(L, body) {
  const exam = !!L.exam, running = inExam(L);
  if (exam && S.examRun && S.examRun.lid === L.id && !running) { finishExam(L); return; }
  if (exam && !running && UI.practice !== L.id) {
    const r = S.exam[L.id];
    body.innerHTML = `<div class="card" style="max-width:760px"><h3>Bài thi cuối chặng: ${L.exam} phút, ${L.ex.length} bài</h3>
      <p>Giống live code khi phỏng vấn: <b>không gợi ý, không AI, không lời giải, không Sổ tay</b>. Hết giờ app tự nộp. Đạt từ 60% trở lên là qua chặng. Thi lại bao nhiêu lần cũng được, app giữ điểm cao nhất.</p>
      ${r ? `<p>Điểm cao nhất: <b>${Math.round(r.best * 100)}%</b> · lần gần nhất ${Math.round(r.last * 100)}% (${viDate(ymd(new Date(r.at)))})</p>` : ''}
      <div class="row"><button class="btn pri" id="startExam">Bắt đầu thi</button>${r ? '<button class="btn" id="practice">Luyện tự do (có gợi ý)</button>' : ''}</div></div>`;
    $('#startExam').addEventListener('click', () => {
      L.ex.forEach(e => lsDel('bkp.t.code-' + eidOf(L, e)));
      S.examRun = { lid: L.id, end: Date.now() + L.exam * 60000, pass: {} }; UI.ex[L.id] = 0; save(); vLesson(L.id);
    });
    if ($('#practice')) $('#practice').addEventListener('click', () => { UI.practice = L.id; vLesson(L.id); });
    return;
  }
  if (exam && !running) { const n = document.createElement('p'); n.className = 'muted'; n.innerHTML = 'Đang luyện tự do, không tính điểm. <a href="#" id="backExam">Về màn hình thi</a>'; body.before(n); $('#backExam').addEventListener('click', ev => { ev.preventDefault(); UI.practice = null; vLesson(L.id); }); }
  exPanel(L, body);
}
let examTick = 0;
function finishExam(L) {
  const pass = (S.examRun && S.examRun.pass) || {};
  const n = L.ex.length, got = L.ex.filter(e => pass[eidOf(L, e)]).length, sc = got / n;
  const r = S.exam[L.id] || { best: 0 }; r.last = sc; r.best = Math.max(r.best || 0, sc); r.at = Date.now(); S.exam[L.id] = r; S.examRun = null; save(); checkLessonDone(L);
  clearInterval(examTick); toast(`Nộp bài: đúng ${got}/${n} bài (${Math.round(sc * 100)}%)`); vLesson(L.id);
}
function exPanel(L, body) {
  const running = inExam(L);
  let i = clamp(UI.ex[L.id] || 0, 0, L.ex.length - 1);
  const stOf = e => { const x = S.ex[eidOf(L, e)] || {}; return x.redo && x.redo <= today() ? 'redo' : x.p ? 'ok' : x.a ? 'try' : ''; };
  body.innerHTML = `${running ? '<div class="examtimer"><span>Đang thi · không gợi ý, không AI</span><span id="examLeft"></span><button class="btn sm" id="submitExam">Nộp bài</button></div>' : ''}
  <div class="exwrap" style="margin-top:${running ? 12 : 0}px"><div class="exlist" role="list">${L.ex.map((e, k) => `<button class="exi" role="listitem" data-k="${k}" aria-current="${k === i}"><span class="st ${running ? (S.examRun.pass?.[eidOf(L, e)] ? 'ok' : '') : stOf(e)}"></span>${esc(e.title)}</button>`).join('')}</div><div id="expanel"></div></div>`;
  $$('.exi', body).forEach(b => b.addEventListener('click', () => { UI.ex[L.id] = +b.dataset.k; exPanel(L, body); }));
  if (running) {
    const tick = () => { const left = S.examRun ? S.examRun.end - Date.now() : 0; const el = $('#examLeft'); if (!el) { clearInterval(examTick); return; } if (left <= 0) return finishExam(L); el.textContent = 'Còn ' + Math.floor(left / 60000) + ':' + z2(Math.floor(left / 1000) % 60); };
    clearInterval(examTick); examTick = setInterval(tick, 1000); tick();
    $('#submitExam').addEventListener('click', () => finishExam(L));
  }
  exOne(L, L.ex[i], $('#expanel'), running);
}
function exOne(L, e, host, running) {
  const k = eidOf(L, e), x = S.ex[k] = S.ex[k] || {};
  const redoDue = !running && x.redo && x.redo <= today();
  UI.redoStarted = UI.redoStarted || {};
  let fresh = false;
  if (redoDue && !UI.redoStarted[k]) { fresh = true; UI.redoStarted[k] = true; }
  const code = fresh ? e.starter : (getText('code-' + k) ?? e.starter);
  const helpOff = running;
  const hints = e.hints || [], shown = Math.min(x.h || 0, hints.length);
  const solOpen = (x.a || 0) >= 6 || ((x.a || 0) >= 3 && shown >= hints.length);
  const ex1 = e.fn ? (e.tests || []).slice(0, 2).map(t => `<code>${esc(e.fn)}(${esc(t[2])})</code> → <code>${esc(t[3])}</code>`).join('<br>') : '';
  host.innerHTML = `<div class="expanel"><div>
    <div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(e.title)}</h2>${e.debug ? '<span class="chip cur">Bài sửa lỗi</span>' : ''}</div>
    ${redoDue ? '<div class="box hint"><h4>Bài làm lại</h4><p>Bạn đã xem lời giải hoặc cần nhiều gợi ý ở bài này. Hôm nay làm lại từ trang trắng cho thuộc hẳn.</p></div>' : ''}
    <div class="md">${md(e.prompt)}</div>
    ${ex1 ? '<p style="margin:6px 0"><b>Ví dụ</b><br>' + ex1 + '</p>' : ''}
    ${e.out != null ? '<p style="margin:6px 0 2px"><b>Kết quả cần in ra</b></p><pre class="out" style="border:1px solid var(--line);border-radius:8px">' + esc(e.out) + '</pre>' : ''}
    <div id="hintBox">${shown ? hints.slice(0, shown).map((h, j) => `<div class="box hint"><h4>Gợi ý ${j + 1}</h4><div class="md">${md(h)}</div></div>`).join('') : ''}</div>
    <div id="aiBox"></div>
  </div><div>
    <div class="edwrap"><div class="lock">Tự gõ, khung này chặn dán · Ctrl+Enter để chạy và chấm · Ctrl+/ để comment</div><div id="ed"></div>
    <div class="edbar"><button class="btn pri" id="runBtn">Chạy &amp; chấm ▶</button>
    ${helpOff ? '' : `<button class="btn sm" id="hintBtn" ${shown >= hints.length ? 'disabled' : ''}>Gợi ý ${shown}/${hints.length}</button>
    ${S.settings.coach ? '<button class="btn sm" id="coachBtn">Hỏi huấn luyện viên</button>' : ''}
    <button class="btn sm" id="solBtn" ${solOpen ? '' : 'disabled'} title="Mở sau khi đã thử 3 lần và xem hết gợi ý">Lời giải</button>`}
    <button class="btn sm" id="resetBtn">Làm lại từ đầu</button></div></div>
    ${helpOff ? '' : `<p class="muted" style="font-size:14px;margin:8px 0 0" id="runCount">Đã chạy ${x.a || 0} lần.${solOpen ? '' : ' Lời giải mở sau khi thử đủ 3 lần và xem hết gợi ý.'}</p>`}
    <div id="resBox"></div>
  </div></div>`;
  const cm = makeEditor($('#ed', host), code, { noPaste: true, onRun: () => run(), onChange: v => saveText('code-' + k, v) }); CMS.push(cm);
  if (fresh) saveText('code-' + k, e.starter);
  if (!fresh && getText('code-' + k) == null && db) getTextRemote('code-' + k).then(v => { if (v != null && cm.getValue() === e.starter) cm.setValue(v); });
  const res = $('#resBox', host);
  async function run() {
    const r = await runCode(cm.getValue(), e.fn ? { mode: 'fn', fn: e.fn, tests: e.tests.map(t => [t[0], t[1]]) } : { mode: 'free' });
    if (!running) x.a = (x.a || 0) + 1;
    let pass = false, html = '';
    if (r.syntax) { html = errBox(r.syntax); markLine(cm, r.syntax.line); }
    else if (r.timeout) { html = TIMEOUT_BOX; markLine(cm, null); }
    else {
      markLine(cm, r.err ? r.err.line : null);
      if (r.err) html += errBox(r.err);
      if (e.fn && r.results.length) {
        pass = r.results.every(z => z.ok);
        html += `<div class="scroll"><table class="res"><tr><th></th><th>Gọi</th><th>Mong đợi</th><th>Nhận được</th></tr>${r.results.map(z => `<tr><td class="k ${z.ok ? 'ok-t' : 'bad-t'}">${z.ok ? '✓' : '✗'}</td><td>${esc(e.fn)}(${esc(z.args)})</td><td>${esc(z.want)}</td><td class="${z.ok ? '' : 'bad-t'}">${z.error ? esc(z.error.name + ': ' + z.error.message) : esc(z.got)}</td></tr>`).join('')}</table></div>`;
        const fe = r.results.find(z => z.error); if (fe && !r.err) { html += errBox(fe.error); markLine(cm, fe.error.line); }
      }
      if (e.out != null && !r.err) {
        const got = r.logs.filter(l => l.t === 'log').map(l => l.s).join('\n').split('\n').map(s => s.trimEnd()).join('\n').trim();
        pass = got === String(e.out).split('\n').map(s => s.trimEnd()).join('\n').trim();
        if (!pass) html += `<div class="box err"><h4>Kết quả in ra chưa khớp</h4><p>So từng dòng giữa "Bạn in ra" và "Kết quả cần in ra": dấu cách, dấu câu, hoa thường đều phải giống.</p></div>`;
      }
      const lg = logsHtml(r.logs, true); if (lg) html += '<p style="margin:10px 0 4px;font-weight:700">Bạn in ra (console)</p>' + lg;
    }
    const failSummary = r.syntax ? 'Lỗi cú pháp: ' + r.syntax.message + ' (dòng ' + r.syntax.line + ')' : r.timeout ? 'Bị dừng vì chạy quá lâu (nghi vòng lặp vô hạn)' : r.err ? r.err.name + ': ' + r.err.message : (r.results || []).filter(z => !z.ok).slice(0, 3).map(z => `${e.fn}(${z.args}) mong đợi ${z.want}, nhận ${z.error ? z.error.message : z.got}`).join('; ');
    UI.last[k] = pass ? 'Đã đúng hết' : failSummary;
    if (pass) {
      if (running) { if (S.examRun) S.examRun.pass[k] = 1; if (!x.p) x.p = Date.now(); save(); res.innerHTML = '<div class="box pass"><h4>Đúng hết test</h4><p>Sang bài tiếp theo trong đề thi.</p></div>' + html; $$('.exi .st')[L.ex.indexOf(e)].className = 'st ok'; return; }
      const first = !x.p; if (!x.p) x.p = Date.now();
      if (x.redo && x.redo <= today() && UI.redoStarted[k]) x.redo = null;
      else if (first && (x.h || 0) >= 2 && !x.sol && !x.redo) x.redo = addDays(today(), 3);
      save(); checkLessonDone(L);
      const nxt = L.ex.indexOf(e) + 1 < L.ex.length;
      res.innerHTML = `<div class="box pass"><h4>Đúng hết rồi!</h4>${e.note ? '<div class="md">' + md(e.note) + '</div>' : ''}${x.redo ? `<p>Bài này hẹn làm lại vào ${viShort(x.redo)} để nhớ lâu.</p>` : ''}
        <div class="row">${nxt ? '<button class="btn pri sm" id="nextEx">Bài tiếp theo →</button>' : ''}${S.settings.coach ? '<button class="btn sm" id="reviewBtn">Nhờ AI nhận xét code</button>' : ''}</div><div class="box ai" id="reviewOut" hidden></div></div>` + html;
      if ($('#nextEx')) $('#nextEx').addEventListener('click', () => { UI.ex[L.id] = L.ex.indexOf(e) + 1; exPanel(L, host.closest('#tabBody')); });
      if ($('#reviewBtn')) $('#reviewBtn').addEventListener('click', ev => askAI(`Bạn là người hướng dẫn code review cho một sinh viên Việt Nam đang tự học lập trình nền tảng. Học viên ĐÃ GIẢI ĐÚNG bài dưới đây. Hãy nhận xét bằng tiếng Việt, tối đa 200 từ, markdown đơn giản: (1) điểm tốt; (2) chỗ cần cải thiện: đặt tên, độ dễ đọc, trường hợp biên, độ phức tạp Big-O; (3) nếu có, một cách viết khác gọn hơn (được phép đưa code vì bài đã giải xong). Thuật ngữ tiếng Anh kèm nghĩa tiếng Việt.\n\nĐỀ BÀI:\n${e.prompt}\n\nCODE CỦA HỌC VIÊN:\n${cm.getValue()}\n\nLỜI GIẢI MẪU (chỉ để bạn tham khảo, đừng khen chê theo kiểu so sánh từng dòng):\n${e.sol}`, $('#reviewOut'), [ev.currentTarget]));
      const li = $$('.exi .st')[L.ex.indexOf(e)]; if (li) li.className = 'st ' + (x.redo ? 'redo' : 'ok');
    } else { save(); res.innerHTML = html; }
    const sb = $('#solBtn'); if (sb && !running) { const open = (x.a || 0) >= 6 || ((x.a || 0) >= 3 && (x.h || 0) >= hints.length); sb.disabled = !open; const rc = $('#runCount'); if (rc) rc.textContent = `Đã chạy ${x.a} lần.` + (open ? '' : ' Lời giải mở sau khi thử đủ 3 lần và xem hết gợi ý.'); }
  }
  $('#runBtn', host).addEventListener('click', run);
  $('#resetBtn', host).addEventListener('click', () => { cm.setValue(e.starter); res.innerHTML = ''; markLine(cm, null); });
  if (helpOff) return;
  $('#hintBtn', host).addEventListener('click', () => {
    x.h = Math.min(hints.length, (x.h || 0) + 1); save();
    $('#hintBox', host).innerHTML = hints.slice(0, x.h).map((h, j) => `<div class="box hint"><h4>Gợi ý ${j + 1}</h4><div class="md">${md(h)}</div></div>`).join('');
    const b = $('#hintBtn', host); b.textContent = `Gợi ý ${x.h}/${hints.length}`; b.disabled = x.h >= hints.length;
    const sb = $('#solBtn'); if (sb) sb.disabled = !((x.a || 0) >= 6 || ((x.a || 0) >= 3 && x.h >= hints.length));
  });
  if ($('#coachBtn', host)) $('#coachBtn', host).addEventListener('click', () => {
    const box = $('#aiBox', host);
    if (box.innerHTML) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="card" style="margin-top:12px"><h3>Hỏi huấn luyện viên AI</h3><p class="muted" style="margin:0 0 8px;font-size:14px">Huấn luyện viên chỉ giải thích và hỏi gợi mở, không viết lời giải.</p>
      <div class="row" style="margin-bottom:8px"><button class="btn sm" data-q="Mình chưa hiểu đề bài này yêu cầu gì. Giải thích lại đề bằng ví dụ cụ thể.">Chưa hiểu đề</button><button class="btn sm" data-q="Mình quên cú pháp cần dùng cho bài này. Nhắc mình cú pháp bằng ví dụ khác.">Quên cú pháp</button><button class="btn sm" data-q="Giải thích giúp mình lỗi hoặc kết quả sai gần nhất nghĩa là gì, mình nên kiểm tra chỗ nào.">Giải thích lỗi</button><button class="btn sm" data-q="Mình bí, gợi ý giúp mình nên nghĩ bước tiếp theo thế nào.">Bước tiếp theo?</button></div>
      <div class="cmdin"><input type="text" id="coachIn" placeholder="Hoặc tự gõ câu hỏi…" aria-label="Câu hỏi cho huấn luyện viên"><button class="btn sm pri" id="coachAsk">Hỏi</button></div>
      <div class="box ai" id="coachOut" hidden></div></div>`;
    const ask = q => { if (!q.trim()) return; askAI(`${COACH_RULES}\n\nĐỀ BÀI:\n${e.prompt}\n${e.fn ? 'Hàm cần viết: ' + e.fn : 'Cần in ra:\n' + e.out}\n\nCODE HIỆN TẠI CỦA HỌC VIÊN:\n${cm.getValue()}\n\nKẾT QUẢ LẦN CHẠY GẦN NHẤT: ${UI.last[k] || 'chưa chạy'}\n\nCÂU HỎI CỦA HỌC VIÊN: ${q}`, $('#coachOut', box), $$('button', box)); };
    $$('[data-q]', box).forEach(b => b.addEventListener('click', () => ask(b.dataset.q)));
    $('#coachAsk', box).addEventListener('click', () => ask($('#coachIn', box).value));
    $('#coachIn', box).addEventListener('keydown', ev => { if (ev.key === 'Enter') ask(ev.target.value); });
  });
  $('#solBtn', host).addEventListener('click', () => {
    const box = $('#aiBox', host);
    if (!x.sol) {
      box.innerHTML = `<div class="box err" style="margin-top:12px"><h4>Xem lời giải?</h4><p>Xem xong, bài này bị đánh dấu "chưa thuộc" và 2 ngày sau bạn phải làm lại từ trang trắng. Đọc để <b>hiểu</b>, đừng chép.</p><div class="row"><button class="btn sm pri" id="solYes">Vẫn xem</button><button class="btn sm" id="solNo">Để mình thử thêm</button></div></div>`;
      $('#solNo', box).addEventListener('click', () => { box.innerHTML = ''; });
      $('#solYes', box).addEventListener('click', () => { x.sol = Date.now(); x.redo = addDays(today(), 2); UI.redoStarted[k] = false; save(); showSol(); });
    } else showSol();
    function showSol() { box.innerHTML = `<div class="card" style="margin-top:12px"><h3>Lời giải mẫu</h3><div id="solEd"></div>${e.note ? '<div class="md" style="margin-top:10px">' + md(e.note) + '</div>' : ''}<p class="muted" style="font-size:14px">Đọc hiểu từng dòng, đóng lời giải lại, rồi tự gõ lại theo cách của bạn.</p></div>`; CMS.push(makeEditor($('#solEd', box), e.sol, { readOnly: true })); }
  });
}

/* quiz */
function tabQuiz(L, body) {
  const ls = S.les[L.id], ans = {};
  const render = () => {
    const n = L.quiz.length, done = Object.keys(ans).length, right = L.quiz.filter((q, i) => ans[i] === q.a).length;
    body.innerHTML = `<p class="muted">Chọn đáp án, đọc giải thích ngay sau mỗi câu. Đạt từ 80% là qua.${ls.quiz ? ` Điểm cao nhất: ${ls.quiz.best}/${ls.quiz.n}.` : ''}</p>` + L.quiz.map((q, i) => `<div class="q"><div class="qt">${i + 1}. ${mdInline(q.q)}</div>${q.code ? '<div class="md"><pre><code>' + esc(q.code) + '</code></pre></div>' : ''}
      ${q.o.map((o, j) => `<button class="opt ${ans[i] != null ? (j === q.a ? 'right' : ans[i] === j ? 'wrong' : '') : ''}" data-i="${i}" data-j="${j}" ${ans[i] != null ? 'disabled' : ''}>${mdInline(o)}</button>`).join('')}
      ${ans[i] != null ? `<div class="box ${ans[i] === q.a ? 'pass' : 'err'}"><h4>${ans[i] === q.a ? 'Đúng' : 'Chưa đúng'}</h4><div class="md">${md(q.why || '')}</div></div>` : ''}</div>`).join('')
      + (done === n ? `<div class="card"><h3>Kết quả: ${right}/${n}</h3><p>${right / n >= 0.8 ? 'Qua quiz. Sang phần Phỏng vấn hoặc bài tiếp theo.' : 'Chưa đạt 80%. Đọc lại phần Lý thuyết rồi làm lại.'}</p><button class="btn" id="redoQuiz">Làm lại quiz</button></div>` : '');
    $$('.opt', body).forEach(b => b.addEventListener('click', () => {
      ans[b.dataset.i] = +b.dataset.j;
      if (Object.keys(ans).length === n) { const sc = L.quiz.filter((q, i) => ans[i] === q.a).length; if (!ls.quiz || sc > ls.quiz.best) ls.quiz = { best: sc, n }; save(); checkLessonDone(L); }
      const y = window.scrollY; render(); window.scrollTo(0, y);
    }));
    if ($('#redoQuiz')) $('#redoQuiz').addEventListener('click', () => { for (const k in ans) delete ans[k]; render(); });
  };
  render();
}

/* interview */
function ivItem(q, key) {
  const c = S.cards[key];
  return `<div class="card" style="margin-bottom:14px" data-iv="${esc(key)}"><div class="row" style="justify-content:space-between"><h3 style="margin:0;flex:1 1 300px">${mdInline(q.q)}</h3>${c ? `<span class="chip">${c.b >= 4 ? 'Thuộc' : c.b >= 2 ? 'Tạm' : 'Đang luyện'} · ôn ${viShort(c.d)}</span>` : ''}</div>
  <p class="muted" style="font-size:14px;margin:6px 0">Tự trả lời trước như đang nói với người phỏng vấn, rồi mới xem đáp án mẫu.</p>
  <textarea aria-label="Câu trả lời của bạn" placeholder="Câu trả lời của bạn…"></textarea>
  <div class="row" style="margin-top:8px"><button class="btn sm" data-show>Xem đáp án mẫu</button>${S.settings.coach ? '<button class="btn sm" data-grade>Nhờ AI chấm</button>' : ''}</div>
  <div class="ans" hidden><div class="box pass"><h4>Đáp án mẫu</h4><div class="md">${md(q.a)}</div></div>
  <p style="margin:6px 0;font-weight:700">Bạn tự đánh giá</p><div class="row"><button class="btn sm" data-r="0">Chưa nói được</button><button class="btn sm" data-r="1">Nói được một phần</button><button class="btn sm" data-r="2">Nói tốt</button></div></div>
  <div class="box ai" hidden></div></div>`;
}
function bindIv(root) {
  $$('[data-iv]', root).forEach(card => {
    const key = card.dataset.iv, q = IVQ[key], ta = $('textarea', card);
    ta.value = getText('ans-' + key.replace(/:/g, '_')) || '';
    ta.addEventListener('input', () => saveText('ans-' + key.replace(/:/g, '_'), ta.value));
    $('[data-show]', card).addEventListener('click', () => { $('.ans', card).hidden = false; });
    $$('[data-r]', card).forEach(b => b.addEventListener('click', () => { rate(key, +b.dataset.r); toast('Đã lưu, câu này sẽ quay lại khi đến hạn ôn'); }));
    const g = $('[data-grade]', card);
    if (g) g.addEventListener('click', () => {
      if (ta.value.trim().length < 20) { toast('Viết câu trả lời của bạn trước (ít nhất vài câu)'); return; }
      askAI(`Bạn là người phỏng vấn tuyển dụng lập trình viên fresher tại Việt Nam. Chấm câu trả lời của ứng viên bằng tiếng Việt, tối đa 180 từ, markdown đơn giản: điểm trên thang 10; các ý đã đúng; các ý còn thiếu hoặc sai so với đáp án mẫu; một gợi ý để nói tự nhiên, tự tin hơn khi phỏng vấn. Thuật ngữ tiếng Anh kèm nghĩa.\n\nCÂU HỎI: ${q.q}\n\nĐÁP ÁN MẪU: ${q.a}\n\nCÂU TRẢ LỜI CỦA ỨNG VIÊN: ${ta.value}`, $('.box.ai', card), [g]);
    });
  });
}
function tabIv(L, body) {
  body.innerHTML = '<p class="muted">Những câu người phỏng vấn hay hỏi về chủ đề của bài. Câu bạn tự đánh giá sẽ quay lại trong mục Ôn tập.</p>' + L.iv.map((q, i) => ivItem(q, 'iv:' + L.id + ':' + i)).join('');
  bindIv(body);
}
function tabTerms(L, body) {
  body.innerHTML = `<p class="muted">Thuật ngữ trong bài đã được thêm vào mục Ôn tập. Bấm loa để nghe phát âm.</p><div class="scroll"><table class="terms">${L.terms.map(t => `<tr><td>${esc(t[0])}</td><td><button class="spk" data-say="${esc(t[0])}" aria-label="Nghe ${esc(t[0])}">${SPK}</button></td><td><b>${esc(t[1])}</b>${t[2] ? '<br><span class="muted">' + mdInline(t[2]) + '</span>' : ''}</td></tr>`).join('')}</table></div>`;
  $$('[data-say]', body).forEach(b => b.addEventListener('click', () => speak(b.dataset.say)));
}

/* ---------- review ---------- */
function vReview() {
  const t = UI.rtab || 'the';
  const dueT = dueCards('t:').sort((a, b) => a[1].b - b[1].b), dueI = dueCards('iv:'), dueR = dueRedo();
  setView(`<div class="lhead"><div><h1>Ôn tập</h1><p class="muted" style="margin:0">Ôn đúng lúc sắp quên thì nhớ lâu nhất. Mỗi ngày dọn sạch mục này trước khi học bài mới.</p></div></div>
  <div class="tabs" role="tablist"><button class="tab" data-t="the" aria-selected="${t === 'the'}">Thẻ thuật ngữ (${dueT.length})</button><button class="tab" data-t="bai" aria-selected="${t === 'bai'}">Bài làm lại (${dueR.length})</button><button class="tab" data-t="pv" aria-selected="${t === 'pv'}">Câu phỏng vấn (${dueI.length})</button></div><div id="rbody"></div>`);
  $$('.tab').forEach(b => b.addEventListener('click', () => { UI.rtab = b.dataset.t; vReview(); }));
  const rb = $('#rbody');
  if (t === 'bai') {
    rb.innerHTML = dueR.length ? '<ul class="llist">' + dueR.map(k => { const lid = Object.keys(LES).find(id => (LES[id].ex || []).some(e => eidOf(LES[id], e) === k)); const L = LES[lid]; const e = L && L.ex.find(z => eidOf(L, z) === k); return e ? `<li><a href="#bai-${esc(lid)}" data-go="${esc(lid)}|${L.ex.indexOf(e)}">${esc(lid)} · ${esc(e.title)}</a><span class="chip cur">Làm lại từ trang trắng</span></li>` : ''; }).join('') + '</ul>' : '<div class="empty">Không có bài nào cần làm lại hôm nay.</div>';
    $$('[data-go]', rb).forEach(a => a.addEventListener('click', () => { const [lid, i] = a.dataset.go.split('|'); UI.tab[lid] = 'bt'; UI.ex[lid] = +i; }));
    return;
  }
  if (t === 'pv') { rb.innerHTML = dueI.length ? dueI.map(([k]) => ivItem(IVQ[k], k)).join('') : '<div class="empty">Chưa có câu phỏng vấn nào đến hạn. Luyện thêm ở mục <a href="#phongvan">Phỏng vấn</a>.</div>'; bindIv(rb); return; }
  const q = dueT.map(([k]) => k).slice(0, 40);
  let flip = false;
  const show = () => {
    if (!q.length) { rb.innerHTML = '<div class="empty">Hết thẻ đến hạn hôm nay. Học bài mới sẽ có thêm thẻ.</div>'; return; }
    const k = q[0], tm = TERMS[k];
    rb.innerHTML = `<div class="flash"><p class="muted">Còn ${q.length} thẻ</p><div class="fcard"><div class="w">${esc(tm.en)}</div><div><button class="spk" id="say" aria-label="Nghe phát âm">${SPK}</button></div>
      ${flip ? `<div style="font-size:22px;font-weight:700">${esc(tm.vi)}</div>${tm.note ? '<div class="muted">' + mdInline(tm.note) + '</div>' : ''}<div class="muted" style="font-size:14px">Bài ${esc(tm.lid)}</div>` : '<p class="muted">Nghĩa là gì? Nghĩ ra câu trả lời rồi lật thẻ.</p>'}</div>
      <div class="row" style="justify-content:center;margin-top:14px">${flip ? '<button class="btn" data-r="0">Quên</button><button class="btn" data-r="1">Nhớ mờ</button><button class="btn pri" data-r="2">Nhớ chắc</button>' : '<button class="btn pri" id="flipBtn">Lật thẻ</button>'}</div></div>`;
    $('#say').addEventListener('click', () => speak(tm.en));
    if ($('#flipBtn')) $('#flipBtn').addEventListener('click', () => { flip = true; show(); });
    $$('[data-r]', rb).forEach(b => b.addEventListener('click', () => { const r = +b.dataset.r; rate(k, r); q.shift(); if (r === 0) q.push(k); flip = false; show(); }));
  };
  show();
}

/* ---------- interview bank ---------- */
function vInterview() {
  const f = UI.ivf || 'all';
  const keys = Object.keys(IVQ).filter(k => avail(IVQ[k].lid) && (f === 'all' || String(stageOf(IVQ[k].lid).id) === f));
  const stages = [...new Set(Object.values(IVQ).map(q => stageOf(q.lid).id))];
  setView(`<div class="lhead"><div><h1>Phỏng vấn</h1><p class="muted" style="margin:0">${Object.keys(IVQ).length} câu hỏi hay gặp khi phỏng vấn fresher, mỗi chặng thêm câu mới. Tập trả lời bằng lời của bạn.</p></div>
  <div style="min-width:220px"><label for="ivf">Lọc theo chặng</label><select id="ivf"><option value="all">Tất cả</option>${stages.map(s => `<option value="${s}" ${f === String(s) ? 'selected' : ''}>Ga ${s} · ${esc(STAGES.find(x => x.id === s).title)}</option>`).join('')}</select></div></div>
  <div id="ivlist">${keys.map(k => ivItem(IVQ[k], k)).join('') || '<div class="empty">Chưa có câu hỏi.</div>'}</div>`);
  $('#ivf').addEventListener('change', ev => { UI.ivf = ev.target.value; vInterview(); });
  bindIv($('#ivlist'));
}

/* ---------- cheat sheet ---------- */
function vCheats() {
  const qv = UI.cq || '', cat = UI.cc || 'all';
  const cats = [...new Set(CHEATS.map(c => c.cat))];
  const list = CHEATS.filter(c => (cat === 'all' || c.cat === cat) && (!qv || norm(c.title + ' ' + c.keys + ' ' + c.md).includes(norm(qv))));
  setView(`<div class="lhead"><div><h1>Sổ tay cú pháp</h1><p class="muted" style="margin:0">Quên cú pháp thì tra ở đây. Tra cứu không phải là phao: lập trình viên nào cũng tra hằng ngày. Cái cần tự có là cách nghĩ.</p></div></div>
  <div class="row" style="margin-bottom:12px"><input type="text" id="cq" class="search" placeholder="Tìm: cắt chuỗi, lặp mảng, git branch…" value="${esc(qv)}" aria-label="Tìm trong sổ tay"></div>
  <div class="row" style="margin-bottom:8px">${['all', ...cats].map(c => `<button class="btn sm ${c === cat ? 'pri' : ''}" data-cat="${esc(c)}">${c === 'all' ? 'Tất cả' : esc(c)}</button>`).join('')}</div>
  <div id="clist">${list.map(c => `<div class="cheat"><h4>${esc(c.title)} <span class="chip">${esc(c.cat)}</span></h4><div class="md">${md(c.md)}</div></div>`).join('') || '<div class="empty">Không tìm thấy. Thử từ khoá khác, bỏ dấu cũng được.</div>'}</div>`);
  const inp = $('#cq');
  inp.addEventListener('input', () => { UI.cq = inp.value; const pos = inp.selectionStart; vCheats(); const n = $('#cq'); n.focus(); n.setSelectionRange(pos, pos); });
  $$('[data-cat]').forEach(b => b.addEventListener('click', () => { UI.cc = b.dataset.cat; vCheats(); }));
}

/* ---------- progress ---------- */
function vProgress() {
  const t = today(), days = [...Array(28)].map((_, i) => addDays(t, i - 27)), goal = S.settings.goal;
  const tot = Object.values(S.log).reduce((a, b) => a + b, 0), mx = Math.max(goal, ...days.map(d => S.log[d] || 0));
  const exDone = Object.values(S.ex).filter(x => x.p).length, lesDone = Object.values(S.les).filter(x => x.done).length;
  let best = 0, run = 0; Object.keys(S.log).sort().reduce((prev, d) => { if ((S.log[d] || 0) >= 30) { run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1; best = Math.max(best, run); return d; } run = 0; return null; }, null);
  setView(`<div class="lhead"><div><h1>Tiến độ</h1><p class="muted" style="margin:0">Giờ học chỉ tính lúc app đang mở và bạn đang thao tác. Rời máy hơn 5 phút thì đồng hồ dừng.</p></div></div>
  <div class="grid g4"><div class="card"><h3>Tổng giờ học</h3><p class="big">${fmtMin(tot)}</p></div><div class="card"><h3>Bài học xong</h3><p class="big">${lesDone}</p></div><div class="card"><h3>Bài tập đã giải</h3><p class="big">${exDone}</p></div><div class="card"><h3>Chuỗi dài nhất</h3><p class="big">${best} ngày</p><p class="muted" style="margin:4px 0 0">Ngày tính khi học từ 30 phút</p></div></div>
  <div class="card" style="margin-top:16px"><h3>28 ngày gần nhất</h3><div class="hours">${days.map(d => `<div class="${(S.log[d] || 0) >= goal ? 'goal' : ''}" style="height:${(S.log[d] || 0) / mx * 100}%" title="${viShort(d)}: ${fmtMin(S.log[d] || 0)}"></div>`).join('')}</div><div class="row" style="justify-content:space-between;font-size:13px;color:var(--soft)"><span>${viShort(days[0])}</span><span>Xanh lá: đạt mục tiêu ${fmtMin(goal)}</span><span>${viShort(t)}</span></div></div>
  <div class="card" style="margin-top:16px"><h3>Từng chặng</h3>${STAGES.map(s => { const f = stageFrac(s); const r = S.exam[s.lessons[s.lessons.length - 1][0]]; return `<div style="margin:10px 0"><div class="row" style="justify-content:space-between"><span><b>Ga ${s.id}</b> · ${esc(s.title)}</span><span class="muted">${Math.round(f * 100)}%${r ? ' · thi ' + Math.round(r.best * 100) + '%' : ''}</span></div><div class="bar"><span style="width:${f * 100}%;${s.part === 'B' ? 'background:var(--green)' : ''}"></span></div></div>`; }).join('')}</div>`);
}

/* ---------- settings ---------- */
function vSettings() {
  const st = S.settings;
  setView(`<h1>Cài đặt</h1>
  <div class="grid g2" style="max-width:900px">
    <div class="card"><h3>Lịch học</h3>
      <p><label for="sStart">Ngày bắt đầu</label><input type="date" id="sStart" value="${esc(st.start)}"></p>
      <p><label for="sTarget">Ngày đi thực tập (đích của Phần A)</label><input type="date" id="sTarget" value="${esc(st.target)}"></p>
      <p><label for="sGoal">Mục tiêu mỗi ngày (phút)</label><input type="number" id="sGoal" min="30" max="720" step="15" value="${esc(st.goal)}"></p>
      <p class="muted" style="font-size:14px;margin:0">App chia các ga theo khoảng thời gian này. Hiện có ${daysBetween(st.start, st.target)} ngày.</p></div>
    <div class="card"><h3>Huấn luyện viên AI</h3><p><label><input type="checkbox" id="sCoach" ${st.coach ? 'checked' : ''} style="width:20px;height:20px;vertical-align:-4px;margin-right:8px">Hiện nút hỏi AI, nhờ AI nhận xét và chấm</label></p>
      <p class="muted" style="font-size:14px">Tắt hẳn nếu bạn muốn luyện hoàn toàn không AI. Trong bài thi cuối chặng AI luôn bị tắt.</p>
      <h3 style="margin-top:16px">Đồng bộ</h3><p class="muted" style="font-size:14px;margin:0" id="syncTxt"></p></div>
    <div class="card"><h3>Sao lưu tiến độ</h3><p class="muted" style="font-size:14px">Chép đoạn dữ liệu này cất đi, hoặc dán bản sao lưu cũ vào ô dưới để khôi phục.</p>
      <div class="row"><button class="btn sm" id="copyBk">Chép dữ liệu</button></div>
      <p><label for="imp">Khôi phục từ bản sao lưu</label><textarea id="imp" placeholder='{"v":1,…}'></textarea></p><button class="btn sm" id="doImp">Khôi phục</button></div>
    <div class="card"><h3>Xoá tiến độ</h3><p class="muted" style="font-size:14px">Xoá toàn bộ giờ học, bài đã làm, thẻ ôn tập. Không hoàn tác được.</p><div id="rst"><button class="btn sm" id="rstBtn">Xoá toàn bộ…</button></div></div>
  </div>`);
  $('#syncTxt').textContent = db ? 'Tiến độ đang lưu vào tài khoản đồng bộ của bạn, mở trên PC hay điện thoại đều thấy.' : 'Tiến độ đang lưu trên trình duyệt này. Bấm nút ☁ ở góc màn hình để đăng nhập và đồng bộ giữa các máy.';
  const upd = () => { const a = $('#sStart').value, b = $('#sTarget').value, g = +$('#sGoal').value; if (a && b && daysBetween(a, b) >= 14) { st.start = a; st.target = b; } else toast('Ngày thực tập phải sau ngày bắt đầu ít nhất 2 tuần'); if (g >= 15) st.goal = g; save(); };
  ['sStart', 'sTarget', 'sGoal'].forEach(i => $('#' + i).addEventListener('change', upd));
  $('#sCoach').addEventListener('change', ev => { st.coach = ev.target.checked; save(); });
  $('#copyBk').addEventListener('click', async () => { try { await navigator.clipboard.writeText(JSON.stringify(S)); toast('Đã chép dữ liệu'); } catch { $('#imp').value = JSON.stringify(S); toast('Không chép tự động được, dữ liệu đã hiện ở ô bên dưới'); } });
  $('#doImp').addEventListener('click', () => { try { const o = JSON.parse($('#imp').value); if (o.v !== 1) throw 0; S = normalize(o); save(); toast('Đã khôi phục'); route(); } catch { toast('Dữ liệu không hợp lệ'); } });
  $('#rstBtn').addEventListener('click', () => {
    $('#rst').innerHTML = '<p><b>Chắc chắn xoá hết?</b></p><div class="row"><button class="btn sm" id="rYes" style="border-color:var(--red);color:var(--red)">Xoá thật</button><button class="btn sm" id="rNo">Huỷ</button></div>';
    $('#rNo').addEventListener('click', vSettings);
    $('#rYes').addEventListener('click', () => { const s0 = S.settings; S = fresh(); S.settings = s0; save(); toast('Đã xoá tiến độ'); vSettings(); });
  });
}

const VIEWS = { homnay: vToday, lotrinh: vRoadmap, ontap: vReview, phongvan: vInterview, sotay: vCheats, tiendo: vProgress, caidat: vSettings };
route();
initRemote();
cap('sample'); cap('tts');
}
