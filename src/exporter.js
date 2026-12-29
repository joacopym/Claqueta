'use strict';
// Convierte un proyecto de Claqueta en argumentos de FFmpeg.

const KF = require('./kf');
const FMT = require('./formatos');

const n = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const f = (v) => String(Math.round(n(v) * 10000) / 10000);
const ease = (p) => `(1-pow(1-${p},3))`;

function mul3(a, b) {
  const r = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]);
  }
  return r;
}

// Mismas matrices que usan los filtros CSS de la vista previa.
function colorMatrix(c) {
  const s = n(c.sat, 1), a = (n(c.hue) * Math.PI) / 180, p = n(c.sepia);
  const cs = Math.cos(a), sn = Math.sin(a);
  const sat = [
    0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s,
    0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s,
  ];
  const hue = [
    0.213 + cs * 0.787 - sn * 0.213, 0.715 - cs * 0.715 - sn * 0.715, 0.072 - cs * 0.072 + sn * 0.928,
    0.213 - cs * 0.213 + sn * 0.143, 0.715 + cs * 0.285 + sn * 0.140, 0.072 - cs * 0.072 - sn * 0.283,
    0.213 - cs * 0.213 - sn * 0.787, 0.715 - cs * 0.715 + sn * 0.715, 0.072 + cs * 0.928 + sn * 0.072,
  ];
  const q = 1 - p;
  const sep = [
    q + 0.393 * p, 0.769 * p, 0.189 * p,
    0.349 * p, q + 0.686 * p, 0.168 * p,
    0.272 * p, 0.534 * p, q + 0.131 * p,
  ];
  return mul3(sep, mul3(hue, sat));
}

function atempo(speed) {
  const out = [];
  let s = speed;
  while (s > 2) { out.push('atempo=2'); s /= 2; }
  while (s < 0.5) { out.push('atempo=0.5'); s /= 0.5; }
  if (Math.abs(s - 1) > 0.001) out.push(`atempo=${f(s)}`);
  return out;
}

// Efectos de sonido, en el mismo orden y con los mismos valores que la vista previa (src/efectos.js).
function audioFx(c) {
  const a = [];
  if (n(c.denoise) > 0) a.push(`afftdn=nr=${f(6 + n(c.denoise) * 24)}:nf=-35`);
  if (n(c.bass)) a.push(`bass=g=${f(c.bass)}:f=100:t=s:w=1`);
  if (n(c.treble)) a.push(`treble=g=${f(c.treble)}:f=3000:t=s:w=1`);
  if (n(c.comp) > 0) {
    const thr = -12 - 18 * c.comp, ratio = 1 + 4 * c.comp, make = 0.6 * -thr * (1 - 1 / ratio);
    a.push(`acompressor=threshold=${f(10 ** (thr / 20))}:ratio=${f(ratio)}:attack=5:release=200:knee=1:makeup=${f(10 ** (make / 20))}`);
  }
  if (n(c.echo) > 0) a.push(`aecho=1:1:250:${f(n(c.echo) * 0.7)}`);
  return a;
}

// Croma: mismo cálculo que el sombreador de la vista previa.
function chroma(c) {
  const hex = String(c.keyColor || '#00ff00').replace('#', '');
  const p = ['format=yuva444p', `chromakey=0x${hex}:${f(Math.max(0.01, n(c.keySim, 0.18)))}:${f(n(c.keyBlend, 0.08))}`, 'format=rgba'];
  if (n(c.keySpill) > 0) {
    const blue = parseInt(hex.slice(4, 6), 16) > parseInt(hex.slice(2, 4), 16);
    p.push(`despill=type=${blue ? 'blue' : 'green'}:mix=0.5:expand=0:red=0:green=${blue ? 0 : f(-c.keySpill)}:blue=${blue ? f(-c.keySpill) : 0}`);
  }
  return p;
}

/** Arreglos al leer un video, los mismos para exportar y para la copia de vista previa. */
function sourceFix(m) {
  const p = [];
  if (m.interlaced) p.push('bwdif=mode=send_frame');
  if (m.hdr) p.push('zscale=t=linear:npl=100', 'format=gbrpf32le', 'zscale=p=bt709', 'tonemap=hable:desat=0', 'zscale=t=bt709:m=bt709:r=tv', 'format=yuv420p');
  // HD sin etiqueta de color = BT.709, igual que lo interpreta la vista previa y cualquier reproductor
  else if (m.height >= 720 && (!m.colorSpace || m.colorSpace === 'unknown')) p.push('scale=in_color_matrix=bt709');
  return p;
}
const BLEND = { screen: 'screen', multiply: 'multiply', overlay: 'overlay', add: 'addition', darken: 'darken', lighten: 'lighten', difference: 'difference', 'hard-light': 'hardlight' };

