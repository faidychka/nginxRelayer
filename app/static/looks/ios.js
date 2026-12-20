// "iOS" look: wallpaper, light-bending glass edges and the draggable tab bar drop.
// Styles are in ios.css. Nothing here runs or shows while the standard look is on.
(() => {
  const root = document.documentElement, NS = 'http://www.w3.org/2000/svg';
  const on = () => root.dataset.style === 'ios';

  // ---------- wallpaper: glossy ribbons, coloured by the theme through CSS variables ----------
  const ribbon = (d, w) => `<path d="${d}" stroke="#000" stroke-opacity=".28" stroke-width="${w * 1.25}" transform="translate(0 ${w * .16})" filter="url(#wsoft)"/>
    <path d="${d}" style="stroke:var(--w-r)" stroke-width="${w}"/>
    <path d="${d}" style="stroke:var(--w-h)" stroke-opacity=".55" stroke-width="${w * .1}" transform="translate(0 ${-w * .25})" filter="url(#wedge)"/>
    <path d="${d}" style="stroke:var(--w-h)" stroke-opacity=".25" stroke-width="${w * .05}" transform="translate(0 ${w * .3})" filter="url(#wedge)"/>`;
  const wall = document.createElement('div');
  wall.id = 'wall'; wall.setAttribute('aria-hidden', 'true');
  wall.innerHTML = `<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" fill="none"><defs>
    <linearGradient id="wbg" x1="0" y1="0" x2="1" y2="1"><stop style="stop-color:var(--w-a)"/><stop offset="1" style="stop-color:var(--w-b)"/></linearGradient>
    <filter id="wsoft" filterUnits="userSpaceOnUse" x="-200" y="-200" width="2000" height="1400"><feGaussianBlur stdDeviation="18"/></filter>
    <filter id="wedge" filterUnits="userSpaceOnUse" x="-200" y="-200" width="2000" height="1400"><feGaussianBlur stdDeviation="2.5"/></filter></defs>
    <rect width="1600" height="1000" fill="url(#wbg)"/>
    ${ribbon('M-100 120C260 20 520 260 860 170S1380-40 1720 90', 74)}
    ${ribbon('M-100 560C180 420 420 700 800 640S1280 300 1720 420', 96)}
    ${ribbon('M-100 900C240 760 460 980 820 840S1340 760 1720 900', 84)}
    ${ribbon('M260-100C340 240 160 420 420 640S620 900 560 1120', 58)}
    ${ribbon('M1180-100C1060 220 1340 420 1220 700S1380 940 1330 1120', 64)}</svg>`;
  document.body.prepend(wall);

  // ---------- lens: the rim of the glass bends what is behind it ----------
  // Only Chromium can run an SVG filter on the backdrop; elsewhere the CSS blur alone is used.
  const canLens = /Chrome\//.test(navigator.userAgent);
  const defs = document.createElementNS(NS, 'svg');
  defs.setAttribute('width', 0); defs.setAttribute('height', 0); defs.style.position = 'absolute';
  if (canLens) document.body.append(defs);

  // ---------- glass settings (Settings → Appearance), kept in this browser ----------
  // [key, name, min, max, unit, what it does]
  const SET = [['blur', 'Размытие', 0, 30, 'px', 'Насколько мутное стекло'], ['bend', 'Преломление', 0, 80, 'px', 'Как сильно края гнут фон'], ['edge', 'Ширина края', 8, 50, 'px', 'Толщина скруглённой кромки'],
    ['tint', 'Затемнение', 0, 85, '%', 'Темнее — текст читается легче'], ['sat', 'Насыщенность', 100, 220, '%', 'Яркость красок за стеклом'], ['rim', 'Блик по краю', 0, 200, '%', 'Светлая линия по контуру']];
  const PRESETS = { clear: { blur: 1, bend: 40, edge: 26, tint: 26, sat: 125, rim: 100 }, frost: { blur: 14, bend: 34, edge: 26, tint: 34, sat: 160, rim: 100 }, solid: { blur: 24, bend: 20, edge: 18, tint: 72, sat: 140, rim: 60 } };
  const cfg = { ...PRESETS.clear };
  try { const s = JSON.parse(localStorage.getItem('relay_glass')) || {}; for (const [k, , a, z] of SET) if (Number.isFinite(s[k])) cfg[k] = Math.min(z, Math.max(a, s[k])); } catch (e) {}
  const setVars = () => { for (const [k, , , , u] of SET) root.style.setProperty('--g-' + k, u === '%' ? cfg[k] / 100 : cfg[k] + 'px'); };
  setVars();

  // glass made of one piece: [selector, bevel depth px, bend px]; the bend follows the setting
  const GLASS = [['.dock-in', 16, 22], ['.topbar .btn-icon', 12, 14], ['.bulk-bar', 14, 18], ['.sort-menu', 18, 26], ['.modal-box', 24, 34]];
  const PANES = '.main .card, .login, .mini';

  // displacement map: red/green say how far each pixel looks towards the middle
  // of a w × h shape; only the sw × sh piece at (ox, oy) is drawn
  function bendMap(w, h, r, depth, ox, oy, sw, sh) {
    const c = document.createElement('canvas'); c.width = sw; c.height = sh;
    const g = c.getContext('2d'), img = g.createImageData(sw, sh), px = img.data;
    const hx = w / 2 - r, hy = h / 2 - r;
    for (let y = oy, i = 0; y < oy + sh; y++) for (let x = ox; x < ox + sw; x++, i += 4) {
      const dx = x + .5 - w / 2, dy = y + .5 - h / 2, qx = Math.abs(dx) - hx, qy = Math.abs(dy) - hy;
      let nx = 0, ny = 0, inside; // distance to the outline and the direction out of the shape
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); inside = r - l; nx = qx / l; ny = qy / l; }
      else if (qx > qy) { inside = r - qx; nx = 1; } else { inside = r - qy; ny = 1; }
      const t = Math.min(1, Math.max(0, 1 - inside / depth)), k = (1 - Math.sqrt(1 - t * t)) * .5; // round bevel
      px[i] = 127.5 - nx * Math.sign(dx) * k * 255; px[i + 1] = 127.5 - ny * Math.sign(dy) * k * 255; px[i + 2] = 127; px[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return c.toDataURL();
  }
  let n = 0;
  const made = new Map(); // same size and settings → same filter
  function lens(el, w, h, r, depth, bend, part) {
    const [ox, oy, sw, sh] = part || [0, 0, w, h];
    if (!bend) { el.style.setProperty('--lens', 'blur(0px)'); return; }
    const key = [w, h, r, depth, bend, ox, oy, sw, sh, !part].join();
    let id = made.get(key);
    if (!id) {
      made.set(key, id = 'lens-' + ++n);
      // menus and windows: red bends a little less than blue, a thin colour fringe like in real glass.
      // Cards get one plain pass: there are many of them and three passes each made scrolling slow.
      const ch = (name, row, k) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${bend * 2 * k}" xChannelSelector="R" yChannelSelector="G" result="d${name}"/><feColorMatrix in="d${name}" values="${row}  0 0 0 1 0" result="${name}"/>`;
      const f = document.createElementNS(NS, 'filter');
      for (const [k, v] of Object.entries({ id, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', x: 0, y: 0, width: sw, height: sh, 'color-interpolation-filters': 'sRGB' })) f.setAttribute(k, v);
      f.innerHTML = `<feImage href="${bendMap(w, h, r, Math.min(depth, w / 2, h / 2), ox, oy, sw, sh)}" x="0" y="0" width="${sw}" height="${sh}" preserveAspectRatio="none" result="map"/>`
        + (part ? `<feDisplacementMap in="SourceGraphic" in2="map" scale="${bend * 2}" xChannelSelector="R" yChannelSelector="G"/>` : ch('r', '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0', .92) + ch('g', '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0', 1) + ch('b', '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0', 1.08)
        + '<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/>');
      defs.append(f);
    }
    el.style.setProperty('--lens', `url(#${id})`);
  }
  const radius = (el, w, h) => Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);

  // A card is blurred as a whole, but bent only in strips along its edges: the middle has nothing to bend,
  // and bending the full area of a big card on every scrolled frame is too slow.
  function pane(el) {
    let g = el.querySelector(':scope > .glass');
    if (!g) { g = document.createElement('div'); g.className = 'glass'; g.setAttribute('aria-hidden', 'true'); g.innerHTML = '<i></i>'; el.append(g); }
    const w = el.offsetWidth, h = el.offsetHeight; if (!canLens || !w || !h) return;
    const key = [w, h, cfg.bend, cfg.edge].join(); if (g._key === key) return; g._key = key;
    const t = Math.ceil(Math.max(cfg.edge, cfg.bend, 36)) + 4, r = radius(el, w, h);
    const parts = h <= t * 2.6 || w <= t * 2.6 ? [[0, 0, w, h]] : [[0, 0, w, t], [0, h - t, w, t], [0, t, t, h - 2 * t], [w - t, t, t, h - 2 * t]];
    while (g.children.length > parts.length + 1) g.lastChild.remove();
    while (g.children.length < parts.length + 1) g.append(document.createElement('i'));
    parts.forEach((p, k) => {
      const s = g.children[k + 1]; [s.style.left, s.style.top, s.style.width, s.style.height] = p.map(v => v + 'px');
      lens(s, w, h, r, cfg.edge, cfg.bend, p);
    });
  }
  const params = new Map();
  const shape = el => {
    if (made.size > 160) { made.clear(); defs.replaceChildren(); queueMicrotask(glassAll); return; } // many window sizes were tried: start over
    const p = params.get(el); if (!p) return pane(el);
    const w = el.offsetWidth, h = el.offsetHeight; if (canLens && w && h) lens(el, w, h, radius(el, w, h), p[0], Math.round(p[1] * cfg.bend / 40));
  };
  const ro = new ResizeObserver(es => { if (on()) es.forEach(e => e.target.isConnected ? shape(e.target) : ro.unobserve(e.target)); });
  for (const [sel, depth, bend] of GLASS) document.querySelectorAll(sel).forEach(el => { params.set(el, [depth, bend]); ro.observe(el); });
  const watchPanes = () => document.querySelectorAll(PANES).forEach(el => { ro.observe(el); if (on()) pane(el); });
  const glassAll = () => { document.querySelectorAll('.glass').forEach(g => g._key = ''); params.forEach((p, el) => shape(el)); watchPanes(); };
  // the monitor list is drawn anew on every refresh
  const nodes = document.getElementById('nodesContainer');
  if (nodes) new MutationObserver(watchPanes).observe(nodes, { childList: true });

  const box = document.getElementById('glassSet');
  if (box) {
    box.innerHTML = SET.map(([k, name, a, z, u, hint]) => `<label class="g-row"><span><b>${name}</b><span class="hint">${hint}</span></span><output id="g-${k}"></output><input type="range" min="${a}" max="${z}" data-g="${k}" aria-label="${name}"></label>`).join('');
    const seg = document.getElementById('glassPresets');
    const show = () => {
      for (const [k, , a, z, u] of SET) { const i = box.querySelector(`[data-g=${k}]`); i.value = cfg[k]; i.style.setProperty('--at', (cfg[k] - a) / (z - a)); document.getElementById('g-' + k).textContent = cfg[k] + ' ' + u; }
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('active', SET.every(([k]) => PRESETS[b.dataset.preset][k] === cfg[k])));
    };
    let wait;
    const change = v => { Object.assign(cfg, v); setVars(); show(); try { localStorage.setItem('relay_glass', JSON.stringify(cfg)); } catch (e) {} cancelAnimationFrame(wait); wait = requestAnimationFrame(glassAll); };
    box.addEventListener('input', e => change({ [e.target.dataset.g]: +e.target.value }));
    seg.addEventListener('click', e => { const b = e.target.closest('button'); if (b) change(PRESETS[b.dataset.preset]); });
    show();
  }

  // ---------- tab bar drop ----------
  const dock = document.querySelector('.dock-in');
  let place = () => {};
  if (dock) {
    const blob = document.createElement('span'); blob.className = 'blob'; dock.prepend(blob);
    const tabs = [...dock.querySelectorAll('.di[data-dock]')];
    let drag = null, moved = false;
    const column = () => getComputedStyle(dock).flexDirection === 'column';
    place = () => {
      const t = dock.querySelector('.di.on'); if (!t || drag || !on()) return;
      blob.style.width = t.offsetWidth + 'px'; blob.style.height = t.offsetHeight + 'px';
      blob.style.transform = `translate(${t.offsetLeft}px, ${t.offsetTop}px)`;
    };
    new MutationObserver(place).observe(dock, { subtree: true, attributes: true, attributeFilter: ['class'] });
    new ResizeObserver(place).observe(dock);
    tabs.forEach(t => t.draggable = false);
    const nearest = e => tabs.reduce((best, t) => {
      const b = t.getBoundingClientRect(), d = column() ? Math.abs(e.clientY - b.top - b.height / 2) : Math.abs(e.clientX - b.left - b.width / 2);
      return d < best.d ? { t, d } : best;
    }, { d: Infinity }).t;
    dock.addEventListener('pointerdown', e => {
      moved = false;
      if (on() && e.button === 0 && e.target.closest('.di.on')) drag = { x: e.clientX, y: e.clientY };
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      if (!moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      moved = true; blob.classList.add('held');
      const b = dock.getBoundingClientRect(), col = column(), first = tabs[0], last = tabs[tabs.length - 1];
      const at = (p, size, a, z) => Math.max(a, Math.min(z, p - size / 2));
      const x = col ? first.offsetLeft : at(e.clientX - b.left, blob.offsetWidth, first.offsetLeft, last.offsetLeft);
      const y = col ? at(e.clientY - b.top, blob.offsetHeight, first.offsetTop, last.offsetTop) : first.offsetTop;
      blob.style.transform = `translate(${x}px, ${y}px) scale(1.1, 1.16)`;
    });
    const end = e => {
      if (!drag) return;
      drag = null; blob.classList.remove('held');
      if (moved && e.type === 'pointerup') location.hash = nearest(e).getAttribute('href');
      place();
      setTimeout(() => moved = false); // the click that follows a drag is swallowed below
    };
    addEventListener('pointerup', end); addEventListener('pointercancel', end);
    dock.addEventListener('click', e => { if (moved) e.preventDefault(); }, true);
  }

  window.applyStyle = name => {
    name = ['ios', 'remna', 'mc', 'gh', 'tg', 'dc', 'vb', 'wa', 'ym', 'sp', 'mi'].includes(name) ? name : 'std';
    root.dataset.style = name;
    root.classList.toggle('lens', canLens);
    setIcons(name); // remna.js
    try { localStorage.setItem('relay_style', name); } catch (e) {}
    document.querySelectorAll('.style-card').forEach(c => { c.classList.toggle('active', c.dataset.styleVal === name); c.setAttribute('aria-pressed', c.dataset.styleVal === name); });
    if (on()) { glassAll(); requestAnimationFrame(place); }
  };
  applyStyle(root.dataset.style);
})();
