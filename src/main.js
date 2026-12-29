'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const net = require('net');
const { spawn, execFile } = require('child_process');
const { buildExport, sourceFix } = require('./exporter');
const FMT = require('./formatos');

const binDir = app.isPackaged ? path.join(process.resourcesPath, 'bin') : path.join(__dirname, '..', 'bin');
const FFMPEG = path.join(binDir, 'ffmpeg.exe');
const FFPROBE = path.join(binDir, 'ffprobe.exe');
const WHISPER = path.join(binDir, 'whisper', 'whisper-cli.exe');
const VOICE = {   // modelos oficiales de whisper.cpp
  base: { file: 'ggml-base-q5_1.bin', mb: 57, sha: '422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898' },
  small: { file: 'ggml-small-q5_1.bin', mb: 181, sha: 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb' },
};

const IMG = ['.png', '.jpg', '.jpeg', '.jfif', '.webp', '.bmp', '.tif', '.tiff', '.tga', '.avif', '.heic', '.heif', '.jp2', '.exr', '.dpx'];
const IMG_OK = ['.png', '.jpg', '.jpeg', '.jfif', '.webp', '.bmp'];   // las que el visor abre directo; el resto se convierte a PNG
const AUD = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.opus', '.wma', '.aiff', '.aif', '.ac3', '.eac3', '.dts', '.amr', '.m4b', '.mka', '.caf', '.mp2', '.ape', '.wv'];
const VID = ['.mp4', '.mov', '.mkv', '.webm', '.avi', '.m4v', '.wmv', '.flv', '.ts', '.mts', '.m2ts', '.mpg', '.mpeg', '.m2v', '.vob', '.3gp', '.3g2', '.ogv', '.mxf', '.f4v', '.asf', '.divx', '.dv', '.gif', '.y4m', '.nut'];

const control = { started: process.argv.includes('--control'), on: process.argv.includes('--control'), server: null };
let win = null;
let dirty = false;
let exportProc = null;
let cacheDir = '';
let workDir = '';   // videos derivados (estabilizados, al revés, cuadros): los usan los proyectos, no son caché

/* Qué puede reproducir el visor sin ayuda. Lo demás se edita con una copia liviana y se exporta con el original. */
const PLAY_V = ['h264', 'vp8', 'vp9', 'av1'], PLAY_A = ['aac', 'mp3', 'opus', 'vorbis', 'flac', 'pcm_s16le'], PLAY_C = ['.mp4', '.mov', '.m4v', '.mkv', '.webm'];
const PLAY_AUD = ['.mp3', '.wav', '.m4a', '.aac', '.ogg', '.flac', '.opus'];

const run = (cmd, args) => new Promise((resolve, reject) => {
  execFile(cmd, args, { maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (err, stdout, stderr) => {
    if (err) { err.stderr = stderr; reject(err); } else resolve(stdout);
  });
});
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 16);

async function probe(file) {
  const ext = path.extname(file).toLowerCase();
  const st = fs.statSync(file);
  const key = hash(file + st.size + st.mtimeMs);
  const info = { path: file, name: path.basename(file), type: 'video', duration: 5, width: 0, height: 0, hasAudio: false, thumb: null, wave: null };
  const raw = JSON.parse(await run(FFPROBE, ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', file]));
  const vs = (raw.streams || []).find((s) => s.codec_type === 'video' && !(s.disposition && s.disposition.attached_pic));
  const as = (raw.streams || []).find((s) => s.codec_type === 'audio');
  if (IMG.includes(ext)) info.type = 'image';
  else if (AUD.includes(ext) || !vs) info.type = 'audio';
  if (info.type === 'audio' && !as) throw new Error('El archivo no tiene audio ni video utilizable.');
  if (vs && info.type !== 'audio') {
    const [sa, sb] = String(vs.sample_aspect_ratio || '1:1').split(':').map(Number);
    let w = sa > 0 && sb > 0 ? Math.round((vs.width * sa) / sb) : vs.width, h = vs.height;
    const side = (vs.side_data_list || []).find((d) => d.rotation !== undefined);
    const rot = Math.abs(Number(side ? side.rotation : (vs.tags && vs.tags.rotate) || 0));
    if (rot === 90 || rot === 270) [w, h] = [h, w];
    info.width = w; info.height = h; info.colorSpace = vs.color_space || null;
    info.vi = vs.index; info.vcodec = vs.codec_name;
    const [fa, fb] = String(vs.avg_frame_rate || '0/1').split('/').map(Number);
    info.fps = fa > 0 && fb > 0 ? Math.round((fa / fb) * 1000) / 1000 : 0;
    info.interlaced = ['tt', 'bb', 'tb', 'bt'].includes(vs.field_order);
    info.hdr = ['smpte2084', 'arib-std-b67'].includes(vs.color_transfer);
  }
  if (info.type !== 'image') {
    info.duration = Number(raw.format && raw.format.duration) || Number((vs || as).duration) || 5;
    info.hasAudio = !!as;
    info.audios = raw.streams.filter((s) => s.codec_type === 'audio').map((s, i) => ({ i: s.index, label: (s.tags && (s.tags.title || s.tags.language)) || 'Pista ' + (i + 1) }));
    info.ai = 0; info.acodec = as ? as.codec_name : null;
    if (info.type === 'video') info.needs = !PLAY_C.includes(ext) || !PLAY_V.includes(vs.codec_name) || !['yuv420p', 'yuvj420p'].includes(vs.pix_fmt) || (!!as && !PLAY_A.includes(as.codec_name)) || info.interlaced || info.hdr;
    else info.needs = !PLAY_AUD.includes(ext) || !PLAY_A.includes(as.codec_name);
  } else if (!IMG_OK.includes(ext)) {
    info.view = path.join(cacheDir, key + '-imagen.png');
    if (!fs.existsSync(info.view)) await run(FFMPEG, ['-y', '-v', 'error', '-i', file, '-frames:v', '1', info.view]);
  }
  try {
    if (info.type !== 'audio') {
      const t = path.join(cacheDir, key + '.jpg');
      if (!fs.existsSync(t)) {
        const pre = info.type === 'video' ? ['-ss', String(Math.min(1, info.duration / 3))] : [];
        await run(FFMPEG, ['-y', '-v', 'error', ...pre, '-i', info.view || file, '-frames:v', '1', '-vf', [...(info.type === 'video' ? sourceFix(info) : []), 'scale=320:-2'].join(','), t]);
      }
      info.thumb = t;
    }
    if (info.hasAudio) {
      const wv = path.join(cacheDir, key + '.png');
      if (!fs.existsSync(wv)) {
        await run(FFMPEG, ['-y', '-v', 'error', '-i', file, '-filter_complex',
          'aformat=channel_layouts=mono,showwavespic=s=3000x120:colors=white', '-frames:v', '1', wv]);
      }
      info.wave = wv;
    }
  } catch (e) { /* las miniaturas son opcionales */ }
  return info;
}

function createWindow() {
  win = new BrowserWindow({
    width: 1500, height: 920, minWidth: 1100, minHeight: 680,
    backgroundColor: '#111317', show: false, title: 'Claqueta',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: !control.on },
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('close', (e) => {
    if (!dirty) return;
    const r = dialog.showMessageBoxSync(win, {
      type: 'question', buttons: ['Salir sin guardar', 'Cancelar'], defaultId: 1, cancelId: 1,
      title: 'Claqueta', message: 'Hay cambios sin guardar.', detail: 'Si sales ahora se pierden los últimos cambios del proyecto.',
    });
    if (r === 1) e.preventDefault(); else dropAuto();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  if (!app.isPackaged) {
    win.webContents.on('before-input-event', (_e, input) => {
      if (input.type === 'keyDown' && input.key === 'F12') win.webContents.toggleDevTools();
    });
  }
  const script = !app.isPackaged && process.env.CLAQUETA_TEST_SCRIPT;
  if (script) {
    win.webContents.once('did-finish-load', async () => {
      let result;
      try { result = await win.webContents.executeJavaScript(fs.readFileSync(script, 'utf8'), true); }
      catch (err) { result = { error: String((err && err.stack) || err) }; }
      try {
        if (process.env.CLAQUETA_SHOT) fs.writeFileSync(process.env.CLAQUETA_SHOT, (await win.webContents.capturePage()).toPNG());
        if (process.env.CLAQUETA_RESULT) fs.writeFileSync(process.env.CLAQUETA_RESULT, JSON.stringify(result, null, 2));
      } finally { dirty = false; app.quit(); }
    });
  }
}

ipcMain.handle('pick-media', async () => {
  const r = await dialog.showOpenDialog(win, {
    title: 'Importar medios', properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Medios', extensions: [...VID, ...AUD, ...IMG].map((e) => e.slice(1)) },
      { name: 'Todos los archivos', extensions: ['*'] },
    ],
  });
  return r.canceled ? [] : r.filePaths;
});

ipcMain.handle('probe', (_e, file) => probe(file));

ipcMain.handle('save-text', (_e, { id, dataUrl }) => {
  const file = path.join(cacheDir, `texto-${id}.png`);
  fs.writeFileSync(file, Buffer.from(String(dataUrl).split(',')[1], 'base64'));
  return file;
});

ipcMain.handle('pick-save', async (_e, { name, ext }) => {
  const r = await dialog.showSaveDialog(win, {
    title: 'Exportar video', defaultPath: path.join(app.getPath('videos'), `${name}.${ext}`),
    filters: [{ name: (FMT.CONT[ext] || { name: ext.toUpperCase() }).name, extensions: [ext] }],
  });
  return r.canceled ? null : r.filePath;
});

ipcMain.handle('project-save', async (_e, { file, data, name }) => {
  let target = file;
  if (!target) {
    const r = await dialog.showSaveDialog(win, {
      title: 'Guardar proyecto', defaultPath: path.join(app.getPath('documents'), `${name || 'proyecto'}.claqueta`),
      filters: [{ name: 'Proyecto Claqueta', extensions: ['claqueta'] }],
    });
    if (r.canceled) return null;
    target = r.filePath;
  }
  fs.writeFileSync(target, data, 'utf8');
  return target;
});

ipcMain.handle('project-open', async (_e, file) => {
  let target = file;
  if (!target) {
    const r = await dialog.showOpenDialog(win, {
      title: 'Abrir proyecto', properties: ['openFile'],
      filters: [{ name: 'Proyecto Claqueta', extensions: ['claqueta'] }],
    });
    if (r.canceled) return null;
    target = r.filePaths[0];
  }
  return { file: target, data: fs.readFileSync(target, 'utf8') };
});

ipcMain.handle('initial-file', () => {
  const f = process.argv.slice(1).find((a) => a.toLowerCase().endsWith('.claqueta') && fs.existsSync(a));
  return f || null;
});

ipcMain.handle('set-dirty', (_e, v) => { dirty = !!v; });
ipcMain.handle('reveal', (_e, file) => shell.showItemInFolder(file));

/** Prueba de verdad qué codificadores de la tarjeta de video funcionan en este PC. */
ipcMain.handle('caps', async () => {
  const out = {};
  await Promise.all(['qsv', 'nvenc', 'amf'].flatMap((g) => ['h264', 'h265'].map(async (c) => {
    const name = (c === 'h264' ? 'h264_' : 'hevc_') + g;
    try { await run(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', 'color=s=640x360:d=0.2', '-pix_fmt', 'nv12', '-c:v', name, '-f', 'null', '-']); (out[g] = out[g] || []).push(c); }
    catch (e) { /* no está en este PC */ }
  })));
  return out;
});

ipcMain.handle('proxy', async (_e, m) => {
  const file = m.path, st = fs.statSync(file);
  const out = path.join(cacheDir, 'proxy2-' + hash(file + st.size + st.mtimeMs + '|' + (m.ai || 0)) + (m.type === 'audio' ? '.m4a' : '.mp4'));
  if (!fs.existsSync(out)) {
    const tmp = out + '.tmp' + path.extname(out), au = m.audios && m.audios.length ? ['-map', '0:' + m.audios[Math.min(m.ai || 0, m.audios.length - 1)].i] : [];
    if (m.type === 'audio') await run(FFMPEG, ['-y', '-v', 'error', '-i', file, '-vn', ...au, '-c:a', 'aac', '-b:a', '192k', tmp]);
    else {
      const h = Math.max(2, Math.round(Math.min(720, m.height || 720) / 2) * 2), w = Math.max(2, Math.round((h * (m.width || 1280)) / (m.height || 720) / 2) * 2);
      const vf = [...sourceFix(m), `scale=${w}:${h}:out_color_matrix=bt709:out_range=tv`, 'setsar=1', 'format=yuv420p', 'setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv'].join(',');
      const enc = (v) => run(FFMPEG, ['-y', '-v', 'error', '-i', file, '-map', '0:' + (m.vi === undefined ? 'v:0' : m.vi), ...au, '-vf', vf, ...v, '-g', '15',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '160k', '-ac', '2', tmp]);
      await enc(['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22']);
    }
    fs.renameSync(tmp, out);
  }
  return out;
});

/* ---------- Color, máscaras y videos derivados ---------- */
const safeId = (id) => String(id).replace(/[^\w-]/g, '');
ipcMain.handle('save-asset', (_e, { id, ext, data }) => {   // archivos chicos para la exportación (tablas de color, máscaras)
  const name = `aux-${safeId(id)}.${ext === 'cube' ? 'cube' : 'png'}`;
  fs.writeFileSync(path.join(cacheDir, name), ext === 'cube' ? data : Buffer.from(String(data).split(',')[1], 'base64'));
  return name;
});
ipcMain.handle('lut-open', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Importar LUT', properties: ['openFile'], filters: [{ name: 'LUT 3D', extensions: ['cube'] }] });
  return r.canceled ? null : r.filePaths[0];
});
ipcMain.handle('lut-read', (_e, file) => {
  if (path.extname(file).toLowerCase() !== '.cube') throw new Error('No es un archivo .cube');
  return fs.readFileSync(file, 'utf8');
});
ipcMain.handle('frame-save', async (_e, { name, dataUrl }) => {
  const r = await dialog.showSaveDialog(win, { title: 'Guardar cuadro', defaultPath: path.join(app.getPath('pictures'), name + '.png'), filters: [{ name: 'Imagen PNG', extensions: ['png'] }] });
  if (r.canceled) return null;
  fs.writeFileSync(r.filePath, Buffer.from(String(dataUrl).split(',')[1], 'base64'));
  return r.filePath;
});
ipcMain.handle('missing', (_e, files) => files.filter((q) => !fs.existsSync(q)));
/** Busca los archivos perdidos en la carpeta que elija el usuario. Devuelve {rutaVieja: rutaNueva}. */
ipcMain.handle('relink', async (_e, files) => {
  const r = await dialog.showOpenDialog(win, { title: 'Carpeta donde están ahora los archivos', properties: ['openDirectory'] });
  if (r.canceled) return {};
  const out = {};
  for (const q of files) { const p = path.join(r.filePaths[0], path.basename(q)); if (fs.existsSync(p)) out[q] = p; }
  return out;
});

let deriveJob = null;
/** Crea un video nuevo a partir del trozo usado de un clip: op = estabilizar | reversa | cuadro. El original no se toca. */
ipcMain.handle('derive', async (_e, { op, m, from, dur }) => {
  if (deriveJob) return { ok: false, log: 'Ya hay un proceso en curso.' };
  const job = deriveJob = { cancelled: false, stop: null }, temps = [];
  const id = hash([op, m.path, fs.statSync(m.path).mtimeMs, m.ai || 0, from, dur].join('|')), out = path.join(workDir, `${op}-${id}.${op === 'cuadro' ? 'png' : 'mp4'}`);
  const prog = (a, b) => (s) => { const q = /out_time_us=(\d+)/.exec(s); if (q && win && !win.isDestroyed()) win.webContents.send('derive-progress', { pct: Math.min(1, a + (b * Number(q[1])) / 1e6 / dur) }); };
  const T = (v) => String(Math.round(v * 10000) / 10000), fix = sourceFix(m);
  const vmap = '0:' + (m.vi === undefined ? 'v:0' : m.vi), au = m.hasAudio ? ['-map', '0:' + (m.audios && m.audios.length ? m.audios[Math.min(m.ai || 0, m.audios.length - 1)].i : 'a:0')] : [];
  const col = ['scale=out_color_matrix=bt709:out_range=tv', 'format=yuv420p', 'setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv'];
  const V = ['-c:v', 'libx264', '-preset', 'fast', '-crf', '15', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709'], P = ['-progress', 'pipe:1', '-nostats'];
  const ff = (args, fn) => runJob(job, FFMPEG, ['-y', '-v', 'error', ...args], { cwd: cacheDir }, fn || (() => {}));
  try {
    if (!fs.existsSync(out)) {
      const tmp = out.replace(/(\.\w+)$/, '.tmp$1'); temps.push(tmp);
      if (op === 'cuadro') await ff(['-ss', T(from), '-i', m.path, '-map', vmap, '-frames:v', '1', ...(fix.length ? ['-vf', fix.join(',')] : []), tmp]);
      else if (op === 'estabilizar') {
        const trf = `estab-${id}.trf`; temps.push(path.join(cacheDir, trf));
        const src = ['-ss', T(from), '-t', T(dur), '-i', m.path];
        await ff([...src, '-map', vmap, '-vf', [...fix, `vidstabdetect=shakiness=6:accuracy=12:result=${trf}`].join(','), ...P, '-f', 'null', '-'], prog(0, 0.5));
        await ff([...src, '-map', vmap, ...au, '-vf', [...fix, `vidstabtransform=input=${trf}:smoothing=20:optzoom=1:interpol=bicubic`, ...col].join(','), ...V, '-c:a', 'aac', '-b:a', '256k', ...P, tmp], prog(0.5, 0.5));
      } else {
        // al revés, por trozos de 2 s: dar vuelta un video entero de una vez llenaría la memoria
        const n = Math.max(1, Math.ceil(dur / 2)), step = dur / n; let list = 'ffconcat version 1.0\n';
        for (let i = n - 1; i >= 0; i--) {
          const part = `rev-${id}-${i}.mkv`; temps.push(path.join(cacheDir, part)); list += `file '${part}'\n`;
          await ff(['-ss', T(from + i * step), '-t', T(step), '-i', m.path, '-map', vmap, ...au, '-vf', [...fix, 'reverse', ...col].join(','), ...(au.length ? ['-af', 'areverse'] : []), ...V, '-c:a', 'pcm_s16le', ...P, part], prog(((n - 1 - i) * step) / dur, 1));
        }
        const lf = path.join(cacheDir, `rev-${id}.txt`); temps.push(lf); fs.writeFileSync(lf, list, 'utf8');
        await ff(['-f', 'concat', '-safe', '0', '-i', lf, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', tmp]);
      }
      fs.renameSync(tmp, out);
    }
    return { ok: true, media: await probe(out) };
  } catch (e) { return { ok: false, cancelled: job.cancelled, log: String((e && e.message) || e) }; }
  finally { deriveJob = null; for (const q of temps) { try { fs.unlinkSync(q); } catch (e) { /* no se creó */ } } }
});
ipcMain.handle('derive-cancel', () => { if (deriveJob) { deriveJob.cancelled = true; if (deriveJob.stop) deriveJob.stop(); } });

ipcMain.handle('export', (_e, { project, opts, texts, extra }) => new Promise((resolve) => {
  if (exportProc) { resolve({ ok: false, log: 'Ya hay una exportación en curso.' }); return; }
  const built = buildExport(project, opts, texts, extra);
  built.files.forEach((q) => fs.writeFileSync(q.path, q.content, 'utf8'));
  let filterArgs = ['-filter_complex', built.filter];
  if (built.filter.length > 20000) {
    const script = path.join(cacheDir, 'filtro.txt');
    fs.writeFileSync(script, built.filter, 'utf8');
    filterArgs = ['-/filter_complex', script];
  }
  const args = [...built.inputs, ...filterArgs, ...built.tail];
  let log = '';
  let cancelled = false;
  exportProc = spawn(FFMPEG, args, { windowsHide: true, cwd: cacheDir });
  try { os.setPriority(exportProc.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) { /* solo es para no trabar el PC */ }
  exportProc.cancel = () => { cancelled = true; exportProc.kill(); };
  exportProc.stdout.on('data', (d) => {
    const m = /out_time_us=(\d+)/.exec(String(d)) || /out_time_ms=(\d+)/.exec(String(d));
    if (m && win) win.webContents.send('export-progress', { pct: Math.min(1, Number(m[1]) / 1e6 / built.total) });
  });
  exportProc.stderr.on('data', (d) => { log = (log + d).slice(-6000); });
  exportProc.on('error', (err) => { exportProc = null; resolve({ ok: false, log: String(err) }); });
  exportProc.on('close', (code) => {
    exportProc = null;
    if (cancelled) { try { fs.unlinkSync(opts.out); } catch (e) { /* nada que borrar */ } }
    resolve({ ok: code === 0 && !cancelled, cancelled, out: opts.out, log });
  });
}));

/* ---------- Voz a texto (whisper.cpp, todo en este PC) ---------- */
let voiceJob = null;
const voiceFile = (m) => path.join(app.getPath('userData'), 'modelos', VOICE[m].file);
const voiceStep = (step, pct) => { if (win && !win.isDestroyed()) win.webContents.send('voice-progress', { step, pct: Math.max(0, Math.min(1, pct)) }); };
ipcMain.handle('voice-model', (_e, m) => ({ ready: fs.existsSync(voiceFile(m)), mb: VOICE[m].mb }));

async function downloadVoice(m, job) {
  const out = voiceFile(m), tmp = out + '.parte';
  if (fs.existsSync(out)) return;
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const ctl = new AbortController(); job.stop = () => ctl.abort();
  const r = await fetch('https://huggingface.co/ggerganov/whisper.cpp/resolve/main/' + VOICE[m].file, { signal: ctl.signal });
  if (!r.ok) throw new Error('La descarga del modelo falló (' + r.status + ').');
  const size = Number(r.headers.get('content-length')) || VOICE[m].mb * 1048576, sum = crypto.createHash('sha256'), fd = fs.openSync(tmp, 'w');
  let got = 0;
  try { for await (const b of r.body) { fs.writeSync(fd, b); sum.update(b); got += b.length; voiceStep('Descargando el modelo…', got / size); } }
  finally { fs.closeSync(fd); }
  if (sum.digest('hex') !== VOICE[m].sha) { fs.unlinkSync(tmp); throw new Error('El modelo descargado llegó dañado. Vuelve a intentarlo.'); }
  fs.renameSync(tmp, out);
}
const runJob = (job, exe, args, opt, onText) => new Promise((resolve, reject) => {
  if (job.cancelled) return reject(new Error('cancelado'));
  const p = spawn(exe, args, { windowsHide: true, ...opt }); let log = '';
  job.stop = () => p.kill();
  const read = (d) => { log = (log + d).slice(-4000); onText(String(d)); };
  p.stdout.on('data', read); p.stderr.on('data', read); p.on('error', reject);
  p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(log.trim().slice(-600)))));
});
ipcMain.handle('transcribe', async (_e, { project, lang, model, maxLen }) => {
  if (voiceJob) return { ok: false, log: 'Ya hay una transcripción en curso.' };
  const job = voiceJob = { cancelled: false, stop: null };
  const base = app.getPath('userData'), wav = path.join(cacheDir, 'voz.wav'), json = path.join(cacheDir, 'voz.json');
  try {
    await downloadVoice(model, job);
    voiceStep('Preparando el audio…', 0);
    const b = buildExport(project, { audioOnly: true, wav: true, out: wav });
    const script = path.join(cacheDir, 'filtro-voz.txt'); fs.writeFileSync(script, b.filter, 'utf8');
    await runJob(job, FFMPEG, [...b.inputs, '-/filter_complex', script, ...b.tail], {}, () => {});
    if (fs.existsSync(json)) fs.unlinkSync(json);
    // rutas relativas: así funciona aunque el nombre de usuario tenga tildes
    await runJob(job, WHISPER, ['-m', path.join('modelos', VOICE[model].file), '-f', path.join('temporales', 'voz.wav'), '-l', lang, '-ml', String(maxLen), '-sow',
      '-oj', '-of', path.join('temporales', 'voz'), '-pp', '-t', String(Math.max(2, os.cpus().length - 1))], { cwd: base },
    (s) => { const m = /progress\s*=\s*(\d+)%/.exec(s); if (m) voiceStep('Escuchando la voz…', Number(m[1]) / 100); });
    const data = JSON.parse(fs.readFileSync(json, 'utf8'));
    return { ok: true, cues: data.transcription.map((q) => ({ start: q.offsets.from / 1000, end: q.offsets.to / 1000, text: q.text.trim() })) };
  } catch (e) { return { ok: false, cancelled: job.cancelled, log: String((e && e.message) || e) }; }
  finally { voiceJob = null; try { fs.unlinkSync(wav); } catch (e) { /* no se llegó a crear */ } }
});
ipcMain.handle('transcribe-cancel', () => { if (voiceJob) { voiceJob.cancelled = true; if (voiceJob.stop) voiceJob.stop(); } });

const SRT = [{ name: 'Subtítulos', extensions: ['srt'] }];
ipcMain.handle('srt-open', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Importar subtítulos', properties: ['openFile'], filters: SRT });
  return r.canceled ? null : fs.readFileSync(r.filePaths[0], 'utf8');
});
ipcMain.handle('srt-save', async (_e, { name, data }) => {
  const r = await dialog.showSaveDialog(win, { title: 'Exportar subtítulos', defaultPath: path.join(app.getPath('videos'), `${name.replace(/[\\/:*?"<>|]/g, '')}.srt`), filters: SRT });
  if (r.canceled) return false;
  fs.writeFileSync(r.filePath, '\ufeff' + data, 'utf8');
  return true;
});

/* ---------- Copia automática ---------- */
const autoFile = () => path.join(app.getPath('userData'), control.started ? 'recuperar-control.json' : 'recuperar.json');
const testing = () => !app.isPackaged && !!process.env.CLAQUETA_TEST_SCRIPT;
const dropAuto = () => { try { fs.unlinkSync(autoFile()); } catch (e) { /* no había copia */ } };
ipcMain.handle('autosave', (_e, d) => {
  if (testing()) return;
  if (!d) { dropAuto(); return; }
  fs.writeFileSync(autoFile() + '.tmp', JSON.stringify(d), 'utf8'); fs.renameSync(autoFile() + '.tmp', autoFile());
});
ipcMain.handle('autosave-read', () => {
  if (testing() || control.started) return null;
  try { return JSON.parse(fs.readFileSync(autoFile(), 'utf8')); } catch (e) { return null; }
});

ipcMain.handle('export-cancel', () => { if (exportProc) exportProc.cancel(); });

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// los medios son archivos locales: sin esto, WebGL (croma) y Web Audio (efectos) no pueden leerlos
app.commandLine.appendSwitch('allow-file-access-from-files');
if (testing() || process.argv.includes('--control')) { app.commandLine.appendSwitch('disable-backgrounding-occluded-windows'); app.commandLine.appendSwitch('disable-renderer-backgrounding'); app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); }

/* ---------- Control local ----------
   Permite manejar la app desde tools\\claqueta.js. Apagado salvo que se abra con --control o se active en Ajustes.
   Usa una tubería con nombre de Windows (no abre puertos de red) y una clave nueva cada vez, guardada en la carpeta del usuario. */
const ctlInfo = () => path.join(app.getPath('userData'), 'control.json');
const ctlPref = () => path.join(app.getPath('userData'), 'control-activado');
const ctlJobs = new Map();
let ctlN = 0;
const ctlState = () => ({ on: control.on, always: fs.existsSync(ctlPref()) });
const ctlTell = () => { if (win && !win.isDestroyed()) win.webContents.send('control-state', ctlState()); };
function startControl() {
  if (control.server) return;
  const token = crypto.randomBytes(32).toString('hex'), pipe = '\\\\.\\pipe\\claqueta-' + crypto.randomBytes(8).toString('hex');
  const srv = net.createServer((s) => {
    let buf = ''; s.setEncoding('utf8'); s.on('error', () => {});
    s.on('data', (d) => {
      buf += d; if (buf.length > 8e6) { s.destroy(); return; }
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        let q; try { q = JSON.parse(line); } catch (e) { s.destroy(); return; }
        if (!q || q.token !== token) { s.destroy(); return; }
        ctlRun(q.method, q.args || {}).then((result) => ({ ok: true, result }), (e) => ({ ok: false, error: String((e && e.message) || e) })).then((r) => { if (!s.destroyed) s.write(JSON.stringify(r) + '\n'); });
      }
    });
  });
  srv.on('error', () => { control.server = null; control.on = false; ctlTell(); });
  srv.listen(pipe, () => { fs.writeFileSync(ctlInfo(), JSON.stringify({ pipe, token }), 'utf8'); control.on = true; ctlTell(); });
  control.server = srv;
}
function stopControl() { if (control.server) control.server.close(); control.server = null; control.on = false; try { fs.unlinkSync(ctlInfo()); } catch (e) { /* no estaba */ } ctlTell(); }
/** Las rutas que escriben en disco se revisan aquí: completas, con la extensión correcta y sin pisar archivos por accidente. */
function ctlPath(file, exts, over) {
  if (typeof file !== 'string' || !path.isAbsolute(file)) throw new Error('Se necesita una ruta completa.');
  if (!exts.includes(path.extname(file).slice(1).toLowerCase())) throw new Error('La extensión debe ser: ' + exts.join(', '));
  if (!fs.existsSync(path.dirname(file))) throw new Error('No existe la carpeta ' + path.dirname(file));
  if (!over && fs.existsSync(file)) throw new Error('Ya existe ' + file + '. Usa otro nombre, o "sobrescribir": true.');
}
let ctlFile = null;   // proyecto abierto o guardado por control: se puede volver a guardar encima
async function ctlRun(method, args) {
  if (method === 'cerrar') {
    if (dirty && !args.descartar) throw new Error('Hay cambios sin guardar. Guarda primero, o usa "descartar": true si la persona lo pidió.');
    dirty = false; setTimeout(() => win && win.close(), 200); return 'cerrando';
  }
  if (method === 'exportar') ctlPath(args.salida, Object.keys(FMT.CONT), args.sobrescribir);
  if (method === 'guardar' && args.archivo) ctlPath(args.archivo, ['claqueta'], args.sobrescribir || args.archivo === ctlFile);
  if (method === 'captura' && args.salida) ctlPath(args.salida, ['png'], args.sobrescribir);
  if (method === 'abrir') { if (path.extname(String(args.archivo)).toLowerCase() !== '.claqueta' || !fs.existsSync(args.archivo)) throw new Error('No existe ese proyecto .claqueta.'); }
  if (!win || win.isDestroyed()) throw new Error('La ventana está cerrada.');
  await ctlReady;
  const id = ++ctlN, r = await new Promise((res) => { ctlJobs.set(id, res); win.webContents.send('control', { id, method, args }); });
  if (!r.ok) throw new Error(r.error);
  if (['guardar', 'abrir'].includes(method)) ctlFile = args.archivo || ctlFile;
  if (method !== 'captura') return r.result;
  const out = args.salida || path.join(cacheDir, 'captura.png');
  fs.writeFileSync(out, r.result.ventana ? (await win.webContents.capturePage()).toPNG() : Buffer.from(r.result.dataUrl.split(',')[1], 'base64'));
  return { archivo: out, en: r.result.en };
}
let ctlGo; const ctlReady = new Promise((r) => { ctlGo = r; });
ipcMain.handle('control-done', (_e, d) => { const f = ctlJobs.get(d.id); ctlJobs.delete(d.id); if (f) f(d); });
ipcMain.handle('control-state', () => { ctlGo(); return ctlState(); });
ipcMain.handle('control-set', (_e, v) => {
  if (v) { fs.writeFileSync(ctlPref(), '1'); startControl(); control.on = true; } else { try { fs.unlinkSync(ctlPref()); } catch (e) { /* no estaba */ } stopControl(); }
  return ctlState();
});
ipcMain.handle('ui-zoom', (_e, z) => { if (win && z >= 0.8 && z <= 1.5) win.webContents.setZoomFactor(z); });

// una sola ventana por usuario: abrir otra vez trae la que ya está
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', (_e, argv) => {
  if (argv.includes('--control')) startControl();
  else if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  const f = argv.slice(1).find((a) => a.toLowerCase().endsWith('.claqueta') && fs.existsSync(a));
  if (f && win) win.webContents.send('open-file', f);
});
app.on('will-quit', () => { if (control.server) stopControl(); });

app.whenReady().then(() => {
  if (!app.hasSingleInstanceLock()) return;
  if (control.started || fs.existsSync(ctlPref())) startControl();
  cacheDir = path.join(app.getPath('userData'), 'temporales');   // no 'cache': esa carpeta es del navegador interno y la puede vaciar
  workDir = path.join(app.getPath('userData'), 'derivados');
  fs.mkdirSync(cacheDir, { recursive: true }); fs.mkdirSync(workDir, { recursive: true });
  createWindow();
});
app.on('window-all-closed', () => { if (exportProc) exportProc.cancel(); if (voiceJob && voiceJob.stop) voiceJob.stop(); if (deriveJob && deriveJob.stop) deriveJob.stop(); app.quit(); });
