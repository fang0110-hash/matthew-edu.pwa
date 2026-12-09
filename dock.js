/**
 * =========================================================================
 * dock.js — GitHub + Vercel 獨立託管專用導覽列 (Dock v5)
 * 樣式：左下角浮動圓形按鈕（含高辨識外圍光圈）+ 展開長膠囊 + 圓胖雙色小臉圖示
 * 配色：自動連動三組自訂主題（晴空奶油手帳 / 森林小探險 / 星空夜讀）與系統深淺色
 * 字型：支援閱讀障礙友善字型（Lexend / Atkinson Hyperlegible / Noto Sans TC）
 * =========================================================================
 */
(function () {
  'use strict';

  // 各頁面對應的 Vercel 靜態檔案路徑（Linux 伺服器區分大小寫，統一採小寫）
  var PAGE_ROUTES = {
    mandarin: '/mandarin.html',
    vocab:    '/vocab.html',
    edulab:   '/edulab.html',
    schedule: '/timetable.html',
    booker:   '/booker.html'
  };

  var VALID_THEMES = ['cream_sky', 'forest_adventure', 'starry_night'];

  // 從 localStorage 讀取主頁儲存的主題設定，讓其他子頁面也能自動同步色系
  function applySavedThemeIfNeeded() {
    var html = document.documentElement;
    if (html.getAttribute('data-theme')) return;
    try {
      var cached = JSON.parse(localStorage.getItem('matthewTheme_V38') || 'null');
      if (cached) {
        var themeId = VALID_THEMES.indexOf(cached.themeId) !== -1
          ? cached.themeId
          : (cached.isDark === false ? 'cream_sky' : 'starry_night');
        html.setAttribute('data-theme', themeId);
        if (themeId === 'starry_night') html.classList.add('dark');
        else html.classList.remove('dark');
      }
    } catch (e) {}
  }

  // 判斷目前是否為深色主題（優先依照 data-theme / .dark，其次才參考系統設定）
  function isDarkTheme() {
    var html = document.documentElement;
    var attr = html.getAttribute('data-theme');
    if (attr === 'starry_night') return true;
    if (attr === 'cream_sky' || attr === 'forest_adventure') return false;
    if (html.classList.contains('dark')) return true;
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  // 動態注入 Dock v5 完整樣式（避免重複注入）
  function injectStyles() {
    if (document.getElementById('dock-v5-style')) return;
    var style = document.createElement('style');
    style.id = 'dock-v5-style';
    style.textContent = [
      /* 預設與晴空奶油手帳 */
      ':root, html[data-theme="cream_sky"] {',
      '  --dk-bg:   #F5F2EB;',
      '  --dk-bar:  #EFE8DC;',
      '  --dk-ink:  #334057;',
      '  --dk-mute: #68778F;',
      '  --dk-line: #D4C6B4;',
      '  --dk-blush:#E3ACB3;',
      '  --dock-bar: var(--dk-bar);',
      '  --dock-halo-inner: rgba(255, 255, 255, .92);',
      '  --dock-halo-outer: color-mix(in srgb, var(--c, #5D87A1) 34%, transparent);',
      '  --dock-halo-glow:  color-mix(in srgb, var(--c, #5D87A1) 48%, #ffffff);',
      '  --dock-spring: cubic-bezier(.34, 1.45, .64, 1);',
      '  --dock-ease: cubic-bezier(.22, 1, .36, 1);',
      '}',
      /* 森林小探險 */
      'html[data-theme="forest_adventure"] {',
      '  --dk-bg:   #F4EBDD;',
      '  --dk-bar:  #ECE2D1;',
      '  --dk-ink:  #355F63;',
      '  --dk-mute: #667C74;',
      '  --dk-line: #C4BBA9;',
      '  --dk-blush:#E3ACB3;',
      '  --dock-halo-inner: rgba(255, 255, 255, .92);',
      '  --dock-halo-outer: color-mix(in srgb, var(--c, #355F63) 34%, transparent);',
      '  --dock-halo-glow:  color-mix(in srgb, var(--c, #355F63) 48%, #ffffff);',
      '}',
      /* 星空夜讀 */
      'html[data-theme="starry_night"], html.dark {',
      '  --dk-bg:   #263145;',
      '  --dk-bar:  #334057;',
      '  --dk-ink:  #F5F2EB;',
      '  --dk-mute: #B6C6D1;',
      '  --dk-line: #4E6280;',
      '  --dk-blush:#C9AAA8;',
      '  --dock-halo-inner: rgba(255, 255, 255, .32);',
      '  --dock-halo-outer: color-mix(in srgb, var(--c, #6891AA) 42%, transparent);',
      '  --dock-halo-glow:  rgba(255, 255, 255, .58);',
      '}',
      /* 若子頁面未設定 data-theme，則回退跟隨系統深色模式 */
      '@media (prefers-color-scheme: dark) {',
      '  html:not([data-theme]) {',
      '    --dk-bg: #263145; --dk-bar: #334057; --dk-ink: #F5F2EB; --dk-mute: #B6C6D1; --dk-line: #4E6280; --dk-blush: #C9AAA8;',
      '    --dock-halo-inner: rgba(255, 255, 255, .32);',
      '    --dock-halo-outer: color-mix(in srgb, var(--c, #6891AA) 42%, transparent);',
      '    --dock-halo-glow: rgba(255, 255, 255, .58);',
      '  }',
      '}',
      '@media print { .dock-root, .dock-scrim, .dock-toast { display: none !important; } }',
      'html body { padding-bottom: calc(84px + env(safe-area-inset-bottom)) !important; }',
      '.dock-root {',
      '  position: fixed;',
      '  left: calc(14px + env(safe-area-inset-left, 0px));',
      '  bottom: calc(14px + env(safe-area-inset-bottom, 0px));',
      '  z-index: 9500;',
      '  width: 56px;',
      '  border-radius: 28px;',
      '  background: transparent;',
      '  font-family: var(--font-main, "Lexend", "Atkinson Hyperlegible", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif);',
      '  letter-spacing: 0.04em;',
      '  -webkit-tap-highlight-color: transparent;',
      '  transition: width .34s var(--dock-ease), background .2s, box-shadow .2s, transform .3s var(--dock-ease), opacity .2s;',
      '}',
      '.dock-root.open {',
      '  width: 184px;',
      '  background: var(--dk-bar);',
      '  box-shadow: 0 0 0 1.5px var(--dk-line), 0 12px 28px rgba(33,43,44,.26);',
      '}',
      '.dock-root.dock-hidden { transform: translateX(-160%); opacity: 0; }',
      /* 左下浮動按鈕與外圍發光光圈 */
      '.dock-fab {',
      '  position: relative; display: flex; align-items: center; width: 100%; height: 56px; padding: 0;',
      '  border: 2.5px solid rgba(255, 255, 255, .95); border-radius: 28px;',
      '  background: linear-gradient(145deg, color-mix(in srgb, var(--c, #5D87A1) 82%, #ffffff), var(--c, #5D87A1));',
      '  color: #FFFFFF; font: inherit; cursor: pointer;',
      '  box-shadow: 0 0 0 3px var(--dock-halo-inner), 0 0 0 6px var(--dock-halo-outer), 0 0 20px var(--dock-halo-glow), 0 8px 22px rgba(0, 0, 0, .38);',
      '  transition: box-shadow .2s, transform .15s, border-color .2s;',
      '}',
      /* 收合狀態的外圍柔和呼吸光圈，讓按鈕在任何背景都清晰可辨 */
      '.dock-root:not(.open) .dock-fab::before {',
      '  content: "";',
      '  position: absolute;',
      '  inset: -7px;',
      '  border-radius: 999px;',
      '  border: 2px solid color-mix(in srgb, var(--c, #5D87A1) 55%, #ffffff);',
      '  opacity: .65;',
      '  pointer-events: none;',
      '  animation: dock-halo-pulse 2.8s ease-out infinite;',
      '}',
      '@keyframes dock-halo-pulse {',
      '  0%   { transform: scale(.96); opacity: .72; }',
      '  70%  { transform: scale(1.16); opacity: 0; }',
      '  100% { transform: scale(1.16); opacity: 0; }',
      '}',
      '.dock-fab:active { transform: scale(.93); }',
      '.dock-root.open .dock-fab { border-color: rgba(255, 255, 255, .45); box-shadow: none; }',
      '.dock-fab-tag {',
      '  position: absolute; left: 50%; bottom: -8px; transform: translateX(-50%);',
      '  padding: 1px 7px; border-radius: 99px; background: #FFFFFF; color: #334057;',
      '  font-size: 10px; font-weight: 900; line-height: 1.35; letter-spacing: .5px;',
      '  box-shadow: 0 2px 8px rgba(0, 0, 0, .35); pointer-events: none; white-space: nowrap;',
      '  transition: opacity .16s;',
      '}',
      '.dock-root.open .dock-fab-tag { opacity: 0; }',
      '.dock-fi { width: 51px; height: 51px; flex: none; display: flex; align-items: center; justify-content: center; }',
      '.dock-fi .dock-ico { width: 32px; height: 32px; }',
      '.dock-fab .dock-ico svg { --dock-bar: var(--c, #5D87A1); }',
      '.dock-ft {',
      '  font-size: 14px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;',
      '  padding-right: 12px; opacity: 0; transition: opacity .2s;',
      '}',
      '.dock-root.open .dock-ft { opacity: 1; }',
      '.dock-fl { max-height: 0; overflow: hidden; padding: 0 5px; transition: max-height .38s var(--dock-ease), padding .3s; }',
      '.dock-root.open .dock-fl { max-height: min(320px, 56vh); overflow-y: auto; padding: 6px 5px 10px; -webkit-overflow-scrolling: touch; }',
      '.dock-row {',
      '  display: flex; align-items: center; gap: 8px; width: 100%; height: 42px; padding: 0 10px;',
      '  border: 0; border-radius: 21px; background: none; color: var(--dk-ink);',
      '  font: inherit; font-size: 14px; font-weight: 800; white-space: nowrap; text-align: left; cursor: pointer;',
      '  opacity: 0; transform: translateY(-8px);',
      '  transition: opacity .2s .06s, transform .3s .06s var(--dock-spring);',
      '}',
      '.dock-root.open .dock-row { opacity: 1; transform: none; }',
      '.dock-row .dock-ico { width: 24px; height: 24px; flex: none; color: var(--c); }',
      '.dock-row.on { background: color-mix(in srgb, var(--c) 18%, var(--dk-bar)); box-shadow: inset 0 0 0 1.5px var(--c); }',
      '.dock-car { margin-left: auto; font-size: 16px; line-height: 1; color: var(--dk-mute); transition: transform .25s; }',
      '.dock-row.ex .dock-car { transform: rotate(90deg); }',
      '.dock-row.sub { height: 36px; padding-left: 38px; font-size: 13px; font-weight: 700; color: var(--dk-mute); }',
      '.dock-row.sub.cur {',
      '  color: var(--dk-ink);',
      '  background: color-mix(in srgb, var(--c) 14%, var(--dk-bar));',
      '  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 60%, transparent);',
      '}',
      '.dock-ico { display: block; }',
      '.dock-ico svg {',
      '  width: 100%; height: 100%; fill: currentColor; stroke: currentColor;',
      '  stroke-width: 1.7; stroke-linejoin: round; stroke-linecap: round; overflow: visible;',
      '}',
      '.dock-ico svg .d { opacity: .5; }',
      '.dock-ico svg .cut { fill: var(--dock-bar); stroke: none; }',
      '.dock-ico svg .smile { fill: none; stroke: var(--dock-bar); stroke-width: 1.3; }',
      '.dock-ico svg .blush { fill: var(--dk-blush); stroke: none; opacity: .85; }',
      '.dock-ico svg .pl { stroke: var(--dock-bar); stroke-width: 1.4; }',
      '.dock-ico svg .ray { fill: none; stroke: currentColor; stroke-width: 2.6; }',
      '.dock-ico svg .gap { fill: none; stroke: var(--dock-bar); stroke-width: 4.4; }',
      '.dock-ico svg .ring { transform-box: fill-box; transform-origin: center; animation: dock-orbit 8s linear infinite; }',
      '@keyframes dock-orbit { to { transform: rotate(360deg); } }',
      '.dock-scrim {',
      '  position: fixed; inset: 0; z-index: 9450; background: rgba(33,43,44,.38);',
      '  opacity: 0; pointer-events: none; transition: opacity .25s;',
      '}',
      '.dock-scrim.show { opacity: 1; pointer-events: auto; }',
      '.dock-toast {',
      '  pointer-events: none; position: fixed; bottom: calc(84px + env(safe-area-inset-bottom)); left: 50%;',
      '  transform: translateX(-50%) translateY(6px); z-index: 9600; padding: 6px 14px; border-radius: 99px;',
      '  background: #334057; color: #F5F2EB; font-size: 12px; font-weight: 700; white-space: nowrap;',
      '  opacity: 0; transition: opacity .2s ease, transform .2s ease; box-shadow: 0 6px 18px rgba(33,43,44,.3);',
      '}',
      '.dock-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }',
      '.dock-fab:focus-visible, .dock-row:focus-visible { outline: 2px solid var(--c, #355F63); outline-offset: 2px; }',
      '@media (prefers-reduced-motion: reduce) {',
      '  .dock-root, .dock-fab, .dock-fl, .dock-row, .dock-ft, .dock-car, .dock-scrim, .dock-toast { transition: none !important; }',
      '  .dock-ico svg .ring, .dock-root:not(.open) .dock-fab::before { animation: none !important; }',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function initDock() {
    if (window.Dock && window.Dock.ready) return;
    applySavedThemeIfNeeded();
    injectStyles();

    var EYES = function (x1, x2, y) {
      return '<circle class="cut" cx="' + x1 + '" cy="' + y + '" r="1"/><circle class="cut" cx="' + x2 + '" cy="' + y + '" r="1"/>';
    };

    var SVG = {
      mission: '<svg viewBox="0 0 24 24"><path class="d" d="M8 12.6 5.2 15.6c-.5.5-.2 1.4.5 1.4H8.5zM16 12.6l2.8 3c.5.5.2 1.4-.5 1.4H15.5z"/><path d="M12 2.8c2.9 2 4.5 5 4.5 8.6 0 2-.5 3.7-1.2 4.8H8.7c-.7-1.1-1.2-2.8-1.2-4.8 0-3.6 1.6-6.6 4.5-8.6z"/>' + EYES(10.4, 13.6, 10.2) + '<path class="smile" d="M11.1 12.4q.9.8 1.8 0"/><ellipse class="blush" cx="9.3" cy="12" rx="1" ry=".7"/><ellipse class="blush" cx="14.7" cy="12" rx="1" ry=".7"/><path d="M10.3 18h3.4c0 1.7-.8 2.9-1.7 3.4-.9-.5-1.7-1.7-1.7-3.4z"/></svg>',
      study: '<svg viewBox="0 0 24 24"><path d="M3.4 6.4c2.7-.7 5.6-.3 7.8 1.3v11.2c-2.2-1.5-5-1.8-7.6-1.1-.7.2-1.2-.3-1.2-1V7.4c0-.5.4-.9 1-1z"/><path class="d" d="M20.6 6.4c-2.7-.7-5.6-.3-7.8 1.3v11.2c2.2-1.5 5-1.8 7.6-1.1.7.2 1.2-.3 1.2-1V7.4c0-.5-.4-.9-1-1z"/>' + EYES(6.8, 17.2, 12.4) + '<path class="smile" d="M6.1 14.4q.7.7 1.4 0M16.5 14.4q.7.7 1.4 0"/></svg>',
      life: '<svg viewBox="0 0 24 24"><path class="ray" d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4 7 7M17 17l1.6 1.6M5.4 18.6 7 17M17 7l1.6-1.6"/><circle cx="12" cy="12" r="5.8"/>' + EYES(10.1, 13.9, 11.5) + '<path class="smile" d="M10.6 13.6q1.4 1.3 2.8 0"/><ellipse class="blush" cx="8.8" cy="13.2" rx="1.1" ry=".7"/><ellipse class="blush" cx="15.2" cy="13.2" rx="1.1" ry=".7"/></svg>',
      booker: '<svg viewBox="0 0 24 24"><g class="ring"><ellipse class="gap" cx="12" cy="12" rx="10.6" ry="3.8" transform="rotate(-24 12 12)"/><ellipse class="ray" cx="12" cy="12" rx="10.6" ry="3.8" transform="rotate(-24 12 12)"/></g><circle class="pl" cx="12" cy="12" r="6.6"/>' + EYES(10.1, 13.9, 11.3) + '<path class="smile" d="M10.7 13.5q1.3 1.2 2.6 0"/><ellipse class="blush" cx="8.8" cy="13.1" rx="1.1" ry=".7"/><ellipse class="blush" cx="15.2" cy="13.1" rx="1.1" ry=".7"/></svg>'
    };

    // 搭配三組主題色系的和諧高對比按鈕色彩
    var GROUPS = [
      {
        id: 'mission', svg: SVG.mission, name: '任務', color: '#5D87A1', dark: '#6891AA',
        items: [
          { id: 'tasks',        icon: '🎯', name: '任務', tab: 'tasks' },
          { id: 'wallet',       icon: '🪙', name: '存摺', tab: 'wallet' },
          { id: 'achievements', icon: '🏆', name: '成就', tab: 'achievements' }
        ]
      },
      {
        id: 'study', svg: SVG.study, name: '學習', color: '#355F63', dark: '#549E88',
        items: [
          { id: 'mandarin', icon: '⛩️', name: '國語',   page: 'mandarin' },
          { id: 'vocab',    icon: '🔤', name: '單字',   page: 'vocab' },
          { id: 'edulab',   icon: '⭐', name: '自學庫', page: 'edulab' }
        ]
      },
      {
        id: 'life', svg: SVG.life, name: '生活', color: '#C86D6D', dark: '#D97A85',
        items: [
          { id: 'calendar', icon: '🗓️', name: '行事曆', tab: 'calendar' },
          { id: 'schedule', icon: '🎒', name: '課表',   page: 'schedule' },
          { id: 'diary',    icon: '✒️', name: '筆記',   tab: 'diary' }
        ]
      },
      {
        id: 'booker', svg: SVG.booker, name: '布可', color: '#B98532', dark: '#D49A3E',
        direct: { id: 'booker', icon: '🪐', name: '布可星球', page: 'booker' }
      }
    ];

    var body = document.body;
    var PAGE = body.getAttribute('data-dock-page') || 'index';
    var IS_INDEX = PAGE === 'index';
    var current = IS_INDEX ? (body.dataset.activeTab || 'tasks') : PAGE;
    var lastVisited = { mission: 'tasks', study: 'mandarin', life: 'calendar' };
    var expanded = null;
    var toastTimer = null;
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    var pick = function (g) { return isDarkTheme() ? g.dark : g.color; };

    function el(tag, cls) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      return e;
    }

    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 2000);
    }

    function findGroupByItem(itemId) {
      for (var i = 0; i < GROUPS.length; i++) {
        var g = GROUPS[i];
        if (g.direct && g.direct.id === itemId) return g;
        if (g.items) {
          for (var j = 0; j < g.items.length; j++) {
            if (g.items[j].id === itemId) return g;
          }
        }
      }
      return GROUPS[0];
    }

    // 獨立託管路由跳轉（直接切換 HTML 檔案）
    function navigate(url) {
      if (typeof window.confirmLeave === 'function' && window.confirmLeave !== null) {
        window.confirmLeave(null, url);
      } else {
        window.location.href = url;
      }
    }

    function go(it, grp) {
      current = it.id;
      if (grp && grp.items) lastVisited[grp.id] = it.id;
      closeMenu();
      render();

      if (it.page) {
        if (PAGE === it.page) return;
        showToast('⏳ 前往「' + it.name + '」...');
        navigate(PAGE_ROUTES[it.page] || ('/' + it.page + '.html'));
        return;
      }

      if (IS_INDEX && typeof window.showDashboardTab === 'function') {
        window.showDashboardTab(it.tab);
        return;
      }

      showToast('⏳ 前往「' + it.name + '」...');
      navigate('/index.html?tab=' + encodeURIComponent(it.tab));
    }

    /* ---------- 建立 DOM ---------- */
    var scrim = el('div', 'dock-scrim');
    var root = el('nav', 'dock-root');
    root.setAttribute('role', 'navigation');
    root.setAttribute('aria-label', '主選單');

    var fab = el('button', 'dock-fab');
    fab.type = 'button';
    fab.setAttribute('aria-label', '開啟選單');
    fab.setAttribute('aria-expanded', 'false');

    var fabIco = el('span', 'dock-fi');
    var fabTxt = el('span', 'dock-ft');
    var fabTag = el('span', 'dock-fab-tag');
    fabTag.textContent = '選單';
    fab.appendChild(fabIco);
    fab.appendChild(fabTxt);
    fab.appendChild(fabTag);

    var list = el('div', 'dock-fl');
    root.appendChild(fab);
    root.appendChild(list);

    var toast = el('div', 'dock-toast');
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    body.appendChild(scrim);
    body.appendChild(root);
    body.appendChild(toast);

    function openMenu() {
      expanded = findGroupByItem(current).id;
      render();
      root.classList.add('open');
      scrim.classList.add('show');
      fab.setAttribute('aria-expanded', 'true');
    }

    function closeMenu() {
      root.classList.remove('open');
      scrim.classList.remove('show');
      fab.setAttribute('aria-expanded', 'false');
    }

    fab.addEventListener('click', function () {
      if (root.classList.contains('open')) closeMenu();
      else openMenu();
    });
    scrim.addEventListener('click', closeMenu);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeMenu();
    });

    /* 點分類：展開/收起它的子項目；點子項目：前往；布可：直接前往 */
    list.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-g],[data-i]') : null;
      if (!b) return;
      if (b.dataset.i) {
        var grp = findGroupByItem(b.dataset.i), it = null;
        grp.items.forEach(function (x) { if (x.id === b.dataset.i) it = x; });
        if (it) go(it, grp);
        return;
      }
      var g = GROUPS.filter(function (x) { return x.id === b.dataset.g; })[0];
      if (!g) return;
      if (g.direct) { go(g.direct, g); return; }
      expanded = expanded === g.id ? null : g.id;
      render();
    });

    /* ---------- 渲染 ---------- */
    function render() {
      var activeGrp = findGroupByItem(current);
      var curItem = activeGrp.direct || activeGrp.items[0];
      if (activeGrp.items) {
        activeGrp.items.forEach(function (it) { if (it.id === current) curItem = it; });
      }

      root.style.setProperty('--c', pick(activeGrp));
      fabIco.innerHTML = '<span class="dock-ico" style="width:34px;height:34px">' + activeGrp.svg + '</span>';
      fabTxt.textContent = (activeGrp.items && curItem.name !== activeGrp.name)
        ? activeGrp.name + ' · ' + curItem.name
        : activeGrp.name;

      list.innerHTML = GROUPS.map(function (g) {
        var on = g.id === activeGrp.id;
        var ex = !!g.items && g.id === expanded;
        var h = '<button class="dock-row' + (on ? ' on' : '') + (ex ? ' ex' : '') + '" style="--c:' + pick(g) + '" data-g="' + g.id + '">' +
          '<span class="dock-ico">' + g.svg + '</span>' + g.name + (g.items ? '<span class="dock-car">›</span>' : '') + '</button>';
        if (ex) {
          g.items.forEach(function (it) {
            h += '<button class="dock-row sub' + (it.id === current ? ' cur' : '') + '" style="--c:' + pick(g) + '" data-i="' + it.id + '">' + it.icon + ' ' + it.name + '</button>';
          });
        }
        return h;
      }).join('');
    }

    function setActive(id) {
      current = id;
      render();
    }

    // 輸入文字時自動將左下角按鈕滑出收起，避免擋住輸入框
    var TYPING = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=button]),textarea,select,[contenteditable="true"]';
    document.addEventListener('focusin', function (e) {
      if (e.target.matches && e.target.matches(TYPING)) {
        closeMenu();
        root.classList.add('dock-hidden');
      }
    });
    document.addEventListener('focusout', function () {
      setTimeout(function () {
        var a = document.activeElement;
        if (!a || !a.matches || !a.matches(TYPING)) root.classList.remove('dock-hidden');
      }, 120);
    });

    // 監聽 <html> 的 data-theme 與 class 變化，切換主題時自動同步 Dock 配色
    if (typeof MutationObserver !== 'undefined') {
      var obs = new MutationObserver(function () { render(); });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });
    }

    // 跨分頁同步主題變更
    window.addEventListener('storage', function (e) {
      if (e.key === 'matthewTheme_V38') {
        document.documentElement.removeAttribute('data-theme');
        applySavedThemeIfNeeded();
        render();
      }
    });

    if (mq) {
      var onMq = function () { render(); };
      if (mq.addEventListener) mq.addEventListener('change', onMq);
      else if (mq.addListener) mq.addListener(onMq);
    }

    render();
    window.Dock = {
      ready: true,
      setActive: setActive,
      syncTheme: render,
      hide: function () { closeMenu(); root.classList.add('dock-hidden'); },
      show: function () { root.classList.remove('dock-hidden'); }
    };
  }

  if (document.body) initDock();
  else document.addEventListener('DOMContentLoaded', initDock);
})();