function buildExport(project, opts0, texts = {}, extra = {}) {
  const opts = opts0.wav ? opts0 : { ...opts0, ...FMT.fix(opts0) };
  if (!opts.wav) opts.audioOnly = !opts.codec;
  const W = project.width, H = project.height;
  const fpsN = n(opts.fps) || project.fps, fps = FMT.fpsStr(fpsN);
  const media = new Map(project.media.map((m) => [m.id, m]));
  const trackById = new Map(project.tracks.map((t) => [t.id, t]));
  const all = project.clips.filter((c) => c.dur > 0.01);
  const from = Math.max(0, n(opts.from)), end = Math.max(0.1, ...all.map((c) => c.start + c.dur));
  const total = n(opts.to) > from ? Math.min(end, opts.to) : end;
  const clips = all.filter((c) => c.start < total && c.start + c.dur > from);
  const solo = project.tracks.some((t) => t.solo);
  const audible = (t) => !t.muted && (!solo || t.solo);
  const inputs = [];
  const filters = [];
  const audios = [];
  const files = [];
  let idx = 0;
  let bg = 'bg0';
  const bgColor = '0x' + String(project.bg || '#000000').replace('#', '');
  if (!opts.audioOnly) filters.push(`color=c=${bgColor}:s=${W}x${H}:r=${fps}:d=${f(total)},format=gbrp[bg0]`);

  // De la pista inferior a la superior.
  const order = [];
  for (let i = project.tracks.length - 1; i >= 0; i--) {
    const t = project.tracks[i];
    clips.filter((c) => c.trackId === t.id).sort((a, b) => a.start - b.start).forEach((c) => order.push(c));
  }

  // Subtítulos ya dibujados a cuadro completo: toda la pista entra como una sola secuencia de imágenes.
  const seqDone = new Set();
  const addSequence = (trackId) => {
    const cs = order.filter((c) => c.trackId === trackId && texts[c.id] && texts[c.id].full);
    const base = (p) => p.replace(/\\/g, '/').split('/').pop();
    let at = 0, txt = 'ffconcat version 1.0\n';
    const add = (name, d) => { if (d > 0.001) txt += `file '${name}'\nduration ${f(d)}\n`; };
    for (const c of cs) { add(base(texts.blank.path), c.start - at); add(base(texts[c.id].path), c.dur); at = c.start + c.dur; }
    txt += `file '${base(texts.blank.path)}'\nduration 0.1\nfile '${base(texts.blank.path)}'\n`;
    const listFile = texts.blank.path.replace(/[^\\/]+$/, `subtitulos-${trackId}.txt`);
    files.push({ path: listFile, content: txt });
    inputs.push('-f', 'concat', '-safe', '0', '-i', listFile);
    const i = idx++;
    filters.push(`[${i}:v]fps=${fps},format=rgba[c${i}]`);
    filters.push(`[${bg}][c${i}]overlay=0:0:eof_action=pass:format=gbrp[bg${i + 1}]`);
    bg = `bg${i + 1}`;
  };

  for (const c of order) {
    if (texts[c.id] && texts[c.id].full) {
      if (!opts.audioOnly && !trackById.get(c.trackId).hidden && !seqDone.has(c.trackId)) { seqDone.add(c.trackId); addSequence(c.trackId); }
      continue;
    }
    const track = trackById.get(c.trackId);
    const m = c.mediaId ? media.get(c.mediaId) : null;
    const kind = c.kind;
    const speed = n(c.speed, 1) || 1;
    const hasAudio = opts.codec !== 'gif' && (kind === 'audio' || (kind === 'video' && m && m.hasAudio)) && audible(track) && KF.max(c, 'volume') > 0;
    const hasVideo = kind !== 'audio' && !track.hidden && !opts.audioOnly;
    if (!hasAudio && !hasVideo) continue;

    let sw, sh;
    if (kind === 'text') {
      const t = texts[c.id];
      if (!t) continue;
      inputs.push('-loop', '1', '-framerate', String(fps), '-t', f(c.dur), '-i', t.path);
      sw = t.w; sh = t.h;
    } else if (kind === 'image') {
      inputs.push('-loop', '1', '-framerate', String(fps), '-t', f(c.dur), '-i', m.view || m.path);
      sw = m.width; sh = m.height;
    } else {
      inputs.push('-ss', f(c.in), '-t', f(c.dur * speed), '-i', m.path);
      sw = m.width; sh = m.height;
    }
    const i = idx++;

    if (hasVideo) {
      const cl = n(c.cl), cr = n(c.cr), ct = n(c.ct), cb = n(c.cb);
      const fit = kind === 'text' ? 1 : Math.min(W / sw, H / sh);
      const sc = KF.max(c, 'scale');   // con animación se escala al máximo y se reduce al final
      const w = Math.max(2, Math.round(sw * (1 - cl - cr) * fit * sc));
      const h = Math.max(2, Math.round(sh * (1 - ct - cb) * fit * sc));
      const p = [];
      p.push(kind === 'video' ? `setpts=(PTS-STARTPTS)/${f(speed)}` : 'setpts=PTS-STARTPTS');
      if (kind === 'video') {
        p.push(...sourceFix(m));
        // más cuadros de los que trae el video (o cámara lenta): se inventan los intermedios
        const how = c.smooth && c.smooth !== 'none' ? c.smooth : opts.interp;
        if (m.fps && m.fps * speed < fpsN - 0.5 && (how === 'blend' || how === 'mci')) {
          p.push('tpad=stop_mode=clone:stop_duration=0.5', `minterpolate=fps=${fps}:mi_mode=${how === 'mci' ? 'mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1' : 'blend'}`);
        }
      }
      p.push(`fps=${fps}`, `trim=duration=${f(c.dur)}`, 'format=rgba');
      if (cl || cr || ct || cb) p.push(`crop=iw*${f(1 - cl - cr)}:ih*${f(1 - ct - cb)}:iw*${f(cl)}:ih*${f(ct)}`);
      if (c.keyOn && kind !== 'text') p.push(...chroma(c));
      const lut = extra.luts && extra.luts[c.id], sh100 = Math.round(n(c.sharp) * 100);
      if (sh100 || lut) {
        p.push('format=gbrap');
        if (sh100) { const M = `0 -${sh100} 0 -${sh100} ${100 + 4 * sh100} -${sh100} 0 -${sh100} 0`; p.push(`convolution='${M}:${M}:${M}:0 0 0 0 1 0 0 0 0:0.01:0.01:0.01:1'`); }
        if (lut) p.push(`lut3d=file=${lut}:interp=trilinear`);
        p.push('format=rgba');
      }
      p.push(`scale=${w}:${h}:flags=bicubic`);
      let src = `${i}:${kind === 'video' && m.vi !== undefined ? m.vi : 'v'}`;
      const mask = extra.masks && extra.masks[c.id];
      if (mask) {
        inputs.push('-loop', '1', '-framerate', fps, '-t', f(c.dur), '-i', mask);
        const j = idx++;
        filters.push(`[${src}]${p.join(',')},split[ma${i}][mb${i}]`, `[mb${i}]alphaextract[mc${i}]`, `[${j}:v]scale=${w}:${h},format=gbrp,extractplanes=g[md${i}]`,
          `[mc${i}][md${i}]blend=all_mode=multiply:shortest=1[me${i}]`, `[ma${i}][me${i}]alphamerge,format=rgba[mf${i}]`);
        src = `mf${i}`; p.length = 0;
      }
      if (c.flipH) p.push('hflip');
      if (c.flipV) p.push('vflip');
      const b = n(c.bright, 1), k = n(c.contrast, 1);
      if (Math.abs(b - 1) > 0.001 || Math.abs(k - 1) > 0.001) {
        const e = `clip((clip(val*${f(b)},0,255)-128)*${f(k)}+128,0,255)`;
        p.push(`lutrgb=r='${e}':g='${e}':b='${e}'`);
      }
      if (Math.abs(n(c.sat, 1) - 1) > 0.001 || n(c.hue) || n(c.sepia)) {
        const M = colorMatrix(c).map(f);
        p.push(`colorchannelmixer=${M[0]}:${M[1]}:${M[2]}:0:${M[3]}:${M[4]}:${M[5]}:0:${M[6]}:${M[7]}:${M[8]}:0`);
      }
      const inv = n(c.invert);
      if (inv > 0) {
        const e = `clip(val*${f(1 - 2 * inv)}+${f(255 * inv)},0,255)`;
        p.push(`lutrgb=r='${e}':g='${e}':b='${e}'`);
      }
      if (n(c.blur) > 0) p.push(`gblur=sigma=${f(c.blur)}`);
      if (n(c.vignette) > 0) p.push(`vignette=angle=${f(n(c.vignette) * 1.2)}`, 'format=rgba');
      const rad = (n(c.rot) * Math.PI) / 180;
      if (KF.list(c, 'rot')) p.push(`rotate='(${KF.expr(c, 'rot', 't')})*PI/180':c=none:ow='hypot(iw,ih)':oh='hypot(iw,ih)'`);
      else if (Math.abs(rad) > 0.0001) p.push(`rotate=${f(rad)}:c=none:ow='rotw(${f(rad)})':oh='roth(${f(rad)})'`);

      const tin = c.tin || 'none', tout = c.tout || 'none';
      const dIn = Math.min(Math.max(0.05, n(c.tinD, 0.5)), c.dur), dOut = Math.min(Math.max(0.05, n(c.toutD, 0.5)), c.dur);
      if (tin === 'fade' || tin === 'zoom') p.push(`fade=t=in:st=0:d=${f(dIn)}:alpha=1`);
      if (tout === 'fade' || tout === 'zoom') p.push(`fade=t=out:st=${f(c.dur - dOut)}:d=${f(dOut)}:alpha=1`);
      if (KF.list(c, 'opacity')) {
        // la opacidad no acepta expresiones: se manda un valor por cuadro
        const ks = c.kf.opacity, v0 = Math.max(0, ks[0].t), v1 = Math.min(c.dur, ks[ks.length - 1].t), cmds = [];
        for (let t = v0; t <= v1 + 1 / fpsN; t += 1 / fpsN) cmds.push(`${f(t)} colorchannelmixer@op${i} aa ${f(KF.value(c, 'opacity', t))}`);
        p.push(`sendcmd=c='${cmds.join(';')}'`, `colorchannelmixer@op${i}=aa=${f(KF.value(c, 'opacity', 0))}`);
      } else if (n(c.opacity, 1) < 0.999) p.push(`colorchannelmixer=aa=${f(c.opacity)}`);
      const zs = [];
      if (KF.list(c, 'scale')) zs.push(`((${KF.expr(c, 'scale', 't')})/${f(sc)})`);
      if (tin === 'zoom') zs.push(`(0.6+0.4*${ease(`min(t/${f(dIn)},1)`)})`);
      if (tout === 'zoom') zs.push(`(0.6+0.4*${ease(`min(max(${f(c.dur)}-t,0)/${f(dOut)},1)`)})`);
      if (zs.length) {
        const z = zs.join('*');
        p.push(`scale=w='max(2,iw*${z})':h='max(2,ih*${z})':eval=frame`);
      }
      p.push(`setpts=PTS+${f(c.start)}/TB`);
      filters.push(`[${src}]${p.join(',')}[c${i}]`);

      const S = f(c.start), E = f(c.start + c.dur);
      let dx = '0', dy = '0';
      const pin = ease(`min(max(t-${S},0)/${f(dIn)},1)`);
      const pout = ease(`min(max(${E}-t,0)/${f(dOut)},1)`);
      const xs = [], ys = [];
      if (tin === 'slide-left') xs.push(`(1-${pin})*W`);
      if (tin === 'slide-right') xs.push(`-(1-${pin})*W`);
      if (tin === 'slide-up') ys.push(`(1-${pin})*H`);
      if (tin === 'slide-down') ys.push(`-(1-${pin})*H`);
      if (tout === 'slide-left') xs.push(`-(1-${pout})*W`);
      if (tout === 'slide-right') xs.push(`(1-${pout})*W`);
      if (tout === 'slide-up') ys.push(`-(1-${pout})*H`);
      if (tout === 'slide-down') ys.push(`(1-${pout})*H`);
      // FFmpeg no acepta "+-", así que cada término va entre paréntesis.
      if (xs.length) dx = xs.map((s) => `(${s})`).join('+');
      if (ys.length) dy = ys.map((s) => `(${s})`).join('+');
      const nb = `bg${i + 1}`;
      const pos = `x='(W-w)/2+(${KF.expr(c, 'x', `t-${S}`)})+(${dx})':y='(H-h)/2+(${KF.expr(c, 'y', `t-${S}`)})+(${dy})':eof_action=pass:enable='between(t,${S},${E})'`;
      if (c.blend === 'add') {
        filters.push(`color=c=black:s=${W}x${H}:r=${fps}:d=${f(total)},format=gbrp[ea${i}]`, `[ea${i}][c${i}]overlay=${pos}:format=gbrp[eb${i}]`, `[${bg}][eb${i}]blend=all_mode=addition[${nb}]`);
      } else if (BLEND[c.blend]) {
        // el clip va a un lienzo transparente, se mezcla con el fondo y se vuelve a poner con su transparencia
        filters.push(`color=c=black@0:s=${W}x${H}:r=${fps}:d=${f(total)},format=rgba[ea${i}]`, `[ea${i}][c${i}]overlay=${pos}:format=rgb,split[eb${i}][ec${i}]`,
          `[ec${i}]alphaextract[ed${i}]`, `[eb${i}]format=gbrp[ee${i}]`, `[${bg}]split[ef${i}][eg${i}]`,
          `[eg${i}][ee${i}]blend=all_mode=${BLEND[c.blend]}[eh${i}]`, `[eh${i}][ed${i}]alphamerge[ei${i}]`, `[ef${i}][ei${i}]overlay=0:0:format=gbrp[${nb}]`);
      } else filters.push(`[${bg}][c${i}]overlay=${pos}:format=gbrp[${nb}]`);
      bg = nb;
    }

    if (hasAudio) {
      const a = ['asetpts=PTS-STARTPTS', ...atempo(speed), ...audioFx(c)];
      const tv = f(n(track.vol, 1));
      if (KF.list(c, 'volume')) a.push(`volume='(${KF.expr(c, 'volume', 't')})*${tv}':eval=frame`);
      else a.push(`volume=${f(n(c.volume, 1) * tv)}`);
      if (n(c.fadeIn) > 0) a.push(`afade=t=in:st=0:d=${f(Math.min(c.fadeIn, c.dur))}`);
      if (n(c.fadeOut) > 0) {
        const d = Math.min(c.fadeOut, c.dur);
        a.push(`afade=t=out:st=${f(c.dur - d)}:d=${f(d)}`);
      }
      a.push('aresample=48000', 'aformat=sample_fmts=fltp:channel_layouts=stereo', `atrim=duration=${f(c.dur)}`);
      if (n(c.pan)) a.push(`pan=stereo|c0=${f(Math.min(1, 1 - c.pan))}*c0|c1=${f(Math.min(1, 1 + c.pan))}*c1`);
      a.push(`adelay=${Math.round(c.start * 1000)}:all=1`);
      const ai = m.audios && m.audios.length ? m.audios[Math.min(n(m.ai), m.audios.length - 1)].i : 'a';
      filters.push(`[${i}:${ai}]${a.join(',')}[a${i}]`);
      audios.push(`[a${i}]`);
    }
  }

  if (opts.codec !== 'gif') {
  filters.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${f(total)}[asil]`);
  filters.push(`[asil]${audios.join('')}amix=inputs=${audios.length + 1}:normalize=0:duration=longest,alimiter=limit=0.97${opts.norm ? ',loudnorm=I=-14:TP=-1:LRA=11,aresample=48000' : ''}[aout]`);
  }

  const outW = n(opts.width) || W, outH = n(opts.height) || H;
  const args = ['-y', '-hide_banner', ...inputs];
  const tail = [];
  if (opts.wav) {
    tail.push('-map', '[aout]', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le');
  } else if (opts.audioOnly) {
    tail.push('-map', '[aout]', ...FMT.audioArgs(opts), ...FMT.muxArgs(opts));
  } else {
    const v = [], gif = opts.codec === 'gif';
    if (outW !== W || outH !== H) v.push(`scale=${outW}:${outH}:flags=lanczos`);
    if (gif) {
      filters.push(`[${bg}]${[...v, 'split'].join(',')}[ga][gb]`, '[ga]palettegen=stats_mode=diff[gp]', '[gb][gp]paletteuse=dither=bayer:bayer_scale=4[vout]');
      tail.push('-map', '[vout]', '-loop', '0');
    } else {
      const px = FMT.pixFmt(opts);
      v.push('scale=out_color_matrix=bt709:out_range=tv', `format=${px}`, 'setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv');
      filters.push(`[${bg}]${v.join(',')}[vout]`);
      tail.push('-map', '[vout]', '-map', '[aout]', ...FMT.videoArgs(opts), ...FMT.audioArgs(opts), ...FMT.muxArgs(opts));
      tail.push('-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv');
    }
    tail.push('-r', fps);
  }
  if (from > 0) tail.push('-ss', f(from));
  tail.push('-t', f(total - from), '-progress', 'pipe:1', '-nostats', opts.out);
  return { inputs: args, filter: filters.join(';'), tail, total: total - from, files };
}

module.exports = { buildExport, sourceFix };
