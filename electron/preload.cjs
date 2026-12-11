const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hub', {
  isDesktop: true,
  load: () => ipcRenderer.invoke('store:load'),
  save: (data) => ipcRenderer.invoke('store:save', data),
  info: () => ipcRenderer.invoke('store:info'),
  listBackups: () => ipcRenderer.invoke('store:listBackups'),
  restoreBackup: (name) => ipcRenderer.invoke('store:restore', name),
  backupNow: () => ipcRenderer.invoke('store:backupNow'),
  openDataFolder: () => ipcRenderer.invoke('store:openFolder'),
  exportData: (data, name) => ipcRenderer.invoke('file:export', data, name),
  importData: () => ipcRenderer.invoke('file:import'),
  syncPortal: () => ipcRenderer.invoke('portal:sync'),
  setTheme: (theme) => ipcRenderer.send('app:theme', theme),
  applySettings: (settings) => ipcRenderer.send('app:settings', settings),
  setReminders: (list) => ipcRenderer.send('app:reminders', list),
  onFlush: (fn) => { ipcRenderer.removeAllListeners('app:flush'); ipcRenderer.on('app:flush', async () => { try { await fn(); } finally { ipcRenderer.send('app:flushed'); } }); }
});
