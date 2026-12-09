const { app, BrowserWindow, ipcMain, net, protocol } = require('electron')
const { join } = require('node:path')
const { pathToFileURL } = require('node:url')
const { assetName, fullscreenShortcut, gameUrl } = require('./runtime.cjs')

protocol.registerSchemesAsPrivileged([
  { scheme: 'neonstead', privileges: { standard: true, secure: true, supportFetchAPI: true } },
])

function createWindow() {
  const win = new BrowserWindow({
    title: 'Neonstead',
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 500,
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: '#171923',
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  const contents = win.webContents
  win.removeMenu()
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', event => event.preventDefault())
  contents.on('before-input-event', (event, input) => {
    if (!fullscreenShortcut(input)) return
    event.preventDefault()
    if (!input.isAutoRepeat) win.setFullScreen(!win.isFullScreen())
  })
  win.once('ready-to-show', () => win.show())
  void win.loadURL(gameUrl).catch(error => {
    console.error('Unable to load Neonstead:', error.message)
    app.exit(1)
  })
}

app.whenReady().then(() => {
  protocol.handle('neonstead', request => {
    const asset = assetName(request.url)
    if (request.method !== 'GET' || !asset) return new Response(null, { status: 404 })
    return net.fetch(pathToFileURL(join(app.getAppPath(), 'dist', asset)).href)
  })
  ipcMain.on('neonstead:fullscreen', event => {
    if (event.senderFrame?.url !== gameUrl) return
    const win = BrowserWindow.fromWebContents(event.sender)
    if (win) win.setFullScreen(!win.isFullScreen())
  })
  ipcMain.on('neonstead:quit', event => {
    if (event.senderFrame?.url === gameUrl) app.quit()
  })
  createWindow()
})

app.on('window-all-closed', () => app.quit())
