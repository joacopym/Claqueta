import * as THREE from 'three';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export { THREE, RoundedBoxGeometry };

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const pr = (a, b, t) => lim((t - a) / (b - a));
export const ss = (a, b, t) => { const x = pr(a, b, t); return x * x * (3 - 2 * x); };
export const sale = (a, b, t, p = 3) => 1 - (1 - pr(a, b, t)) ** p;
export const entra = (a, b, t, p = 3) => pr(a, b, t) ** p;
export const eio = (a, b, t, p = 4) => { const x = pr(a, b, t); return x < 0.5 ? 0.5 * (2 * x) ** p : 1 - 0.5 * (2 - 2 * x) ** p; };
export const rebote = (a, t, w = 14, k = 6) => (t <= a ? 0 : 1 - Math.exp(-k * (t - a)) * Math.cos(w * (t - a)));
export const mez = (a, b, k) => a + (b - a) * k;
export const vmez = (a, b, k) => a.clone().lerp(b, k);
export const azar = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const temblor = (t, a) => V(Math.sin(t * 71) * a, Math.sin(t * 93 + 1) * a, 0);
/** Barrido de cámara: entra girando desde un lado y sale acelerando hacia el otro. */
export const barrido = (t, dur, k, ent = 0.38, sal = 0.26) => k * (1 - sale(0, ent, t, 4)) - k * entra(dur - sal, dur, t, 3);

export const C = { naranja: 0xff7a45, amarillo: 0xffd166, azul: 0x5b8cff, verde: 0x2fd6a8, rosa: 0xff4f9a, morado: 0xa56cff, tinta: 0x14161a, claro: 0xf2efe9 };
export const std = (color, r = 0.4, m = 0, x = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...x });
export const fis = (color, r = 0.3, m = 0, x = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: r, metalness: m, clearcoat: 1, clearcoatRoughness: 0.12, ...x });
export const luz = (color, k = 1, x = {}) => { const m = new THREE.MeshBasicMaterial({ color, ...x }); m.color.multiplyScalar(k); return m; };
export const mesh = (g, m, p) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; if (p) q.position.copy(p); return q; };

const ab = async (f) => (await fetch(new URL(f, import.meta.url))).arrayBuffer();
const fuente = async (w) => new Font(new TTFLoader().parse(await ab(`fuentes/sora-${w}.ttf`)));
export const F8 = await fuente(800), F6 = await fuente(600);
for (const w of [600, 800]) { const f = new FontFace('Sora', await ab(`fuentes/sora-${w}.ttf`), { weight: String(w) }); await f.load(); document.fonts.add(f); }
/** Texto extruido y centrado. frente + canto. */
export function texto(s, tam, prof, frente, canto, f = F8, bisel = 0.03, max = tam * 6.4) {
  s = String(s);
  const g = new TextGeometry(s, { font: f, size: tam, depth: prof, curveSegments: 7, bevelEnabled: true, bevelThickness: tam * bisel, bevelSize: tam * bisel * 0.7, bevelSegments: 2 });
  g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.max.x + b.min.x) / 2, -tam * 0.36, -prof / 2); const k = Math.min(1, max / (b.max.x - b.min.x)); g.scale(k, k, k); const m = mesh(g, [frente, canto]); m.userData.ancho = (b.max.x - b.min.x) * k; return m;
}
/** Letras sueltas en su lugar, para animarlas una por una. */
export function letras(s, tam, prof, frente, canto, f = F8, extra = 0, max = 9) {
  s = String(s); const total = [...s].reduce((q, ch) => q + (f.data.glyphs[ch] || f.data.glyphs['?']).ha * tam / f.data.resolution + extra, 0); if (total > max) { tam *= max / total; prof *= max / total; extra *= max / total; }
  const G = new THREE.Group(), d = f.data, k = tam / d.resolution; let x = 0;
  for (const ch of s) {
    const a = (d.glyphs[ch] || d.glyphs['?']).ha * k;
    if (ch !== ' ') { const g = new TextGeometry(ch, { font: f, size: tam, depth: prof, curveSegments: 8, bevelEnabled: true, bevelThickness: tam * 0.025, bevelSize: tam * 0.018, bevelSegments: 2 }); g.translate(-a / 2, -tam * 0.36, -prof / 2); const m = mesh(g, [frente, canto]); m.position.x = x + a / 2; m.userData.x = x + a / 2; G.add(m); }
    x += a + extra;
  }
  const w = x - extra; for (const m of G.children) { m.position.x -= w / 2; m.userData.x -= w / 2; } G.userData.ancho = w; return G;
}
export function lienzo(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
export function forma(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
export const extr = (s, d, b = 0.03, seg = 3) => { const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: seg, curveSegments: 14 }); g.translate(0, 0, -d / 2); return g; };

