import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const [mode, option, ...extra] = process.argv.slice(2);
if (!['dev', 'build'].includes(mode) || (option && option !== '--check') || extra.length) {
  console.error('Usage: node scripts/desktop.mjs dev|build [--check]');
  process.exit(2);
}

function npm(...args) {
  // Only fixed commands and validated options reach the Windows npm.cmd shim.
  const result = process.platform === 'win32'
    ? spawnSync(['npm', ...args].join(' '), { shell: true, stdio: 'inherit' })
    : spawnSync('npm', args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function meets(version, minimum) {
  const actual = version.split('.').map(Number);
  for (const [i, required] of minimum.split('.').map(Number).entries()) {
    if (actual[i] !== required) return actual[i] > required;
  }
  return true;
}

const minimumNode = JSON.parse(readFileSync('package.json', 'utf8')).engines.node.slice(2);
if (!meets(process.versions.node, minimumNode)) {
  console.log('Using Node 24 via npm exec for this run.');
  if (process.env.PSYSONIC_NODE_RETRY) throw new Error('Install Node >= ' + minimumNode);
  process.env.PSYSONIC_NODE_RETRY = '1';
  npm('exec', '--yes', '--package=node@24', '--', 'node', 'scripts/desktop.mjs', mode, ...process.argv.slice(3));
  process.exit(0);
}

const minimumRust = readFileSync('src-tauri/Cargo.toml', 'utf8').match(/^rust-version = "([\d.]+)"/m)[1];
const rustVersion = () => spawnSync('rustc', ['-V'], { encoding: 'utf8' }).stdout?.split(' ')[1];
if (!meets(rustVersion() ?? '0', minimumRust) && !process.env.RUSTUP_TOOLCHAIN) {
  const installed = spawnSync('rustup', ['toolchain', 'list'], { encoding: 'utf8' }).stdout ?? '';
  const compatible = installed.split(/\r?\n/).map(line => line.split(' ')[0])
    .filter(name => /^\d+\.\d+\.\d+-/.test(name) && meets(name.split('-')[0], minimumRust));
  if (compatible.length) process.env.RUSTUP_TOOLCHAIN = compatible[0];
}
const rust = rustVersion();
if (!rust || !meets(rust, minimumRust)) throw new Error('Install Rust >= ' + minimumRust);
console.log('Node ' + process.versions.node + ', Rust ' + rust);
// Older standalone CMake builds may not recognize the installed MSVC generator.
if (process.platform === 'win32' && !process.env.CMAKE && !process.env.CMAKE_GENERATOR) {
  const vswhere = join(process.env['ProgramFiles(x86)'] ?? process.env.ProgramFiles,
    'Microsoft Visual Studio', 'Installer', 'vswhere.exe');
  const vs = spawnSync(vswhere, [
    '-latest', '-products', '*', '-requires', 'Microsoft.VisualStudio.Component.VC.Tools.x86.x64',
    '-property', 'installationPath', '-utf8',
  ], { encoding: 'utf8' }).stdout?.trim();
  if (vs) {
    const cmake = join(vs, 'Common7/IDE/CommonExtensions/Microsoft/CMake/CMake/bin/cmake.exe');
    if (existsSync(cmake)) {
      process.env.CMAKE = cmake;
      console.log('CMake: ' + cmake);
    }
  }
}
if (!existsSync('node_modules/@tauri-apps/cli/package.json')) npm('ci');
if (option) npm('run', 'tauri', '--', mode, '--help');
else npm('run', 'tauri:' + mode);
if (mode === 'build' && !option) console.log('Default installer directory: src-tauri/target/release/bundle');
