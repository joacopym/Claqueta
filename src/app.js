'use strict';
/* Claqueta — interfaz, vista previa y línea de tiempo. */
const api = window.claqueta;
const KF = window.CQKF, FX = window.CQFX;
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const uid = () => Math.random().toString(36).slice(2, 10);
const ease = (p) => 1 - Math.pow(1 - p, 3);

function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k === 'style') Object.assign(e.style, v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e) e[k] = v;
    else e.setAttribute(k, v);
  }
  kids.flat().forEach((c) => c != null && e.append(c));
  return e;
}
const fileUrl = (p) => 'file:///' + p.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');

const DEF = {
  x: 0, y: 0, scale: 1, rot: 0, opacity: 1, flipH: false, flipV: false, cl: 0, cr: 0, ct: 0, cb: 0,
  speed: 1, volume: 1, fadeIn: 0, fadeOut: 0,
  bright: 1, contrast: 1, sat: 1, hue: 0, sepia: 0, invert: 0, blur: 0, vignette: 0,
  tin: 'none', tinD: 0.5, tout: 'none', toutD: 0.5,
  keyOn: false, keyColor: '#00ff00', keySim: 0.18, keyBlend: 0.08, keySpill: 0.5,
  bass: 0, treble: 0, comp: 0, echo: 0, denoise: 0, kfEase: 'smooth', pan: 0, smooth: 'none',
  blend: 'normal', mask: 'none', mkx: 0, mky: 0, mkw: 0.7, mkh: 0.7, mkf: 0.15, mkinv: false, sharp: 0, ...CQCOLOR.DEF,
};
const COLOR_KEYS = ['bright', 'contrast', 'sat', 'hue', 'sepia', 'invert', 'blur', 'vignette'];
const TEXT_DEF = {
  content: 'Tu texto', font: 'Segoe UI', size: 110, color: '#ffffff', bold: true, italic: false, align: 'center',
  stroke: '#000000', strokeW: 0, bgOn: false, bg: '#000000', shadow: true,
};
const FONTS = ['Segoe UI', 'Arial', 'Bahnschrift', 'Impact', 'Georgia', 'Times New Roman', 'Verdana', 'Trebuchet MS', 'Consolas', 'Comic Sans MS'];
const TRANS = [['none', 'Ninguna'], ['fade', 'Fundido'], ['zoom', 'Zoom'], ['slide-left', 'Deslizar a la izquierda'],
  ['slide-right', 'Deslizar a la derecha'], ['slide-up', 'Deslizar hacia arriba'], ['slide-down', 'Deslizar hacia abajo']];
const FORMATS = [
  ['Horizontal 16:9 · 1920×1080', 1920, 1080], ['Vertical 9:16 · 1080×1920', 1080, 1920], ['Cuadrado 1:1 · 1080×1080', 1080, 1080],
  ['Retrato 4:5 · 1080×1350', 1080, 1350], ['4K 16:9 · 3840×2160', 3840, 2160], ['HD 16:9 · 1280×720', 1280, 720],
];
const LOOKS = [
  ['Original', {}], ['Atardecer', { bright: 1.05, contrast: 1.1, sat: 1.25, sepia: 0.25, hue: -8 }],
  ['Glaciar', { sat: 0.9, hue: 12, contrast: 1.08 }], ['Carbón', { sat: 0, contrast: 1.25 }],
  ['Foto antigua', { sepia: 0.6, contrast: 0.9, bright: 1.08, vignette: 0.5 }], ['Neón', { sat: 1.8, contrast: 1.2 }],
  ['Niebla', { blur: 6, bright: 1.1, contrast: 0.9 }], ['Sala oscura', { contrast: 1.18, sat: 0.85, vignette: 0.5 }],
  ['Negativo', { invert: 1 }],
];
const TEXTS = [
  ['Título', 'Grande y centrado', { text: { size: 150 } }],
  ['Subtítulo', 'Franja inferior con fondo', { text: { size: 64, bgOn: true, shadow: false }, yf: 0.36 }],
  ['Rótulo', 'Nombre o dato, abajo a la izquierda', { text: { size: 58, bgOn: true, bg: '#ff7a45', color: '#14161a', shadow: false }, xf: -0.26, yf: 0.32, tin: 'slide-right' }],
  ['Frase de impacto', 'Borde grueso, entra con zoom', { text: { font: 'Impact', size: 130, color: '#ffd166', strokeW: 9, bold: false }, tin: 'zoom', tinD: 0.3 }],
  ['Créditos', 'Texto fino que sube', { text: { size: 52, bold: false }, tin: 'slide-up', tout: 'fade' }],
];
const LANE = { video: 58, audio: 46 };

const S = { p: null, sel: null, time: 0, playing: false, pps: 60, file: null, dirty: false, undo: [], redo: [], clip: null, editing: false, nvenc: false, picking: false, live: [],
  multi: new Set(), rate: 1, loop: false, pq: 1280, closed: new Set(JSON.parse(localStorage.getItem('cerradas') || 'null') || ['Recorte', 'Croma (fondo verde)', 'Máscara y fusión', 'Ruedas de color', 'Curvas', 'LUT (.cube)', 'Animación']) };

function newProject() {
  return {
    name: 'Proyecto sin título', width: 1920, height: 1080, fps: 30, bg: '#000000', media: [],
    tracks: [
      { id: uid(), kind: 'video', name: 'Video 2', hidden: false, muted: false },
      { id: uid(), kind: 'video', name: 'Video 1', hidden: false, muted: false },
      { id: uid(), kind: 'audio', name: 'Audio 1', muted: false },
      { id: uid(), kind: 'audio', name: 'Audio 2', muted: false },
    ],
    clips: [],
  };
}
const total = () => S.p.clips.reduce((m, c) => Math.max(m, c.start + c.dur), 0);
const clipById = (id) => S.p.clips.find((c) => c.id === id) || null;
const trackOf = (c) => S.p.tracks.find((t) => t.id === c.trackId);
const mediaOf = (c) => S.p.media.find((m) => m.id === c.mediaId) || null;
const laneKind = (kind) => (kind === 'audio' ? 'audio' : 'video');

function toast(msg, ms = 2600) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), ms);
}
function setDirty(v) {
  S.dirty = v; api.invoke('set-dirty', v);
  document.title = `${v ? '• ' : ''}${S.p.name} — Claqueta`;
}
function snap() {
  S.undo.push(JSON.stringify(S.p)); if (S.undo.length > 120) S.undo.shift();
  S.redo = []; setDirty(true);
}
function restore(json) {
  S.p = JSON.parse(json);
  if (!clipById(S.sel)) S.sel = null;
  S.multi = new Set([...S.multi].filter(clipById)); if (S.sel) S.multi.add(S.sel);
  fitCanvas(); refresh(); setDirty(true);
}
function undo() { if (!S.undo.length) return; S.redo.push(JSON.stringify(S.p)); restore(S.undo.pop()); }
function redo() { if (!S.redo.length) return; S.undo.push(JSON.stringify(S.p)); restore(S.redo.pop()); }
const begin = () => { if (!S.editing) { snap(); S.editing = true; } };
const end = () => { S.editing = false; };

function fmtTime(t) {
  const fps = Math.round(S.p.fps), fr = Math.round(t * S.p.fps), s = Math.floor(fr / fps);
  const p = (n) => String(n).padStart(2, '0');
  const hh = Math.floor(s / 3600);
  return `${hh ? p(hh) + ':' : ''}${p(Math.floor(s / 60) % 60)}:${p(s % 60)}:${p(fr % fps)}`;
}
const fmtDur = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/* ---------- Animación (fotogramas clave) ---------- */
const kfTol = () => 0.5 / S.p.fps;
const localT = (c, t = S.time) => clamp(t - c.start, 0, c.dur);
const P = (c, k, t = S.time) => KF.value(c, k, t - c.start);
/** Cambia una propiedad: si está animada, escribe un fotograma en el cursor. */
function setP(c, k, v) { if (KF.list(c, k)) KF.put(c, k, localT(c), v, kfTol()); else c[k] = v; }
function animate(c, frames, ease) {
  snap(); c.kf = c.kf || {};
  for (const [k, a] of Object.entries(frames)) c.kf[k] = a;
  c.kfEase = ease; renderTimeline(); renderInspector(); invalidate();
}

