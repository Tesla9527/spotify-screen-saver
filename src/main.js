const { app, BrowserWindow, ipcMain, screen, session } = require('electron');
const path = require('path');
const { fetchCovers } = require('./spotify');
const { proxy } = require('./config');

function parseArgs() {
  const args = process.argv.slice(1);
  for (let i = 0; i < args.length; i++) {
    const a = args[i].toLowerCase();
    if (a === '/s' || a === '-s') return 'screensaver';
    if (a === '/c' || a === '-c') return 'config';
    if ((a === '/p' || a === '-p') && args[i + 1]) return 'screensaver';
  }
  return 'screensaver';
}

function createScreensaverWindows() {
  for (const display of screen.getAllDisplays()) {
    const win = new BrowserWindow({
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
      frame: false,
      fullscreen: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      backgroundColor: '#000000',
      webPreferences: {
        preload: path.join(__dirname, 'preload.js'),
        contextIsolation: true,
        nodeIntegration: false
      }
    });
    win.loadFile(path.join(__dirname, 'screensaver', 'index.html'));
    win.setMenuBarVisibility(false);
  }
}

ipcMain.handle('spotify:getCovers', async () => {
  try {
    return { covers: await fetchCovers() };
  } catch (err) {
    return { error: err.message, covers: [] };
  }
});

ipcMain.on('exit-screensaver', () => app.quit());

app.whenReady().then(async () => {
  if (proxy) {
    await session.defaultSession.setProxy({ proxyRules: proxy });
  }

  if (parseArgs() === 'config') {
    app.quit();
  } else {
    createScreensaverWindows();
  }
});

app.on('window-all-closed', () => app.quit());
