'use strict';
/* Animación por fotogramas clave. Lo usan la vista previa (navegador) y la exportación (Node). */
(function (root, make) {
  const m = make();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.CQKF = m;
})(typeof self === 'undefined' ? this : self, () => {
  const KEYS = ['x', 'y', 'scale', 'rot', 'opacity', 'volume'];
  const num = (v) => String(Math.round(v * 100000) / 100000);
  const list = (c, k) => (c.kf && c.kf[k] && c.kf[k].length ? c.kf[k] : null);
  const curve = (p, e) => (e === 'hold' ? 0 : e === 'linear' ? p : p * p * (3 - 2 * p));

  /** Valor de la propiedad k en el segundo t del clip (0 = inicio del clip). */
  function value(c, k, t) {
    const a = list(c, k);
    if (!a) return c[k];
    if (t <= a[0].t) return a[0].v;
    for (let i = 1; i < a.length; i++) {
      if (t < a[i].t) {
        const p = a[i - 1], q = a[i];
        return p.v + (q.v - p.v) * curve((t - p.t) / (q.t - p.t), c.kfEase);
      }
    }
    return a[a.length - 1].v;
  }
  /** La misma curva como expresión de FFmpeg; T es la expresión del tiempo local. */
  function expr(c, k, T) {
    const a = list(c, k);
    if (!a) return num(c[k]);
    let e = num(a[a.length - 1].v);
    for (let i = a.length - 1; i > 0; i--) {
      const p = a[i - 1], q = a[i], P = `((${T})-(${num(p.t)}))/${num(Math.max(0.0001, q.t - p.t))}`;
      const cv = c.kfEase === 'hold' ? '0' : c.kfEase === 'linear' ? P : `(st(0,${P})*0+ld(0)*ld(0)*(3-2*ld(0)))`;
      e = `if(lt(${T},${num(q.t)}),(${num(p.v)})+(${num(q.v - p.v)})*${cv},${e})`;
    }
    return `if(lt(${T},${num(a[0].t)}),${num(a[0].v)},${e})`;
  }
  const at = (c, k, t, tol) => (list(c, k) || []).find((q) => Math.abs(q.t - t) <= tol) || null;
  function put(c, k, t, v, tol) {
    if (!c.kf) c.kf = {};
    const a = c.kf[k] || (c.kf[k] = []), hit = at(c, k, t, tol);
    if (hit) hit.v = v; else { a.push({ t, v }); a.sort((p, q) => p.t - q.t); }
  }
  function drop(c, k, t, tol) {
    const hit = at(c, k, t, tol); if (!hit) return;
    c.kf[k] = c.kf[k].filter((q) => q !== hit);
    if (!c.kf[k].length) { delete c.kf[k]; c[k] = hit.v; }
  }
  /** Copia de los fotogramas con el tiempo transformado (recortar, dividir, cambiar velocidad). */
  function remap(kf, fn) {
    if (!kf) return kf;
    const o = {};
    for (const k of Object.keys(kf)) o[k] = kf[k].map((q) => ({ t: fn(q.t), v: q.v }));
    return o;
  }
  const max = (c, k) => { const a = list(c, k); return a ? Math.max(...a.map((q) => q.v)) : c[k]; };
  return { KEYS, list, value, expr, at, put, drop, remap, max };
});
