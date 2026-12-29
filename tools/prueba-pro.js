// Edición 0.3: guarda cuadros de la vista previa para compararlos con el video exportado.
(async () => {
  const cq = window.__cq, S = cq.S, dir = '__DIR__', res = {}, api = window.claqueta, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const [a, b, voz] = await cq.importPaths(['a.mp4', 'b.png', 'voz.wav'].map((f) => dir + '\\' + f));
  S.p.width = 1280; S.p.height = 720; const T = S.p.tracks[1].id, U = S.p.tracks[0].id;
  // 0-2 color completo · 2-4 LUT + enfoque + máscara · 3.5-4.5 cruce · 4-8 fusión encima
  const c1 = cq.addClip(a, T, 0); Object.assign(c1, { dur: 2, expo: 0.4, temp: 0.3, shad: 0.3, wsx: 0.4, wsy: 0.2, whx: -0.3, wml: 0.1, curves: { m: [[0, 0.05], [0.5, 0.6], [1, 1]], r: [[0, 0], [0.4, 0.3], [1, 1]] } });
  const c2 = cq.addClip(a, T, 2); Object.assign(c2, { dur: 2.5, in: 1, lut: dir + '\\prueba.cube', lutAmt: 0.7, sharp: 0.4 });
  const c3 = cq.addClip(a, T, 5); Object.assign(c3, { dur: 3, start: 3.5, hue: 90 });
  res.cruce = cq.canCross(c3); cq.fixCross(T); res.cruceTin = [c3.tin, c3.tinD, c2.fadeOut];
  const m1 = cq.addClip(b, U, 0); Object.assign(m1, { dur: 2, mask: 'ellipse', mkf: 0.4, mkx: 0.1, rot: 20, scale: 0.7, x: -200 });
  const modes = ['screen', 'multiply', 'overlay', 'add', 'difference', 'hard-light'];
  modes.forEach((bl, i) => { const q = cq.addClip(b, U, 2 + i * 0.7); Object.assign(q, { start: 2 + i * 0.7, dur: 0.7, blend: bl, scale: 0.6, opacity: 0.8 }); });
  const v = cq.addClip(voz, null, 0); Object.assign(v, { dur: 6, pan: -1, kf: { volume: [{ t: 0, v: 1 }, { t: 3, v: 0 }] } }); [c1, c2, c3].forEach((c) => { c.volume = 0; });
  cq.select(null); cq.refresh(); await cq.loadCube(dir + '\\prueba.cube');
  const ts = [1, 2.35, 3.05, 3.75, 4.45, 5.15, 5.85]; res.ts = ts;
  for (const t of ts) { cq.seek(t); await wait(700); cq.render(); await api.invoke('save-text', { id: 'pro-' + t, dataUrl: cq.cv.toDataURL('image/png') }); }
  const t0 = performance.now(), r = await cq.runExport(dir + '\\pro.mp4', { cont: 'mp4', codec: 'h264', res: 0, fps: 0, q: 12 });
  res.exporta = r.ok || r.log; res.segundos = Math.round((performance.now() - t0) / 100) / 10;
  document.querySelector('#btnScopes').click(); document.querySelector('#btnPlay').click(); await wait(1200); res.reproduce = S.playing; res.nivel = CQFX.levels().map((q) => Math.round(q * 100) / 100); document.querySelector('#btnPlay').click();
  cq.addMarker(1); S.time = 1; cq.setRange('a'); S.time = 5; cq.setRange('b'); ['Ruedas de color', 'Curvas'].forEach((q) => S.closed.delete(q)); ['Transformar', 'Herramientas', 'Velocidad', 'Color', 'Luz y balance', 'Transiciones', 'Audio'].forEach((q) => S.closed.add(q));
  cq.seek(1.5); cq.select(c1.id); await wait(700); return res;
})();
