/* Música a 120 pulsos por minuto, efectos y voz. Todo se genera aquí: no usa grabaciones de nadie. */
const SR = 48000, azar = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, hz = (m) => 440 * 2 ** ((m - 69) / 12);

export async function mezclar({ total, eventos, voces, golpeFinal, musica, volumenMusica = 1 }) {
  const X = new OfflineAudioContext(2, Math.ceil(total * SR), SR), fin = golpeFinal || Math.max(1, total - 2.5);
  const G = (v, a) => { const g = X.createGain(); g.gain.value = v; g.connect(a); return g; };
  const lim = X.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.15; lim.connect(X.destination);
  const mus = G(0.85 * volumenMusica, lim), fx = G(0.75, lim), voz = G(1.2, lim), bat = G(0.6, mus), arm = G(1, mus);
  const ruido = X.createBuffer(1, SR * 3, SR); { const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const ir = X.createBuffer(2, SR * 2.2, SR); for (const c of [0, 1]) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / SR * 2.8); }
  const rev = X.createConvolver(); rev.buffer = ir; rev.connect(G(0.35, arm)); const eco = X.createDelay(1), re = G(0.45, eco); eco.delayTime.value = 0.375; eco.connect(re); eco.connect(G(0.4, arm));
  const pan = (p, a) => { const q = X.createStereoPanner(); q.pan.value = Math.max(-1, Math.min(1, p)); q.connect(a); return q; };
  const caida = (g, t, v, d, at = 0.003) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + d); };
  const osc = (tipo, f, t, d, v, a, at, f1, tf = d) => { if (t < 0 || t >= total) return; const o = X.createOscillator(), g = X.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + tf); caida(g, t, v, d, at); o.connect(g); g.connect(a); o.start(t); o.stop(t + d + 0.02); };
  const soplo = (tipo, f, t, d, v, a, q = 0.7, f1, at = 0.002) => { if (t < 0 || t >= total) return; const s = X.createBufferSource(), b = X.createBiquadFilter(), g = X.createGain(); s.buffer = ruido; b.type = tipo; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + d); caida(g, t, v, d, at); s.connect(b); b.connect(g); g.connect(a); s.start(t, azar(t * 7) * 1.5, d + 0.02); };
  const bombo = (t, v = 1) => { osc('sine', 170, t, 0.38, v, bat, 0.002, 44, 0.12); soplo('highpass', 2500, t, 0.02, v * 0.2, bat); };
  const palma = (t, v = 1) => { for (const k of [0, 0.012, 0.024]) soplo('bandpass', 1700, t + k, 0.18, v * 0.4, bat, 0.8); };
  const nota = (m, t, d, v, p, br) => { const f = X.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2; f.frequency.setValueAtTime(br * 2, Math.max(0, t)); f.frequency.exponentialRampToValueAtTime(br * 0.35, Math.max(0, t) + d); const q = pan(p, arm); f.connect(q); f.connect(G(0.5, eco)); f.connect(G(0.4, rev)); for (const k of [-1, 1]) osc('sawtooth', hz(m) * (1 + 0.004 * k), t, d, v, f); };
  const colchon = (ms, t, d, v, br) => { if (t + d < 0.6) return; const f = X.createBiquadFilter(), g = X.createGain(), a = Math.max(0, t - 0.1); f.type = 'lowpass'; f.frequency.value = br; g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(v, a + 0.5); g.gain.setValueAtTime(v, t + d - 0.3); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.2); f.connect(g); g.connect(arm); g.connect(G(0.4, rev)); for (const m of ms) for (const k of [-1, 1]) { const o = X.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m) * (1 + 0.005 * k); o.connect(f); o.start(a); o.stop(t + d + 0.25); } };

  if (musica) { const s = X.createBufferSource(); s.buffer = musica; s.loop = true; s.connect(G(0.85, mus)); s.start(0); }
  else {
    const AC = [[50, 57, 62, 65, 69], [46, 58, 62, 65, 70], [53, 57, 60, 65, 69], [48, 55, 60, 64, 67]], fase = ((fin % 2) + 2) % 2, entra = Math.max(fase, fin * 0.16), pat = [1, 3, 2, 4, 3, 1, 4, 2, 1, 4, 3, 2, 4, 3, 2, 3];
    for (let i = 0, t = fase - 2; t < fin - 0.01; i++, t += 2) {   // los compases quedan alineados con el golpe final
      const ac = AC[i % 4], calma = t < entra - 0.01, medio = t > fin * 0.45; colchon(ac.slice(1), t, 2, 0.05, calma ? 800 : medio ? 2200 : 1500);
      for (let k = 0; k < 16; k++) { const b = t + k * 0.125; if (b < 0 || b > fin - 0.16) continue;
        if (calma) { if (k === 0 || k === 2) bombo(b, 0.5); if (k % 2 === 0) nota(ac[1 + (k % 4)] + 12, b, 0.35, 0.07, k % 4 ? 0.5 : -0.5, 1300 + t * 200); continue; }
        if (k % 4 === 0) { bombo(b); arm.gain.setValueAtTime(0.25, b); arm.gain.linearRampToValueAtTime(1, b + 0.3); } if (k % 8 === 4) palma(b);
        soplo('highpass', 7500, b, k % 4 === 2 ? 0.1 : 0.04, k % 4 === 2 ? 0.16 : 0.08, bat);
        if (k % 4) { osc('sine', hz(ac[0] - 12), b, 0.13, 0.4, bat, 0.004); osc('sawtooth', hz(ac[0]), b, 0.1, 0.06, bat, 0.004); }
        nota(ac[pat[k]] + 12 + (medio && k % 4 === 0 ? 12 : 0), b, 0.3, 0.09, 0.6 * Math.sin(k * 1.9), medio ? 3200 : 2000);
      }
    }
    for (let b = fin - 1; b < fin - 0.16; b += b < fin - 0.55 ? 0.125 : 0.0625) palma(b, 0.35 + 0.5 * (b - fin + 1));
    colchon([50, 57, 62, 66, 69], fin, total - fin, 0.09, 1800); bombo(fin, 1.2); for (const [m, p] of [[38, 0], [50, 0], [57, -0.4], [62, 0.3], [66, -0.5], [69, 0.5], [74, 0]]) nota(m, fin, Math.min(5, total - fin + 0.5), 0.12, p, 2600);
    [74, 78, 81, 86, 81, 78, 74, 69].forEach((m, k) => nota(m, fin + 0.5 + k * 0.25, 0.9, 0.09 * (1 - k * 0.08), 0.5 * (-1) ** k, 3400));
  }
  const g0 = 0.85 * volumenMusica; for (const { inicio, buffer } of voces) { const s = X.createBufferSource(); s.buffer = buffer; s.connect(voz); s.start(inicio); mus.gain.setTargetAtTime(g0 * 0.42, Math.max(0, inicio - 0.12), 0.06); mus.gain.setTargetAtTime(g0, inicio + buffer.duration + 0.05, 0.15); }
  const salida = G(1, lim); mus.disconnect(); mus.connect(salida); salida.gain.setValueAtTime(1, Math.max(0, total - 1.4)); salida.gain.linearRampToValueAtTime(0, total - 0.02);

  const E = {
    barre: (t, p, g) => { const q = X.createStereoPanner(); q.pan.setValueAtTime(-p, Math.max(0, t - 0.3)); q.pan.linearRampToValueAtTime(p, t + 0.3); q.connect(g); soplo('bandpass', 350, t - 0.3, 0.6, 0.55, q, 1.1, 5000, 0.28); },
    barreCorto: (t, p, g) => soplo('bandpass', 900, t - 0.14, 0.32, 0.32, pan(p, g), 1.2, 6500, 0.13),
    golpe: (t, p, g) => { osc('sine', 125, t, 0.9, 0.9, g, 0.003, 34, 0.18); soplo('lowpass', 900, t, 0.25, 0.4, g); },
    golpeGrande: (t, p, g) => { osc('sine', 140, t, 1.6, 1.1, g, 0.003, 30, 0.25); soplo('lowpass', 1400, t, 0.7, 0.6, g); soplo('highpass', 3000, t, 0.9, 0.12, rev); },
    madera: (t, p, g) => { for (const [d, f] of [[0, 1100], [0.004, 640], [0.011, 1900]]) { osc('triangle', f, t + d, 0.07, 0.7, g, 0.001); soplo('bandpass', f * 2, t + d, 0.05, 0.6, g); } },
    clic: (t, p, g) => { const q = pan(p, g); osc('square', 2100, t, 0.02, 0.16, q, 0.001); soplo('highpass', 3000, t, 0.025, 0.35, q); soplo('highpass', 4000, t + 0.07, 0.02, 0.18, q); },
    pop: (t, p, g) => osc('sine', 380 + 160 * azar(t * 3), t, 0.13, 0.4, pan(p, g), 0.004, 950, 0.07),
    brillo: (t, p, g) => { [0, 4, 7, 12, 16].forEach((k, i) => osc('sine', hz(86 + k), t + i * 0.05, 0.7, 0.08, pan(i * 0.3 - 0.6, g), 0.004)); },
    falla: (t, p, g) => { for (let i = 0; i < 7; i++) osc('square', 200 + azar(i + t) * 2200, t + i * 0.03, 0.025, 0.1, pan(azar(i) * 2 - 1, g), 0.001); },
    tecla: (t, p, g) => soplo('bandpass', 2600, t, 0.04, 0.5, pan(p, g), 1.5),
    subida: (t, p, g) => { const d = Math.min(2, t); if (d < 0.3) return; soplo('bandpass', 400, t - d, d, 0.4, g, 1.4, 8000, d * 0.94); osc('sawtooth', 110, t - d, d, 0.07, g, d * 0.94, 880); },
  };
  for (const [n, t, p = 0] of eventos) { if (!E[n]) throw new Error(`No existe el sonido "${n}". Hay: ${Object.keys(E).join(', ')}.`); if (t >= 0 && t < total) E[n](t, p, fx); }
  const b = await X.startRendering(), L = b.getChannelData(0), D = b.getChannelData(1), w = new DataView(new ArrayBuffer(44 + b.length * 4)), s = (o, x) => [...x].forEach((c, i) => w.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); w.setUint32(4, 36 + b.length * 4, true); s(8, 'WAVEfmt '); w.setUint32(16, 16, true); w.setUint16(20, 1, true); w.setUint16(22, 2, true); w.setUint32(24, SR, true); w.setUint32(28, SR * 4, true); w.setUint16(32, 4, true); w.setUint16(34, 16, true); s(36, 'data'); w.setUint32(40, b.length * 4, true);
  for (let i = 0; i < b.length; i++) { w.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); w.setInt16(46 + i * 4, Math.max(-1, Math.min(1, D[i])) * 32767, true); }
  return w.buffer;
}
