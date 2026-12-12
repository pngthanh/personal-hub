// App học trên Windows (Pre TOEIC / Anh văn căn bản 2 / Bơi Không Phao).
// Mỗi app là 1 bộ cài riêng, dùng chung file này; app nào được ghi trong package.json (pthubLearnApp) lúc đóng gói.
// Bài học đóng gói sẵn trong app (học được khi mất mạng); tiến độ đồng bộ qua Supabase giống bản web.
const { app, BrowserWindow, shell, protocol, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const pkg = require('../package.json');
const APP = process.env.PTHUB_LEARN_APP || pkg.pthubLearnApp || 'toeic';
const META = require('./apps.json')[APP];
const SCHEME = 'pthub';
const START = `${SCHEME}://${APP}/index.html`;
const ROOT = path.join(__dirname, '..', 'dist');

app.commandLine.appendSwitch('lang', 'vi');
if (process.env.PTHUB_USERDATA) app.setPath('userData', process.env.PTHUB_USERDATA);
app.setName(META.productName);
app.setAppUserModelId(META.appId);
if (!app.requestSingleInstanceLock()) app.quit();

// pthub://<app>/... → dist/<app>/... ; pthub://<app>/learn/... → dist/learn/... (file đồng bộ dùng chung)
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
function serve(req) {
  const u = new URL(req.url);
  let p = decodeURIComponent(u.pathname);
  if (p === '/' || p === '') p = '/index.html';
  const file = p.startsWith('/learn/') ? path.join(ROOT, p) : path.join(ROOT, u.hostname, p);
  if (u.hostname !== APP || !file.startsWith(ROOT + path.sep)) return new Response('Không có', { status: 404 });
  return net.fetch(pathToFileURL(file).toString()).catch(() => new Response('Không có', { status: 404 }));
}

let win = null;
function show() { if (!win) return createWindow(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
function createWindow() {
  win = new BrowserWindow({
    width: 1366, height: 860, minWidth: 960, minHeight: 620, show: false, title: META.productName,
    icon: path.join(__dirname, 'icons', APP + '.png'), backgroundColor: META.bg, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  win.setMenu(null);
  win.loadURL(START);
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  win.on('page-title-updated', (e) => e.preventDefault());
  // Link ra ngoài (trang IIG, tài liệu…) mở bằng trình duyệt, không mở trong app.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith(`${SCHEME}://${APP}/`)) return;
    e.preventDefault();
    if (/^https?:/i.test(url)) shell.openExternal(url);
  });
  // Phím tắt: F5/Ctrl+R tải lại, Ctrl +/- /0 phóng to thu nhỏ, F11 toàn màn hình.
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    const k = i.key.toLowerCase(), wc = win.webContents;
    if (k === 'f5' || (i.control && k === 'r')) { wc.reload(); e.preventDefault(); }
    else if (i.control && (k === '=' || k === '+')) { wc.setZoomLevel(Math.min(wc.getZoomLevel() + 0.5, 4)); e.preventDefault(); }
    else if (i.control && k === '-') { wc.setZoomLevel(Math.max(wc.getZoomLevel() - 0.5, -3)); e.preventDefault(); }
    else if (i.control && k === '0') { wc.setZoomLevel(0); e.preventDefault(); }
    else if (k === 'f11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  win.on('closed', () => { win = null; });
}

app.on('second-instance', show);
app.on('window-all-closed', () => app.quit());
app.whenReady().then(() => { protocol.handle(SCHEME, serve); createWindow(); });
