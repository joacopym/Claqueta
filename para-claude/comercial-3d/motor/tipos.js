/* Escenas listas. Cada tipo recibe cfg (los datos de la escena en comercial.json) y devuelve { escena, mundo, piso, mover, cuadro }.
   mover(t) da la cámara: p lugar, m hacia dónde mira, fov, foco (punto o distancia), ap apertura, giro, yaw/pit barridos, ex luz, negro. */
import { THREE, RoundedBoxGeometry, V, lim, pr, ss, sale, entra, eio, rebote, mez, vmez, azar, temblor, barrido, C, std, fis, luz, mesh, texto, letras, F6, F8, lienzo, forma, extr, cursor, onda, polvo, estudio, mundos } from './base.js';


export function crearTipos(R, fotos) {
  const M = mundos(R);
  const amb = estudio(R, [[-5, 3, 2, 2, 7, 0xffe9d8, 10], [6, 2, -1, 1.2, 8, 0x7fa8ff, 8], [0, 7, 0, 7, 1.6, 0xffffff, 7], [0, -5, 4, 6, 1, 0xff7a45, 2], [2, 1, 7, 3, 1.2, 0xffffff, 3]]);
  const nueva = (k = 0.55, sombra = true) => {
    const escena = new THREE.Scene(), mundo = new THREE.Group(); escena.add(mundo); escena.environment = amb; escena.environmentIntensity = k;
    const sol = new THREE.DirectionalLight(0xfff3e8, 2.9); sol.position.set(-4, 7, 6); if (sombra) { sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 30 }); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.02; sol.shadow.radius = 2; } mundo.add(sol, sol.target); return { escena, mundo, sol };
  };
  const conPiso = (e, y, op = 0.86, borroso = 0.03) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), new THREE.MeshBasicMaterial({ color: 0x030304, transparent: true, opacity: op, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.visible = false; e.escena.add(m); e.piso = { malla: m, y, borroso }; };
  const foto = (l, i, mundo) => { const a = [].concat(l || []); return a.length ? fotos.get(a[i % a.length]) : M.tex[mundo]; };
  const cifras = (l) => { const a = (l && l.length ? l : ['3', '2', '1', '¡YA!']).slice(-4); while (a.length < 4) a.unshift(a[0]); return a; };
  const equipo = (n) => [C.naranja, C.azul, C.verde, C.rosa, C.amarillo].map((c, i) => [c, (n || ['Tú', 'Ideas', 'Ritmo', 'Color', 'Texto'])[i] || '']);
  const franjas = (w, h, a = '#14161a', b = '#ffd166', n = 6) => lienzo(1024, 128, (g, W, H) => { g.fillStyle = b; g.fillRect(0, 0, W, H); g.fillStyle = a; for (let i = -1; i < n; i++) { const x = (i + 0.5) * W / n, q = W / n / 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + q, 0); g.lineTo(x + q + 70, H); g.lineTo(x + 70, H); g.fill(); } });
  const tipos = {};

  tipos.pelicula = { dur: 3, eventos: [], hacer: (cfg) => {
    const e = nueva(0.7, false), G = new THREE.Group(); e.mundo.add(G);
    const cur = (u) => { const a = u * 1.05; return V(Math.cos(a) * 4.2, u * 0.62 - 6 + Math.sin(a * 2) * 0.25, Math.sin(a) * 4.2); };
    const cinta = (u0, u1, v0, v1, seg, uvU) => { const p = [], uv = [], ix = []; for (let i = 0; i <= seg; i++) { const u = mez(u0, u1, i / seg), c = cur(u), l = 0.13 * Math.sin(u * 0.8); const up = V(Math.cos(u * 1.05) * l, 1, Math.sin(u * 1.05) * l).normalize(); for (const [j, v] of [[0, v0], [1, v1]]) { const q = c.clone().addScaledVector(up, v); p.push(q.x, q.y, q.z); uv.push((1 - i / seg) * uvU, j); } if (i < seg) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
    const tira = lienzo(512, 400, (g, w, h) => { g.fillStyle = '#16171c'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5; i++) for (const y of [18, h - 54]) { g.beginPath(); g.roundRect(i * 102.4 + 30, y, 44, 36, 9); g.fill(); } g.beginPath(); g.roundRect(22, 74, w - 44, h - 148, 12); g.fill(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#ff9a5a'; g.font = '600 13px Sora'; g.fillText(cfg.texto || 'TOMA  400', 170, 68); }); tira.wrapS = THREE.RepeatWrapping;
    const n = 19, paso = 1; G.add(mesh(cinta(0, n * paso, -1.6, 1.6, n * 16, n), std(0xffffff, 0.22, 0.1, { map: tira, alphaTest: 0.5, side: THREE.DoubleSide })));
    for (let i = 0; i < n; i++) { const m = new THREE.Mesh(cinta(i + 0.045, i + 0.955, -1.0, 1.0, 14, 1), new THREE.MeshBasicMaterial({ map: foto(cfg.imagenes, i, i % 5), side: THREE.DoubleSide })); m.material.color.setScalar(1.15); G.add(m); }
    const P = polvo(500, [16, 14, 16], 1, 0.03, 9); e.mundo.add(P);
    return ({ ...e, cuadro: (t, g) => M.pintar(g), mover: (t) => {
      G.rotation.y = -0.35 * t; P.position.y = t * 0.12;
      const a = 0.55 + t * 0.16, k = eio(2.35, 3.0, t, 4), r = mez(9.6, 7.6, ss(0, 2.4, t)), y = mez(-1.7, 0.7, ss(0, 2.6, t));
      const p = V(Math.cos(a) * r, y, Math.sin(a) * r), m = V(Math.cos(a + 0.75) * 2.6, y + 0.15, Math.sin(a + 0.75) * 2.6), bl = V(Math.cos(a + 0.12) * 4.2, y + 0.1, Math.sin(a + 0.12) * 4.2);
      const q = vmez(p, vmez(V(0, y, 0), bl, 1.12), k);
      return { p: q, m: vmez(m, vmez(bl, V(0, y, 0), 0.4), k), fov: mez(38, 60, k), foco: mez(mez(2.6, r - 4.0, eio(0.1, 0.9, t)), 0.8, k), ap: mez(0.15, 0.03, k), giro: mez(-0.13, 0.06, ss(0, 2.5, t)) + k * 0.7, ex: mez(0.0, 1, sale(0, 0.5, t)) + k * 0.7 };
    } });
  } };

  tipos.cursores = { dur: 2, eventos: [["barreCorto", 0.25, -0.7], ["barreCorto", 0.4, 0.7], ["barreCorto", 0.55, -0.4], ["clic", 1], ["golpe", 1.02]], hacer: (cfg) => {
    const e = nueva(0.7); conPiso(e, -1.9, 0.82, 0.05);
    const w = texto(cfg.texto || 'EQUIPO', 2.0, 0.7, fis(C.claro, 0.3, 0.05), fis(C.naranja, 0.35, 0.1, { emissive: C.naranja, emissiveIntensity: 0.25 })); w.position.set(-0.35, 0.1, -3.4); e.mundo.add(w);
    const cs = equipo(cfg.nombres).map(([c, n], i) => { const q = cursor(c, n); e.mundo.add(q); return q; }), on = onda(C.naranja), on2 = onda(C.amarillo); on.position.set(0, 0.35, 1.15); on2.position.copy(on.position); e.mundo.add(on, on2);
    const P = polvo(420, [22, 12, 22], 2, 0.035, 9); e.mundo.add(P);
    const luzC = new THREE.PointLight(C.naranja, 0, 14); luzC.position.set(0, 0.6, 2); e.mundo.add(luzC);
    const dest = [V(0, 0.35, 1.2), V(-3.9, 1.5, -0.6), V(2.6, 1.9, -1.4), V(-3.0, -0.75, 0.9), V(2.5, -0.55, 0.4)];
    return ({ ...e, mover: (t) => {
      cs.forEach((c, i) => { const k = sale(0.02 + i * 0.07, 0.75 + i * 0.09, t, 4), a = (1 - k) * (5 + i) + i * 1.3, r = (1 - k) * 9; const s = entra(1.55, 2.0, t, 3); c.position.copy(dest[i]).add(V(Math.cos(a) * r, Math.sin(a) * r * 0.7, (1 - k) * -13 + s * (4 + i))); c.position.y += Math.sin(t * 3 + i) * 0.06; c.rotation.set((1 - k) * 3 + 0.08, (1 - k) * -5 + Math.sin(t * 2 + i) * 0.18 - 0.15, (1 - k) * 4); const cl = i ? 0 : Math.exp(-((t - 0.98) ** 2) / 0.004); c.scale.setScalar((i ? 1 : 1.35) * (1 - cl * 0.22)); });
      on.userData.en(t, 1.0, 5, 0.8); on2.userData.en(t, 1.08, 3, 0.7); luzC.intensity = 90 * Math.exp(-Math.max(0, t - 1) * 4) * (t > 1 ? 1 : 0);
      w.position.z = -3.4 + 0.5 * t; w.rotation.y = 0.22 - 0.2 * t; w.scale.setScalar(1 + 0.03 * rebote(1.0, t));
      const s = t > 1 ? Math.exp(-(t - 1) * 7) * 0.06 : 0, z = entra(1.62, 2.0, t, 3);
      return { p: V(mez(-2.6, 1.3, ss(0, 2, t)), mez(1.1, 0.5, t / 2), mez(8.6, 7.0, sale(0, 1.4, t)) - z * 11).add(temblor(t, s)), m: V(0, 0.25, -1 - z * 8), fov: 40 + z * 30, foco: mez(6.3, 10.2, eio(1.02, 1.45, t)), ap: 0.17, giro: mez(0.35, -0.04, sale(0, 0.7, t)) - z * 0.9 };
    } });
  } };

  tipos.claqueta = { dur: 2.1, eventos: [["barreCorto", 0.9, 0.5], ["madera", 2], ["golpeGrande", 2]], hacer: (cfg) => {
    const e = nueva(0.75); conPiso(e, -2.35, 0.8, 0.045);
    const cuerpo = mesh(new RoundedBoxGeometry(7, 4.1, 0.5, 4, 0.16), fis(0x1a1c22, 0.42)); e.mundo.add(cuerpo);
    const cara = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 3.7), std(0xffffff, 0.55, 0, { map: lienzo(1320, 740, (g, W, H) => { g.fillStyle = '#17191f'; g.fillRect(0, 0, W, H); g.strokeStyle = '#f2efe9'; g.lineWidth = 5; g.strokeRect(14, 14, W - 28, H - 28); g.beginPath(); for (const y of [250, 480]) { g.moveTo(14, y); g.lineTo(W - 14, y); } for (const x of [440, 880]) { g.moveTo(x, 250); g.lineTo(x, 480); } g.stroke(); g.fillStyle = '#ff7a45'; g.font = '600 34px Sora'; const f = (s, x, y) => g.fillText(s, x, y); f('PRODUCCIÓN', 46, 70); f('ESCENA', 46, 302); f('PLANO', 480, 302); f('TOMA', 920, 302); f(cfg.autor ? 'DIRECCIÓN' : '', 46, 532); g.fillStyle = '#f2efe9'; g.font = '800 128px Sora'; g.fillText(cfg.texto || 'ACCIÓN', 40, 208, W - 80); f('01', 46, 446); f('10', 480, 446); f('1', 920, 446); g.fillText(cfg.autor || '', 40, 676, W - 80); }) })); cara.position.z = 0.256; cara.receiveShadow = true; e.mundo.add(cara);
    const mb = (tx) => { const m = fis(0xffffff, 0.35, 0, { map: tx }), l = fis(C.amarillo, 0.4); return [l, l, l, l, m, m]; };
    const tx = franjas(), fijo = mesh(new THREE.BoxGeometry(7, 0.72, 0.56), mb(tx)); fijo.position.y = 2.42; e.mundo.add(fijo);
    const brazo = new THREE.Group(), bm = mesh(new THREE.BoxGeometry(7.1, 0.72, 0.56), mb(tx)); bm.scale.y = -1; bm.position.set(3.5, 0.36, 0); brazo.add(bm); const per = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.75, 24), fis(0xcfd3dc, 0.25, 1)); per.rotation.x = Math.PI / 2; per.position.set(0.2, 0.1, 0); brazo.add(per); brazo.position.set(-3.5, 2.8, 0); e.mundo.add(brazo);
    const nB = 260, chis = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.05), luz(C.amarillo, 5), nB), O = new THREE.Object3D(); chis.frustumCulled = false; e.mundo.add(chis);
    const P = polvo(420, [20, 12, 18], 3, 0.03, 8); e.mundo.add(P), e.fl = new THREE.PointLight(0xffc27a, 0, 30); e.fl.position.set(1, 3, 2.5); e.mundo.add(e.fl);
    return ({ ...e, mover: (t) => {
      const g = 2.0, ab = 0.62 * eio(0.05, 1.35, t, 3) * (1 - entra(g - 0.17, g, t, 2)) + (t > g ? Math.abs(Math.sin((t - g) * 34)) * 0.05 * Math.exp(-(t - g) * 16) : 0); brazo.rotation.z = ab;
      for (let i = 0; i < nB; i++) { const q = t - g, x = azar(i) * 7 - 3.5; if (q <= 0) O.scale.setScalar(0); else { const v = 3 + azar(i + 9) * 11; O.position.set(x + (azar(i + 3) - 0.5) * v * q * 1.4, 2.8 + (azar(i + 5) - 0.35) * v * q - 4 * q * q, 0.3 + (azar(i + 7) - 0.25) * v * q * 1.5); O.rotation.set(q * 20 * azar(i), q * 14, 0); O.scale.setScalar(0.5 + azar(i + 2) * 1.3); } O.updateMatrix(); chis.setMatrixAt(i, O.matrix); } chis.instanceMatrix.needsUpdate = true;
      e.fl.intensity = t > g ? 500 * Math.exp(-(t - g) * 14) : 0;
      const k = eio(0.3, 1.75, t, 3), s = t > g ? 0.13 * Math.exp(-(t - g) * 12) : 0;
      return { p: vmez(V(-5.6, 3.6, 3.0), V(3.4, 2.15, 6.6), k).add(temblor(t, s)), m: vmez(V(-2.6, 2.9, 0), V(0.5, 1.75, 0), k), fov: mez(34, 42, k), foco: vmez(V(-3.3, 2.9, 0.3), V(3.2, 2.9, 0.3), eio(0.5, 1.6, t)), ap: mez(0.12, 0.15, k), giro: mez(0.6, 0, sale(0, 0.55, t)) - mez(0.12, -0.05, k), ex: 1 + 1.2 * (t > g ? Math.exp(-(t - g) * 18) : 0) };
    } });
  } };

  tipos.camino = { dur: 3, eventos: [["pop", 0.05, -0.6], ["pop", 0.68, -0.3], ["pop", 1.35], ["pop", 2.03, 0.3], ["brillo", 2.7], ["barreCorto", 0.35, 0.5], ["barreCorto", 1, -0.5], ["barreCorto", 1.7, 0.5], ["barreCorto", 2.4, -0.5]], hacer: (cfg) => {
    const D = 3, e = nueva(0.7); conPiso(e, -2.2, 0.84, 0.05);
    const pts = [V(-6.5, -1, -3), V(-3.4, 1.3, 0.8), V(-0.3, -0.9, 1.6), V(2.6, 1.5, -0.6), V(6.4, 0.2, -4)], cu = new THREE.CatmullRomCurve3(pts), tub = new THREE.TubeGeometry(cu, 220, 0.035, 8), tm = luz(C.naranja, 2.6); const camino = new THREE.Mesh(tub, tm); e.mundo.add(camino, new THREE.Mesh(tub, std(0x2a2d36, 0.4, 0.6)));
    e.mundo.children[e.mundo.children.length - 1].scale.setScalar(0.999);
    const ros = pts.map((p) => { const m = mesh(new THREE.OctahedronGeometry(0.34), fis(C.amarillo, 0.25, 0.2, { emissive: C.amarillo, emissiveIntensity: 0.1 })); m.position.copy(p); m.scale.set(1, 1.25, 1); e.mundo.add(m); const o = onda(C.amarillo); o.position.copy(p); e.mundo.add(o); return [m, o]; });
    const tr = new THREE.Shape(); tr.moveTo(-0.62, -0.8); tr.quadraticCurveTo(-0.75, -0.95, -0.55, -0.88); tr.lineTo(0.85, -0.12); tr.quadraticCurveTo(1.02, 0, 0.85, 0.12); tr.lineTo(-0.55, 0.88); tr.quadraticCurveTo(-0.75, 0.95, -0.75, 0.75); tr.lineTo(-0.75, -0.75);
    const gH = extr(tr, 0.45, 0.09, 4), her = [0, 1, 2, 3, 4].map((i) => { const m = mesh(gH, i ? new THREE.MeshBasicMaterial({ color: C.naranja, transparent: true, opacity: 0.2 - i * 0.04, depthWrite: false, blending: THREE.AdditiveBlending }) : fis(C.naranja, 0.24, 0.05, { emissive: C.naranja, emissiveIntensity: 0.12 })); if (i) m.castShadow = false; e.mundo.add(m); return m; });
    const w = texto(cfg.texto || 'IDEAS', 3.2, 0.9, fis(0x23262f, 0.3, 0.3), fis(C.azul, 0.4, 0.2, { emissive: C.azul, emissiveIntensity: 0.4 }), F8, 0.03, 12.5); w.position.set(0.4, 0.5, -6.2); e.mundo.add(w); const P = polvo(420, [24, 12, 22], 4, 0.035, 9); e.mundo.add(P);
    const u = (t) => { const x = lim(t / 2.7) * 4, i = Math.min(3, Math.floor(x)); return (i + eio(0, 1, x - i, 2.6)) / 4; };
    return ({ ...e, mover: (t) => {
      const k = u(t); tub.setDrawRange(0, Infinity); camino.geometry = tub; camino.onBeforeRender = () => {}; tm.color.setHex(C.naranja).multiplyScalar(2.6); camino.scale.setScalar(1);
      her.forEach((m, i) => { const q = u(Math.max(0, t - i * 0.055)), p = cu.getPoint(q); m.position.copy(p).add(V(0, 0.15, 0)); m.rotation.set(q * Math.PI * 4, q * Math.PI * 6 + 0.4, Math.sin(q * 9) * 0.5); const s = 0.75 + 0.5 * Math.sin(q * Math.PI * 4) ** 2; m.scale.setScalar(s * (i ? 0.97 : 1)); });
      ros.forEach(([m, o], i) => { const ti = i * 2.7 / 4, on = t > ti; m.rotation.y = t * 2 + i + (on ? 5 * sale(ti, ti + 0.7, t) : 0); m.material.emissiveIntensity = on ? 0.35 + 2.2 * Math.exp(-(t - ti) * 5) : 0.08; m.scale.setScalar(1 + (on ? 0.5 * Math.exp(-(t - ti) * 6) : 0)); o.lookAt(0, 0, 40); o.userData.en(t, ti, 2.2, 0.6); });
      w.rotation.y = -0.25 + t * 0.12; const h = cu.getPoint(k), a = mez(-0.95, 0.75, ss(0, D, t));
      return { p: V(Math.sin(a) * 7.6 + h.x * 0.45, mez(-0.6, 1.9, ss(0, D, t)), Math.cos(a) * 7.6), m: V(h.x * 0.7, h.y * 0.45 + 0.15, h.z * 0.5), fov: 38, foco: h, ap: 0.17, yaw: barrido(t, D, 1.6), giro: 0.1 * Math.sin(t * 1.4) };
    } });
  } };

  tipos.astronauta = { dur: 4, eventos: [["falla", 1.95], ["barre", 2.25, 1], ["brillo", 2.6]], hacer: (cfg) => {
    const D = 4, e = nueva(0.55), G = new THREE.Group(); e.mundo.add(G);
    const pf = []; for (let i = 0; i <= 10; i++) pf.push([5 - i, -1.7]); for (let i = 1; i <= 12; i++) { const a = i / 12 * Math.PI / 2; pf.push([-5 - Math.sin(a) * 2.2, -1.7 + (1 - Math.cos(a)) * 2.2]); } for (let i = 1; i <= 8; i++) pf.push([-7.2, 0.5 + i * 0.85]);
    let largo = 0; const Ls = pf.map((p, i) => (i ? (largo += Math.hypot(p[0] - pf[i - 1][0], p[1] - pf[i - 1][1])) : 0)), po = [], uv = [], ix = []; pf.forEach((p, i) => { for (const [j, x] of [[0, -14], [1, 14]]) { po.push(x, p[1], p[0]); uv.push(j, Ls[i] / largo); } if (i) { const a = (i - 1) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(po, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setIndex(ix); cg.computeVertexNormals();
    const un = { w: { value: foto(cfg.imagen, 0, 2) }, b: { value: 0 } }, cm = std(0x12b84a, 0.85, 0, { side: THREE.DoubleSide }); cm.onBeforeCompile = (s) => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vK;varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK=uv;vP=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vK;varying vec3 vP;uniform sampler2D w;uniform float b;').replace('#include <opaque_fragment>', `float fr=vP.x*.75+vP.y*.5+sin(vP.y*3.+b*9.)*.25+sin(vP.z*2.+b*5.)*.2;float d=b*22.-11.-fr;float hor=.46;vec2 q=vec2((vK.x-.5)*.95+.5,vK.y<.52?vK.y/.52*hor:hor+(vK.y-.52)/.48*(1.-hor));vec3 mun=texture2D(w,q).rgb*1.05;vec3 sue=mun*mix(.75,1.,smoothstep(.35,.6,vK.y))+outgoingLight*vec3(.12,.05,.04);outgoingLight=mix(outgoingLight,sue,smoothstep(0.,.05,d));outgoingLight+=vec3(3.,1.5,.5)*exp(-abs(d)*5.)*step(-10.9,b*22.-11.);\n#include <opaque_fragment>`); };
    const cic = new THREE.Mesh(cg, cm); cic.receiveShadow = true; G.add(cic);
    // astronauta
    const A = new THREE.Group(), bl = fis(0xeef0f4, 0.4), gr = std(0x3a3f4b, 0.5, 0.3), na = fis(C.naranja, 0.35); const cap = (r, l, m, x, y, z, rz = 0, rx = 0) => { const q = mesh(new THREE.CapsuleGeometry(r, l, 8, 20), m); q.position.set(x, y, z); q.rotation.set(rx, 0, rz); A.add(q); return q; };
    const cab = new THREE.Group(); cab.add(mesh(new THREE.SphereGeometry(0.62, 40, 28), bl)); const vis = mesh(new THREE.SphereGeometry(0.55, 40, 28), fis(0x0b0d14, 0.06, 0.9, { envMapIntensity: 2.4 })); vis.scale.set(0.98, 0.78, 0.72); vis.position.set(0, 0.02, 0.29); cab.add(vis); const aro = mesh(new THREE.TorusGeometry(0.47, 0.05, 12, 48), na); aro.scale.y = 0.8; aro.position.set(0, 0.02, 0.42); cab.add(aro); for (const x of [-0.63, 0.63]) { const o = mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.16, 24), na); o.rotation.z = Math.PI / 2; o.position.x = x; cab.add(o); } cab.position.y = 1.32; A.add(cab);
    cap(0.44, 0.5, bl, 0, 0.32, 0); const mo = mesh(new RoundedBoxGeometry(0.86, 1.05, 0.4, 4, 0.12), gr); mo.position.set(0, 0.42, -0.55); A.add(mo); const pe = mesh(new RoundedBoxGeometry(0.46, 0.3, 0.14, 3, 0.05), gr); pe.position.set(0, 0.42, 0.42); A.add(pe); [C.naranja, C.verde, C.amarillo].forEach((c, i) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), luz(c, 3)); b.position.set(-0.12 + i * 0.12, 0.45, 0.5); A.add(b); });
    cap(0.18, 0.5, bl, -0.24, -0.72, 0); cap(0.18, 0.5, bl, 0.24, -0.72, 0); for (const x of [-0.25, 0.25]) { const b = mesh(new RoundedBoxGeometry(0.4, 0.26, 0.62, 4, 0.1), na); b.position.set(x, -1.17, 0.08); A.add(b); }
    cap(0.15, 0.55, bl, -0.68, 0.22, 0.04, -0.35); const brz = new THREE.Group(), b1 = mesh(new THREE.CapsuleGeometry(0.15, 0.6, 8, 20), bl); b1.position.y = 0.42; const gu = mesh(new THREE.SphereGeometry(0.19, 20, 14), na); gu.position.y = 0.92; brz.add(b1, gu); brz.position.set(0.5, 0.62, 0); A.add(brz); const g2 = mesh(new THREE.SphereGeometry(0.19, 20, 14), na); g2.position.set(-0.86, -0.24, 0.06); A.add(g2);
    A.position.y = -0.4; e.mundo.add(A);
    // focos del estudio: se van cuando cambia el mundo
    const Fo = [-1, 1].map((s) => { const g = new THREE.Group(), c = mesh(new RoundedBoxGeometry(1.5, 1.1, 0.35, 3, 0.06), std(0x16181e, 0.4, 0.4)), l = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.95), luz(0xfff1dc, 4)); l.position.z = 0.19; const p = mesh(new THREE.CylinderGeometry(0.04, 0.04, 4), std(0x20232b, 0.4, 0.6)); p.position.y = -2.2; g.add(c, l, p); g.position.set(s * 3.9, 1.7, 1.5); g.lookAt(0, 0.4, 0); e.mundo.add(g); return g; });
    const w = texto(cfg.texto || 'DESPEGA', 1.7, 0.45, fis(C.claro, 0.3), fis(0x12b84a, 0.4, 0, { emissive: 0x12b84a, emissiveIntensity: 0.3 })); w.position.set(0, 2.2, -4.6); e.mundo.add(w); const P = polvo(260, [14, 8, 12], 5, 0.025, 6); e.mundo.add(P);
    const cal = new THREE.PointLight(0xff3f9a, 0, 30); cal.position.set(3.5, 2.5, -1.5); e.mundo.add(cal);
    return ({ ...e, cuadro: (t, g) => M.pintar(g, [2]), mover: (t) => {
      const b = eio(1.75, 2.75, t, 2.4); un.b.value = b; cal.intensity = 70 * b; e.sol.color.setRGB(1, mez(0.95, 0.62, b), mez(0.9, 0.85, b));
      A.position.y = -0.4 + b * (0.5 + Math.sin(t * 2.4) * 0.12); A.rotation.set(b * 0.12, Math.sin(t * 0.9) * 0.3 - 0.1, b * Math.sin(t * 1.3) * 0.16); brz.rotation.z = -0.75 + Math.sin(t * 6.5) * 0.32; cab.rotation.set(0.05, Math.sin(t * 1.6) * 0.25, 0);
      Fo.forEach((g, i) => { g.position.x = (i ? 1 : -1) * (3.9 + entra(1.7, 2.6, t) * 9); }); w.position.y = 2.2 + b * 0.25; w.rotation.y = Math.sin(t) * 0.12;
      const a = mez(-0.62, 0.5, ss(0, D, t)), r = mez(8.2, 5.4, ss(0, 3.6, t)); return { p: V(Math.sin(a) * r, mez(0.1, 1.15, ss(0, D, t)), Math.cos(a) * r), m: V(0, 0.55, -0.6), fov: 40, foco: mez(r + 3.5, r - 0.35, eio(0.3, 1.0, t)), ap: 0.15, yaw: barrido(t, D, 1.6), giro: mez(-0.06, 0.05, t / D) };
    } });
  } };

  tipos.paneles = { dur: 3, eventos: [["barreCorto", 0.85, -0.8], ["barreCorto", 1, -0.4], ["barreCorto", 1.15], ["barreCorto", 1.3, 0.4], ["barreCorto", 1.45, 0.8], ["golpe", 2.05]], hacer: (cfg) => {
    const D = 3, e = nueva(0.6); conPiso(e, -2.5, 0.82, 0.045);
    const n = 6, an = 8.4 / n, lam = []; const tin = (r, g, b, s) => ({ r, g, b, s });
    const G0 = [tin(0.35, 0.45, 0.6, 0.15), tin(0.3, 0.9, 1.3, 1), tin(1.3, 0.55, 0.9, 1), tin(0.7, 1.2, 0.6, 1), tin(1.0, 0.95, 0.8, 0.1), tin(1.4, 0.7, 0.3, 1.2)], fin = tin(1.18, 0.98, 0.86, 1.3);
    for (let i = 0; i < n; i++) { const un = { w: { value: foto(cfg.imagen, 0, 0) }, c: { value: new THREE.Vector4() }, o: { value: i / n } }, m = new THREE.ShaderMaterial({ uniforms: un, side: THREE.DoubleSide, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D w;uniform vec4 c;uniform float o;void main(){vec2 q=vec2(o+(gl_FrontFacing?u.x:1.-u.x)/${n}.,u.y);vec3 x=texture2D(w,q).rgb;float l=dot(x,vec3(.21,.72,.07));gl_FragColor=vec4(max(vec3(0.),mix(vec3(l),x,c.w))*c.rgb,1.);}` }); const g = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(an - 0.05, 4.4), m), q = p.clone(), c = mesh(new THREE.BoxGeometry(an, 4.46, 0.14), fis(0x22252d, 0.3, 0.5)); p.position.z = 0.08; q.position.z = -0.08; g.add(c, p, q); g.position.x = (i + 0.5) * an - 4.2; e.mundo.add(g); lam.push([g, un.c.value]); }
    const rueda = (r) => { const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec3 p;varying vec3 nn;void main(){p=position;nn=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;varying vec3 nn;void main(){float a=atan(p.y,p.x)/6.2832;vec3 c=clamp(abs(fract(a+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);float l=.35+.9*pow(max(0.,nn.z*.5+nn.y*.6),1.5)+2.*pow(max(0.,dot(nn,normalize(vec3(-.3,.7,.6)))),24.);gl_FragColor=vec4(c*c*l*1.25+.02,1.);}' }), g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.13, 20, 90), m)); const b = mesh(new THREE.SphereGeometry(r * 0.17, 24, 16), fis(0xffffff, 0.15)); g.add(b, mesh(new THREE.TorusGeometry(r * 0.72, r * 0.02, 8, 60), std(0x8890a0, 0.3, 0.9))); g.userData.b = b; e.mundo.add(g); return g; };
    const ru = [rueda(1.05), rueda(0.95), rueda(0.85)], pos = [V(-4.3, -0.9, 2.9), V(4.2, 1.5, 2.2), V(3.2, -1.3, 4.0)]; const w = texto(cfg.texto || 'COLOR', 2.3, 0.6, fis(0x23262f, 0.3, 0.3), fis(C.rosa, 0.4, 0, { emissive: C.rosa, emissiveIntensity: 0.45 })); w.position.set(0, 3.75, -3.6); e.mundo.add(w); e.mundo.add(polvo(360, [22, 12, 18], 6, 0.035, 9));
    return ({ ...e, cuadro: (t, g) => M.pintar(g, [0]), mover: (t) => {
      lam.forEach(([g, c], i) => { const a = 0.45 + i * 0.13, k = eio(a, a + 0.75, t, 3), z = (azar(i + 4) - 0.35) * 3.2 * (1 - ss(1.2, 1.9, t)); g.rotation.y = k * Math.PI + (1 - k) * 0.35 * Math.sin(i * 2 + t); g.position.z = z; g.position.y = 0.2 + (azar(i + 8) - 0.5) * 1.2 * (1 - ss(1.2, 1.9, t)); const f = G0[i], q = ss(a + 0.3, a + 0.45, t); c.set(mez(f.r, fin.r, q), mez(f.g, fin.g, q), mez(f.b, fin.b, q), mez(f.s, fin.s, q)); });
      ru.forEach((g, i) => { g.position.copy(pos[i]); g.position.y += Math.sin(t * 2 + i * 2) * 0.12; g.rotation.set(Math.sin(t * 1.5 + i) * 0.35, (i - 1) * -0.45 + (1 - sale(0.1 + i * 0.12, 1.1 + i * 0.12, t)) * 7, t * 1.4 * (i % 2 ? -1 : 1)); g.scale.setScalar(sale(0.05 + i * 0.12, 0.6 + i * 0.12, t)); g.userData.b.position.set(0.3 * Math.cos(t * 2.2 + i), 0.3 * Math.sin(t * 1.7 + i), 0.05); });
      w.rotation.y = 0.15 - t * 0.1; const a = mez(0.6, -0.42, ss(0, D, t)); return { p: V(Math.sin(a) * 9.4, mez(-0.6, 1.2, ss(0, D, t)), Math.cos(a) * 9.4), m: V(0, 0.45, 0.4), fov: 42, foco: mez(6.2, 9.4, eio(0.55, 1.25, t)), ap: 0.18, pit: barrido(t, D, 1.3), giro: mez(0.08, -0.05, t / D) };
    } });
  } };

  tipos.tunel = { dur: 3.4, eventos: [["golpe", 0.55], ["golpe", 0.9], ["golpe", 1.15], ["golpeGrande", 1.4], ["barreCorto", 1.8, 0.4]], hacer: (cfg) => {
    const e = nueva(0.75, false), pal = [C.naranja, C.amarillo, C.azul, C.verde, C.rosa, C.morado];
    const fm = Array.from({ length: 14 }, (_, i) => (cfg.palabras && cfg.palabras.length ? cfg.palabras : ['RÁPIDO', 'FÁCIL', 'TUYO'])).map((l, i) => l[i % l.length]).map((s, i) => { const c = pal[i % 6], m = texto(s, 1.0, 0.4, fis(C.claro, 0.3), fis(c, 0.35, 0, { emissive: c, emissiveIntensity: 0.55 })), a = i * 2.4, r = 2.7 + azar(i) * 0.9; m.position.set(Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.72, -5 - i * 2.4); m.rotation.set(0, -Math.cos(a) * 0.5, Math.sin(a) * 0.12); e.mundo.add(m); return m; });
    const ar = []; for (let i = 0; i < 20; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.035, 6, 6), luz(pal[i % 6], 2.2)); m.position.z = -i * 2.6 - 2; e.mundo.add(m); ar.push(m); }
    const zN = -47, num = cifras(cfg.numeros).map((s, i) => { const m = texto(s, i === 3 ? 3.6 : 2.6, 0.9, fis(i === 3 ? C.claro : 0x2a2d36, 0.25, 0.1), fis(C.naranja, 0.35, 0, { emissive: C.naranja, emissiveIntensity: 0.6 })); m.position.set(0, 0.5, zN); e.mundo.add(m); return m; }), sub = texto(cfg.texto || ' ', 0.52, 0.16, fis(C.amarillo, 0.3, 0, { emissive: C.amarillo, emissiveIntensity: 0.25 }), fis(C.naranja, 0.4), F6, 0.03, 7.5); sub.position.set(0, -1.9, zN + 0.6); e.mundo.add(sub);
    const ond = [onda(C.naranja), onda(C.amarillo)]; ond.forEach((q) => { q.position.set(0, 0.4, zN - 0.6); e.mundo.add(q); }); const P = polvo(700, [16, 10, 80], 7, 0.035, 9); P.position.z = -32; e.mundo.add(P);
    const tN = [0.55, 0.9, 1.15, 1.4], D = 3.4;
    return ({ ...e, mover: (t) => {
      ar.forEach((m, i) => { m.rotation.z = i * 0.16 + t * 0.9; });
      num.forEach((m, i) => { const a = tN[i], b = tN[i + 1] || 99, k = rebote(a, t, 16, 9); m.visible = t >= a - 0.02 && t < b; m.scale.setScalar(Math.max(0.01, i === 3 ? mez(2.6, 1, sale(a, a + 0.22, t)) : 0.6 + 0.4 * k)); m.rotation.set(0, (1 - sale(a, a + 0.6, t)) * (i % 2 ? 1 : -1) * 0.9 + (i === 3 ? Math.sin((t - a) * 1.2) * 0.16 : 0), 0); });
      sub.scale.setScalar(Math.max(0.001, sale(1.65, 2.1, t, 4))); sub.rotation.x = (1 - sale(1.65, 2.2, t)) * -1.5; ond[0].userData.en(t, 1.4, 9, 0.9); ond[1].userData.en(t, 1.47, 6, 0.8);
      const z = mez(4, zN + 11, sale(0, 1.42, t, 2.2)) - 1.2 * pr(1.4, D, t), s = t > 1.4 ? 0.12 * Math.exp(-(t - 1.4) * 8) : 0, x = entra(D - 0.35, D, t, 3);
      return { p: V(Math.sin(t * 2.6) * 0.5 * (1 - ss(1, 1.5, t)) + mez(0, 1.2, ss(1.5, D, t)), 0.25 + mez(0, -0.5, ss(1.5, D, t)), z - x * 16).add(temblor(t, s)), m: V(0, 0.1, zN), fov: mez(62, 42, ss(0.7, 1.5, t)) + x * 30, foco: mez(7.5, 10.6 - 1.0 * pr(1.4, D, t), ss(0.9, 1.4, t)), ap: mez(0.1, 0.2, ss(1.3, 1.9, t)), giro: 0.5 * Math.sin(t * 1.9) * (1 - ss(0.9, 1.5, t)), ex: 1 + 0.6 * (t > 1.4 ? Math.exp(-(t - 1.4) * 12) : 0) };
    } });
  } };

  tipos.idea = { dur: 2.5, eventos: [["clic", 1.15], ["golpe", 1.2]], hacer: (cfg) => {
    const D = 2.5, e = nueva(0.5, false); conPiso(e, -2.3, 0.8, 0.05); const pf = [[0, 1.55], [0.55, 1.45], [1.0, 1.05], [1.15, 0.5], [1.0, -0.05], [0.68, -0.5], [0.5, -0.9], [0.48, -1.1]].map((p) => new THREE.Vector2(p[0], p[1])), g = new THREE.Group(); e.mundo.add(g);
    const vid = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pf).getPoints(40), 56), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, envMapIntensity: 2.5 })); vid.renderOrder = 3; g.add(vid);
    for (let i = 0; i < 4; i++) { const r = mesh(new THREE.TorusGeometry(0.46 - i * 0.02, 0.075, 12, 48), fis(0xc9a26a, 0.28, 1)); r.rotation.x = Math.PI / 2 + 0.06; r.position.y = -1.2 - i * 0.15; g.add(r); } const ba = mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.6, 40), fis(0x8d7a5c, 0.35, 1)); ba.position.y = -1.5; g.add(ba);
    const fp = []; for (let i = 0; i <= 60; i++) { const u = i / 60; fp.push(V((u - 0.5) * 0.9, 0.45 + 0.13 * Math.sin(u * Math.PI * 9), 0.09 * Math.cos(u * Math.PI * 9))); } const fm = luz(0xffb25a, 1), fi = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fp), 200, 0.024, 8), fm); g.add(fi); for (const s of [-1, 1]) { const a = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 0.45, 0.45, 0), V(s * 0.3, -0.2, 0), V(s * 0.16, -1.0, 0)]), 20, 0.017, 6), std(0x9aa0ac, 0.3, 1)); g.add(a); }
    const pl = new THREE.PointLight(0xffa24d, 0, 20); pl.position.set(0, 0.5, 0); g.add(pl); const nP = 420, ip = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), luz(C.amarillo, 4), nP), O = new THREE.Object3D(); ip.frustumCulled = false; e.mundo.add(ip); const w = texto(cfg.texto || 'TU IDEA', 1.9, 0.5, fis(0x23262f, 0.3, 0.2), fis(C.amarillo, 0.4, 0, { emissive: C.amarillo, emissiveIntensity: 0.4 })); w.position.set(0, 0.35, -4.6); e.mundo.add(w);
    return ({ ...e, mover: (t) => {
      const on = ss(1.1, 1.3, t) * (0.8 + 0.2 * Math.sin(t * 60) * (t < 1.4 ? 1 : 0)) + 0.06; fm.color.setHex(0xffb25a).multiplyScalar(0.3 + on * 11); pl.intensity = on * 34;
      for (let i = 0; i < nP; i++) { const a = azar(i) * 6.28 + t * 0.7, k = eio(0.05 + azar(i + 5) * 0.4, 1.0 + azar(i + 5) * 0.35, t, 2.5), r = mez(4 + azar(i + 1) * 9, 0.12, k); O.position.set(Math.cos(a) * r, 0.45 + (azar(i + 2) - 0.5) * 7 * (1 - k), Math.sin(a) * r); O.scale.setScalar((0.4 + azar(i + 3)) * (1 - ss(0.98, 1, k))); O.updateMatrix(); ip.setMatrixAt(i, O.matrix); } ip.instanceMatrix.needsUpdate = true;
      g.rotation.set(0.05, t * 0.5, 0.16 * Math.sin(t * 1.5)); const z = entra(1.95, D, t, 3); return { p: V(mez(-1.7, 0.4, ss(0, 2.2, t)) * (1 - z), mez(1.2, 0.5, ss(0, 2.2, t)), mez(7.2, 5.4, sale(0, 2, t)) * (1 - z) + 0.12 * z), m: V(0, 0.32 + z * 0.13, -z), fov: 38, foco: mez(mez(9.6, 5.7, eio(0.25, 1.05, t)), 0.5, z), ap: mez(0.16, 0.05, z), giro: mez(0.3, 0, sale(0, 0.6, t)), ex: 1 + z * 1.5 };
    } });
  } };

  tipos.cierre = { dur: 7.5, eventos: [["subida", 1.5], ["golpeGrande", 1.5], ["brillo", 2.2], ["brillo", 3.2]], hacer: (cfg) => {
    const D = 7.5, e = nueva(0.62); conPiso(e, -2.95, 0.9, 0.03); const I = new THREE.Group(); e.mundo.add(I); const k = 1 / 125, P2 = (x, y) => new THREE.Vector2((x - 256) * k, (256 - y) * k);
    const base = mesh(extr(forma(480 * k, 480 * k, 112 * k), 0.34, 0.07, 5), fis(0x1b1e25, 0.36, 0.25)); base.position.z = -0.3; I.add(base); const cuerpo = mesh(extr(forma(328 * k - 0.1, 204 * k - 0.1, 34 * k), 0.36, 0.06, 5), fis(C.naranja, 0.3, 0, { emissive: C.naranja, emissiveIntensity: 0.12 })); cuerpo.position.set(0, (256 - 314) * k, 0.2); I.add(cuerpo);
    const play = mesh(extr(new THREE.Shape([P2(222, 268), P2(222, 364), P2(308, 316)]), 0.14, 0.03), fis(0x14161a, 0.25, 0.3)); play.position.z = 0.46; I.add(play);
    const h = P2(100, 209), brazo = new THREE.Group(), rel = (x, y) => P2(x, y).sub(h), arm = mesh(extr(new THREE.Shape([rel(92, 178), rel(396, 108), rel(412, 170), rel(108, 240)].reverse()), 0.4, 0.05, 4), fis(C.amarillo, 0.3, 0, { emissive: C.amarillo, emissiveIntensity: 0.12 })); brazo.add(arm);
    for (const q of [[[168, 161], [208, 152], [236, 202], [196, 211]], [[264, 139], [304, 130], [332, 180], [292, 189]]]) { const m = mesh(extr(new THREE.Shape(q.map((p) => rel(...p)).reverse()), 0.5, 0.008), fis(0x1d1a16, 0.35)); brazo.add(m); } brazo.position.set(h.x, h.y, 0.22); I.add(brazo); cuerpo.visible = play.visible = brazo.visible = false;   // el ícono es el de la marca de cada uno
    if (cfg.logo) { const x = foto(cfg.logo, 0, 0), r = x.image.width / x.image.height, q = new THREE.Mesh(new THREE.PlaneGeometry(3.2 * Math.min(1, r), 3.2 / Math.max(1, r)), new THREE.MeshBasicMaterial({ map: x, transparent: true })); q.position.z = 0.02; I.add(q); }
    else { const q = texto(String(cfg.texto || 'T').trim()[0].toUpperCase(), 2.3, 0.35, fis(C.naranja, 0.3, 0, { emissive: C.naranja, emissiveIntensity: 0.15 }), fis(C.amarillo, 0.35)); q.position.z = 0.15; I.add(q); }
    const L = letras(cfg.texto || 'Tu marca', 1.22, 0.2, fis(C.claro, 0.28, 0, { emissive: C.claro, emissiveIntensity: 0.12, transparent: true }), fis(C.naranja, 0.4, 0, { transparent: true }), F8, 0.02), S = letras(cfg.lema || ' ', 0.44, 0.06, fis(C.amarillo, 0.3, 0, { emissive: C.amarillo, emissiveIntensity: 0.2 }), fis(C.naranja, 0.4), F6, 0.06); e.mundo.add(L, S);
    for (const G of [L, S]) for (const m of G.children) m.material = m.material.map((x) => { const q = x.clone(); q.transparent = true; return q; });
    const on = [onda(C.naranja), onda(C.amarillo)]; e.mundo.add(...on); const fl = new THREE.PointLight(0xffb070, 0, 20); fl.position.set(0, 2, 3.5); e.mundo.add(fl); const bor = new THREE.PointLight(0x6d9bff, 60, 16); bor.position.set(4, 2.5, -3); e.mundo.add(bor); const P = polvo(380, [22, 12, 16], 8, 0.032, 8); e.mundo.add(P); const cla = 1.5;
    return ({ ...e, mover: (t) => {
      const v0 = sale(0, 1.35, t, 3), sube = eio(1.75, 2.75, t, 3); I.position.set(0, mez(0.1, 1.15, sube), mez(-7, 0, v0)); I.rotation.set(mez(0.7, 0, v0) + Math.sin(t * 0.8) * 0.05, mez(-7.2, 0, v0) + Math.sin(t * 0.7) * 0.24 * ss(1.6, 3, t) , mez(0.6, 0, v0)); I.scale.setScalar(mez(1, 0.62, sube) * (1 + 0.07 * (t > cla ? Math.exp(-(t - cla) * 7) * Math.cos((t - cla) * 22) : 0)));
      const ab = 0.5 * eio(0.6, 1.3, t, 3) * (1 - entra(cla - 0.13, cla, t, 2)); brazo.rotation.z = ab - 0.226 * (t < cla ? 0 : Math.exp(-(t - cla) * 9) * Math.cos((t - cla) * 26)) * 0.5;
      on.forEach((q, i) => { q.position.set(0, 0.2, -0.8); q.userData.en(t, cla + i * 0.08, 7 - i * 2, 1.0); }); fl.intensity = t > cla ? 160 * Math.exp(-(t - cla) * 6) : 0;
      const salir = (G, t0, paso, y, z) => G.children.forEach((m, i) => { const a = t0 + i * paso, q = sale(a, a + 1.0, t, 3); m.position.set(m.userData.x * mez(1.12, 1, q), y - (1 - q) * 0.35, z - (1 - q) * 3.2); m.rotation.set((1 - q) * -0.8, (1 - q) * 0.6, 0); m.visible = q > 0.001; for (const x of m.material) x.opacity = ss(0, 0.7, q); });
      salir(L, 1.95, 0.075, -1.0, 0.3); salir(S, 3.0, 0.035, -2.2, 0.45); P.position.y = t * 0.08;
      const s = t > cla ? 0.09 * Math.exp(-(t - cla) * 9) : 0; return { p: V(mez(-1.6, 0.35, ss(0, 4, t)) + Math.sin(t * 0.5) * 0.25, mez(0.9, 0.25, ss(0, 3, t)), mez(6.4, 9.6, eio(1.5, 3.0, t, 3)) - 0.5 * ss(3, D, t)).add(temblor(t, s)), m: V(0, mez(0.1, -0.12, sube), 0), fov: 38, foco: mez(6.0, 9.1, eio(1.5, 2.9, t, 3)) - 0.5 * ss(3, D, t), ap: mez(0.16, 0.11, sube), giro: mez(-0.25, 0, sale(0, 1.2, t)), ex: 1 + 0.5 * (t > cla ? Math.exp(-(t - cla) * 14) : 0), negro: ss(D - 0.7, D - 0.05, t) };
    } });
  } };

  /* Una captura o foto como tablero 3D, con un cursor que hace clic en los puntos indicados. */
  tipos.producto = { dur: 4, eventos: (cfg) => (cfg.clics || []).slice(0, 4).map((q, i, a) => ['clic', 0.9 + i * 2.3 / a.length, 0.2]), hacer: (cfg) => {
    const e = nueva(0.7), x = foto(cfg.imagen, 0, 1), im = x.image, r = im && im.width ? im.width / im.height : 16 / 9, w = Math.min(7.4, 4.5 * r), h = w / r; conPiso(e, -2.75, 0.84, 0.04);
    const G = new THREE.Group(); e.mundo.add(G); const b = mesh(extr(forma(w + 0.24, h + 0.24, 0.2), 0.16, 0.04), fis(0x1b1e25, 0.3, 0.4)); b.position.z = -0.13; const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: x })); q.position.z = 0.012; G.add(b, q);
    const at = (c) => V((c[0] - 0.5) * w, (0.5 - c[1]) * h, 0.35), pts = (cfg.clics || []).slice(0, 4).map(at), n = pts.length, cu = cursor(C.naranja, cfg.nombre || ''), on = pts.map((p, i) => { const o = onda(i % 2 ? C.amarillo : C.naranja); o.position.copy(p).setZ(0.08); G.add(o); return o; }); cu.visible = n > 0; G.add(cu);
    if (cfg.texto) { const m = texto(cfg.texto, 1.5, 0.45, fis(C.claro, 0.3), fis(C.naranja, 0.35, 0, { emissive: C.naranja, emissiveIntensity: 0.5 }), F8, 0.03, 11); m.position.set(0, h / 2 + 1.25, -0.9); e.mundo.add(m); }
    e.mundo.add(polvo(360, [20, 11, 16], 12, 0.03, 8)); const tc = pts.map((_, i) => 0.9 + i * 2.3 / n);
    const donde = (t) => { let p = V(w * 0.6, -h * 0.7, 2.2); for (let i = 0; i < n; i++) p = vmez(p, pts[i], eio(tc[i] - 0.6, tc[i] - 0.06, t, 3)); return p; };
    return { ...e, cuadro: cfg.imagen ? null : (t, g) => M.pintar(g, [1]), mover: (t) => {
      const c = donde(t); cu.position.copy(c); let k = 0; tc.forEach((a, i) => { on[i].userData.en(t, a, 1.5, 0.6); k += Math.exp(-((t - a) ** 2) / 0.003); }); cu.scale.setScalar(1.15 * (1 - 0.2 * k)); cu.rotation.set(0.05, -0.2 + Math.sin(t * 2) * 0.08, 0);
      G.rotation.y = mez(0.42, -0.2, ss(0, 4, t)); G.rotation.x = mez(-0.1, 0.02, ss(0, 2, t));
      const a = ss(2.4, 3.6, t), m = vmez(V(-w * 0.18, h * 0.12, 0), c.clone().multiplyScalar(0.55).setZ(0), n ? ss(0.2, 0.9, t) : 0);
      return { p: vmez(V(mez(-2.8, 1.6, ss(0, 2.6, t)), mez(1.5, 0.3, ss(0, 2.4, t)), mez(5.0, 6.0, t / 2.6)), V(0.6, 0.7, cfg.texto ? 11 : 9.9), a), m: vmez(m, V(0, cfg.texto ? 0.8 : 0, 0), a), fov: 40, foco: V(m.x * (1 - a), m.y * (1 - a), 0.1), ap: mez(0.09, 0.05, a), yaw: barrido(t, 4, 1.4), giro: mez(-0.1, 0.02, ss(0, 2.4, t)) };
    } };
  } };

  /* Frase grande: cada palabra llega desde el fondo con su golpe. */
  const partir = (s) => { const p = String(s || 'Tu frase').trim().split(/\s+/); return p.length > 6 ? [...p.slice(0, 5), p.slice(5).join(' ')] : p; };
  tipos.frase = { dur: 3, eventos: (cfg) => { const p = partir(cfg.texto); return p.map((_, i) => [i === p.length - 1 ? 'golpe' : 'pop', 0.3 + i * 1.3 / p.length, i % 2 ? 0.4 : -0.4]); }, hacer: (cfg) => {
    const e = nueva(0.7), p = partir(cfg.texto), n = p.length, alto = n > 4 ? 0.95 : n > 2 ? 1.25 : 1.6; conPiso(e, -(n * alto * 1.25) / 2 - 0.5, 0.85, 0.05);
    const ms = p.map((s, i) => { const u = i === n - 1, m = texto(s, alto, 0.4, fis(u ? C.naranja : C.claro, 0.28, 0, u ? { emissive: C.naranja, emissiveIntensity: 0.2 } : {}), fis(u ? C.amarillo : C.naranja, 0.35, 0, { emissive: u ? C.amarillo : C.naranja, emissiveIntensity: 0.4 }), F8, 0.03, 9.4); e.mundo.add(m); return m; });
    e.mundo.add(polvo(420, [22, 12, 20], 13, 0.035, 9)); const D = 3;
    return { ...e, mover: (t) => {
      let g = 0; ms.forEach((m, i) => { const a = 0.05 + i * 1.3 / n, k = sale(a, a + 0.5, t, 4), l = i % 2 ? 1 : -1; m.visible = t > a; m.position.set(l * (1 - k) * 5, ((n - 1) / 2 - i) * alto * 1.25, (1 - k) * -14 + (i === n - 1 ? 0.35 : 0)); m.rotation.set(0, l * (1 - k) * 1.6, 0); if (t > a + 0.25) g += Math.exp(-(t - a - 0.25) * 12); });
      const a = mez(-0.38, 0.3, ss(0, D, t)); return { p: V(Math.sin(a) * 9.6, mez(-0.5, 0.8, ss(0, D, t)), Math.cos(a) * 9.6).add(temblor(t, g * 0.04)), m: V(0, 0, 0), fov: 42, foco: 9.4, ap: 0.13, pit: barrido(t, D, 1.3), giro: mez(0.06, -0.04, t / D) };
    } };
  } };

  return { tipos, nueva, conPiso, foto, M };
}
