'use strict';
/* Maneja Claqueta desde la consola.
   node tools\claqueta.js estado                    un método sin datos
   node tools\claqueta.js guion.json                una lista de pasos: [{"do":"importar","args":{...},"como":"a"}, ...]
   Un valor "$a[0].id" usa el resultado del paso guardado como "a". Si Claqueta está cerrada, la abre.
   Opción: --datos=<carpeta> usa otra carpeta de datos (para pruebas). */
const net = require('net'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const argv = process.argv.slice(2), opt = argv.find((a) => a.startsWith('--datos=')), what = argv.find((a) => !a.startsWith('--')) || 'estado';
const data = opt ? path.resolve(opt.slice(8)) : path.join(process.env.APPDATA, 'claqueta'), info = path.join(data, 'control.json');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const connect = () => new Promise((resolve) => {
  let c; try { c = JSON.parse(fs.readFileSync(info, 'utf8')); } catch (e) { return resolve(null); }
  if (!c.pipe) return resolve(null);
  const s = net.connect(c.pipe); s.once('error', () => resolve(null)); s.once('connect', () => resolve({ s, token: c.token }));
});
function launch() {
  const root = path.join(__dirname, '..'), dev = path.join(root, 'node_modules', 'electron', 'dist', 'electron.exe'), inst = path.join(process.env.LOCALAPPDATA, 'Programs', 'claqueta', 'Claqueta.exe');
  const isDev = fs.existsSync(dev), env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  spawn(isDev ? dev : inst, [...(isDev ? [root] : []), '--control', ...(opt ? ['--user-data-dir=' + data] : [])], { detached: true, stdio: 'ignore', env }).unref();
}
function resolveRefs(v, saved) {
  if (Array.isArray(v)) return v.map((q) => resolveRefs(q, saved));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, q]) => [k, resolveRefs(q, saved)]));
  const m = typeof v === 'string' && /^\$(\w+)((?:\.\w+|\[\d+\])*)$/.exec(v);
  if (!m || !(m[1] in saved)) return v;
  return (m[2].match(/\w+/g) || []).reduce((o, k) => (o == null ? o : o[k]), saved[m[1]]);
}
(async () => {
  const steps = /\.json$/i.test(what) ? JSON.parse(fs.readFileSync(what, 'utf8').replace(/^\uFEFF/, '')) : [{ do: what }];
  let k = await connect();
  if (!k) { launch(); for (let i = 0; i < 80 && !k; i++) { await wait(500); k = await connect(); } }
  if (!k) throw new Error('No se pudo conectar con Claqueta.');
  let buf = '', pending = null; const saved = {};
  k.s.setEncoding('utf8');
  k.s.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (pending) pending(JSON.parse(l)); } });
  k.s.on('close', () => { if (pending) pending({ ok: false, error: 'Claqueta se cerró.' }); });
  const out = [];
  for (const st of steps) {
    const r = await new Promise((res) => { pending = res; k.s.write(JSON.stringify({ token: k.token, method: st.do, args: resolveRefs(st.args || {}, saved) }) + '\n'); });
    pending = null; out.push({ paso: st.do, ...(r.ok ? { resultado: r.result } : { error: r.error }) });
    if (!r.ok) break;   // los pasos siguientes suelen depender de este
    if (st.como) saved[st.como] = r.result;
  }
  k.s.end(); console.log(JSON.stringify(steps.length === 1 ? out[0] : out, null, 1));
  process.exitCode = out.some((o) => o.error) ? 1 : 0;
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
