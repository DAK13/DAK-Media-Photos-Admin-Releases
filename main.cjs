const { app, BrowserWindow, Menu, ipcMain, shell, dialog, session } = require('electron');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const updates = require('./update.cjs');

const SITE = 'https://photos.dakmediaproductions.com';
const ICON = path.join(__dirname, 'assets/icon.png');
const SETTINGS = pathToFileURL(path.join(__dirname, 'settings.html')).href;
let main;
let settings;

const ours = url => {
  try { return new URL(url).origin === SITE; } catch { return false; }
};

function openWindow(url, parent) {
  const win = new BrowserWindow({
    width: parent ? 1000 : 1100,
    height: 820,
    minWidth: 380,
    minHeight: 500,
    title: 'DAK Media Photos Admin',
    icon: ICON,
    backgroundColor: '#101217',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  win.setMenu(null);
  const contents = win.webContents;

  contents.setWindowOpenHandler(({ url: next }) => {
    if (ours(next)) openWindow(next, win);
    else if (/^(https?|mailto|sms|tel):/i.test(next)) shell.openExternal(next);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event, next) => {
    if (ours(next) || next.startsWith('file:')) return;
    event.preventDefault();
    if (/^(https?|mailto|sms|tel):/i.test(next)) shell.openExternal(next);
  });
  // Copy links to the clipboard instead of opening the Windows share sheet.
  contents.on('dom-ready', () => {
    if (ours(contents.getURL())) contents.executeJavaScript('delete Navigator.prototype.share', true).catch(() => {});
  });
  contents.on('did-fail-load', (event, code, description, failedUrl, isMainFrame) => {
    if (!isMainFrame || code === -3) return;
    win.loadFile(path.join(__dirname, 'offline.html'), { query: { retry: failedUrl } });
  });
  contents.on('page-title-updated', event => {
    event.preventDefault();
    const t = contents.getTitle();
    win.setTitle(t && t !== 'DAK Media Photos' ? `${t} - DAK Media Photos Admin` : 'DAK Media Photos Admin');
  });

  win.loadURL(url);
  return win;
}

function showEvents() {
  if (main && !main.isDestroyed()) {
    main.loadURL(SITE + '/');
    if (main.isMinimized()) main.restore();
    main.focus();
    return;
  }
  main = openWindow(SITE + '/');
  main.on('closed', () => { main = null; });
}

function openSettings() {
  if (settings && !settings.isDestroyed()) return settings.focus();
  settings = new BrowserWindow({
    width: 620, height: 640, minWidth: 420, minHeight: 480,
    parent: main && !main.isDestroyed() ? main : undefined,
    title: 'Settings - DAK Media Photos Admin', icon: ICON, backgroundColor: '#101217',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
  settings.setMenu(null);
  settings.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  settings.webContents.on('will-navigate', event => event.preventDefault());
  settings.on('page-title-updated', event => event.preventDefault());
  settings.on('closed', () => { settings = null; });
  settings.loadURL(SETTINGS);
}

async function signOut() {
  await session.defaultSession.clearStorageData({ origin: SITE, storages: ['localstorage'] });
  for (const win of BrowserWindow.getAllWindows()) if (win !== main && win !== settings) win.close();
  settings?.close();
  showEvents();
}

function handle(name, fn) {
  ipcMain.handle('admin:' + name, event => {
    const url = event.senderFrame?.url || '';
    return ours(url) || url.split(/[?#]/)[0] === SETTINGS ? fn() : null;
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.setAppUserModelId('com.dakmedia.photosadmin');
  app.on('second-instance', () => {
    if (!main || main.isDestroyed()) return showEvents();
    if (main.isMinimized()) main.restore();
    main.focus();
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    handle('updates', () => updates.status(app));
    handle('check', () => { void updates.check(); });
    handle('download', () => { void updates.download(); });
    handle('restart', () => updates.restart(dialog, BrowserWindow.getFocusedWindow() || main));
    handle('signOut', signOut);
    handle('openSettings', openSettings);
    showEvents();
    updates.start(app);
  });
  app.on('window-all-closed', () => app.quit());
}
