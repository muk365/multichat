const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DESKTOP_PORT = Number(process.env.MULTICHAT_PORT || 17432);

let mainWindow = null;
let stopBackend = null;

// Enforce single instance so clicking the shortcut focuses the open Studio window
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

async function bootLocalServer() {
  process.env.DESKTOP_MODE = 'true';
  process.env.PUBLIC_MODE = 'false';
  process.env.HOST = '127.0.0.1';
  process.env.PORT = String(DESKTOP_PORT);
  process.env.APP_URL = `http://localhost:${DESKTOP_PORT}`;
  process.env.CLIENT_URL = `http://localhost:${DESKTOP_PORT}`;
  process.env.DATA_DIR = path.join(app.getPath('userData'), 'data');

  const serverEntry = pathToFileURL(path.join(__dirname, '../server/index.js')).href;
  const mod = await import(serverEntry);
  stopBackend = mod.stopServer;
  if (typeof mod.setDesktopInstallHandler === 'function') {
    mod.setDesktopInstallHandler(async (installerPath) => {
      await shell.openPath(installerPath);
      if (typeof stopBackend === 'function') stopBackend();
      app.quit();
    });
  }
  await mod.startServer();
}

function createWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 620,
    title: 'MultiChat Studio',
    backgroundColor: '#09090d',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '../build/icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Open OAuth login flows & external links in the user's real default browser
  // (Required by Google OAuth, which blocks sign-in inside embedded Electron windows)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowedOrigin = `http://localhost:${DESKTOP_PORT}`;
    let isAllowed = false;
    try {
      isAllowed = new URL(url).origin === allowedOrigin;
    } catch {}
    if (!isAllowed) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) {
        shell.openExternal(url);
      }
    }
  });

  mainWindow.loadURL(`http://localhost:${DESKTOP_PORT}/studio`);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    await bootLocalServer();
    createWindow();
  } catch (err) {
    dialog.showErrorBox(
      'MultiChat Studio — Startup Error',
      `Could not start local chat server on port ${DESKTOP_PORT}.\n\n${err?.message || err}`
    );
    app.quit();
  }
});

app.on('window-all-closed', () => {
  if (typeof stopBackend === 'function') stopBackend();
  app.quit();
});
