const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const args = ['--win', 'nsis', '--x64', '--publish', 'never'];
const root = path.dirname(require.resolve('app-builder-lib/package.json'));
const target = path.join(root, 'out', 'targets', 'nsis', 'NsisTarget.js');
let original;
try {
  if (process.platform === 'linux') {
    // Use the same offline NSIS uninstaller extraction as Crew Communications.
    original = fs.readFileSync(target, 'utf8');
    const extraction = 'if ((0, macosVersion_1.isMacOsCatalina)()) {';
    if (!original.includes(extraction)) throw new Error('NSIS uninstaller extraction code changed.');
    fs.writeFileSync(target, original.replace(extraction, 'if (true) {'));
    args.push('-c.npmRebuild=false');
  }
  const child = spawnSync(process.execPath, [require.resolve('electron-builder/out/cli/cli.js'), ...args],
    { cwd: __dirname, stdio: 'inherit' });
  if (child.error) throw child.error;
  process.exitCode = child.status ?? 1;
} finally {
  if (original) fs.writeFileSync(target, original);
}
