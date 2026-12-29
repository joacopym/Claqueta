(async () => {
  const cq = window.__cq, S = cq.S, dir = "__DIR__", res = {};
  const [a] = await cq.importPaths([dir + '\\f\\h264.mp4']); S.p.width = 640; S.p.height = 360; const c = cq.addClip(a, null, 0); c.dur = 1;
  const caps = await cq.caps; res.gpu = caps;
  for (const [k, q] of Object.entries(CQFMT.CONT)) for (const v of (q.v.length ? q.v : [null])) {
    const t0 = performance.now(), o = { cont: k, codec: v, acodec: q.a[q.a.length - 1], res: 0, fps: 0, q: 21, abr: 128 };
    const r = await cq.runExport(dir + '\\f\\sale-' + (v || 'audio') + '.' + k, o); res[k + ' ' + (v || '') + ' ' + (o.acodec || '')] = r.ok ? 'ok ' + Math.round(performance.now() - t0) + ' ms' : r.log.slice(-300);
  }
  const x = async (n, o) => { const r = await cq.runExport(dir + '\\f\\sale-' + n + '.mp4', { cont: 'mp4', codec: 'h264', res: 0, fps: 0, q: 21, ...o }); res[n] = r.ok ? 'ok' : r.log.slice(-300); };
  await x('qsv', { enc: 'qsv' }); await x('qsv265', { enc: 'qsv', codec: 'h265' }); await x('qsvbit', { enc: 'qsv', mode: 'mbps', mbps: 5 }); await x('bitrate', { mode: 'mbps', mbps: 3, norm: true });
  await x('120mezcla', { fps: 120, interp: 'blend' }); await x('60mci', { fps: 60, interp: 'mci' }); await x('240', { fps: 240 }); await x('2997', { fps: 29.97 }); await x('region', { from: 0.25, to: 0.75 }); await x('480', { res: 480 });
  return res;
})();