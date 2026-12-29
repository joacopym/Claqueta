'use strict';
const { contextBridge, ipcRenderer, webUtils } = require('electron');

const CHANNELS = [
  'pick-media', 'probe', 'save-text', 'pick-save', 'project-save', 'project-open',
  'export', 'export-cancel', 'reveal', 'proxy', 'caps', 'set-dirty', 'initial-file',
  'voice-model', 'transcribe', 'transcribe-cancel', 'srt-open', 'srt-save', 'autosave', 'autosave-read',
  'save-asset', 'lut-open', 'lut-read', 'frame-save', 'missing', 'relink', 'derive', 'derive-cancel',
  'control-done', 'control-state', 'control-set', 'ui-zoom',
];

contextBridge.exposeInMainWorld('claqueta', {
  invoke: (ch, ...args) => {
    if (!CHANNELS.includes(ch)) throw new Error('Canal no permitido: ' + ch);
    return ipcRenderer.invoke(ch, ...args);
  },
  onProgress: (fn) => ipcRenderer.on('export-progress', (_e, d) => fn(d)),
  onVoice: (fn) => ipcRenderer.on('voice-progress', (_e, d) => fn(d)),
  onDerive: (fn) => ipcRenderer.on('derive-progress', (_e, d) => fn(d)),
  onControl: (fn) => ipcRenderer.on('control', (_e, d) => fn(d)),
  onControlState: (fn) => ipcRenderer.on('control-state', (_e, d) => fn(d)),
  onOpenFile: (fn) => ipcRenderer.on('open-file', (_e, d) => fn(d)),
  pathFor: (file) => webUtils.getPathForFile(file),
});
