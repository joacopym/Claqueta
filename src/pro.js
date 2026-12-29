'use strict';
/* Herramientas avanzadas: color, máscaras, medidores, marcadores, cruces, grupos y videos derivados. Usa las funciones de app.js. */

/* ---------- Tablas de color y LUTs ---------- */
const cubes = new Map(), lutCache = new Map();   // ruta → LUT leída (null = no se pudo) · clip → tabla lista
function loadCube(file) {
  if (cubes.has(file)) return Promise.resolve(cubes.get(file));
  return api.invoke('lut-read', file).then((t) => CQCOLOR.parseCube(t)).catch(() => { toast(`No se pudo leer la LUT ${file.split(/[\\/]/).pop()}.`); return null; })
    .then((q) => { cubes.set(file, q); invalidate(); return q; });
}
function gradeLut(c) {
  if (!CQCOLOR.active(c)) return null;
  const cube = c.lut ? cubes.get(c.lut) : null;
  if (c.lut && cube === undefined) loadCube(c.lut);
  const key = CQCOLOR.key(c) + !!cube, hit = lutCache.get(c.id);
  if (hit && hit.key === key) return hit.t;
  const t = CQCOLOR.build(c, cube); lutCache.set(c.id, { key, t });
  return t;
}
const BLEND_CSS = { screen: 'screen', multiply: 'multiply', overlay: 'overlay', add: 'lighter', darken: 'darken', lighten: 'lighten', difference: 'difference', 'hard-light': 'hard-light' };

/* ---------- Máscaras ---------- */
function drawMask(g, w, h2, c) {
  const x = w * (0.5 + c.mkx), y = h2 * (0.5 + c.mky), rw = (w * c.mkw) / 2, rh = (h2 * c.mkh) / 2;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.clearRect(0, 0, w, h2);
  g.fillStyle = '#fff';
  if (c.mkinv) { g.fillRect(0, 0, w, h2); g.globalCompositeOperation = 'destination-out'; }
  const blur = c.mkf * Math.min(w, h2) * 0.25;
  if (blur > 0.2) g.filter = `blur(${blur}px)`;
  g.beginPath(); if (c.mask === 'ellipse') g.ellipse(x, y, rw, rh, 0, 0, Math.PI * 2); else g.rect(x - rw, y - rh, rw * 2, rh * 2);
  g.fill(); g.filter = 'none'; g.globalCompositeOperation = 'source-over';
}
const mkA = document.createElement('canvas'), mkB = document.createElement('canvas');
/** Recorta la imagen del clip con su máscara antes de dibujarla. */
function maskGeom(gm, c) {
  const k = Math.min(1, 1920 / gm.sw), w = Math.max(1, Math.round(gm.sw * k)), hh = Math.max(1, Math.round(gm.sh * k));
  if (mkA.width !== w || mkA.height !== hh) { mkA.width = mkB.width = w; mkA.height = mkB.height = hh; }
  drawMask(mkB.getContext('2d'), w, hh, c);
  const g = mkA.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(gm.src, gm.sx, gm.sy, gm.sw, gm.sh, 0, 0, w, hh);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(mkB, 0, 0); g.globalCompositeOperation = 'source-over';
  gm.src = mkA; gm.sx = gm.sy = 0; gm.sw = w; gm.sh = hh;
}
/** Tablas de color y máscaras como archivos para FFmpeg. skip = clips ya dibujados completos. */
async function exportExtras(skip) {
  const luts = {}, masks = {};
  for (const c of S.p.clips) {
    if (c.kind === 'audio' || skip[c.id]) continue;
    if (c.lut) await loadCube(c.lut);
    const t = gradeLut(c); if (t) luts[c.id] = await api.invoke('save-asset', { id: c.id, ext: 'cube', data: CQCOLOR.toCube(t) });
    if (c.mask !== 'none') {
      const m = mediaOf(c), t2 = c.kind === 'text' ? textCanvas(c) : m; if (!t2) continue;
      const q = document.createElement('canvas'), g = q.getContext('2d');
      q.width = 1280; q.height = Math.max(2, Math.round((1280 * t2.height * (1 - c.ct - c.cb)) / (t2.width * (1 - c.cl - c.cr))));
      drawMask(g, q.width, q.height, c); g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#000'; g.fillRect(0, 0, q.width, q.height);
      masks[c.id] = await api.invoke('save-asset', { id: c.id, ext: 'png', data: q.toDataURL('image/png') });
    }
  }
  return { luts, masks };
}

