const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('desktop', { achieve: id => ipcRenderer.send('achieve', String(id)), quit: () => ipcRenderer.send('quit') });
