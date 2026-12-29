'use strict';
/* Lo ejecuta "Hacer comercial.bat" con el programa Claqueta (no hace falta instalar nada más).
   Abre el motor 3D en Edge, recibe los cuadros por una dirección local y arma el video con el FFmpeg de Claqueta.
   servidor.js comercial.json fotos|borrador|final */
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto'), { spawn, spawnSync } = require('child_process');
const args = process.argv.slice(2), file = path.resolve(args[0] || 'comercial.json'), modo = args[1] || 'fotos';
const dir = path.dirname(file), sal = path.join(dir, 'salida'), aqui = __dirname, log = [];
const say = (s) => { console.log('  ' + s); log.push(s); };
const report = () => fs.writeFileSync(path.join(sal, 'resultado.txt'), '\uFEFF' + log.join('\r\n') + '\r\n', 'utf8');
const FF = [process.env.CLAQUETA_FFMPEG, path.join(path.dirname(process.execPath), 'resources', 'bin', 'ffmpeg.exe')].find((f) => f && fs.existsSync(f));
const EDGE = [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean).flatMap((b) => [path.join(b, 'Microsoft/Edge/Application/msedge.exe'), path.join(b, 'Google/Chrome/Application/chrome.exe')]).find((f) => fs.existsSync(f));
const CAL = { fotos: { w: 640, n: 20 }, borrador: { w: 640, n: 8 }, final: { w: 1920, n: 32 } };
const MIME = { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

let server, edge, perfil, ff, done = false;
function salir(code, msg) {
  if (done) return; done = true; if (msg) say(msg);
  try { report(); } catch (e) { /* la carpeta puede no existir */ }
  if (ff) { try { ff.p.kill(); } catch (e) { /* ya terminó */ } }
  if (edge) spawnSync('taskkill', ['/pid', String(edge.pid), '/t', '/f'], { stdio: 'ignore' });
  if (server) server.close();
  setTimeout(() => { try { if (perfil) fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) { /* Edge aún lo usa */ } process.exit(code); }, 600);
}
/** Voz: usa la grabación voz\01.mp3 (o wav, m4a) si existe; si no, la voz en español de Windows. */
function voces(cfg) {
  const vd = path.join(dir, 'voz'), out = {}, faltan = []; fs.mkdirSync(vd, { recursive: true });
  cfg.escenas.forEach((e, i) => {
    if (!e.voz) return;
    const n = String(i + 1).padStart(2, '0'), g = ['wav', 'mp3', 'm4a', 'ogg'].map((x) => `${n}.${x}`).find((f) => fs.existsSync(path.join(vd, f)));
    if (g) { out[i] = 'voz/' + g; return; }
    const a = `auto-${n}-${crypto.createHash('sha1').update(String(e.voz)).digest('hex').slice(0, 8)}.wav`; out[i] = 'voz/' + a;
    if (!fs.existsSync(path.join(vd, a))) faltan.push({ texto: String(e.voz), archivo: path.join(vd, a) });
  });
  if (faltan.length) {
    const lista = path.join(os.tmpdir(), `claqueta-voz-${process.pid}.json`); fs.writeFileSync(lista, '\uFEFF' + JSON.stringify(faltan), 'utf8');
    const r = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(aqui, 'voz.ps1'), lista], { encoding: 'utf8' }); fs.unlinkSync(lista);
    if (r.status !== 0) say('AVISO: este Windows no tiene una voz en español. El video sale sin esas frases: grábalas como voz\\01.mp3, voz\\02.mp3... (el número es el de la escena).');
  }
  for (const k of Object.keys(out)) if (!fs.existsSync(path.join(dir, out[k]))) delete out[k];
  return out;
}
const body = (q) => new Promise((ok, mal) => { const a = []; q.on('data', (d) => a.push(d)); q.on('end', () => ok(Buffer.concat(a))); q.on('error', mal); });
function libre(base, ext) { let i = 1; while (fs.existsSync(path.join(dir, `${base}-${i}.${ext}`))) i++; return path.join(dir, `${base}-${i}.${ext}`); }

