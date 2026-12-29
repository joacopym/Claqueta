'use strict';
/* Temas de la interfaz: varios listos y colores propios. Se guardan en este PC. */
(() => {
  const V = { bg: 'Fondo', panel: 'Paneles', text: 'Letras', accent: 'Color principal', accent2: 'Color de realce', video: 'Clips de video', image: 'Clips de imagen', textc: 'Clips de texto', audio: 'Clips de audio' };
  const clips = { video: '#5b7cfa', image: '#9b6cf2', textc: '#e0a82e', audio: '#2fbfa7' };
  const THEMES = [
    { id: 'carbon', name: 'Carbón', bg: '#111317', panel: '#191c22', text: '#e8eaf0', accent: '#ff7a45', accent2: '#ffd166', ...clips },
    { id: 'medianoche', name: 'Medianoche', bg: '#0b1020', panel: '#131a30', text: '#e6ebfa', accent: '#4f8cff', accent2: '#7fe3ff', ...clips, video: '#4668d8' },
    { id: 'bosque', name: 'Bosque', bg: '#0e1512', panel: '#16211c', text: '#e4efe8', accent: '#3fbf7f', accent2: '#d9e36b', ...clips, audio: '#59b6c9' },
    { id: 'uva', name: 'Uva', bg: '#15101c', panel: '#20182b', text: '#efe8f7', accent: '#c065f0', accent2: '#ff9ecb', ...clips, image: '#d06a9c' },
    { id: 'cereza', name: 'Cereza', bg: '#171011', panel: '#231819', text: '#f5e9e9', accent: '#ee4b55', accent2: '#ffb469', ...clips },
    { id: 'grafito', name: 'Grafito', bg: '#262626', panel: '#333333', text: '#ededed', accent: '#c9c9c9', accent2: '#ffffff', ...clips, video: '#7189b5', image: '#8d7fb0' },
    { id: 'claro', name: 'Claro', bg: '#e6e8ec', panel: '#f7f8fa', text: '#1d2128', accent: '#d9541e', accent2: '#a35f00', ...clips },
    { id: 'contraste', name: 'Alto contraste', bg: '#000000', panel: '#0a0a0a', text: '#ffffff', accent: '#ffe600', accent2: '#00e5ff', ...clips },
  ];
  const lum = (x) => { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(x.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const HEX = /^#[0-9a-f]{6}$/i;
  let cur = { id: 'carbon', colores: {}, tamano: 100 };
  try { cur = { ...cur, ...JSON.parse(localStorage.getItem('tema') || '{}') }; } catch (e) { /* se usa el de fábrica */ }
  const base = () => THEMES.find((t) => t.id === cur.id) || THEMES[0];
  function apply() {
    const t = { ...base(), ...cur.colores }, st = document.documentElement.style;
    for (const k of Object.keys(V)) st.setProperty('--' + k, t[k]);
    st.setProperty('--on', lum(t.accent) > 0.18 ? '#14100c' : '#ffffff'); st.colorScheme = lum(t.bg) > 0.3 ? 'light' : 'dark';
    window.claqueta.invoke('ui-zoom', cur.tamano / 100);
    localStorage.setItem('tema', JSON.stringify(cur));
    drawRuler(); paintUi();
  }
  function set({ id, colores, tamano } = {}) {
    if (id !== undefined && !THEMES.some((t) => t.id === id)) throw new Error(`Temas: ${THEMES.map((t) => t.id).join(', ')}.`);
    for (const [k, v] of Object.entries(colores || {})) if (!V[k] || !HEX.test(v)) throw new Error(`Colores: ${Object.keys(V).join(', ')}, escritos como #ff8800.`);
    if (tamano !== undefined && !(tamano >= 80 && tamano <= 150)) throw new Error('El tamaño va de 80 a 150.');
    cur = { id: id || cur.id, colores: { ...(id ? {} : cur.colores), ...(colores || {}) }, tamano: tamano || cur.tamano };
    apply(); return cur;
  }
  function paintUi() {
    const box = $('#themes'); box.innerHTML = '';
    THEMES.forEach((t) => box.append(h('button', { class: 'theme' + (t.id === cur.id ? ' on' : ''), style: { background: t.panel, color: t.text }, onclick: () => set({ id: t.id }) },
      h('span', { class: 'sw' }, ['accent', 'accent2', 'video', 'audio'].map((k) => h('i', { style: { background: t[k] } }))), t.name)));
    const t = { ...base(), ...cur.colores }, cs = $('#themeColors');
    if (!cs.children.length) for (const [k, n] of Object.entries(V)) cs.append(h('label', {}, n, h('input', { type: 'color', id: 'tc-' + k, oninput: (e) => set({ colores: { [k]: e.target.value } }) })));
    for (const k of Object.keys(V)) if (document.activeElement !== $('#tc-' + k)) $('#tc-' + k).value = t[k];
    $('#uiZoom').value = cur.tamano;
  }
  $('#uiZoom').onchange = (e) => set({ tamano: Number(e.target.value) });
  $('#themeReset').onclick = () => set({ id: cur.id });
  $('#btnSettings').onclick = () => { paintUi(); $('#settingsDlg').showModal(); };
  $('#setClose').onclick = () => $('#settingsDlg').close();
  window.CQTEMA = { THEMES, set, get: () => cur };
  apply();
})();
