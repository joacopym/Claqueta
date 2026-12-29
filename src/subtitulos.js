'use strict';
/* Subtítulos: generación con voz a texto local, archivos .srt y estilos. Usa las funciones de app.js. */
const SUB_STYLES = [
  ['Clásico', { bold: true, color: '#ffffff', strokeW: 5, stroke: '#000000', bgOn: false, shadow: true, font: 'Segoe UI', size: 58 }],
  ['Con fondo', { bold: false, color: '#ffffff', strokeW: 0, bgOn: true, bg: '#14161a', shadow: false, font: 'Segoe UI', size: 52 }],
  ['Para shorts', { bold: false, color: '#ffd166', strokeW: 9, stroke: '#14161a', bgOn: false, shadow: false, font: 'Impact', size: 88 }],
];
const subClips = () => S.p.clips.filter((c) => c.sub).sort((a, b) => a.start - b.start);
function subText(i) {
  const k = Math.min(S.p.width, S.p.height) / 1080, t = { ...TEXT_DEF, ...SUB_STYLES[i][1] };
  t.size = Math.round(t.size * k); t.strokeW = Math.round(t.strokeW * k);
  return t;
}
/** Corta en dos líneas parejas si no cabe en una. */
function wrapCue(s, max) {
  s = s.replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  let best = -1;
  for (let i = s.indexOf(' '); i > 0; i = s.indexOf(' ', i + 1)) if (best < 0 || Math.abs(i - s.length / 2) < Math.abs(best - s.length / 2)) best = i;
  return best < 0 ? s : s.slice(0, best) + '\n' + s.slice(best + 1);
}
const cueWidth = () => (S.p.width >= S.p.height ? 40 : 20);

/** Reemplaza los subtítulos del proyecto (se puede deshacer). cues: [{start, end, text}] en segundos. */
function setCues(cues) {
  snap();
  S.p.clips = S.p.clips.filter((c) => !c.sub);
  let tr = S.p.tracks.find((t) => t.name === 'Subtítulos' && !S.p.clips.some((c) => c.trackId === t.id));
  if (!tr) { tr = { id: uid(), kind: 'video', name: 'Subtítulos', hidden: false, muted: false }; S.p.tracks.unshift(tr); }
  const style = Number($('#subStyle').value), y = Math.round(S.p.height * (S.p.width >= S.p.height ? 0.4 : 0.24));
  let end = 0;
  for (const q of cues) {
    const start = Math.max(end, q.start), dur = q.end - start;
    if (dur < 0.05 || !q.text.trim()) continue;
    S.p.clips.push({ id: uid(), kind: 'text', sub: true, trackId: tr.id, mediaId: null, name: q.text.trim(), start, in: 0, dur, ...DEF, y,
      text: { ...subText(style), content: wrapCue(q.text, cueWidth()) } });
    end = start + dur;
  }
  S.sel = null; refresh();
}

function parseSrt(txt) {
  const sec = (m, i) => Number(m[i] || 0) * 3600 + Number(m[i + 1]) * 60 + Number(m[i + 2]) + Number((m[i + 3] + '00').slice(0, 3)) / 1000;
  const out = [];
  for (const b of txt.replace(/^\uFEFF/, '').replace(/\r/g, '').split(/\n{2,}/)) {
    const ls = b.split('\n'), i = ls.findIndex((l) => l.includes('-->'));
    const m = i >= 0 && /(?:(\d+):)?(\d+):(\d+)[,.](\d+)\s*-->\s*(?:(\d+):)?(\d+):(\d+)[,.](\d+)/.exec(ls[i]);
    if (m) out.push({ start: sec(m, 1), end: sec(m, 5), text: ls.slice(i + 1).join(' ').replace(/<[^>]+>/g, '') });
  }
  return out;
}
function toSrt(clips) {
  const t = (s) => { const ms = Math.round(s * 1000), p = (n, l = 2) => String(n).padStart(l, '0'); return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`; };
  return clips.map((c, i) => `${i + 1}\r\n${t(c.start)} --> ${t(c.start + c.dur)}\r\n${c.text.content.replace(/\n/g, '\r\n')}\r\n`).join('\r\n');
}

/** Transcribe el audio de la línea de tiempo. Devuelve la cantidad de subtítulos. */
async function autoSubs(lang, model) {
  const r = await api.invoke('transcribe', { project: S.p, lang, model, maxLen: cueWidth() * 2 });
  if (!r.ok) throw new Error(r.cancelled ? 'Cancelado.' : r.log);
  const cues = r.cues.filter((q) => !/^\s*[[(*♪].*[\])*♪]\s*$/.test(q.text));   // [Música], (risas)...
  if (cues.length) setCues(cues);
  return cues.length;
}

SUB_STYLES.forEach(([n], i) => $('#subStyle').append(h('option', { value: i, textContent: n })));
$('#subStyle').onchange = () => {
  const cs = subClips(); if (!cs.length) return;
  snap(); const st = subText(Number($('#subStyle').value));
  cs.forEach((c) => { c.text = { ...st, content: c.text.content }; });
  renderInspector(); invalidate();
};
let subBusy = false;
$('#subGo').onclick = async () => {
  if (subBusy) { api.invoke('transcribe-cancel'); return; }
  const audible = S.p.clips.some((c) => (c.kind === 'audio' || (c.kind === 'video' && (mediaOf(c) || {}).hasAudio)) && audible(trackOf(c)) && KF.max(c, 'volume') > 0);
  if (!audible) return toast('No hay audio en la línea de tiempo para transcribir.');
  const model = $('#subModel').value, msg = $('#subMsg');
  const info = await api.invoke('voice-model', model);
  if (!info.ready && !window.confirm(`La primera vez se descarga el modelo de voz (${info.mb} MB). Después funciona sin internet y tu audio no sale de este PC.\n\n¿Descargarlo?`)) return;
  if (S.playing) pause();
  subBusy = true; $('#subGo').textContent = 'Cancelar'; msg.textContent = 'Empezando…';
  try { const n = await autoSubs($('#subLang').value, model); msg.textContent = n ? `${n} subtítulos listos. Revísalos: puede haber palabras mal escritas.` : 'No se detectó voz.'; }
  catch (e) { msg.textContent = 'No se pudieron generar: ' + String(e.message || e).slice(-300); }
  subBusy = false; $('#subGo').textContent = 'Generar subtítulos';
};
api.onVoice((d) => { $('#subMsg').textContent = `${d.step} ${Math.round(d.pct * 100)} %`; });
$('#srtIn').onclick = async () => {
  const txt = await api.invoke('srt-open'); if (txt == null) return;
  const cues = parseSrt(txt); if (!cues.length) return toast('Ese archivo no tiene subtítulos .srt válidos.');
  setCues(cues); toast(`${cues.length} subtítulos importados.`);
};
$('#srtOut').onclick = async () => {
  const cs = subClips(); if (!cs.length) return toast('Todavía no hay subtítulos.');
  if (await api.invoke('srt-save', { name: S.p.name, data: toSrt(cs) })) toast('Archivo .srt guardado.');
};
Object.assign(window.__cq, { setCues, parseSrt, toSrt, autoSubs, subClips });
