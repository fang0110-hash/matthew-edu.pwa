/**
 * =========================================================================
 * dock.js — GitHub + Vercel 獨立託管專用導覽列 (Dock v8 雲端同步＋API 授權提醒版)
 * 功能亮點：
 *   1. 內建 4 種手機友善導覽樣式，使用者可於「⚙️ 設定」中隨喜好自由切換並自動記憶：
 *      - 側邊可愛小耳朵（預設）：彩色霓虹流動光圈＋全息漸層＋半透明毛玻璃＋微光呼吸
 *      - 底部大宮格抽屜：全部功能一次攤開，免折疊 1 鍵直達
 *      - 底部常駐列：經典 App 懸浮列＋上浮快捷條
 *      - 低重心雙排拇指卡：單手大拇指全程按得到
 *   2. 支援「靠左／靠右」慣用手位置切換，並自動跨分頁與跨裝置（手機／電腦）雲端同步
 *   3. 預設內建「🏘️ Phoebe小鎮」與「📚 Highlights」快捷連結，並提供自訂介面自由增減、編輯、刪除
 *   4. 支援自訂按鈕圖示（Emoji／文字、自動抓取網站圖示、圖片網址），內建 10 顆按鈕也能客製圖示
 *   5. 內建「🔑 API 授權狀態卡與亮燈提醒」：自動偵測 gas-client.js 連線／授權異常或到期倒數
 *   6. 自動連動三組主題色系（晴空奶油手帳 / 森林小探險 / 星空夜讀）與全站閱讀障礙友善字型
 *   7. 修正下拉選單 (<select>) 不會觸發隱藏，避免切換課別時選單瞬間消失
 * 使用方式：將此檔案完整覆蓋專案中的 dock.js 即可（不需修改後端 ApiBridge.gs）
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

  // 本機儲存鍵名（全站同網域跨分頁共用，並與雲端試算表雙向同步）
  var PREFS_KEY = 'matthewDockPrefs_V1';
  var CUSTOM_LINKS_KEY = 'matthewDockCustomLinks_V1';
  var BUILTIN_ICONS_KEY = 'matthewDockBuiltinIcons_V1';
  var AUTH_META_KEY = 'matthewDockAuthMeta_V1';
  var CLOUD_META_KEY = 'matthewDockCloudMeta_V1';

  var VALID_MODES = ['edge', 'sheet', 'tabbar', 'deck'];
  var VALID_SIDES = ['left', 'right'];

  var MODE_OPTIONS = [
    { id: 'edge',   icon: '✨', name: '側邊可愛小耳朵', desc: '霓虹流光毛玻璃抽屜，寫字不誤觸' },
    { id: 'sheet',  icon: '🧩', name: '底部大宮格抽屜', desc: '點開一次攤開全部按鈕，1 鍵直達' },
    { id: 'tabbar', icon: '📱', name: '底部常駐列',     desc: '經典 App 懸浮列，點分類往上展開' },
    { id: 'deck',   icon: '👍', name: '低重心拇指卡',   desc: '高度最矮不遮題目，單手好操控' }
  ];

  var EMOJI_PRESETS = ['🏘️', '📚', '🌍', '🎮', '🎨', '🎬', '🎵', '🧩', '🚀', '🌈', '🦊', '🐱', '⭐', '🍎', '✏️', '🔗'];

  var DEFAULT_CUSTOM_LINKS = [
    { id: 'ext_phoebe',     icon: '🏘️', name: 'Phoebe小鎮', url: 'https://phoebe-world.vercel.app/village.html', newTab: true },
    { id: 'ext_highlights', icon: '📚', name: 'Highlights', url: 'https://library.highlights.com/member/login',  newTab: true }
  ];

  // 從 localStorage 同步主頁儲存的主題設定（讓子頁面也能一致呈現三組色系）
  function applySavedThemeIfNeeded() {
    try {
      var raw = localStorage.getItem('matthewTheme_V38');
      if (!raw) return;
      var cached = JSON.parse(raw);
      if (!cached) return;
      var validIds = ['cream_sky', 'forest_adventure', 'starry_night'];
      var themeId = validIds.indexOf(cached.themeId) !== -1
        ? cached.themeId
        : (cached.isDark === false ? 'cream_sky' : 'starry_night');
      document.documentElement.setAttribute('data-theme', themeId);
      if (themeId === 'starry_night') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch (e) {}
  }

  // 自動為全站各子頁面載入閱讀障礙友善字型（Lexend + Atkinson Hyperlegible + Noto Sans TC）
  function injectDyslexiaFonts() {
    if (!document.getElementById('matthew-dyslexia-font-link')) {
      var hasAtkinson = !!document.querySelector('link[href*="Atkinson+Hyperlegible"]');
      if (!hasAtkinson) {
        var link = document.createElement('link');
        link.id = 'matthew-dyslexia-font-link';
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Lexend:wght@400;500;600;700&family=Noto+Sans+TC:wght@400;500;700;900&display=swap';
        document.head.appendChild(link);
      }
    }

    if (document.getElementById('matthew-dyslexia-font-style')) return;
    var fontStyle = document.createElement('style');
    fontStyle.id = 'matthew-dyslexia-font-style';
    fontStyle.textContent = [
      ':root {',
      '  --font-en: "Lexend", "Atkinson Hyperlegible", sans-serif;',
      '  --font-zh: "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif;',
      '  --font-main: "Lexend", "Atkinson Hyperlegible", "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif;',
      '  --font-num: "Atkinson Hyperlegible", "Lexend", sans-serif;',
      '}',
      'body {',
      '  font-family: var(--font-main) !important;',
      '  letter-spacing: 0.04em;',
      '  word-spacing: 0.06em;',
      '  line-height: 1.65;',
      '}',
      'button, input, select, textarea {',
      '  font-family: var(--font-main);',
      '  letter-spacing: 0.03em;',
      '}',
      '.bionic-en, .flash-word, .flash-example, .rush-question, .sentence-input, #dictSearchInput, #pronounceTargetWord, .word {',
      '  font-family: var(--font-en) !important;',
      '  letter-spacing: 0.04em !important;',
      '  word-spacing: 0.14em;',
      '}',
      'body[data-dock-page="vocab"] .choice {',
      '  letter-spacing: 0.03em;',
      '  line-height: 1.45;',
      '}',
      '.stat-num, .timer, .rush-timer, .lesson-clock, .datetime-badge {',
      '  font-family: var(--font-num) !important;',
      '  font-variant-numeric: tabular-nums;',
      '}',
      'body[data-dock-page="edulab"] #viewNoteContent,',
      'body[data-dock-page="edulab"] .rich-content {',
      '  font-family: var(--font-main) !important;',
      '  letter-spacing: 0.05em;',
      '  line-height: 1.85;',
      '}',
      'body[data-dock-page="schedule"] .schedule,',
      'body[data-dock-page="schedule"] .schedule input,',
      'body[data-dock-page="schedule"] .schedule textarea {',
      '  font-family: var(--font-main) !important;',
      '  letter-spacing: 0.02em;',
      '  line-height: 1.25;',
      '}',
      'body[data-dock-page="mandarin"] .font-kai,',
      'body[data-dock-page="mandarin"] .grid-mizige,',
      'body[data-dock-page="mandarin"] .ghost-text,',
      'body[data-dock-page="mandarin"] .poem-card-stamp {',
      '  font-family: "Noto Serif TC", "DFKai-SB", "BiauKai", "標楷體", serif !important;',
      '}',
      '@media (max-width: 520px) {',
      '  body[data-dock-page="mandarin"] #nav-tabs-container button { letter-spacing: -0.35px !important; }',
      '}',
      'body[data-dock-page="booker"] .grid-cell {',
      '  font-family: "BiauKai", "DFKai-SB", "標楷體", "Noto Serif TC", serif !important;',
      '  letter-spacing: 0 !important;',
      '  word-spacing: 0 !important;',
      '  line-height: 1 !important;',
      '}'
    ].join('\n');
    document.head.appendChild(fontStyle);
  }

  // 動態注入 Dock v8 完整樣式（含 4 種樣式、霓虹全息毛玻璃、設定彈窗與 API 授權提示）
  function injectStyles() {
    if (document.getElementById('dock-v8-style')) return;
    var style = document.createElement('style');
    style.id = 'dock-v8-style';
    style.textContent = [
      /* 暖米靜謐（對應 晴空奶油手帳） */
      ':root, html[data-theme="cream_sky"] {',
      '  --dk-bg:   #F5F2EB;',
      '  --dk-bar:  #EFE0CC;',
      '  --dk-ink:  #334057;',
      '  --dk-mute: #4E6380;',
      '  --dk-line: #D8C7B0;',
      '  --dk-blush:#E3ACB3;',
      '  --dock-bar: var(--dk-bar);',
      '  --dock-fab-border: #F5F2EB;',
      '  --dock-glow-ring:  rgba(239, 224, 204, .92);',
      '  --dock-glow-core:  color-mix(in srgb, var(--c, #334057) 42%, transparent);',
      '  --dock-glow-outer: rgba(140, 61, 81, .22);',
      '  --dock-pulse-ring: color-mix(in srgb, var(--c, #334057) 70%, #EFE0CC);',
      '  --dk-holo-grad: linear-gradient(125deg, #ff77b7, #ffd166, #4ef2c2, #5cc8ff, #a78bfa, #ff77b7, #ffd166);',
      '  --dk-holo-sheen: linear-gradient(135deg, rgba(255, 130, 198, .18), rgba(255, 222, 130, .14) 26%, rgba(92, 236, 208, .16) 52%, rgba(120, 196, 255, .18) 76%, rgba(182, 146, 255, .18));',
      '  --dk-drawer-surface: linear-gradient(155deg, rgba(255, 253, 249, .58), rgba(246, 236, 224, .48) 52%, rgba(241, 236, 249, .56));',
      '  --dk-drawer-card: rgba(255, 255, 255, .60);',
      '  --dk-breathe-glow: rgba(167, 139, 250, .28);',
      '  --dk-aura-min: .52;',
      '  --dk-aura-max: .86;',
      '  --dk-sheen-op: .72;',
      '  --dock-spring: cubic-bezier(.34, 1.45, .64, 1);',
      '  --dock-ease: cubic-bezier(.22, 1, .36, 1);',
      '}',
      /* 莓果薰衣草（對應 森林小探險） */
      'html[data-theme="forest_adventure"] {',
      '  --dk-bg:   #F5F2EB;',
      '  --dk-bar:  #F3DBDF;',
      '  --dk-ink:  #51334F;',
      '  --dk-mute: #796184;',
      '  --dk-line: #DEC2C8;',
      '  --dk-blush:#E3ACB3;',
      '  --dock-fab-border: #F5F2EB;',
      '  --dock-glow-ring:  rgba(243, 219, 223, .92);',
      '  --dock-glow-core:  color-mix(in srgb, var(--c, #51334F) 40%, transparent);',
      '  --dock-glow-outer: rgba(156, 139, 84, .26);',
      '  --dock-pulse-ring: color-mix(in srgb, var(--c, #51334F) 65%, #9C8B54);',
      '  --dk-holo-grad: linear-gradient(125deg, #ff7eb6, #f8d46b, #5eead4, #7dd3fc, #c084fc, #ff7eb6, #f8d46b);',
      '  --dk-holo-sheen: linear-gradient(135deg, rgba(255, 134, 188, .20), rgba(248, 212, 107, .14) 28%, rgba(94, 234, 212, .14) 54%, rgba(125, 211, 252, .16) 78%, rgba(192, 132, 252, .20));',
      '  --dk-drawer-surface: linear-gradient(155deg, rgba(255, 251, 252, .58), rgba(247, 231, 236, .48) 52%, rgba(243, 235, 249, .56));',
      '  --dk-drawer-card: rgba(255, 255, 255, .60);',
      '  --dk-breathe-glow: rgba(244, 114, 182, .28);',
      '  --dk-aura-min: .54;',
      '  --dk-aura-max: .88;',
      '  --dk-sheen-op: .75;',
      '}',
      /* 夜空星球（對應 星空夜讀） */
      'html[data-theme="starry_night"], html.dark {',
      '  --dk-bg:   #212B2C;',
      '  --dk-bar:  #334057;',
      '  --dk-ink:  #F4EBDD;',
      '  --dk-mute: #B9C8C1;',
      '  --dk-line: #4E6380;',
      '  --dk-blush:#C9AAA8;',
      '  --dock-fab-border: #F1D49D;',
      '  --dock-glow-ring:  rgba(33, 43, 44, .78);',
      '  --dock-glow-core:  rgba(241, 212, 157, .42);',
      '  --dock-glow-outer: color-mix(in srgb, var(--c, #7F998C) 42%, transparent);',
      '  --dock-pulse-ring: rgba(241, 212, 157, .75);',
      '  --dk-holo-grad: linear-gradient(125deg, #ff5ec4, #ffe066, #38f9d7, #4facfe, #a855f7, #ff5ec4, #ffe066);',
      '  --dk-holo-sheen: linear-gradient(135deg, rgba(255, 94, 196, .16), rgba(56, 249, 215, .12) 32%, rgba(79, 172, 254, .16) 65%, rgba(168, 85, 247, .18));',
      '  --dk-drawer-surface: linear-gradient(155deg, rgba(16, 24, 39, .54), rgba(24, 34, 54, .44) 50%, rgba(32, 26, 54, .54));',
      '  --dk-drawer-card: rgba(255, 255, 255, .10);',
      '  --dk-breathe-glow: rgba(79, 224, 255, .28);',
      '  --dk-aura-min: .62;',
      '  --dk-aura-max: .96;',
      '  --dk-sheen-op: .80;',
      '}',
      '@media (prefers-color-scheme: dark) {',
      '  html:not([data-theme]) {',
      '    --dk-bg: #212B2C; --dk-bar: #334057; --dk-ink: #F4EBDD; --dk-mute: #B9C8C1; --dk-line: #4E6380; --dk-blush: #C9AAA8;',
      '    --dock-fab-border: #F1D49D; --dock-glow-ring: rgba(33, 43, 44, .78);',
      '    --dock-glow-core: rgba(241, 212, 157, .42); --dock-glow-outer: color-mix(in srgb, var(--c, #7F998C) 42%, transparent);',
      '    --dock-pulse-ring: rgba(241, 212, 157, .75);',
      '    --dk-holo-grad: linear-gradient(125deg, #ff5ec4, #ffe066, #38f9d7, #4facfe, #a855f7, #ff5ec4, #ffe066);',
      '    --dk-holo-sheen: linear-gradient(135deg, rgba(255, 94, 196, .16), rgba(56, 249, 215, .12) 32%, rgba(79, 172, 254, .16) 65%, rgba(168, 85, 247, .18));',
      '    --dk-drawer-surface: linear-gradient(155deg, rgba(16, 24, 39, .54), rgba(24, 34, 54, .44) 50%, rgba(32, 26, 54, .54));',
      '    --dk-drawer-card: rgba(255, 255, 255, .10); --dk-breathe-glow: rgba(79, 224, 255, .28);',
      '    --dk-aura-min: .62; --dk-aura-max: .96; --dk-sheen-op: .80;',
      '  }',
      '}',
      '@media print {',
      '  .dock-root, .dock-sheet, .dock-tabbar-wrap, .dock-deck, .dock-ear, .dock-drawer, .dock-cfg-backdrop, .dock-scrim, .dock-toast {',
      '    display: none !important;',
      '  }',
      '}',
      'body.dock-mode-sheet, body.dock-mode-deck { padding-bottom: calc(84px + env(safe-area-inset-bottom)) !important; }',
      'body.dock-mode-tabbar { padding-bottom: calc(96px + env(safe-area-inset-bottom)) !important; }',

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
      '  position: fixed; inset: 0; z-index: 9450; background: rgba(15, 23, 35, .24);',
      '  opacity: 0; pointer-events: none; transition: opacity .24s;',
      '}',
      '.dock-scrim.show { opacity: 1; pointer-events: auto; }',
      '.dock-toast {',
      '  pointer-events: none; position: fixed; bottom: calc(92px + env(safe-area-inset-bottom)); left: 50%;',
      '  transform: translateX(-50%) translateY(6px); z-index: 9600; padding: 6px 14px; border-radius: 99px;',
      '  background: #334057; color: #F5F2EB; font-size: 12px; font-weight: 700; white-space: nowrap;',
      '  opacity: 0; transition: opacity .2s ease, transform .2s ease; box-shadow: 0 6px 18px rgba(33,43,44,.3);',
      '}',
      '.dock-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }',

      '.dock-root {',
      '  position: fixed; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); z-index: 9500;',
      '  font-family: var(--font-main, sans-serif); letter-spacing: 0.04em; -webkit-tap-highlight-color: transparent;',
      '  transition: transform .28s var(--dock-ease), opacity .2s;',
      '}',
      '.dock-root.side-left { left: calc(14px + env(safe-area-inset-left, 0px)); right: auto; }',
      '.dock-root.side-right { right: calc(14px + env(safe-area-inset-right, 0px)); left: auto; }',
      '.dock-root.dock-hidden.side-left { transform: translateX(-160%); opacity: 0; pointer-events: none; }',
      '.dock-root.dock-hidden.side-right { transform: translateX(160%); opacity: 0; pointer-events: none; }',
      '.dock-root.open { transform: scale(.86); opacity: 0; pointer-events: none; }',
      '.dock-fab {',
      '  position: relative; display: inline-flex; align-items: center; gap: 7px;',
      '  height: 54px; padding: 0 16px 0 10px;',
      '  border: 2.5px solid var(--dock-fab-border); border-radius: 999px;',
      '  background: linear-gradient(155deg, color-mix(in srgb, var(--c, #334057) 92%, #ffffff), color-mix(in srgb, var(--c, #334057) 88%, #000000));',
      '  color: #FFFFFF; font: inherit; cursor: pointer; touch-action: manipulation;',
      '  box-shadow: 0 0 0 2px var(--dock-glow-ring), 0 0 12px 2px var(--dock-glow-core), 0 0 22px 4px var(--dock-glow-outer), 0 6px 16px rgba(20, 27, 38, .32);',
      '  animation: dock-fab-glow 3.2s ease-in-out infinite;',
      '  transition: box-shadow .2s, transform .15s, border-color .2s;',
      '}',
      '.dock-fab::before {',
      '  content: ""; position: absolute; inset: -5px; border-radius: 999px;',
      '  border: 2px solid var(--dock-pulse-ring); opacity: .72; pointer-events: none;',
      '  animation: dock-halo-pulse 3.2s ease-out infinite;',
      '}',
      '@keyframes dock-fab-glow {',
      '  0%, 100% { box-shadow: 0 0 0 2px var(--dock-glow-ring), 0 0 10px 2px var(--dock-glow-core), 0 0 18px 3px var(--dock-glow-outer), 0 6px 14px rgba(20, 27, 38, .3); }',
      '  50%      { box-shadow: 0 0 0 2.5px var(--dock-glow-ring), 0 0 16px 3px var(--dock-glow-core), 0 0 28px 6px var(--dock-glow-outer), 0 6px 18px rgba(20, 27, 38, .34); }',
      '}',
      '@keyframes dock-halo-pulse {',
      '  0%   { transform: scale(.98); opacity: .72; }',
      '  75%  { transform: scale(1.12, 1.2); opacity: 0; }',
      '  100% { transform: scale(1.12, 1.2); opacity: 0; }',
      '}',
      '.dock-fab:active { transform: scale(.94); }',
      '.dock-fi { width: 34px; height: 34px; flex: none; display: flex; align-items: center; justify-content: center; }',
      '.dock-fi .dock-ico { width: 32px; height: 32px; }',
      '.dock-fab .dock-ico svg { --dock-bar: var(--c, #5D87A1); }',
      '.dock-fab-label { font-size: 15px; font-weight: 900; line-height: 1; white-space: nowrap; }',

      /* ---------- 樣式：底部大宮格抽屜 (sheet) ---------- */
      '.dock-sheet {',
      '  position: fixed; left: 50%; bottom: calc(10px + env(safe-area-inset-bottom, 0px)); z-index: 9520;',
      '  width: min(calc(100vw - 20px), 400px); max-height: min(86dvh, 600px);',
      '  display: flex; flex-direction: column; overflow: hidden;',
      '  border-radius: 22px; background: var(--dk-bar); color: var(--dk-ink);',
      '  border: 1.5px solid var(--dk-line); box-shadow: 0 18px 44px rgba(15, 23, 35, .42);',
      '  font-family: var(--font-main, sans-serif); letter-spacing: 0.03em; -webkit-tap-highlight-color: transparent;',
      '  opacity: 0; pointer-events: none; transform: translateX(-50%) translateY(28px) scale(.96);',
      '  transition: opacity .22s var(--dock-ease), transform .32s var(--dock-spring);',
      '}',
      '.dock-sheet.open { opacity: 1; pointer-events: auto; transform: translateX(-50%) translateY(0) scale(1); }',
      '.dock-sheet-handle { width: 36px; height: 3.5px; border-radius: 99px; margin: 7px auto 2px; background: color-mix(in srgb, var(--dk-mute) 45%, transparent); flex: none; }',
      '.dock-sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 12px 8px 14px; border-bottom: 1px solid color-mix(in srgb, var(--dk-line) 75%, transparent); flex: none; }',
      '.dock-sheet-cur { display: flex; align-items: center; gap: 7px; min-width: 0; }',
      '.dock-sheet-cur .dock-ico { width: 22px; height: 22px; flex: none; color: var(--c); }',
      '.dock-sheet-cur .dock-ico svg { --dock-bar: var(--dk-bar); }',
      '.dock-sheet-title { font-size: 14px; font-weight: 900; color: var(--dk-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.dock-sheet-close {',
      '  width: 32px; height: 32px; flex: none; border-radius: 999px; border: 1px solid var(--dk-line);',
      '  background: color-mix(in srgb, var(--dk-bg) 78%, var(--dk-bar)); color: var(--dk-ink);',
      '  font-size: 15px; font-weight: 800; line-height: 1; cursor: pointer; touch-action: manipulation;',
      '  display: flex; align-items: center; justify-content: center; transition: transform .15s;',
      '}',
      '.dock-sheet-close:active { transform: scale(.9); }',
      '.dock-sheet-body { flex: 1 1 auto; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 9px 12px 11px; display: flex; flex-direction: column; gap: 9px; }',
      '.dock-sec { display: flex; flex-direction: column; gap: 5px; }',
      '.dock-sec-head { display: flex; align-items: center; gap: 5px; padding-left: 2px; font-size: 12px; font-weight: 900; color: var(--dk-mute); }',
      '.dock-sec-head .dock-ico { width: 17px; height: 17px; flex: none; color: var(--c); }',
      '.dock-sec-head .dock-ico svg { --dock-bar: var(--dk-bar); }',
      '.dock-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }',
      '.dock-grid.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }',
      '.dock-tile {',
      '  min-height: 52px; padding: 6px 5px; border-radius: 14px;',
      '  border: 1.5px solid color-mix(in srgb, var(--dk-line) 85%, transparent);',
      '  background: color-mix(in srgb, var(--dk-bg) 88%, var(--dk-bar));',
      '  color: var(--dk-ink); font: inherit; cursor: pointer; touch-action: manipulation;',
      '  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;',
      '  transition: transform .14s, background .18s, border-color .18s, box-shadow .18s;',
      '}',
      '.dock-tile:active { transform: scale(.93); }',
      '.dock-tile-ico { font-size: 19px; line-height: 1; }',
      '.dock-tile-name { font-size: 12.5px; font-weight: 800; line-height: 1.15; white-space: nowrap; }',
      '.dock-tile.cur {',
      '  background: color-mix(in srgb, var(--c) 20%, var(--dk-bg)); border-color: var(--c);',
      '  box-shadow: 0 0 0 1.5px var(--c), 0 4px 12px color-mix(in srgb, var(--c) 24%, transparent);',
      '}',
      '.dock-direct-btn {',
      '  width: 100%; min-height: 44px; padding: 7px 12px; border-radius: 14px;',
      '  border: 1.5px solid color-mix(in srgb, var(--c) 55%, var(--dk-line));',
      '  background: color-mix(in srgb, var(--c) 14%, var(--dk-bg));',
      '  color: var(--dk-ink); font: inherit; cursor: pointer; touch-action: manipulation;',
      '  display: flex; align-items: center; gap: 9px; text-align: left;',
      '  transition: transform .14s, background .18s, box-shadow .18s;',
      '}',
      '.dock-direct-btn:active { transform: scale(.96); }',
      '.dock-direct-btn.cur {',
      '  background: color-mix(in srgb, var(--c) 24%, var(--dk-bg)); border-color: var(--c);',
      '  box-shadow: 0 0 0 1.5px var(--c), 0 4px 12px color-mix(in srgb, var(--c) 24%, transparent);',
      '}',
      '.dock-direct-btn .dock-ico { width: 24px; height: 24px; flex: none; color: var(--c); }',
      '.dock-direct-btn .dock-ico svg { --dock-bar: color-mix(in srgb, var(--c) 14%, var(--dk-bg)); }',
      '.dock-direct-name { font-size: 14px; font-weight: 900; flex: 1; }',
      '.dock-direct-arrow { font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 99px; background: color-mix(in srgb, var(--c) 18%, transparent); color: var(--dk-ink); }',

      /* ---------- 樣式：底部常駐懸浮列 + 上浮快捷條 (tabbar) ---------- */
      '.dock-tabbar-wrap {',
      '  position: fixed; left: 50%; bottom: calc(10px + env(safe-area-inset-bottom, 0px)); z-index: 9520;',
      '  width: min(calc(100vw - 20px), 400px); transform: translateX(-50%);',
      '  font-family: var(--font-main, sans-serif); -webkit-tap-highlight-color: transparent;',
      '  transition: transform .26s var(--dock-ease), opacity .2s;',
      '}',
      '.dock-tabbar-wrap.dock-hidden { transform: translateX(-50%) translateY(150%); opacity: 0; pointer-events: none; }',
      '.dock-pop {',
      '  margin-bottom: 8px; padding: 9px 10px 10px; border-radius: 19px;',
      '  background: var(--dk-bar); color: var(--dk-ink); border: 1.5px solid var(--dk-line);',
      '  box-shadow: 0 14px 36px rgba(15, 23, 35, .36);',
      '  opacity: 0; pointer-events: none; transform: translateY(14px) scale(.96);',
      '  transition: opacity .2s var(--dock-ease), transform .28s var(--dock-spring);',
      '}',
      '.dock-pop.open { opacity: 1; pointer-events: auto; transform: translateY(0) scale(1); }',
      '.dock-pop-head { display: flex; align-items: center; justify-content: space-between; font-size: 11.5px; font-weight: 800; color: var(--dk-mute); margin-bottom: 6px; padding: 0 2px; }',
      '.dock-tabbar {',
      '  display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px; padding: 5px;',
      '  border-radius: 20px; background: var(--dk-bar); border: 1.5px solid var(--dk-line);',
      '  box-shadow: 0 12px 30px rgba(15, 23, 35, .32);',
      '}',
      '.dock-tb-btn {',
      '  position: relative; min-height: 46px; padding: 5px 3px; border: 0; border-radius: 15px; background: transparent;',
      '  color: var(--dk-mute); font: inherit; cursor: pointer; touch-action: manipulation;',
      '  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;',
      '  transition: transform .14s, background .18s, color .18s;',
      '}',
      '.dock-tb-btn:active { transform: scale(.93); }',
      '.dock-tb-btn .dock-ico { width: 22px; height: 22px; color: var(--c); }',
      '.dock-tb-btn .dock-ico svg { --dock-bar: var(--dk-bar); }',
      '.dock-tb-name { font-size: 10.5px; font-weight: 900; line-height: 1; }',
      '.dock-tb-btn.on, .dock-tb-btn.pop-open {',
      '  background: color-mix(in srgb, var(--c) 18%, var(--dk-bg)); color: var(--dk-ink);',
      '  box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--c) 70%, transparent);',
      '}',

      /* ---------- 樣式：低重心雙排拇指卡 (deck) ---------- */
      '.dock-deck {',
      '  position: fixed; left: 50%; bottom: calc(10px + env(safe-area-inset-bottom, 0px)); z-index: 9520;',
      '  width: min(calc(100vw - 20px), 400px); padding: 10px; border-radius: 21px;',
      '  background: var(--dk-bar); color: var(--dk-ink); border: 1.5px solid var(--dk-line);',
      '  box-shadow: 0 18px 44px rgba(15, 23, 35, .42);',
      '  font-family: var(--font-main, sans-serif); -webkit-tap-highlight-color: transparent;',
      '  display: flex; flex-direction: column; gap: 8px;',
      '  opacity: 0; pointer-events: none; transform: translateX(-50%) translateY(24px) scale(.96);',
      '  transition: opacity .22s var(--dock-ease), transform .3s var(--dock-spring);',
      '}',
      '.dock-deck.open { opacity: 1; pointer-events: auto; transform: translateX(-50%) translateY(0) scale(1); }',
      '.dock-deck-cats {',
      '  display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 4px;',
      '  padding-top: 7px; border-top: 1px solid color-mix(in srgb, var(--dk-line) 75%, transparent);',
      '}',
      '.dock-deck-cat {',
      '  min-height: 44px; padding: 5px 3px; border-radius: 13px;',
      '  border: 1.5px solid transparent; background: color-mix(in srgb, var(--dk-bg) 72%, var(--dk-bar));',
      '  color: var(--dk-mute); font: inherit; cursor: pointer; touch-action: manipulation;',
      '  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;',
      '  transition: transform .14s, background .18s, border-color .18s, color .18s;',
      '}',
      '.dock-deck-cat:active { transform: scale(.93); }',
      '.dock-deck-cat .dock-ico { width: 20px; height: 20px; color: var(--c); }',
      '.dock-deck-cat .dock-ico svg { --dock-bar: var(--dk-bg); }',
      '.dock-deck-cat-name { font-size: 10.5px; font-weight: 900; line-height: 1; }',
      '.dock-deck-cat.on { background: color-mix(in srgb, var(--c) 20%, var(--dk-bg)); border-color: var(--c); color: var(--dk-ink); }',

      /* ---------- 樣式：側邊可愛小耳朵 + 霓虹全息毛玻璃側滑抽屜 (edge) ---------- */
      '@keyframes dock-holo-flow {',
      '  0%   { background-position: 0% 50%; }',
      '  50%  { background-position: 100% 50%; }',
      '  100% { background-position: 0% 50%; }',
      '}',
      '@keyframes dock-aura-breathe {',
      '  0%, 100% { opacity: var(--dk-aura-min); transform: scale(.99); }',
      '  50%      { opacity: var(--dk-aura-max); transform: scale(1.02); }',
      '}',
      '@keyframes dock-body-breathe {',
      '  0%, 100% {',
      '    box-shadow: inset 0 0 18px rgba(255, 255, 255, .12), inset 0 1px 0 rgba(255, 255, 255, .36), 0 14px 34px rgba(15, 23, 35, .28);',
      '  }',
      '  50% {',
      '    box-shadow: inset 0 0 34px var(--dk-breathe-glow), inset 0 1px 0 rgba(255, 255, 255, .58), 0 18px 42px rgba(15, 23, 35, .36);',
      '  }',
      '}',
      '@keyframes dock-ear-breathe {',
      '  0%, 100% { box-shadow: 0 0 12px color-mix(in srgb, var(--c, #4E6380) 45%, transparent), 0 6px 18px rgba(20, 27, 38, .32); }',
      '  50%      { box-shadow: 0 0 20px rgba(167, 139, 250, .58), 0 0 28px rgba(79, 172, 254, .34), 0 8px 22px rgba(20, 27, 38, .36); }',
      '}',

      '.dock-ear {',
      '  position: fixed; bottom: 24%; z-index: 9500;',
      '  height: 58px; min-width: 44px; padding: 0 9px;',
      '  border: 2px solid transparent;',
      '  background: linear-gradient(155deg, color-mix(in srgb, var(--c, #334057) 90%, #ffffff), color-mix(in srgb, var(--c, #334057) 88%, #000000)) padding-box, var(--dk-holo-grad) border-box;',
      '  background-size: 100% 100%, 260% 260%;',
      '  color: #FFFFFF; font-family: var(--font-main, sans-serif); cursor: pointer; touch-action: manipulation;',
      '  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;',
      '  animation: dock-holo-flow 5.6s ease-in-out infinite, dock-ear-breathe 3.6s ease-in-out infinite;',
      '  transition: transform .26s var(--dock-ease), opacity .2s;',
      '}',
      '.dock-ear:active { transform: scale(.94); }',
      '.dock-ear.side-left { left: 0; right: auto; border-left: 0; border-radius: 0 20px 20px 0; padding: 0 10px 0 7px; }',
      '.dock-ear.side-right { right: 0; left: auto; border-right: 0; border-radius: 20px 0 0 20px; padding: 0 7px 0 10px; }',
      '.dock-ear.open.side-left, .dock-ear.dock-hidden.side-left { transform: translateX(-130%); opacity: 0; pointer-events: none; }',
      '.dock-ear.open.side-right, .dock-ear.dock-hidden.side-right { transform: translateX(130%); opacity: 0; pointer-events: none; }',
      '.dock-ear .dock-ico { width: 23px; height: 23px; flex: none; }',
      '.dock-ear .dock-ico svg { --dock-bar: var(--c, #334057); }',
      '.dock-ear-txt { font-size: 10px; font-weight: 900; line-height: 1; letter-spacing: .05em; white-space: nowrap; text-shadow: 0 1px 2px rgba(0, 0, 0, .24); }',

      '.dock-drawer {',
      '  position: fixed; bottom: calc(12px + env(safe-area-inset-bottom, 0px)); z-index: 9520;',
      '  width: min(88vw, 336px); max-height: calc(100dvh - 24px - env(safe-area-inset-bottom, 0px));',
      '  display: flex; flex-direction: column; overflow: visible; border-radius: 24px;',
      '  color: var(--dk-ink); font-family: var(--font-main, sans-serif); -webkit-tap-highlight-color: transparent;',
      '  opacity: 0; pointer-events: none; transition: transform .34s var(--dock-spring), opacity .24s var(--dock-ease);',
      '}',
      '.dock-drawer.side-left { left: 10px; right: auto; transform: translateX(-115%) scale(.96); }',
      '.dock-drawer.side-right { right: 10px; left: auto; transform: translateX(115%) scale(.96); }',
      '.dock-drawer.open { opacity: 1; pointer-events: auto; transform: translateX(0) scale(1); }',

      '.dock-drawer-aura {',
      '  position: absolute; inset: -3px; border-radius: 26px; z-index: 0; pointer-events: none;',
      '  filter: blur(14px);',
      '  animation: dock-aura-breathe 3.8s ease-in-out infinite;',
      '}',
      '.dock-drawer-aura::before {',
      '  content: ""; position: absolute; inset: 0; box-sizing: border-box; padding: 5px; border-radius: 26px;',
      '  background: var(--dk-holo-grad); background-size: 300% 300%;',
      '  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);',
      '  -webkit-mask-composite: xor;',
      '  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);',
      '  mask-composite: exclude;',
      '  animation: dock-holo-flow 7s ease-in-out infinite;',
      '}',
      '.dock-drawer::after {',
      '  content: ""; position: absolute; inset: -2px; box-sizing: border-box; padding: 2.5px; border-radius: 25.5px; z-index: 3; pointer-events: none;',
      '  background: var(--dk-holo-grad); background-size: 300% 300%;',
      '  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);',
      '  -webkit-mask-composite: xor;',
      '  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);',
      '  mask-composite: exclude;',
      '  animation: dock-holo-flow 5.4s ease-in-out infinite;',
      '}',
      '.dock-drawer-surface {',
      '  position: relative; z-index: 2; width: 100%; max-height: calc(100dvh - 24px - env(safe-area-inset-bottom, 0px)); border-radius: 23.5px;',
      '  display: flex; flex-direction: column; overflow: hidden;',
      '  background: var(--dk-drawer-surface);',
      '  backdrop-filter: blur(22px) saturate(185%); -webkit-backdrop-filter: blur(22px) saturate(185%);',
      '  animation: dock-body-breathe 4.2s ease-in-out infinite;',
      '}',
      '.dock-drawer-surface::before {',
      '  content: ""; position: absolute; inset: 0; z-index: 0; pointer-events: none;',
      '  background: var(--dk-holo-sheen); background-size: 260% 260%; opacity: var(--dk-sheen-op);',
      '  animation: dock-holo-flow 9.5s ease-in-out infinite;',
      '}',
      '.dock-drawer-surface > * { position: relative; z-index: 1; }',

      '.dock-drawer-head {',
      '  display: flex; align-items: center; justify-content: space-between; gap: 8px;',
      '  padding: 9px 11px 8px 13px;',
      '  border-bottom: 1px solid color-mix(in srgb, var(--dk-line) 55%, transparent);',
      '  background: linear-gradient(180deg, rgba(255, 255, 255, .14), transparent);',
      '  flex: none;',
      '}',
      '.dock-drawer-badge {',
      '  width: 32px; height: 32px; border-radius: 11px; flex: none;',
      '  display: flex; align-items: center; justify-content: center;',
      '  background: linear-gradient(145deg, color-mix(in srgb, var(--c) 24%, var(--dk-drawer-card)), color-mix(in srgb, var(--c) 10%, transparent));',
      '  border: 1.5px solid color-mix(in srgb, var(--c) 55%, rgba(255, 255, 255, .35));',
      '  box-shadow: 0 3px 10px color-mix(in srgb, var(--c) 24%, transparent);',
      '}',
      '.dock-drawer-badge .dock-ico { width: 21px; height: 21px; color: var(--c); }',
      '.dock-drawer-badge .dock-ico svg { --dock-bar: var(--dk-bg); }',
      '.dock-drawer-meta { min-width: 0; display: flex; flex-direction: column; gap: 0; }',
      '.dock-drawer-sub { font-size: 9.5px; font-weight: 800; letter-spacing: .06em; color: var(--dk-mute); opacity: .9; line-height: 1.2; }',
      '.dock-drawer-close {',
      '  width: 32px; height: 32px; flex: none; border-radius: 999px;',
      '  border: 1.5px solid color-mix(in srgb, var(--dk-line) 70%, rgba(255, 255, 255, .3));',
      '  background: var(--dk-drawer-card); color: var(--dk-ink);',
      '  font-size: 14px; font-weight: 800; line-height: 1; cursor: pointer; touch-action: manipulation;',
      '  display: flex; align-items: center; justify-content: center;',
      '  box-shadow: 0 3px 10px rgba(15, 23, 35, .10); transition: transform .15s, border-color .2s;',
      '}',
      '.dock-drawer-close:active { transform: scale(.9); }',

      '.dock-drawer-body {',
      '  flex: 1 1 auto; min-height: 0; overflow-y: auto; -webkit-overflow-scrolling: touch;',
      '  padding: 9px 11px 11px; display: flex; flex-direction: column; gap: 9px;',
      '}',
      '.dock-drawer-sec { display: flex; flex-direction: column; gap: 5px; }',
      '.dock-drawer-sec-head {',
      '  display: flex; align-items: center; gap: 5px; padding-left: 2px;',
      '  font-size: 11.5px; font-weight: 900; color: var(--dk-ink); opacity: .88;',
      '}',
      '.dock-drawer-sec-ico {',
      '  width: 19px; height: 19px; border-radius: 6px; flex: none;',
      '  display: inline-flex; align-items: center; justify-content: center;',
      '  background: color-mix(in srgb, var(--c) 18%, var(--dk-drawer-card));',
      '  border: 1px solid color-mix(in srgb, var(--c) 38%, transparent);',
      '}',
      '.dock-drawer-sec-ico .dock-ico { width: 13px; height: 13px; color: var(--c); }',
      '.dock-drawer-sec-ico .dock-ico svg { --dock-bar: var(--dk-bg); }',

      '.dock-drawer-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }',
      '.dock-drawer-grid.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }',
      '.dock-drawer-item {',
      '  position: relative; min-height: 40px; padding: 6px 6px; border-radius: 13px;',
      '  border: 1.5px solid color-mix(in srgb, var(--dk-line) 65%, rgba(255, 255, 255, .36));',
      '  background: var(--dk-drawer-card);',
      '  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);',
      '  color: var(--dk-ink); font: inherit; cursor: pointer; touch-action: manipulation;',
      '  display: flex; align-items: center; justify-content: center; gap: 4px; text-align: center;',
      '  box-shadow: inset 0 1px 0 rgba(255, 255, 255, .42), 0 3px 9px rgba(15, 23, 35, .07);',
      '  transition: transform .15s, border-color .2s, box-shadow .2s, background .2s;',
      '}',
      '.dock-drawer-item.ext { justify-content: flex-start; text-align: left; padding: 6px 9px; gap: 6px; }',
      '.dock-drawer-item:active { transform: scale(.94); }',
      '.dock-drawer-item.cur {',
      '  border-color: transparent;',
      '  background: linear-gradient(145deg, color-mix(in srgb, var(--c) 24%, var(--dk-drawer-card)), color-mix(in srgb, var(--c) 12%, var(--dk-drawer-card))) padding-box, var(--dk-holo-grad) border-box;',
      '  background-size: 100% 100%, 240% 240%;',
      '  animation: dock-holo-flow 5.8s ease-in-out infinite;',
      '  box-shadow: 0 4px 14px color-mix(in srgb, var(--c) 26%, transparent), inset 0 1px 0 rgba(255, 255, 255, .45);',
      '}',
      '.dock-drawer-item-ico { font-size: 16px; line-height: 1; flex: none; }',
      '.dock-drawer-item-name { font-size: 12.5px; font-weight: 800; line-height: 1.15; flex: 0 1 auto; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.dock-drawer-item.ext .dock-drawer-item-name { flex: 1; }',
      '.dock-drawer-dot {',
      '  position: absolute; top: 5px; right: 5px; width: 5px; height: 5px; border-radius: 99px; pointer-events: none;',
      '  background: var(--c); box-shadow: 0 0 6px var(--c);',
      '}',

      '.dock-drawer-direct {',
      '  width: 100%; min-height: 44px; padding: 7px 12px; border-radius: 15px;',
      '  border: 1.5px solid transparent;',
      '  background: linear-gradient(135deg, color-mix(in srgb, var(--c) 22%, var(--dk-drawer-card)), color-mix(in srgb, var(--c) 10%, var(--dk-drawer-card))) padding-box, var(--dk-holo-grad) border-box;',
      '  background-size: 100% 100%, 260% 260%;',
      '  color: var(--dk-ink); font: inherit; cursor: pointer; touch-action: manipulation;',
      '  display: flex; align-items: center; gap: 9px; text-align: left;',
      '  animation: dock-holo-flow 6.5s ease-in-out infinite;',
      '  box-shadow: 0 6px 16px color-mix(in srgb, var(--c) 20%, transparent), inset 0 1px 0 rgba(255, 255, 255, .42);',
      '  transition: transform .15s;',
      '}',
      '.dock-drawer-direct:active { transform: scale(.96); }',
      '.dock-drawer-direct .dock-ico { width: 24px; height: 24px; flex: none; color: var(--c); }',
      '.dock-drawer-direct .dock-ico svg { --dock-bar: var(--dk-bg); }',

      '.dock-head-actions { display: flex; align-items: center; gap: 6px; flex: none; }',
      '.dock-sec-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }',
      '.dock-manage-pill {',
      '  padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 800; cursor: pointer;',
      '  border: 1px solid color-mix(in srgb, var(--dk-line) 80%, rgba(255, 255, 255, .35));',
      '  background: var(--dk-drawer-card); color: var(--dk-ink); touch-action: manipulation;',
      '  transition: transform .14s, border-color .18s;',
      '}',
      '.dock-manage-pill:active { transform: scale(.94); }',
      '.dock-ext-arrow { font-size: 11px; font-weight: 900; opacity: .55; flex: none; }',
      '.dock-empty-links {',
      '  padding: 12px; border-radius: 15px; text-align: center; font-size: 12px; font-weight: 700;',
      '  color: var(--dk-mute); border: 1.5px dashed color-mix(in srgb, var(--dk-line) 80%, transparent);',
      '  background: color-mix(in srgb, var(--dk-drawer-card) 60%, transparent);',
      '}',

      /* ---------- 偏好設定彈窗（樣式位置 / 自訂連結 / 內建圖示） ---------- */
      '.dock-cfg-backdrop {',
      '  position: fixed; inset: 0; z-index: 9560; padding: 14px;',
      '  background: rgba(15, 23, 35, .48); backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px);',
      '  display: flex; align-items: center; justify-content: center;',
      '  opacity: 0; pointer-events: none; transition: opacity .22s var(--dock-ease);',
      '}',
      '.dock-cfg-backdrop.open { opacity: 1; pointer-events: auto; }',
      '.dock-cfg-card {',
      '  position: relative; width: min(94vw, 430px); max-height: min(86dvh, 680px); border-radius: 26px;',
      '  color: var(--dk-ink); font-family: var(--font-main, sans-serif);',
      '  transform: translateY(16px) scale(.96); transition: transform .28s var(--dock-spring);',
      '}',
      '.dock-cfg-backdrop.open .dock-cfg-card { transform: translateY(0) scale(1); }',
      '.dock-cfg-card::after {',
      '  content: ""; position: absolute; inset: -2px; box-sizing: border-box; padding: 2px; border-radius: 27.5px; z-index: 3; pointer-events: none;',
      '  background: var(--dk-holo-grad); background-size: 300% 300%;',
      '  -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0); -webkit-mask-composite: xor;',
      '  mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0); mask-composite: exclude;',
      '  animation: dock-holo-flow 6s ease-in-out infinite;',
      '}',
      '.dock-cfg-surface {',
      '  position: relative; z-index: 2; width: 100%; max-height: min(86dvh, 680px); border-radius: 25.5px;',
      '  display: flex; flex-direction: column; overflow: hidden;',
      '  background: color-mix(in srgb, var(--dk-bg) 90%, var(--dk-bar));',
      '  backdrop-filter: blur(22px) saturate(165%); -webkit-backdrop-filter: blur(22px) saturate(165%);',
      '  box-shadow: 0 22px 50px rgba(10, 16, 28, .48);',
      '}',
      '.dock-cfg-head {',
      '  display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 14px 14px 12px 16px;',
      '  border-bottom: 1px solid color-mix(in srgb, var(--dk-line) 70%, transparent); flex: none;',
      '}',
      '.dock-cfg-title { font-size: 15px; font-weight: 900; }',
      '.dock-cfg-sub { font-size: 11px; color: var(--dk-mute); font-weight: 600; margin-top: 2px; }',
      '.dock-cfg-tabs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; padding: 10px 14px 0; flex: none; }',
      '.dock-cfg-tab {',
      '  min-height: 36px; padding: 4px 4px; border-radius: 12px; border: 1.5px solid var(--dk-line);',
      '  background: color-mix(in srgb, var(--dk-bar) 40%, var(--dk-bg)); color: var(--dk-mute);',
      '  font: inherit; font-size: 11px; font-weight: 900; cursor: pointer; touch-action: manipulation; white-space: nowrap;',
      '  transition: background .16s, border-color .16s, color .16s;',
      '}',
      '.dock-cfg-tab.on { background: color-mix(in srgb, var(--c, #4E6380) 20%, var(--dk-bg)); border-color: var(--c, #4E6380); color: var(--dk-ink); }',
      '.dock-cfg-body { flex: 1 1 auto; overflow-y: auto; -webkit-overflow-scrolling: touch; padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 12px; }',

      '.dock-style-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }',
      '.dock-style-opt {',
      '  padding: 11px 10px; border-radius: 16px; border: 1.5px solid var(--dk-line);',
      '  background: color-mix(in srgb, var(--dk-bar) 36%, var(--dk-bg)); color: var(--dk-ink);',
      '  font: inherit; text-align: left; cursor: pointer; touch-action: manipulation;',
      '  display: flex; flex-direction: column; gap: 4px; transition: transform .14s, border-color .18s, background .18s;',
      '}',
      '.dock-style-opt:active { transform: scale(.96); }',
      '.dock-style-opt.on {',
      '  border-color: var(--c, #4E6380);',
      '  background: color-mix(in srgb, var(--c, #4E6380) 18%, var(--dk-bg));',
      '  box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--c, #4E6380) 45%, transparent);',
      '}',
      '.dock-style-opt-title { font-size: 13px; font-weight: 900; }',
      '.dock-style-opt-desc { font-size: 11px; color: var(--dk-mute); line-height: 1.4; }',
      '.dock-side-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }',
      '.dock-side-opt {',
      '  min-height: 44px; padding: 8px 10px; border-radius: 14px; border: 1.5px solid var(--dk-line);',
      '  background: color-mix(in srgb, var(--dk-bar) 36%, var(--dk-bg)); color: var(--dk-ink);',
      '  font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; touch-action: manipulation;',
      '}',
      '.dock-side-opt.on { border-color: var(--c, #4E6380); background: color-mix(in srgb, var(--c, #4E6380) 20%, var(--dk-bg)); }',
      '.dock-side-box.disabled { opacity: .48; pointer-events: none; }',

      '.dock-cfg-list { display: flex; flex-direction: column; gap: 8px; }',
      '.dock-cfg-row {',
      '  display: flex; align-items: center; gap: 9px; padding: 9px 10px; border-radius: 16px;',
      '  border: 1.5px solid color-mix(in srgb, var(--dk-line) 75%, transparent);',
      '  background: color-mix(in srgb, var(--dk-bar) 45%, var(--dk-bg));',
      '}',
      '.dock-cfg-row.editing { border-color: var(--c, #4E6380); box-shadow: 0 0 0 1.5px color-mix(in srgb, var(--c, #4E6380) 45%, transparent); }',
      '.dock-cfg-row-ico { font-size: 22px; line-height: 1; width: 32px; text-align: center; flex: none; }',
      '.dock-cfg-row-info { min-width: 0; flex: 1; }',
      '.dock-cfg-row-name { font-size: 13px; font-weight: 900; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.dock-cfg-row-url { font-size: 10px; color: var(--dk-mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.dock-cfg-row-acts { display: flex; align-items: center; gap: 5px; flex: none; }',
      '.dock-cfg-icon-btn {',
      '  width: 34px; height: 34px; border-radius: 10px; border: 1px solid var(--dk-line);',
      '  background: var(--dk-bg); color: var(--dk-ink); font-size: 14px; cursor: pointer; touch-action: manipulation;',
      '  display: inline-flex; align-items: center; justify-content: center; transition: transform .12s;',
      '}',
      '.dock-cfg-icon-btn:active { transform: scale(.9); }',
      '.dock-cfg-icon-btn.del { color: #e11d48; border-color: color-mix(in srgb, #e11d48 42%, var(--dk-line)); }',
      '.dock-cfg-form {',
      '  padding: 12px; border-radius: 18px; border: 1.5px solid color-mix(in srgb, var(--dk-line) 75%, transparent);',
      '  background: color-mix(in srgb, var(--dk-bar) 35%, var(--dk-bg)); display: flex; flex-direction: column; gap: 9px;',
      '}',
      '.dock-cfg-form-title { font-size: 12px; font-weight: 900; color: var(--dk-mute); }',
      '.dock-cfg-emojis { display: flex; flex-wrap: wrap; gap: 5px; }',
      '.dock-cfg-emoji {',
      '  width: 34px; height: 34px; border-radius: 10px; border: 1.5px solid transparent;',
      '  background: var(--dk-bg); font-size: 17px; cursor: pointer; touch-action: manipulation;',
      '  display: inline-flex; align-items: center; justify-content: center;',
      '}',
      '.dock-cfg-emoji.on { border-color: var(--c, #4E6380); background: color-mix(in srgb, var(--c, #4E6380) 18%, var(--dk-bg)); }',
      '.dock-cfg-input {',
      '  width: 100%; padding: 9px 11px; border-radius: 12px; font: inherit; font-size: 13px;',
      '  border: 1.5px solid var(--dk-line); background: var(--dk-bg); color: var(--dk-ink); box-sizing: border-box;',
      '}',
      '.dock-cfg-input:focus { outline: none; border-color: var(--c, #4E6380); }',
      '.dock-cfg-check { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; color: var(--dk-mute); cursor: pointer; }',
      '.dock-cfg-err { font-size: 11px; font-weight: 800; color: #e11d48; display: none; }',
      '.dock-cfg-form-btns { display: flex; gap: 7px; }',
      '.dock-cfg-btn {',
      '  flex: 1; min-height: 40px; padding: 8px 12px; border-radius: 13px; border: 1.5px solid transparent;',
      '  font: inherit; font-size: 13px; font-weight: 900; cursor: pointer; touch-action: manipulation;',
      '}',
      '.dock-cfg-btn.primary { background: var(--c, #4E6380); color: #FFFFFF; }',
      '.dock-cfg-btn.ghost { background: var(--dk-bg); color: var(--dk-ink); border-color: var(--dk-line); }',
      '.dock-cfg-foot {',
      '  display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 14px 12px;',
      '  border-top: 1px solid color-mix(in srgb, var(--dk-line) 70%, transparent); flex: none;',
      '}',
      '.dock-cfg-reset {',
      '  padding: 7px 11px; border-radius: 11px; border: 1px solid var(--dk-line);',
      '  background: transparent; color: var(--dk-mute); font: inherit; font-size: 11px; font-weight: 800; cursor: pointer;',
      '}',
      '.dock-cfg-reset.armed { border-color: #e11d48; color: #e11d48; background: rgba(225, 29, 72, .10); }',
      '.dock-cfg-foot-acts { display: flex; align-items: center; gap: 6px; }',
      '.dock-cfg-sync-btn {',
      '  min-height: 36px; padding: 6px 11px; border-radius: 12px; border: 1px solid var(--dk-line);',
      '  background: var(--dk-bg); color: var(--dk-ink); font: inherit; font-size: 12px; font-weight: 800;',
      '  cursor: pointer; touch-action: manipulation; white-space: nowrap;',
      '}',
      '.dock-cfg-sync-btn:active { transform: scale(.94); }',
      '.dock-cfg-sync-btn:disabled { opacity: .55; cursor: not-allowed; }',

      '.dock-tile-ico, .dock-drawer-item-ico, .dock-cfg-row-ico { display: inline-flex; align-items: center; justify-content: center; }',
      '.dock-img-ico { width: 18px; height: 18px; border-radius: 5px; object-fit: cover; display: block; flex: none; box-shadow: 0 1px 4px rgba(0, 0, 0, .18); }',
      '.dock-img-ico.lg { width: 22px; height: 22px; border-radius: 6px; }',
      '.dock-img-ico.xl { width: 24px; height: 24px; border-radius: 7px; }',
      '.dock-custom-direct-ico { width: 24px; height: 24px; flex: none; display: inline-flex; align-items: center; justify-content: center; font-size: 20px; line-height: 1; }',
      '.dock-cfg-ico-modes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }',
      '.dock-cfg-ico-mode {',
      '  padding: 6px 4px; border-radius: 10px; border: 1.5px solid var(--dk-line);',
      '  background: var(--dk-bg); color: var(--dk-mute); font: inherit; font-size: 11px; font-weight: 800;',
      '  cursor: pointer; touch-action: manipulation; white-space: nowrap;',
      '}',
      '.dock-cfg-ico-mode.on { border-color: var(--c, #4E6380); background: color-mix(in srgb, var(--c, #4E6380) 18%, var(--dk-bg)); color: var(--dk-ink); }',
      '.dock-cfg-preview-row { display: flex; align-items: center; gap: 9px; }',
      '.dock-cfg-preview-badge {',
      '  width: 44px; height: 44px; flex: none; border-radius: 14px;',
      '  border: 1.5px solid color-mix(in srgb, var(--c, #4E6380) 55%, var(--dk-line));',
      '  background: var(--dk-bg); font-size: 22px; line-height: 1;',
      '  display: inline-flex; align-items: center; justify-content: center;',
      '}',
      '.dock-cfg-hint { font-size: 11px; color: var(--dk-mute); line-height: 1.45; }',
      '.dock-builtin-sec { display: flex; flex-direction: column; gap: 7px; }',
      '.dock-builtin-title { font-size: 12px; font-weight: 900; color: var(--dk-mute); padding-left: 2px; }',
      '.dock-builtin-row {',
      '  display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-radius: 14px;',
      '  border: 1.5px solid color-mix(in srgb, var(--dk-line) 75%, transparent);',
      '  background: color-mix(in srgb, var(--dk-bar) 40%, var(--dk-bg));',
      '}',
      '.dock-builtin-preview {',
      '  width: 34px; height: 34px; flex: none; border-radius: 10px; background: var(--dk-bg);',
      '  border: 1px solid var(--dk-line); font-size: 19px; line-height: 1;',
      '  display: inline-flex; align-items: center; justify-content: center;',
      '}',
      '.dock-builtin-name { font-size: 13px; font-weight: 900; width: 64px; flex: none; white-space: nowrap; }',
      '.dock-builtin-input {',
      '  min-width: 0; flex: 1; padding: 6px 9px; border-radius: 10px; font: inherit; font-size: 12px;',
      '  border: 1.5px solid var(--dk-line); background: var(--dk-bg); color: var(--dk-ink);',
      '}',
      '.dock-builtin-input:focus { outline: none; border-color: var(--c, #4E6380); }',

      /* API 授權提醒徽章與快捷卡片 */
      '@keyframes dock-auth-ping {',
      '  0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(225, 29, 72, .65); }',
      '  55%      { transform: scale(1.1); box-shadow: 0 0 0 7px rgba(225, 29, 72, 0); }',
      '}',
      '.dock-auth-badge {',
      '  position: absolute; top: -5px; right: -4px; z-index: 4;',
      '  min-width: 20px; height: 20px; padding: 0 4px; border-radius: 999px;',
      '  background: #e11d48; color: #ffffff; border: 2px solid var(--dock-fab-border, #fff);',
      '  font-size: 10px; font-weight: 900; line-height: 1; pointer-events: none;',
      '  display: none; align-items: center; justify-content: center;',
      '  animation: dock-auth-ping 1.8s ease-in-out infinite;',
      '}',
      '.dock-ear.side-right .dock-auth-badge { right: auto; left: -4px; }',
      '.dock-auth-badge.warn { background: #d97706; }',
      '.dock-auth-badge.show { display: inline-flex; }',
      '.dock-tb-btn .dock-auth-badge { top: 2px; right: 4px; min-width: 16px; height: 16px; font-size: 9px; border-width: 1.5px; }',

      '.dock-auth-card {',
      '  display: flex; flex-direction: column; gap: 5px; padding: 7px 10px; border-radius: 14px;',
      '  border: 1.5px solid color-mix(in srgb, var(--dk-line) 75%, rgba(255, 255, 255, .3));',
      '  background: var(--dk-drawer-card); color: var(--dk-ink);',
      '  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);',
      '}',
      '.dock-auth-card.warn {',
      '  border-color: rgba(217, 119, 6, .75);',
      '  background: color-mix(in srgb, #f59e0b 16%, var(--dk-drawer-card));',
      '}',
      '.dock-auth-card.danger {',
      '  border-color: rgba(225, 29, 72, .8);',
      '  background: color-mix(in srgb, #e11d48 16%, var(--dk-drawer-card));',
      '  box-shadow: 0 4px 16px rgba(225, 29, 72, .22);',
      '}',
      '.dock-auth-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; }',
      '.dock-auth-title { font-size: 11.5px; font-weight: 900; line-height: 1.25; }',
      '.dock-auth-sub { font-size: 10px; color: var(--dk-mute); font-weight: 700; line-height: 1.3; }',
      '.dock-auth-acts { display: flex; gap: 5px; flex-wrap: wrap; }',
      '.dock-auth-btn {',
      '  flex: 1 1 auto; min-height: 28px; padding: 4px 8px; border-radius: 9px;',
      '  border: 1px solid var(--dk-line); background: var(--dk-bg); color: var(--dk-ink);',
      '  font: inherit; font-size: 11px; font-weight: 800; cursor: pointer; touch-action: manipulation;',
      '  white-space: nowrap; transition: transform .12s;',
      '}',
      '.dock-auth-btn:active { transform: scale(.95); }',
      '.dock-auth-btn.primary { background: var(--c, #4E6380); border-color: transparent; color: #ffffff; }',
      '.dock-auth-card.danger .dock-auth-btn.primary { background: #e11d48; }',
      '.dock-auth-card.warn .dock-auth-btn.primary { background: #d97706; }',
      '.dock-auth-cfg-box {',
      '  padding: 11px; border-radius: 16px; border: 1.5px solid color-mix(in srgb, var(--dk-line) 75%, transparent);',
      '  background: color-mix(in srgb, var(--dk-bar) 32%, var(--dk-bg)); display: flex; flex-direction: column; gap: 8px;',
      '}',

      '.dock-fab:focus-visible, .dock-ear:focus-visible, .dock-tile:focus-visible, .dock-direct-btn:focus-visible, .dock-drawer-item:focus-visible, .dock-drawer-direct:focus-visible, .dock-tb-btn:focus-visible, .dock-deck-cat:focus-visible { outline: 2px solid var(--c, #4E6380); outline-offset: 2px; }',
      '@media (prefers-reduced-motion: reduce) {',
      '  .dock-root, .dock-fab, .dock-fab::before, .dock-sheet, .dock-tabbar-wrap, .dock-pop, .dock-deck, .dock-ear, .dock-drawer, .dock-drawer-aura, .dock-drawer-aura::before, .dock-drawer::after, .dock-drawer-surface, .dock-drawer-surface::before, .dock-drawer-item.cur, .dock-drawer-direct, .dock-cfg-card::after, .dock-ico svg .ring, .dock-auth-badge {',
      '    animation: none !important; transition: none !important;',
      '  }',
      '}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function initDock() {
    if (window.Dock && window.Dock.ready) return;
    applySavedThemeIfNeeded();
    injectDyslexiaFonts();
    injectStyles();

    var EYES = function (x1, x2, y) {
      return '<circle class="cut" cx="' + x1 + '" cy="' + y + '" r="1"/><circle class="cut" cx="' + x2 + '" cy="' + y + '" r="1"/>';
    };

    var SVG = {
      mission: '<svg viewBox="0 0 24 24"><path class="d" d="M8 12.6 5.2 15.6c-.5.5-.2 1.4.5 1.4H8.5zM16 12.6l2.8 3c.5.5.2 1.4-.5 1.4H15.5z"/><path d="M12 2.8c2.9 2 4.5 5 4.5 8.6 0 2-.5 3.7-1.2 4.8H8.7c-.7-1.1-1.2-2.8-1.2-4.8 0-3.6 1.6-6.6 4.5-8.6z"/>' + EYES(10.4, 13.6, 10.2) + '<path class="smile" d="M11.1 12.4q.9.8 1.8 0"/><ellipse class="blush" cx="9.3" cy="12" rx="1" ry=".7"/><ellipse class="blush" cx="14.7" cy="12" rx="1" ry=".7"/><path d="M10.3 18h3.4c0 1.7-.8 2.9-1.7 3.4-.9-.5-1.7-1.7-1.7-3.4z"/></svg>',
      study: '<svg viewBox="0 0 24 24"><path d="M3.4 6.4c2.7-.7 5.6-.3 7.8 1.3v11.2c-2.2-1.5-5-1.8-7.6-1.1-.7.2-1.2-.3-1.2-1V7.4c0-.5.4-.9 1-1z"/><path class="d" d="M20.6 6.4c-2.7-.7-5.6-.3-7.8 1.3v11.2c2.2-1.5 5-1.8 7.6-1.1.7.2 1.2-.3 1.2-1V7.4c0-.5-.4-.9-1-1z"/>' + EYES(6.8, 17.2, 12.4) + '<path class="smile" d="M6.1 14.4q.7.7 1.4 0M16.5 14.4q.7.7 1.4 0"/></svg>',
      life: '<svg viewBox="0 0 24 24"><path class="ray" d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4 7 7M17 17l1.6 1.6M5.4 18.6 7 17M17 7l1.6-1.6"/><circle cx="12" cy="12" r="5.8"/>' + EYES(10.1, 13.9, 11.5) + '<path class="smile" d="M10.6 13.6q1.4 1.3 2.8 0"/><ellipse class="blush" cx="8.8" cy="13.2" rx="1.1" ry=".7"/><ellipse class="blush" cx="15.2" cy="13.2" rx="1.1" ry=".7"/></svg>',
      booker: '<svg viewBox="0 0 24 24"><g class="ring"><ellipse class="gap" cx="12" cy="12" rx="10.6" ry="3.8" transform="rotate(-24 12 12)"/><ellipse class="ray" cx="12" cy="12" rx="10.6" ry="3.8" transform="rotate(-24 12 12)"/></g><circle class="pl" cx="12" cy="12" r="6.6"/>' + EYES(10.1, 13.9, 11.3) + '<path class="smile" d="M10.7 13.5q1.3 1.2 2.6 0"/><ellipse class="blush" cx="8.8" cy="13.1" rx="1.1" ry=".7"/><ellipse class="blush" cx="15.2" cy="13.1" rx="1.1" ry=".7"/></svg>',
      links: '<svg viewBox="0 0 24 24"><path d="M12 3.1 14.6 8.2 20.2 9l-4.1 4 1 5.6L12 15.9 6.9 18.6l1-5.6-4.1-4 5.6-.8z"/>' + EYES(10.2, 13.8, 11.6) + '<path class="smile" d="M10.8 13.5q1.2 1.1 2.4 0"/><ellipse class="blush" cx="9.1" cy="13.1" rx="1" ry=".65"/><ellipse class="blush" cx="14.9" cy="13.1" rx="1" ry=".65"/></svg>'
    };

    var LINKS_META = {
      id: 'links', svg: SVG.links, name: '連結',
      colors: { cream_sky: '#5C6F8C', forest_adventure: '#7B5E8B', starry_night: '#6C8FBF' }
    };

    var GROUPS = [
      {
        id: 'mission', svg: SVG.mission, name: '冒險',
        colors: { cream_sky: '#334057', forest_adventure: '#51334F', starry_night: '#4E6380' },
        items: [
          { id: 'tasks',        icon: '🎯', name: '任務', tab: 'tasks' },
          { id: 'wallet',       icon: '🪙', name: '存摺', tab: 'wallet' },
          { id: 'achievements', icon: '🏆', name: '成就', tab: 'achievements' }
        ]
      },
      {
        id: 'study', svg: SVG.study, name: '學習',
        colors: { cream_sky: '#4E6380', forest_adventure: '#9C8B54', starry_night: '#7F998C' },
        items: [
          { id: 'mandarin', icon: '⛩️', name: '國語',   page: 'mandarin' },
          { id: 'vocab',    icon: '🔤', name: '單字',   page: 'vocab' },
          { id: 'edulab',   icon: '⭐', name: '自學庫', page: 'edulab' }
        ]
      },
      {
        id: 'life', svg: SVG.life, name: '生活',
        colors: { cream_sky: '#8C3D51', forest_adventure: '#8C3D51', starry_night: '#8C3D51' },
        items: [
          { id: 'calendar', icon: '🗓️', name: '行事曆', tab: 'calendar' },
          { id: 'schedule', icon: '🎒', name: '課表',   page: 'schedule' },
          { id: 'diary',    icon: '✒️', name: '筆記',   tab: 'diary' }
        ]
      },
      {
        id: 'booker', svg: SVG.booker, name: '布可',
        colors: { cream_sky: '#9C8B54', forest_adventure: '#796184', starry_night: '#B8893E' },
        direct: { id: 'booker', icon: '🪐', name: '布可星球', page: 'booker' }
      }
    ];

    function esc(str) {
      return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }

    function normalizeUrl(raw) {
      var val = String(raw || '').trim();
      if (!val) return '';
      if (/^(javascript|data|vbscript):/i.test(val)) return '';
      if (/^https?:\/\//i.test(val) || val.charAt(0) === '/') return val;
      if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(val)) return 'https://' + val;
      return '';
    }

    function loadPrefs() {
      try {
        var raw = localStorage.getItem(PREFS_KEY);
        if (!raw) return { mode: 'edge', side: 'left' };
        var p = JSON.parse(raw);
        return {
          mode: (p && VALID_MODES.indexOf(p.mode) !== -1) ? p.mode : 'edge',
          side: (p && VALID_SIDES.indexOf(p.side) !== -1) ? p.side : 'left'
        };
      } catch (e) {
        return { mode: 'edge', side: 'left' };
      }
    }

    function savePrefs(nextMode, nextSide, skipCloud) {
      mode = VALID_MODES.indexOf(nextMode) !== -1 ? nextMode : mode;
      side = VALID_SIDES.indexOf(nextSide) !== -1 ? nextSide : side;
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify({ mode: mode, side: side }));
      } catch (e) {}
      if (!skipCloud) scheduleCloudPush(true);
    }

    function cloneDefaultLinks() {
      return DEFAULT_CUSTOM_LINKS.map(function (it) {
        return { id: it.id, icon: it.icon, name: it.name, url: it.url, newTab: it.newTab !== false };
      });
    }

    function sanitizeLinksList(parsed) {
      if (!Array.isArray(parsed)) return null;
      return parsed.filter(function (it) {
        return it && typeof it.name === 'string' && normalizeUrl(it.url);
      }).map(function (it, idx) {
        return {
          id: String(it.id || ('ext_' + idx)),
          icon: String(it.icon || '🔗').trim() || '🔗',
          name: String(it.name || '').trim().slice(0, 16),
          url: normalizeUrl(it.url),
          newTab: it.newTab !== false
        };
      });
    }

    function loadCustomLinks() {
      try {
        var raw = localStorage.getItem(CUSTOM_LINKS_KEY);
        if (!raw) return cloneDefaultLinks();
        var cleaned = sanitizeLinksList(JSON.parse(raw));
        return cleaned !== null ? cleaned : cloneDefaultLinks();
      } catch (e) {
        return cloneDefaultLinks();
      }
    }

    function saveCustomLinks(list, skipCloud) {
      customLinks = list;
      try {
        localStorage.setItem(CUSTOM_LINKS_KEY, JSON.stringify(list));
      } catch (e) {}
      if (!skipCloud) scheduleCloudPush(true);
    }

    function sanitizeBuiltinIcons(parsed) {
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      var clean = {};
      Object.keys(parsed).forEach(function (k) {
        var v = String(parsed[k] || '').trim();
        if (v && !/^(javascript|data|vbscript):/i.test(v)) clean[k] = v;
      });
      return clean;
    }

    function loadBuiltinIcons() {
      try {
        var raw = localStorage.getItem(BUILTIN_ICONS_KEY);
        if (!raw) return {};
        return sanitizeBuiltinIcons(JSON.parse(raw));
      } catch (e) {
        return {};
      }
    }

    function saveBuiltinIcons(map, skipCloud) {
      builtinIcons = map;
      try {
        localStorage.setItem(BUILTIN_ICONS_KEY, JSON.stringify(map));
      } catch (e) {}
      if (!skipCloud) scheduleCloudPush(false);
    }

    function sanitizeAuthMeta(raw) {
      var obj = (raw && typeof raw === 'object') ? raw : {};
      var days = Number(obj.remindDays);
      if (!isFinite(days) || days < 1 || days > 30) days = 7;
      return {
        url: normalizeUrl(obj.url || ''),
        lastAuthAt: Number(obj.lastAuthAt || 0) || 0,
        remindDays: Math.round(days),
        enabled: obj.enabled !== false
      };
    }

    function loadAuthMeta() {
      try {
        var raw = localStorage.getItem(AUTH_META_KEY);
        if (!raw) return sanitizeAuthMeta(null);
        return sanitizeAuthMeta(JSON.parse(raw));
      } catch (e) {
        return sanitizeAuthMeta(null);
      }
    }

    function saveAuthMeta(nextMeta, skipCloud) {
      authMeta = sanitizeAuthMeta(nextMeta);
      try {
        localStorage.setItem(AUTH_META_KEY, JSON.stringify(authMeta));
      } catch (e) {}
      if (!skipCloud) scheduleCloudPush(true);
    }

    function loadDockUpdatedAt() {
      try {
        var meta = JSON.parse(localStorage.getItem(CLOUD_META_KEY) || '{}');
        return Number(meta && meta.updatedAt || 0) || 0;
      } catch (e) {
        return 0;
      }
    }

    function saveDockUpdatedAt(ts) {
      var nextTs = Number(ts || 0) || 0;
      try {
        localStorage.setItem(CLOUD_META_KEY, JSON.stringify({ updatedAt: nextTs }));
      } catch (e) {}
      return nextTs;
    }

    function hasLocalCustomData() {
      try {
        return localStorage.getItem(CUSTOM_LINKS_KEY) !== null ||
          localStorage.getItem(BUILTIN_ICONS_KEY) !== null ||
          localStorage.getItem(AUTH_META_KEY) !== null ||
          localStorage.getItem(PREFS_KEY) !== null;
      } catch (e) {
        return false;
      }
    }

    function getFaviconUrl(siteUrl) {
      try {
        var u = new URL(normalizeUrl(siteUrl));
        if (u.hostname) {
          return 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(u.hostname) + '&sz=64';
        }
      } catch (e) {}
      return '';
    }

    function isImageIconVal(val) {
      var s = String(val || '').trim();
      return /^https?:\/\//i.test(s) || s.charAt(0) === '/';
    }

    function renderIconMarkup(rawIcon, fallbackEmoji, siteUrl, sizeCls) {
      var val = String(rawIcon || '').trim();
      var fb = String(fallbackEmoji || '🔗');
      var imgUrl = '';

      if (val === 'auto') {
        imgUrl = getFaviconUrl(siteUrl);
      } else if (isImageIconVal(val)) {
        imgUrl = normalizeUrl(val);
      }

      if (imgUrl) {
        return '<img class="dock-img-ico' + (sizeCls ? ' ' + sizeCls : '') + '" src="' + esc(imgUrl) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-fb="' + esc(fb) + '" onerror="var p=this.parentNode;if(p)p.textContent=this.getAttribute(\'data-fb\')||\'🔗\';">';
      }
      return esc(val || fb);
    }

    function getBuiltinIconVal(it) {
      return builtinIcons[it.id] || it.icon;
    }

    // 載入使用者儲存的樣式、慣用手、自訂連結、自訂圖示與 API 授權提醒設定
    var prefs = loadPrefs();
    var mode = prefs.mode;
    var side = prefs.side;
    var customLinks = loadCustomLinks();
    var builtinIcons = loadBuiltinIcons();
    var authMeta = loadAuthMeta();
    var gasAuthAlert = !!window.__GAS_AUTH_NEEDED__;

    var cfgTab = 'style';      // 'style' | 'links' | 'builtin'
    var cfgIconMode = 'emoji'; // 'emoji' | 'auto' | 'url'
    var editingLinkId = null;
    var resetArmed = false;
    var resetArmTimer = null;

    var body = document.body;
    var PAGE = body.getAttribute('data-dock-page') || 'index';
    var IS_INDEX = PAGE === 'index';
    var current = IS_INDEX ? (body.dataset.activeTab || 'tasks') : PAGE;
    var isOpen = false;
    var isCfgOpen = false;
    var activeCatId = 'mission';
    var popGroupId = null;
    var isHidden = false;
    var toastTimer = null;
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    var lastRenderedTheme = '';
    var isPointerInDock = false;
    var deferredRender = false;
    var pointerGuardTimer = null;

    // 雲端跨裝置同步狀態
    var cloudPushTimer = null;
    var isCloudPushing = false;
    var hasQueuedCloudPush = false;
    var lastCloudPullAt = 0;
    var cloudStatusText = '設定會自動同步至雲端，手機與電腦皆會連動';

    function hasCloudApi() {
      return typeof window.google !== 'undefined' &&
        window.google.script &&
        window.google.script.run &&
        typeof window.google.script.run.getAppData === 'function' &&
        typeof window.google.script.run.saveAppData === 'function';
    }

    function updateSyncHintUI(text) {
      cloudStatusText = text || cloudStatusText;
      if (cfgSyncStatusEl) cfgSyncStatusEl.textContent = cloudStatusText;
    }

    function buildCloudConfig(updatedAt) {
      var ts = Number(updatedAt || loadDockUpdatedAt() || 0);
      return {
        customLinks: customLinks.map(function (it) {
          return { id: it.id, icon: it.icon, name: it.name, url: it.url, newTab: it.newTab !== false };
        }),
        builtinIcons: Object.assign({}, builtinIcons),
        prefs: { mode: mode, side: side },
        authMeta: sanitizeAuthMeta(authMeta),
        updatedAt: ts
      };
    }

    function patchCachedAppData(cfg) {
      try {
        var raw = localStorage.getItem('matthewAppData_V38');
        if (!raw) return;
        var cached = JSON.parse(raw);
        if (cached && typeof cached === 'object') {
          cached.dockConfig = cfg;
          cached._clientUpdatedAt = Math.max(Date.now(), Number(cached._clientUpdatedAt || 0) + 1);
          localStorage.setItem('matthewAppData_V38', JSON.stringify(cached));
        }
      } catch (e) {}
    }

    function extractCloudDockConfig(json) {
      if (!json || typeof json !== 'object') return null;
      var restored = (json.settings && typeof json.settings === 'object')
        ? Object.assign({}, json, json.settings)
        : json;
      return (restored && restored.dockConfig && typeof restored.dockConfig === 'object')
        ? restored.dockConfig
        : null;
    }

    // 套用從雲端抓回的導覽設定（不回寫雲端避免迴圈）
    function applyCloudConfig(cfg, forceApply) {
      if (!cfg || typeof cfg !== 'object') return false;
      var cloudTs = Number(cfg.updatedAt || 0) || 0;
      var localTs = loadDockUpdatedAt();
      if (!forceApply && cloudTs > 0 && localTs > cloudTs) return false;
      if (!forceApply && cloudTs === 0 && localTs > 0) return false;

      var changed = false;
      if (Array.isArray(cfg.customLinks)) {
        var cleanedLinks = sanitizeLinksList(cfg.customLinks);
        if (cleanedLinks !== null) {
          saveCustomLinks(cleanedLinks, true);
          changed = true;
        }
      }
      if (cfg.builtinIcons && typeof cfg.builtinIcons === 'object') {
        saveBuiltinIcons(sanitizeBuiltinIcons(cfg.builtinIcons), true);
        changed = true;
      }
      if (cfg.prefs && typeof cfg.prefs === 'object') {
        var nextMode = VALID_MODES.indexOf(cfg.prefs.mode) !== -1 ? cfg.prefs.mode : mode;
        var nextSide = VALID_SIDES.indexOf(cfg.prefs.side) !== -1 ? cfg.prefs.side : side;
        savePrefs(nextMode, nextSide, true);
        changed = true;
      }
      if (cfg.authMeta && typeof cfg.authMeta === 'object') {
        saveAuthMeta(cfg.authMeta, true);
        changed = true;
      }
      if (cloudTs > 0) saveDockUpdatedAt(cloudTs);

      if (changed) {
        if (isCfgOpen) {
          if (cfgTab === 'style') renderStylePicker();
          if (cfgTab === 'links') renderCfgList();
          if (cfgTab === 'builtin') renderBuiltinIconEditor();
        }
        render();
      }
      return changed;
    }

    // 安全寫入雲端：首頁走 index.html 的 saveData() 佇列，子頁面先抓最新試算表再合併 dockConfig 後寫回
    function flushCloudPush() {
      var cfg = buildCloudConfig(loadDockUpdatedAt() || Date.now());
      patchCachedAppData(cfg);

      if (!hasCloudApi()) {
        updateSyncHintUI('💾 本機離線模式（連線後將自動同步）');
        return;
      }

      if (typeof window.syncDockToAppData === 'function') {
        updateSyncHintUI('⏳ 正在同步至雲端...');
        var maybePromise = window.syncDockToAppData(cfg);
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then(function (ok) {
            updateSyncHintUI(ok ? '☁️ 已同步至雲端（手機與電腦皆已更新）' : '⚠️ 雲端同步失敗，請點下方「同步」重試');
          });
          return;
        }
        if (maybePromise === null) {
          updateSyncHintUI('⏳ 等待雲端連線完成後自動同步...');
          return;
        }
      }

      if (isCloudPushing) {
        hasQueuedCloudPush = true;
        return;
      }
      isCloudPushing = true;
      hasQueuedCloudPush = false;
      updateSyncHintUI('⏳ 正在同步至雲端...');

      function finishPush(ok, errMsg) {
        isCloudPushing = false;
        if (hasQueuedCloudPush) {
          hasQueuedCloudPush = false;
          setTimeout(flushCloudPush, 300);
          return;
        }
        updateSyncHintUI(ok ? '☁️ 已同步至雲端（手機與電腦皆已更新）' : ('⚠️ 雲端同步失敗：' + (errMsg || '請稍後再試')));
      }

      window.google.script.run
        .withSuccessHandler(function (json) {
          if (!json || typeof json !== 'object') {
            finishPush(false, '找不到雲端主資料');
            return;
          }
          var merged = (json.settings && typeof json.settings === 'object')
            ? Object.assign({}, json, json.settings)
            : Object.assign({}, json);
          delete merged.settings;
          delete merged.learningDB;

          if (!merged.daily && !Array.isArray(merged.transactions) && !Array.isArray(merged.wishlists)) {
            finishPush(false, '雲端資料格式保護中');
            return;
          }

          var latestCfg = buildCloudConfig(loadDockUpdatedAt() || Date.now());
          merged.dockConfig = latestCfg;
          merged._clientUpdatedAt = Math.max(Date.now(), Number(merged._clientUpdatedAt || 0) + 1);
          patchCachedAppData(latestCfg);

          window.google.script.run
            .withSuccessHandler(function (r) {
              var ok = r === 'Success' || r === true || r === '' || r == null ||
                (typeof r === 'string' && /success|ok/i.test(r)) ||
                (r && (r.success === true || r.ok === true || r.status === 'ok'));
              finishPush(!!ok, ok ? '' : (r && r.message ? r.message : '儲存失敗'));
            })
            .withFailureHandler(function (err) {
              finishPush(false, err && err.message ? err.message : '連線異常');
            })
            .saveAppData(merged);
        })
        .withFailureHandler(function (err) {
          finishPush(false, err && err.message ? err.message : '讀取失敗');
        })
        .getAppData();
    }

    function scheduleCloudPush(immediate) {
      var ts = saveDockUpdatedAt(Math.max(Date.now(), loadDockUpdatedAt() + 1));
      patchCachedAppData(buildCloudConfig(ts));
      clearTimeout(cloudPushTimer);
      if (immediate) {
        flushCloudPush();
      } else {
        updateSyncHintUI('⏳ 準備同步至雲端...');
        cloudPushTimer = setTimeout(flushCloudPush, 850);
      }
    }

    function pullDockFromCloud(isManual) {
      if (!hasCloudApi()) {
        if (isManual) showToast('目前為本機模式，無法連線雲端');
        return;
      }
      if (isCloudPushing) return;
      var now = Date.now();
      if (!isManual && now - lastCloudPullAt < 15000) return;
      lastCloudPullAt = now;

      if (isManual) {
        updateSyncHintUI('⏳ 正在從雲端同步最新連結...');
        if (cfgSyncBtn) cfgSyncBtn.disabled = true;
      }

      window.google.script.run
        .withSuccessHandler(function (json) {
          if (cfgSyncBtn) cfgSyncBtn.disabled = false;
          var cloudCfg = extractCloudDockConfig(json);
          var localTs = loadDockUpdatedAt();
          var cloudTs = Number(cloudCfg && cloudCfg.updatedAt || 0) || 0;

          if (cloudCfg && (cloudTs > localTs || (cloudTs === 0 && localTs === 0) || (isManual && cloudTs >= localTs))) {
            var applied = applyCloudConfig(cloudCfg, isManual && cloudTs >= localTs);
            updateSyncHintUI('☁️ 已與雲端同步');
            if (isManual) showToast(applied ? '☁️ 已同步最新雲端按鈕設定' : '☁️ 目前已是最新版本');
          } else if ((!cloudCfg && hasLocalCustomData()) || (localTs > cloudTs)) {
            if (!localTs) saveDockUpdatedAt(Date.now());
            flushCloudPush();
            if (isManual) showToast('☁️ 已將本機設定上傳至雲端');
          } else {
            updateSyncHintUI('☁️ 已與雲端同步');
            if (isManual) showToast('☁️ 目前已是最新版本');
          }
        })
        .withFailureHandler(function () {
          if (cfgSyncBtn) cfgSyncBtn.disabled = false;
          if (isManual) {
            updateSyncHintUI('⚠️ 無法連線雲端，請稍後再試');
            showToast('同步失敗，請檢查網路連線');
          }
        })
        .getAppData();
    }

    var getActiveTheme = function () {
      var dt = document.documentElement.getAttribute('data-theme');
      if (dt === 'cream_sky' || dt === 'forest_adventure' || dt === 'starry_night') return dt;
      if (document.documentElement.classList.contains('dark')) return 'starry_night';
      return (mq && mq.matches) ? 'starry_night' : 'cream_sky';
    };
    var pick = function (g) {
      var t = getActiveTheme();
      return (g.colors && g.colors[t]) || '#334057';
    };

    function el(tag, cls) {
      var e = document.createElement(tag);
      if (cls) e.className = cls;
      return e;
    }

    function showToast(msg) {
      toast.textContent = msg;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('show'); }, 2200);
    }

    function formatShortAuthDate(ts) {
      if (!ts) return '';
      try {
        var d = new Date(ts);
        return (d.getMonth() + 1) + '/' + d.getDate();
      } catch (e) {
        return '';
      }
    }

    // 計算目前 API 授權提醒狀態（結合 gas-client 即時錯誤偵測 ＋ 定期倒數天數）
    function getAuthState() {
      var targetUrl = normalizeUrl(authMeta.url) ||
        (typeof window.getGasApiUrl === 'function' ? normalizeUrl(window.getGasApiUrl()) : '');

      if (gasAuthAlert) {
        return {
          level: 'danger',
          badge: true,
          title: '⚠️ API 需重新授權',
          sub: '偵測到連線／授權失效，請點下方連結完成授權',
          url: targetUrl
        };
      }

      if (authMeta.enabled && authMeta.lastAuthAt > 0) {
        var daysElapsed = (Date.now() - authMeta.lastAuthAt) / 86400000;
        var daysLeft = authMeta.remindDays - daysElapsed;
        if (daysLeft <= 0) {
          return {
            level: 'danger',
            badge: true,
            title: '🔑 授權已滿 ' + Math.floor(daysElapsed) + ' 天',
            sub: '建議立即前往重新授權，避免雲端同步中斷',
            url: targetUrl
          };
        }
        if (daysLeft <= 1) {
          return {
            level: 'warn',
            badge: true,
            title: '⏰ API 授權即將到期',
            sub: '上次 ' + formatShortAuthDate(authMeta.lastAuthAt) + ' 授權，建議今天先續期',
            url: targetUrl
          };
        }
        return {
          level: 'ok',
          badge: false,
          title: '🟢 API 授權有效中',
          sub: '約剩 ' + Math.ceil(daysLeft) + ' 天提醒（' + formatShortAuthDate(authMeta.lastAuthAt) + ' 已授權）',
          url: targetUrl
        };
      }

      return {
        level: 'ok',
        badge: false,
        title: '🔑 API 授權快捷',
        sub: authMeta.enabled ? '點「前往授權」後按「已授權」，即可開始定期倒數' : '已關閉定期提醒（連線異常時仍會自動亮燈提示）',
        url: targetUrl
      };
    }

    function buildAuthCardHtml() {
      var st = getAuthState();
      var cls = 'dock-auth-card' + (st.level !== 'ok' ? ' ' + st.level : '');
      return '<div class="' + cls + '">' +
        '<div class="dock-auth-head">' +
          '<span class="dock-auth-title">' + esc(st.title) + '</span>' +
          '<button type="button" class="dock-manage-pill" data-open-cfg="style">⚙️ 設定</button>' +
        '</div>' +
        '<div class="dock-auth-sub">' + esc(st.sub) + '</div>' +
        '<div class="dock-auth-acts">' +
          '<button type="button" class="dock-auth-btn primary" data-auth-open="1">🔑 前往授權 ↗</button>' +
          '<button type="button" class="dock-auth-btn" data-auth-done="1">✓ 已完成授權</button>' +
        '</div>' +
      '</div>';
    }

    function openAuthLink() {
      var st = getAuthState();
      if (!st.url) {
        showToast('請先在「⚙️ 設定」貼上 API 授權網址');
        openConfigModal('style');
        return;
      }
      showToast('🔑 正在開啟授權頁面，完成後記得點「已完成授權」');
      window.open(st.url, '_blank', 'noopener,noreferrer');
    }

    function markAuthCompleted() {
      saveAuthMeta(Object.assign({}, authMeta, { lastAuthAt: Date.now() }));
      gasAuthAlert = false;
      if (isCfgOpen && cfgTab === 'style') renderStylePicker();
      render();
      showToast('✅ 已記錄今日授權，正在測試連線...');

      if (typeof window.testGasConnection === 'function') {
        window.testGasConnection(function (ok) {
          if (ok) {
            showToast('🟢 API 連線已恢復正常！');
          } else {
            showToast('⚠️ 連線仍未通過，請確認授權頁已點完「允許」');
          }
        });
      }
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

    function findGroupById(gid) {
      if (gid === 'links') {
        return { id: 'links', svg: LINKS_META.svg, name: LINKS_META.name, colors: LINKS_META.colors, items: customLinks, isCustom: true };
      }
      for (var i = 0; i < GROUPS.length; i++) {
        if (GROUPS[i].id === gid) return GROUPS[i];
      }
      return GROUPS[0];
    }

    function getAllTabGroups() {
      return GROUPS.concat([{ id: 'links', svg: LINKS_META.svg, name: LINKS_META.name, colors: LINKS_META.colors, items: customLinks, isCustom: true }]);
    }

    function navigate(url) {
      if (typeof window.confirmLeave === 'function' && window.confirmLeave !== null) {
        window.confirmLeave(null, url);
      } else {
        window.location.href = url;
      }
    }

    function goExternal(it) {
      if (!it || !it.url) return;
      if (it.newTab !== false) {
        window.open(it.url, '_blank', 'noopener,noreferrer');
      } else {
        navigate(it.url);
      }
      closeMenu();
      showToast('🔗 開啟「' + it.name + '」...');
    }

    function go(it) {
      current = it.id;
      closeMenu();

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

    /* ---------- 建立 DOM 容器 ---------- */
    var scrim = el('div', 'dock-scrim');
    var toast = el('div', 'dock-toast');
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');

    // 1) 浮動膠囊入口（底部宮格抽屜、低重心拇指卡共用）
    var root = el('nav', 'dock-root side-left');
    root.setAttribute('role', 'navigation');
    root.setAttribute('aria-label', '主選單入口');
    var fab = el('button', 'dock-fab');
    fab.type = 'button';
    fab.setAttribute('aria-label', '開啟選單');
    var fabIco = el('span', 'dock-fi');
    var fabLabel = el('span', 'dock-fab-label');
    fabLabel.textContent = '選單';
    var fabAuthBadge = el('span', 'dock-auth-badge');
    fabAuthBadge.setAttribute('aria-hidden', 'true');
    fabAuthBadge.textContent = '🔑';
    fab.appendChild(fabIco);
    fab.appendChild(fabLabel);
    fab.appendChild(fabAuthBadge);
    root.appendChild(fab);

    // 2) 底部大宮格抽屜 (sheet)
    var sheet = el('section', 'dock-sheet');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', '快速切換選單');
    sheet.innerHTML =
      '<div class="dock-sheet-handle"></div>' +
      '<div class="dock-sheet-head">' +
        '<div class="dock-sheet-cur">' +
          '<span class="dock-ico"></span>' +
          '<span class="dock-sheet-title"></span>' +
        '</div>' +
        '<div class="dock-head-actions">' +
          '<button type="button" class="dock-sheet-close" data-open-cfg="style" aria-label="導覽與按鈕設定" title="導覽樣式與按鈕設定">⚙️</button>' +
          '<button type="button" class="dock-sheet-close" data-close="1" aria-label="關閉選單">✕</button>' +
        '</div>' +
      '</div>' +
      '<div class="dock-sheet-body"></div>';

    // 3) 底部常駐懸浮列 (tabbar)
    var tabbarWrap = el('div', 'dock-tabbar-wrap');
    var tabbarPop = el('div', 'dock-pop');
    var tabbar = el('nav', 'dock-tabbar');
    tabbar.setAttribute('role', 'navigation');
    tabbar.setAttribute('aria-label', '底部主導覽');
    tabbarWrap.appendChild(tabbarPop);
    tabbarWrap.appendChild(tabbar);

    // 4) 低重心雙排拇指卡 (deck)
    var deck = el('section', 'dock-deck');
    deck.setAttribute('role', 'dialog');
    deck.setAttribute('aria-modal', 'true');
    deck.setAttribute('aria-label', '低重心快捷選單');
    var deckTop = el('div', 'dock-deck-top');
    var deckCats = el('div', 'dock-deck-cats');
    deck.appendChild(deckTop);
    deck.appendChild(deckCats);

    // 5) 側邊可愛小耳朵 + 霓虹全息毛玻璃側滑抽屜 (edge)
    var ear = el('button', 'dock-ear side-left');
    ear.type = 'button';
    ear.setAttribute('aria-label', '展開側邊選單');
    var earIco = el('span', 'dock-ico');
    var earTxt = el('span', 'dock-ear-txt');
    earTxt.textContent = '選單';
    var earAuthBadge = el('span', 'dock-auth-badge');
    earAuthBadge.setAttribute('aria-hidden', 'true');
    earAuthBadge.textContent = '🔑';
    ear.appendChild(earIco);
    ear.appendChild(earTxt);
    ear.appendChild(earAuthBadge);

    var drawer = el('aside', 'dock-drawer side-left');
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', '側邊快速選單');
    drawer.innerHTML =
      '<div class="dock-drawer-aura" aria-hidden="true"></div>' +
      '<div class="dock-drawer-surface">' +
        '<div class="dock-drawer-head">' +
          '<div class="dock-sheet-cur">' +
            '<span class="dock-drawer-badge"><span class="dock-ico"></span></span>' +
            '<div class="dock-drawer-meta">' +
              '<span class="dock-drawer-sub">目前頁面</span>' +
              '<span class="dock-sheet-title"></span>' +
            '</div>' +
          '</div>' +
          '<div class="dock-head-actions">' +
            '<button type="button" class="dock-drawer-close" data-open-cfg="style" aria-label="導覽與按鈕設定" title="導覽樣式與按鈕設定">⚙️</button>' +
            '<button type="button" class="dock-drawer-close" data-close="1" aria-label="關閉選單">✕</button>' +
          '</div>' +
        '</div>' +
        '<div class="dock-drawer-body dock-sheet-body"></div>' +
      '</div>';

    // 6) 導覽與自訂按鈕設定彈窗（樣式位置＋API授權提醒 / 自訂連結 / 內建圖示）
    var cfgBackdrop = el('div', 'dock-cfg-backdrop');
    cfgBackdrop.innerHTML =
      '<div class="dock-cfg-card" role="dialog" aria-modal="true" aria-label="導覽樣式與自訂按鈕設定">' +
        '<div class="dock-cfg-surface">' +
          '<div class="dock-cfg-head">' +
            '<div>' +
              '<div class="dock-cfg-title">⚙️ 導覽樣式與按鈕設定</div>' +
              '<div class="dock-cfg-sub" data-cfg-sync-status="1">設定會自動同步至雲端，手機與電腦皆會連動</div>' +
            '</div>' +
            '<button type="button" class="dock-drawer-close" data-cfg-close="1" aria-label="關閉設定">✕</button>' +
          '</div>' +
          '<div class="dock-cfg-tabs">' +
            '<button type="button" class="dock-cfg-tab on" data-cfg-tab="style">🧭 樣式位置</button>' +
            '<button type="button" class="dock-cfg-tab" data-cfg-tab="links">🔗 自訂連結</button>' +
            '<button type="button" class="dock-cfg-tab" data-cfg-tab="builtin">🎨 按鈕圖示</button>' +
          '</div>' +
          '<div class="dock-cfg-body">' +
            /* 分頁 1：樣式與慣用手位置 ＋ API 授權提醒設定 */
            '<div data-cfg-panel="style" style="display:flex;flex-direction:column;gap:12px;">' +
              '<div class="dock-cfg-hint">依照手機操作習慣選擇最順手的導覽樣式，點選立即生效：</div>' +
              '<div class="dock-style-grid" data-cfg-style-grid="1"></div>' +
              '<div class="dock-side-box" data-cfg-side-box="1" style="display:flex;flex-direction:column;gap:7px;">' +
                '<div class="dock-builtin-title">📍 入口位置（慣用手）</div>' +
                '<div class="dock-side-grid">' +
                  '<button type="button" class="dock-side-opt" data-cfg-side="left">👈 靠左側</button>' +
                  '<button type="button" class="dock-side-opt" data-cfg-side="right">👉 靠右側</button>' +
                '</div>' +
              '</div>' +
              '<div class="dock-auth-cfg-box">' +
                '<div class="dock-builtin-title">🔑 API 授權提醒設定</div>' +
                '<div class="dock-cfg-hint" data-cfg-auth-status="1"></div>' +
                '<label class="dock-cfg-check"><input type="checkbox" data-cfg-auth-enable="1" checked> 開啟定期到期提醒（異常時一律自動亮燈）</label>' +
                '<div style="display:flex;align-items:center;gap:8px;">' +
                  '<span class="dock-cfg-hint" style="white-space:nowrap;">提醒週期：</span>' +
                  '<select class="dock-cfg-input" data-cfg-auth-days="1" style="padding:6px 9px;font-size:12px;">' +
                    '<option value="7">每 7 天提醒一次</option>' +
                    '<option value="6">每 6 天提前提醒</option>' +
                    '<option value="5">每 5 天提前提醒</option>' +
                  '</select>' +
                '</div>' +
                '<input type="url" class="dock-cfg-input" data-cfg-auth-url="1" placeholder="授權連結網址（留空預設開啟 GAS API 網址）">' +
                '<div class="dock-auth-acts">' +
                  '<button type="button" class="dock-auth-btn primary" data-auth-open="1">🔑 前往授權 ↗</button>' +
                  '<button type="button" class="dock-auth-btn" data-auth-done="1">✓ 記錄今天已授權</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            /* 分頁 2：自訂快捷連結 */
            '<div data-cfg-panel="links" style="display:none;flex-direction:column;gap:12px;">' +
              '<div class="dock-cfg-list" data-cfg-list="1"></div>' +
              '<form class="dock-cfg-form" data-cfg-form="1">' +
                '<div class="dock-cfg-form-title" data-cfg-form-title="1">＋ 新增自訂按鈕</div>' +
                '<div class="dock-cfg-ico-modes">' +
                  '<button type="button" class="dock-cfg-ico-mode on" data-ico-mode="emoji">😊 表情/字</button>' +
                  '<button type="button" class="dock-cfg-ico-mode" data-ico-mode="auto">🌐 網站圖示</button>' +
                  '<button type="button" class="dock-cfg-ico-mode" data-ico-mode="url">🖼️ 圖片網址</button>' +
                '</div>' +
                '<div class="dock-cfg-preview-row">' +
                  '<div class="dock-cfg-preview-badge" data-cfg-ico-preview="1">🔗</div>' +
                  '<div style="min-width:0;flex:1;display:flex;flex-direction:column;gap:6px;">' +
                    '<input type="text" class="dock-cfg-input" data-cfg-name="1" maxlength="14" placeholder="按鈕名稱（例：Phoebe小鎮）" required>' +
                    '<input type="text" class="dock-cfg-input" data-cfg-ico="1" value="🔗" maxlength="12" aria-label="圖示表情或文字" placeholder="輸入任意 Emoji 或 1~2 個字">' +
                    '<input type="url" class="dock-cfg-input" data-cfg-ico-url="1" placeholder="貼上圖片網址（https://...png/jpg）" style="display:none;">' +
                    '<div class="dock-cfg-hint" data-cfg-ico-auto-hint="1" style="display:none;">將自動抓取下方網址的網站官方圖示（失敗時自動改顯示 🔗）</div>' +
                  '</div>' +
                '</div>' +
                '<div class="dock-cfg-emojis" data-cfg-emojis="1"></div>' +
                '<input type="url" class="dock-cfg-input" data-cfg-url="1" placeholder="連結網址（例：https://...）" required>' +
                '<label class="dock-cfg-check"><input type="checkbox" data-cfg-newtab="1" checked> 在新分頁開啟連結</label>' +
                '<div class="dock-cfg-err" data-cfg-err="1"></div>' +
                '<div class="dock-cfg-form-btns">' +
                  '<button type="button" class="dock-cfg-btn ghost" data-cfg-cancel="1" style="display:none;">取消編輯</button>' +
                  '<button type="submit" class="dock-cfg-btn primary" data-cfg-submit="1">＋ 新增按鈕</button>' +
                '</div>' +
              '</form>' +
            '</div>' +
            /* 分頁 3：內建 10 顆按鈕圖示客製化 */
            '<div data-cfg-panel="builtin" style="display:none;flex-direction:column;gap:11px;">' +
              '<div class="dock-cfg-hint">可直接輸入任何 <b>Emoji</b>、<b>1～2 個文字</b>，或貼上 <b>https:// 圖片網址</b>，輸入後立即生效！</div>' +
              '<div data-cfg-builtin-list="1" style="display:flex;flex-direction:column;gap:11px;"></div>' +
            '</div>' +
          '</div>' +
          '<div class="dock-cfg-foot">' +
            '<button type="button" class="dock-cfg-reset" data-cfg-reset="1">↺ 還原預設樣式</button>' +
            '<div class="dock-cfg-foot-acts">' +
              '<button type="button" class="dock-cfg-sync-btn" data-cfg-sync="1" title="立即與雲端同步">🔄 同步</button>' +
              '<button type="button" class="dock-cfg-btn primary" style="flex:0 0 auto;min-height:36px;padding:6px 18px;" data-cfg-close="1">完成</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    body.appendChild(scrim);
    body.appendChild(root);
    body.appendChild(sheet);
    body.appendChild(tabbarWrap);
    body.appendChild(deck);
    body.appendChild(ear);
    body.appendChild(drawer);
    body.appendChild(cfgBackdrop);
    body.appendChild(toast);

    var cfgStylePanel = cfgBackdrop.querySelector('[data-cfg-panel="style"]');
    var cfgStyleGridEl = cfgBackdrop.querySelector('[data-cfg-style-grid]');
    var cfgSideBoxEl = cfgBackdrop.querySelector('[data-cfg-side-box]');
    var cfgAuthStatusEl = cfgBackdrop.querySelector('[data-cfg-auth-status]');
    var cfgAuthEnableInput = cfgBackdrop.querySelector('[data-cfg-auth-enable]');
    var cfgAuthDaysSelect = cfgBackdrop.querySelector('[data-cfg-auth-days]');
    var cfgAuthUrlInput = cfgBackdrop.querySelector('[data-cfg-auth-url]');
    var cfgLinksPanel = cfgBackdrop.querySelector('[data-cfg-panel="links"]');
    var cfgBuiltinPanel = cfgBackdrop.querySelector('[data-cfg-panel="builtin"]');
    var cfgBuiltinListEl = cfgBackdrop.querySelector('[data-cfg-builtin-list]');
    var cfgListEl = cfgBackdrop.querySelector('[data-cfg-list]');
    var cfgFormEl = cfgBackdrop.querySelector('[data-cfg-form]');
    var cfgFormTitleEl = cfgBackdrop.querySelector('[data-cfg-form-title]');
    var cfgIcoPreviewEl = cfgBackdrop.querySelector('[data-cfg-ico-preview]');
    var cfgEmojisEl = cfgBackdrop.querySelector('[data-cfg-emojis]');
    var cfgIcoInput = cfgBackdrop.querySelector('[data-cfg-ico]');
    var cfgIcoUrlInput = cfgBackdrop.querySelector('[data-cfg-ico-url]');
    var cfgIcoAutoHint = cfgBackdrop.querySelector('[data-cfg-ico-auto-hint]');
    var cfgNameInput = cfgBackdrop.querySelector('[data-cfg-name]');
    var cfgUrlInput = cfgBackdrop.querySelector('[data-cfg-url]');
    var cfgNewTabInput = cfgBackdrop.querySelector('[data-cfg-newtab]');
    var cfgErrEl = cfgBackdrop.querySelector('[data-cfg-err]');
    var cfgCancelBtn = cfgBackdrop.querySelector('[data-cfg-cancel]');
    var cfgSubmitBtn = cfgBackdrop.querySelector('[data-cfg-submit]');
    var cfgResetBtn = cfgBackdrop.querySelector('[data-cfg-reset]');
    var cfgSyncStatusEl = cfgBackdrop.querySelector('[data-cfg-sync-status]');
    var cfgSyncBtn = cfgBackdrop.querySelector('[data-cfg-sync]');

    function showCfgErr(msg) {
      if (!cfgErrEl) return;
      cfgErrEl.textContent = msg || '';
      cfgErrEl.style.display = msg ? 'block' : 'none';
    }

    function updateCfgIconPreview() {
      var val = cfgIconMode === 'auto'
        ? 'auto'
        : (cfgIconMode === 'url' ? String(cfgIcoUrlInput.value || '').trim() : String(cfgIcoInput.value || '').trim());
      cfgIcoPreviewEl.innerHTML = renderIconMarkup(val, '🔗', cfgUrlInput.value, 'lg');
    }

    function setCfgIconMode(nextMode) {
      cfgIconMode = nextMode;
      cfgBackdrop.querySelectorAll('[data-ico-mode]').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-ico-mode') === nextMode);
      });
      cfgIcoInput.style.display = nextMode === 'emoji' ? '' : 'none';
      cfgEmojisEl.style.display = nextMode === 'emoji' ? 'flex' : 'none';
      cfgIcoUrlInput.style.display = nextMode === 'url' ? '' : 'none';
      cfgIcoAutoHint.style.display = nextMode === 'auto' ? '' : 'none';
      updateCfgIconPreview();
    }

    function syncCfgResetLabel() {
      resetArmed = false;
      clearTimeout(resetArmTimer);
      cfgResetBtn.classList.remove('armed');
      if (cfgTab === 'style') cfgResetBtn.textContent = '↺ 還原預設樣式';
      else if (cfgTab === 'builtin') cfgResetBtn.textContent = '↺ 還原全部內建圖示';
      else cfgResetBtn.textContent = '↺ 還原預設 2 個連結';
    }

    function renderStylePicker() {
      cfgStyleGridEl.innerHTML = MODE_OPTIONS.map(function (opt) {
        return '<button type="button" class="dock-style-opt' + (mode === opt.id ? ' on' : '') + '" data-cfg-mode="' + opt.id + '">' +
          '<div class="dock-style-opt-title">' + opt.icon + ' ' + opt.name + '</div>' +
          '<div class="dock-style-opt-desc">' + opt.desc + '</div>' +
        '</button>';
      }).join('');
      cfgBackdrop.querySelectorAll('[data-cfg-side]').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-cfg-side') === side);
      });
      cfgSideBoxEl.classList.toggle('disabled', mode === 'tabbar');

      var st = getAuthState();
      if (cfgAuthStatusEl) cfgAuthStatusEl.textContent = st.title + ' — ' + st.sub;
      if (cfgAuthEnableInput) cfgAuthEnableInput.checked = authMeta.enabled !== false;
      if (cfgAuthDaysSelect) cfgAuthDaysSelect.value = String(authMeta.remindDays || 7);
      if (cfgAuthUrlInput) cfgAuthUrlInput.value = authMeta.url || '';
    }

    function setCfgTab(nextTab) {
      cfgTab = (nextTab === 'links' || nextTab === 'builtin') ? nextTab : 'style';
      cfgBackdrop.querySelectorAll('[data-cfg-tab]').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-cfg-tab') === cfgTab);
      });
      cfgStylePanel.style.display = cfgTab === 'style' ? 'flex' : 'none';
      cfgLinksPanel.style.display = cfgTab === 'links' ? 'flex' : 'none';
      cfgBuiltinPanel.style.display = cfgTab === 'builtin' ? 'flex' : 'none';
      if (cfgTab === 'style') renderStylePicker();
      if (cfgTab === 'links') renderCfgList();
      if (cfgTab === 'builtin') renderBuiltinIconEditor();
      syncCfgResetLabel();
    }

    function resetCfgForm() {
      editingLinkId = null;
      cfgFormTitleEl.textContent = '＋ 新增自訂按鈕';
      cfgSubmitBtn.textContent = '＋ 新增按鈕';
      cfgCancelBtn.style.display = 'none';
      cfgIcoInput.value = '🔗';
      cfgIcoUrlInput.value = '';
      cfgNameInput.value = '';
      cfgUrlInput.value = '';
      cfgNewTabInput.checked = true;
      showCfgErr('');
      setCfgIconMode('emoji');
      renderCfgEmojis();
    }

    function renderCfgEmojis() {
      var cur = (cfgIcoInput.value || '').trim();
      cfgEmojisEl.innerHTML = EMOJI_PRESETS.map(function (em) {
        return '<button type="button" class="dock-cfg-emoji' + (cur === em ? ' on' : '') + '" data-pick-emoji="' + em + '">' + em + '</button>';
      }).join('');
    }

    function renderCfgList() {
      if (!customLinks.length) {
        cfgListEl.innerHTML = '<div class="dock-empty-links">目前沒有自訂按鈕，在下方填寫名稱與網址即可新增！</div>';
        return;
      }
      cfgListEl.innerHTML = customLinks.map(function (it) {
        var isEd = editingLinkId === it.id;
        return '<div class="dock-cfg-row' + (isEd ? ' editing' : '') + '">' +
          '<span class="dock-cfg-row-ico">' + renderIconMarkup(it.icon, '🔗', it.url) + '</span>' +
          '<div class="dock-cfg-row-info">' +
            '<div class="dock-cfg-row-name">' + esc(it.name) + '</div>' +
            '<div class="dock-cfg-row-url">' + esc(it.url) + '</div>' +
          '</div>' +
          '<div class="dock-cfg-row-acts">' +
            '<button type="button" class="dock-cfg-icon-btn" data-cfg-edit="' + esc(it.id) + '" aria-label="編輯" title="編輯">✏️</button>' +
            '<button type="button" class="dock-cfg-icon-btn del" data-cfg-del="' + esc(it.id) + '" aria-label="刪除" title="刪除">🗑️</button>' +
          '</div>' +
        '</div>';
      }).join('');
    }

    function renderBuiltinIconEditor() {
      cfgBuiltinListEl.innerHTML = GROUPS.map(function (g) {
        var list = g.direct ? [g.direct] : g.items;
        var rows = list.map(function (it) {
          var curVal = builtinIcons[it.id] || '';
          var displayVal = curVal || it.icon;
          return '<div class="dock-builtin-row">' +
            '<span class="dock-builtin-preview" data-bi-preview="' + esc(it.id) + '">' + renderIconMarkup(displayVal, it.icon) + '</span>' +
            '<span class="dock-builtin-name">' + esc(it.name) + '</span>' +
            '<input type="text" class="dock-builtin-input" data-bi-input="' + esc(it.id) + '" value="' + esc(curVal) + '" placeholder="預設：' + esc(it.icon) + '（圖示或圖片網址）" maxlength="300">' +
            '<button type="button" class="dock-cfg-icon-btn" data-bi-reset="' + esc(it.id) + '" title="還原預設圖示" aria-label="還原預設">↺</button>' +
          '</div>';
        }).join('');
        return '<div class="dock-builtin-sec"><div class="dock-builtin-title">' + esc(g.name) + '</div>' + rows + '</div>';
      }).join('');
    }

    function openConfigModal(initialTab) {
      isOpen = false;
      popGroupId = null;
      isCfgOpen = true;
      resetCfgForm();
      setCfgTab(initialTab || 'style');
      updateSyncHintUI(cloudStatusText);
      render();
      cfgBackdrop.classList.add('open');
    }

    function closeConfigModal() {
      isCfgOpen = false;
      isHidden = false;
      cfgBackdrop.classList.remove('open');
      resetArmed = false;
      clearTimeout(resetArmTimer);
      render(true);
    }

    // 僅更新展開、隱藏與位置樣式，不重寫按鈕 DOM，避免打斷使用者點擊
    function syncVisibility() {
      body.classList.toggle('dock-mode-edge', mode === 'edge');
      body.classList.toggle('dock-mode-sheet', mode === 'sheet');
      body.classList.toggle('dock-mode-tabbar', mode === 'tabbar');
      body.classList.toggle('dock-mode-deck', mode === 'deck');

      [root, ear, drawer].forEach(function (node) {
        node.classList.toggle('side-left', side === 'left');
        node.classList.toggle('side-right', side === 'right');
      });

      root.style.display = (mode === 'sheet' || mode === 'deck') ? '' : 'none';
      sheet.style.display = mode === 'sheet' ? '' : 'none';
      tabbarWrap.style.display = mode === 'tabbar' ? '' : 'none';
      deck.style.display = mode === 'deck' ? '' : 'none';
      ear.style.display = mode === 'edge' ? '' : 'none';
      drawer.style.display = mode === 'edge' ? '' : 'none';

      root.classList.toggle('dock-hidden', isHidden && !isCfgOpen);
      root.classList.toggle('open', isOpen || isCfgOpen);
      sheet.classList.toggle('open', mode === 'sheet' && isOpen);
      tabbarWrap.classList.toggle('dock-hidden', isHidden && !isCfgOpen);
      tabbarPop.classList.toggle('open', mode === 'tabbar' && isOpen && !!popGroupId);
      deck.classList.toggle('open', mode === 'deck' && isOpen);
      ear.classList.toggle('dock-hidden', isHidden && !isCfgOpen);
      ear.classList.toggle('open', mode === 'edge' && (isOpen || isCfgOpen));
      drawer.classList.toggle('open', mode === 'edge' && isOpen);
      scrim.classList.toggle('show', isOpen);

      tabbar.querySelectorAll('.dock-tb-btn.pop-open').forEach(function (btn) {
        if (!(mode === 'tabbar' && isOpen && btn.getAttribute('data-tb-g') === popGroupId)) {
          btn.classList.remove('pop-open');
        }
      });
    }

    function releasePointerGuard() {
      clearTimeout(pointerGuardTimer);
      pointerGuardTimer = null;
      isPointerInDock = false;
      if (deferredRender) {
        deferredRender = false;
        render();
      }
    }

    function openMenu() {
      var curGrp = findGroupByItem(current);
      activeCatId = curGrp.id;
      if (mode === 'tabbar') {
        popGroupId = curGrp.items ? curGrp.id : 'mission';
      }
      isOpen = true;
      render(true);
    }

    function closeMenu() {
      isOpen = false;
      popGroupId = null;
      syncVisibility();
    }

    function handleItemClick(e) {
      var tgt = e.target && e.target.nodeType === 3 ? e.target.parentElement : e.target;
      var b = tgt && tgt.closest ? tgt.closest('[data-close],[data-open-cfg],[data-auth-open],[data-auth-done],[data-ext-id],[data-i],[data-g],[data-tb-g],[data-deck-cat]') : null;
      if (!b) return;

      if (b.dataset.close) {
        closeMenu();
        return;
      }
      if (b.dataset.openCfg) {
        openConfigModal(b.dataset.openCfg);
        return;
      }
      if (b.dataset.authOpen) {
        openAuthLink();
        return;
      }
      if (b.dataset.authDone) {
        markAuthCompleted();
        return;
      }
      if (b.dataset.extId) {
        var extIt = customLinks.filter(function (x) { return x.id === b.dataset.extId; })[0];
        if (extIt) goExternal(extIt);
        return;
      }
      if (b.dataset.i) {
        var grp = findGroupByItem(b.dataset.i);
        var it = null;
        if (grp.items) grp.items.forEach(function (x) { if (x.id === b.dataset.i) it = x; });
        if (it) go(it);
        return;
      }
      if (b.dataset.g) {
        var g = GROUPS.filter(function (x) { return x.id === b.dataset.g; })[0];
        if (g && g.direct) go(g.direct);
        return;
      }
      if (b.dataset.tbG) {
        var tg = findGroupById(b.dataset.tbG);
        if (tg.direct) {
          go(tg.direct);
          return;
        }
        if (isOpen && popGroupId === tg.id) {
          closeMenu();
          return;
        }
        popGroupId = tg.id;
        isOpen = true;
        render(true);
        return;
      }
      if (b.dataset.deckCat) {
        var dg = findGroupById(b.dataset.deckCat);
        if (dg.direct) {
          go(dg.direct);
          return;
        }
        activeCatId = dg.id;
        render(true);
      }
    }

    // 按壓選單按鈕期間暫緩背景重繪，確保第一下點擊完整觸發不被吃掉
    [sheet, tabbarWrap, deck, drawer].forEach(function (panel) {
      panel.addEventListener('pointerdown', function () {
        isPointerInDock = true;
        clearTimeout(pointerGuardTimer);
        pointerGuardTimer = setTimeout(releasePointerGuard, 1500);
      }, true);
    });
    document.addEventListener('pointerup', function () {
      if (!isPointerInDock) return;
      clearTimeout(pointerGuardTimer);
      pointerGuardTimer = setTimeout(releasePointerGuard, 80);
    }, true);
    document.addEventListener('pointercancel', releasePointerGuard, true);

    // 綁定四種導覽模式的開關與項目點擊事件
    fab.addEventListener('click', openMenu);
    ear.addEventListener('click', openMenu);
    scrim.addEventListener('click', closeMenu);
    sheet.addEventListener('click', handleItemClick);
    tabbarWrap.addEventListener('click', handleItemClick);
    deck.addEventListener('click', handleItemClick);
    drawer.addEventListener('click', handleItemClick);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (isCfgOpen) closeConfigModal();
        else if (isOpen) closeMenu();
      }
    });

    // 設定彈窗內互動事件
    cfgBackdrop.addEventListener('click', function (e) {
      if (e.target === cfgBackdrop) {
        closeConfigModal();
        return;
      }
      var btn = e.target.closest ? e.target.closest('[data-cfg-close],[data-cfg-sync],[data-auth-open],[data-auth-done],[data-cfg-tab],[data-cfg-mode],[data-cfg-side],[data-ico-mode],[data-pick-emoji],[data-cfg-edit],[data-cfg-del],[data-cfg-cancel],[data-cfg-reset],[data-bi-reset]') : null;
      if (!btn) return;

      if (btn.dataset.cfgClose) {
        closeConfigModal();
        return;
      }
      if (btn.dataset.cfgSync) {
        pullDockFromCloud(true);
        return;
      }
      if (btn.dataset.authOpen) {
        openAuthLink();
        return;
      }
      if (btn.dataset.authDone) {
        markAuthCompleted();
        return;
      }
      if (btn.dataset.cfgTab) {
        setCfgTab(btn.dataset.cfgTab);
        return;
      }
      if (btn.dataset.cfgMode) {
        savePrefs(btn.dataset.cfgMode, side);
        renderStylePicker();
        render();
        var picked = MODE_OPTIONS.filter(function (x) { return x.id === mode; })[0];
        if (picked) showToast('✨ 已切換為「' + picked.name + '」');
        return;
      }
      if (btn.dataset.cfgSide) {
        savePrefs(mode, btn.dataset.cfgSide);
        renderStylePicker();
        render();
        showToast(side === 'right' ? '👉 已移至右側' : '👈 已移至左側');
        return;
      }
      if (btn.dataset.icoMode) {
        setCfgIconMode(btn.dataset.icoMode);
        return;
      }
      if (btn.dataset.biReset) {
        var biId = btn.dataset.biReset;
        if (builtinIcons[biId]) {
          var nextMap = Object.assign({}, builtinIcons);
          delete nextMap[biId];
          saveBuiltinIcons(nextMap);
          renderBuiltinIconEditor();
          render();
          showToast('↺ 已還原該按鈕預設圖示');
        }
        return;
      }
      if (btn.dataset.pickEmoji) {
        cfgIcoInput.value = btn.dataset.pickEmoji;
        renderCfgEmojis();
        updateCfgIconPreview();
        return;
      }
      if (btn.dataset.cfgCancel) {
        resetCfgForm();
        renderCfgList();
        return;
      }
      if (btn.dataset.cfgEdit) {
        var target = customLinks.filter(function (x) { return x.id === btn.dataset.cfgEdit; })[0];
        if (!target) return;
        editingLinkId = target.id;
        cfgFormTitleEl.textContent = '✏️ 編輯按鈕：' + target.name;
        cfgSubmitBtn.textContent = '💾 儲存修改';
        cfgCancelBtn.style.display = '';
        cfgNameInput.value = target.name;
        cfgUrlInput.value = target.url;
        cfgNewTabInput.checked = target.newTab !== false;
        if (target.icon === 'auto') {
          cfgIcoInput.value = '🔗';
          cfgIcoUrlInput.value = '';
          setCfgIconMode('auto');
        } else if (isImageIconVal(target.icon)) {
          cfgIcoInput.value = '🔗';
          cfgIcoUrlInput.value = target.icon;
          setCfgIconMode('url');
        } else {
          cfgIcoInput.value = target.icon;
          cfgIcoUrlInput.value = '';
          setCfgIconMode('emoji');
        }
        showCfgErr('');
        renderCfgEmojis();
        renderCfgList();
        cfgNameInput.focus();
        return;
      }
      if (btn.dataset.cfgDel) {
        var delId = btn.dataset.cfgDel;
        var removed = customLinks.filter(function (x) { return x.id === delId; })[0];
        saveCustomLinks(customLinks.filter(function (x) { return x.id !== delId; }));
        if (editingLinkId === delId) resetCfgForm();
        renderCfgList();
        render();
        if (removed) showToast('🗑️ 已移除「' + removed.name + '」');
        return;
      }
      if (btn.dataset.cfgReset) {
        if (!resetArmed) {
          resetArmed = true;
          cfgResetBtn.classList.add('armed');
          cfgResetBtn.textContent = '再點一次確認還原';
          clearTimeout(resetArmTimer);
          resetArmTimer = setTimeout(syncCfgResetLabel, 3500);
          return;
        }
        syncCfgResetLabel();
        if (cfgTab === 'style') {
          savePrefs('edge', 'left');
          renderStylePicker();
          render();
          showToast('↺ 已還原預設「側邊可愛小耳朵（左側）」');
        } else if (cfgTab === 'builtin') {
          saveBuiltinIcons({});
          renderBuiltinIconEditor();
          render();
          showToast('↺ 已還原全部內建按鈕圖示');
        } else {
          saveCustomLinks(cloneDefaultLinks());
          resetCfgForm();
          renderCfgList();
          render();
          showToast('↺ 已還原預設 2 個連結入口');
        }
      }
    });

    cfgIcoInput.addEventListener('input', function () {
      renderCfgEmojis();
      updateCfgIconPreview();
    });
    cfgIcoUrlInput.addEventListener('input', updateCfgIconPreview);
    cfgUrlInput.addEventListener('input', function () {
      if (cfgIconMode === 'auto') updateCfgIconPreview();
    });

    // API 授權提醒設定變更即時儲存並同步
    if (cfgAuthEnableInput) {
      cfgAuthEnableInput.addEventListener('change', function () {
        saveAuthMeta(Object.assign({}, authMeta, { enabled: !!cfgAuthEnableInput.checked }));
        renderStylePicker();
        render();
      });
    }
    if (cfgAuthDaysSelect) {
      cfgAuthDaysSelect.addEventListener('change', function () {
        saveAuthMeta(Object.assign({}, authMeta, { remindDays: Number(cfgAuthDaysSelect.value) || 7 }));
        renderStylePicker();
        render();
      });
    }
    if (cfgAuthUrlInput) {
      cfgAuthUrlInput.addEventListener('change', function () {
        var raw = String(cfgAuthUrlInput.value || '').trim();
        var clean = raw ? normalizeUrl(raw) : '';
        if (raw && !clean) {
          showToast('授權網址格式不正確，需為 https:// 開頭');
          return;
        }
        saveAuthMeta(Object.assign({}, authMeta, { url: clean }));
        renderStylePicker();
        render();
        showToast(clean ? '✅ 已儲存自訂授權連結' : '✅ 已恢復預設 GAS 授權連結');
      });
    }

    // 即時更新內建按鈕圖示
    cfgBuiltinListEl.addEventListener('input', function (e) {
      var inp = e.target;
      if (!inp || !inp.dataset || !inp.dataset.biInput) return;
      var itemId = inp.dataset.biInput;
      var raw = String(inp.value || '').trim();
      var nextMap = Object.assign({}, builtinIcons);
      if (!raw) {
        delete nextMap[itemId];
      } else if (!/^(javascript|data|vbscript):/i.test(raw)) {
        nextMap[itemId] = isImageIconVal(raw) ? (normalizeUrl(raw) || raw) : raw.slice(0, 12);
      }
      saveBuiltinIcons(nextMap);
      var grp = findGroupByItem(itemId);
      var origItem = grp.direct && grp.direct.id === itemId
        ? grp.direct
        : (grp.items || []).filter(function (x) { return x.id === itemId; })[0];
      var previewEl = cfgBuiltinListEl.querySelector('[data-bi-preview="' + itemId + '"]');
      if (previewEl && origItem) {
        previewEl.innerHTML = renderIconMarkup(nextMap[itemId] || origItem.icon, origItem.icon);
      }
      render();
    });

    cfgFormEl.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = String(cfgNameInput.value || '').trim().slice(0, 14);
      var url = normalizeUrl(cfgUrlInput.value);
      var icon = '🔗';
      if (cfgIconMode === 'auto') {
        icon = 'auto';
      } else if (cfgIconMode === 'url') {
        icon = normalizeUrl(cfgIcoUrlInput.value);
        if (!icon) { showCfgErr('請貼上有效的圖片網址（例如 https://...）'); return; }
      } else {
        icon = String(cfgIcoInput.value || '').trim().slice(0, 12) || '🔗';
      }
      var newTab = !!cfgNewTabInput.checked;

      if (!name) { showCfgErr('請輸入按鈕名稱'); return; }
      if (!url) { showCfgErr('請輸入有效的網址（例如 https://...）'); return; }
      showCfgErr('');

      if (editingLinkId) {
        saveCustomLinks(customLinks.map(function (it) {
          return it.id === editingLinkId ? { id: it.id, icon: icon, name: name, url: url, newTab: newTab } : it;
        }));
        showToast('✅ 已更新「' + name + '」');
      } else {
        saveCustomLinks(customLinks.concat([{
          id: 'ext_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
          icon: icon,
          name: name,
          url: url,
          newTab: newTab
        }]));
        showToast('✨ 已新增「' + name + '」入口');
      }
      resetCfgForm();
      renderCfgList();
      render();
    });

    /* ---------- 渲染 ---------- */
    function render(force) {
      if (isPointerInDock && !force) {
        deferredRender = true;
        return;
      }
      deferredRender = false;
      lastRenderedTheme = getActiveTheme();

      var activeGrp = findGroupByItem(current);
      var curItem = activeGrp.direct || activeGrp.items[0];
      if (activeGrp.items) activeGrp.items.forEach(function (it) { if (it.id === current) curItem = it; });

      var activeColor = pick(activeGrp);
      var linksColor = pick(LINKS_META);
      var curTitle = (activeGrp.items && curItem.name !== activeGrp.name)
        ? activeGrp.name + ' · ' + curItem.name
        : curItem.name;

      syncVisibility();

      [root, sheet, tabbarWrap, deck, ear, drawer, cfgBackdrop].forEach(function (node) {
        node.style.setProperty('--c', activeColor);
      });
      fabIco.innerHTML = '<span class="dock-ico" style="width:32px;height:32px">' + activeGrp.svg + '</span>';
      earIco.innerHTML = activeGrp.svg;

      var authState = getAuthState();
      var authCardHtml = buildAuthCardHtml();
      [fabAuthBadge, earAuthBadge].forEach(function (badgeEl) {
        badgeEl.classList.toggle('show', !!authState.badge);
        badgeEl.classList.toggle('warn', authState.level === 'warn');
      });

      // 1) 渲染底部大宮格抽屜 (sheet)
      sheet.querySelector('.dock-sheet-cur .dock-ico').innerHTML = activeGrp.svg;
      sheet.querySelector('.dock-sheet-title').textContent = curTitle;
      var sheetCustomSec = '<div class="dock-sec" style="--c:' + linksColor + '">' +
        '<div class="dock-sec-row">' +
          '<div class="dock-sec-head"><span class="dock-ico">' + LINKS_META.svg + '</span><span>常用連結</span></div>' +
          '<button type="button" class="dock-manage-pill" data-open-cfg="links">⚙️ 自訂</button>' +
        '</div>' +
        (customLinks.length
          ? '<div class="dock-grid' + (customLinks.length <= 2 ? ' cols-2' : '') + '">' + customLinks.map(function (it) {
              return '<button type="button" class="dock-tile" style="--c:' + linksColor + '" data-ext-id="' + esc(it.id) + '">' +
                '<span class="dock-tile-ico">' + renderIconMarkup(it.icon, '🔗', it.url, 'lg') + '</span><span class="dock-tile-name">' + esc(it.name) + ' ↗</span></button>';
            }).join('') + '</div>'
          : '<div class="dock-empty-links">尚未新增自訂連結，點右側「⚙️ 自訂」加入</div>') +
      '</div>';

      sheet.querySelector('.dock-sheet-body').innerHTML = (authState.badge ? authCardHtml : '') + GROUPS.map(function (g) {
        var c = pick(g);
        if (g.direct) {
          var isCurDirect = g.direct.id === current;
          var directIcoHtml = builtinIcons[g.direct.id]
            ? '<span class="dock-custom-direct-ico">' + renderIconMarkup(builtinIcons[g.direct.id], g.direct.icon, '', 'xl') + '</span>'
            : '<span class="dock-ico">' + g.svg + '</span>';
          return '<button type="button" class="dock-direct-btn' + (isCurDirect ? ' cur' : '') + '" style="--c:' + c + '" data-g="' + g.id + '">' +
            directIcoHtml +
            '<span class="dock-direct-name">' + g.direct.name + '</span>' +
            '<span class="dock-direct-arrow">' + (isCurDirect ? '目前頁面' : '前往 ›') + '</span></button>';
        }
        var tiles = g.items.map(function (it) {
          return '<button type="button" class="dock-tile' + (it.id === current ? ' cur' : '') + '" style="--c:' + c + '" data-i="' + it.id + '">' +
            '<span class="dock-tile-ico">' + renderIconMarkup(getBuiltinIconVal(it), it.icon, '', 'lg') + '</span><span class="dock-tile-name">' + it.name + '</span></button>';
        }).join('');
        return '<div class="dock-sec" style="--c:' + c + '"><div class="dock-sec-head"><span class="dock-ico">' + g.svg + '</span><span>' + g.name + '</span></div><div class="dock-grid">' + tiles + '</div></div>';
      }).join('') + sheetCustomSec + (!authState.badge ? authCardHtml : '');

      // 2) 渲染底部常駐懸浮列 (tabbar)
      var allTabGroups = getAllTabGroups();
      tabbar.innerHTML = allTabGroups.map(function (g) {
        var c = pick(g);
        var isOn = g.id === activeGrp.id;
        var isPop = mode === 'tabbar' && isOpen && popGroupId === g.id;
        var tbBadge = (g.id === 'links' && authState.badge)
          ? '<span class="dock-auth-badge show' + (authState.level === 'warn' ? ' warn' : '') + '">🔑</span>'
          : '';
        return '<button type="button" class="dock-tb-btn' + (isOn ? ' on' : '') + (isPop ? ' pop-open' : '') + '" style="--c:' + c + '" data-tb-g="' + g.id + '">' +
          tbBadge + '<span class="dock-ico">' + g.svg + '</span><span class="dock-tb-name">' + g.name + '</span></button>';
      }).join('');

      if (popGroupId) {
        var pg = findGroupById(popGroupId);
        var pc = pick(pg);
        if (pg && pg.isCustom) {
          tabbarPop.style.setProperty('--c', pc);
          tabbarPop.innerHTML = '<div class="dock-pop-head"><span>✨ 常用連結</span><div class="dock-head-actions"><button type="button" class="dock-manage-pill" data-open-cfg="style">🧭 換樣式</button><button type="button" class="dock-manage-pill" data-open-cfg="links">⚙️ 自訂</button></div></div>' +
            (customLinks.length
              ? '<div class="dock-grid' + (customLinks.length <= 2 ? ' cols-2' : '') + '">' + customLinks.map(function (it) {
                  return '<button type="button" class="dock-tile" style="--c:' + pc + ';min-height:50px;" data-ext-id="' + esc(it.id) + '">' +
                    '<span class="dock-tile-ico">' + renderIconMarkup(it.icon, '🔗', it.url, 'lg') + '</span><span class="dock-tile-name">' + esc(it.name) + ' ↗</span></button>';
                }).join('') + '</div>'
              : '<div class="dock-empty-links">尚未新增自訂連結，點上方「⚙️ 自訂」加入</div>') +
            '<div style="margin-top:6px;">' + authCardHtml + '</div>';
        } else if (pg && pg.items) {
          tabbarPop.style.setProperty('--c', pc);
          tabbarPop.innerHTML = (authState.badge ? '<div style="margin-bottom:6px;">' + authCardHtml + '</div>' : '') +
            '<div class="dock-pop-head"><span>選擇「' + pg.name + '」功能</span><button type="button" class="dock-manage-pill" data-open-cfg="style">⚙️ 設定</button></div>' +
            '<div class="dock-grid">' + pg.items.map(function (it) {
              return '<button type="button" class="dock-tile' + (it.id === current ? ' cur' : '') + '" style="--c:' + pc + ';min-height:50px;" data-i="' + it.id + '">' +
                '<span class="dock-tile-ico">' + renderIconMarkup(getBuiltinIconVal(it), it.icon, '', 'lg') + '</span><span class="dock-tile-name">' + it.name + '</span></button>';
            }).join('') + '</div>';
        }
      }

      // 3) 渲染低重心雙排拇指卡 (deck)
      var deckGrp = findGroupById(activeCatId);
      if (deckGrp.direct) deckGrp = GROUPS[0];
      var dc = pick(deckGrp);
      if (deckGrp.isCustom) {
        deckTop.innerHTML = '<div class="dock-sec-row" style="--c:' + dc + ';margin-bottom:7px;">' +
          '<div class="dock-sec-head"><span class="dock-ico">' + deckGrp.svg + '</span><span>常用連結</span></div>' +
          '<div class="dock-head-actions"><button type="button" class="dock-manage-pill" data-open-cfg="style">🧭 換樣式</button><button type="button" class="dock-manage-pill" data-open-cfg="links">⚙️ 自訂</button></div></div>' +
          (customLinks.length
            ? '<div class="dock-grid' + (customLinks.length <= 2 ? ' cols-2' : '') + '">' + customLinks.map(function (it) {
                return '<button type="button" class="dock-tile" style="--c:' + dc + '" data-ext-id="' + esc(it.id) + '">' +
                  '<span class="dock-tile-ico">' + renderIconMarkup(it.icon, '🔗', it.url, 'lg') + '</span><span class="dock-tile-name">' + esc(it.name) + ' ↗</span></button>';
              }).join('') + '</div>'
            : '<div class="dock-empty-links">尚未新增自訂連結，點「⚙️ 自訂」新增</div>') +
          '<div style="margin-top:8px;">' + authCardHtml + '</div>';
      } else {
        deckTop.innerHTML = (authState.badge ? '<div style="margin-bottom:8px;">' + authCardHtml + '</div>' : '') +
          '<div class="dock-sec-row" style="--c:' + dc + ';margin-bottom:7px;">' +
          '<div class="dock-sec-head"><span class="dock-ico">' + deckGrp.svg + '</span><span>' + deckGrp.name + '</span></div>' +
          '<button type="button" class="dock-manage-pill" data-open-cfg="style">⚙️ 設定</button></div>' +
          '<div class="dock-grid">' + deckGrp.items.map(function (it) {
            return '<button type="button" class="dock-tile' + (it.id === current ? ' cur' : '') + '" style="--c:' + dc + '" data-i="' + it.id + '">' +
              '<span class="dock-tile-ico">' + renderIconMarkup(getBuiltinIconVal(it), it.icon, '', 'lg') + '</span><span class="dock-tile-name">' + it.name + '</span></button>';
          }).join('') + '</div>';
      }
      deckCats.innerHTML = allTabGroups.map(function (g) {
        var gc = pick(g);
        var isOn = g.id === deckGrp.id;
        return '<button type="button" class="dock-deck-cat' + (isOn ? ' on' : '') + '" style="--c:' + gc + '" data-deck-cat="' + g.id + '">' +
          '<span class="dock-ico">' + g.svg + '</span><span class="dock-deck-cat-name">' + g.name + '</span></button>';
      }).join('');

      // 4) 渲染側邊霓虹全息毛玻璃側滑抽屜 (edge)
      drawer.querySelector('.dock-sheet-cur .dock-ico').innerHTML = activeGrp.svg;
      drawer.querySelector('.dock-sheet-title').textContent = curTitle;
      var drawerCustomSec = '<div class="dock-drawer-sec" style="--c:' + linksColor + '">' +
        '<div class="dock-sec-row">' +
          '<div class="dock-drawer-sec-head"><span class="dock-drawer-sec-ico"><span class="dock-ico">' + LINKS_META.svg + '</span></span><span>常用連結</span></div>' +
          '<button type="button" class="dock-manage-pill" data-open-cfg="links">⚙️ 自訂</button>' +
        '</div>' +
        (customLinks.length
          ? '<div class="dock-drawer-grid cols-2">' + customLinks.map(function (it) {
              return '<button type="button" class="dock-drawer-item ext" style="--c:' + linksColor + '" data-ext-id="' + esc(it.id) + '">' +
                '<span class="dock-drawer-item-ico">' + renderIconMarkup(it.icon, '🔗', it.url) + '</span>' +
                '<span class="dock-drawer-item-name">' + esc(it.name) + '</span>' +
                '<span class="dock-ext-arrow">↗</span>' +
              '</button>';
            }).join('') + '</div>'
          : '<div class="dock-empty-links">尚未新增自訂連結，點「⚙️ 自訂」新增</div>') +
      '</div>';

      drawer.querySelector('.dock-sheet-body').innerHTML = (authState.badge ? authCardHtml : '') + GROUPS.map(function (g) {
        var c = pick(g);
        if (g.direct) {
          var isCurD = g.direct.id === current;
          var drawerDirectIcoHtml = builtinIcons[g.direct.id]
            ? '<span class="dock-custom-direct-ico">' + renderIconMarkup(builtinIcons[g.direct.id], g.direct.icon, '', 'xl') + '</span>'
            : '<span class="dock-ico">' + g.svg + '</span>';
          return '<button type="button" class="dock-drawer-direct' + (isCurD ? ' cur' : '') + '" style="--c:' + c + '" data-g="' + g.id + '">' +
            drawerDirectIcoHtml +
            '<span class="dock-direct-name">' + g.direct.name + '</span>' +
            '<span class="dock-direct-arrow">' + (isCurD ? '目前頁面' : '前往 ›') + '</span></button>';
        }
        return '<div class="dock-drawer-sec" style="--c:' + c + '">' +
          '<div class="dock-drawer-sec-head"><span class="dock-drawer-sec-ico"><span class="dock-ico">' + g.svg + '</span></span><span>' + g.name + '</span></div>' +
          '<div class="dock-drawer-grid">' + g.items.map(function (it) {
            var isCurIt = it.id === current;
            return '<button type="button" class="dock-drawer-item' + (isCurIt ? ' cur' : '') + '" style="--c:' + c + '" data-i="' + it.id + '">' +
              '<span class="dock-drawer-item-ico">' + renderIconMarkup(getBuiltinIconVal(it), it.icon) + '</span>' +
              '<span class="dock-drawer-item-name">' + it.name + '</span>' +
              (isCurIt ? '<span class="dock-drawer-dot"></span>' : '') +
            '</button>';
          }).join('') + '</div></div>';
      }).join('') + drawerCustomSec + (!authState.badge ? authCardHtml : '');
    }

    // 僅在「真正會彈出文字鍵盤」的輸入元件聚焦時自動避讓（不含 <select>，且開啟設定彈窗時不隱藏）
    var TYPING = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=button]):not([type=submit]):not([type=reset]):not([type=color]):not([type=image]):not([readonly]):not([disabled]),textarea:not([readonly]):not([disabled]),[contenteditable="true"]';
    document.addEventListener('focusin', function (e) {
      if (isCfgOpen) return;
      if (e.target && e.target.matches && e.target.matches(TYPING)) {
        if (!isHidden || isOpen) {
          isHidden = true;
          closeMenu();
        }
      }
    });
    document.addEventListener('focusout', function () {
      if (!isHidden) return;
      setTimeout(function () {
        if (!isHidden) return;
        var a = document.activeElement;
        if (!a || !a.matches || !a.matches(TYPING)) {
          isHidden = false;
          syncVisibility();
        }
      }, 120);
    });

    // 監聽跨分頁變更（主題、導覽樣式、自訂連結、內建按鈕圖示、授權設定）即時同步
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(function () {
        if (getActiveTheme() !== lastRenderedTheme) render();
      }).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'class']
      });
    }
    window.addEventListener('storage', function (e) {
      if (e.key === 'matthewTheme_V38') {
        applySavedThemeIfNeeded();
        render();
      } else if (e.key === PREFS_KEY) {
        var nextPrefs = loadPrefs();
        mode = nextPrefs.mode;
        side = nextPrefs.side;
        if (isCfgOpen && cfgTab === 'style') renderStylePicker();
        render();
      } else if (e.key === CUSTOM_LINKS_KEY) {
        customLinks = loadCustomLinks();
        if (isCfgOpen && cfgTab === 'links') renderCfgList();
        render();
      } else if (e.key === BUILTIN_ICONS_KEY) {
        builtinIcons = loadBuiltinIcons();
        if (isCfgOpen && cfgTab === 'builtin') renderBuiltinIconEditor();
        render();
      } else if (e.key === AUTH_META_KEY) {
        authMeta = loadAuthMeta();
        if (isCfgOpen && cfgTab === 'style') renderStylePicker();
        render();
      }
    });

    // 監聽 gas-client.js 廣播的即時連線／授權異常事件
    window.addEventListener('matthew-gas-status', function (e) {
      var detail = (e && e.detail) || {};
      if (detail.authNeeded && !gasAuthAlert) {
        gasAuthAlert = true;
        if (isCfgOpen && cfgTab === 'style') renderStylePicker();
        render();
      } else if (detail.ok && gasAuthAlert) {
        gasAuthAlert = false;
        if (isCfgOpen && cfgTab === 'style') renderStylePicker();
        render();
      }
    });

    // 手機切回 PWA 或重新開啟分頁時自動從雲端拉取最新自訂連結
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !isCfgOpen) pullDockFromCloud(false);
    });
    if (mq) {
      var onMq = function () { render(); };
      if (mq.addEventListener) mq.addEventListener('change', onMq);
      else if (mq.addListener) mq.addListener(onMq);
    }

    render();
    window.Dock = {
      ready: true,
      open: openMenu,
      close: closeMenu,
      openSettings: openConfigModal,
      setActive: function (id) { current = id; render(); },
      setMode: function (nextMode) { savePrefs(nextMode, side); closeMenu(); },
      setSide: function (nextSide) { savePrefs(mode, nextSide); render(); },
      getCloudConfig: function () { return buildCloudConfig(); },
      hasLocalCustomData: hasLocalCustomData,
      applyCloudConfig: function (cfg) {
        var applied = applyCloudConfig(cfg, false);
        updateSyncHintUI('☁️ 已與雲端同步');
        return applied;
      },
      syncCloud: function () { pullDockFromCloud(true); },
      syncTheme: render,
      hide: function () { isHidden = true; closeMenu(); },
      show: function () { isHidden = false; syncVisibility(); }
    };

    // 子頁面載入時於背景向雲端核對最新自訂連結（任務首頁由 index.html 既有 getAppData 一併帶回）
    if (!IS_INDEX) {
      pullDockFromCloud(false);
    }
  }

  if (document.body) initDock();
  else document.addEventListener('DOMContentLoaded', initDock);
})();
