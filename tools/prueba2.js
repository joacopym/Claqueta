// Prueba de la versión 0.2: animación, croma, sonido y subtítulos. Se ejecuta con CLAQUETA_TEST_SCRIPT (cambiar __DIR__ por la carpeta de medios).
// Guarda cuadros de la vista previa (previa-*.png) para compararlos con el video exportado (salida2.mp4).
(async () => {
  const cq = window.__cq, S = cq.S, dir = '__DIR__', api = window.claqueta, res = {};
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const [vid, verde, img, voz] = await cq.importPaths(['a.mp4', 'verde.mp4', 'b.png', 'voz.wav'].map((f) => dir + '\\' + f));
  if (!vid || !verde || !img || !voz) return { error: 'no se importaron los medios', media: S.p.media };
  S.p.width = 1280; S.p.height = 720;
  const v = cq.addClip(vid, S.p.tracks[1].id, 0);
  Object.assign(v, { dur: 5, bass: 6, treble: -3, comp: 0.5, echo: 0.3, denoise: 0.3, volume: 0.1 });
  const g = cq.addClip(verde, S.p.tracks[0].id, 0);
  Object.assign(g, { dur: 5, keyOn: true, keyColor: '#00d030', keySpill: 0.5 });
  g.kf = { x: [{ t: 0, v: -300 }, { t: 3, v: 300 }], scale: [{ t: 0.5, v: 0.5 }, { t: 2.5, v: 1 }], rot: [{ t: 1, v: 0 }, { t: 3, v: 45 }], opacity: [{ t: 0, v: 0.2 }, { t: 2, v: 1 }] };
  cq.addClip(voz, null, 0);
  // dividir no debe cambiar la animación
  const antes = cq.KF.value(g, 'x', 2.4); cq.select(g.id); S.time = 2; cq.splitAtPlayhead();
  const b = S.p.clips.find((c) => c.mediaId === verde.id && c.start === 2);
  res.dividir = [antes, cq.KF.value(b, 'x', 0.4)];
  const t0 = performance.now();
  res.subtitulos = await cq.autoSubs('es', 'base');
  res.segundosVoz = Math.round((performance.now() - t0) / 100) / 10;
  res.textos = cq.subClips().map((c) => [c.start, Math.round((c.start + c.dur) * 100) / 100, c.text.content]);
  const srt = cq.toSrt(cq.subClips()), vuelta = cq.parseSrt(srt);
  res.srtIdaYVuelta = vuelta.length === cq.subClips().length && Math.abs(vuelta[0].end - cq.subClips()[0].start - cq.subClips()[0].dur) < 0.002;
  cq.select(null); cq.refresh();
  for (const t of [0.7, 1.5, 2.6, 3.5]) {
    cq.seek(t); await wait(900); cq.render();
    await api.invoke('save-text', { id: 'previa-' + t, dataUrl: cq.cv.toDataURL('image/png') });
  }
  const r = await cq.runExport(dir + '\\salida2.mp4', { codec: 'h264', res: 0, fps: 0, crf: 14 });
  res.exportar = r.ok ? 'ok' : r.log;
  // reproducir un momento con los efectos de sonido activos
  cq.seek(0); document.querySelector('#btnPlay').click(); await wait(1500); res.reproduce = S.playing && S.time > 0.8; document.querySelector('#btnPlay').click();
  document.querySelector('[data-tab=subs]').click();
  cq.seek(1.5); cq.select(S.p.clips.find((c) => c.kf).id); await wait(700);
  return res;
})();
