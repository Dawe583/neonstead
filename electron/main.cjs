const { app, BrowserWindow, shell } = require('electron')
const path = require('node:path')

app.setName('Neonstead')

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 864,
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: '#161820',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  window.once('ready-to-show', () => window.show())
  window.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  const devUrl = process.env.NEONSTEAD_DEV_URL
  if (devUrl) window.loadURL(devUrl)
  else window.loadFile(path.join(__dirname, '../dist/index.html'))
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
