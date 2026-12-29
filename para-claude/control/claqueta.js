'use strict';
/* Ejecuta un guion de Claqueta. Lo llama "Ejecutar guion.bat"; no hace falta instalar nada más.
   "./archivo" dentro del guion es la carpeta del guion. El resultado queda al lado, en <guion>-resultado.txt.
   Opción: --datos=<carpeta> usa otra carpeta de datos (para pruebas). */
const net = require('net'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const argv = process.argv.slice(2), opt = argv.find((a) => a.startsWith('--datos=')), file = path.resolve(argv.find((a) => !a.startsWith('--')) || 'guion.json');
const data = opt ? path.resolve(opt.slice(8)) : path.join(process.env.APPDATA, 'claqueta'), info = path.join(data, 'control.json');
const folder = path.dirname(file), report = path.join(folder, path.basename(file, path.extname(file)) + '-resultado.txt');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const connect = () => new Promise((resolve) => {
  let c; try { c = JSON.parse(fs.readFileSync(info, 'utf8')); } catch (e) { return resolve(null); }
  if (!c.pipe) return resolve(null);
  const s = net.connect(c.pipe); s.once('error', () => resolve(null)); s.once('connect', () => resolve({ s, token: c.token }));
});
function launch() {
  const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
  spawn(process.execPath, ['--control', ...(opt ? ['--user-data-dir=' + data] : [])], { detached: true, stdio: 'ignore', env }).unref();
}
function prepare(v, saved) {
  if (Array.isArray(v)) return v.map((q) => prepare(q, saved));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, q]) => [k, k === 'texto' ? q : prepare(q, saved)]));
  if (typeof v !== 'string') return v;
  if (/^\.[\\/]/.test(v)) return path.join(folder, v);
  const m = /^\$(\w+)((?:\.\w+|\[\d+\])*)$/.exec(v);
  if (!m || !(m[1] in saved)) return v;
  return (m[2].match(/\w+/g) || []).reduce((o, k) => (o == null ? o : o[k]), saved[m[1]]);
}
function finish(out, bad) { fs.writeFileSync(report, '\uFEFF' + (typeof out === 'string' ? out : JSON.stringify(out, null, 1)), 'utf8'); process.exitCode = bad ? 1 : 0; }

(async () => {
  let steps;
  try { steps = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw new Error('No se pudo leer el guion: ' + e.message); }
  if (!Array.isArray(steps)) steps = [steps];
  let k = await connect();
  if (!k) { launch(); for (let i = 0; i < 80 && !k; i++) { await wait(500); k = await connect(); } }
  if (!k) throw new Error('No se pudo conectar con Claqueta. Si ya estaba abierta, ciérrala y prueba de nuevo.');
  let buf = '', pending = null; const saved = {}, out = [];
  k.s.setEncoding('utf8');
  k.s.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); if (pending) pending(JSON.parse(l)); } });
  k.s.on('close', () => { if (pending) pending({ ok: false, error: 'Claqueta se cerró.' }); });
  for (const [i, st] of steps.entries()) {
    const r = await new Promise((res) => { pending = res; k.s.write(JSON.stringify({ token: k.token, method: st.do, args: prepare(st.args || {}, saved) }) + '\n'); });
    pending = null; out.push({ paso: i + 1, hace: st.do, ...(r.ok ? { resultado: r.result } : { error: r.error }) });
    console.log(`  ${i + 1}/${steps.length} ${st.do}: ${r.ok ? 'bien' : 'ERROR: ' + r.error}`);
    if (!r.ok) break;   // los pasos siguientes suelen depender de este
    if (st.como) saved[st.como] = r.result;
  }
  k.s.end(); finish(out, out.some((o) => o.error));
})().catch((e) => { console.log('  ERROR: ' + e.message); try { finish('ERROR: ' + e.message, true); } catch (x) { process.exitCode = 1; } });
