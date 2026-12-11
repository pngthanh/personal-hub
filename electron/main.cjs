// PThanh Hub · tiến trình chính của Electron (cửa sổ, khay hệ thống, lưu file, thông báo, đồng bộ cổng SV).
const { app, BrowserWindow, ipcMain, dialog, shell, Tray, Menu, Notification, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');
const store = require('./store.cjs');
const portal = require('./portal.cjs');

app.commandLine.appendSwitch('lang', 'vi');
if (process.env.PTHUB_USERDATA) app.setPath('userData', process.env.PTHUB_USERDATA);
app.setAppUserModelId('vn.pthanh.hub');
if (!app.requestSingleInstanceLock()) { app.quit(); }

const ICON = path.join(__dirname, 'assets', 'icon.png');
const TRAY_ICON = path.join(__dirname, 'assets', 'tray.png');
const OVERLAY = { dark: { color: '#151A21', symbolColor: '#9AA4B4' }, light: { color: '#FFFFFF', symbolColor: '#5A6475' } };
const BG = { dark: '#0E1116', light: '#F3F5F9' };
let win = null, tray = null, quitting = false, trayHintShown = false;
let settings = { notify: true, notifyDaysBefore: 1, runInBackground: true, launchAtStartup: false };
let reminders = [];
const startHidden = process.argv.includes('--hidden');

function showWindow() {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1100, minHeight: 680, show: false, title: 'PThanh Hub', icon: ICON,
    backgroundColor: BG.dark, titleBarStyle: 'hidden', titleBarOverlay: { ...OVERLAY.dark, height: 43 },
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  win.setMenu(null);
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  win.once('ready-to-show', () => { if (!startHidden) { win.maximize(); win.show(); } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) e.preventDefault(); });
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    if (!settings.runInBackground) { quitApp(); return; }
    win.hide();
    if (!trayHintShown && Notification.isSupported()) {
      trayHintShown = true;
      new Notification({ title: 'PThanh Hub vẫn chạy nền', body: 'App ở khay hệ thống (góc phải taskbar) để báo hạn đóng tiền. Tắt trong Cài đặt nếu không cần.', icon: ICON }).show();
    }
  });
  win.on('closed', () => { win = null; });
}

function createTray() {
  if (tray) return;
  tray = new Tray(nativeImage.createFromPath(TRAY_ICON));
  tray.setToolTip('PThanh Hub');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Mở PThanh Hub', click: showWindow },
    { type: 'separator' },
    { label: 'Thoát hẳn', click: () => quitApp() }
  ]));
  tray.on('click', showWindow);
}

async function quitApp() {
  quitting = true;
  if (win && !win.isDestroyed()) {
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 1500);
      ipcMain.once('app:flushed', () => { clearTimeout(t); resolve(); });
      win.webContents.send('app:flush');
    });
  }
  app.quit();
}

// ===== Nhắc hạn đóng tiền =====
const notifiedFile = () => path.join(store.dir(), 'notified.json');
let notified = {};
function loadNotified() { try { notified = JSON.parse(fs.readFileSync(notifiedFile(), 'utf8')); } catch { notified = {}; } }
function saveNotified() {
  const cutoff = Date.now() - 60 * 86400000;
  for (const [k, t] of Object.entries(notified)) if (t < cutoff) delete notified[k];
  try { fs.writeFileSync(notifiedFile(), JSON.stringify(notified)); } catch { /* bỏ qua */ }
}
function daysUntil(iso) {
  const n = new Date(); const [y, m, d] = iso.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000);
}
function checkReminders() {
  if (!settings.notify || !Notification.isSupported()) return;
  const before = Number(settings.notifyDaysBefore) || 0;
  let changed = false;
  for (const r of reminders) {
    const dd = daysUntil(r.date);
    let tag = null, title = null;
    if (dd === 0) { tag = 'today'; title = `Hôm nay đóng: ${r.title}`; }
    else if (before > 0 && dd > 0 && dd <= before) { tag = 'before'; title = dd === 1 ? `Ngày mai đóng: ${r.title}` : `Còn ${dd} ngày: ${r.title}`; }
    if (!tag) continue;
    const key = `${r.key}|${r.date}|${tag}`;
    if (notified[key]) continue;
    notified[key] = Date.now(); changed = true;
    const n = new Notification({ title, body: r.body, icon: ICON });
    n.on('click', showWindow);
    n.show();
  }
  if (changed) saveNotified();
}

function applySettings(s) {
  settings = { ...settings, ...s };
  if (process.platform === 'win32' && app.isPackaged) {
    try { app.setLoginItemSettings({ openAtLogin: !!settings.launchAtStartup, args: ['--hidden'] }); } catch { /* bỏ qua */ }
  }
}

// ===== IPC =====
ipcMain.handle('store:load', () => store.load());
ipcMain.handle('store:save', (_e, data) => { try { return store.save(data); } catch (e) { return { ok: false, error: e.message }; } });
ipcMain.handle('store:info', () => ({ dataPath: store.dataFile(), backupDir: store.backupDir(), version: app.getVersion() }));
ipcMain.handle('store:listBackups', () => store.listBackups());
ipcMain.handle('store:restore', (_e, name) => store.restore(name));
ipcMain.handle('store:backupNow', () => { try { return store.backupNow(); } catch (e) { return { ok: false, error: e.message }; } });
ipcMain.handle('store:openFolder', () => shell.openPath(store.dir()));
ipcMain.handle('file:export', async (_e, data, name) => {
  const r = await dialog.showSaveDialog(win, { title: 'Xuất file sao lưu', defaultPath: path.join(app.getPath('documents'), name || 'PThanh-Hub.json'), filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, JSON.stringify(data, null, 2), 'utf8');
  return { ok: true, path: r.filePath };
});
ipcMain.handle('file:import', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Chọn file dữ liệu', properties: ['openFile'], filters: [{ name: 'JSON', extensions: ['json'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  return { text: fs.readFileSync(r.filePaths[0], 'utf8'), name: path.basename(r.filePaths[0]) };
});
ipcMain.handle('portal:sync', () => portal.sync(win));
ipcMain.on('app:theme', (_e, theme) => {
  if (!win || !OVERLAY[theme]) return;
  try { win.setTitleBarOverlay({ ...OVERLAY[theme], height: 43 }); } catch { /* không hỗ trợ */ }
  win.setBackgroundColor(BG[theme]);
});
ipcMain.on('app:settings', (_e, s) => { applySettings(s || {}); checkReminders(); });
ipcMain.on('app:reminders', (_e, list) => { reminders = Array.isArray(list) ? list : []; checkReminders(); });

app.on('second-instance', showWindow);
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => { if (!settings.runInBackground || quitting) app.quit(); });
app.whenReady().then(() => {
  loadNotified();
  createWindow();
  createTray();
  setInterval(checkReminders, 30 * 60 * 1000);
});