/* ---------- Controles de color ---------- */
function wheelCtl(c, id, label) {
  const [kx, ky, kl] = ['x', 'y', 'l'].map((q) => 'w' + id + q), D = 76, R = D / 2 - 5;
  const q = h('canvas', { width: D * 2, height: D * 2, class: 'wheel', title: 'Arrastra hacia un color. Doble clic: neutro', 'aria-label': label });
  const draw = () => {
    const g = q.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, D, D);
    const gr = g.createConicGradient(0, D / 2, D / 2); for (let i = 0; i <= 12; i++) gr.addColorStop(i / 12, `hsl(${i * 30} 75% 55%)`);
    g.lineWidth = 5; g.strokeStyle = gr; g.beginPath(); g.arc(D / 2, D / 2, R + 1, 0, 7); g.stroke();
    g.fillStyle = '#12141a'; g.beginPath(); g.arc(D / 2, D / 2, R - 2, 0, 7); g.fill();
    g.strokeStyle = '#333946'; g.lineWidth = 1; g.beginPath(); g.moveTo(D / 2 - R, D / 2); g.lineTo(D / 2 + R, D / 2); g.moveTo(D / 2, D / 2 - R); g.lineTo(D / 2, D / 2 + R); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(D / 2 + c[kx] * (R - 6), D / 2 + c[ky] * (R - 6), 4.5, 0, 7); g.fill();
  };
  q.addEventListener('pointerdown', (e) => {
    q.setPointerCapture(e.pointerId); begin(); const b = q.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY, ox = c[kx], oy = c[ky];
    const mv = (ev) => { let x = ox + (ev.clientX - x0) / (b.width / 2), y = oy + (ev.clientY - y0) / (b.height / 2); const r = Math.hypot(x, y); if (r > 1) { x /= r; y /= r; } c[kx] = x; c[ky] = y; draw(); invalidate(); };
    const up = () => { q.removeEventListener('pointermove', mv); q.removeEventListener('pointerup', up); end(); };
    q.addEventListener('pointermove', mv); q.addEventListener('pointerup', up);
  });
  q.addEventListener('dblclick', () => { snap(); c[kx] = c[ky] = c[kl] = 0; lum.value = 0; draw(); invalidate(); });
  const lum = h('input', { type: 'range', min: -1, max: 1, step: 0.01, value: c[kl], 'aria-label': 'Luz de ' + label });
  lum.addEventListener('input', () => { begin(); c[kl] = Number(lum.value); invalidate(); }); lum.addEventListener('change', end);
  draw();
  return h('div', { class: 'wh' }, h('span', { textContent: label }), q, lum);
}
let curveCh = 'm';
function curveCtl(c) {
  const W = 260, H = 150, q = h('canvas', { width: W * 2, height: H * 2, class: 'curve', title: 'Clic: agregar punto · Arrastrar: mover · Doble clic: quitar' });
  const cols = { m: '#e8eaf0', r: '#ff6b6b', g: '#5fd38a', b: '#6ea8ff' }, base = () => [[0, 0], [1, 1]];
  const get = () => (c.curves && c.curves[curveCh]) || base();
  const put = (pts) => { const n = { ...(c.curves || {}) }; if (pts.length === 2 && pts[0][0] === 0 && pts[0][1] === 0 && pts[1][0] === 1 && pts[1][1] === 1) delete n[curveCh]; else n[curveCh] = pts; c.curves = Object.keys(n).length ? n : null; };
  const draw = () => {
    const g = q.getContext('2d'), pts = get(), t = CQCOLOR.curveTable(pts); g.setTransform(2, 0, 0, 2, 0, 0); g.fillStyle = '#12141a'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#2b303a'; g.lineWidth = 1; g.beginPath(); for (let i = 1; i < 4; i++) { g.moveTo((W * i) / 4, 0); g.lineTo((W * i) / 4, H); g.moveTo(0, (H * i) / 4); g.lineTo(W, (H * i) / 4); } g.stroke();
    g.strokeStyle = cols[curveCh]; g.lineWidth = 2; g.beginPath(); for (let x = 0; x <= W; x++) g.lineTo(x, H - t[Math.round((x / W) * 1023)] * H); g.stroke();
    g.fillStyle = '#ffd166'; for (const p of pts) { g.beginPath(); g.arc(p[0] * W, H - p[1] * H, 4, 0, 7); g.fill(); }
  };
  const near = (e) => { const b = q.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = 1 - (e.clientY - b.top) / b.height; return { x, y, i: get().findIndex((p) => Math.hypot((p[0] - x) * W, (p[1] - y) * H) < 10) }; };
  q.addEventListener('pointerdown', (e) => {
    const s = near(e); let pts = get().map((p) => [...p]), i = s.i; begin();
    if (i < 0) { pts.push([s.x, s.y]); pts.sort((a, b) => a[0] - b[0]); i = pts.findIndex((p) => p[0] === s.x); put(pts); draw(); invalidate(); }
    q.setPointerCapture(e.pointerId);
    const mv = (ev) => { const n = near(ev); pts = pts.map((p) => [...p]); pts[i] = [i === 0 || i === pts.length - 1 ? pts[i][0] : clamp(n.x, pts[i - 1][0] + 0.01, pts[i + 1][0] - 0.01), clamp(n.y, 0, 1)]; put(pts); draw(); invalidate(); };
    const up = () => { q.removeEventListener('pointermove', mv); q.removeEventListener('pointerup', up); end(); };
    q.addEventListener('pointermove', mv); q.addEventListener('pointerup', up);
  });
  q.addEventListener('dblclick', (e) => { const s = near(e), pts = get(); if (s.i > 0 && s.i < pts.length - 1) { snap(); put(pts.filter((_p, i) => i !== s.i)); draw(); invalidate(); } });
  const tabs = h('div', { class: 'checks' }, [['m', 'Todo'], ['r', 'Rojo'], ['g', 'Verde'], ['b', 'Azul']].map(([k, n]) => h('button', { textContent: n, class: k === curveCh ? 'on' : '', onclick: (e) => {
    curveCh = k; tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target)); draw();
  } })), h('button', { textContent: 'Restablecer', onclick: () => { snap(); c.curves = null; draw(); invalidate(); } }));
  draw();
  return h('div', {}, tabs, q);
}
function colorSections(c) {
  const lutName = c.lut ? c.lut.split(/[\\/]/).pop() : 'Ninguna';
  return [
    sec('Luz y balance', slider(c, 'expo', 'Exposición', -3, 3, 0.05), slider(c, 'temp', 'Temperatura', -100, 100, 1, { mul: 100 }), slider(c, 'tint', 'Matiz', -100, 100, 1, { mul: 100 }),
      slider(c, 'shad', 'Sombras', -100, 100, 1, { mul: 100 }), slider(c, 'high', 'Luces', -100, 100, 1, { mul: 100 }), slider(c, 'sharp', 'Enfoque %', 0, 100, 1, { mul: 100 })),
    sec('Ruedas de color', h('div', { class: 'wheels' }, wheelCtl(c, 's', 'Sombras'), wheelCtl(c, 'm', 'Medios'), wheelCtl(c, 'h', 'Luces'))),
    sec('Curvas', curveCtl(c)),
    sec('LUT (.cube)', h('p', { class: 'hint', textContent: lutName }), h('div', { class: 'checks' },
      h('button', { textContent: 'Importar…', onclick: async () => {
        const f = await api.invoke('lut-open'); if (!f || !(await loadCube(f))) return;
        snap(); c.lut = f; renderInspector(); invalidate();
      } }), c.lut ? h('button', { textContent: 'Quitar', onclick: () => { snap(); c.lut = null; renderInspector(); invalidate(); } }) : null),
    ...(c.lut ? [slider(c, 'lutAmt', 'Intensidad %', 0, 100, 1, { mul: 100 })] : [])),
  ];
}
const maskSection = (c) => sec('Máscara y fusión',
  pick(c, 'blend', 'Fusión', [['normal', 'Normal'], ['screen', 'Trama (aclara)'], ['multiply', 'Multiplicar'], ['overlay', 'Superponer'], ['add', 'Sumar luz'], ['hard-light', 'Luz fuerte'], ['lighten', 'Aclarar'], ['darken', 'Oscurecer'], ['difference', 'Diferencia']]),
  pick(c, 'mask', 'Máscara', [['none', 'Ninguna'], ['rect', 'Rectángulo'], ['ellipse', 'Elipse']], renderInspector),
  ...(c.mask === 'none' ? [] : [slider(c, 'mkx', 'Centro X %', -50, 50, 1, { mul: 100 }), slider(c, 'mky', 'Centro Y %', -50, 50, 1, { mul: 100 }), slider(c, 'mkw', 'Ancho %', 1, 150, 1, { mul: 100 }), slider(c, 'mkh', 'Alto %', 1, 150, 1, { mul: 100 }),
    slider(c, 'mkf', 'Borde suave %', 0, 100, 1, { mul: 100 }), h('div', { class: 'checks' }, check(c, 'mkinv', 'Invertir'))]));

