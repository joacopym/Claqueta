// Formatos: importa todo lo de __DIR__\f y revisa que se vea y suene en la vista previa.
(async () => {
  const cq = window.__cq, S = cq.S, dir = '__DIR__', res = {}, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const files = '__FILES__'.split('|'); S.p.width = 640; S.p.height = 360;
  for (const f of files) {
    const [m] = await cq.importPaths([dir + '\\f\\' + f]); if (!m) { res[f] = 'NO IMPORTA'; continue; }
    const c = cq.addClip(m, null, 0); let ok = false, why = '';
    if (m.type !== 'audio') {
      cq.seek(0.5);
      for (let i = 0; i < 60 && !ok; i++) { await wait(150); cq.render(); const d = cq.cv.getContext('2d').getImageData(0, 0, cq.cv.width, cq.cv.height).data; let n = 0; for (let q = 0; q < d.length; q += 4000) if (d[q] + d[q + 1] + d[q + 2] > 60) n++; ok = n > d.length / 4000 / 3; }
    } else ok = true;
    const e = await cq.runExport(dir + '\\f\\sale-' + f + '.mp4', { cont: 'mp4', codec: 'h264', res: 0, fps: 0, q: 23 });
    res[f] = `${ok ? 've' : 'NO SE VE'} ? ${e.ok ? 'exporta' : 'NO EXPORTA ' + e.log.slice(-300)} ? ${m.type} ${m.vcodec || ''} ${m.fps || ''} ${m.needs ? 'con copia' : ''}${m.audios && m.audios.length > 1 ? ' pistas=' + m.audios.length : ''}`;
    S.p.clips = []; cq.refresh();
  }
  return res;
})();
