const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('screensaverAPI', {
  getCovers: () => ipcRenderer.invoke('spotify:getCovers'),
  exit: () => ipcRenderer.send('exit-screensaver')
});