/* ---------- Herramientas del clip ---------- */
let deriving = false;
api.onDerive((d) => { if (deriving) toast(`${deriving} ${Math.round(d.pct * 100)} % · Esc para cancelar`, 60000); });
async function derive(c, op, label) {
  if (deriving) return toast('Espera a que termine el proceso actual.');
  const m = mediaOf(c), span = c.dur * c.speed; deriving = label; toast(label + '…', 60000);
  const r = await api.invoke('derive', { op, m, from: op === 'cuadro' ? c.in + (S.time - c.start) * c.speed : c.in, dur: span });
  deriving = false;
  if (!r.ok) { toast(r.cancelled ? 'Cancelado.' : 'No se pudo completar: ' + String(r.log).slice(-160), 6000); return null; }
  let q = S.p.media.find((x) => x.path === r.media.path);
  if (!q) { q = { id: uid(), ...r.media, name: op === 'cuadro' ? `Cuadro de ${m.name}` : `${m.name} (${op})` }; }
  toast('Listo.');
  return q;
}
async function swapDerived(c, op, label) {
  if (S.playing) pause();
  const q = await derive(c, op, label); if (!q || !clipById(c.id)) return false;
  snap(); c = clipById(c.id); if (!S.p.media.some((x) => x.id === q.id)) S.p.media.push(q);
  c.mediaId = q.id; c.in = 0; c.dur = Math.min(c.dur, q.duration / c.speed);
  const e = els.get(c.id); if (e) { e.pause(); els.delete(c.id); }
  refresh(); return true;
}
async function freezeFrame(c, secs = 2) {
  const t = S.time; if (!(t > c.start + 0.03 && t < c.start + c.dur - 0.03)) return toast('Pon el cursor dentro del clip.');
  if (S.playing) pause();
  const q = await derive(c, 'cuadro', 'Congelando el cuadro'); if (!q || !clipById(c.id)) return null;
  S.time = t; select(c.id); splitAtPlayhead();   // splitAtPlayhead guarda el estado para deshacer
  if (!S.p.media.some((x) => x.id === q.id)) S.p.media.push(q);
  S.p.clips.forEach((o) => { if (o.trackId === c.trackId && o.start >= t - 1e-4) o.start += secs; });
  const f = { ...JSON.parse(JSON.stringify(c)), id: uid(), kind: 'image', mediaId: q.id, name: 'Cuadro congelado', start: t, in: 0, dur: secs, speed: 1, tin: 'none', tout: 'none', kf: undefined };
  KF.KEYS.forEach((k) => { f[k] = KF.value(c, k, c.dur); });
  S.p.clips.push(f); S.sel = f.id; S.multi = new Set([f.id]); refresh();
  return f;
}
function detachAudio(c) {
  snap();
  const tr = S.p.tracks.find((t) => t.kind === 'audio' && !t.lock && findFree(t.id, c.start, c.dur) === c.start) || (() => { const t = { id: uid(), kind: 'audio', name: `Audio ${S.p.tracks.filter((q) => q.kind === 'audio').length + 1}`, muted: false }; S.p.tracks.push(t); return t; })();
  const a = { ...JSON.parse(JSON.stringify(c)), id: uid(), kind: 'audio', trackId: tr.id, tin: 'none', tout: 'none' };
  if (a.kf) a.kf = a.kf.volume ? { volume: a.kf.volume } : undefined;
  c.volume = 0; if (c.kf) delete c.kf.volume;
  S.p.clips.push(a); refresh();
  return a;
}
function matchProject(m) {
  snap(); S.p.width = even(m.width); S.p.height = even(m.height);
  if (m.fps) S.p.fps = CQFMT.FPS.reduce((a, b) => (Math.abs(b - m.fps) < Math.abs(a - m.fps) ? b : a));
  fitCanvas(); refresh(); toast(`Proyecto en ${S.p.width}×${S.p.height} · ${S.p.fps} fps`);
}
function toolsSection(c, m) {
  const b = (t, title, fn) => h('button', { textContent: t, title, onclick: fn }), k = [];
  if (c.kind === 'video') {
    k.push(b('Estabilizar', 'Reduce el temblor de la cámara (acerca un poco la imagen)', () => swapDerived(c, 'estabilizar', 'Estabilizando')),
      b('Al revés', 'Reproduce el trozo de atrás hacia adelante', () => swapDerived(c, 'reversa', 'Dando vuelta el video')),
      b('Congelar cuadro', 'Inserta 2 s de imagen fija en el cursor', () => freezeFrame(c)),
      b('Usar su formato', 'El proyecto toma el tamaño y los fps de este video', () => matchProject(m)));
    if (m.hasAudio) k.push(b('Separar audio', 'Pasa el sonido a una pista de audio', () => detachAudio(c)));
  }
  const kids = [h('div', { class: 'checks' }, k)];
  if (c.kind === 'video') kids.push(pick(c, 'smooth', 'Fluidez', [['none', 'Normal'], ['blend', 'Mezclar cuadros'], ['mci', 'Movimiento calculado (lento)']]),
    h('p', { class: 'hint', textContent: `Original: ${m.width}×${m.height} · ${m.fps || '?'} fps · ${m.vcodec || ''}. La fluidez inventa cuadros en cámara lenta o al exportar a más fps, y se ve en el video exportado.` }));
  if (m.audios && m.audios.length > 1) {
    const s = h('select', { 'aria-label': 'Pista de audio del archivo' }, m.audios.map((a, i) => h('option', { value: i, textContent: `${i + 1}. ${a.label}` }))); s.value = m.ai || 0;
    s.addEventListener('change', () => { snap(); m.ai = Number(s.value); S.p.clips.filter((q) => q.mediaId === m.id).forEach((q) => { const e = els.get(q.id); if (e) { e.pause(); els.delete(q.id); } }); invalidate(); });
    kids.push(h('div', { class: 'row two' }, h('span', { textContent: 'Audio' }), s));
  }
  return sec('Herramientas', ...kids);
}

