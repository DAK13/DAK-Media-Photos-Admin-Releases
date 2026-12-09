const { autoUpdater } = require('electron-updater');

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.allowPrerelease = false;
autoUpdater.logger = null;
autoUpdater.on('error', () => {}); // The active operation handles rejection.

let state = { phase: 'idle', checkedAt: null, version: null, percent: 0, error: null };
let pending;
let downloaded = false;
let enabled = false;

function updateError(error) {
  const code = Number(error?.statusCode || error?.status || error?.response?.statusCode);
  if (code === 404 || /^404\b/.test(error?.message || '')) return 'Update feed unavailable. Try again later.';
  return 'The update could not be completed. Check your connection and try again.';
}

function status(app) {
  return { ...state, installed: app.getVersion(), enabled };
}

function check() {
  if (!enabled || pending || downloaded) return pending;
  state = { ...state, phase: 'checking', error: null };
  pending = Promise.resolve().then(() => autoUpdater.checkForUpdates()).then(result => {
    const version = result?.isUpdateAvailable ? result.updateInfo.version : null;
    state = { phase: version ? 'available' : 'current', checkedAt: Date.now(), version, percent: 0, error: null };
  }).catch(error => {
    state = { ...state, phase: 'error', checkedAt: Date.now(), error: updateError(error) };
  }).finally(() => { pending = null; });
  return pending;
}

function download() {
  if (!enabled || pending || downloaded || !state.version) return pending;
  state = { ...state, phase: 'downloading', percent: 0, error: null };
  const onProgress = progress => {
    state.percent = Math.round(Math.max(0, Math.min(100, Number(progress.percent) || 0)));
  };
  autoUpdater.on('download-progress', onProgress);
  pending = Promise.resolve().then(() => autoUpdater.downloadUpdate()).then(() => {
    downloaded = true;
    state = { ...state, phase: 'ready', percent: 100 };
  }).catch(error => {
    state = { ...state, phase: 'available', error: updateError(error) };
  }).finally(() => {
    autoUpdater.off('download-progress', onProgress);
    pending = null;
  });
  return pending;
}

async function restart(dialog, window) {
  if (!downloaded || pending || state.phase === 'restarting' || state.phase === 'confirming') return;
  state.phase = 'confirming';
  try {
    const result = await dialog.showMessageBox(window, {
      message: 'Install the update and restart DAK Media Photos Admin?',
      detail: 'All DAK Media Photos Admin windows close during the restart. Guest uploads keep working.',
      buttons: ['Update & Restart', 'Remind Me Later'], defaultId: 1, cancelId: 1, noLink: true
    });
    if (result.response !== 0) { state.phase = 'ready'; return; }
    state.phase = 'restarting';
    autoUpdater.quitAndInstall(false, true);
  } catch (error) {
    state = { ...state, phase: 'ready', error: updateError(error) };
  }
}

function start(app) {
  enabled = app.isPackaged && process.platform === 'win32';
  if (!enabled) return;
  setTimeout(check, 3000).unref();
  setInterval(check, 30 * 60 * 1000).unref();
}

module.exports = { start, status, check, download, restart };
