// Kitefall as a desktop program: the same game files in their own window, served from inside the program, with no internet needed.
const { app, BrowserWindow, protocol, net, shell, ipcMain } = require('electron');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const root = fs.existsSync(path.join(__dirname, 'game')) ? path.join(__dirname, 'game') : path.join(__dirname, '..');
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('disable-component-update'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();
// Steam, when it is there. Put steamworks.js in node_modules and the App ID in steam_appid.txt; without them the game runs just the same.
let steam = null; try { const id = +fs.readFileSync(path.join(__dirname, 'steam_appid.txt'), 'utf8'); if (id) { steam = require('steamworks.js').init(id); } } catch { /* not started from Steam */ }
ipcMain.on('achieve', (_, id) => { if (/^[a-z0-9]+$/.test(id)) try { steam?.achievement.activate(id); } catch { /* offline */ } });
ipcMain.on('quit', () => app.quit());
app.whenReady().then(() => {
  protocol.handle('game', q => { const f = path.normalize(path.join(root, decodeURIComponent(new URL(q.url).pathname))); if (f !== root && !f.startsWith(root + path.sep)) return new Response('', { status: 403 }); return net.fetch(pathToFileURL(f === root + path.sep || f === root ? path.join(root, 'index.html') : f).toString()); });
  const w = new BrowserWindow({ width: 1600, height: 900, fullscreen: !process.argv.includes('--window'), backgroundColor: '#2f6478', autoHideMenuBar: true, title: 'Kitefall', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, backgroundThrottling: false } });
  w.removeMenu(); w.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; }); w.webContents.on('will-navigate', (e, u) => { if (!u.startsWith('game://')) e.preventDefault(); });
  w.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.key === 'F11' || i.key === 'Enter' && i.alt)) { w.setFullScreen(!w.isFullScreen()); e.preventDefault(); } });
  app.on('second-instance', () => w.focus()); w.loadURL('game://kitefall/index.html');
});
app.on('window-all-closed', () => app.quit());