/* ---------- Cruce automático entre clips ---------- */
/** Recalcula los fundidos cruzados de una pista según cuánto se pisan los clips. */
function fixCross(trackId) {
  const a = S.p.clips.filter((c) => c.trackId === trackId).sort((p, q) => p.start - q.start);
  const inOf = new Map(), outOf = new Map();
  for (let i = 1; i < a.length; i++) { const o = a[i - 1].start + a[i - 1].dur - a[i].start; if (o > 0.02 && a[i].start + a[i].dur > a[i - 1].start + a[i - 1].dur) { inOf.set(a[i], o); outOf.set(a[i - 1], o); } }
  for (const c of a) {
    const i = inOf.get(c), o = outOf.get(c);
    if (i) { c.xin = true; if (c.tin === 'none' || c.tin === 'fade') c.tin = 'fade'; c.tinD = i; c.fadeIn = i; } else if (c.xin) { delete c.xin; c.tin = 'none'; c.tinD = DEF.tinD; c.fadeIn = 0; }
    if (o) { c.xout = true; c.fadeOut = o; } else if (c.xout) { delete c.xout; c.fadeOut = 0; }
  }
}
/** ¿Se puede dejar el clip pisando a sus vecinos? Solo si se cruza por las puntas. */
function canCross(c) {
  if (!$('#cross').checked) return false;
  const e = c.start + c.dur, hit = S.p.clips.filter((o) => o !== c && o.trackId === c.trackId && o.start < e - 1e-4 && o.start + o.dur > c.start + 1e-4);
  const L = hit.filter((o) => o.start < c.start && o.start + o.dur < e), R = hit.filter((o) => o.start > c.start && o.start + o.dur > e);
  if (!hit.length || L.length + R.length !== hit.length || L.length > 1 || R.length > 1) return false;
  const lo = L[0] ? L[0].start + L[0].dur - c.start : 0, ro = R[0] ? e - R[0].start : 0;
  return lo + ro < c.dur * 0.95 && (!L[0] || lo < L[0].dur * 0.95) && (!R[0] || ro < R[0].dur * 0.95);
}