/* ---------- Texto ---------- */
const textCache = new Map();
function textCanvas(c) {
  const t = c.text, key = JSON.stringify(t);
  const hit = textCache.get(c.id);
  if (hit && hit.key === key) return hit.cv;
  const cv = document.createElement('canvas'), g = cv.getContext('2d');
  const font = `${t.italic ? 'italic ' : ''}${t.bold ? 700 : 400} ${t.size}px "${t.font}"`;
  g.font = font;
  const lines = String(t.content || ' ').split('\n');
  const lh = t.size * 1.2, pad = Math.ceil(t.size * 0.32 + t.strokeW);
  const tw = Math.max(4, ...lines.map((l) => g.measureText(l).width));
  cv.width = Math.ceil(tw + pad * 2); cv.height = Math.ceil(lh * lines.length + pad * 2);
  g.font = font; g.textBaseline = 'middle'; g.textAlign = t.align;
  if (t.bgOn) { g.fillStyle = t.bg; g.beginPath(); g.roundRect(0, 0, cv.width, cv.height, t.size * 0.18); g.fill(); }
  const x = t.align === 'left' ? pad : t.align === 'right' ? cv.width - pad : cv.width / 2;
  lines.forEach((l, i) => {
    const y = pad + lh * (i + 0.5);
    if (t.shadow) { g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = t.size * 0.12; g.shadowOffsetY = t.size * 0.04; }
    if (t.strokeW > 0) {
      g.lineJoin = 'round'; g.lineWidth = t.strokeW * 2; g.strokeStyle = t.stroke; g.strokeText(l, x, y);
      g.shadowColor = 'transparent';
    }
    g.fillStyle = t.color; g.fillText(l, x, y); g.shadowColor = 'transparent';
  });
  textCache.set(c.id, { key, cv });
  return cv;
}

/* ---------- Vista previa ---------- */
const cv = $('#view'), view = cv.getContext('2d');
const els = new Map(), imgs = new Map();
let rafId = 0;
const invalidate = () => { if (!rafId && !S.playing) rafId = requestAnimationFrame(render); };

