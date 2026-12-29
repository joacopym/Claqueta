'use strict';
/* Corrección de color: todo (exposición, ruedas, curvas, LUT importada) se resume en una tabla 3D.
   La vista previa y la exportación usan la misma tabla, por eso se ven iguales. */
(() => {
  const N = 33;
  const DEF = {
    expo: 0, temp: 0, tint: 0, shad: 0, high: 0,
    wsx: 0, wsy: 0, wsl: 0, wmx: 0, wmy: 0, wml: 0, whx: 0, why: 0, whl: 0,   // ruedas: sombras, medios, luces
    curves: null, lut: null, lutAmt: 1,
  };
  const KEYS = Object.keys(DEF);
  const active = (c) => KEYS.some((k) => k !== 'lutAmt' && (c[k] || DEF[k]) !== DEF[k]);
  const key = (c) => JSON.stringify(KEYS.map((k) => c[k]));
  const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  /** Curva suave que pasa por los puntos sin pasarse (cúbica monótona). Devuelve 1024 valores. */
  function curveTable(pts) {
    const n = pts.length, d = [], m = [], out = new Float32Array(1024);
    for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / Math.max(1e-6, pts[i + 1][0] - pts[i][0]));
    for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
    let j = 0;
    for (let q = 0; q < 1024; q++) {
      const x = q / 1023;
      if (x <= pts[0][0]) { out[q] = clamp(pts[0][1]); continue; }
      if (x >= pts[n - 1][0]) { out[q] = clamp(pts[n - 1][1]); continue; }
      while (x > pts[j + 1][0]) j++;
      const w = pts[j + 1][0] - pts[j][0], t = (x - pts[j][0]) / w, t2 = t * t, t3 = t2 * t;
      out[q] = clamp((2 * t3 - 3 * t2 + 1) * pts[j][1] + (t3 - 2 * t2 + t) * w * m[j] + (3 * t2 - 2 * t3) * pts[j + 1][1] + (t3 - t2) * w * m[j + 1]);
    }
    return out;
  }
  /** Lee un archivo .cube de tres dimensiones. */
  function parseCube(txt) {
    let n = 0; const lo = [0, 0, 0], hi = [1, 1, 1], v = [];
    for (const raw of txt.split(/\r?\n/)) {
      const l = raw.trim(); if (!l || l[0] === '#') continue;
      const p = l.split(/\s+/);
      if (p[0] === 'LUT_3D_SIZE') n = Number(p[1]);
      else if (p[0] === 'LUT_1D_SIZE') throw new Error('Esa LUT es de una dimensión; se necesita una 3D.');
      else if (p[0] === 'DOMAIN_MIN') for (let i = 0; i < 3; i++) lo[i] = Number(p[i + 1]);
      else if (p[0] === 'DOMAIN_MAX') for (let i = 0; i < 3; i++) hi[i] = Number(p[i + 1]);
      else if (/^[-+.\d]/.test(p[0])) v.push(Number(p[0]), Number(p[1]), Number(p[2]));
    }
    if (n < 2 || n > 129 || v.length !== n * n * n * 3 || v.some((q) => !Number.isFinite(q))) throw new Error('El archivo .cube está incompleto o dañado.');
    return { n, lo, hi, v: Float32Array.from(v) };
  }
  function sampleCube(q, r, g, b, out) {
    const n = q.n, p = [r, g, b].map((x, i) => clamp((x - q.lo[i]) / (q.hi[i] - q.lo[i])) * (n - 1));
    const i0 = p.map((x) => Math.min(n - 2, Math.floor(x))), f = p.map((x, i) => x - i0[i]);
    out[0] = out[1] = out[2] = 0;
    for (let k = 0; k < 8; k++) {
      const a = k & 1, bb = (k >> 1) & 1, cc = k >> 2;
      const w = (a ? f[0] : 1 - f[0]) * (bb ? f[1] : 1 - f[1]) * (cc ? f[2] : 1 - f[2]);
      const at = ((i0[2] + cc) * n * n + (i0[1] + bb) * n + i0[0] + a) * 3;
      for (let i = 0; i < 3; i++) out[i] += w * q.v[at + i];
    }
  }
  const wheel = (x, y) => { const a = Math.atan2(y, x), r = Math.min(1, Math.hypot(x, y)); return [0, -2.0944, 2.0944].map((o) => r * Math.cos(a + o)); };

  /** Tabla N×N×N (rojo cambia más rápido, igual que en un .cube). */
  function build(c, cube) {
    const out = new Float32Array(N * N * N * 3), v = [0, 0, 0], o = [0, 0, 0];
    const k = 2 ** (c.expo / 2.2), bal = [(1 + 0.25 * c.temp) * (1 + 0.1 * c.tint), 1 - 0.2 * c.tint, (1 - 0.25 * c.temp) * (1 + 0.1 * c.tint)];
    const S = wheel(c.wsx, c.wsy).map((q) => 0.25 * q + 0.3 * c.wsl), M = wheel(c.wmx, c.wmy).map((q) => 2 ** -(0.8 * q + 1.2 * c.wml)), H = wheel(c.whx, c.why).map((q) => 1 + 0.35 * q + 0.6 * c.whl);
    const cur = c.curves && { m: c.curves.m && curveTable(c.curves.m), 0: c.curves.r && curveTable(c.curves.r), 1: c.curves.g && curveTable(c.curves.g), 2: c.curves.b && curveTable(c.curves.b) };
    let at = 0;
    for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
      v[0] = clamp((r / (N - 1)) * k * bal[0]); v[1] = clamp((g / (N - 1)) * k * bal[1]); v[2] = clamp((b / (N - 1)) * k * bal[2]);
      const y = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2], add = 1.5 * (c.shad * y * (1 - y) ** 3 + c.high * y ** 3 * (1 - y));
      for (let i = 0; i < 3; i++) {
        let q = clamp(v[i] + add);
        q = clamp(q * H[i] + S[i] * (1 - q)) ** M[i];
        if (cur) { if (cur.m) q = cur.m[Math.round(q * 1023)]; if (cur[i]) q = cur[i][Math.round(q * 1023)]; }
        v[i] = q;
      }
      if (cube) { sampleCube(cube, v[0], v[1], v[2], o); for (let i = 0; i < 3; i++) v[i] = clamp(v[i] + (o[i] - v[i]) * c.lutAmt); }
      out[at++] = v[0]; out[at++] = v[1]; out[at++] = v[2];
    }
    return out;
  }
  function toCube(t) {
    const l = [`LUT_3D_SIZE ${N}`];
    for (let i = 0; i < t.length; i += 3) l.push(`${t[i].toFixed(6)} ${t[i + 1].toFixed(6)} ${t[i + 2].toFixed(6)}`);
    return l.join('\n') + '\n';
  }
  window.CQCOLOR = { N, DEF, KEYS, active, key, curveTable, parseCube, build, toCube };
})();
