'use strict';
/* Ventana de exportación. Usa runExport de app.js y las combinaciones de formatos.js. */
(() => {
  const F = CQFMT, el = (id) => $('#ex' + id);
  const fill = (s, opts, v) => { s.innerHTML = ''; opts.forEach(([val, t]) => s.append(h('option', { value: val, textContent: t }))); if (v != null && opts.some(([q]) => String(q) === String(v))) s.value = v; };
  let caps = {}, exporting = false, lastOut = null;
  const GPU = { qsv: 'Tarjeta Intel (rápido)', nvenc: 'Tarjeta NVIDIA (rápido)', amf: 'Tarjeta AMD (rápido)' };

  fill(el('Preset'), [['', 'Personalizado'], ...F.PRESETS.map(([n], i) => [i, n])]);
  fill(el('Cont'), Object.entries(F.CONT).map(([k, c]) => [k, c.name]));
  fill(el('Fps'), [[0, 'Igual al proyecto'], ...F.FPS.map((v) => [v, `${v} fps`]), ['x', 'Otro…']]);

  const resOf = () => (el('Res').value === 'x' ? clamp(Number(el('ResN').value) || 1080, 64, 4320) : Number(el('Res').value));
  const fpsOf = () => (el('Fps').value === 'x' ? clamp(Number(el('FpsN').value) || 60, 1, F.MAX_FPS) : Number(el('Fps').value));
  function read() {
    const o = { cont: el('Cont').value, codec: el('Codec').value || null, enc: el('Enc').value || 'cpu', res: resOf(), fps: fpsOf(), interp: el('Interp').value, mode: el('Mode').value,
      q: Number(el('Q').value), mbps: clamp(Number(el('Mbps').value) || 12, 0.2, 400), acodec: el('Ac').value || null, abr: Number(el('Abr').value), norm: el('Norm').checked };
    if (el('Range').checked && S.p.range) { o.from = S.p.range.a; o.to = Math.min(total(), S.p.range.b); }
    return o;
  }
  /** Muestra solo lo que sirve para el formato elegido. */
  function sync() {
    const c = F.CONT[el('Cont').value];
    fill(el('Codec'), c.v.map((k) => [k, F.V[k]]), el('Codec').value); fill(el('Ac'), c.a.map((k) => [k, F.A[k]]), el('Ac').value);
    const o = read(), show = (id, on) => el(id).closest('label').classList.toggle('hidden', !on), video = !!o.codec, gif = o.codec === 'gif';
    fill(el('Enc'), [['cpu', 'Procesador (mejor calidad)'], ...Object.keys(GPU).filter((g) => (caps[g] || []).includes(o.codec)).map((g) => [g, GPU[g]])], el('Enc').value);
    const lossless = ['ffv1', 'gif'].includes(o.codec), prof = ['prores', 'dnxhr'].includes(o.codec);
    show('Codec', video && !gif); show('Enc', el('Enc').options.length > 1); show('Res', video); show('Fps', video); show('Interp', video);
    show('Mode', video && !lossless && !prof); show('Q', video && !lossless && (prof || o.mode === 'q')); show('Mbps', video && !lossless && !prof && o.mode === 'mbps');
    show('Ac', c.a.length > 1); show('Abr', c.a.length > 0 && !['flac', 'pcm16', 'pcm24'].includes(o.acodec)); show('Norm', c.a.length > 0); show('Range', !!S.p.range);
    el('ResN').classList.toggle('hidden', el('Res').value !== 'x'); el('FpsN').classList.toggle('hidden', el('Fps').value !== 'x');
    const p = S.p, k = o.res ? o.res / Math.min(p.width, p.height) : 1, d = o.to ? o.to - o.from : total(), fps = o.fps || p.fps, t = [];
    if (video) t.push(`${even(p.width * k)}×${even(p.height * k)}`, `${gif ? Math.min(50, fps) : fps} fps`);
    t.push(fmtDur(d)); if (o.mode === 'mbps' && video && !lossless && !prof) t.push(`unos ${Math.round((d * (o.mbps * 1000 + o.abr)) / 8192)} MB`);
    el('Info').textContent = t.join(' · ');
    const low = p.clips.filter((q) => q.kind === 'video' && mediaOf(q) && mediaOf(q).fps && mediaOf(q).fps * q.speed < fps - 0.5).length, tip = [];
    if (video && low && o.interp === 'none') tip.push(`${low} clip(s) traen menos de ${fps} fps: sus cuadros se repetirán. Elige una opción de fluidez para que el movimiento se vea más suave.`);
    if (video && low && o.interp === 'mci') tip.push('El movimiento calculado es muy lento: puede tardar muchas veces la duración del video. Prueba primero con una región corta.');
    el('Tip').textContent = tip.join(' ');
  }
  function preset(i) {
    const o = F.PRESETS[i][1]; el('Cont').value = o.cont; sync(); el('Codec').value = o.codec; sync();
    el('Res').value = o.res; el('Fps').value = o.fps; el('Mode').value = o.mode; el('Q').value = [16, 18, 21, 24, 28].reduce((a, b) => (Math.abs(b - o.q) < Math.abs(a - o.q) ? b : a));
    el('Ac').value = o.acodec; el('Abr').value = o.abr; el('Norm').checked = o.norm; el('Enc').value = 'cpu'; sync();
  }
  el('Preset').onchange = () => { if (el('Preset').value !== '') preset(Number(el('Preset').value)); };
  $('#exForm').addEventListener('change', (e) => { if (e.target !== el('Preset')) { el('Preset').value = ''; sync(); } });

  async function go() {
    const btn = el('Go'), msg = el('Msg');
    if (exporting) { api.invoke('export-cancel'); return; }
    if (!S.p.clips.length) { msg.textContent = 'La línea de tiempo está vacía. Agrega al menos un clip.'; return; }
    const o = read(), out = await api.invoke('pick-save', { name: S.p.name.replace(/[\\/:*?"<>|]/g, '').trim() || 'video', ext: o.cont });
    if (!out) return;
    if (S.p.media.some((m) => m.path.toLowerCase() === out.toLowerCase())) { msg.textContent = 'Ese archivo se está usando en el proyecto. Elige otro nombre.'; return; }
    if (S.playing) pause();
    exporting = true; btn.textContent = 'Cancelar'; msg.textContent = 'Exportando…'; const t0 = performance.now(); el('Bar').dataset.t0 = t0;
    el('Prog').classList.remove('hidden'); el('Reveal').classList.add('hidden'); el('Bar').style.width = '0'; el('Pct').textContent = '0 %';
    let r; try { r = await runExport(out, o); } catch (e) { r = { ok: false, log: String((e && e.message) || e) }; }
    exporting = false; btn.textContent = 'Exportar';
    if (r.ok) { lastOut = r.out; el('Bar').style.width = '100%'; el('Pct').textContent = '100 %'; msg.textContent = `Listo en ${fmtDur((performance.now() - t0) / 1000)}: ${r.out}`; el('Reveal').classList.remove('hidden'); }
    else if (r.cancelled) { msg.textContent = 'Exportación cancelada.'; el('Prog').classList.add('hidden'); }
    else msg.textContent = 'No se pudo exportar.\n' + String(r.log || '').split('\n').slice(-6).join('\n');
  }
  api.onProgress((d) => {
    const s = (performance.now() - Number(el('Bar').dataset.t0)) / 1000, left = d.pct > 0.02 ? (s / d.pct) * (1 - d.pct) : 0;
    el('Bar').style.width = d.pct * 100 + '%'; el('Pct').textContent = `${Math.round(d.pct * 100)} %${left > 1 ? ' · faltan ' + fmtDur(left) : ''}`;
  });
  $('#btnExport').onclick = () => { el('Msg').textContent = ''; el('Prog').classList.add('hidden'); el('Reveal').classList.add('hidden'); el('Range').checked = !!S.p.range; sync(); $('#exportDlg').showModal(); };
  el('Go').onclick = go;
  el('Close').onclick = () => { if (!exporting) $('#exportDlg').close(); };
  $('#exportDlg').addEventListener('cancel', (e) => { if (exporting) e.preventDefault(); });
  el('Reveal').onclick = () => lastOut && api.invoke('reveal', lastOut);
  window.__cq.caps = api.invoke('caps').then((c) => { caps = c; sync(); return c; });
  window.__cq.exportOpts = read;
})();
