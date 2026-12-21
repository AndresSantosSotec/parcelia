const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('parceliaDesktop', {
  isElectron: true,
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  },
  getLocation: () => ipcRenderer.invoke('parcelia:get-location'),
});
