const { contextBridge } = require('electron');
// Cho trang biết đang chạy trong app Windows (ẩn link về web PThanh Hub, v.v.).
contextBridge.exposeInMainWorld('pthubDesktop', { isDesktop: true });
