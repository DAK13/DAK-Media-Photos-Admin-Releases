const { app, BrowserWindow, Menu, shell, dialog, session } = require('electron');
const path = require('node:path');
const updates = require('./update.cjs');

const SITE = 'https://photos.dakmediaproductions.com';
const ICON = path.join(__dirname, 'assets/icon.png');
let main;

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
    autoHideMenuBar: !!parent,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false }
  });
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

function buildMenu() {
  const focused = () => BrowserWindow.getFocusedWindow() || main;
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'File', submenu: [
      { label: 'Events', accelerator: 'CmdOrCtrl+H', click: showEvents },
      { label: 'Print', accelerator: 'CmdOrCtrl+P', click: () => focused()?.webContents.print() },
      { type: 'separator' },
      { label: 'Sign out', click: async () => { await session.defaultSession.clearStorageData({ origin: SITE, storages: ['localstorage'] }); showEvents(); } },
      { type: 'separator' },
      { role: 'quit', label: 'Exit' }
    ] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [
      { role: 'reload' }, { type: 'separator' },
      { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' },
      { role: 'togglefullscreen' }
    ] },
    { label: 'Help', submenu: [
      { label: 'Check for updates', click: () => updates.check(main, true) },
      { label: 'Open in browser', click: () => shell.openExternal(focused()?.webContents.getURL().startsWith(SITE) ? focused().webContents.getURL() : SITE) },
      { label: 'About', click: () => dialog.showMessageBox(main, { title: 'About', message: 'DAK Media Photos Admin', detail: `Version ${app.getVersion()}\n${SITE}`, icon: ICON }) }
    ] }
  ]));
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
    buildMenu();
    showEvents();
    setTimeout(() => updates.check(main, false), 5000);
  });
  app.on('window-all-closed', () => app.quit());
}