/* ---------- Cursores 3D ---------- */
const fl = new THREE.Shape([[0, 0], [0, -1.62], [0.38, -1.27], [0.66, -1.9], [0.98, -1.76], [0.7, -1.14], [1.2, -1.12]].map((p) => new THREE.Vector2(...p)));
const gFl = extr(fl, 0.16, 0.05);
export function cursor(color, nombre) {
  const G = new THREE.Group(), a = mesh(gFl, fis(color, 0.28, 0, { emissive: color, emissiveIntensity: 0.55 })); a.scale.setScalar(0.42); G.add(a);
  const bo = mesh(extr(new THREE.Shape(fl.getPoints().map((p) => new THREE.Vector2((p.x - 0.35) * 1.22 + 0.35, (p.y + 0.95) * 1.16 - 0.95))), 0.1, 0.05), std(0xffffff, 0.4, 0, { emissive: 0xffffff, emissiveIntensity: 0.35 })); bo.scale.setScalar(0.42); bo.position.z = -0.035; G.add(bo);
  if (nombre) {
    const cw = 40 + nombre.length * 33, w = cw / 150; const t = lienzo(cw * 2, 144, (g, W, H) => { g.fillStyle = '#' + new THREE.Color(color).getHexString(); g.fillRect(0, 0, W, H); g.fillStyle = '#0b0c10'; g.font = '800 74px Sora'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(nombre, W / 2, H / 2 + 4); });
    const p = mesh(extr(forma(w, 0.44, 0.2), 0.08, 0.02), fis(color, 0.35, 0, { emissive: color, emissiveIntensity: 0.35 })), q = mesh(new THREE.PlaneGeometry(w * 0.92, 0.36), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    q.castShadow = false; q.position.z = 0.065; const E = new THREE.Group(); E.add(p, q); E.position.set(0.62 + w / 2, -0.86, 0.02); G.add(E); G.userData.et = E;
  }
  return G;
}
/** Onda de luz que sale de un clic. */
export function onda(color) { const m = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 96), luz(color, 3, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.visible = false; m.userData.en = (t, t0, tam = 1, d = 0.5) => { const k = (t - t0) / d; m.visible = k > 0 && k < 1; if (m.visible) { m.scale.setScalar(tam * (0.1 + 0.9 * (1 - (1 - k) ** 3))); m.material.opacity = (1 - k) ** 1.5; } }; return m; }

export const LENTE = { F: { value: 1 }, a: { value: 0 }, g: { value: 1 } };   // foco, apertura y separación entre tomas
/* ---------- Polvo luminoso: da profundidad y bokeh ---------- */
export function polvo(n, caja, semilla = 1, tam = 0.02, brillo = 5) {
  const p = new Float32Array(n * 3), c = new Float32Array(n * 3), paleta = [C.naranja, C.amarillo, C.azul, C.claro].map((q) => new THREE.Color(q));
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) p[i * 3 + k] = (azar(i * 3 + k + semilla * 77) - 0.5) * caja[k]; const q = paleta[Math.floor(azar(i + semilla * 9) * 4)], b = brillo * (0.15 + azar(i * 5 + semilla) ** 3); c.set([q.r * b, q.g * b, q.b * b], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.PointsMaterial({ size: tam, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { lF: LENTE.F, lA: LENTE.a, lG: LENTE.g }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float lF,lA,lG;').replace('#include <logdepthbuf_vertex>', 'float lz=max(.05,-mvPosition.z);float ls=max(gl_PointSize,abs(1./lF-1./lz)*lA*2.*lG);vColor*=pow(gl_PointSize/ls,2.)*(ls>gl_PointSize?1.6:1.);gl_PointSize=ls;\n#include <logdepthbuf_vertex>'); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if(length(gl_PointCoord-.5)>.5)discard;\n#include <opaque_fragment>'); };
  const P = new THREE.Points(g, m); P.frustumCulled = false; return P;
}

/* ---------- Luz de estudio ---------- */
export function estudio(R, tiras) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x050506);
  for (const [x, y, z, w, h, c, k] of tiras) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), luz(c, k, { side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
  const p = new THREE.PMREMGenerator(R), t = p.fromScene(s, 0.02).texture; p.dispose(); return t;
}

/* ---------- Mundos: las "tomas" que se ven dentro de las pantallas ---------- */
export function mundos(R) {
  const FS = `varying vec2 u;uniform float t;uniform int k;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){vec2 p=(u-.5)*vec2(16./9.,1.)*2.;vec3 c;
if(k==0){float hz=-.12;float sol=smoothstep(.36,.345,length(p-vec2(.25,.16)));c=mix(vec3(1.,.42,.16),vec3(.16,.06,.28),smoothstep(hz,1.,p.y));c+=vec3(1.,.55,.2)*.5*exp(-3.*length(p-vec2(.25,.16)));c=mix(c,vec3(1.6,1.05,.5),sol*step(hz,p.y));c=mix(c,vec3(.55,.16,.25),.7*smoothstep(.5,.75,fb(p*vec2(1.5,6.)+t*.05))*step(hz,p.y));
 if(p.y<hz){float d=1./(hz-p.y+.02);float w=n(vec2(p.x*d*1.4,d*2.+t*1.5));c=mix(vec3(.08,.03,.15),vec3(.8,.3,.18),exp(-(hz-p.y)*2.5));c+=vec3(1.6,.8,.3)*smoothstep(.62,.9,w)*exp(-pow((p.x-.25)*2.2,2.));}
 float m=hz+.24*fb(vec2(p.x*2.+4.,1.))-.02;if(p.y<m&&p.y>hz)c=vec3(.12,.04,.14);}
else if(k==1){c=mix(vec3(.02,.1,.16),vec3(.005,.01,.05),u.y);c+=step(.9975,h(floor(p*220.)))*.9;float a=fb(vec2(p.x*1.6+t*.12,1.+t*.06));float b=p.y-.1-a*.7;c+=vec3(.1,1.,.6)*exp(-b*b*22.)*(.5+.5*n(vec2(p.x*22.+t,2.)))+vec3(.5,.2,.9)*.55*exp(-(b-.28)*(b-.28)*12.);
 for(int i=0;i<4;i++){float f=float(i);float m=-.15-.2*f+(.55-.08*f)*fb(vec2(p.x*(1.2+f*.6)+f*9.+t*.03*(f+1.),f));if(p.y<m)c=mix(vec3(.05,.2,.25),vec3(.004,.012,.02),(f+.6)/4.);}}
else if(k==2){c=mix(vec3(.55,.05,.45),vec3(.02,.01,.1),smoothstep(-.1,.8,p.y));float s=length(p-vec2(0.,.22));c=mix(c,mix(vec3(1.7,.25,.6),vec3(1.7,1.1,.25),smoothstep(-.1,.55,p.y))*step(.32,fract(p.y*16.)+smoothstep(.0,.4,p.y)),smoothstep(.42,.41,s));
 for(int i=0;i<3;i++){float f=float(i);float x=p.x*(5.+f*2.)+f*13.;float b=-.12+.42*h(vec2(floor(x),f))*(.35+abs(p.x)*.75);if(p.y<b){vec2 q=fract(vec2(x,p.y)*vec2(5.,26.));c=vec3(.03,.01,.08)+vec3(.2,.9,1.)*step(.72,h(floor(vec2(x,p.y)*vec2(5.,26.))))*step(.25,q.x)*step(.3,q.y)*(.4+.3*f);}}
 if(p.y<-.12){float d=1./(-.12-p.y+.015);vec2 g=abs(fract(vec2(p.x*d*.6,d*.5+t*1.6))-.5);c=vec3(.03,.0,.08)+vec3(.95,.15,.85)*(smoothstep(.45,.5,g.x)+smoothstep(.42,.5,g.y))*exp(-d*.045);}}
else if(k==3){c=mix(vec3(.95,.5,.25),vec3(.1,.14,.32),smoothstep(-.3,.9,p.y));vec2 q=p-vec2(-.55,.38);float r=length(q);if(r<.42){float l=clamp(dot(normalize(vec3(q,sqrt(max(0.,.1764-r*r)))),normalize(vec3(.7,.35,.5))),0.,1.);c=mix(vec3(.2,.12,.22),vec3(1.,.72,.5),fb(q*vec2(3.,14.)))*(.1+l*1.3);}
 float e=length(q*mat2(.95,.3,-1.5,4.75));c+=vec3(.95,.75,.55)*.6*smoothstep(.06,.0,abs(e-.66))*(1.-step(r,.42)*step(0.,q.y+q.x*.3));
 for(int i=0;i<3;i++){float f=float(i);float m=-.28-.22*f+.22*sin(p.x*(1.4+f*.5)+f*2.+t*.08)+.05*fb(p*4.+f);if(p.y<m)c=mix(vec3(.75,.33,.2),vec3(.16,.05,.1),(f+smoothstep(0.,.5,m-p.y))/3.);}}
else{float z=t*.6;c=mix(vec3(.55,.75,1.),vec3(.08,.2,.55),u.y);float f=fb(p*1.8+vec2(z,0.))*.6+fb(p*4.2+vec2(z*1.7,3.))*.4;c=mix(c,vec3(1.1,.95,.9),smoothstep(.42,.72,f+(.2-p.y)*.25));c=mix(c,vec3(.45,.4,.6),.55*smoothstep(.55,.9,fb(p*2.+vec2(z,-.35))));}
gl_FragColor=vec4(c,1.);}`;
  const m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FS, uniforms: { t: { value: 0 }, k: { value: 0 } }, depthTest: false }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), s = new THREE.Scene(), c = new THREE.Camera(); q.frustumCulled = false; s.add(q);
  const T = [0, 1, 2, 3, 4].map(() => new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8, depthBuffer: false }));
  return { tex: T.map((x) => x.texture), pintar: (t, cuales = [0, 1, 2, 3, 4]) => { for (const i of cuales) { m.uniforms.t.value = t + i * 3; m.uniforms.k.value = i; R.setRenderTarget(T[i]); R.render(s, c); } } };
}