(async () => {
  fs.mkdirSync(sal, { recursive: true });
  if (!CAL[modo]) throw new Error('El modo debe ser fotos, borrador o final.');
  if (!FF) throw new Error('No encuentro el FFmpeg de Claqueta. Reinstala Claqueta.');
  if (!EDGE) throw new Error('No encuentro Edge ni Chrome.');
  let cfg; try { cfg = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw new Error('No se pudo leer comercial.json: ' + e.message); }
  if (!Array.isArray(cfg.escenas) || !cfg.escenas.length) throw new Error('comercial.json no tiene "escenas".');
  const cal = { ...CAL[modo], fps: 30, modo }; if (modo === 'final' && cfg.calidad >= 8 && cfg.calidad <= 64) cal.n = Math.round(cfg.calidad);
  const datos = { cfg, cal, voces: voces(cfg), propias: fs.existsSync(path.join(dir, 'propias.js')) };
  const video = path.join(sal, `video-${modo}.mp4`), audio = path.join(sal, 'audio.wav'), clave = crypto.randomBytes(16).toString('hex');
  const api = {
    datos: () => JSON.stringify(datos),
    log: async (q) => { say((await body(q)).toString('utf8').slice(0, 2000)); },
    fotos: async (q) => { fs.writeFileSync(path.join(sal, 'fotos.jpg'), await body(q)); say('Listo: salida\\fotos.jpg'); },
    audio: async (q) => { fs.writeFileSync(audio, await body(q)); },
    empezar: async () => {
      const p = spawn(FF, ['-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${cal.w}x${cal.w * 9 / 16}`, '-r', String(cal.fps), '-i', '-', '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', modo === 'final' ? '16' : '22', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', video], { stdio: ['pipe', 'ignore', 'pipe'] });
      ff = { p, err: '' }; p.stderr.on('data', (d) => { ff.err += d; }); p.stdin.on('error', () => {}); ff.fin = new Promise((r) => p.on('close', r));
    },
    cuadro: async (q) => { const b = await body(q); if (ff.p.exitCode !== null) throw new Error('FFmpeg se detuvo: ' + ff.err.slice(-300)); if (!ff.p.stdin.write(b)) await Promise.race([new Promise((r) => ff.p.stdin.once('drain', r)), ff.fin]); },
    terminar: async () => {
      ff.p.stdin.end(); if (await ff.fin) throw new Error('FFmpeg: ' + ff.err.slice(-300)); ff = null;
      const out = modo === 'final' ? libre('comercial', 'mp4') : path.join(sal, 'borrador.mp4');
      const r = spawnSync(FF, ['-y', '-v', 'error', '-i', video, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', out], { encoding: 'utf8' });
      if (r.status !== 0) throw new Error('FFmpeg: ' + String(r.stderr).slice(-300)); fs.unlinkSync(video); say('Listo: ' + path.relative(dir, out));
    },
    fin: async (q) => { const m = (await body(q)).toString('utf8'); setTimeout(() => salir(m ? 1 : 0, m ? 'ERROR: ' + m : ''), 50); },
  };
  server = http.createServer(async (q, r) => {
    try {
      const u = decodeURIComponent(new URL(q.url, 'http://x').pathname).split('/').slice(1);
      if (u.shift() !== clave || q.headers.host !== `127.0.0.1:${server.address().port}`) { r.writeHead(404).end(); return; }
      const que = u.shift();
      if (que === 'api') { const f = Object.prototype.hasOwnProperty.call(api, u[0]) && api[u[0]]; if (!f) { r.writeHead(404).end(); return; } const x = await f(q); r.writeHead(200, { 'content-type': 'application/json' }).end(x || '{}'); return; }
      const raiz = que === 'motor' ? aqui : que === 'proyecto' ? dir : null, f = raiz && path.resolve(raiz, u.join('/'));
      if (!f || !f.startsWith(raiz + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404).end(); return; }
      r.writeHead(200, { 'content-type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r);
    } catch (e) { r.writeHead(500).end(); salir(1, 'ERROR: ' + e.message); }
  });
  server.requestTimeout = 0;
  server.listen(0, '127.0.0.1', () => {
    perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'claqueta-3d-'));
    edge = spawn(EDGE, [`--app=http://127.0.0.1:${server.address().port}/${clave}/motor/film.html`, `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--window-size=560,360', '--force-device-scale-factor=1', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-features=CalculateNativeWinOcclusion,msEdgeSidebarV2', '--force_high_performance_gpu'], { stdio: 'ignore' });
    edge.on('exit', () => setTimeout(() => salir(1, 'ERROR: se cerró la ventana del motor 3D antes de terminar.'), 1500));
    say(`Modo ${modo}: ${cfg.escenas.length} escenas. Deja abierta la ventana del motor 3D.`);
  });
})().catch((e) => salir(1, 'ERROR: ' + e.message));
