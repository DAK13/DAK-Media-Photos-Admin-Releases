const { contextBridge, ipcRenderer } = require('electron');

const call = name => () => ipcRenderer.invoke('admin:' + name);
contextBridge.exposeInMainWorld('dakAdminApp', {
  updates: call('updates'),
  check: call('check'),
  download: call('download'),
  restart: call('restart'),
  signOut: call('signOut'),
  openSettings: call('openSettings')
});
