// Prueba de humo: se ejecuta dentro de la ventana con CLAQUETA_TEST_SCRIPT.
(async () => {
  const cq = window.__cq, dir = '__DIR__';
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const [vid, img, aud] = await cq.importPaths([dir + '\\a.mp4', dir + '\\b.png', dir + '\\c.mp3']);
  if (!vid || !img || !aud) return { error: 'no se importaron los medios', media: cq.S.p.media };
  const v = cq.addClip(vid, null, 0);
  Object.assign(v, { dur: 4, tin: 'fade', tout: 'slide-left', sat: 1.4, contrast: 1.1, vignette: 0.4, fadeOut: 1 });
  const i = cq.addClip(img, cq.S.p.tracks[0].id, 1);
  Object.assign(i, { dur: 2.5, scale: 0.4, x: 500, y: -250, rot: 12, tin: 'zoom', tout: 'fade', sepia: 0.5 });
  const a = cq.addClip(aud, null, 0);
  Object.assign(a, { dur: 4, volume: 0.5, fadeIn: 0.5 });
  cq.S.time = 0.5;
  const t = cq.addText(cq.TEXTS[3]);
  t.dur = 3;
  cq.refresh(); cq.seek(1.6); cq.select(i.id);
  await wait(1500);
  const r = await cq.runExport(dir + '\\salida.mp4', { codec: 'h264', res: 720, fps: 0, crf: 23 });
  const mp3 = await cq.runExport(dir + '\\salida.mp3', { codec: 'mp3', res: 0, fps: 0, crf: 23 });
  await wait(300);
  return { mp3: mp3.ok || mp3.log, ok: r.ok, log: r.ok ? '' : r.log, clips: cq.S.p.clips.length, media: cq.S.p.media.map((m) => [m.type, m.duration, m.width, m.height, m.hasAudio, !!m.thumb, !!m.wave]) };
})();
