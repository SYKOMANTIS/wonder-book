// Scrappy desktop shell. It shows the app from a local copy and, on every launch,
// checks the GitHub repository for a newer copy, verifies it, and switches to it.
const {app, BrowserWindow, shell, protocol, net} = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const {pathToFileURL} = require('url');

const UPDATE_URL = process.env.WB_UPDATE_URL || 'https://raw.githubusercontent.com/SYKOMANTIS/wonder-book/main/app/';
app.setName('Scrappy');
// Journals stay where earlier versions kept them, so renaming the app loses nothing.
app.setPath('userData', process.env.WB_USERDATA || path.join(app.getPath('appData'), 'Wonder Book'));
protocol.registerSchemesAsPrivileged([{scheme: 'app', privileges: {standard: true, secure: true, supportFetchAPI: true, stream: true}}]);

const BUNDLED = path.join(__dirname, 'app');
let LIVE, activeDir = BUNDLED, win = null;
const started = Date.now();
const readJSON = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const safeRel = rel => typeof rel === 'string' && /^[\w][\w./-]*$/.test(rel) && !rel.includes('..');

function pickActive() {
  const cur = readJSON(path.join(LIVE, 'current.json'));
  const dir = cur && /^[0-9a-f]{12}$/.test(cur.version || '') ? path.join(LIVE, cur.version) : null;
  activeDir = dir && fs.existsSync(path.join(dir, 'index.html')) && readJSON(path.join(dir, 'manifest.json')) ? dir : BUNDLED;
}
async function get(rel) {
  const r = await net.fetch(UPDATE_URL + rel + '?t=' + Date.now(), {cache: 'no-store'});
  if (!r.ok) throw new Error(rel + ' ' + r.status);
  return Buffer.from(await r.arrayBuffer());
}
async function checkForUpdate() {
  const remote = JSON.parse((await get('manifest.json')).toString('utf8'));
  if (!remote || !/^[0-9a-f]{12}$/.test(remote.version || '') || !remote.files || !remote.files['index.html']) return;
  const local = readJSON(path.join(activeDir, 'manifest.json'));
  if (local && local.version === remote.version) return;
  const dest = path.join(LIVE, remote.version), tmp = dest + '.part';
  fs.rmSync(tmp, {recursive: true, force: true});
  for (const [rel, hash] of Object.entries(remote.files)) {
    if (!safeRel(rel)) throw new Error('bad path in update');
    let buf = null;
    const have = path.join(activeDir, rel);
    if (local && local.files && local.files[rel] === hash && fs.existsSync(have)) buf = fs.readFileSync(have);
    if (!buf || sha(buf) !== hash) buf = await get(rel);
    if (sha(buf) !== hash) throw new Error('update file did not match: ' + rel);
    const out = path.join(tmp, rel);
    fs.mkdirSync(path.dirname(out), {recursive: true});
    fs.writeFileSync(out, buf);
  }
  fs.writeFileSync(path.join(tmp, 'manifest.json'), JSON.stringify(remote));
  fs.rmSync(dest, {recursive: true, force: true});
  fs.renameSync(tmp, dest);
  fs.writeFileSync(path.join(LIVE, 'current.json'), JSON.stringify({version: remote.version}));
  for (const d of fs.readdirSync(LIVE)) if (d !== remote.version && d !== 'current.json' && path.join(LIVE, d) !== activeDir) fs.rmSync(path.join(LIVE, d), {recursive: true, force: true});
  // Fresh launch: switch straight away. Otherwise the new version is used next time the app opens.
  // Only while the opening logo is still on screen. Later, the new version waits for the next launch, so nobody is interrupted.
  if (Date.now() - started < 5000 && win && !win.isDestroyed()) { activeDir = dest; win.webContents.reload(); }
}
function create() {
  win = new BrowserWindow({width: 1440, height: 960, minWidth: 900, minHeight: 640, title: 'Scrappy', backgroundColor: '#c6c7cb',
    icon: path.join(__dirname, 'icon.png'), webPreferences: {contextIsolation: true, sandbox: true}});
  win.setMenuBarVisibility(false);
  win.loadURL('app://wonder/index.html');
  win.webContents.setWindowOpenHandler(({url}) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return {action: 'deny'}; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://wonder/')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
}
app.whenReady().then(() => {
  LIVE = path.join(app.getPath('userData'), 'live');
  fs.mkdirSync(LIVE, {recursive: true});
  pickActive();
  protocol.handle('app', req => {
    let p = decodeURIComponent(new URL(req.url).pathname);
    if (p === '/' || p === '') p = '/index.html';
    let f = path.normalize(path.join(activeDir, p));
    if (!f.startsWith(activeDir)) return new Response('Not allowed', {status: 403});
    if (!fs.existsSync(f)) f = path.normalize(path.join(BUNDLED, p));
    return net.fetch(pathToFileURL(f).toString());
  });
  create();
  checkForUpdate().catch(() => {});
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) create(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
