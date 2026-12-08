const { app, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');

autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.logger = null;
let busy = false;
let ready = false;

async function offerRestart(info) {
  const { response } = await dialog.showMessageBox({
    type: 'info',
    title: 'Update ready',
    message: `DAK Media Photos Admin ${info.version} is ready.`,
    detail: 'Restart now to install it, or it will install the next time you close the app.',
    buttons: ['Restart now', 'Later'],
    defaultId: 0,
    cancelId: 1
  });
  if (response === 0) autoUpdater.quitAndInstall();
}

autoUpdater.on('update-downloaded', info => {
  ready = info;
  offerRestart(info);
});

async function check(win, manual) {
  if (!app.isPackaged) {
    if (manual) dialog.showMessageBox(win, { message: 'Updates work only in the installed app.' });
    return;
  }
  if (ready) return manual && offerRestart(ready);
  if (busy) return;
  busy = true;
  try {
    const result = await autoUpdater.checkForUpdates();
    if (manual && !result?.isUpdateAvailable)
      dialog.showMessageBox(win, { message: `You have the latest version (${app.getVersion()}).` });
    else if (manual)
      dialog.showMessageBox(win, { message: `Downloading version ${result.updateInfo.version}. You'll be asked to restart when it's ready.` });
  } catch {
    if (manual) dialog.showMessageBox(win, { type: 'warning', message: 'Could not check for updates. Check your internet connection and try again.' });
  } finally {
    busy = false;
  }
}

module.exports = { check };
