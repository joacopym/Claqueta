/* Render por acumulación: cada cuadro suma N tomas con la lente y el obturador movidos. Así el desenfoque de foco y de movimiento son reales. */
import * as THREE from 'three';
import { crear } from './escenas.js';
import { LENTE } from './base.js';
const api = async (q, body) => { const r = await fetch('../api/' + q, { method: 'POST', body }); if (!r.ok) throw new Error('El motor se detuvo en ' + q); return r; };
const datos = await (await api('datos')).json(), { cal } = datos, W = cal.w, H = W * 9 / 16, FPS = cal.fps, N = cal.n, OBT = 0.55;
const $ = (q) => document.getElementById(q);

const canvas = document.createElement('canvas');
const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
R.setPixelRatio(1); R.setSize(W, H, false); R.autoClear = false; R.toneMapping = THREE.NoToneMapping;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.shadowMap.autoUpdate = false;
const rt = (w, h, type, depth) => new THREE.WebGLRenderTarget(w, h, { type, depthBuffer: !!depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
const gl = R.getContext(); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');
const toma = rt(W, H, THREE.HalfFloatType, true); toma.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType); const suma = rt(W, H, THREE.FloatType);
const niveles = []; for (let i = 0, w = W >> 1, h = H >> 1; i < 5; i++, w >>= 1, h >>= 1) niveles.push([rt(w, h, THREE.HalfFloatType), rt(w, h, THREE.HalfFloatType)]);

const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const paso = (fs_, un, extra) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;' + fs_, uniforms: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, ...extra });
const mSuma = paso('uniform sampler2D t,z;uniform float k,F,a,s;uniform vec2 p;float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233))+s)*43758.5453);}void main(){float d=texture2D(z,u).r;float D=.03*260./(260.-d*(260.-.03));float r=min(abs(1./F-1./D)*a*2.,.12);float an=6.2832*h(gl_FragCoord.xy),q=sqrt(h(gl_FragCoord.yx+7.));vec3 c=texture2D(t,u+vec2(cos(an),sin(an))*q*r*p).rgb;if(!(c.r>=0.&&c.g>=0.&&c.b>=0.))c=vec3(0.);gl_FragColor=vec4(min(c,vec3(14.))*k,1.);}', { t: toma.texture, z: toma.depthTexture, k: 1 / N, F: 1, a: 0, s: 0, p: new THREE.Vector2() }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
const mBaja = paso('uniform sampler2D t;uniform vec2 p;uniform float c;void main(){vec3 s=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec3 q=texture2D(t,u+vec2(float(x),float(y))*p).rgb;float l=max(q.r,max(q.g,q.b));s+=q*mix(1.,smoothstep(.75,1.6,l),c);}gl_FragColor=vec4(s/9.,1.);}', { t: null, p: new THREE.Vector2(), c: 1 });
const mGau = paso('uniform sampler2D t;uniform vec2 d;void main(){vec3 s=texture2D(t,u).rgb*.227;s+=(texture2D(t,u+d*1.385).rgb+texture2D(t,u-d*1.385).rgb)*.316;s+=(texture2D(t,u+d*3.231).rgb+texture2D(t,u-d*3.231).rgb)*.0703;gl_FragColor=vec4(s,1.);}', { t: null, d: new THREE.Vector2() });
const mFin = paso(`uniform sampler2D t,b0,b1,b2,b3,b4;uniform float s,ex,ab,ne;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+s)*43758.5453);}
vec3 g(vec2 q){return texture2D(b0,q).rgb*.30+texture2D(b1,q).rgb*.25+texture2D(b2,q).rgb*.2+texture2D(b3,q).rgb*.15+texture2D(b4,q).rgb*.12;}
void main(){vec2 c=u-.5;float r=dot(c,c);vec2 a=c*r*ab;vec3 x=vec3(texture2D(t,u+a).r,texture2D(t,u).g,texture2D(t,u-a).b);
x+=g(u)*.55;x*=ex*(1.-r*.85);x=mix(x,.72+.28*tanh((x-.72)/.28),step(.72,x));
x=mix(x*12.92,1.055*pow(max(x,1e-5),vec3(1./2.4))-.055,step(.0031308,x));
x+=(h(gl_FragCoord.xy)-.5)*(.022*(1.-ne)+.004);gl_FragColor=vec4(x*(1.-ne),1.);}`, { t: suma.texture, b0: niveles[0][0].texture, b1: niveles[1][0].texture, b2: niveles[2][0].texture, b3: niveles[3][0].texture, b4: niveles[4][0].texture, s: 0, ex: 1, ab: 0.012, ne: 0 });
const pasar = (m, dst) => { quad.material = m; R.setRenderTarget(dst); R.render(qs, qc); };

const pelicula = await crear(R, datos);
const { escenas, total, eventos, voces, golpeFinal, musica } = pelicula;
const escenaEn = (t) => { let e = escenas[0]; for (const q of escenas) if (t >= q.ini) e = q; return e; };
// puntos de la lente (espiral) y orden del obturador mezclado, para que no se noten copias
const PHI = Math.PI * (3 - Math.sqrt(5)), lente = [], orden = [];
for (let i = 0; i < N; i++) { lente.push([Math.sqrt((i + 0.5) / N) * Math.cos(i * PHI), Math.sqrt((i + 0.5) / N) * Math.sin(i * PHI)]); let k = i, f = 0, b = 0.5; while (k) { f += b * (k & 1); k >>= 1; b /= 2; } orden.push(f); }
const h2 = (i, b) => { let f = 0, q = 1 / b; while (i) { f += q * (i % b); i = Math.floor(i / b); q /= b; } return f; };
const cam = new THREE.PerspectiveCamera(35, W / H, 0.03, 260), v = new THREE.Vector3(), der = new THREE.Vector3(), arr = new THREE.Vector3();
const negro = new THREE.Color(0);

function cuadro(t) {
  const e0 = escenaEn(t), e1 = escenaEn(t + OBT / FPS);
  for (const e of new Set([e0, e1])) if (e.cuadro) e.cuadro(t - e.ini, t);
  R.setRenderTarget(suma); R.setClearColor(negro, 1); R.clear();
  let c;
  for (let i = 0; i < N; i++) {
    const ts = t + orden[i] * OBT / FPS, e = escenaEn(ts);
    c = e.mover(ts - e.ini, ts, i);   // { p, m, fov, foco, ap, giro }
    cam.fov = c.fov || 35; cam.position.copy(c.p); cam.up.set(0, 1, 0); cam.lookAt(c.m); cam.rotateZ(c.giro || 0); cam.rotateY(c.yaw || 0); cam.rotateX(c.pit || 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    der.setFromMatrixColumn(cam.matrixWorld, 0); arr.setFromMatrixColumn(cam.matrixWorld, 1); v.setFromMatrixColumn(cam.matrixWorld, 2).negate();
    const F = Math.max(0.1, c.foco.isVector3 ? v.dot(c.foco.clone().sub(cam.position)) : c.foco), lx = lente[i][0] * c.ap, ly = lente[i][1] * c.ap, P = cam.projectionMatrix.elements, P0 = P[0], P5 = P[5]; LENTE.F.value = F; LENTE.a.value = c.ap; LENTE.g.value = P5 * H * 0.5 * 1.7 / Math.sqrt(N);
    cam.position.addScaledVector(der, lx).addScaledVector(arr, ly); cam.updateMatrixWorld();
    P[8] -= P[0] * lx / F + (h2(i + 1, 2) - 0.5) * 2 / W * 1.2; P[9] -= P[5] * ly / F + (h2(i + 1, 3) - 0.5) * 2 / H * 1.2; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    R.setRenderTarget(toma); R.setClearColor(negro, 1); R.clear();
    if (i % 5 === 0) R.shadowMap.needsUpdate = true;
    if (e.piso) {   // reflejo borroso: el mundo dado vuelta, con la inclinación un poco distinta en cada toma
      const a = (h2(i + 1, 5) - 0.5) * e.piso.borroso, b = (h2(i + 1, 7) - 0.5) * e.piso.borroso;
      e.mundo.scale.y = -1; e.mundo.rotation.set(a, 0, b); e.mundo.position.y = 2 * e.piso.y; e.piso.malla.visible = false; e.mundo.updateMatrixWorld(true); R.render(e.escena, cam);
      e.mundo.scale.y = 1; e.mundo.rotation.set(0, 0, 0); e.mundo.position.y = 0; e.mundo.updateMatrixWorld(true);
      e.mundo.visible = false; e.piso.malla.visible = true; R.clearDepth(); const fo = e.escena.background; e.escena.background = null; R.render(e.escena, cam); e.mundo.visible = true; e.piso.malla.visible = false; R.clearDepth();
      R.render(e.escena, cam); e.escena.background = fo;
    } else R.render(e.escena, cam);
    const U = mSuma.uniforms; U.F.value = F; U.a.value = c.ap; U.s.value = i * 1.37 + (t * 31.7) % 9; U.p.value.set(P0 * 0.5, P5 * 0.5).multiplyScalar(0.95 / Math.sqrt(N)); pasar(mSuma, suma);
  }
  let src = suma.texture, w = W, h = H;
  niveles.forEach(([a, b], i) => {
    mBaja.uniforms.t.value = src; mBaja.uniforms.p.value.set(1 / w, 1 / h); mBaja.uniforms.c.value = i ? 0 : 1; pasar(mBaja, a); w = a.width; h = a.height;
    for (const s of [1, 2]) { mGau.uniforms.t.value = a.texture; mGau.uniforms.d.value.set(s / w, 0); pasar(mGau, b); mGau.uniforms.t.value = b.texture; mGau.uniforms.d.value.set(0, s / h); pasar(mGau, a); }
    src = a.texture;
  });
  mFin.uniforms.s.value = (t * 97.13) % 10; mFin.uniforms.ex.value = c.ex || 1; mFin.uniforms.ab.value = c.ab === undefined ? 0.012 : c.ab; mFin.uniforms.ne.value = c.negro || 0; pasar(mFin, null);
}
const px = new Uint8Array(W * H * 4), leer = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
const t0 = performance.now(), aire = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); });
for (const l of pelicula.informe) await api('log', l);
if (cal.modo === 'fotos') {   // una hoja con tres momentos de cada escena
  const cw = 480, ch = 270, hoja = document.createElement('canvas'), g = hoja.getContext('2d'), c2 = document.createElement('canvas'), g2 = c2.getContext('2d'); hoja.width = cw * 3; hoja.height = (ch + 24) * escenas.length; c2.width = W; c2.height = H; g.fillStyle = '#14161a'; g.fillRect(0, 0, hoja.width, hoja.height); g.font = '600 15px Sora';
  for (const [i, e] of escenas.entries()) for (const [j, k] of [0.3, 0.62, 0.86].entries()) {
    const t = e.ini + e.dur * k; $('que').textContent = `Foto ${i * 3 + j + 1} de ${escenas.length * 3}`; $('barra').value = (i * 3 + j) / escenas.length / 3; cuadro(t); const d = leer(), im = g2.createImageData(W, H);
    for (let y = 0; y < H; y++) im.data.set(d.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    g2.putImageData(im, 0, 0); g.drawImage(c2, j * cw, i * (ch + 24) + 24, cw, ch); g.fillStyle = '#ffd166'; g.fillText(`${i + 1} ${e.tipo} · ${t.toFixed(1)} s`, j * cw + 8, i * (ch + 24) + 17); await aire();
  }
  await api('fotos', await new Promise((r) => hoja.toBlob(r, 'image/jpeg', 0.88)));
} else {
  const { mezclar } = await import('./sonido.js'); await api('audio', await mezclar({ total, eventos, voces, golpeFinal, musica, volumenMusica: datos.cfg.volumenMusica }));
  await api('empezar'); const nf = Math.round(total * FPS); let aviso = 0;
  for (let f = 0; f < nf; f++) {
    cuadro(f / FPS); await api('cuadro', leer()); $('barra').value = (f + 1) / nf;
    const seg = (performance.now() - t0) / 1000, falta = Math.ceil(seg / (f + 1) * (nf - f - 1) / 60); $('que').textContent = `Cuadro ${f + 1} de ${nf} · faltan ${falta} min`; document.title = `${Math.round((f + 1) / nf * 100)}% · Motor 3D`;
    if (seg > aviso + 30) { aviso = seg; await api('log', `${Math.round((f + 1) / nf * 100)}% · faltan unos ${falta} min`); }
  }
  await api('terminar');
}
await api('fin', '');
