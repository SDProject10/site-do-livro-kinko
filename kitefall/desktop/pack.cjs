// Builds the folders Steam wants: node pack.cjs <electron-zip> <out-dir>. Get the zip for each system from Electron's releases page.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [zip, out] = process.argv.slice(2); if (!zip || !out) { console.error('usage: node pack.cjs <electron-zip> <out-dir>'); process.exit(1); } if (fs.existsSync(out)) { console.error(out + ' already exists'); process.exit(1); }
fs.mkdirSync(out, { recursive: true }); execFileSync('unzip', ['-q', path.resolve(zip), '-d', out]); fs.rmSync(path.join(out, 'resources', 'default_app.asar'), { force: true });
const app = path.join(out, 'resources', 'app'); fs.mkdirSync(path.join(app, 'game'), { recursive: true });
for (const f of ['main.cjs', 'preload.cjs', 'package.json']) fs.copyFileSync(path.join(__dirname, f), path.join(app, f));
for (const f of ['index.html', 'js', 'models', 'vendor', 'fonts', 'package.json']) fs.cpSync(path.join(__dirname, '..', f), path.join(app, 'game', f), { recursive: true });
for (const [a, b] of [['electron.exe', 'Kitefall.exe'], ['electron', 'kitefall']]) if (fs.existsSync(path.join(out, a))) fs.renameSync(path.join(out, a), path.join(out, b));
console.log('built', out);