/* ---------- Selección múltiple ---------- */
const locked = (c) => !!trackOf(c).lock;
const selClips = () => S.p.clips.filter((c) => S.multi.has(c.id));
function paintSel() { lanes.querySelectorAll('.clip').forEach((n) => n.classList.toggle('sel', S.multi.has(n.dataset.id))); }
function toggleSel(id) {
  if (S.multi.has(id)) S.multi.delete(id); else S.multi.add(id);
  S.sel = S.multi.has(id) ? id : [...S.multi].pop() || null; paintSel(); renderInspector(); invalidate();
}
function selectAll() { S.multi = new Set(S.p.clips.filter((c) => !locked(c)).map((c) => c.id)); S.sel = [...S.multi].pop() || null; paintSel(); renderInspector(); invalidate(); }
function groupDrag(e) {
  const cs = selClips().filter((c) => !locked(c)), o = cs.map((c) => c.start), x0 = e.clientX, min = Math.min(...o), ids = new Set(cs.map((c) => c.id)), pts = snapPoints(c0().id);
  function c0() { return cs[0]; }
  let moved = false;
  const mv = (ev) => {
    if (!moved) { if (Math.abs(ev.clientX - x0) < 3) return; snap(); moved = true; }
    let dt = Math.max(-min, (ev.clientX - x0) / S.pps); const s = snapEdge(min + dt, pts.filter((q) => !o.includes(q))); dt = s - min;
    cs.forEach((c, i) => { c.start = o[i] + dt; const n = lanes.querySelector(`[data-id="${c.id}"]`); if (n) n.style.left = c.start * S.pps + 'px'; }); invalidate();
  };
  const up = () => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); if (!moved) return;
    const bad = cs.some((c) => S.p.clips.some((q) => !ids.has(q.id) && q.trackId === c.trackId && c.start < q.start + q.dur - 1e-4 && c.start + c.dur > q.start + 1e-4));
    if (bad) { cs.forEach((c, i) => { c.start = o[i]; }); S.undo.pop(); toast('Ahí se pisarían con otros clips.'); }
    renderTimeline(); renderInspector(); invalidate();
  };
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
}

