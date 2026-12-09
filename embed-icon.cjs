const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');

module.exports = async ({ electronPlatformName, appOutDir, packager }) => {
  if (electronPlatformName !== 'win32') return;
  const { NtExecutable, NtExecutableResource, Data, Resource } = await import('resedit');
  const exePath = path.join(appOutDir, packager.appInfo.productFilename + '.exe');
  const exe = NtExecutable.from(readFileSync(exePath));
  const resources = NtExecutableResource.from(exe);
  const icon = Data.IconFile.from(readFileSync(path.join(__dirname, 'assets/icon.ico')));
  const group = Resource.IconGroupEntry.fromEntries(resources.entries)[0];
  Resource.IconGroupEntry.replaceIconsForResource(resources.entries, group?.id ?? 1, group?.lang ?? 1033,
    icon.icons.map(entry => entry.data));
  resources.outputResource(exe);
  writeFileSync(exePath, Buffer.from(exe.generate()));
};
