'use strict';
/* Efectos de la vista previa: croma (WebGL) y sonido (Web Audio). Los valores deben coincidir con src/exporter.js. */
(() => {
  /* ---------- Croma ---------- */
  const VS = 'attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }';
  // Igual que chromakey + despill de FFmpeg: distancia en UV (BT.601) promediada en 3x3.
  const FS = `precision highp float; varying vec2 uv; uniform sampler2D tex; uniform vec2 px; uniform vec3 key; uniform float sim, blend, spill, blue;
    vec2 cuv(vec3 c){ return vec2(-.169*c.r-.331*c.g+.5*c.b, .5*c.r-.419*c.g-.081*c.b)*(224./255.); }
    void main(){
      vec4 c = texture2D(tex, uv); vec2 k = cuv(key); float d = 0.;
      for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) d += length(cuv(texture2D(tex, uv+vec2(float(x),float(y))*px).rgb)-k)/1.41421356;
      d /= 9.;
      float a = blend > .0001 ? clamp((d-sim)/blend,0.,1.) : step(sim,d);
      float s = blue > .5 ? max(c.b-(c.r*.5+c.g*.5),0.) : max(c.g-(c.r*.5+c.b*.5),0.);
      if (blue > .5) c.b -= s*spill; else c.g -= s*spill;
      a *= c.a; gl_FragColor = vec4(c.rgb*a, a);
    }`;
  let gl = null, cv = null, u = {};
  function init() {
    cv = document.createElement('canvas');
    gl = cv.getContext('webgl', { premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!gl) return false;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    for (const k of ['px', 'key', 'sim', 'blend', 'spill', 'blue']) u[k] = gl.getUniformLocation(prog, k);
    return true;
  }
  /** Devuelve un lienzo con el fondo de color ya transparente (se reutiliza: dibujarlo de inmediato). */
  function keyed(src, c, w, h) {
    if (!cv) init();
    if (!gl) return src;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const rgb = [1, 3, 5].map((i) => parseInt(c.keyColor.slice(i, i + 2), 16) / 255);
    gl.uniform2f(u.px, 1 / w, 1 / h); gl.uniform3f(u.key, ...rgb);
    gl.uniform1f(u.sim, Math.max(0.01, c.keySim)); gl.uniform1f(u.blend, c.keyBlend); gl.uniform1f(u.spill, c.keySpill);
    gl.uniform1f(u.blue, rgb[2] > rgb[1] ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return cv;
  }

  /* ---------- Color (tabla 3D) y enfoque ---------- */
  const FG = `#version 300 es
    precision highp float; precision highp sampler3D; in vec2 uv; out vec4 o; uniform sampler2D tex; uniform sampler3D lut; uniform vec2 px; uniform float sharp, useLut;
    void main(){
      vec4 c = texture(tex, uv);
      if (sharp > 0.) c.rgb = clamp(c.rgb*(1.+4.*sharp) - sharp*(texture(tex,uv+vec2(px.x,0.)).rgb+texture(tex,uv-vec2(px.x,0.)).rgb+texture(tex,uv+vec2(0.,px.y)).rgb+texture(tex,uv-vec2(0.,px.y)).rgb), 0., 1.);
      if (useLut > .5) c.rgb = texture(lut, (c.rgb*32.+.5)/33.).rgb;
      o = vec4(c.rgb*c.a, c.a);
    }`;
  let g2 = null, cv2 = null, u2 = {}, lastLut = null;
  function init2() {
    cv2 = document.createElement('canvas'); g2 = cv2.getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!g2) return;
    const pr = g2.createProgram(), VG = '#version 300 es\nin vec2 p; out vec2 uv; void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }';
    for (const [type, src] of [[g2.VERTEX_SHADER, VG], [g2.FRAGMENT_SHADER, FG]]) {
      const s = g2.createShader(type); g2.shaderSource(s, src); g2.compileShader(s);
      if (!g2.getShaderParameter(s, g2.COMPILE_STATUS)) throw new Error(g2.getShaderInfoLog(s));
      g2.attachShader(pr, s);
    }
    g2.linkProgram(pr); g2.useProgram(pr);
    g2.bindBuffer(g2.ARRAY_BUFFER, g2.createBuffer()); g2.bufferData(g2.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g2.STATIC_DRAW);
    const loc = g2.getAttribLocation(pr, 'p'); g2.enableVertexAttribArray(loc); g2.vertexAttribPointer(loc, 2, g2.FLOAT, false, 0, 0);
    for (const k of ['tex', 'lut', 'px', 'sharp', 'useLut']) u2[k] = g2.getUniformLocation(pr, k);
    g2.uniform1i(u2.tex, 0); g2.uniform1i(u2.lut, 1);
    const set = (T, dims) => { for (const d of dims) g2.texParameteri(T, d, g2.CLAMP_TO_EDGE); g2.texParameteri(T, g2.TEXTURE_MIN_FILTER, g2.LINEAR); g2.texParameteri(T, g2.TEXTURE_MAG_FILTER, g2.LINEAR); };
    g2.activeTexture(g2.TEXTURE1); g2.bindTexture(g2.TEXTURE_3D, g2.createTexture()); set(g2.TEXTURE_3D, [g2.TEXTURE_WRAP_S, g2.TEXTURE_WRAP_T, g2.TEXTURE_WRAP_R]);
    g2.pixelStorei(g2.UNPACK_ALIGNMENT, 1); g2.texImage3D(g2.TEXTURE_3D, 0, g2.RGB16F, 1, 1, 1, 0, g2.RGB, g2.FLOAT, new Float32Array(3));
    g2.activeTexture(g2.TEXTURE0); g2.bindTexture(g2.TEXTURE_2D, g2.createTexture()); set(g2.TEXTURE_2D, [g2.TEXTURE_WRAP_S, g2.TEXTURE_WRAP_T]);
  }
  /** Aplica enfoque y tabla de color. Devuelve un lienzo (a lo más 1920 de ancho) que hay que dibujar de inmediato. */
  function graded(src, sharp, lut, w, h) {
    if (!cv2) init2();
    if (!g2) return src;
    const k = Math.min(1, 1920 / w), W = Math.round(w * k), H = Math.round(h * k);
    if (cv2.width !== W || cv2.height !== H) { cv2.width = W; cv2.height = H; }
    g2.viewport(0, 0, W, H);
    g2.texImage2D(g2.TEXTURE_2D, 0, g2.RGBA, g2.RGBA, g2.UNSIGNED_BYTE, src);
    if (lut && lut !== lastLut) { g2.activeTexture(g2.TEXTURE1); g2.texImage3D(g2.TEXTURE_3D, 0, g2.RGB16F, 33, 33, 33, 0, g2.RGB, g2.FLOAT, lut); g2.activeTexture(g2.TEXTURE0); lastLut = lut; }
    g2.uniform2f(u2.px, 1 / w, 1 / h); g2.uniform1f(u2.sharp, sharp); g2.uniform1f(u2.useLut, lut ? 1 : 0);
    g2.drawArrays(g2.TRIANGLE_STRIP, 0, 4);
    return cv2;
  }

  /* ---------- Sonido ---------- */
  let ac = null, master = null, meters = null;
  const graphs = new WeakMap();
  function graph(el) {
    let q = graphs.get(el);
    if (q) return q;
    if (!ac) {
      ac = new AudioContext(); master = ac.createGain(); master.connect(ac.destination);
      const sp = ac.createChannelSplitter(2); master.connect(sp);
      meters = [0, 1].map((i) => { const a = ac.createAnalyser(); a.fftSize = 1024; sp.connect(a, i); return a; });
    }
    q = { up: ac.createGain(), split: ac.createChannelSplitter(2), join: ac.createChannelMerger(2), L: ac.createGain(), R: ac.createGain(), bass: ac.createBiquadFilter(), treble: ac.createBiquadFilter(), comp: ac.createDynamicsCompressor(), delay: ac.createDelay(1), echo: ac.createGain(), out: ac.createGain() };
    q.bass.type = 'lowshelf'; q.bass.frequency.value = 100; q.treble.type = 'highshelf'; q.treble.frequency.value = 3000;
    q.comp.attack.value = 0.005; q.comp.release.value = 0.2; q.comp.knee.value = 1; q.delay.delayTime.value = 0.25;
    q.up.channelCount = 2; q.up.channelCountMode = 'explicit';   // mono → los dos lados
    ac.createMediaElementSource(el).connect(q.up); q.up.connect(q.bass); q.bass.connect(q.treble); q.treble.connect(q.comp);
    q.comp.connect(q.out); q.comp.connect(q.delay); q.delay.connect(q.echo); q.echo.connect(q.out);
    q.out.connect(q.split); q.split.connect(q.L, 0); q.split.connect(q.R, 1); q.L.connect(q.join, 0, 0); q.R.connect(q.join, 0, 1); q.join.connect(master);
    graphs.set(el, q);
    return q;
  }
  /** Volumen y efectos de un elemento <audio>/<video>. gain ya incluye volumen y fundidos. */
  function sound(el, c, gain) {
    const q = graph(el);
    if (ac.state === 'suspended') ac.resume();
    el.volume = 1; q.out.gain.value = gain;
    q.L.gain.value = Math.min(1, 1 - c.pan); q.R.gain.value = Math.min(1, 1 + c.pan);
    q.bass.gain.value = c.bass; q.treble.gain.value = c.treble; q.echo.gain.value = c.echo * 0.7;
    q.comp.ratio.value = c.comp ? 1 + 4 * c.comp : 1; q.comp.threshold.value = c.comp ? -12 - 18 * c.comp : 0;
  }
  const buf = new Float32Array(1024);
  /** Nivel máximo actual de cada lado (0 a 1 o más). */
  const levels = () => (meters ? meters.map((a) => { a.getFloatTimeDomainData(buf); let m = 0; for (const v of buf) if (Math.abs(v) > m) m = Math.abs(v); return m; }) : [0, 0]);
  window.CQFX = { keyed, graded, sound, levels };
})();
