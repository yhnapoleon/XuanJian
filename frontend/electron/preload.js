const { contextBridge, ipcRenderer } = require('electron');

// Read apiBase from main-process arguments (most reliable)
const apiBaseArg = process.argv.find(a => a.startsWith('--xuanjian-api-base='));
const apiBase = apiBaseArg ? apiBaseArg.split('=')[1] : '';

const debugArg = process.argv.find(a => a.startsWith('--xuanjian-debug='));
const isDebug = debugArg ? debugArg.split('=')[1] === '1' : false;

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  isDebug: isDebug,
  apiBase: apiBase,
  // Allow renderer to fetch backend logs
  getLogs: () => ipcRenderer.invoke('xuanjian:getLogs'),
  checkBackend: () => ipcRenderer.invoke('xuanjian:checkBackend'),
  onBackendLog: (callback) => {
    // Poll logs every 500ms for debug panel
    ipcRenderer.on('xuanjian:log', (_event, msg) => callback(msg));
  },
});
