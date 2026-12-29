'use strict';
/* Formatos de exportación: qué combina con qué y sus argumentos de FFmpeg. Lo usan la interfaz y la exportación. */
(function (root, make) {
  const m = make();
  if (typeof module === 'object' && module.exports) module.exports = m; else root.CQFMT = m;
})(typeof self === 'undefined' ? this : self, () => {
  const V = {
    h264: 'H.264 (el más compatible)', h265: 'H.265 / HEVC (más liviano)', av1: 'AV1 (el más liviano, lento)', vp9: 'VP9',
    prores: 'Apple ProRes 422', dnxhr: 'Avid DNxHR', ffv1: 'FFV1 (sin pérdida)', mpeg4: 'MPEG-4 (equipos antiguos)', gif: 'GIF animado',
  };
  const A = { aac: 'AAC', mp3: 'MP3', opus: 'Opus', ac3: 'Dolby AC-3', flac: 'FLAC (sin pérdida)', pcm16: 'PCM 16 bits (sin pérdida)', pcm24: 'PCM 24 bits (sin pérdida)' };
  const CONT = {
    mp4: { name: 'MP4', v: ['h264', 'h265', 'av1'], a: ['aac', 'mp3', 'ac3'] },
    mkv: { name: 'MKV', v: ['h264', 'h265', 'av1', 'vp9', 'ffv1'], a: ['aac', 'opus', 'mp3', 'ac3', 'flac', 'pcm16', 'pcm24'] },
    mov: { name: 'MOV (QuickTime)', v: ['h264', 'h265', 'prores', 'dnxhr'], a: ['aac', 'pcm16', 'pcm24'] },
    webm: { name: 'WebM', v: ['vp9', 'av1'], a: ['opus'] },
    avi: { name: 'AVI', v: ['mpeg4', 'h264'], a: ['mp3', 'ac3', 'pcm16'] },
    gif: { name: 'GIF (sin sonido)', v: ['gif'], a: [] },
    mp3: { name: 'MP3 · solo audio', v: [], a: ['mp3'] },
    m4a: { name: 'M4A · solo audio', v: [], a: ['aac'] },
    wav: { name: 'WAV · solo audio', v: [], a: ['pcm16', 'pcm24'] },
    flac: { name: 'FLAC · solo audio', v: [], a: ['flac'] },
    ogg: { name: 'OGG Opus · solo audio', v: [], a: ['opus'] },
  };
  const FPS = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 90, 120, 144, 240];
  const MAX_FPS = 240;
  /** Preajustes: [nombre, ajustes]. res = lado corto en píxeles (0 = igual al proyecto). */
  const PRESETS = [
    ['YouTube 1080p · 60 fps', { cont: 'mp4', codec: 'h264', res: 1080, fps: 60, mode: 'q', q: 18, acodec: 'aac', abr: 320, norm: true }],
    ['YouTube 4K · 60 fps', { cont: 'mp4', codec: 'h265', res: 2160, fps: 60, mode: 'q', q: 18, acodec: 'aac', abr: 320, norm: true }],
    ['TikTok, Reels y Shorts', { cont: 'mp4', codec: 'h264', res: 1080, fps: 30, mode: 'q', q: 19, acodec: 'aac', abr: 256, norm: true }],
    ['WhatsApp (liviano)', { cont: 'mp4', codec: 'h264', res: 720, fps: 30, mode: 'q', q: 28, acodec: 'aac', abr: 128, norm: false }],
    ['Seguir editando (ProRes)', { cont: 'mov', codec: 'prores', res: 0, fps: 0, mode: 'q', q: 16, acodec: 'pcm24', abr: 320, norm: false }],
    ['Archivo maestro sin pérdida', { cont: 'mkv', codec: 'ffv1', res: 0, fps: 0, mode: 'q', q: 16, acodec: 'flac', abr: 320, norm: false }],
  ];

  /** 29.97 → 30000/1001: los valores de TV no son decimales exactos. */
  function fpsStr(v) {
    const r = Math.round(v);
    return Math.abs(v - (r * 1000) / 1001) < 0.005 && Math.abs(v - r) > 0.005 ? `${r * 1000}/1001` : String(Math.round(v * 1000) / 1000);
  }
  /** Corrige combinaciones imposibles y completa lo que falte. */
  function fix(o) {
    const r = { mode: 'q', q: 20, mbps: 12, enc: 'cpu', abr: 192, ...o };
    if (o.crf !== undefined) r.q = o.crf;
    if (!r.cont) r.cont = r.codec === 'mp3' ? 'mp3' : r.codec === 'vp9' ? 'webm' : 'mp4';
    const c = CONT[r.cont];
    if (!c.v.includes(r.codec)) r.codec = c.v[0] || null;
    if (!c.a.includes(r.acodec)) r.acodec = c.a[0] || null;
    if (!['h264', 'h265'].includes(r.codec)) r.enc = 'cpu';
    if (r.fps) r.fps = Math.min(r.cont === 'gif' ? 50 : MAX_FPS, Math.max(1, r.fps));
    return r;
  }
  const pixFmt = (o) => ({ prores: 'yuv422p10le', dnxhr: 'yuv422p', ffv1: 'yuv444p' }[o.codec] || (o.enc === 'qsv' ? 'nv12' : 'yuv420p'));

  function videoArgs(o) {
    const q = o.q, rate = o.mode === 'mbps' ? ['-b:v', `${o.mbps}M`, '-maxrate', `${o.mbps * 1.5}M`, '-bufsize', `${o.mbps * 2}M`] : null;
    const hev = o.codec === 'h265', tag = hev && o.cont !== 'mkv' ? ['-tag:v', 'hvc1'] : [];
    if (o.codec === 'h264' || hev) {
      const plus = hev ? 3 : 0;
      if (o.enc === 'qsv') return ['-c:v', hev ? 'hevc_qsv' : 'h264_qsv', '-preset', 'slower', ...(rate || ['-global_quality', String(q + 1 + plus)]), ...tag];
      if (o.enc === 'nvenc') return ['-c:v', hev ? 'hevc_nvenc' : 'h264_nvenc', '-preset', 'p5', '-rc', 'vbr', ...(rate || ['-cq', String(q + 2 + plus), '-b:v', '0']), ...tag];
      if (o.enc === 'amf') return ['-c:v', hev ? 'hevc_amf' : 'h264_amf', '-quality', 'quality', ...(rate || ['-rc', 'cqp', '-qp_i', String(q + plus), '-qp_p', String(q + 2 + plus)]), ...tag];
      return ['-c:v', hev ? 'libx265' : 'libx264', '-preset', 'medium', ...(rate || ['-crf', String(q + plus)]), ...(hev ? ['-x265-params', 'log-level=error'] : []), ...tag];
    }
    switch (o.codec) {
      case 'av1': return ['-c:v', 'libaom-av1', '-cpu-used', '6', '-row-mt', '1', ...(o.mode === 'mbps' ? ['-b:v', `${o.mbps}M`] : ['-crf', String(q + 10), '-b:v', '0'])];
      case 'vp9': return ['-c:v', 'libvpx-vp9', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '3', ...(o.mode === 'mbps' ? ['-b:v', `${o.mbps}M`] : ['-crf', String(q + 10), '-b:v', '0'])];
      case 'prores': return ['-c:v', 'prores_ks', '-profile:v', q <= 17 ? '3' : q <= 21 ? '2' : '1', '-vendor', 'apl0'];
      case 'dnxhr': return ['-c:v', 'dnxhd', '-profile:v', q <= 17 ? 'dnxhr_hq' : q <= 21 ? 'dnxhr_sq' : 'dnxhr_lb'];
      case 'ffv1': return ['-c:v', 'ffv1', '-level', '3', '-slices', '8', '-slicecrc', '1'];
      case 'mpeg4': return ['-c:v', 'mpeg4', '-vtag', 'XVID', ...(o.mode === 'mbps' ? ['-b:v', `${o.mbps}M`] : ['-q:v', String(Math.max(2, Math.round((q - 12) / 3)))])];
      default: return [];
    }
  }
  function audioArgs(o) {
    const br = ['-b:a', `${o.abr}k`];
    switch (o.acodec) {
      case 'aac': return ['-c:a', 'aac', ...br];
      case 'mp3': return ['-c:a', 'libmp3lame', '-b:a', `${Math.min(320, o.abr)}k`];
      case 'opus': return ['-c:a', 'libopus', ...br];
      case 'ac3': return ['-c:a', 'ac3', ...br];
      case 'flac': return ['-c:a', 'flac'];
      case 'pcm16': return ['-c:a', 'pcm_s16le'];
      case 'pcm24': return ['-c:a', 'pcm_s24le'];
      default: return ['-an'];
    }
  }
  const muxArgs = (o) => (['mp4', 'mov', 'm4a'].includes(o.cont) ? ['-movflags', '+faststart'] : []);
  return { V, A, CONT, FPS, MAX_FPS, PRESETS, fpsStr, fix, pixFmt, videoArgs, audioArgs, muxArgs };
});
