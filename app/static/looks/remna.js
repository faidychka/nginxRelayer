// Shared by all looks but "std" and "ios": icon sets, burger menu, sidebar logo. Styles: remna, mc, gh, tg, apps .css.
// Icons are tagged with data-i="<material name>"; the icon file of the look (loaded only when it is on) maps it to a picture.
(() => {
  const root = document.documentElement;
  // names that all four icon files have; any other icon stays a Material Symbol instead of an empty square
  const HAVE = new Set('add arrow_back arrow_drop_down auto_awesome backup badge check check_circle checklist close construction content_copy delete dns dock_to_bottom dock_to_left dock_to_right download edit encrypted error fact_check favorite flag forum gpp_bad history home http image info insights key lan language link link_off lock logout monitor_heart monitoring move_up network_ping notifications open_in_new palette pause pause_circle play_arrow progress_activity public receipt_long refresh report save schedule search send settings settings_backup_restore sort speed style timeline travel_explore trending_up tune upload upload_file verified'.split(' '));
  const tag = el => { const n = el.textContent.trim(); if (!HAVE.has(n)) delete el.dataset.i; else if (el.dataset.i !== n) el.dataset.i = n; };
  const tagAll = node => { if (node.matches?.('.msi')) tag(node); node.querySelectorAll?.('.msi').forEach(tag); };
  const watch = new MutationObserver(list => list.forEach(m => {
    const own = m.target.nodeType === 1 && m.target.closest('.msi'); if (own) tag(own);
    m.addedNodes.forEach(tagAll);
  }));

  const dock = document.querySelector('.dock-in'), bar = document.querySelector('.topbar .flex.items-center.gap-3');
  const open = v => { root.classList.toggle('rw-open', v); document.querySelector('.rw-burger')?.setAttribute('aria-expanded', v); };
  if (dock && bar) {
    dock.insertAdjacentHTML('afterbegin', '<div class="rw-brand rw-only"><img src="/static/img/logo.png" alt="" onerror="this.remove()"><span class="msi">monitor_heart</span><span><b>Nginx</b> Relay</span></div>');
    bar.insertAdjacentHTML('afterbegin', '<button class="rw-burger" type="button" aria-label="Меню" aria-expanded="false"><i></i></button>');
    document.addEventListener('click', e => {
      if (e.target.closest('.rw-burger') && !root.classList.contains('rw-open')) open(true);
      else if (!e.target.closest('.dock') || e.target.closest('.di')) open(false);
    });
    addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  }

  const narrow = matchMedia('(max-width: 899px)');
  const side = () => root.classList.toggle('rw-side', narrow.matches || ['left', 'right'].includes(root.dataset.nav));
  narrow.addEventListener('change', side); new MutationObserver(side).observe(root, { attributeFilter: ['data-nav'] }); side();

  // looks that come with their own icon set
  const SETS = { remna: 'remna-icons.css', mc: 'mc-icons.css', gh: 'gh-icons.css', mi: 'mi-icons.css' };
  window.setIcons = style => {
    watch.disconnect(); open(false);
    document.getElementById('iconSet')?.remove();
    if (!SETS[style]) return;
    document.head.insertAdjacentHTML('beforeend', `<link id="iconSet" rel="stylesheet" href="/static/looks/${SETS[style]}">`);
    tagAll(document.body);
    watch.observe(document.body, { childList: true, subtree: true });
  };
})();