/* Copias livianas para lo que el visor no puede abrir. No se guardan en el proyecto. */
const proxies = new Map(), forced = new Set();
const pkey = (m) => m.path + '|' + (m.ai || 0);
const needsCopy = (m) => !!m.needs || (m.ai || 0) > 0 || forced.has(m.path);
function needProxy(m) {
  const k = pkey(m);
  if (proxies.has(k) || m.type === 'image') return;
  proxies.set(k, null);
  toast(`Preparando "${m.name}" para la vista previa…`, 60000);
  api.invoke('proxy', JSON.parse(JSON.stringify(m))).then((p) => {
    proxies.set(k, p);
    S.p.clips.forEach((c) => { const q = mediaOf(c), e = els.get(c.id); if (q && e && pkey(q) === k) e.src = fileUrl(p); });
    toast('Vista previa lista.'); invalidate();
  }).catch(() => toast(`No se pudo leer "${m.name}".`));
}
function elFor(c, m) {
  if (c.kind === 'image') {
    let i = imgs.get(m.id);
    if (!i) { i = new Image(); i.onload = invalidate; i.src = fileUrl(m.view || m.path); imgs.set(m.id, i); }
    return i;
  }
  let e = els.get(c.id);
  if (!e) {
    e = document.createElement(c.kind === 'audio' ? 'audio' : 'video');
    e.preload = 'auto'; e.onseeked = invalidate; e.onloadeddata = invalidate; e.onerror = () => { if (e.src && !needsCopy(m)) { forced.add(m.path); needProxy(m); } };
    const src = needsCopy(m) ? proxies.get(pkey(m)) : m.path;
    if (src) e.src = fileUrl(src); else needProxy(m);
    els.set(c.id, e);
  }
  return e;
}
function gcEls() {
  for (const [id, e] of els) if (!clipById(id)) { e.pause(); e.removeAttribute('src'); e.load(); els.delete(id); }
  for (const id of textCache.keys()) if (!clipById(id)) textCache.delete(id);
  if (typeof lutCache !== 'undefined') for (const id of lutCache.keys()) if (!clipById(id)) lutCache.delete(id);
}
function anim(c, t) {
  const W = S.p.width, H = S.p.height, local = t - c.start;
  const dIn = Math.min(Math.max(0.05, c.tinD), c.dur), dOut = Math.min(Math.max(0.05, c.toutD), c.dur);
  let a = 1, z = 1, dx = 0, dy = 0;
  if (c.tin !== 'none') {
    const lin = clamp(local / dIn, 0, 1), p = ease(lin);
    if (c.tin === 'fade' || c.tin === 'zoom') a *= lin;
    if (c.tin === 'zoom') z *= 0.6 + 0.4 * p;
    if (c.tin === 'slide-left') dx += (1 - p) * W;
    if (c.tin === 'slide-right') dx -= (1 - p) * W;
    if (c.tin === 'slide-up') dy += (1 - p) * H;
    if (c.tin === 'slide-down') dy -= (1 - p) * H;
  }
  if (c.tout !== 'none') {
    const lin = clamp((c.dur - local) / dOut, 0, 1), p = ease(lin);
    if (c.tout === 'fade' || c.tout === 'zoom') a *= lin;
    if (c.tout === 'zoom') z *= 0.6 + 0.4 * p;
    if (c.tout === 'slide-left') dx -= (1 - p) * W;
    if (c.tout === 'slide-right') dx += (1 - p) * W;
    if (c.tout === 'slide-up') dy -= (1 - p) * H;
    if (c.tout === 'slide-down') dy += (1 - p) * H;
  }
  return { a, z, dx, dy };
}
function audioGain(c, t) {
  const local = t - c.start, tv = trackOf(c).vol; let v = P(c, 'volume', t) * (tv === undefined ? 1 : tv);
  if (c.fadeIn > 0) v *= clamp(local / c.fadeIn, 0, 1);
  if (c.fadeOut > 0) v *= clamp((c.dur - local) / c.fadeOut, 0, 1);
  return Math.max(0, v);
}
const audible = (tr) => !tr.muted && (!S.p.tracks.some((q) => q.solo) || !!tr.solo);
function syncMedia(c, active, t) {
  const m = mediaOf(c); if (!m) return;
  const e = elFor(c, m);
  if (!active) { if (!e.paused) e.pause(); return; }
  const st = c.in + (t - c.start) * c.speed;
  FX.sound(e, c, audible(trackOf(c)) ? audioGain(c, t) : 0);
  if (S.playing && S.rate > 0) {
    e.playbackRate = clamp(c.speed * S.rate, 0.0625, 16);
    if (e.paused) { e.currentTime = st; e.play().catch(() => {}); }
    else if (Math.abs(e.currentTime - st) > 0.35 * Math.max(1, S.rate)) e.currentTime = st;
  } else {
    if (!e.paused) e.pause();
    if (!e.seeking && Math.abs(e.currentTime - st) > 0.02) e.currentTime = st;
  }
}
function geom(c, t = S.time) {
  const W = S.p.width, H = S.p.height;
  let src, ew, eh, sw, sh, fit = 1;
  if (c.kind === 'text') { src = textCanvas(c); ew = sw = src.width; eh = sh = src.height; }
  else {
    const m = mediaOf(c); if (!m) return null;
    src = elFor(c, m);
    if (c.kind === 'image') { if (!src.complete || !src.naturalWidth) return null; ew = src.naturalWidth; eh = src.naturalHeight; }
    else { if (src.readyState < 2) return null; ew = src.videoWidth; eh = src.videoHeight; }
    sw = m.width || ew; sh = m.height || eh; fit = Math.min(W / sw, H / sh);
  }
  const fx = 1 - c.cl - c.cr, fy = 1 - c.ct - c.cb, scale = P(c, 'scale', t);
  return { src, ew, eh, sx: ew * c.cl, sy: eh * c.ct, sw: ew * fx, sh: eh * fy, w: sw * fx * fit * scale, h: sh * fy * fit * scale, fit, bw: sw, bh: sh };
}
function cssFilter(c, k) {
  const f = [];
  if (c.bright !== 1) f.push(`brightness(${c.bright})`);
  if (c.contrast !== 1) f.push(`contrast(${c.contrast})`);
  if (c.sat !== 1) f.push(`saturate(${c.sat})`);
  if (c.hue) f.push(`hue-rotate(${c.hue}deg)`);
  if (c.sepia) f.push(`sepia(${c.sepia})`);
  if (c.invert) f.push(`invert(${c.invert})`);
  if (c.blur) f.push(`blur(${c.blur * k}px)`);
  return f.join(' ') || 'none';
}
function drawClip(c, t, k, g = view, mark = true) {
  const gm = geom(c, t); if (!gm) return;
  if (c.keyOn && c.kind !== 'text' && !S.picking) gm.src = FX.keyed(gm.src, c, gm.ew, gm.eh);
  if (!S.picking) {
    const lut = gradeLut(c);
    if (lut || c.sharp > 0) {
      gm.src = FX.graded(gm.src, c.sharp, lut, gm.ew, gm.eh);
      const q = gm.src.width / gm.ew; gm.sx *= q; gm.sy *= q; gm.sw *= q; gm.sh *= q;
    }
    if (c.mask !== 'none') maskGeom(gm, c);
  }
  const an = anim(c, t), W = S.p.width, H = S.p.height;
  g.save();
  g.setTransform(k, 0, 0, k, 0, 0);
  g.translate(W / 2 + P(c, 'x', t) + an.dx, H / 2 + P(c, 'y', t) + an.dy);
  g.rotate((P(c, 'rot', t) * Math.PI) / 180);
  g.scale(an.z * (c.flipH ? -1 : 1), an.z * (c.flipV ? -1 : 1));
  g.globalAlpha = clamp(P(c, 'opacity', t) * an.a, 0, 1);
  g.filter = cssFilter(c, KF.list(c, 'scale') ? (k * P(c, 'scale', t)) / KF.max(c, 'scale') : k);
  g.globalCompositeOperation = BLEND_CSS[c.blend] || 'source-over';
  g.drawImage(gm.src, gm.sx, gm.sy, gm.sw, gm.sh, -gm.w / 2, -gm.h / 2, gm.w, gm.h);
  g.globalCompositeOperation = 'source-over';
  g.filter = 'none';
  if (c.vignette > 0) {
    const r = Math.hypot(gm.w, gm.h) / 2, gr = g.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${0.85 * c.vignette})`);
    g.fillStyle = gr; g.fillRect(-gm.w / 2, -gm.h / 2, gm.w, gm.h);
  }
  if (mark && c.id === S.sel && !S.playing) {
    g.globalAlpha = 1; g.lineWidth = 2 / k / an.z; g.strokeStyle = '#ffd166'; g.setLineDash([10 / k, 6 / k]);
    g.strokeRect(-gm.w / 2, -gm.h / 2, gm.w, gm.h);
  }
  g.restore();
}
const isActive = (c, t) => t >= c.start && t < c.start + c.dur;
/** Dibuja el cuadro completo del segundo t; k = escala respecto al proyecto. */
function paint(g, k, t, mark = true) {
  const p = S.p;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.filter = 'none';
  g.fillStyle = p.bg; g.fillRect(0, 0, p.width, p.height);
  for (let i = p.tracks.length - 1; i >= 0; i--) {
    const tr = p.tracks[i];
    if (tr.kind !== 'video' || tr.hidden) continue;
    p.clips.filter((c) => c.trackId === tr.id && isActive(c, t)).sort((a, b) => a.start - b.start).forEach((c) => drawClip(c, t, k, g, mark));
  }
}
function render() {
  rafId = 0;
  for (const c of S.p.clips) if (c.kind === 'video' || c.kind === 'audio') syncMedia(c, isActive(c, S.time), S.time);
  paint(view, cv.width / S.p.width, S.time);
  if (S.p.clips.length) drawScopes();
}
function fitCanvas() {
  const p = S.p, k = Math.min(1, S.pq / Math.max(p.width, p.height));
  const w = Math.round(p.width * k), hh = Math.round(p.height * k);
  if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
  const wrap = $('#canvasWrap'), aw = wrap.clientWidth - 28, ah = wrap.clientHeight - 28;
  const s = Math.max(0.05, Math.min(aw / p.width, ah / p.height));
  cv.style.width = Math.floor(p.width * s) + 'px'; cv.style.height = Math.floor(p.height * s) + 'px';
  invalidate();
}
function updateClock() {
  $('#tc').textContent = fmtTime(S.time); $('#tcTotal').textContent = fmtTime(total());
  const ph = $('#playhead'); ph.style.left = S.time * S.pps + 'px';
  if (!S.playing) S.live.forEach((fn) => fn());
}
function seek(t) { S.time = clamp(t, 0, Math.max(total(), 0)); updateClock(); if (S.playing) pause(); invalidate(); }
let lastTick = 0;
function tick(now) {
  if (!S.playing) return;
  S.time += ((now - lastTick) / 1000) * S.rate; lastTick = now;
  const r = S.loop && S.p.range, tt = r ? Math.min(total(), r.b) : total();
  if (S.time >= tt && S.rate > 0) { if (S.loop) S.time = r ? r.a : 0; else { S.time = tt; pause(); return; } }
  if (S.time <= 0 && S.rate < 0) { S.time = 0; pause(); return; }
  render(); updateClock();
  const sc = $('#tlScroll'), x = S.time * S.pps;
  if (x > sc.scrollLeft + sc.clientWidth - 40) sc.scrollLeft = x - 80;
  requestAnimationFrame(tick);
}
function play(rate = 1) {
  if (!S.p.clips.length) return;
  S.rate = rate; startVu();
  if (S.playing) return;
  if (S.time >= total() - 0.02 && rate > 0) S.time = 0;
  S.playing = true; $('#btnPlay').textContent = '❚❚'; lastTick = performance.now(); requestAnimationFrame(tick);
}
function pause() {
  S.playing = false; S.rate = 1; $('#btnPlay').textContent = '▶';
  els.forEach((e) => e.pause()); updateClock(); invalidate();
}

/* Mover y escalar en la vista previa */
function toProject(e) {
  const r = cv.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * S.p.width, y: ((e.clientY - r.top) / r.height) * S.p.height };
}
function hitTest(pt) {
  const p = S.p;
  for (const tr of p.tracks) {
    if (tr.kind !== 'video' || tr.hidden || tr.lock) continue;
    for (const c of p.clips) {
      if (c.trackId !== tr.id || !isActive(c, S.time)) continue;
      const gm = geom(c); if (!gm) continue;
      const dx = pt.x - (p.width / 2 + P(c, 'x')), dy = pt.y - (p.height / 2 + P(c, 'y')), a = (-P(c, 'rot') * Math.PI) / 180;
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= gm.w / 2 && Math.abs(ly) <= gm.h / 2) return c;
    }
  }
  return null;
}
cv.addEventListener('pointerdown', (e) => {
  const pt = toProject(e), c = hitTest(pt);
  select(c ? c.id : null);
  if (!c) return;
  const ox = P(c, 'x'), oy = P(c, 'y'); let moved = false;
  cv.setPointerCapture(e.pointerId);
  const move = (ev) => {
    const q = toProject(ev);
    if (!moved) { if (Math.hypot(q.x - pt.x, q.y - pt.y) < 3) return; snap(); moved = true; }
    let nx = Math.round(ox + q.x - pt.x), ny = Math.round(oy + q.y - pt.y);
    if ($('#snap').checked) { if (Math.abs(nx) < 14) nx = 0; if (Math.abs(ny) < 14) ny = 0; }
    setP(c, 'x', nx); setP(c, 'y', ny);
    invalidate();
  };
  const up = () => { cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); if (moved) { if (c.kf) renderTimeline(); renderInspector(); } };
  cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up);
});
cv.addEventListener('wheel', (e) => {
  const c = clipById(S.sel); if (!c || c.kind === 'audio') return;
  e.preventDefault(); begin();
  setP(c, 'scale', clamp(P(c, 'scale') * (e.deltaY < 0 ? 1.04 : 0.96), 0.05, 8));
  invalidate(); clearTimeout(cv.wt); cv.wt = setTimeout(() => { end(); renderInspector(); }, 300);
}, { passive: false });

/* ---------- Línea de tiempo ---------- */
const scroll = $('#tlScroll'), inner = $('#tlInner'), lanes = $('#lanes'), heads = $('#tlHeads'), ruler = $('#ruler');

function findFree(trackId, start, dur, ignore) {
  let s = Math.max(0, start);
  for (let i = 0; i < 300; i++) {
    const hit = S.p.clips.find((o) => o.trackId === trackId && o.id !== ignore && s < o.start + o.dur - 1e-6 && s + dur > o.start + 1e-6);
    if (!hit) return s;
    s = hit.start + hit.dur;
  }
  return s;
}
function snapPoints(ignore) {
  const pts = [0, S.time, ...(S.p.markers || []).map((m) => m.t)];
  S.p.clips.forEach((o) => { if (o.id !== ignore) pts.push(o.start, o.start + o.dur); });
  return pts;
}
function snapEdge(t, pts) {
  if (!$('#snap').checked) return t;
  const thr = 8 / S.pps; let best = t, bd = thr;
  for (const q of pts) { const d = Math.abs(q - t); if (d < bd) { bd = d; best = q; } }
  return best;
}
function clipEl(c) {
  const m = mediaOf(c), pps = S.pps;
  const e = h('div', { class: `clip k-${c.kind}${S.multi.has(c.id) ? ' sel' : ''}${trackOf(c).lock ? ' lock' : ''}`, title: c.name });
  e.dataset.id = c.id; e.style.left = c.start * pps + 'px'; e.style.width = Math.max(4, c.dur * pps) + 'px';
  if (m && m.thumb && c.kind !== 'audio') e.append(h('div', { class: 'thumb', style: { backgroundImage: `url("${fileUrl(m.thumb)}")` } }));
  if (m && m.wave && c.kind !== 'image') {
    e.append(h('div', { class: 'wave', style: {
      backgroundImage: `url("${fileUrl(m.wave)}")`, backgroundSize: `${(m.duration / c.speed) * pps}px 100%`,
      backgroundPositionX: `${(-c.in / c.speed) * pps}px`,
    } }));
  }
  if (c.tin !== 'none') e.append(h('div', { class: 'tr', style: { left: 0, width: c.tinD * pps + 'px' } }));
  if (c.tout !== 'none') e.append(h('div', { class: 'tr out', style: { width: c.toutD * pps + 'px' } }));
  const marks = new Set(Object.values(c.kf || {}).flat().map((q) => Math.round(q.t * 1000) / 1000));
  for (const t of marks) if (t >= 0 && t <= c.dur) e.append(h('div', { class: 'kfm', style: { left: t * pps + 'px' } }));
  e.append(h('div', { class: 'lbl', textContent: c.name }), h('div', { class: 'hd l' }), h('div', { class: 'hd r' }));
  return e;
}
function renderTimeline() {
  heads.querySelectorAll('.head').forEach((n) => n.remove()); lanes.innerHTML = '';
  inner.style.width = Math.max((total() + 30) * S.pps, scroll.clientWidth) + 'px';
  for (const tr of S.p.tracks) {
    const tog = (k, t, title) => h('button', { textContent: t, title, class: tr[k] ? 'on' : '', onclick: () => { snap(); tr[k] = !tr[k]; renderTimeline(); invalidate(); } });
    const vol = h('input', { type: 'range', min: 0, max: 200, value: (tr.vol === undefined ? 1 : tr.vol) * 100, title: 'Volumen de la pista (doble clic: 100 %)', 'aria-label': 'Volumen de ' + tr.name });
    vol.addEventListener('input', () => { begin(); tr.vol = vol.value / 100; invalidate(); }); vol.addEventListener('change', end);
    vol.addEventListener('dblclick', () => { snap(); tr.vol = 1; vol.value = 100; invalidate(); });
    const hd = h('div', { class: 'head', style: { height: LANE[tr.kind] + 'px' } },
      h('div', { class: 'hr' }, h('b', { textContent: tr.name }), h('button', { textContent: '×', title: 'Quitar pista vacía', onclick: () => removeTrack(tr) })),
      h('div', { class: 'hr' }, tr.kind === 'video' ? tog('hidden', 'O', 'Ocultar pista') : null, tog('muted', 'M', 'Silenciar pista'), tog('solo', 'S', 'Escuchar solo esta pista'), tog('lock', 'B', 'Bloquear pista'), vol));
    heads.append(hd);
    const lane = h('div', { class: `lane ${tr.kind}`, style: { height: LANE[tr.kind] + 'px' } });
    lane.dataset.track = tr.id;
    S.p.clips.filter((c) => c.trackId === tr.id).forEach((c) => lane.append(clipEl(c)));
    lanes.append(lane);
  }
  gcEls(); drawRuler(); updateClock();
}
function drawRuler() {
  const dpr = window.devicePixelRatio || 1, w = scroll.clientWidth, x0 = scroll.scrollLeft;
  ruler.width = Math.max(1, w * dpr); ruler.height = 26 * dpr; ruler.style.width = w + 'px'; ruler.style.height = '26px';
  ruler.style.position = 'sticky'; ruler.style.left = '0';
  const r = ruler.getContext('2d'); r.setTransform(dpr, 0, 0, dpr, 0, 0); r.clearRect(0, 0, w, 26);
  const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1800];
  const step = steps.find((s) => s * S.pps >= 72) || 3600, sub = step / 5;
  r.font = '10.5px "Segoe UI", sans-serif'; const css = getComputedStyle(document.documentElement); r.fillStyle = css.getPropertyValue('--dim'); r.strokeStyle = css.getPropertyValue('--dim'); r.lineWidth = 1;
  r.beginPath();
  for (let i = Math.floor(x0 / S.pps / sub); i * sub * S.pps < x0 + w; i++) {
    const t = i * sub, x = Math.round(t * S.pps - x0) + 0.5, major = i % 5 === 0;
    r.moveTo(x, major ? 12 : 19); r.lineTo(x, 26);
    if (major) {
      const s = Math.round(t * 100) / 100;
      r.fillText(s >= 60 || step >= 1 ? fmtDur(s) + (step < 1 ? '.' + String(Math.round((s % 1) * 100)).padStart(2, '0') : '') : s.toFixed(2) + 's', x + 4, 11);
    }
  }
  r.stroke();
  const X = (t) => t * S.pps - x0, q = S.p.range;
  if (q) { r.fillStyle = '#ffd16633'; r.fillRect(X(q.a), 0, (q.b - q.a) * S.pps, 26); r.fillStyle = '#ffd166'; r.fillRect(X(q.a), 0, 2, 26); r.fillRect(X(q.b) - 2, 0, 2, 26); }
  r.fillStyle = '#ff7a45'; for (const m of S.p.markers || []) { const x = X(m.t); r.beginPath(); r.moveTo(x - 5, 13); r.lineTo(x + 5, 13); r.lineTo(x + 5, 20); r.lineTo(x, 26); r.lineTo(x - 5, 20); r.fill(); }
}
scroll.addEventListener('scroll', () => { heads.scrollTop = scroll.scrollTop; drawRuler(); });
const xToTime = (e) => (e.clientX - scroll.getBoundingClientRect().left + scroll.scrollLeft) / S.pps;
function scrub(e) {
  seek(xToTime(e));
  const move = (ev) => seek(xToTime(ev));
  const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
}
ruler.addEventListener('pointerdown', scrub);

function select(id) {
  if (S.sel === id && S.multi.size < 2) return;
  S.sel = id; S.multi = new Set(id ? [id] : []); paintSel();
  renderInspector(); invalidate();
}

lanes.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const ce = e.target.closest('.clip');
  if (!ce) { select(null); scrub(e); return; }
  const c = clipById(ce.dataset.id);
  if (e.ctrlKey || e.shiftKey) { toggleSel(c.id); return; }
  if (locked(c)) { select(c.id); return; }
  if (S.multi.size > 1 && S.multi.has(c.id) && !e.target.classList.contains('hd')) { groupDrag(e); return; }
  select(c.id);
  const from = c.trackId;
  const mode = e.target.classList.contains('hd') ? (e.target.classList.contains('l') ? 'l' : 'r') : 'move';
  const x0 = e.clientX, o = { ...c }, m = mediaOf(c), timed = c.kind === 'video' || c.kind === 'audio';
  const pts = snapPoints(c.id), kind = laneKind(c.kind);
  const sibs = S.p.clips.filter((q) => q.trackId === c.trackId && q.id !== c.id);
  const prevEnd = Math.max(0, ...sibs.filter((q) => q.start + q.dur <= o.start + 1e-4).map((q) => q.start + q.dur));
  const nextStart = Math.min(Infinity, ...sibs.filter((q) => q.start >= o.start + o.dur - 1e-4).map((q) => q.start));
  let moved = false;
  const move = (ev) => {
    const dt = (ev.clientX - x0) / S.pps;
    if (!moved) { if (Math.abs(ev.clientX - x0) < 3) return; snap(); moved = true; }
    if (mode === 'move') {
      const raw = Math.max(0, o.start + dt);
      const a = snapEdge(raw, pts), b = snapEdge(raw + o.dur, pts) - o.dur;
      const da = Math.abs(a - raw), db = Math.abs(b - raw);
      c.start = Math.max(0, da > 0 && (db === 0 || da <= db) ? a : db > 0 ? b : raw);
      const under = document.elementFromPoint(ev.clientX, ev.clientY);
      const lane = under && under.closest('.lane');
      if (lane && lane.dataset.track !== c.trackId) {
        const tr = S.p.tracks.find((t) => t.id === lane.dataset.track);
        if (tr && tr.kind === kind && !tr.lock) { c.trackId = tr.id; lane.append(ce); }
      }
    } else if (mode === 'l') {
      const minS = Math.max(prevEnd, timed ? o.start - o.in / o.speed : 0);
      const ns = clamp(snapEdge(o.start + dt, pts), minS, o.start + o.dur - 0.05);
      c.start = ns; c.dur = o.start + o.dur - ns;
      if (timed) c.in = Math.max(0, o.in + (ns - o.start) * o.speed);
      c.kf = KF.remap(o.kf, (t) => t - (ns - o.start));
    } else {
      const maxE = Math.min(nextStart, timed && m ? o.start + (m.duration - o.in) / o.speed : Infinity);
      c.dur = clamp(snapEdge(o.start + o.dur + dt, pts), o.start + 0.05, maxE) - o.start;
    }
    ce.style.left = c.start * S.pps + 'px'; ce.style.width = Math.max(4, c.dur * S.pps) + 'px';
    invalidate();
  };
  const up = () => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up);
    if (!moved) return;
    if (mode === 'move' && !canCross(c)) c.start = findFree(c.trackId, c.start, c.dur, c.id);
    fixCross(from); if (c.trackId !== from) fixCross(c.trackId);
    renderTimeline(); renderInspector(); invalidate();
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
});

/* Arrastrar medios a la línea de tiempo */
lanes.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
lanes.addEventListener('drop', async (e) => {
  e.preventDefault(); e.stopPropagation();
  const lane = e.target.closest('.lane'), t = Math.max(0, xToTime(e));
  const d = e.dataTransfer.getData('text/plain');
  if (d.startsWith('media:')) {
    const m = S.p.media.find((q) => q.id === d.slice(6));
    if (m) addClip(m, lane && lane.dataset.track, snapEdge(t, snapPoints()));
  } else if (e.dataTransfer.files.length) {
    const ms = await importPaths([...e.dataTransfer.files].map((f) => api.pathFor(f)));
    let at = t; ms.forEach((m) => { const c = addClip(m, lane && lane.dataset.track, at); at = c.start + c.dur; });
  }
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  if (e.dataTransfer.files.length) importPaths([...e.dataTransfer.files].map((f) => api.pathFor(f)));
});

function addClip(m, trackId, start = S.time) {
  const kind = m.type, lk = laneKind(kind), dur = kind === 'image' ? 5 : m.duration;
  let tr = S.p.tracks.find((t) => t.id === trackId && t.kind === lk && !t.lock);
  if (!tr) {
    let cands = S.p.tracks.filter((t) => t.kind === lk && !t.lock); if (!cands.length) cands = S.p.tracks.filter((t) => t.kind === lk); if (lk === 'video') cands.reverse();
    tr = cands.find((t) => findFree(t.id, start, dur) === Math.max(0, start)) || cands[0];
  }
  snap();
  const c = { id: uid(), kind, trackId: tr.id, mediaId: m.id, name: m.name, start: findFree(tr.id, start, dur), in: 0, dur, ...DEF };
  S.p.clips.push(c); S.sel = c.id; S.multi = new Set([c.id]); refresh();
  return c;
}
function addText(preset) {
  const [name, , o] = preset, dur = 4, W = S.p.width, H = S.p.height;
  snap();
  let tr = S.p.tracks.find((t) => t.kind === 'video' && findFree(t.id, S.time, dur) === S.time);
  if (!tr) { tr = { id: uid(), kind: 'video', name: `Video ${S.p.tracks.filter((t) => t.kind === 'video').length + 1}`, hidden: false, muted: false }; S.p.tracks.unshift(tr); }
  const sizeK = Math.min(W, H) / 1080;
  const text = { ...TEXT_DEF, ...o.text, content: name === 'Título' ? 'Tu título' : TEXT_DEF.content };
  text.size = Math.round(text.size * sizeK); text.strokeW = Math.round(text.strokeW * sizeK);
  const c = { id: uid(), kind: 'text', trackId: tr.id, mediaId: null, name, start: S.time, in: 0, dur, ...DEF,
    x: Math.round((o.xf || 0) * W), y: Math.round((o.yf || 0) * H), tin: o.tin || 'fade', tinD: o.tinD || 0.4, tout: o.tout || 'fade', toutD: 0.4, text };
  S.p.clips.push(c); S.sel = c.id; S.multi = new Set([c.id]); refresh();
  return c;
}
function splitAtPlayhead() {
  const t = S.time, inside = (c) => !locked(c) && t > c.start + 0.03 && t < c.start + c.dur - 0.03;
  const sel = clipById(S.sel);
  const targets = sel && inside(sel) ? [sel] : S.p.clips.filter(inside);
  if (!targets.length) return toast('Pon el cursor encima de un clip para dividirlo.');
  snap();
  for (const c of targets) {
    const b = JSON.parse(JSON.stringify(c)); b.id = uid();
    const first = t - c.start;
    b.start = t; b.dur = c.dur - first; if (c.kind === 'video' || c.kind === 'audio') b.in = c.in + first * c.speed;
    b.kf = KF.remap(b.kf, (q) => q - first);
    c.dur = first; c.tout = 'none'; c.fadeOut = 0; b.tin = 'none'; b.fadeIn = 0;
    S.p.clips.push(b);
  }
  refresh();
}
function deleteSel(ripple) {
  const cs = selClips().filter((c) => !locked(c)).sort((a, b) => b.start - a.start); if (!cs.length) return;
  snap();
  for (const c of cs) {
    S.p.clips = S.p.clips.filter((q) => q.id !== c.id);
    if (ripple) S.p.clips.forEach((q) => { if (q.trackId === c.trackId && q.start >= c.start + c.dur - 1e-4) q.start = Math.max(0, q.start - c.dur); });
  }
  new Set(cs.map((c) => c.trackId)).forEach(fixCross);
  S.sel = null; S.multi.clear(); refresh();
}
function pasteClip(src, start) {
  if (!src) return;
  const c = JSON.parse(JSON.stringify(src));
  let tr = S.p.tracks.find((t) => t.id === c.trackId) || S.p.tracks.find((t) => t.kind === laneKind(c.kind));
  if (!tr || (c.mediaId && !S.p.media.some((m) => m.id === c.mediaId))) return;
  snap(); c.id = uid(); c.trackId = tr.id; c.start = findFree(tr.id, start, c.dur);
  delete c.xin; delete c.xout;
  S.p.clips.push(c); S.sel = c.id; S.multi = new Set([c.id]); refresh();
}
function addTrack(kind) {
  snap();
  const n = S.p.tracks.filter((t) => t.kind === kind).length + 1;
  const tr = { id: uid(), kind, name: `${kind === 'video' ? 'Video' : 'Audio'} ${n}`, hidden: false, muted: false };
  if (kind === 'video') S.p.tracks.unshift(tr); else S.p.tracks.push(tr);
  renderTimeline();
}
function removeTrack(tr) {
  if (S.p.clips.some((c) => c.trackId === tr.id)) return toast('La pista tiene clips. Vacíala antes de quitarla.');
  if (S.p.tracks.filter((t) => t.kind === tr.kind).length <= 1) return toast('Debe quedar al menos una pista de cada tipo.');
  snap(); S.p.tracks = S.p.tracks.filter((t) => t !== tr); renderTimeline();
}
function setZoom(pps, anchorX) {
  const ax = anchorX == null ? scroll.clientWidth / 2 : anchorX, t = (scroll.scrollLeft + ax) / S.pps;
  S.pps = clamp(pps, 4, 400); $('#zoom').value = S.pps;
  renderTimeline(); scroll.scrollLeft = t * S.pps - ax; drawRuler();
}
scroll.addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault(); setZoom(S.pps * (e.deltaY < 0 ? 1.15 : 0.87), e.clientX - scroll.getBoundingClientRect().left);
}, { passive: false });

/* ---------- Medios ---------- */
async function importPaths(paths) {
  const out = [];
  for (const p of paths) {
    let m = S.p.media.find((q) => q.path === p);
    if (!m) {
      try { m = { id: uid(), ...(await api.invoke('probe', p)) }; S.p.media.push(m); setDirty(true); }
      catch (err) { toast(`No se pudo importar ${p.split(/[\\/]/).pop()}`); continue; }
    }
    out.push(m);
  }
  renderBin();
  return out;
}
function renderBin() {
  const bin = $('#bin'); bin.innerHTML = '';
  $('#mediaHint').classList.toggle('hidden', S.p.media.length > 0);
  for (const m of S.p.media) {
    const e = h('div', { class: 'media', draggable: true, title: m.path },
      h('div', { class: 'th', style: m.thumb ? { backgroundImage: `url("${fileUrl(m.thumb)}")` } : {}, textContent: m.thumb ? '' : '♪' }),
      h('div', { class: 'nm', textContent: m.name }),
      m.type === 'image' ? null : h('span', { class: 'du', textContent: fmtDur(m.duration) }),
      h('button', { class: 'add', textContent: '+', title: 'Agregar en el cursor', onclick: (ev) => { ev.stopPropagation(); addClip(m); } }));
    e.addEventListener('dragstart', (ev) => { ev.dataTransfer.setData('text/plain', 'media:' + m.id); ev.dataTransfer.effectAllowed = 'copy'; });
    e.addEventListener('dblclick', () => addClip(m));
    bin.append(e);
  }
}

/* ---------- Inspector ---------- */
function slider(c, key, label, min, max, step, o = {}) {
  const mul = o.mul || 1, def = o.def !== undefined ? o.def : DEF[key];
  const get = o.kf ? () => P(c, key) : () => c[key], set = o.set || (o.kf ? (v) => setP(c, key, v) : (v) => { c[key] = v; });
  const rng = h('input', { type: 'range', min, max, step, value: get() * mul, 'aria-label': label });
  const num = h('input', { type: 'number', min, max, step, value: Math.round(get() * mul * 100) / 100, 'aria-label': label });
  const apply = (raw, from) => {
    const v = clamp(Number(raw) || 0, min, max); begin(); set(v / mul);
    if (from !== rng) rng.value = v; if (from !== num) num.value = Math.round(v * 100) / 100;
    invalidate();
  };
  const done = () => { end(); if (o.timeline || (o.kf && KF.list(c, key))) renderTimeline(); };
  rng.addEventListener('input', () => apply(rng.value, rng)); rng.addEventListener('change', done);
  num.addEventListener('change', () => { apply(num.value, null); done(); });
  const lab = h('span', { textContent: label, title: 'Doble clic para restablecer' });
  lab.addEventListener('dblclick', () => { if (def !== undefined) { apply(def * mul, null); done(); } });
  if (!o.kf) return h('div', { class: 'row' }, lab, rng, num);
  const dia = h('button', { class: 'dia', textContent: '◆', 'aria-label': 'Fotograma clave de ' + label, onclick: () => {
    snap(); const t = localT(c);
    if (KF.at(c, key, t, kfTol())) KF.drop(c, key, t, kfTol()); else KF.put(c, key, t, KF.value(c, key, t), kfTol());
    renderTimeline(); upd(); invalidate();
  } });
  const upd = () => {
    const v = get() * mul, on = !!KF.at(c, key, localT(c), kfTol());
    if (document.activeElement !== num) num.value = Math.round(v * 100) / 100;
    rng.value = v; dia.classList.toggle('any', !!KF.list(c, key)); dia.classList.toggle('on', on);
    dia.title = on ? 'Quitar el fotograma clave' : 'Agregar un fotograma clave en el cursor';
  };
  S.live.push(upd); upd();
  return h('div', { class: 'row kf' }, lab, rng, num, dia);
}
function check(obj, key, label, after) {
  const i = h('input', { type: 'checkbox', checked: !!obj[key] });
  i.addEventListener('change', () => { snap(); obj[key] = i.checked; invalidate(); if (after) after(); });
  return h('label', { class: 'check' }, i, label);
}
function pick(obj, key, label, options, after) {
  const s = h('select', { 'aria-label': label }, options.map(([v, t]) => h('option', { value: v, textContent: t })));
  s.value = obj[key];
  s.addEventListener('change', () => { snap(); obj[key] = s.value; invalidate(); if (after) after(); });
  return h('div', { class: 'row two' }, h('span', { textContent: label }), s);
}
function color(obj, key, label) {
  const i = h('input', { type: 'color', value: obj[key], 'aria-label': label });
  i.addEventListener('input', () => { begin(); obj[key] = i.value; invalidate(); });
  i.addEventListener('change', end);
  return h('div', { class: 'row two' }, h('span', { textContent: label }), i);
}
const sec = (title, ...kids) => {
  const d = h('details', { class: 'sec', open: !S.closed.has(title) }, h('summary', { textContent: title }), ...kids);
  d.addEventListener('toggle', () => { if (d.open) S.closed.delete(title); else S.closed.add(title); localStorage.setItem('cerradas', JSON.stringify([...S.closed])); });
  return d;
};

function renderInspector() {
  const box = $('#inspector'); box.innerHTML = ''; S.live = [];
  const c = clipById(S.sel), p = S.p;
  if (!c) {
    const fsel = h('select', { 'aria-label': 'Formato' }, FORMATS.map(([t], i) => h('option', { value: i, textContent: t })));
    fsel.value = FORMATS.findIndex(([, w, hh]) => w === p.width && hh === p.height);
    fsel.addEventListener('change', () => { snap(); [, p.width, p.height] = FORMATS[fsel.value]; fitCanvas(); });
    const fps = h('select', { 'aria-label': 'Cuadros por segundo' }, CQFMT.FPS.map((v) => h('option', { value: v, textContent: v + ' fps' })));
    fps.value = p.fps; fps.addEventListener('change', () => { snap(); p.fps = Number(fps.value); updateClock(); });
    box.append(sec('Proyecto',
      h('div', { class: 'row two' }, h('span', { textContent: 'Formato' }), fsel),
      h('div', { class: 'row two' }, h('span', { textContent: 'Cuadros' }), fps),
      color(p, 'bg', 'Fondo')),
    h('p', { class: 'empty', textContent: 'Selecciona un clip en la línea de tiempo para editar posición, color, audio y transiciones.' }));
    return;
  }
  const kinds = { video: 'Video', image: 'Imagen', text: 'Texto', audio: 'Audio' };
  const m = mediaOf(c), visual = c.kind !== 'audio', W = p.width, H = p.height;
  const name = h('input', { type: 'text', value: c.name, 'aria-label': 'Nombre del clip' });
  name.addEventListener('change', () => { snap(); c.name = name.value || kinds[c.kind]; renderTimeline(); });
  box.append(sec(kinds[c.kind], h('div', { class: 'row two' }, h('span', { textContent: 'Nombre' }), name),
    h('p', { class: 'hint', textContent: `Inicio ${fmtTime(c.start)} · Duración ${fmtTime(c.dur)}` })));

  if (c.kind === 'text') {
    const t = c.text, ta = h('textarea', { value: t.content, 'aria-label': 'Contenido del texto' });
    ta.addEventListener('input', () => { begin(); t.content = ta.value; invalidate(); });
    ta.addEventListener('change', end);
    box.append(sec('Texto', ta,
      pick(t, 'font', 'Fuente', FONTS.map((f) => [f, f])),
      slider(t, 'size', 'Tamaño', 12, 500, 1, { def: 110 }),
      color(t, 'color', 'Color'),
      pick(t, 'align', 'Alineación', [['left', 'Izquierda'], ['center', 'Centro'], ['right', 'Derecha']]),
      h('div', { class: 'checks' }, check(t, 'bold', 'Negrita'), check(t, 'italic', 'Cursiva'), check(t, 'shadow', 'Sombra'), check(t, 'bgOn', 'Fondo')),
      slider(t, 'strokeW', 'Borde', 0, 40, 1, { def: 0 }), color(t, 'stroke', 'Color borde'), color(t, 'bg', 'Color fondo')));
  }
  if (visual) {
    const fitBtn = h('button', { textContent: 'Ajustar', onclick: () => { snap(); setP(c, 'scale', 1); setP(c, 'x', 0); setP(c, 'y', 0); setP(c, 'rot', 0); renderInspector(); invalidate(); } });
    const fillBtn = h('button', { textContent: 'Rellenar', onclick: () => {
      const gm = geom(c); if (!gm) return;
      snap(); setP(c, 'scale', Math.max(W / (gm.bw * (1 - c.cl - c.cr)), H / (gm.bh * (1 - c.ct - c.cb))) / gm.fit); setP(c, 'x', 0); setP(c, 'y', 0); renderInspector(); invalidate();
    } });
    box.append(sec('Transformar',
      slider(c, 'x', 'Posición X', -W, W, 1, { kf: true }), slider(c, 'y', 'Posición Y', -H, H, 1, { kf: true }),
      slider(c, 'scale', 'Escala %', 5, 400, 1, { mul: 100, kf: true }), slider(c, 'rot', 'Rotación °', -180, 180, 1, { kf: true }),
      slider(c, 'opacity', 'Opacidad %', 0, 100, 1, { mul: 100, kf: true }),
      h('div', { class: 'checks' }, check(c, 'flipH', 'Voltear horizontal'), check(c, 'flipV', 'Voltear vertical')),
      h('div', { class: 'checks' }, fitBtn, fillBtn)));
    const s0 = P(c, 'scale'), ends = (a, b) => [{ t: 0, v: a }, { t: c.dur, v: b }];
    box.append(sec('Animación',
      h('p', { class: 'hint', textContent: 'Pulsa ◆ junto a un control para fijar su valor en el cursor. Muévete a otro momento y cámbialo: el resto se anima solo.' }),
      pick(c, 'kfEase', 'Ritmo', [['smooth', 'Suave'], ['linear', 'Constante'], ['hold', 'A saltos']]),
      h('div', { class: 'checks' },
        h('button', { textContent: 'Acercar lento', onclick: () => animate(c, { scale: ends(s0, s0 * 1.18) }, 'linear') }),
        h('button', { textContent: 'Alejar lento', onclick: () => animate(c, { scale: ends(s0 * 1.18, s0) }, 'linear') }),
        h('button', { textContent: 'Quitar animación', onclick: () => {
          if (!c.kf) return;
          snap(); KF.KEYS.forEach((k) => { c[k] = P(c, k); }); delete c.kf; renderTimeline(); renderInspector(); invalidate();
        } }))));
  }
  if (c.kind === 'video' || c.kind === 'image') {
    box.append(sec('Recorte',
      slider(c, 'cl', 'Izquierda %', 0, 45, 1, { mul: 100 }), slider(c, 'cr', 'Derecha %', 0, 45, 1, { mul: 100 }),
      slider(c, 'ct', 'Arriba %', 0, 45, 1, { mul: 100 }), slider(c, 'cb', 'Abajo %', 0, 45, 1, { mul: 100 })));
  }
  if (c.kind === 'video' || c.kind === 'image') {
    const dropper = h('button', { textContent: 'Tomar color de la imagen', onclick: async () => {
      S.picking = true; render();
      try { const r = await new EyeDropper().open(); snap(); c.keyColor = r.sRGBHex; c.keyOn = true; } catch (e) { /* cancelado con Esc */ }
      S.picking = false; renderInspector(); invalidate();
    } });
    box.append(sec('Croma (fondo verde)', h('div', { class: 'checks' }, check(c, 'keyOn', 'Quitar el fondo', renderInspector)),
      ...(c.keyOn ? [color(c, 'keyColor', 'Color'), h('div', { class: 'checks' }, dropper),
        slider(c, 'keySim', 'Alcance %', 1, 60, 1, { mul: 100 }), slider(c, 'keyBlend', 'Suavidad %', 0, 50, 1, { mul: 100 }),
        slider(c, 'keySpill', 'Reflejo %', 0, 100, 1, { mul: 100 })] : [])));
  }
  if (c.kind === 'video' || c.kind === 'audio') {
    if (m) box.append(toolsSection(c, m));
    const span = c.dur * c.speed;
    const next = Math.min(Infinity, ...S.p.clips.filter((q) => q.trackId === c.trackId && q.start >= c.start + c.dur - 1e-4).map((q) => q.start));
    box.append(sec('Velocidad', slider(c, 'speed', 'Velocidad %', 10, 800, 5, { mul: 100, timeline: true,
      set: (v) => { const r = c.speed / v; c.speed = v; c.dur = Math.min(span / v, next - c.start); c.kf = KF.remap(c.kf, (t) => t * r); } })));
  }
  if (visual) {
    box.append(sec('Color',
      slider(c, 'bright', 'Brillo %', 0, 200, 1, { mul: 100 }), slider(c, 'contrast', 'Contraste %', 0, 200, 1, { mul: 100 }),
      slider(c, 'sat', 'Saturación %', 0, 200, 1, { mul: 100 }), slider(c, 'hue', 'Tono °', -180, 180, 1),
      slider(c, 'sepia', 'Sepia %', 0, 100, 1, { mul: 100 }), slider(c, 'invert', 'Negativo %', 0, 100, 1, { mul: 100 }),
      slider(c, 'blur', 'Desenfoque', 0, 40, 0.5), slider(c, 'vignette', 'Viñeta %', 0, 100, 1, { mul: 100 }),
      h('div', { class: 'checks' }, h('button', { textContent: 'Restablecer color', onclick: () => { snap(); [...COLOR_KEYS, ...CQCOLOR.KEYS, 'sharp'].forEach((k) => { c[k] = DEF[k]; }); renderInspector(); invalidate(); } }))));
    box.append(...colorSections(c), maskSection(c));
    box.append(sec('Transiciones',
      pick(c, 'tin', 'Entrada', TRANS, renderTimeline), slider(c, 'tinD', 'Duración s', 0.1, 3, 0.05, { timeline: true }),
      pick(c, 'tout', 'Salida', TRANS, renderTimeline), slider(c, 'toutD', 'Duración s', 0.1, 3, 0.05, { timeline: true })));
  }
  if (c.kind === 'audio' || (c.kind === 'video' && m && m.hasAudio)) {
    box.append(sec('Audio',
      slider(c, 'volume', 'Volumen %', 0, 200, 1, { mul: 100, kf: true }), slider(c, 'pan', 'Balance', -100, 100, 1, { mul: 100 }),
      slider(c, 'fadeIn', 'Entrada s', 0, 5, 0.1), slider(c, 'fadeOut', 'Salida s', 0, 5, 0.1),
      slider(c, 'bass', 'Graves dB', -20, 20, 1), slider(c, 'treble', 'Agudos dB', -20, 20, 1),
      slider(c, 'comp', 'Nivelar voz %', 0, 100, 1, { mul: 100 }), slider(c, 'echo', 'Eco %', 0, 100, 1, { mul: 100 }),
      slider(c, 'denoise', 'Quitar ruido %', 0, 100, 1, { mul: 100 }),
      h('p', { class: 'hint', textContent: 'Quitar ruido se escucha en el video exportado, no en la vista previa.' })));
  }
}

function refresh() { renderTimeline(); renderInspector(); renderBin(); $('#projName').value = S.p.name; invalidate(); }

/* ---------- Proyecto ---------- */
async function saveProject(as) {
  const file = await api.invoke('project-save', { file: as ? null : S.file, name: S.p.name, data: JSON.stringify({ app: 'claqueta', version: 1, project: S.p }, null, 1) });
  if (!file) return false;
  S.file = file; setDirty(false); api.invoke('autosave', null); toast('Proyecto guardado.');
  return true;
}
function loadProject(r) {
  let data;
  try { data = JSON.parse(r.data); } catch (e) { data = null; }
  if (!data || data.app !== 'claqueta' || !data.project) return toast('Ese archivo no es un proyecto de Claqueta.');
  if (S.playing) pause();
  api.invoke('autosave', null);
  S.p = data.project; S.p.media.forEach((m) => { delete m.proxy; delete m.proxying; }); S.multi.clear();
  S.p.clips.forEach((c) => { for (const k in DEF) if (c[k] === undefined) c[k] = DEF[k]; });
  S.file = r.file; S.sel = null; S.time = 0; S.undo = []; S.redo = [];
  els.forEach((e) => e.pause()); els.clear(); imgs.clear(); textCache.clear();
  fitCanvas(); refresh(); setDirty(false); checkMedia();
}
const confirmLose = () => !S.dirty || window.confirm('Hay cambios sin guardar. ¿Continuar y descartarlos?');

/* ---------- Exportar ---------- */
const even = (v) => Math.max(2, Math.round(v / 2) * 2);
async function runExport(out, o) {
  const p = S.p, short = Math.min(p.width, p.height), k = o.res ? o.res / short : 1;
  const texts = {}, full = document.createElement('canvas'), fg = full.getContext('2d');
  full.width = p.width; full.height = p.height;
  const savePng = (id, cnv) => api.invoke('save-text', { id, dataUrl: cnv.toDataURL('image/png') });
  if (p.clips.some((c) => c.sub)) texts.blank = { path: await savePng('vacio', full) };
  for (const c of p.clips) {
    if (c.kind !== 'text') continue;
    if (c.sub && !c.kf && c.tin === 'none' && c.tout === 'none') {
      fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, full.width, full.height);
      drawClip(c, c.start, 1, fg, false);
      texts[c.id] = { path: await savePng(c.id, full), full: true };
      continue;
    }
    const t = textCanvas(c);
    texts[c.id] = { path: await api.invoke('save-text', { id: c.id, dataUrl: t.toDataURL('image/png') }), w: t.width, h: t.height };
  }
  const skip = {}; for (const id in texts) if (texts[id].full) skip[id] = true;
  const extra = await exportExtras(skip);
  return api.invoke('export', { project: p, texts, extra, opts: { ...o, out, width: even(p.width * k), height: even(p.height * k), fps: o.fps || p.fps } });
}
/* ---------- Eventos ---------- */
$('#btnImport').onclick = async () => importPaths(await api.invoke('pick-media'));
$('#btnPlay').onclick = () => (S.playing ? pause() : play());
$('#btnStart').onclick = () => seek(0);
$('#btnEnd').onclick = () => seek(total());
$('#btnBack').onclick = () => seek(S.time - 1 / S.p.fps);
$('#btnFwd').onclick = () => seek(S.time + 1 / S.p.fps);
$('#btnSplit').onclick = splitAtPlayhead;
$('#btnDel').onclick = () => deleteSel(false);
$('#btnRipple').onclick = () => deleteSel(true);
$('#btnDup').onclick = () => { const c = clipById(S.sel); if (c) pasteClip(c, c.start + c.dur); };
$('#btnAddV').onclick = () => addTrack('video');
$('#btnAddA').onclick = () => addTrack('audio');
$('#btnUndo').onclick = undo; $('#btnRedo').onclick = redo;
$('#btnSave').onclick = () => saveProject(false);
$('#btnOpen').onclick = async () => { if (!confirmLose()) return; const r = await api.invoke('project-open', null); if (r) loadProject(r); };
$('#btnNew').onclick = () => {
  if (!confirmLose()) return;
  if (S.playing) pause();
  S.p = newProject(); S.file = null; S.sel = null; S.multi.clear(); S.time = 0; S.undo = []; S.redo = [];
  els.forEach((e) => e.pause()); els.clear(); fitCanvas(); refresh(); setDirty(false);
};
$('#btnKeys').onclick = () => $('#keysDlg').showModal();
$('#keysClose').onclick = () => $('#keysDlg').close();
$('#zoom').oninput = (e) => setZoom(Number(e.target.value));
$('#projName').onchange = (e) => { snap(); S.p.name = e.target.value.trim() || 'Proyecto sin título'; setDirty(true); };
$('#tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  document.querySelectorAll('#tabs button').forEach((n) => n.classList.toggle('on', n === b));
  ['media', 'text', 'looks', 'subs'].forEach((t) => $('#tab-' + t).classList.toggle('hidden', t !== b.dataset.tab));
});
TEXTS.forEach((t) => $('#textPresets').append(h('button', { class: 'preset', onclick: () => addText(t) }, h('b', { textContent: t[0] }), h('small', { textContent: t[1] }))));
LOOKS.forEach(([name, vals]) => $('#lookPresets').append(h('button', { class: 'preset', textContent: name, onclick: () => {
  const c = clipById(S.sel);
  if (!c || c.kind === 'audio') return toast('Selecciona primero un clip de video, imagen o texto.');
  snap(); COLOR_KEYS.forEach((k) => { c[k] = vals[k] !== undefined ? vals[k] : DEF[k]; }); renderInspector(); invalidate();
} })));

window.addEventListener('keydown', (e) => {
  const tag = (e.target.tagName || '').toLowerCase();
  if (document.querySelector('dialog[open]')) return;
  const typing = tag === 'textarea' || tag === 'select' || (tag === 'input' && !['range', 'checkbox', 'color'].includes(e.target.type));
  const ctrl = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (ctrl && k === 's') { e.preventDefault(); saveProject(e.shiftKey); return; }
  if (typing) return;
  if (ctrl && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (ctrl && k === 'y') { e.preventDefault(); redo(); }
  else if (ctrl && k === 'o') { e.preventDefault(); $('#btnOpen').click(); }
  else if (ctrl && k === 'd') { e.preventDefault(); $('#btnDup').click(); }
  else if (ctrl && k === 'c') { const c = clipById(S.sel); if (c) { S.clip = JSON.parse(JSON.stringify(c)); toast('Clip copiado.'); } }
  else if (ctrl && k === 'v') { pasteClip(S.clip, S.time); }
  else if (ctrl && k === 'a') { e.preventDefault(); selectAll(); }
  else if (ctrl && k === 'arrowleft') { e.preventDefault(); jumpMarker(-1); }
  else if (ctrl && k === 'arrowright') { e.preventDefault(); jumpMarker(1); }
  else if (ctrl) return;
  else if (k === 'm') addMarker();
  else if (k === 'i') setRange('a');
  else if (k === 'o') setRange('b');
  else if (k === 'l') play(S.playing && S.rate > 0 ? Math.min(8, S.rate * 2) : 1);
  else if (k === 'j') play(S.playing && S.rate < 0 ? Math.max(-8, S.rate * 2) : -1);
  else if (k === 'k') pause();
  else if (k === ' ') { e.preventDefault(); S.playing ? pause() : play(); }
  else if (k === 's') splitAtPlayhead();
  else if (k === 'delete' || k === 'backspace') deleteSel(e.shiftKey);
  else if (k === 'arrowleft') { e.preventDefault(); seek(S.time - (e.shiftKey ? 1 : 1 / S.p.fps)); }
  else if (k === 'arrowright') { e.preventDefault(); seek(S.time + (e.shiftKey ? 1 : 1 / S.p.fps)); }
  else if (k === 'home') seek(0);
  else if (k === 'end') seek(total());
  else if (k === 'escape') { api.invoke('derive-cancel'); select(null); }
});
window.addEventListener('resize', () => { fitCanvas(); renderTimeline(); });

/* ---------- Inicio ---------- */
S.p = newProject();
fitCanvas(); refresh(); setDirty(false);
api.invoke('initial-file').then(async (f) => { if (f) { const r = await api.invoke('project-open', f); if (r) loadProject(r); return; }
  // copia automática de una sesión que se cerró mal
  const a = await api.invoke('autosave-read');
  if (a && window.confirm(`Claqueta se cerró sin guardar "${a.name}". ¿Recuperarlo?`)) { loadProject({ file: a.file, data: a.data }); setDirty(true); } else if (a) api.invoke('autosave', null);
});
setInterval(() => { if (S.dirty) api.invoke('autosave', { name: S.p.name, file: S.file, data: JSON.stringify({ app: 'claqueta', version: 1, project: S.p }) }); }, 30000);
window.__cq = { S, KF, render, cv, animate, splitAtPlayhead, importPaths, addClip, addText, runExport, seek, select, clipById, refresh, TEXTS };
