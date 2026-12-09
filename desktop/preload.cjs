const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('neonstead', {
  fullscreen: () => ipcRenderer.send('neonstead:fullscreen'),
  quit: () => ipcRenderer.send('neonstead:quit'),
})
