// Lưu dữ liệu vào 1 file JSON trong thư mục dữ liệu của app (%APPDATA%\PThanh Hub) + sao lưu mỗi ngày.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const dir = () => app.getPath('userData');
const dataFile = () => path.join(dir(), 'data.json');
const backupDir = () => path.join(dir(), 'backups');
const pad = (n) => String(n).padStart(2, '0');
const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const KEEP = 30;

function ensure() { fs.mkdirSync(backupDir(), { recursive: true }); }

function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }

function listBackups() {
  try {
    return fs.readdirSync(backupDir())
      .filter((f) => /^data-\d{4}-\d{2}-\d{2}(-\d{6})?\.json$/.test(f))
      .sort().reverse()
      .map((name) => {
        const m = name.match(/data-(\d{4})-(\d{2})-(\d{2})(?:-(\d{2})(\d{2})(\d{2}))?/);
        return { name, label: `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}:${m[5]}` : ''}`, size: fs.statSync(path.join(backupDir(), name)).size };
      });
  } catch { return []; }
}

function prune() {
  const all = listBackups();
  for (const b of all.slice(KEEP)) { try { fs.unlinkSync(path.join(backupDir(), b.name)); } catch { /* bỏ qua */ } }
}

function load() {
  ensure();
  if (fs.existsSync(dataFile())) {
    try { return readJson(dataFile()); } catch (e) {
      const bad = dataFile() + `.loi-${Date.now()}`;
      try { fs.copyFileSync(dataFile(), bad); } catch { /* bỏ qua */ }
      for (const b of listBackups()) { try { return readJson(path.join(backupDir(), b.name)); } catch { /* thử bản tiếp */ } }
    }
  }
  return null;
}

function save(data) {
  ensure();
  const today = path.join(backupDir(), `data-${stamp()}.json`);
  if (fs.existsSync(dataFile()) && !fs.existsSync(today)) { try { fs.copyFileSync(dataFile(), today); prune(); } catch { /* bỏ qua */ } }
  const tmp = dataFile() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data), 'utf8');
  fs.renameSync(tmp, dataFile());
  return { ok: true };
}

function backupNow() {
  ensure();
  if (!fs.existsSync(dataFile())) return { ok: false };
  const d = new Date();
  fs.copyFileSync(dataFile(), path.join(backupDir(), `data-${stamp(d)}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.json`));
  prune();
  return { ok: true };
}

function restore(name) {
  if (!/^data-\d{4}-\d{2}-\d{2}(-\d{6})?\.json$/.test(name)) return null;
  try { return readJson(path.join(backupDir(), name)); } catch { return null; }
}

module.exports = { load, save, backupNow, listBackups, restore, dataFile, backupDir, dir };
