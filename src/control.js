'use strict';
/* Control local: las mismas funciones de la interfaz, para manejarlas desde tools\claqueta.js. Solo se puede llamar lo que está en API. */
const API = {};
(() => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const fail = (m) => { throw new Error(m); };
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const getClip = (id) => clipById(id && id.id ? id.id : id) || fail(`No existe el clip "${id}".`);
  const getMedia = (q) => { const k = q && q.id ? q.id : q; return S.p.media.find((m) => m.id === k || m.path === k || m.name === k) || fail(`No existe el medio "${k}". Impórtalo primero.`); };
  const LIMITS = { scale: [0.05, 8], opacity: [0, 1], speed: [0.1, 8], volume: [0, 2], pan: [-1, 1], cl: [0, 0.45], cr: [0, 0.45], ct: [0, 0.45], cb: [0, 0.45], tinD: [0.05, 10], toutD: [0.05, 10] };
  const ENUM = { tin: TRANS.map((t) => t[0]), tout: TRANS.map((t) => t[0]), kfEase: ['smooth', 'linear', 'hold'], smooth: ['none', 'blend', 'mci'], blend: ['normal', ...Object.keys(BLEND_CSS)], mask: ['none', 'rect', 'ellipse'] };

  const show = (c) => ({ id: c.id, tipo: c.kind, nombre: c.name, pista: trackOf(c).name, inicio: r3(c.start), dur: r3(c.dur), desde: r3(c.in), ...(c.kind === 'text' ? { texto: c.text.content } : {}), ...(c.kf ? { animado: Object.keys(c.kf) } : {}) });
  const showMedia = (m) => ({ id: m.id, nombre: m.name, tipo: m.type, dur: r3(m.duration), ancho: m.width, alto: m.height, fps: m.fps, audio: m.hasAudio });

  function checkProp(k, v, base, limits = LIMITS) {
    if (!(k in base)) fail(`Propiedad desconocida: "${k}". Usa "ayuda" para ver la lista.`);
    if (ENUM[k] && base === DEF && !ENUM[k].includes(v)) fail(`"${k}" acepta: ${ENUM[k].join(', ')}.`);
    const d = base[k];
    if (d !== null && typeof v !== typeof d) fail(`"${k}" debe ser de tipo ${typeof d}.`);
    if (typeof v === 'number') { if (!Number.isFinite(v)) fail(`"${k}" no es un número válido.`); const l = limits[k]; if (l && (v < l[0] || v > l[1])) fail(`"${k}" va de ${l[0]} a ${l[1]}.`); }
    if (typeof d === 'string' && /^#/.test(d) && !/^#[0-9a-f]{6}$/i.test(v)) fail(`"${k}" debe ser un color como #ff8800.`);
  }
  function track(name, kind) {
    if (!name) return null;
    let t = S.p.tracks.find((q) => q.id === name || q.name === name);
    if (t && t.kind !== kind) fail(`La pista "${name}" no es de ${kind === 'audio' ? 'audio' : 'video'}.`);
    if (!t) { t = { id: uid(), kind, name, hidden: false, muted: false }; if (kind === 'video') S.p.tracks.unshift(t); else S.p.tracks.push(t); }
    return t;
  }
  /** Valida todo antes de tocar el clip, así un error no lo deja a medias. */
  function apply(c, o) {
    const props = {}, text = {}, time = {};
    for (const [k, v] of Object.entries(o)) {
      if (['inicio', 'dur', 'desde'].includes(k)) { if (!(Number.isFinite(v) && v >= 0)) fail(`"${k}" debe ser un tiempo en segundos.`); time[k] = v; }
      else if (k === 'pista') time.pista = v;
      else if (k === 'nombre') props.name = String(v);
      else if (k === 'texto') { if (c.kind !== 'text') fail('Ese clip no es de texto.'); text.content = String(v); }
      else if (c.kind === 'text' && k in TEXT_DEF) { checkProp(k, v, TEXT_DEF, { size: [6, 1000], strokeW: [0, 100] }); text[k] = v; }
      else { checkProp(k, v, DEF); props[k] = v; }
    }
    const m = mediaOf(c), timed = c.kind === 'video' || c.kind === 'audio', sp = props.speed || c.speed, span = c.dur * c.speed, desde = time.desde === undefined ? c.in : time.desde;
    let dur = time.dur !== undefined ? time.dur : timed ? span / sp : c.dur;
    if (timed) { const left = (m.duration - desde) / sp; if (left < 0.05) fail(`"desde" pasa el final del archivo (${r3(m.duration)} s).`); if (time.dur > left + 0.05) fail(`El archivo solo alcanza para ${r3(left)} s desde ahí.`); dur = Math.min(dur, left); }
    if (dur < 0.04) fail('El clip quedaría demasiado corto.');
    const ratio = sp / c.speed, from = c.trackId, tr = time.pista ? track(time.pista, laneKind(c.kind)) : null;
    Object.assign(c, props); if (c.kind === 'text') Object.assign(c.text, text);
    if (ratio !== 1) c.kf = KF.remap(c.kf, (t) => t / ratio);
    c.in = desde; c.dur = dur; if (tr) c.trackId = tr.id;
    if (time.inicio !== undefined) c.start = time.inicio;
    if (!canCross(c)) c.start = findFree(c.trackId, c.start, c.dur, c.id);
    fixCross(from); if (from !== c.trackId) fixCross(c.trackId);
    if (time.inicio !== undefined && Math.abs(c.start - time.inicio) > 0.002) return `Ese lugar estaba ocupado: quedó en ${r3(c.start)} s.`;
    return null;
  }
  /** Cambia algo como un solo paso de deshacer; si falla, deja el proyecto igual. */
  function edit(fn) {
    const before = JSON.stringify(S.p), n = S.undo.length;
    try { const r = fn(); S.undo.length = n; S.undo.push(before); S.redo = []; setDirty(true); refresh(); return r; }
    catch (e) { S.p = JSON.parse(before); S.undo.length = n; refresh(); throw e; }
  }
  /** Lleva el cursor a t y espera a que el cuadro esté cargado de verdad. */
  async function settle(t) {
    if (S.playing) pause();
    seek(t); const end = performance.now() + 60000;
    for (const c of S.p.clips) if (c.lut && isActive(c, S.time)) await loadCube(c.lut);
    for (;;) {
      render(); await wait(60);
      const ok = S.p.clips.every((c) => {
        if (!isActive(c, S.time) || c.kind === 'text' || c.kind === 'audio' || trackOf(c).hidden) return true;
        const e = c.kind === 'image' ? imgs.get(c.mediaId) : els.get(c.id);
        return c.kind === 'image' ? e && e.complete && e.naturalWidth : e && e.readyState >= 2 && !e.seeking;
      });
      if (ok) { render(); return; }
      if (performance.now() > end) fail('La vista previa no terminó de cargar.');
    }
  }

  API.ayuda = () => ({
    metodos: Object.keys(API), tiempos: 'segundos', posicion: 'x, y en píxeles desde el centro; scale 1 = ajustado al cuadro',
    propiedades: DEF, opciones: ENUM, limites: LIMITS, texto: TEXT_DEF, presetsTexto: TEXTS.map((t) => t[0]), estilos: LOOKS.map((l) => l[0]),
    animables: KF.KEYS, exportar: { formatos: CQFMT.CONT, preajustes: CQFMT.PRESETS.map((p) => p[0]) }, temas: CQTEMA.THEMES.map((t) => t.id),
  });
  API.estado = async () => ({
    proyecto: S.p.name, archivo: S.file, sinGuardar: S.dirty, ancho: S.p.width, alto: S.p.height, fps: S.p.fps, duracion: r3(total()), cursor: r3(S.time),
    medios: S.p.media.map(showMedia), pistas: S.p.tracks.map((t) => ({ nombre: t.name, tipo: t.kind, oculta: !!t.hidden, silenciada: !!t.muted, bloqueada: !!t.lock })),
    clips: [...S.p.clips].sort((a, b) => a.start - b.start).map(show), marcadores: (S.p.markers || []).map((m) => r3(m.t)), region: S.p.range || null, faltan: await api.invoke('missing', S.p.media.map((m) => m.path)),
  });
  API.clip = ({ id }) => copy(getClip(id));

  const guard = (o) => { if (S.dirty && !o.descartar) fail('Hay cambios sin guardar. Guarda primero, o usa "descartar": true si la persona lo pidió.'); };
  API.nuevo = (o = {}) => { guard(o); S.dirty = false; $('#btnNew').click(); if (Object.keys(o).some((k) => k !== 'descartar')) API.proyecto(o); return API.estado(); };
  API.abrir = async (o) => { guard(o); const r = await api.invoke('project-open', o.archivo); loadProject(r); await wait(200); return API.estado(); };
  API.guardar = async ({ archivo } = {}) => {
    const file = archivo || S.file; if (!file) fail('Falta "archivo" (ruta completa terminada en .claqueta).');
    await api.invoke('project-save', { file, name: S.p.name, data: JSON.stringify({ app: 'claqueta', version: 1, project: S.p }, null, 1) });
    S.file = file; setDirty(false); api.invoke('autosave', null); return { archivo: file };
  };
  API.proyecto = (o) => {
    const { ancho, alto, fps, nombre, fondo } = o;
    for (const v of [ancho, alto]) if (v !== undefined && !(Number.isInteger(v) && v >= 64 && v <= 7680)) fail('Ancho y alto van de 64 a 7680.');
    if (fps !== undefined && !(fps >= 1 && fps <= CQFMT.MAX_FPS)) fail(`Los fps van de 1 a ${CQFMT.MAX_FPS}.`);
    if (fondo !== undefined && !/^#[0-9a-f]{6}$/i.test(fondo)) fail('El fondo debe ser un color como #000000.');
    edit(() => { if (ancho) S.p.width = even(ancho); if (alto) S.p.height = even(alto); if (fps) S.p.fps = fps; if (nombre) S.p.name = String(nombre); if (fondo) S.p.bg = fondo; });
    fitCanvas(); return { ancho: S.p.width, alto: S.p.height, fps: S.p.fps, nombre: S.p.name };
  };
  API.importar = async ({ archivos }) => {
    const out = [];
    for (const f of [].concat(archivos || fail('Falta "archivos".'))) { const [m] = await importPaths([f]); if (!m) fail(`No se pudo importar ${f}`); out.push(showMedia(m)); }
    return out;
  };
  API.agregar = ({ medio, inicio, ...o }) => {
    const m = getMedia(medio), kind = laneKind(m.type);
    return edit(() => {
      const t = o.pista ? track(o.pista, kind) : null; delete o.pista;
      const c = addClip(m, t && t.id, 1e7);   // se crea lejos y después se ubica, así no choca con nada
      const aviso = apply(c, { ...o, inicio: inicio === undefined ? Math.max(0, ...S.p.clips.filter((q) => q !== c && q.trackId === c.trackId).map((q) => q.start + q.dur)) : inicio });
      return { ...show(c), ...(aviso ? { aviso } : {}) };
    });
  };
  API.texto = ({ texto, preset = 'Título', inicio = S.time, dur = 4, ...o }) => {
    const p = TEXTS.find((t) => t[0] === preset) || fail(`Presets de texto: ${TEXTS.map((t) => t[0]).join(', ')}.`);
    return edit(() => { S.time = inicio; const c = addText(p), aviso = apply(c, { ...o, texto, dur, inicio }); return { ...show(c), ...(aviso ? { aviso } : {}) }; });
  };
  API.cambiar = ({ id, ...o }) => edit(() => { const c = getClip(id), aviso = apply(c, o); return { ...show(c), ...(aviso ? { aviso } : {}) }; });
  /** cuadros: { scale: [[0, 1], [3, 1.2]], opacity: ... } con el tiempo contado desde el inicio del clip. */
  API.animar = ({ id, cuadros, ritmo }) => edit(() => {
    const c = getClip(id); if (ritmo) { checkProp('kfEase', ritmo, DEF); c.kfEase = ritmo; }
    for (const [k, a] of Object.entries(cuadros)) {
      if (!KF.KEYS.includes(k)) fail(`Solo se animan: ${KF.KEYS.join(', ')}.`);
      c.kf = c.kf || {}; if (!a || !a.length) { delete c.kf[k]; continue; }
      a.forEach(([t, v]) => { if (!(t >= 0 && t <= c.dur + 0.001)) fail(`El tiempo ${t} está fuera del clip (dura ${r3(c.dur)} s).`); checkProp(k, v, DEF); });
      c.kf[k] = a.map(([t, v]) => ({ t, v })).sort((p, q) => p.t - q.t);
    }
    return show(c);
  });
  API.estilo = ({ id, nombre }) => { const l = LOOKS.find((q) => q[0] === nombre) || fail(`Estilos: ${LOOKS.map((q) => q[0]).join(', ')}.`); return edit(() => { const c = getClip(id); COLOR_KEYS.forEach((k) => { c[k] = l[1][k] !== undefined ? l[1][k] : DEF[k]; }); return show(c); }); };
  API.dividir = ({ id, en }) => {
    const c = getClip(id); if (!(en > c.start + 0.03 && en < c.start + c.dur - 0.03)) fail('"en" debe caer dentro del clip (segundos de la línea de tiempo).');
    const had = new Set(S.p.clips.map((q) => q.id)); select(c.id); S.time = en; splitAtPlayhead(); return [show(c), ...S.p.clips.filter((q) => !had.has(q.id)).map(show)];
  };
  API.borrar = ({ ids, juntar }) => { const a = [].concat(ids).map((q) => getClip(q).id); S.multi = new Set(a); S.sel = a[0]; const n = S.p.clips.length; deleteSel(!!juntar); return { borrados: n - S.p.clips.length }; };
  API.pista = ({ nombre, ...o }) => edit(() => {
    const t = S.p.tracks.find((q) => q.name === nombre || q.id === nombre) || fail(`No existe la pista "${nombre}".`), map = { oculta: 'hidden', silenciada: 'muted', solo: 'solo', bloqueada: 'lock' };
    for (const [k, v] of Object.entries(o)) { if (map[k]) t[map[k]] = !!v; else if (k === 'volumen' && v >= 0 && v <= 2) t.vol = v; else if (k === 'nuevoNombre') t.name = String(v); else fail(`Opción de pista desconocida o fuera de rango: ${k}`); }
    return { nombre: t.name };
  });
  const derived = (op, label) => async ({ id }) => { const c = getClip(id); if (c.kind !== 'video') fail('Solo sirve para clips de video.'); if (!(await swapDerived(c, op, label))) fail($('#toast').textContent); return show(getClip(c.id)); };
  API.estabilizar = derived('estabilizar', 'Estabilizando'); API.reversa = derived('reversa', 'Dando vuelta el video');
  API.congelar = async ({ id, en, dur = 2 }) => { const c = getClip(id); if (c.kind !== 'video') fail('Solo sirve para clips de video.'); S.time = en; const f = await freezeFrame(c, dur); return f ? show(f) : fail($('#toast').textContent); };
  API.separarAudio = ({ id }) => { const c = getClip(id); if (c.kind !== 'video' || !mediaOf(c).hasAudio) fail('Ese clip no tiene audio.'); return show(detachAudio(c)); };
  API.subtitulos = async ({ idioma = 'es', modelo = 'base', estilo = 0 } = {}) => {
    if (!['base', 'small'].includes(modelo)) fail('Modelos: base, small.');
    if (!SUB_STYLES[estilo]) fail(`"estilo" va de 0 a ${SUB_STYLES.length - 1}.`);
    if (!(await api.invoke('voice-model', modelo)).ready) fail('Ese modelo de voz no está descargado. Se descarga desde la pestaña Subtítulos.');
    $('#subStyle').value = estilo; await autoSubs(idioma, modelo); return subClips().map((c) => ({ id: c.id, inicio: r3(c.start), dur: r3(c.dur), texto: c.text.content }));
  };
  API.ponerSubtitulos = ({ lista, estilo = 0 }) => { if (!SUB_STYLES[estilo]) fail('Estilo desconocido.'); $('#subStyle').value = estilo; setCues(lista.map((q) => ({ start: q.inicio, end: q.fin, text: String(q.texto) }))); return { subtitulos: subClips().length }; };
  API.marcador = ({ en }) => { addMarker(en); return { marcadores: S.p.markers.map((m) => r3(m.t)) }; };
  API.region = ({ desde, hasta } = {}) => { if (desde === undefined) { setRange('x'); return null; } if (!(hasta > desde && desde >= 0)) fail('"hasta" debe ser mayor que "desde".'); edit(() => { S.p.range = { a: desde, b: hasta }; }); return S.p.range; };
  API.ir = async ({ a }) => { await settle(a); return { cursor: r3(S.time) }; };
  API.reproducir = () => { play(); return { reproduciendo: S.playing }; };
  API.pausa = () => { pause(); return { cursor: r3(S.time) }; };
  API.deshacer = () => { undo(); return API.estado(); }; API.rehacer = () => { redo(); return API.estado(); };
  API.tema = ({ id, colores, tamano }) => CQTEMA.set({ id, colores, tamano });
  /** Cuadro del video en el segundo "en" (o una tira de varios). El proceso principal lo guarda y devuelve la ruta. */
  API.captura = async ({ en, ventana } = {}) => {
    const ts = [].concat(en === undefined ? S.time : en); if (ts.length > 24) fail('Máximo 24 cuadros por captura.');
    if (ventana) { await settle(ts[0]); await wait(250); return { ventana: true }; }
    if (ts.length === 1) { await settle(ts[0]); return { dataUrl: fullFrame().toDataURL('image/png'), en: ts }; }
    const cols = Math.ceil(Math.sqrt(ts.length)), k = Math.min(1, 1920 / cols / S.p.width), w = Math.round(S.p.width * k), hh = Math.round(S.p.height * k), q = document.createElement('canvas'), g = q.getContext('2d');
    q.width = w * cols; q.height = hh * Math.ceil(ts.length / cols);
    for (let i = 0; i < ts.length; i++) { await settle(ts[i]); g.drawImage(fullFrame(), (i % cols) * w, Math.floor(i / cols) * hh, w, hh); }
    return { dataUrl: q.toDataURL('image/png'), en: ts };
  };
  API.exportar = async ({ salida, preajuste, sobrescribir, ...o }) => {
    if (!S.p.clips.length) fail('La línea de tiempo está vacía.');
    if (S.p.media.some((m) => m.path.toLowerCase() === salida.toLowerCase())) fail('Esa ruta es de un archivo usado en el proyecto.');
    const p = preajuste ? (CQFMT.PRESETS.find((q) => q[0] === preajuste) || fail(`Preajustes: ${CQFMT.PRESETS.map((q) => q[0]).join(' | ')}.`))[1] : { cont: 'mp4', codec: 'h264', res: 0, fps: 0, mode: 'q', q: 19, acodec: 'aac', abr: 256 };
    const opt = { ...p, ...o }, c = CQFMT.CONT[opt.cont] || fail(`Formatos: ${Object.keys(CQFMT.CONT).join(', ')}.`);
    if (!c.v.length) opt.codec = null; else if (!c.v.includes(opt.codec)) fail(`${opt.cont} acepta estos códecs: ${c.v.join(', ')}.`);
    if (!salida.toLowerCase().endsWith('.' + opt.cont)) fail(`La salida debe terminar en .${opt.cont}`);
    if (S.playing) pause();
    const t0 = performance.now(), r = await runExport(salida, opt); if (!r.ok) fail(r.cancelled ? 'Exportación cancelada.' : String(r.log).slice(-600));
    return { archivo: r.out, segundos: Math.round((performance.now() - t0) / 100) / 10 };
  };

  api.onControl(async ({ id, method, args }) => {
    let r;
    try { if (!Object.prototype.hasOwnProperty.call(API, method)) fail(`No existe "${method}". Métodos: ${Object.keys(API).join(', ')}.`); r = { ok: true, result: await API[method](args || {}) }; }
    catch (e) { r = { ok: false, error: String((e && e.message) || e) }; }
    api.invoke('control-done', { id, ...r });
  });
  const paintCtl = (c) => { S.control = c.on; $('#ctlOn').classList.toggle('hidden', !c.on); $('#setCtl').checked = c.always; };
  api.onControlState(paintCtl); api.invoke('control-state').then(paintCtl);
  $('#setCtl').onchange = () => api.invoke('control-set', $('#setCtl').checked).then(paintCtl);
  api.onOpenFile(async (f) => { if (!confirmLose()) return; loadProject(await api.invoke('project-open', f)); });
})();
