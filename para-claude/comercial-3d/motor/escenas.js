/* Arma la película a partir de comercial.json: tiempos, imágenes, voz y sonidos. */
import * as base from './base.js';
import { crearTipos } from './tipos.js';
const { THREE, C } = base, es = (n) => `Escena ${n + 1}: `;

export async function crear(R, { cfg, voces: archivos, propias }) {
  for (const [k, v] of Object.entries(cfg.colores || {})) { if (!(k in C)) throw new Error(`Color desconocido "${k}". Hay: ${Object.keys(C).join(', ')}.`); if (!/^#[0-9a-f]{6}$/i.test(v)) throw new Error(`El color "${k}" debe ser como #ff7a45.`); C[k] = parseInt(v.slice(1), 16); }
  const fotos = new Map(), informe = [];
  for (const [i, e] of cfg.escenas.entries()) for (const f of [e.imagen, e.logo, ...(e.imagenes || [])].filter(Boolean)) {
    if (fotos.has(f)) continue;
    const r = await fetch('../proyecto/' + String(f).split(/[\\/]/).filter((q) => q && q !== '.').map(encodeURIComponent).join('/')); if (!r.ok) throw new Error(es(i) + `no encuentro la imagen "${f}" junto a comercial.json.`);
    let b; try { b = await createImageBitmap(await r.blob()); } catch (x) { throw new Error(es(i) + `"${f}" no es una imagen que se pueda leer (usa PNG, JPG o WEBP).`); }
    const k = Math.min(1, 2048 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; fotos.set(f, t);
  }
  const caja = crearTipos(R, fotos), { tipos } = caja;
  if (propias) Object.assign(tipos, (await import('../proyecto/propias.js')).default({ ...base, ...caja }));

  const oc = new OfflineAudioContext(2, 1, 48000), leer = async (f) => oc.decodeAudioData(await (await fetch('../proyecto/' + f)).arrayBuffer());
  const escenas = [], eventos = [], voces = []; let t = 0, golpeFinal = null;
  for (const [i, e] of cfg.escenas.entries()) {
    const tipo = Object.prototype.hasOwnProperty.call(tipos, e.tipo) && tipos[e.tipo]; if (!tipo) throw new Error(es(i) + `no existe el tipo "${e.tipo}". Hay: ${Object.keys(tipos).join(', ')}.`);
    const v = archivos[i] ? await leer(archivos[i]) : null, vozEn = e.vozEn === undefined ? 0.35 : e.vozEn;
    const dur = e.dur || Math.max(tipo.dur, v ? Math.ceil((vozEn + v.duration + 0.3) * 2) / 2 : 0); if (!(dur >= 1 && dur <= 20)) throw new Error(es(i) + '"dur" va de 1 a 20 segundos.');
    const k = tipo.dur / dur, s = tipo.hacer(e), ini = t;   // la animación se estira o se aprieta para calzar con la duración
    escenas.push({ ...s, tipo: e.tipo, ini, dur, mover: (q, g, n) => s.mover(q * k, g, n), ...(s.cuadro ? { cuadro: (q, g) => s.cuadro(q * k, g) } : {}) });
    if (i) eventos.push(['barre', ini, i % 2 ? 1 : -1]);
    const ev = typeof tipo.eventos === 'function' ? tipo.eventos(e) : tipo.eventos || []; for (const [n, q, p] of ev) eventos.push([n, ini + q / k, p || 0]);
    for (const [n, q, p] of e.sonidos || []) eventos.push([n, ini + q, p || 0]);
    if (e.tipo === 'cierre') golpeFinal = ini + 1.5 / k;
    if (v) { voces.push({ inicio: ini + vozEn, buffer: v }); if (vozEn + v.duration > dur + 0.1) informe.push(`AVISO ${es(i)}la voz dura ${v.duration.toFixed(1)} s y se pasa de la escena (${dur} s).`); }
    informe.push(`${es(i)}${e.tipo}, de ${ini.toFixed(1)} a ${(ini + dur).toFixed(1)} s${v ? `, voz de ${v.duration.toFixed(1)} s` : ''}`); t += dur;
  }
  if (t > 180) throw new Error('El video dura más de 3 minutos.');
  return { escenas, total: t, eventos, voces, golpeFinal, informe, musica: cfg.musica ? await leer(encodeURIComponent(cfg.musica)).catch(() => { throw new Error(`No pude leer la música "${cfg.musica}".`); }) : null };
}