/* ---------- Marcadores y región ---------- */
function addMarker(t = S.time) {
  snap(); const a = S.p.markers = S.p.markers || [], i = a.findIndex((m) => Math.abs(m.t - t) < 0.5 / S.p.fps);
  if (i >= 0) a.splice(i, 1); else { a.push({ t, n: '' }); a.sort((p, q) => p.t - q.t); }
  drawRuler();
}
function jumpMarker(dir) {
  const pts = [0, ...(S.p.markers || []).map((m) => m.t), ...S.p.clips.flatMap((c) => [c.start, c.start + c.dur])].sort((a, b) => a - b);
  const q = dir > 0 ? pts.find((t) => t > S.time + 0.005) : pts.filter((t) => t < S.time - 0.005).pop(); if (q !== undefined) seek(q);
}
function setRange(side) {
  snap(); const r = S.p.range || { a: 0, b: total() };
  if (side === 'x') S.p.range = null;
  else { r[side] = S.time; if (r.b - r.a < 0.05) { if (side === 'a') r.b = Math.max(total(), r.a + 0.1); else r.a = 0; } S.p.range = { ...r }; }
  drawRuler();
}

/* ---------- Medidores ---------- */
const scCv = $('#scopes'), scSmall = document.createElement('canvas'); scSmall.width = 192; scSmall.height = 108;
const scG = scSmall.getContext('2d', { willReadFrequently: true });
let scLast = 0;
/** Forma de onda RGB a la izquierda, vectorscopio al centro, histograma a la derecha. */
function drawScopes(force) {
  if (scCv.classList.contains('hidden')) return;
  const now = performance.now(); if (!force && S.playing && now - scLast < 90) return; scLast = now;
  scG.drawImage(cv, 0, 0, 192, 108);
  const d = scG.getImageData(0, 0, 192, 108).data, g = scCv.getContext('2d'), im = g.createImageData(480, 130), o = im.data, hist = [0, 1, 2].map(() => new Uint32Array(128));
  for (let i = 3; i < o.length; i += 4) o[i] = 235;
  const plot = (x, y, r, gg, b) => { const q = (y * 480 + x) * 4; o[q] = Math.min(255, o[q] + r); o[q + 1] = Math.min(255, o[q + 1] + gg); o[q + 2] = Math.min(255, o[q + 2] + b); };
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const x = p % 192, c3 = [d[i], d[i + 1], d[i + 2]];
    for (let k = 0; k < 3; k++) { plot(k * 66 + Math.floor(x / 3), 127 - (c3[k] >> 1), k === 0 ? 50 : 8, k === 1 ? 50 : 8, k === 2 ? 60 : 8); hist[k][c3[k] >> 1]++; }
    const u = -0.1146 * c3[0] - 0.3854 * c3[1] + 0.5 * c3[2], v = 0.5 * c3[0] - 0.4542 * c3[1] - 0.0458 * c3[2];
    plot(270 + Math.round(u * 0.48), 65 - Math.round(v * 0.48), 30 + (c3[0] >> 3), 30 + (c3[1] >> 3), 30 + (c3[2] >> 3));
  }
  g.putImageData(im, 0, 0);
  g.strokeStyle = '#ffffff33'; g.beginPath(); g.arc(270, 65, 61, 0, 7); g.moveTo(209, 65); g.lineTo(331, 65); g.moveTo(270, 4); g.lineTo(270, 126); g.stroke();
  const top = Math.max(1, ...hist.map((q) => q.slice(1, 127).reduce((a, b) => Math.max(a, b), 0)));
  g.globalCompositeOperation = 'lighter';
  hist.forEach((q, k) => { g.fillStyle = ['#c33', '#3a3', '#46e'][k]; for (let i = 0; i < 128; i++) { const y = Math.min(122, (q[i] / top) * 120); g.fillRect(346 + i, 127 - y, 1, y); } });
  g.globalCompositeOperation = 'source-over';
}
const vu = $('#vu'), vuS = [0, 0], vuHold = [0, 0];
function drawVu() {
  const l = S.playing ? FX.levels() : [0, 0], g = vu.getContext('2d'), H = vu.height; g.clearRect(0, 0, vu.width, H);
  l.forEach((v, i) => {
    vuS[i] = Math.max(v, vuS[i] * 0.86); vuHold[i] = Math.max(v, vuHold[i] * 0.985);
    const y = (q) => clamp((20 * Math.log10(Math.max(q, 1e-4)) + 48) / 48, 0, 1) * H, gr = g.createLinearGradient(0, H, 0, 0);
    gr.addColorStop(0, '#2fbfa7'); gr.addColorStop(0.75, '#ffd166'); gr.addColorStop(0.95, '#ff4d4d');
    g.fillStyle = '#20242c'; g.fillRect(i * 8, 0, 6, H); g.fillStyle = gr; g.fillRect(i * 8, H - y(vuS[i]), 6, y(vuS[i])); g.fillStyle = '#fff'; g.fillRect(i * 8, H - y(vuHold[i]), 6, 2);
  });
  if (S.playing || vuHold[0] + vuHold[1] > 0.01) requestAnimationFrame(drawVu); else drawVu.on = false;
}
const startVu = () => { if (!drawVu.on) { drawVu.on = true; requestAnimationFrame(drawVu); } };

/** Cuadro actual al tamaño completo del proyecto. */
function fullFrame() {
  const q = document.createElement('canvas'), g = q.getContext('2d'); q.width = S.p.width; q.height = S.p.height;
  paint(g, 1, S.time, false); return q;
}

/* ---------- Abrir proyectos: archivos perdidos y proyectos de versiones anteriores ---------- */
async function checkMedia() {
  const p = S.p; let miss = await api.invoke('missing', [...p.media.map((m) => m.path), ...p.clips.map((c) => c.lut).filter(Boolean)]);
  if (miss.length && !S.control && window.confirm(`No se encuentran ${miss.length} archivo(s):\n${miss.slice(0, 6).map((q) => '· ' + q.split(/[\\/]/).pop()).join('\n')}\n\n¿Buscarlos en otra carpeta?`)) {
    const r = await api.invoke('relink', miss); if (S.p !== p) return;
    p.media.forEach((m) => { if (r[m.path]) { m.path = r[m.path]; delete m.audios; } }); p.clips.forEach((c) => { if (r[c.lut]) c.lut = r[c.lut]; });
    miss = miss.filter((q) => !r[q]); if (Object.keys(r).length) setDirty(true); toast(miss.length ? `Todavía faltan ${miss.length} archivos.` : 'Archivos encontrados.');
  }
  // datos que faltan (proyectos de versiones anteriores) o miniaturas que ya no están
  const gone = new Set(await api.invoke('missing', p.media.flatMap((m) => [m.thumb, m.wave, m.view]).filter(Boolean)));
  for (const m of p.media) if (((!m.audios && m.type !== 'image') || [m.thumb, m.wave, m.view].some((q) => gone.has(q))) && !miss.includes(m.path)) { try { Object.assign(m, await api.invoke('probe', m.path), { name: m.name, ai: m.ai || 0 }); } catch (e) { /* se queda como estaba */ } }
  if (S.p === p) { els.forEach((e) => e.pause()); els.clear(); imgs.clear(); refresh(); }
}

$('#btnMark').onclick = () => addMarker(); $('#btnIn').onclick = () => setRange('a'); $('#btnOut').onclick = () => setRange('b'); $('#btnNoRange').onclick = () => setRange('x');
$('#btnLoop').onclick = () => { S.loop = !S.loop; $('#btnLoop').classList.toggle('on', S.loop); };
$('#btnScopes').onclick = () => { scCv.classList.toggle('hidden'); $('#btnScopes').classList.toggle('on', !scCv.classList.contains('hidden')); drawScopes(true); };
$('#pq').onchange = () => { S.pq = Number($('#pq').value); fitCanvas(); };
$('#btnShot').onclick = async () => { if (await api.invoke('frame-save', { name: S.p.name.replace(/[\\/:*?"<>|]/g, ''), dataUrl: fullFrame().toDataURL('image/png') })) toast('Cuadro guardado.'); };
Object.assign(window.__cq, { cubes, gradeLut, derive, swapDerived, freezeFrame, detachAudio, fixCross, canCross, addMarker, setRange, selectAll, drawScopes, matchProject, fullFrame, checkMedia, loadCube });
