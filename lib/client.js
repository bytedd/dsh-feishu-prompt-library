/**
 * Feishu Prompt Library — production browser plugin.
 *
 * Generated from src/client/* via `npm run build:client`.
 * Edit files under src/client/ instead of modifying this bundle directly.
 */
window.__ModuleLoader__.load({
  id: 'dsh-feishu-prompt-library',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    var React = require('react')
    var h = React.createElement
    var useEffect = React.useEffect
    var useMemo = React.useMemo
    var useRef = React.useRef
    var useState = React.useState

    var NS = 'promptVaultPro'
    var PANEL_ID = 'feishu-prompt-library'
    var API = '/feishu-prompt-library/api'
    var CLIENT_REQUEST_HEADER = 'x-feishu-prompt-library-client'
    var INSTALL_COMMAND = 'npm install -g @larksuite/cli'
    var SORT_OPTIONS = [
      { value: 'updated', label: '最近更新' },
      { value: 'title', label: '标题排序' },
    ]

    var CSS = `
      .pv-pro {
        --paper: var(--dsw-specific-sidebar-fill, #e8eaec);
        --paper-deep: var(--dsw-alias-interactive-bg-hover-solid, #dfe4e7);
        --card: var(--dsw-alias-bg-layer-2, #fafbfc);
        --ink: var(--dsw-alias-label-primary, #20262b);
        --muted: var(--dsw-alias-label-secondary, #68727a);
        --faint: var(--dsw-alias-label-tertiary, #929ba3);
        --line: var(--dsw-alias-border-l3, #d2d7dc);
        --line-strong: var(--dsw-alias-border-l4, #bcc4ca);
        --accent: #226b57;
        --accent-deep: #174e40;
        --accent-soft: #dfeae4;
        --accent-pale: #edf3ef;
        --danger: #9d4c43;
        --danger-soft: #f3e5e1;
        --shadow: 0 18px 45px rgba(38, 45, 52, .12);
        --font: "Avenir Next", "SF Pro Text", "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
        --serif: "Iowan Old Style", "Songti SC", "STSong", "Noto Serif CJK SC", serif;
        --pv-font-2xs: max(11px, .6875rem);
        --pv-font-xs: max(12px, .75rem);
        --pv-font-sm: max(13px, .8125rem);
        --pv-font-md: max(14px, .875rem);
        --pv-font-lg: max(15px, .9375rem);
        --pv-control-sm: 2rem;
        --pv-control-md: 2.375rem;
        --pv-control-lg: 2.625rem;
        --pv-control-xl: 2.5rem;
        position: relative;
        display: flex;
        flex-direction: column;
        container-name: prompt-library;
        container-type: inline-size;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        overflow: hidden;
        color: var(--ink);
        background:
          linear-gradient(
            to bottom,
            var(--dsw-specific-sidebar-wash-top, rgba(122, 155, 240, .1)),
            var(--dsw-specific-sidebar-wash-top-clear, rgba(122, 155, 240, 0)) 35%,
            var(--dsw-specific-sidebar-wash-bottom-clear, rgba(143, 137, 184, 0)) 68%,
            var(--dsw-specific-sidebar-wash-bottom, rgba(143, 137, 184, .09))
          ),
          var(--dsw-specific-sidebar-tint, var(--paper));
        font-family: var(--font);
        font-size: var(--pv-font-sm);
        line-height: 1.5;
        text-size-adjust: 100%;
        -webkit-font-smoothing: antialiased;
      }
      .pv-pro *, .pv-pro *::before, .pv-pro *::after { box-sizing: border-box; }
      .pv-pro button, .pv-pro input, .pv-pro textarea { color: inherit; font: inherit; }
      .pv-pro button { cursor: pointer; }
      .pv-pro button:disabled { cursor: default; opacity: .48; }
      .pv-pro svg { display: block; flex: 0 0 auto; }
      .pv-pro :focus-visible { outline: 0; }
      .pv-pro .sr-only {
        position: absolute !important;
        width: 1px !important;
        height: 1px !important;
        padding: 0 !important;
        margin: -1px !important;
        overflow: hidden !important;
        clip: rect(0, 0, 0, 0) !important;
        white-space: nowrap !important;
        border: 0 !important;
      }

      .pv-pro-topbar {
        display: grid;
        grid-template-columns: 232px minmax(0, 1fr) auto;
        align-items: center;
        min-height: max(72px, 4.5rem);
        flex: 0 0 auto;
        border-bottom: 1px solid var(--line);
        background: transparent;
      }
      .pv-pro-brand {
        display: flex;
        align-items: center;
        gap: 12px;
        height: 100%;
        padding: 0 22px;
        border-right: 1px solid var(--line);
      }
      .pv-pro-logo {
        position: relative;
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        flex: 0 0 auto;
        color: var(--card);
        border-radius: 11px;
        background: var(--ink);
        box-shadow: 0 5px 14px rgba(32, 39, 32, .16);
      }
      .pv-pro-logo::after {
        position: absolute;
        top: -2px;
        right: -2px;
        width: 8px;
        height: 8px;
        content: "";
        border: 2px solid var(--paper);
        border-radius: 50%;
        background: #80a992;
      }
      .pv-pro-brand-name {
        overflow: hidden;
        font-size: var(--pv-font-lg);
        font-weight: 700;
        letter-spacing: .02em;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pv-pro-brand-meta {
        margin-top: 1px;
        color: var(--muted);
        font-size: var(--pv-font-2xs);
        font-weight: 700;
        letter-spacing: .12em;
        white-space: nowrap;
        text-transform: uppercase;
      }
      .pv-pro-topmain {
        display: flex;
        align-items: center;
        min-width: 0;
        padding: 0 clamp(18px, 4cqi, 32px);
      }
      .pv-pro-search {
        display: flex;
        align-items: center;
        gap: 9px;
        width: min(520px, 72%);
        min-height: max(40px, var(--pv-control-xl));
        padding: 0 12px;
        color: var(--muted);
        border: 1px solid transparent;
        border-radius: 12px;
        background: var(--paper-deep);
        transition: border-color .16s ease, background .16s ease, box-shadow .16s ease;
      }
      .pv-pro-search:focus-within {
        border-color: #b8c9bf;
        background: var(--card);
        box-shadow: 0 0 0 3px rgba(34, 107, 87, .08);
      }
      .pv-pro-search input {
        width: 100%;
        min-width: 0;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: var(--pv-font-sm);
      }
      .pv-pro-search input::placeholder { color: var(--faint); }
      .pv-pro-shortcut {
        display: inline-flex;
        align-items: center;
        min-height: 22px;
        padding: 0 7px;
        color: var(--muted);
        border: 1px solid var(--line);
        border-radius: 6px;
        background: rgba(255, 255, 255, .45);
        font-size: var(--pv-font-2xs);
        white-space: nowrap;
      }
      .pv-pro-topactions {
        display: flex;
        align-items: center;
        gap: 7px;
        padding: 0 clamp(18px, 4cqi, 32px) 0 8px;
      }
      .pv-pro-topactions .sync-now > svg { width: 18px; height: 18px; }
      .pv-pro-iconbtn {
        display: inline-grid;
        place-items: center;
        width: 38px;
        height: 38px;
        padding: 0;
        color: var(--muted);
        border: 0;
        border-radius: 11px;
        background: transparent;
        transition: color .16s ease, background .16s ease;
      }
      .pv-pro-iconbtn:hover { color: var(--ink); background: var(--paper-deep); }
      .pv-pro-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        min-height: max(36px, 2.25rem);
        padding: 0 14px;
        border-radius: 10px;
        font-size: var(--pv-font-xs);
        font-weight: 700;
        white-space: nowrap;
        transition: transform .15s ease, background .15s ease, border-color .15s ease;
      }
      .pv-pro-btn.secondary {
        color: var(--ink);
        border: 1px solid var(--line);
        background: var(--card);
      }
      .pv-pro-btn.secondary:hover { border-color: var(--line-strong); background: #fff; }
      .pv-pro-btn.primary {
        color: #f8fbf9;
        border: 1px solid var(--accent);
        background: var(--accent);
        box-shadow: 0 6px 16px rgba(34, 107, 87, .17);
      }
      .pv-pro-btn.primary:hover { background: var(--accent-deep); transform: translateY(-1px); }
      .pv-pro-btn.danger { color: #fff; border: 1px solid var(--danger); background: var(--danger); }
      .pv-pro-btn.text { color: var(--accent); border: 1px solid transparent; background: transparent; }
      .pv-pro-btn.text:hover { background: var(--accent-pale); }

      .pv-pro-banner {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 9px;
        min-height: 42px;
        flex: 0 0 auto;
        padding: 7px 22px;
        color: #4c584f;
        border-bottom: 1px solid #d8e3dc;
        background: #eaf1ed;
        font-size: var(--pv-font-xs);
      }
      .pv-pro-banner.error { color: #6f352f; border-color: #e7cbc5; background: var(--danger-soft); }
      .pv-pro-banner .grow { flex: 1; min-width: min(160px, 100%); }
      .pv-pro-banner code {
        max-width: 100%;
        padding: 3px 7px;
        overflow: hidden;
        border: 1px solid rgba(34, 107, 87, .12);
        border-radius: 6px;
        background: rgba(255, 255, 255, .55);
        font-family: ui-monospace, "SFMono-Regular", Consolas, monospace;
        font-size: var(--pv-font-xs);
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pv-pro-banner .pv-pro-btn { min-height: 29px; padding: 4px 10px; font-size: var(--pv-font-xs); }
      .pv-pro-banner .pv-pro-banner-close {
        display: grid;
        place-items: center;
        width: 29px;
        height: 29px;
        flex: 0 0 auto;
        padding: 0;
        color: inherit;
        border: 1px solid transparent;
        border-radius: 8px;
        background: transparent;
        opacity: .72;
      }
      .pv-pro-banner .pv-pro-banner-close:hover {
        border-color: rgba(111, 53, 47, .16);
        background: rgba(255, 255, 255, .42);
        opacity: 1;
      }

      .pv-pro-workspace {
        display: grid;
        grid-template-columns: 232px minmax(0, 1fr);
        flex: 1;
        min-height: 0;
      }
      .pv-pro-sidebar {
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
        padding: 18px 16px 16px;
        border-right: 1px solid var(--line);
        background: transparent;
      }
      .pv-pro-sidebar > :not(.pv-pro-catlist):not(.pv-pro-sidebar-gap),
      .pv-pro-railbody > :not(.pv-pro-catlist) { flex-shrink: 0; }
      .pv-pro-overview-split {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px;
      }
      .pv-pro-notenavcount { color: var(--faint); font-size: var(--pv-font-2xs); font-variant-numeric: tabular-nums; }
      .pv-pro-notenavempty { margin: 8px 10px 0; color: var(--faint); font-size: var(--pv-font-2xs); line-height: 1.6; }
      .pv-pro-notetagsection { margin-top: 10px; }
      .pv-pro-notetaglabel { margin: 8px 0 8px; }
      .pv-pro-noterailtags { display: flex; flex-wrap: wrap; gap: 5px; padding: 0 8px 4px; }
      .pv-pro-eyebrow {
        margin: 0;
        color: var(--faint);
        font-size: var(--pv-font-xs);
        font-weight: 750;
        letter-spacing: .15em;
        text-transform: uppercase;
      }
      .pv-pro-sidebar .pv-pro-eyebrow { padding: 0 10px 11px; }
      .pv-pro-overview {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        width: 100%;
        min-width: 0;
        min-height: 58px;
        padding: 6px 4px;
        color: var(--ink);
        text-align: center;
        border: 1px solid transparent;
        border-radius: 13px;
        background: transparent;
        transition: color .16s ease, background .16s ease, border-color .16s ease, box-shadow .16s ease;
      }
      .pv-pro-overview > span:last-child { min-width: 0; }
      .pv-pro-overview:hover { border-color: #b7c9bd; background: var(--card); }
      .pv-pro-overview.active {
        color: var(--accent-deep);
        border-color: transparent;
        background: color-mix(in srgb, var(--accent) 9%, transparent);
        box-shadow: none;
        backdrop-filter: none;
      }
      .pv-pro-overview-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        color: var(--accent);
        border-radius: 10px;
        background: var(--accent-soft);
      }
      .pv-pro-overview.active .pv-pro-overview-icon {
        color: var(--accent-deep);
        background: color-mix(in srgb, var(--accent) 12%, transparent);
      }
      .pv-pro-overview:not(.active) { color: var(--muted); }
      .pv-pro-overview:not(.active) .pv-pro-overview-icon { color: var(--muted); background: var(--paper-deep); }
      .pv-pro-overview-title { display: block; overflow: hidden; font-size: var(--pv-font-sm); font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
      .pv-pro-sectionlabel {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 19px 0 7px;
        padding: 0 10px;
        color: var(--faint);
        font-size: var(--pv-font-xs);
        font-weight: 750;
        letter-spacing: .13em;
        text-transform: uppercase;
      }
      .pv-pro-sectionlabel::after { height: 1px; flex: 1; content: ""; background: var(--line); }
      .pv-pro-catlist {
        display: flex;
        flex: 1 1 auto;
        flex-direction: column;
        gap: 2px;
        min-height: 0;
        padding-right: 2px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-gutter: stable;
        scrollbar-width: thin;
      }
      .pv-pro-catrow { position: relative; display: flex; align-items: center; }
      .pv-pro-cat {
        position: relative;
        display: grid;
        grid-template-columns: var(--pv-cat-columns, 16px minmax(0, 1fr) auto);
        align-items: center;
        gap: 8px;
        min-width: 0;
        min-height: max(39px, 2.4375rem);
        flex: 1;
        padding: 5px 32px 5px 10px;
        color: #596159;
        text-align: left;
        border: 0;
        border-radius: 8px;
        background: transparent;
        font-size: var(--pv-cat-font-size, var(--pv-font-md));
      }
      .pv-pro-cat:hover { color: var(--ink); background: color-mix(in srgb, var(--card) 62%, transparent); }
      .pv-pro-cat.active { color: var(--accent-deep); background: var(--accent-soft); font-weight: 700; }
      .pv-pro-cat.active::before {
        position: absolute;
        top: 9px;
        bottom: 9px;
        left: -16px;
        width: 3px;
        content: "";
        border-radius: 0 4px 4px 0;
        background: var(--accent);
      }
      .pv-pro-cat-dot { border-style: solid; border-color: currentColor; border-radius: 50%; opacity: var(--pv-cat-dot-opacity, .45); }
      .pv-pro-cat.active .pv-pro-cat-dot { border-color: var(--accent); background: var(--accent); }
      .pv-pro-cat-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .pv-pro-dots {
        display: grid;
        place-items: center;
        width: 28px;
        height: 28px;
        padding: 0;
        color: var(--muted);
        border: 0;
        border-radius: 7px;
        background: transparent;
        font-size: var(--pv-font-lg);
        line-height: 1;
      }
      .pv-pro-catrow > .pv-pro-dots { position: absolute; right: 3px; opacity: .38; }
      .pv-pro-catrow:hover > .pv-pro-dots, .pv-pro-catrow.open > .pv-pro-dots { opacity: 1; background: color-mix(in srgb, var(--card) 70%, transparent); }
      .pv-pro-dots:hover { background: var(--paper-deep); }
      .pv-pro-railmenu {
        position: absolute;
        top: 35px;
        right: 2px;
        z-index: 40;
        min-width: 132px;
        padding: 5px;
        border: 1px solid var(--line);
        border-radius: 10px;
        background: var(--card);
        box-shadow: 0 12px 28px rgba(40, 46, 39, .14);
      }
      .pv-pro-railmenu button {
        display: flex;
        align-items: center;
        width: 100%;
        min-height: max(32px, var(--pv-control-sm));
        padding: 5px 10px;
        color: var(--ink);
        text-align: left;
        border: 0;
        border-radius: 6px;
        background: transparent;
        font-size: var(--pv-font-xs);
      }
      .pv-pro-railmenu button:hover { background: var(--paper-deep); }
      .pv-pro-railmenu button.danger { color: var(--danger); }
      .pv-pro-addcat {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-height: max(35px, 2.1875rem);
        margin-top: 7px;
        padding: 0 10px;
        color: var(--muted);
        border: 0;
        background: transparent;
        font-size: var(--pv-font-xs);
      }
      .pv-pro-addcat:hover { color: var(--accent); }
      .pv-pro-catinline {
        width: 100%;
        min-height: max(32px, var(--pv-control-sm));
        margin: 4px 0;
        padding: 4px 9px;
        border: 1px solid #9eb9a8;
        border-radius: 7px;
        outline: 0;
        background: var(--card);
        box-shadow: 0 0 0 3px rgba(34, 107, 87, .07);
        font-size: var(--pv-font-xs);
      }
      .pv-pro-sidebar-gap { flex: 0 0 16px; min-height: 16px; }
      .pv-pro-synccard {
        padding: 13px;
        border: 1px solid var(--line);
        border-radius: 13px;
        background: color-mix(in srgb, var(--card) 58%, transparent);
      }
      .pv-pro-syncsummary { display: grid; grid-template-columns: minmax(0, 1fr) max-content; align-items: center; column-gap: 10px; row-gap: 10px; }
      .pv-pro-synctime { justify-self: end; color: var(--muted); font-size: var(--pv-font-xs); font-weight: 650; line-height: 1.4; letter-spacing: 0; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .pv-pro-synctotal { justify-self: end; text-align: right; }
      .pv-pro-total-number { color: var(--muted); font-size: var(--pv-font-xs); font-weight: 650; line-height: 1.4; letter-spacing: 0; white-space: nowrap; font-variant-numeric: tabular-nums; }
      .pv-pro-syncrow { display: flex; align-items: center; gap: 8px; min-width: 0; font-size: var(--pv-font-xs); font-weight: 700; white-space: nowrap; }
      .pv-pro-synctext { overflow: hidden; text-overflow: ellipsis; }
      .pv-pro-syncdot { width: 7px; height: 7px; border-radius: 50%; background: #4d8d70; box-shadow: 0 0 0 4px rgba(77, 141, 112, .1); }
      .pv-pro-syncdot.warn { background: #b37c2f; box-shadow: 0 0 0 4px rgba(179, 124, 47, .1); }
      .pv-pro-syncdot.error { background: var(--danger); box-shadow: 0 0 0 4px rgba(157, 76, 67, .1); }
      .pv-pro-syncdot.idle { background: var(--faint); box-shadow: 0 0 0 4px rgba(150, 155, 147, .1); }
      .pv-pro-synclink { display: inline-flex; align-items: center; gap: 4px; color: var(--accent); font-size: var(--pv-font-2xs); font-weight: 700; text-decoration: none; }
      .pv-pro-syncactions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--line); }
      .pv-pro-syncaction {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        min-height: 29px;
        padding: 4px 6px;
        color: var(--muted);
        text-decoration: none;
        border: 1px solid transparent;
        border-radius: 7px;
        background: transparent;
        font-size: var(--pv-font-xs);
        font-weight: 650;
      }
      .pv-pro-syncaction:hover { color: var(--ink); border-color: var(--line); background: var(--paper-deep); }
      .pv-pro-synclog {
        display: flex;
        flex-direction: column;
        max-height: 224px;
        overflow: auto;
        background: transparent;
        scrollbar-width: thin;
        scrollbar-color: var(--line-strong) transparent;
      }
      .pv-pro-synclogrow {
        display: grid;
        grid-template-columns: 8px 78px 88px minmax(0, 1fr) auto;
        align-items: center;
        column-gap: 10px;
        padding: 8px 12px;
        border-bottom: 1px solid color-mix(in srgb, var(--line) 60%, transparent);
        background: transparent;
        font-size: var(--pv-font-2xs);
        transition: background .12s ease;
      }
      .pv-pro-synclogrow:last-child { border-bottom: 0; }
      .pv-pro-synclogrow:hover { background: color-mix(in srgb, var(--paper-deep) 55%, transparent); }
      .pv-pro-synclogrow.error { background: color-mix(in srgb, var(--danger) 6%, transparent); }
      .pv-pro-synclogdot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--line-strong);
      }
      .pv-pro-synclogdot.changed { background: #4d8d70; }
      .pv-pro-synclogdot.error { background: var(--danger); }
      .pv-pro-synclogtime { color: var(--faint); white-space: nowrap; font-variant-numeric: tabular-nums; }
      .pv-pro-synclogreason { color: var(--ink); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .pv-pro-synclogdetail { overflow: hidden; color: var(--muted); text-overflow: ellipsis; white-space: nowrap; }
      .pv-pro-synclogrow.changed .pv-pro-synclogdetail { color: var(--accent-deep); font-weight: 550; }
      .pv-pro-synclogrow.error .pv-pro-synclogdetail { color: var(--danger); font-weight: 550; }
      .pv-pro-synclogdur { color: var(--faint); font-size: 10px; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .pv-pro-sectionhead { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .pv-pro-snaprefresh { min-height: 28px; padding: 0 9px; font-size: var(--pv-font-2xs); font-weight: 650; }
      .pv-pro-snaplist { display: flex; flex-direction: column; gap: 8px; }
      .pv-pro-snaprow {
        display: grid;
        grid-template-columns: max-content max-content minmax(0, 1fr) auto;
        align-items: center;
        column-gap: 10px;
        padding: 9px 11px;
        border: 1px solid var(--line);
        border-radius: 10px;
        background: color-mix(in srgb, var(--paper) 45%, var(--card));
        font-size: var(--pv-font-2xs);
      }
      .pv-pro-snapbadge {
        display: inline-flex;
        align-items: center;
        padding: 2px 7px;
        border-radius: 6px;
        font-size: var(--pv-font-2xs);
        font-weight: 650;
        white-space: nowrap;
      }
      .pv-pro-snapbadge.local { color: var(--accent-deep); background: var(--accent-pale); }
      .pv-pro-snapbadge.remote { color: #7c5228; background: #faf0df; }
      body[data-ds-dark-theme] .pv-pro-snapbadge.remote { color: #efd3a7; background: #33281c; }
      .pv-pro-snaptime { color: var(--muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
      .pv-pro-snapcount { overflow: hidden; color: var(--ink); font-weight: 550; text-overflow: ellipsis; white-space: nowrap; }
      .pv-pro-snapbtn { min-height: 28px; padding: 0 10px; font-size: var(--pv-font-2xs); }

      .pv-pro-main { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; overflow: hidden; }
      .pv-pro-scroll {
        flex: 1;
        min-height: 0;
        padding: clamp(18px, 4cqi, 32px);
        padding-bottom: clamp(132px, 9rem, 180px);
        overflow: auto;
        scrollbar-width: thin;
        scrollbar-color: var(--line-strong) transparent;
      }
      .pv-pro-scroll::-webkit-scrollbar { width: 9px; }
      .pv-pro-scroll::-webkit-scrollbar-thumb { border: 3px solid transparent; border-radius: 9px; background: var(--line-strong); background-clip: padding-box; }
      .pv-pro-contenthead { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; margin-bottom: 26px; }
      .pv-pro-titlewrap { min-width: 0; max-width: 43.125rem; }
      .pv-pro-title {
        margin: 8px 0 7px;
        overflow: hidden;
        font-family: var(--serif);
        font-size: clamp(1.75rem, 3.2cqi, 2.5rem);
        font-weight: 560;
        letter-spacing: -.035em;
        line-height: 1.12;
        overflow-wrap: anywhere;
        text-wrap: balance;
      }
      .pv-pro-subtitle { margin: 0; color: var(--muted); font-size: var(--pv-font-xs); line-height: 1.7; }
      .pv-pro-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 255px), 1fr)); grid-auto-rows: 1fr; gap: 15px; align-items: stretch; }
      .pv-pro-card {
        position: relative;
        display: flex;
        flex-direction: column;
        min-height: 268px;
        padding: 19px 19px 13px;
        overflow: visible;
        border: 1px solid var(--line);
        border-radius: 16px;
        background: var(--card);
        box-shadow: 0 1px 0 color-mix(in srgb, var(--ink) 4%, transparent) inset;
        transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
      }
      .pv-pro-card::before {
        position: absolute;
        top: 0;
        right: 19px;
        left: 19px;
        height: 2px;
        content: "";
        background: var(--accent);
        opacity: 0;
        transform: scaleX(.2);
        transform-origin: left;
        transition: opacity .18s ease, transform .18s ease;
      }
      .pv-pro-card:hover { z-index: 3; border-color: var(--line-strong); box-shadow: 0 14px 34px rgba(26, 31, 36, .09); transform: translateY(-2px); }
      .pv-pro-card.open { z-index: 25; }
      .pv-pro-card:hover::before { opacity: .75; transform: scaleX(1); }
      .pv-pro-cardtop { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 18px; }
      .pv-pro-cardcat { display: flex; align-items: center; gap: 7px; min-width: 0; overflow: hidden; color: var(--accent); font-size: var(--pv-font-2xs); font-weight: 750; letter-spacing: .13em; text-overflow: ellipsis; text-transform: uppercase; white-space: nowrap; }
      .pv-pro-cardcat::before { width: 13px; height: 1px; flex: 0 0 auto; content: ""; background: currentColor; }
      .pv-pro-cardindex { color: var(--faint); font-family: var(--serif); font-size: var(--pv-font-xs); font-variant-numeric: tabular-nums; }
      .pv-pro-cardtitle { margin: 13px 0 9px; overflow-wrap: anywhere; font-family: var(--serif); font-size: 1.1875rem; font-weight: 620; letter-spacing: -.015em; line-height: 1.35; }
      .pv-pro-cardbody {
        display: -webkit-box;
        flex: 0 0 auto;
        max-height: calc(1.78em * 5);
        margin: 0;
        overflow: hidden;
        color: var(--muted);
        font-size: var(--pv-font-xs);
        letter-spacing: .005em;
        line-height: 1.78;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        tab-size: 2;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 5;
      }
      .pv-pro-tagrow { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; min-height: 22px; margin-top: auto; padding-top: 14px; }
      .pv-pro-tag { display: inline-flex; align-items: center; min-height: 22px; padding: 2px 7px; color: var(--muted); border: 1px solid var(--line); border-radius: 6px; background: var(--paper-deep); font-size: var(--pv-font-2xs); font-weight: 550; }
      .pv-pro-cardmeta { display: inline-flex; align-items: center; gap: 4px; margin-left: auto; color: var(--faint); font-size: var(--pv-font-2xs); white-space: nowrap; }
      .pv-pro-cardactions { display: flex; align-items: center; gap: 2px; margin-top: 9px; padding-top: 10px; border-top: 1px solid var(--line); }
      .pv-pro-cardaction {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        min-height: max(28px, 1.75rem);
        padding: 0 8px;
        color: var(--muted);
        border: 0;
        border-radius: 7px;
        background: transparent;
        font-size: var(--pv-font-xs);
        font-weight: 650;
      }
      .pv-pro-cardaction:hover { color: var(--ink); background: var(--paper-deep); }
      .pv-pro-cardaction.copy { margin-right: auto; color: var(--accent-deep); background: var(--accent-pale); }
      .pv-pro-cardaction.copy:hover { background: var(--accent-soft); }
      .pv-pro-cardaction.more { width: 30px; margin-left: auto; padding: 0; font-size: 1rem; }
      .pv-pro-cardmenu {
        position: absolute;
        right: 13px;
        bottom: 44px;
        z-index: 30;
        min-width: 142px;
        padding: 5px;
        border: 1px solid var(--line);
        border-radius: 10px;
        background: var(--card);
        box-shadow: 0 12px 30px rgba(40, 46, 39, .15);
      }
      .pv-pro-cardmenu button {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: max(33px, 2.0625rem);
        padding: 5px 9px;
        color: var(--ink);
        text-align: left;
        border: 0;
        border-radius: 6px;
        background: transparent;
        font-size: var(--pv-font-xs);
      }
      .pv-pro-cardmenu button:hover { background: var(--paper-deep); }
      .pv-pro-cardmenu button.danger { color: var(--danger); }
      .pv-pro-cardmenu button.danger:hover { background: var(--danger-soft); }
      .pv-pro-menudivider { height: 1px; margin: 4px 5px; background: var(--line); }
      .pv-pro-notecard.pinned {
        border-color: color-mix(in srgb, var(--accent) 32%, var(--line));
        background: linear-gradient(180deg, color-mix(in srgb, var(--accent-pale) 45%, var(--card)) 0%, var(--card) 68px);
      }
      .pv-pro-notemeta {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
        overflow: hidden;
      }
      .pv-pro-notepinbadge {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        flex: 0 0 auto;
        padding: 1px 6px;
        color: var(--accent-deep);
        border-radius: 5px;
        background: var(--accent-soft);
        font-size: var(--pv-font-2xs);
        font-weight: 700;
        line-height: 1.4;
      }
      .pv-pro-notecard .pv-pro-cardaction.more { margin-left: 0; }
      .pv-pro-cardaction.note-pin { width: 28px; padding: 0; }
      .pv-pro-cardaction.note-pin.active { color: var(--accent); background: var(--accent-pale); }
      .pv-pro-notetag {
        cursor: pointer;
        transition: border-color .14s ease, background .14s ease, color .14s ease;
      }
      .pv-pro-notetag:hover { border-color: var(--line-strong); color: var(--ink); }
      .pv-pro-notetag.active { color: var(--accent-deep); border-color: color-mix(in srgb, var(--accent) 40%, var(--line)); background: var(--accent-soft); }
      .pv-pro-notecapturepin { grid-column: 1 / -1; justify-self: start; white-space: nowrap; padding: 2px 2px 0; }

      .pv-pro-empty {
        display: grid;
        min-height: 320px;
        place-items: center;
        padding: 30px;
        color: var(--muted);
        text-align: center;
        border: 1px dashed var(--line-strong);
        border-radius: 16px;
        background: color-mix(in srgb, var(--card) 35%, transparent);
      }
      .pv-pro-empty strong { display: block; margin-bottom: 6px; color: var(--ink); font-family: var(--serif); font-size: 1.125rem; }

      .pv-pro-capture {
        position: absolute;
        right: clamp(18px, 4cqi, 32px);
        bottom: max(20px, calc(env(safe-area-inset-bottom, 0px) + 12px));
        left: clamp(18px, 4cqi, 32px);
        z-index: 12;
        padding: 9px;
        border: 1px solid var(--line-strong);
        border-radius: 15px;
        background: color-mix(in srgb, var(--card) 96%, transparent);
        box-shadow: 0 14px 36px rgba(46, 52, 44, .12);
        backdrop-filter: blur(14px);
        transition: padding .18s ease, border-color .18s ease, border-radius .18s ease;
      }
      .pv-pro-capture.expanded { padding: 13px; border-color: #a9c2b2; border-radius: 17px; }
      .pv-pro-capturebar { display: flex; align-items: center; gap: 8px; }
      .pv-pro-captureicon { display: grid; place-items: center; width: 32px; height: 32px; flex: 0 0 auto; color: var(--accent); border-radius: 9px; background: var(--accent-pale); }
      .pv-pro-capturetrigger { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-width: 0; min-height: max(32px, var(--pv-control-sm)); flex: 1; padding: 4px 0; color: var(--faint); border: 0; background: transparent; font-size: var(--pv-font-xs); text-align: left; }
      .pv-pro-capturetrigger:hover { color: var(--muted); }
      .pv-pro-capturetrigger span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .pv-pro-capturefields { display: none; grid-template-columns: minmax(0, 1fr) 190px; gap: 8px; margin: 10px 0 0 40px; }
      .pv-pro-capture.expanded .pv-pro-capturefields { display: grid; }
      .pv-pro-input, .pv-pro-textarea {
        width: 100%;
        min-width: 0;
        border: 1px solid var(--line);
        outline: 0;
        background: color-mix(in srgb, var(--card) 72%, transparent);
        transition: border-color .15s ease, box-shadow .15s ease;
      }
      .pv-pro-input { min-height: max(36px, 2.25rem); padding: 5px 11px; border-radius: 8px; font-size: var(--pv-font-xs); }
      .pv-pro-textarea { min-height: 74px; padding: 10px 11px; resize: vertical; border-radius: 9px; font-size: var(--pv-font-xs); line-height: 1.65; tab-size: 2; }
      .pv-pro-input::placeholder, .pv-pro-textarea::placeholder { color: var(--faint); }
      .pv-pro-input:focus, .pv-pro-textarea:focus { border-color: #9eb9a8; box-shadow: 0 0 0 3px rgba(34, 107, 87, .07); }
      .pv-pro-capturetitle { grid-column: 1 / -1; min-height: max(34px, var(--pv-control-sm)); border-color: var(--line); background: var(--paper-deep); }
      .pv-pro-capturetags, .pv-pro-capture .pv-pro-select.small .pv-pro-select-trigger { min-height: max(34px, var(--pv-control-sm)); border-color: var(--line); background: var(--paper-deep); }
      .pv-pro-capture textarea { grid-column: 1 / -1; min-height: 148px; max-height: 42vh; }

      .pv-pro-select { position: relative; min-width: 0; }
      .pv-pro-select-trigger {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: max(42px, var(--pv-control-lg));
        padding: 5px 11px;
        color: var(--ink);
        text-align: left;
        border: 1px solid var(--line);
        border-radius: 9px;
        background: color-mix(in srgb, var(--card) 72%, transparent);
      }
      .pv-pro-select.open .pv-pro-select-trigger { border-color: #9eb9a8; background: var(--card); box-shadow: 0 0 0 3px rgba(34, 107, 87, .07); }
      .pv-pro-select-value { min-width: 0; flex: 1; overflow: hidden; font-size: var(--pv-font-xs); text-overflow: ellipsis; white-space: nowrap; }
      .pv-pro-select-chevron { color: var(--muted); transition: transform .15s ease; }
      .pv-pro-select.open .pv-pro-select-chevron { transform: rotate(180deg); }
      .pv-pro-selectmenu {
        position: absolute;
        top: calc(100% + 6px);
        right: 0;
        left: 0;
        z-index: 70;
        max-height: 240px;
        padding: 5px;
        overflow: auto;
        border: 1px solid var(--line);
        border-radius: 11px;
        background: var(--card);
        box-shadow: 0 14px 34px rgba(40, 46, 39, .16);
      }
      .pv-pro-select.up .pv-pro-selectmenu { top: auto; bottom: calc(100% + 6px); }
      .pv-pro-select.small .pv-pro-select-trigger { min-height: max(34px, var(--pv-control-sm)); }
      .pv-pro-select.small .pv-pro-selectmenu { min-width: 138px; }
      .pv-pro-selectoption {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: 34px;
        padding: 0 9px;
        color: var(--ink);
        text-align: left;
        border: 0;
        border-radius: 7px;
        background: transparent;
        font-size: var(--pv-font-xs);
      }
      .pv-pro-selectoption:hover { background: var(--paper-deep); }
      .pv-pro-selectoption.active { color: var(--accent-deep); background: var(--accent-pale); font-weight: 650; }
      .pv-pro-selectoption .check { margin-left: auto; color: var(--accent); }

      .pv-pro-overlay {
        position: absolute;
        inset: 0;
        z-index: 80;
        display: flex;
        background: rgba(26, 31, 26, .28);
        backdrop-filter: blur(2px);
      }
      .pv-pro-drawer {
        display: flex;
        flex-direction: column;
        width: min(590px, 94%);
        height: 100%;
        margin-left: auto;
        border-left: 1px solid var(--line);
        background: var(--paper);
        box-shadow: -24px 0 55px rgba(30, 36, 30, .16);
        animation: pv-pro-slide .2s ease both;
      }
      .pv-pro-dialoghead { display: flex; align-items: center; gap: 12px; min-height: max(70px, 4.375rem); padding: 10px 24px; border-bottom: 1px solid var(--line); }
      .pv-pro-dialogtitle { font-family: var(--serif); font-size: 1.25rem; font-weight: 620; }
      .pv-pro-dialognote { margin-top: 2px; color: var(--muted); font-size: var(--pv-font-2xs); }
      .pv-pro-drawerbody { display: flex; flex: 1; flex-direction: column; gap: 20px; min-height: 0; padding: 25px 28px; overflow: auto; overscroll-behavior: contain; }
      .pv-pro-field { display: flex; flex-direction: column; gap: 7px; }
      .pv-pro-field.grow { flex: 1; min-height: 240px; }
      .pv-pro-fieldrow { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 13px; }
      .pv-pro-label { color: var(--muted); font-size: var(--pv-font-2xs); font-weight: 700; letter-spacing: .06em; }
      .pv-pro-field .pv-pro-input { min-height: max(42px, var(--pv-control-lg)); background: color-mix(in srgb, var(--card) 72%, transparent); font-size: var(--pv-font-xs); }
      .pv-pro-field .pv-pro-textarea { flex: 1; min-height: 280px; background: color-mix(in srgb, var(--card) 72%, transparent); font-size: var(--pv-font-sm); line-height: 1.75; }
      .pv-pro-dialogfoot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 14px 24px; border-top: 1px solid var(--line); background: rgba(232, 234, 236, .96); }
      .pv-pro-dialogfoot .grow { flex: 1; min-width: min(180px, 100%); color: var(--muted); font-size: var(--pv-font-2xs); }
      .pv-pro-import-drawer { width: min(720px, 96%); }
      .pv-pro-import-body { gap: 16px; }
      .pv-pro-import-review { display: flex; flex: 1; flex-direction: column; gap: 16px; min-height: 0; }
      .pv-pro-import-source {
        min-height: 130px;
        padding: 12px;
        resize: vertical;
        border: 1px solid var(--line);
        border-radius: 10px;
        outline: 0;
        background: var(--card);
        font-size: var(--pv-font-sm);
        line-height: 1.7;
        tab-size: 2;
      }
      .pv-pro-import-source:focus { border-color: #9eb9a8; box-shadow: 0 0 0 3px rgba(34,107,87,.07); }
      .pv-pro-import-tools { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
      .pv-pro-import-file { display: none; }
      .pv-pro-import-status {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px;
        color: var(--muted);
        border: 1px solid var(--line);
        border-radius: 10px;
        background: var(--accent-pale);
        font-size: var(--pv-font-xs);
      }
      .pv-pro-import-spinner {
        width: 15px;
        height: 15px;
        flex: 0 0 auto;
        border: 2px solid rgba(34,107,87,.2);
        border-top-color: var(--accent);
        border-radius: 50%;
        animation: pv-pro-spin .8s linear infinite;
      }
      .pv-pro-import-warning {
        padding: 9px 11px;
        color: #7c5228;
        border: 1px solid #ead8bb;
        border-radius: 8px;
        background: #faf0df;
        font-size: var(--pv-font-2xs);
        line-height: 1.6;
      }
      .pv-pro-import-source-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        color: var(--muted);
        font-size: var(--pv-font-2xs);
      }
      .pv-pro-import-source-meta span {
        padding: 3px 7px;
        border: 1px solid var(--line);
        border-radius: 6px;
        background: var(--paper-deep);
      }

      .pv-pro-modalwrap {
        position: absolute;
        inset: 0;
        z-index: 90;
        display: grid;
        place-items: center;
        padding: clamp(12px, 3cqi, 24px);
        background: rgba(25, 30, 25, .36);
        backdrop-filter: blur(3px);
      }
      .pv-pro-modal {
        display: flex;
        flex-direction: column;
        width: min(35rem, 100%);
        max-height: 88%;
        max-height: min(88%, 88dvh);
        overflow: hidden;
        border: 1px solid var(--line);
        border-radius: 17px;
        background: var(--paper);
        box-shadow: var(--shadow);
        animation: pv-pro-dialog .18s ease both;
      }
      .pv-pro-modal .pv-pro-dialoghead { min-height: max(60px, 3.75rem); padding: 8px 20px; }
      .pv-pro-modalbody { min-height: 0; padding: 4px 20px 20px; overflow: auto; }
      .pv-pro-settings-modal {
        width: min(49.5rem, 100%);
        height: min(41.5rem, 86dvh);
        max-height: min(90%, 90dvh);
        background: color-mix(in srgb, var(--paper) 68%, var(--card));
      }
      .pv-pro-settings-modal .pv-pro-dialoghead {
        min-height: 62px;
        padding: 12px 20px 12px 22px;
        background: var(--card);
      }
      .pv-pro-settings-headmeta {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
      }
      .pv-pro-settings-pill {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        min-height: 28px;
        padding: 0 10px;
        border: 1px solid var(--line);
        border-radius: 999px;
        background: color-mix(in srgb, var(--paper) 65%, var(--card));
        color: var(--muted);
        font-size: var(--pv-font-2xs);
        font-weight: 600;
        white-space: nowrap;
      }
      .pv-pro-settings-pill.ok { color: var(--accent-deep); border-color: color-mix(in srgb, var(--accent) 26%, var(--line)); background: var(--accent-pale); }
      .pv-pro-settings-pill.warn { color: #7c5228; border-color: #ead8bb; background: #faf0df; }
      .pv-pro-settings-pill.error { color: var(--danger); border-color: color-mix(in srgb, var(--danger) 30%, var(--line)); background: var(--danger-soft); }
      .pv-pro-settings-shell {
        display: grid;
        grid-template-columns: 176px minmax(0, 1fr);
        flex: 1;
        min-height: 0;
        overflow: hidden;
      }
      .pv-pro-settings-nav {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
        padding: 16px 12px;
        border-right: 1px solid var(--line);
        background: color-mix(in srgb, var(--paper) 88%, var(--card));
      }
      .pv-pro-settings-navitem {
        display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
        min-height: 36px;
        padding: 6px 10px;
        color: var(--muted);
        text-align: left;
        border: 1px solid transparent;
        border-radius: 9px;
        background: transparent;
        font-size: var(--pv-font-xs);
        font-weight: 600;
        transition: color .14s ease, background .14s ease, border-color .14s ease;
      }
      .pv-pro-settings-navitem:hover {
        color: var(--ink);
        background: color-mix(in srgb, var(--card) 75%, transparent);
      }
      .pv-pro-settings-navitem.active {
        color: var(--accent-deep);
        border-color: color-mix(in srgb, var(--accent) 18%, var(--line));
        background: var(--card);
        box-shadow: 0 2px 6px rgba(32, 39, 32, .05);
        font-weight: 700;
      }
      .pv-pro-settings-navlabel { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .pv-pro-settings-navbadge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 20px;
        height: 18px;
        padding: 0 6px;
        border-radius: 999px;
        background: var(--paper-deep);
        color: var(--muted);
        font-size: 10px;
        font-weight: 700;
        font-variant-numeric: tabular-nums;
      }
      .pv-pro-settings-navitem.active .pv-pro-settings-navbadge {
        color: var(--accent-deep);
        background: var(--accent-pale);
      }
      .pv-pro-settings-navdot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--faint);
        flex-shrink: 0;
      }
      .pv-pro-settings-navdot.ok { background: #4d8d70; }
      .pv-pro-settings-navdot.warn { background: #b37c2f; }
      .pv-pro-settings-navdot.error { background: var(--danger); }
      .pv-pro-settings-navfoot {
        margin-top: auto;
        padding: 10px 10px 4px;
        border-top: 1px solid color-mix(in srgb, var(--line) 75%, transparent);
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .pv-pro-settings-statlabel {
        color: var(--faint);
        font-size: 10px;
        font-weight: 750;
        letter-spacing: .09em;
        text-transform: uppercase;
      }
      .pv-pro-settings-stats {
        display: flex;
        align-items: center;
        gap: 6px;
        color: var(--muted);
        font-size: var(--pv-font-2xs);
        font-variant-numeric: tabular-nums;
      }
      .pv-pro-settings-content {
        min-width: 0;
        min-height: 0;
        padding: 18px 22px 28px;
        overflow-y: auto;
        overscroll-behavior: contain;
        scroll-behavior: smooth;
        display: flex;
        flex-direction: column;
        gap: 20px;
        scrollbar-width: thin;
        scrollbar-color: var(--line-strong) transparent;
      }
      .pv-pro-settings-group {
        display: flex;
        flex-direction: column;
        gap: 10px;
        scroll-margin-top: 16px;
      }
      .pv-pro-settings-grouphead {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 0 2px;
      }
      .pv-pro-settings-grouptitle {
        display: inline-flex;
        align-items: center;
        gap: 7px;
        color: var(--ink);
        font-size: var(--pv-font-sm);
        font-weight: 720;
      }
      .pv-pro-settings-grouptitle svg { color: var(--accent); }
      .pv-pro-settings-card {
        display: flex;
        flex-direction: column;
        border: 1px solid var(--line);
        border-radius: 13px;
        background: var(--card);
        box-shadow: 0 1px 2px rgba(24, 30, 26, .03);
        overflow: hidden;
      }
      .pv-pro-settings-block {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 14px 16px;
        border-top: 1px solid color-mix(in srgb, var(--line) 68%, transparent);
      }
      .pv-pro-settings-block:first-child { border-top: 0; }
      .pv-pro-settings-cardfoot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 8px 14px;
        border-top: 1px solid color-mix(in srgb, var(--line) 68%, transparent);
        background: color-mix(in srgb, var(--paper) 42%, var(--card));
      }
      .pv-pro-settings-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        min-width: 0;
      }
      .pv-pro-settings-rowcopy {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
        flex: 1;
      }
      .pv-pro-settings-rowtitle {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 7px;
        color: var(--ink);
        font-size: var(--pv-font-xs);
        font-weight: 680;
      }
      .pv-pro-settings-rowdesc {
        color: var(--muted);
        font-size: var(--pv-font-2xs);
        line-height: 1.55;
      }
      .pv-pro-settings-tag {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        min-height: 20px;
        padding: 0 7px;
        border-radius: 6px;
        background: var(--paper-deep);
        color: var(--muted);
        font-size: 11px;
        font-weight: 650;
        white-space: nowrap;
      }
      .pv-pro-settings-tag.ok { color: var(--accent-deep); background: var(--accent-pale); }
      .pv-pro-settings-tag.warn { color: #7c5228; background: #faf0df; }
      .pv-pro-settings-tag.error { color: var(--danger); background: var(--danger-soft); }
      .pv-pro-settings-tag.mono { font-family: ui-monospace, "SFMono-Regular", Consolas, monospace; font-weight: 550; }
      .pv-pro-settings-basebar {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        padding: 8px 10px 8px 12px;
        border: 1px solid color-mix(in srgb, var(--accent) 20%, var(--line));
        border-radius: 10px;
        background: color-mix(in srgb, var(--accent-pale) 48%, var(--card));
      }
      .pv-pro-settings-basebar > svg { color: var(--accent); flex-shrink: 0; }
      .pv-pro-settings-baseurl {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        color: var(--accent-deep);
        font-family: ui-monospace, "SFMono-Regular", Consolas, monospace;
        font-size: var(--pv-font-2xs);
        text-decoration: none;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pv-pro-settings-baseurl:hover { text-decoration: underline; }
      .pv-pro-settings-baseactions {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }
      .pv-pro-settings-mini {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        min-height: 28px;
        padding: 0 9px;
        color: var(--ink);
        text-decoration: none;
        border: 1px solid var(--line);
        border-radius: 7px;
        background: var(--card);
        font-size: var(--pv-font-2xs);
        font-weight: 650;
        white-space: nowrap;
        transition: border-color .14s ease, background .14s ease, color .14s ease;
      }
      .pv-pro-settings-mini:hover { border-color: var(--line-strong); background: #fff; }
      .pv-pro-settings-mini.ghost { border-color: transparent; background: transparent; color: var(--muted); }
      .pv-pro-settings-mini.ghost:hover { color: var(--ink); background: var(--paper-deep); }
      .pv-pro-settings-alert {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        padding: 9px 11px;
        border: 1px solid color-mix(in srgb, var(--danger) 28%, var(--line));
        border-radius: 9px;
        background: var(--danger-soft);
        color: var(--danger);
        font-size: var(--pv-font-2xs);
        line-height: 1.55;
        word-break: break-word;
      }
      .pv-pro-settings-alert svg { margin-top: 2px; flex-shrink: 0; }
      .pv-pro-settings-cmdbar {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 8px 6px 11px;
        border: 1px solid var(--line);
        border-radius: 9px;
        background: var(--paper-deep);
      }
      .pv-pro-settings-cmdbar code {
        flex: 1;
        min-width: 0;
        overflow-x: auto;
        color: var(--ink);
        font-family: ui-monospace, "SFMono-Regular", Consolas, monospace;
        font-size: var(--pv-font-2xs);
        white-space: nowrap;
      }
      .pv-pro-settings-subhead {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .pv-pro-settings-sublabel {
        color: var(--muted);
        font-size: var(--pv-font-2xs);
        font-weight: 700;
      }
      .pv-pro-settings-mono {
        font-family: ui-monospace, "SFMono-Regular", Consolas, monospace;
      }
      .pv-pro-settings-seg {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        padding: 2px;
        border: 1px solid var(--line);
        border-radius: 8px;
        background: var(--paper-deep);
      }
      .pv-pro-settings-segbtn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-height: 24px;
        padding: 0 8px;
        color: var(--muted);
        border: 0;
        border-radius: 6px;
        background: transparent;
        font-size: var(--pv-font-2xs);
        font-weight: 600;
        white-space: nowrap;
        transition: color .12s ease, background .12s ease;
      }
      .pv-pro-settings-segbtn:hover { color: var(--ink); }
      .pv-pro-settings-segbtn.active {
        color: var(--ink);
        background: var(--card);
        box-shadow: 0 1px 2px rgba(20, 24, 20, .08);
        font-weight: 700;
      }
      .pv-pro-settings-empty {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 18px 14px;
        color: var(--muted);
        border: 1px dashed var(--line-strong);
        border-radius: 10px;
        background: color-mix(in srgb, var(--paper) 42%, var(--card));
        font-size: var(--pv-font-2xs);
      }
      .pv-pro-settings-empty svg { color: var(--faint); }
      .pv-pro-settings-pathrow {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 10px 8px 12px;
        border: 1px solid var(--line);
        border-radius: 9px;
        background: color-mix(in srgb, var(--paper) 55%, var(--card));
      }
      .pv-pro-settings-path {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        color: var(--muted);
        font-family: ui-monospace, "SFMono-Regular", Consolas, monospace;
        font-size: var(--pv-font-2xs);
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .pv-pro-settings-toggle {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 13px 16px;
        cursor: pointer;
        border-top: 1px solid color-mix(in srgb, var(--line) 68%, transparent);
        transition: background .12s ease;
      }
      .pv-pro-settings-toggle:first-child { border-top: 0; }
      .pv-pro-settings-toggle:hover { background: color-mix(in srgb, var(--paper-deep) 40%, transparent); }
      .pv-pro-switch {
        position: relative;
        display: inline-flex;
        align-items: center;
        width: 38px;
        height: 22px;
        flex: 0 0 auto;
      }
      .pv-pro-switch input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }
      .pv-pro-switch-track {
        position: relative;
        width: 38px;
        height: 22px;
        border-radius: 999px;
        background: var(--line-strong);
        transition: background .16s ease, box-shadow .16s ease;
        pointer-events: none;
      }
      .pv-pro-switch-track::after {
        position: absolute;
        top: 2px;
        left: 2px;
        width: 18px;
        height: 18px;
        content: "";
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 1px 3px rgba(0, 0, 0, .18);
        transition: transform .16s ease;
      }
      .pv-pro-switch input:checked + .pv-pro-switch-track { background: var(--accent); }
      .pv-pro-switch input:disabled { cursor: not-allowed; }
      .pv-pro-switch input:disabled + .pv-pro-switch-track { opacity: .55; }
      .pv-pro-switch input:checked + .pv-pro-switch-track::after { transform: translateX(16px); }
      .pv-pro-switch input:focus-visible + .pv-pro-switch-track {
        box-shadow: 0 0 0 2px var(--card), 0 0 0 4px rgba(34, 107, 87, .28);
      }
      .pv-pro-spin { animation: pv-pro-spin .9s linear infinite; }
      .pv-pro-section { display: flex; flex-direction: column; gap: 9px; padding: 15px 0; border-bottom: 1px solid var(--line); }
      .pv-pro-section:last-child { border-bottom: 0; }
      .pv-pro-sectiontitle { font-size: var(--pv-font-xs); font-weight: 750; }
      .pv-pro-hint { color: var(--muted); font-size: var(--pv-font-2xs); line-height: 1.65; word-break: break-word; }
      .pv-pro-inline { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; min-width: 0; }
      .pv-pro-inline .pv-pro-input { flex: 1 1 12rem; min-height: max(36px, 2.25rem); }
      .pv-pro-code { padding: 8px 9px; overflow: auto; color: var(--ink); border: 1px solid var(--line); border-radius: 8px; background: var(--card); font-family: ui-monospace, "SFMono-Regular", Consolas, monospace; font-size: var(--pv-font-2xs); }
      .pv-pro-check { display: flex; align-items: center; gap: 8px; color: var(--ink); font-size: var(--pv-font-xs); }
      .pv-pro-check input { width: 15px; height: 15px; accent-color: var(--accent); }
      .pv-pro-link { overflow-wrap: anywhere; color: var(--accent); text-decoration: none; }
      .pv-pro-confirm { width: min(400px, 100%); padding: 22px; }
      .pv-pro-confirm-icon { display: grid; place-items: center; width: 38px; height: 38px; margin-bottom: 14px; color: var(--danger); border-radius: 11px; background: var(--danger-soft); }
      .pv-pro-confirm h2 { margin: 0 0 8px; font-family: var(--serif); font-size: 1.25rem; font-weight: 620; }
      .pv-pro-confirm p { margin: 0 0 19px; color: var(--muted); font-size: var(--pv-font-xs); line-height: 1.7; }
      .pv-pro-confirm-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 7px; }
      .pv-pro-linkmode { width: min(460px, 100%); padding: 22px; }
      .pv-pro-linkmode-counts { display: flex; flex-wrap: wrap; gap: 7px; margin: 0 0 14px; }
      .pv-pro-linkmode-count { flex: 1 1 8rem; padding: 9px 11px; border: 1px solid var(--line); border-radius: 9px; background: var(--card); }
      .pv-pro-linkmode-count b { display: block; font-family: var(--serif); font-size: 1.1rem; font-weight: 620; }
      .pv-pro-linkmode-count span { color: var(--muted); font-size: var(--pv-font-2xs); }
      .pv-pro-linkmode-option { display: flex; flex-direction: column; gap: 3px; padding: 10px 11px; margin-bottom: 9px; border: 1px solid var(--line); border-radius: 9px; background: var(--card); }
      .pv-pro-linkmode-option strong { font-size: var(--pv-font-xs); font-weight: 700; }
      .pv-pro-linkmode-option span { color: var(--muted); font-size: var(--pv-font-2xs); line-height: 1.65; }
      .pv-pro-linkmode-blocked { margin: 0 0 12px; padding: 9px 11px; color: var(--danger); border: 1px solid var(--danger-soft); border-radius: 9px; background: var(--danger-soft); font-size: var(--pv-font-2xs); line-height: 1.65; }
      .pv-pro-toast {
        position: absolute;
        bottom: 23px;
        left: 50%;
        z-index: 130;
        max-width: calc(100% - 24px);
        padding: 9px 14px;
        color: #f9fbf9;
        border-radius: 9px;
        background: #28312a;
        box-shadow: 0 12px 30px rgba(31, 38, 32, .2);
        font-size: var(--pv-font-xs);
        pointer-events: none;
        text-align: center;
        transform: translateX(-50%);
      }
      .pv-pro-loading { display: grid; height: 100%; place-items: center; padding: 24px; color: var(--muted); font-size: var(--pv-font-xs); text-align: center; }

      @keyframes pv-pro-slide { from { opacity: .75; transform: translateX(28px); } to { opacity: 1; transform: translateX(0); } }
      @keyframes pv-pro-dialog { from { opacity: 0; transform: translateY(7px) scale(.988); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes pv-pro-spin { to { transform: rotate(360deg); } }

      @container prompt-library (max-width: 86em) {
        .pv-pro-topbar { grid-template-columns: 208px minmax(0, 1fr) auto; }
        .pv-pro-workspace { grid-template-columns: 208px minmax(0, 1fr); }
        .pv-pro-brand { padding: 0 17px; }
        .pv-pro-topmain { padding: 0 23px; }
        .pv-pro-topactions { padding-right: 23px; }
        .pv-pro-scroll { padding-right: 23px; padding-left: 23px; }
        .pv-pro-capture { right: 23px; left: 23px; }
        .pv-pro-topactions .sync-now { width: max(38px, var(--pv-control-md)); min-height: max(38px, var(--pv-control-md)); padding: 0; }
        .pv-pro-topactions .sync-label { display: none; }
      }
      @container prompt-library (max-width: 66em) {
        .pv-pro-topbar { grid-template-columns: 188px minmax(0, 1fr) auto; }
        .pv-pro-workspace { grid-template-columns: 188px minmax(0, 1fr); }
        .pv-pro-brand-meta { display: none; }
        .pv-pro-brand-name { font-size: var(--pv-font-sm); }
        .pv-pro-brand { gap: 9px; padding: 0 14px; }
        .pv-pro-logo { width: 31px; height: 31px; }
        .pv-pro-search { width: 100%; }
        .pv-pro-search .pv-pro-shortcut { display: none; }
        .pv-pro-topactions .new-label { display: none; }
        .pv-pro-topactions .import-label { display: none; }
        .pv-pro-topactions .import-action { width: max(38px, var(--pv-control-md)); min-height: max(38px, var(--pv-control-md)); padding: 0; }
        .pv-pro-topactions .pv-pro-btn.primary { width: max(38px, var(--pv-control-md)); min-height: max(38px, var(--pv-control-md)); padding: 0; }
        .pv-pro-topactions .pv-pro-btn svg { width: max(13px, .8125rem); height: auto; }
        .pv-pro-topmain { padding: 0 18px; }
        .pv-pro-topactions { padding-right: 18px; }
        .pv-pro-scroll { padding: 25px 18px 126px; }
        .pv-pro-capture { right: 18px; bottom: 15px; left: 18px; }
        .pv-pro-title { font-size: clamp(1.5rem, 4cqi, 1.6875rem); }
        .pv-pro-contenthead { flex-wrap: wrap; align-items: flex-start; }
        .pv-pro-capturefields { grid-template-columns: minmax(0, 1fr) minmax(150px, 185px); margin-left: 0; }
        .pv-pro-capturebar .pv-pro-shortcut { display: none; }
        .pv-pro-sidebar { padding-right: 12px; padding-left: 12px; }
      }
      @container prompt-library (max-width: 54em) {
        .pv-pro-topbar { grid-template-columns: 154px minmax(0, 1fr) auto; }
        .pv-pro-workspace { grid-template-columns: 154px minmax(0, 1fr); }
        .pv-pro-brand { padding: 0 10px; }
        .pv-pro-brand-name { font-size: var(--pv-font-xs); }
        .pv-pro-logo { width: 28px; height: 28px; border-radius: 9px; }
        .pv-pro-overview { min-height: 48px; padding: 4px 2px; }
        .pv-pro-overview-icon { display: none; }
        .pv-pro-overview-title { font-size: var(--pv-font-xs); }
        .pv-pro-sidebar { padding: 18px 9px 12px; }
        .pv-pro-cat { padding-left: 7px; font-size: var(--pv-font-xs); }
        .pv-pro-synccard { padding: 10px; }
        .pv-pro-title { font-size: clamp(1.375rem, 4.5cqi, 1.5rem); }
      }
      @container prompt-library (max-width: 52em) {
        .pv-pro-topbar {
          grid-template-areas:
            "brand actions"
            "search search";
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: stretch;
        }
        .pv-pro-brand {
          grid-area: brand;
          min-height: 64px;
          padding: 8px 12px;
          border-right: 0;
        }
        .pv-pro-topmain {
          grid-area: search;
          padding: 0 12px 10px;
        }
        .pv-pro-topactions {
          grid-area: actions;
          padding: 8px 12px;
        }
        .pv-pro-workspace {
          grid-template-columns: minmax(0, 1fr);
          grid-template-rows: 210px minmax(0, 1fr);
          grid-template-rows: clamp(220px, 40dvh, 320px) minmax(0, 1fr);
        }
        .pv-pro-sidebar {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(9.5rem, 34%);
          grid-template-rows: auto minmax(0, 1fr) auto;
          gap: 4px 12px;
          padding: 10px 12px;
          overflow: hidden;
          border-right: 0;
          border-bottom: 1px solid var(--line);
        }
        .pv-pro-sidebar .pv-pro-eyebrow,
        .pv-pro-sidebar .pv-pro-sectionlabel,
        .pv-pro-sidebar-gap { display: none; }
        .pv-pro-overview-split {
          grid-row: 1;
          grid-column: 1;
        }
        .pv-pro-overview { min-height: 52px; }
        .pv-pro-catlist {
          grid-row: 2;
          grid-column: 1;
        }
        .pv-pro-addcat {
          grid-row: 3;
          grid-column: 1;
          margin-top: 0;
        }
        .pv-pro-synccard {
          grid-row: 1 / 4;
          grid-column: 2;
          min-width: 0;
          overflow: auto;
        }
        .pv-pro-scroll {
          padding: 18px 12px 126px;
        }
        .pv-pro-capture {
          right: 12px;
          bottom: max(12px, calc(env(safe-area-inset-bottom, 0px) + 8px));
          left: 12px;
        }
        .pv-pro-grid { grid-template-columns: minmax(0, 1fr); grid-auto-rows: auto; }
      }
      @container prompt-library (max-width: 58em) {
        .pv-pro-settings-modal { height: min(44rem, 90dvh); }
        .pv-pro-settings-shell { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
        .pv-pro-settings-nav {
          flex-direction: row;
          overflow-x: auto;
          padding: 8px 12px;
          border-right: 0;
          border-bottom: 1px solid var(--line);
          scrollbar-width: none;
        }
        .pv-pro-settings-navitem { width: auto; flex: 0 0 auto; min-height: 32px; padding: 4px 10px; }
        .pv-pro-settings-navfoot { display: none; }
        .pv-pro-settings-content { padding: 14px 16px 22px; }
      }
      @container prompt-library (max-width: 43em) {
        .pv-pro-settings-headmeta .pv-pro-settings-pill { display: none; }
        .pv-pro-synclogrow { grid-template-columns: 8px 68px 74px minmax(0, 1fr); }
        .pv-pro-synclogdur { display: none; }
        .pv-pro-snaprow { grid-template-columns: max-content minmax(0, 1fr) auto; }
        .pv-pro-snaptime { display: none; }
        .pv-pro-sidebar {
          grid-template-columns: minmax(0, 1fr) minmax(8.5rem, 38%);
        }
        .pv-pro-fieldrow,
        .pv-pro-capturefields { grid-template-columns: minmax(0, 1fr); }
        .pv-pro-card { min-height: 0; padding: 16px 16px 12px; }
        .pv-pro-cardtitle { font-size: 1.0625rem; }
        .pv-pro-capture { padding: 7px; }
        .pv-pro-capture textarea { min-height: 120px; }
        .pv-pro-dialoghead,
        .pv-pro-drawerbody,
        .pv-pro-dialogfoot { padding-right: 16px; padding-left: 16px; }
        .pv-pro-modalbody { padding-right: 16px; padding-left: 16px; }
      }
      @media (hover: none) {
        .pv-pro-catrow > .pv-pro-dots { opacity: .7; }
      }
      @media (prefers-reduced-motion: reduce) {
        .pv-pro *, .pv-pro *::before, .pv-pro *::after { scroll-behavior: auto !important; animation-duration: .01ms !important; transition-duration: .01ms !important; }
      }
      body[data-ds-dark-theme] .pv-pro {
        --accent: #80b49b;
        --accent-deep: #a5ccb8;
        --accent-soft: #273b31;
        --accent-pale: #202e27;
        --danger: #e79a90;
        --danger-soft: #3a2522;
        --shadow: 0 18px 45px rgba(0, 0, 0, .32);
      }
      body[data-ds-dark-theme] .pv-pro-logo { color: #171718; background: #eef0f2; }
      body[data-ds-dark-theme] .pv-pro-logo::after { border-color: var(--paper); }
      body[data-ds-dark-theme] .pv-pro-overview:not(.active):hover,
      body[data-ds-dark-theme] .pv-pro-cat:not(.active):hover { background: rgba(255, 255, 255, .035); }
      body[data-ds-dark-theme] .pv-pro-notecard,
      body[data-ds-dark-theme] .pv-pro-card,
      body[data-ds-dark-theme] .pv-pro-synccard,
      body[data-ds-dark-theme] .pv-pro-modal,
      body[data-ds-dark-theme] .pv-pro-railmenu,
      body[data-ds-dark-theme] .pv-pro-cardmenu,
      body[data-ds-dark-theme] .pv-pro-selectmenu,
      body[data-ds-dark-theme] .pv-pro-capture { background-color: var(--card); }
      body[data-ds-dark-theme] .pv-pro-notecard.pinned { background: linear-gradient(180deg, color-mix(in srgb, var(--accent-pale) 65%, var(--card)) 0%, var(--card) 68px); }
      body[data-ds-dark-theme] .pv-pro-cardbody,
      body[data-ds-dark-theme] .pv-pro-tag { color: var(--muted); }
      body[data-ds-dark-theme] .pv-pro-tag,
      body[data-ds-dark-theme] .pv-pro-cardactions,
      body[data-ds-dark-theme] .pv-pro-cardmenu .pv-pro-menudivider { border-color: var(--line); }
      body[data-ds-dark-theme] .pv-pro-tag { background: var(--paper-deep); }
      body[data-ds-dark-theme] .pv-pro-input,
      body[data-ds-dark-theme] .pv-pro-textarea,
      body[data-ds-dark-theme] .pv-pro-select-trigger,
      body[data-ds-dark-theme] .pv-pro-capturetitle,
      body[data-ds-dark-theme] .pv-pro-capturetags { color: var(--ink); background: var(--paper); }
      body[data-ds-dark-theme] .pv-pro-banner { color: #c3d8cb; border-color: #31463a; background: #1d2c24; }
      body[data-ds-dark-theme] .pv-pro-banner.error { color: #efc6c0; border-color: #5d3833; background: #35221f; }
      body[data-ds-dark-theme] .pv-pro-banner code { background: rgba(255, 255, 255, .05); }
      body[data-ds-dark-theme] .pv-pro-dialogfoot { background: color-mix(in srgb, var(--paper) 96%, transparent); }
      body[data-ds-dark-theme] .pv-pro-import-warning { color: #efd3a7; border-color: #5f4a2e; background: #33281c; }
      body[data-ds-dark-theme] .pv-pro-settings-modal { background: var(--paper); }
      body[data-ds-dark-theme] .pv-pro-settings-modal .pv-pro-dialoghead { background: var(--card); }
      body[data-ds-dark-theme] .pv-pro-settings-modal .pv-pro-btn.primary { color: #f4faf6; border-color: #2c7d64; background: #26705a; box-shadow: 0 6px 16px rgba(0, 0, 0, .24); }
      body[data-ds-dark-theme] .pv-pro-settings-modal .pv-pro-btn.primary:hover { background: #2f856b; }
      body[data-ds-dark-theme] .pv-pro-settings-nav { background: color-mix(in srgb, var(--paper) 92%, #000); }
      body[data-ds-dark-theme] .pv-pro-settings-card { background: var(--card); box-shadow: none; }
      body[data-ds-dark-theme] .pv-pro-settings-cardfoot { background: color-mix(in srgb, var(--paper) 70%, var(--card)); }
      body[data-ds-dark-theme] .pv-pro-settings-pill.warn,
      body[data-ds-dark-theme] .pv-pro-settings-tag.warn { color: #efd3a7; border-color: #5f4a2e; background: #33281c; }
      body[data-ds-dark-theme] .pv-pro-settings-mini:not(.ghost) { background: var(--paper); }
      body[data-ds-dark-theme] .pv-pro-settings-mini:not(.ghost):hover { background: var(--paper-deep); }
      body[data-ds-dark-theme] .pv-pro-settings-mini.ghost { background: transparent; border-color: transparent; }
      body[data-ds-dark-theme] .pv-pro-settings-mini.ghost:hover { background: var(--paper-deep); }
      body[data-ds-dark-theme] .pv-pro-settings-basebar { background: color-mix(in srgb, var(--accent-pale) 65%, var(--paper)); }
      body[data-ds-dark-theme] .pv-pro-settings-empty,
      body[data-ds-dark-theme] .pv-pro-settings-pathrow,
      body[data-ds-dark-theme] .pv-pro-snaprow { background: color-mix(in srgb, var(--paper) 75%, var(--card)); }
      body[data-ds-dark-theme] .pv-pro-settings-seg { background: var(--paper); }
      body[data-ds-dark-theme] .pv-pro-switch-track::after { background: #f2f4f5; }

      .pv-pro button:focus-visible,
      .pv-pro a:focus-visible,
      .pv-pro [role="option"]:focus-visible {
        outline: 0;
        box-shadow: 0 0 0 2px var(--paper), 0 0 0 4px rgba(80, 125, 101, .2);
      }
      .pv-pro input:focus-visible,
      .pv-pro textarea:focus-visible,
      .pv-pro .pv-pro-select-trigger:focus-visible {
        outline: 0;
      }
      .pv-pro .pv-pro-search input:focus-visible {
        outline: 0 !important;
        box-shadow: none !important;
      }
    `

    /* --- api.js --- */
    function ensureStyle() {
      if (typeof document === 'undefined') return
      var el = document.getElementById('pv-pro-style')
      if (!el) {
        el = document.createElement('style')
        el.id = 'pv-pro-style'
        document.head.appendChild(el)
      }
      if (el.textContent !== CSS) el.textContent = CSS
    }

    async function api(path, body) {
      var options = { method: body === undefined ? 'GET' : 'POST', headers: {} }
      options.headers[CLIENT_REQUEST_HEADER] = '1'
      if (body !== undefined) {
        options.headers['content-type'] = 'application/json'
        options.body = JSON.stringify(body)
      }
      var response = await fetch(API + path, options)
      var data = null
      try { data = await response.json() } catch (_) { data = null }
      if (!response.ok && (!data || data.ok !== false)) {
        throw new Error((data && data.message) || ('HTTP ' + response.status))
      }
      return data || { ok: false, message: '服务返回了空响应' }
    }

    function assertApiOk(data, fallbackMessage, onState) {
      if (data && data.state && typeof onState === 'function') onState(data.state)
      if (!data || data.ok === false) {
        throw new Error((data && data.message) || fallbackMessage || '操作失败')
      }
      return data
    }

    function hasSelectableCategories(categoryOptions) {
      var list = Array.isArray(categoryOptions) ? categoryOptions : []
      for (var i = 0; i < list.length; i += 1) {
        if (list[i] && String(list[i].value || '').trim()) return true
      }
      return false
    }

    function formatAiMetadataFailure(kind, error) {
      var noun = kind === 'note' ? '使用手记' : '提示词'
      var detail = String(error || '').trim()
      return {
        title: 'AI 自动生成标题和分类失败',
        description: '这条' + noun + '已按未设置标题和分类保存。'
          + (detail ? '失败原因：' + detail + '。' : '')
          + '请检查网络连接，或确认 DSH 辅助 AI 模型配置与额度后稍后手动补充。',
      }
    }

    async function enrichMissingMetadata(kind, payload, categoryOptions) {
      var item = payload || {}
      var needTitle = !String(item.title || '').trim()
      var needCategory = !String(item.categoryId || '').trim() && hasSelectableCategories(categoryOptions)
      if (!needTitle && !needCategory) {
        return {
          title: String(item.title || '').trim(),
          categoryId: String(item.categoryId || '').trim(),
          aiFailed: false,
          aiError: '',
        }
      }
      try {
        var generated = await api('/metadata', {
          kind: kind === 'note' ? 'note' : 'prompt',
          content: item.content,
          needTitle: needTitle,
          needCategory: needCategory,
        })
        if (!generated || generated.ok !== true) {
          return {
            title: String(item.title || '').trim(),
            categoryId: String(item.categoryId || '').trim(),
            aiFailed: true,
            aiError: (generated && (generated.error || generated.message)) || '辅助 AI 模型暂不可用',
          }
        }
        var maxTitleLen = kind === 'note' ? 80 : 30
        return {
          title: needTitle ? String(generated.title || '').trim().slice(0, maxTitleLen) : String(item.title || '').trim(),
          categoryId: needCategory ? String(generated.categoryId || '').trim() : String(item.categoryId || '').trim(),
          aiFailed: false,
          aiError: '',
        }
      } catch (error) {
        return {
          title: String(item.title || '').trim(),
          categoryId: String(item.categoryId || '').trim(),
          aiFailed: true,
          aiError: (error && error.message) ? String(error.message) : '网络异常或服务不可用',
        }
      }
    }

    var UNCATEGORIZED_ID = '__uncategorized__'

    function buildCategoryIdSet(categories) {
      var set = Object.create(null)
      var list = Array.isArray(categories) ? categories : []
      for (var i = 0; i < list.length; i += 1) {
        var id = list[i] && list[i].id
        if (id && id !== 'all' && id !== UNCATEGORIZED_ID) set[id] = true
      }
      return set
    }

    function isItemUncategorized(item, categoryIdSet) {
      var id = item && item.categoryId ? String(item.categoryId) : ''
      return !id || !categoryIdSet[id]
    }

    function hasUncategorizedItems(items, categories) {
      var list = Array.isArray(items) ? items : []
      if (!list.length) return false
      var ids = buildCategoryIdSet(categories)
      for (var i = 0; i < list.length; i += 1) {
        if (isItemUncategorized(list[i], ids)) return true
      }
      return false
    }

    function buildPromptPayload(input) {
      var source = input || {}
      var rawContent = source.content === null || source.content === undefined ? '' : String(source.content)
      return {
        id: source.id || '',
        title: String(source.title || '').trim(),
        content: rawContent,
        categoryId: String(source.categoryId || ''),
        tags: buildTags(source.tags),
      }
    }

    var INLINE_TAG_IGNORE = {
      include: true, define: true, ifdef: true, ifndef: true, endif: true,
      pragma: true, undef: true, if: true, else: true, elif: true,
    }

    function extractInlineTags(text) {
      var raw = String(text || '')
      var found = []
      var cleaned = raw
        .split('\n')
        .map(function (line) {
          return line.replace(/(^|[ \t])#([a-zA-Z\u4e00-\u9fff][a-zA-Z0-9\u4e00-\u9fff_-]{0,23})(?=$|[ \t,，、;；])/g, function (match, lead, tag) {
            var lower = tag.toLowerCase()
            if (INLINE_TAG_IGNORE[lower]) return match
            if (/^(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(lower)) return match
            found.push(tag)
            return lead
          }).replace(/[ \t]{2,}/g, ' ').trimEnd()
        })
        .join('\n')
        .trim()
      return {
        content: cleaned || raw.trim(),
        tags: buildTags(found),
      }
    }

    function buildNotePayload(input) {
      var source = input || {}
      var rawContent = source.content === null || source.content === undefined ? '' : String(source.content)
      return {
        id: source.id || '',
        title: String(source.title || '').trim().slice(0, 80),
        content: rawContent,
        categoryId: String(source.categoryId || ''),
        tags: buildTags(source.tags),
        pinned: Boolean(source.pinned),
      }
    }

    function buildTags(value) {
      var raw = Array.isArray(value)
        ? value.filter((item) => item !== null && item !== undefined).map((item) => String(item).trim())
        : String(value || '').split(/[,，]/).map((tag) => tag.trim())
      var seen = Object.create(null)
      var unique = []
      for (var i = 0; i < raw.length; i += 1) {
        if (!raw[i] || seen[raw[i]]) continue
        seen[raw[i]] = true
        unique.push(raw[i])
      }
      return unique
    }

    function shouldCollapseCapture(values) {
      var input = values || {}
      return !String(input.title || '').trim()
        && !String(input.content || '').trim()
        && !String(input.tags || '').trim()
    }

    function focusableElements(container) {
      if (!container || typeof container.querySelectorAll !== 'function') return []
      return Array.prototype.slice.call(container.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => !element.hidden
        && (typeof element.getAttribute !== 'function' || element.getAttribute('aria-hidden') !== 'true'))
    }

    function trapDialogKey(event, container, activeElement) {
      if (!event || event.key !== 'Tab') return
      var elements = focusableElements(container)
      if (!elements.length) return
      var first = elements[0]
      var last = elements[elements.length - 1]
      if (event.shiftKey && activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    function useDialogFocus() {
      var ref = useRef(null)
      useEffect(() => {
        if (typeof document === 'undefined') return undefined
        var previous = document.activeElement
        var container = ref.current
        if (!container) return undefined
        var timer = setTimeout(() => {
          if (container.contains && container.contains(document.activeElement)) return
          var elements = focusableElements(container)
          if (elements.length) elements[0].focus()
        }, 0)
        function onKey(event) {
          trapDialogKey(event, container, document.activeElement)
        }
        container.addEventListener('keydown', onKey)
        return () => {
          clearTimeout(timer)
          container.removeEventListener('keydown', onKey)
          if (previous && typeof previous.focus === 'function'
            && (!document.contains || document.contains(previous))) {
            previous.focus()
          }
        }
      }, [])
      return ref
    }

    function shortcutLabel(platform, key) {
      return (/^Mac|iPhone|iPad|iPod/i.test(String(platform || '')) ? '⌘ ' : 'Ctrl ') + key
    }

    function currentPlatform() {
      if (typeof navigator === 'undefined') return ''
      var uaData = navigator.userAgentData
      return (uaData && uaData.platform) || navigator.platform || navigator.userAgent || ''
    }

    function safeExternalUrl(value) {
      try {
        var url = new URL(String(value || ''))
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : ''
      } catch (_) {
        return ''
      }
    }

    function relativeTime(ts) {
      if (!ts) return ''
      var diff = Date.now() - Number(ts)
      if (!Number.isFinite(diff) || diff < 60000) return '刚刚'
      if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前'
      if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前'
      if (diff < 2592000000) return Math.floor(diff / 86400000) + ' 天前'
      var date = new Date(ts)
      return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0')
    }

    function formatCount(value) {
      return String(Number(value) || 0).padStart(2, '0')
    }

    async function copyText(text) {
      try {
        await navigator.clipboard.writeText(String(text || ''))
        return true
      } catch (_) {
        try {
          var area = document.createElement('textarea')
          area.value = String(text || '')
          area.setAttribute('readonly', '')
          area.style.position = 'fixed'
          area.style.opacity = '0'
          document.body.appendChild(area)
          area.select()
          var copied = document.execCommand('copy')
          area.remove()
          return copied
        } catch (_fallback) {
          return false
        }
      }
    }

    function shouldShowSyncError(error, dismissedError) {
      return Boolean(error && error !== dismissedError)
    }

    function isPluginSurfaceActive(snapshot, doc) {
      var info = snapshot || {}
      var view = doc || {}
      var visible = view.hidden !== true && view.visibilityState !== 'hidden'
      var focused = typeof view.hasFocus !== 'function' || view.hasFocus()
      return info.activePanelId === PANEL_ID && visible && focused
    }

    var PANEL_OPEN_SYNC_COOLDOWN_MS = 15000

    function shouldRunActivitySync(active, activity, now) {
      if (!active || !activity || activity.autoSync === false) return false
      if (activity.linked === false) return false
      if (activity.syncing === true) return false
      if (activity.panelSyncPaused === true) return false
      var current = typeof now === 'number' ? now : Date.now()
      var lastSyncedAt = Number(activity.lastSyncedAt) || 0
      if (lastSyncedAt > 0 && current - lastSyncedAt < PANEL_OPEN_SYNC_COOLDOWN_MS) return false
      return true
    }

    var SYNC_REASON_LABELS = {
      'manual': '手动同步',
      'panel-open': '打开面板',
      'prompt-save': '保存提示词',
      'prompt-delete': '删除提示词',
      'note-save': '保存使用手记',
      'note-delete': '删除使用手记',
      'note-category-create': '新建手记目录',
      'note-category-rename': '重命名手记目录',
      'note-category-delete': '删除手记目录',
      'category-create': '新建分组',
      'category-rename': '重命名分组',
      'category-delete': '删除分组',
      'link': '关联多维表格',
      'create': '新建多维表格',
      'edit': '本地编辑',
    }

    function syncReasonLabel(reason) {
      return SYNC_REASON_LABELS[reason] || '同步'
    }

    function formatSyncTime(ts) {
      if (!ts) return ''
      var date = new Date(Number(ts))
      if (Number.isNaN(date.getTime())) return ''
      var clock = String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0')
      if (date.toDateString() === new Date().toDateString()) return clock
      return String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0') + ' ' + clock
    }

    function syncChangeLabel(entry) {
      var item = entry || {}
      if (item.ok === false) return item.error || '同步失败'
      if (!item.changed) return '无变化'
      var parts = []
      if (item.recreated) parts.push('重建多维表格')
      if (Number(item.created) > 0) parts.push('远端新建 ' + Number(item.created))
      if (Number(item.updated) > 0) parts.push('远端更新 ' + Number(item.updated))
      if (Number(item.removed) > 0) parts.push('远端删除 ' + Number(item.removed))
      if (Number(item.pulled) > 0) parts.push('本地拉取 ' + Number(item.pulled))
      if (Number(item.deleted) > 0) parts.push('本地移除 ' + Number(item.deleted))
      return parts.length ? '有变化：' + parts.join(' · ') : '有变化'
    }

    function syncSuccessMessage(result) {
      var created = Number(result && result.created) || 0
      var deleted = Number(result && result.deleted) || 0
      var isNote = Boolean(result && String(result.reason || '').indexOf('note-') === 0)
      var noun = isNote ? '使用手记' : '提示词'
      if (result && result.recreated) {
        return '远程飞书文档已删除，已新建并恢复 ' + created + ' 条' + noun
      }
      if (deleted > 0) return '同步完成，已移除 ' + deleted + ' 条远端已删除' + noun
      if (created > 0) return '远程为空，已从本地恢复 ' + created + ' 条' + noun
      return '同步完成'
    }

    /* --- drafts.js --- */
    var CAPTURE_DRAFT_VERSION = 1
    var CAPTURE_DRAFT_KEYS = {
      prompt: 'feishu-prompt-library:draft:v1:prompt:new',
      note: 'feishu-prompt-library:draft:v1:note:new',
    }

    function captureDraftStorage() {
      try {
        return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
      } catch (_) {
        return null
      }
    }

    function normalizeCaptureDraft(kind, value) {
      var source = value || {}
      return {
        title: String(source.title || ''),
        content: String(source.content || ''),
        tags: String(source.tags || ''),
        categoryId: String(source.categoryId || ''),
        pinned: kind === 'note' && Boolean(source.pinned),
        expanded: Boolean(source.expanded),
      }
    }

    function hasCaptureDraftContent(value) {
      var source = value || {}
      return Boolean(
        String(source.title || '').trim()
        || String(source.content || '').trim()
        || String(source.tags || '').trim()
        || source.pinned,
      )
    }

    function sameCaptureDraft(kind, left, right) {
      var a = normalizeCaptureDraft(kind, left)
      var b = normalizeCaptureDraft(kind, right)
      return a.title === b.title
        && a.content === b.content
        && a.tags === b.tags
        && a.categoryId === b.categoryId
        && a.pinned === b.pinned
    }

    function readCaptureDraft(kind) {
      var storage = captureDraftStorage()
      var key = CAPTURE_DRAFT_KEYS[kind]
      if (!storage || !key) return null
      try {
        var raw = storage.getItem(key)
        if (!raw) return null
        var parsed = JSON.parse(raw)
        if (!parsed || parsed.version !== CAPTURE_DRAFT_VERSION || parsed.kind !== kind || !parsed.value || typeof parsed.value !== 'object') return null
        return normalizeCaptureDraft(kind, parsed.value)
      } catch (_) {
        return null
      }
    }

    function saveCaptureDraft(kind, value) {
      var storage = captureDraftStorage()
      var key = CAPTURE_DRAFT_KEYS[kind]
      if (!storage || !key) return false
      try {
        if (!hasCaptureDraftContent(value)) {
          storage.removeItem(key)
          return true
        }
        storage.setItem(key, JSON.stringify({
          version: CAPTURE_DRAFT_VERSION,
          kind: kind,
          updatedAt: Date.now(),
          value: normalizeCaptureDraft(kind, value),
        }))
        return true
      } catch (_) {
        return false
      }
    }

    function clearCaptureDraft(kind) {
      var storage = captureDraftStorage()
      var key = CAPTURE_DRAFT_KEYS[kind]
      if (!storage || !key) return false
      try {
        storage.removeItem(key)
        return true
      } catch (_) {
        return false
      }
    }

    function restoreCaptureCategory(draft, options, fallback) {
      if (!draft) return fallback || ''
      if (!draft.categoryId) return ''
      var found = (options || []).some((option) => option && option.value === draft.categoryId)
      return found ? draft.categoryId : ''
    }

    function useRestoredCaptureDraft(kind) {
      return useState(() => readCaptureDraft(kind))[0]
    }

    function useCaptureDraftPersistence(kind, value) {
      var latestRef = useRef(value)
      latestRef.current = value

      useEffect(() => {
        saveCaptureDraft(kind, latestRef.current)
      }, [kind, value.title, value.content, value.tags, value.categoryId, value.pinned, value.expanded])

      useEffect(() => {
        function flush() {
          saveCaptureDraft(kind, latestRef.current)
        }
        window.addEventListener('pagehide', flush)
        return () => {
          window.removeEventListener('pagehide', flush)
          flush()
        }
      }, [kind])

      return {
        clearIfCurrent(submitted) {
          if (!sameCaptureDraft(kind, latestRef.current, submitted)) return false
          latestRef.current = normalizeCaptureDraft(kind, null)
          clearCaptureDraft(kind)
          return true
        },
      }
    }

    /* --- components/icons.js --- */
    function Icon(props) {
      var name = props.name
      var size = props.size || 16
      var children = []
      if (name === 'search') {
        children = [h('circle', { key: 'c', cx: 11, cy: 11, r: 6.5 }), h('path', { key: 'p', d: 'm16 16 4 4' })]
      } else if (name === 'plus') {
        children = [h('path', { key: 'p', d: 'M12 5v14M5 12h14' })]
      } else if (name === 'settings') {
        children = [
          h('circle', { key: 'c', cx: 12, cy: 12, r: 3 }),
          h('path', { key: 'p', d: 'M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1A1.7 1.7 0 0 0 9 4.6 1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z' }),
        ]
      } else if (name === 'refresh') {
        children = [h('path', { key: 'a', d: 'M20 7v5h-5M4 17v-5h5' }), h('path', { key: 'b', d: 'M6.1 9a7 7 0 0 1 11.4-2L20 9M4 15l2.5 2A7 7 0 0 0 18 15' })]
      } else if (name === 'copy') {
        children = [h('rect', { key: 'r', x: 8, y: 8, width: 11, height: 11, rx: 2 }), h('path', { key: 'p', d: 'M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2' })]
      } else if (name === 'edit') {
        children = [h('path', { key: 'p', d: 'm14.5 5.5 4 4M5 19l3.4-.8L19 7.6 16.4 5 5.8 15.6 5 19Z' })]
      } else if (name === 'trash') {
        children = [h('path', { key: 'p', d: 'M5 7h14M10 11v6M14 11v6M8 7l1-3h6l1 3M7 7l1 13h8l1-13' })]
      } else if (name === 'clock') {
        children = [h('circle', { key: 'c', cx: 12, cy: 12, r: 8.5 }), h('path', { key: 'p', d: 'M12 7v5l3 2' })]
      } else if (name === 'external') {
        children = [h('path', { key: 'p', d: 'M9 5H5v14h14v-4M14 4h6v6M20 4l-9 9' })]
      } else if (name === 'close') {
        children = [h('path', { key: 'p', d: 'm6 6 12 12M18 6 6 18' })]
      } else if (name === 'chevron') {
        children = [h('path', { key: 'p', d: 'm7 10 5 5 5-5' })]
      } else if (name === 'chevrons') {
        children = [h('path', { key: 'a', d: 'm8 9 4-4 4 4' }), h('path', { key: 'b', d: 'm8 15 4 4 4-4' })]
      } else if (name === 'check') {
        children = [h('path', { key: 'p', d: 'm5 12 4 4L19 6' })]
      } else if (name === 'warning') {
        children = [h('path', { key: 'a', d: 'M12 4 3.5 19h17L12 4Z' }), h('path', { key: 'b', d: 'M12 9v4M12 16.5h.01' })]
      } else if (name === 'grid') {
        children = [
          h('rect', { key: 'a', x: 4, y: 4, width: 6.5, height: 6.5, rx: 1.5 }),
          h('rect', { key: 'b', x: 13.5, y: 4, width: 6.5, height: 6.5, rx: 1.5 }),
          h('rect', { key: 'c', x: 4, y: 13.5, width: 6.5, height: 6.5, rx: 1.5 }),
          h('rect', { key: 'd', x: 13.5, y: 13.5, width: 6.5, height: 6.5, rx: 1.5 }),
        ]
      } else if (name === 'note') {
        children = [
          h('path', { key: 'a', d: 'M6 4h9.5L19 7.5V20H6V4Z' }),
          h('path', { key: 'b', d: 'M15 4v4h4M9 11h6M9 15h4' }),
        ]
      } else if (name === 'pin') {
        children = [
          h('path', { key: 'a', d: 'M15 4.5 19.5 9l-3 3 .5 3.5-2.5-2.5L10 17.5 6.5 14l4.5-4.5L8.5 7 12 7.5l3-3Z' }),
          h('path', { key: 'b', d: 'm9.5 14.5-4.5 4.5' }),
        ]
      } else if (name === 'promote') {
        children = [
          h('path', { key: 'a', d: 'M7 17 17 7M9 7h8v8' }),
        ]
      } else if (name === 'cloud') {
        children = [
          h('path', { key: 'a', d: 'M7.5 18h9.2a4.3 4.3 0 0 0 .8-8.5 5.5 5.5 0 0 0-10.6-1A3.8 3.8 0 0 0 7.5 18Z' }),
        ]
      } else if (name === 'shield') {
        children = [
          h('path', { key: 'a', d: 'M12 3.5 5 6.3v5.4c0 4.4 3 7.7 7 8.8 4-1.1 7-4.4 7-8.8V6.3L12 3.5Z' }),
          h('path', { key: 'b', d: 'm9.2 12.2 1.9 1.9 3.8-4' }),
        ]
      } else if (name === 'sliders') {
        children = [
          h('path', { key: 'a', d: 'M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M20 17h0' }),
          h('circle', { key: 'b', cx: 16, cy: 7, r: 2 }),
          h('circle', { key: 'c', cx: 10, cy: 12, r: 2 }),
          h('circle', { key: 'd', cx: 18, cy: 17, r: 2 }),
        ]
      } else if (name === 'folder') {
        children = [
          h('path', { key: 'a', d: 'M3.5 7.5A2 2 0 0 1 5.5 5.5h4l2 2h7a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-9.5Z' }),
        ]
      } else if (name === 'link') {
        children = [
          h('path', { key: 'a', d: 'M10 13.5a4.5 4.5 0 0 0 6.4.1l2.1-2.1a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2' }),
          h('path', { key: 'b', d: 'M14 10.5a4.5 4.5 0 0 0-6.4-.1l-2.1 2.1a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2' }),
        ]
      } else if (name === 'terminal') {
        children = [
          h('rect', { key: 'r', x: 3.5, y: 5, width: 17, height: 14, rx: 2.5 }),
          h('path', { key: 'a', d: 'm7.5 10 2.5 2.5-2.5 2.5M12.5 15h4' }),
        ]
      } else {
        children = [h('path', { key: 'p', d: 'M7 6.5h10M7 11.5h7M7 16.5h4' })]
      }
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: props.weight || 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      }, children)
    }

    function PromptIcon(props) {
      var size = (props && props.size) || 18
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        'data-icon': 'open-book',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.65,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      },
      h('path', { key: 'left-page', d: 'M4.5 6.2c2.7-1.4 5.2-1.2 7.5.6v11c-2.3-1.8-4.8-2-7.5-.6z' }),
      h('path', { key: 'right-page', d: 'M19.5 6.2c-2.7-1.4-5.2-1.2-7.5.6v11c2.3-1.8 4.8-2 7.5-.6z' }))
    }

    function ChoiceSelect(props) {
      var openHook = useState(false)
      var open = openHook[0]
      var setOpen = openHook[1]
      var ref = useRef(null)
      var options = props.options || []
      var selected = options.filter((item) => String(item.value) === String(props.value))[0] || options[0]

      useEffect(() => {
        if (!open) return undefined
        function onPointerDown(event) {
          if (ref.current && !ref.current.contains(event.target)) setOpen(false)
        }
        function onKey(event) {
          if (event.key === 'Escape') {
            event.stopPropagation()
            setOpen(false)
          }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [open])

      return h('div', { className: 'pv-pro-select' + (open ? ' open' : '') + (props.up ? ' up' : '') + (props.small ? ' small' : ''), ref: ref },
        h('button', {
          type: 'button',
          className: 'pv-pro-select-trigger',
          'aria-haspopup': 'listbox',
          'aria-expanded': open ? 'true' : 'false',
          onClick: () => setOpen(!open),
          onKeyDown: (event) => {
            if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              setOpen(true)
            }
          },
        },
        selected ? h('span', { className: 'pv-pro-select-value' }, selected.label) : null,
        h('svg', { className: 'pv-pro-select-chevron', width: 12, height: 12, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' },
          h('path', { d: 'm7 10 5 5 5-5' }))),
        open ? h('div', { className: 'pv-pro-selectmenu', role: 'listbox', 'aria-label': props.label || '选择' },
          options.map((item) => {
            var active = selected && item.value === selected.value
            return h('button', {
              key: item.value,
              type: 'button',
              role: 'option',
              'aria-selected': active ? 'true' : 'false',
              className: 'pv-pro-selectoption' + (active ? ' active' : ''),
              onClick: () => {
                setOpen(false)
                if (typeof props.onChange === 'function') props.onChange(item.value)
              },
            },
            h('span', null, item.label),
            active ? h(Icon, { name: 'check', size: 12 }) : null)
          })) : null)
    }

    /* --- components/banner.js --- */
    function Banner(props) {
      var lark = props.lark || {}
      var remote = props.remote || {}
      var localState = props.localState || 'local-only'
      var discovered = Array.isArray(props.discoveredBases) ? props.discoveredBases : []
      var showDiscovered = Boolean(!remote.linked && lark.installed && lark.loggedIn && discovered.length > 0 && !props.discoveredDismissed)
      var dismissedError = props.dismissedError || ''
      var showError = Boolean(remote.linked && remote.lastError && shouldShowSyncError(remote.lastError, dismissedError))
      if (remote.linked && remote.lastError && !showError) return null
      var error = Boolean(remote.linked && remote.lastError)
      var install = !lark.installed
      var login = lark.installed && !lark.loggedIn
      var unlinked = lark.installed && lark.loggedIn && !remote.linked
      if (lark.checking && !error) return null
      if (!error && !install && !login && !unlinked) return null

      var message = error
        ? '飞书同步失败：' + remote.lastError
        : install
          ? '未检测到飞书 CLI，当前仅保存在本机（暂无远程数据）。'
          : login
            ? '飞书登录已失效，当前仅本地数据，同步已暂停。'
            : showDiscovered
              ? '检测到飞书云端已有同名多维表格「' + discovered[0].title + '」' + (discovered.length > 1 ? '（共 ' + discovered.length + ' 份）' : '') + '，当前' + (localState === 'fresh-empty' ? '仅本地初始化（暂无远程数据）' : '仅本地数据') + '，是否立即同步？'
              : (localState === 'fresh-empty' ? '当前仅本地初始化（暂无远程数据），尚未关联飞书多维表格。' : '当前仅本地数据（暂无远程同步），尚未关联飞书多维表格。')

      return h('div', { className: 'pv-pro-banner' + (error ? ' error' : '') },
        h(Icon, { name: 'warning', size: 14 }),
        h('span', { className: 'grow' }, message),
        install ? h('code', null, INSTALL_COMMAND) : null,
        install ? h('button', { className: 'pv-pro-btn secondary', onClick: async () => {
          var ok = await copyText(INSTALL_COMMAND)
          props.onToast(ok ? '安装命令已复制' : '复制失败，请手动选择命令')
        } }, '复制命令') : null,
        error ? h('button', { className: 'pv-pro-btn secondary', disabled: remote.syncing, onClick: props.onSync }, remote.syncing ? '同步中…' : '重试') : null,
        login ? h('button', { className: 'pv-pro-btn primary', disabled: props.authorizing, onClick: props.onLogin }, props.authorizing ? '获取授权…' : '去授权') : null,
        (install || login) ? h('button', { className: 'pv-pro-btn secondary', onClick: props.onRefresh }, '重新检测') : null,
        showDiscovered ? h('button', { className: 'pv-pro-btn primary', disabled: props.linkingDiscovered, onClick: () => props.onSyncDiscovered && props.onSyncDiscovered(discovered[0].url) }, props.linkingDiscovered ? '同步中…' : '立即同步到本地') : null,
        (unlinked && !showDiscovered) ? h('button', { className: 'pv-pro-btn primary', onClick: props.onSettings }, '关联多维表格') : null,
        h('button', { className: 'pv-pro-btn text', onClick: props.onSettings }, '设置'),
        showDiscovered ? h('button', {
          type: 'button',
          className: 'pv-pro-banner-close',
          title: '暂不提醒',
          'aria-label': '暂不提醒',
          onClick: props.onDismissDiscovered,
        }, h(Icon, { name: 'close', size: 15 })) : null,
        error ? h('button', {
          type: 'button',
          className: 'pv-pro-banner-close',
          title: '关闭错误提示',
          'aria-label': '关闭错误提示',
          onClick: props.onDismissError,
        }, h(Icon, { name: 'close', size: 15 })) : null)
    }

    /* --- components/category-rail.js --- */
    function CategoryRail(props) {
      var mode = props.mode === 'notes' ? 'notes' : 'prompts'
      var categories = props.categories || []
      var noteCategories = props.noteCategories || []
      var prompts = props.prompts || []
      var notes = props.notes || []
      var addHook = useState(false)
      var adding = addHook[0]
      var setAdding = addHook[1]
      var draftHook = useState('')
      var draft = draftHook[0]
      var setDraft = draftHook[1]
      var renameHook = useState('')
      var renaming = renameHook[0]
      var setRenaming = renameHook[1]
      var renameTextHook = useState('')
      var renameText = renameTextHook[0]
      var setRenameText = renameTextHook[1]
      var menuHook = useState('')
      var menu = menuHook[0]
      var setMenu = menuHook[1]
      var cancelAddRef = useRef(false)
      var cancelRenameRef = useRef(false)

      useEffect(() => {
        setAdding(false)
        setDraft('')
        setRenaming('')
        setRenameText('')
        setMenu('')
      }, [mode])

      useEffect(() => {
        if (!menu) return undefined
        function onPointerDown(event) {
          var target = event.target
          var trigger = target && target.closest ? target.closest('[data-category-menu]') : null
          var insideTrigger = trigger && trigger.getAttribute('data-category-menu') === menu
          if (!(target && target.closest && target.closest('.pv-pro-railmenu')) && !insideTrigger) setMenu('')
        }
        function onKey(event) {
          if (event.key === 'Escape') setMenu('')
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [menu])

      function submitAdd() {
        if (cancelAddRef.current) return
        cancelAddRef.current = true
        var name = draft.trim()
        if (name) {
          if (mode === 'notes') props.onCreateNoteCategory && props.onCreateNoteCategory(name)
          else props.onCreateCategory(name)
        }
        setDraft('')
        setAdding(false)
      }

      function submitRename(id) {
        if (cancelRenameRef.current) return
        cancelRenameRef.current = true
        var name = renameText.trim()
        if (name) {
          if (mode === 'notes') props.onRenameNoteCategory && props.onRenameNoteCategory(id, name)
          else props.onRenameCategory(id, name)
        }
        setRenaming('')
        setRenameText('')
      }

      var noteTagStats = useMemo(() => {
        var counts = Object.create(null)
        for (var i = 0; i < notes.length; i += 1) {
          var list = Array.isArray(notes[i].tags) ? notes[i].tags : []
          for (var j = 0; j < list.length; j += 1) {
            var tag = list[j]
            if (!tag) continue
            counts[tag] = (counts[tag] || 0) + 1
          }
        }
        return Object.keys(counts)
          .map((tag) => ({ tag: tag, count: counts[tag] }))
          .sort((a, b) => (b.count - a.count) || a.tag.localeCompare(b.tag, 'zh-CN'))
      }, [notes])

      var activeCategories = mode === 'notes' ? noteCategories : categories.filter((cat) => cat.id !== 'all')
      var showUncategorized = mode === 'notes'
        ? hasUncategorizedItems(notes, noteCategories)
        : hasUncategorizedItems(prompts, activeCategories)
      var displayCategories = showUncategorized
        ? activeCategories.concat([{ id: UNCATEGORIZED_ID, name: '未分类', virtual: true }])
        : activeCategories

      function selectWorkspace(nextMode) {
        if (nextMode === mode) {
          if (nextMode === 'notes') props.onSelectNoteAll && props.onSelectNoteAll()
          else props.onSelect('all')
          return
        }
        if (props.onModeChange) props.onModeChange(nextMode)
      }

      function onWorkspaceKeyDown(event) {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        var nextMode = event.key === 'ArrowLeft' ? 'prompts' : 'notes'
        if (nextMode !== mode) selectWorkspace(nextMode)
        var tabs = event.currentTarget.querySelectorAll('[data-workspace-mode]')
        for (var i = 0; i < tabs.length; i += 1) {
          if (tabs[i].getAttribute('data-workspace-mode') === nextMode) {
            tabs[i].focus()
            break
          }
        }
      }

      function workspaceTab(nextMode, iconName, label, count) {
        var selected = mode === nextMode
        return h('button', {
          key: nextMode,
          type: 'button',
          className: 'pv-pro-overview pv-pro-overview-main' + (selected ? ' active' : ''),
          'data-workspace-mode': nextMode,
          'aria-pressed': selected ? 'true' : 'false',
          'aria-label': selected
            ? (nextMode === 'notes' ? '全部手记' : '全部提示词')
            : (nextMode === 'notes' ? '切换到使用手记' : '切换到提示词'),
          title: (nextMode === 'notes' ? '使用手记' : '提示词') + '（' + count + ' 条）',
          onClick: () => selectWorkspace(nextMode),
        },
        h('span', { className: 'pv-pro-overview-icon', 'aria-hidden': 'true' },
          h(Icon, { name: iconName, size: 16 })),
        h('span', { className: 'pv-pro-overview-title' }, selected
          ? (nextMode === 'notes' ? '全部手记' : '全部提示词')
          : label))
      }

      var remoteUrl = safeExternalUrl((props.remote || {}).url)
      var syncTone = !(props.remote || {}).linked
        ? 'idle'
        : (props.remote.lastError ? 'error' : (props.remote.syncing ? 'warn' : 'ok'))
      var syncText = !(props.remote || {}).linked
        ? (props.localState === 'fresh-empty' ? '本地初始化 · 无远程' : '仅本地 · 未关联远程')
        : (props.remote.lastError ? '同步失败' : (props.remote.syncing ? '正在同步' : (props.autoSync === false ? '自动同步已关闭' : '飞书已同步')))
      var syncTime = (props.remote || {}).linked
        ? (props.remote.lastSyncedAt ? relativeTime(props.remote.lastSyncedAt) : '尚未同步')
        : ''
      var totalCount = mode === 'notes' ? notes.length : prompts.length

      return h('aside', { className: 'pv-pro-sidebar' },
        h('p', { className: 'pv-pro-eyebrow' }, mode === 'notes' ? 'NOTES / 使用手记' : 'LIBRARY / 工作区'),
        h('div', {
          className: 'pv-pro-overview-split',
          'data-mode': mode,
          role: 'group',
          'aria-label': '内容类型，左右方向键切换',
          onKeyDown: onWorkspaceKeyDown,
        },
        workspaceTab('prompts', 'grid', '提示词', prompts.length),
        workspaceTab('notes', 'note', '手记', notes.length)),
        h('div', { className: 'pv-pro-sectionlabel' }, '我的目录'),
        h('div', { className: 'pv-pro-catlist' },
          displayCategories.map((cat) => {
            var isVirtual = Boolean(cat.virtual)
            var isSelected = mode === 'notes'
              ? (props.noteCategoryId === cat.id && !props.noteTag)
              : props.active === cat.id
            return h('div', {
              key: cat.id,
              className: 'pv-pro-catrow' + (isVirtual ? ' virtual' : '') + (!isVirtual && menu === cat.id ? ' open' : ''),
            },
            !isVirtual && renaming === cat.id
              ? h('input', {
                className: 'pv-pro-catinline',
                autoFocus: true,
                value: renameText,
                onChange: (event) => setRenameText(event.target.value),
                onBlur: () => { if (!cancelRenameRef.current) submitRename(cat.id) },
                onKeyDown: (event) => {
                  if (event.key === 'Enter') submitRename(cat.id)
                  if (event.key === 'Escape') {
                    cancelRenameRef.current = true
                    setRenaming('')
                    setRenameText('')
                  }
                },
              })
              : h('button', {
                type: 'button',
                className: 'pv-pro-cat' + (isVirtual ? ' is-uncategorized' : '') + (isSelected ? ' active' : ''),
                'data-category-id': cat.id,
                style: {
                  '--pv-cat-font-size': 'var(--pv-font-md)',
                  '--pv-cat-columns': '16px minmax(0, 1fr)',
                },
                onClick: () => mode === 'notes'
                  ? (props.onSelectNoteCategory && props.onSelectNoteCategory(cat.id))
                  : props.onSelect(cat.id),
              },
              h('span', {
                className: 'pv-pro-cat-dot',
                style: {
                  width: '5px',
                  height: '5px',
                  marginLeft: '6px',
                  borderWidth: '1px',
                  '--pv-cat-dot-opacity': 0.45,
                },
              }),
              h('span', { className: 'pv-pro-cat-name' }, cat.name)),
            !isVirtual ? h('button', {
              type: 'button',
              className: 'pv-pro-dots',
              'data-category-menu': cat.id,
              title: '目录操作',
              'aria-label': '目录操作',
              onClick: () => setMenu(menu === cat.id ? '' : cat.id),
            }, '⋯') : null,
            !isVirtual && menu === cat.id ? h('div', { className: 'pv-pro-railmenu' },
              h('button', { type: 'button', onClick: () => {
                setMenu('')
                setRenaming(cat.id)
                setRenameText(cat.name)
                cancelRenameRef.current = false
              } }, '重命名目录'),
              h('button', { type: 'button', className: 'danger', onClick: () => {
                setMenu('')
                if (mode === 'notes') props.onDeleteNoteCategory && props.onDeleteNoteCategory(cat)
                else props.onDeleteCategory(cat)
              } }, '删除目录')) : null)
          }).concat(
            mode === 'notes' && !activeCategories.length
              ? [h('p', { key: '__note-cat-empty', className: 'pv-pro-notenavempty' }, '可按主题建目录，例如「编程协作」「避坑记录」')]
              : [],
            mode === 'notes' && noteTagStats.length
              ? [h('div', { key: '__note-tag-section', className: 'pv-pro-notetagsection' },
                h('div', { className: 'pv-pro-sectionlabel pv-pro-notetaglabel' }, '标签'),
                h('div', { className: 'pv-pro-noterailtags' },
                  noteTagStats.map((item) => h('button', {
                    key: item.tag,
                    type: 'button',
                    className: 'pv-pro-tag pv-pro-notetag' + (props.noteTag === item.tag ? ' active' : ''),
                    onClick: () => props.onSelectNoteTag && props.onSelectNoteTag(props.noteTag === item.tag ? '' : item.tag),
                  }, '#' + item.tag, ' ', h('span', { className: 'pv-pro-notenavcount' }, String(item.count))))))]
              : [],
          )),
        adding
          ? h('input', {
            className: 'pv-pro-catinline',
            autoFocus: true,
            placeholder: '目录名称',
            value: draft,
            onChange: (event) => setDraft(event.target.value),
            onBlur: () => { if (!cancelAddRef.current) submitAdd() },
            onKeyDown: (event) => {
              if (event.key === 'Enter') submitAdd()
              if (event.key === 'Escape') {
                cancelAddRef.current = true
                setAdding(false)
                setDraft('')
              }
            },
          })
          : h('button', { type: 'button', className: 'pv-pro-addcat', onClick: () => {
            cancelAddRef.current = false
            setAdding(true)
          } },
          h(Icon, { name: 'plus', size: 12 }),
          '新建目录'),
        h('div', { className: 'pv-pro-sidebar-gap' }),
        h('div', { className: 'pv-pro-synccard' },
          h('div', { className: 'pv-pro-syncsummary' },
            h('div', { className: 'pv-pro-syncheader', style: { display: 'contents' } },
              h('div', { className: 'pv-pro-syncrow' },
                h('span', { className: 'pv-pro-syncdot ' + syncTone }),
                h('span', { className: 'pv-pro-synctext' }, syncText)),
              h('span', { className: 'pv-pro-synctime' }, syncTime)),
            h('div', { className: 'pv-pro-syncmeta', style: { display: 'contents' } },
              remoteUrl
                ? h('a', { className: 'pv-pro-synclink', href: remoteUrl, target: '_blank', rel: 'noopener noreferrer' }, '在飞书中打开', h(Icon, { name: 'external', size: 10 }))
                : h('span', { className: 'pv-pro-synclink', 'aria-hidden': 'true' }),
              h('span', { className: 'pv-pro-synctotal pv-pro-total-number', 'aria-label': '总数 ' + totalCount + ' 条' }, '总数 ' + totalCount + ' 条'))),
          h('div', { className: 'pv-pro-syncactions' },
            h('button', { type: 'button', className: 'pv-pro-syncaction settings', onClick: () => props.onSettings(true) }, h(Icon, { name: 'settings', size: 13 }), '设置'),
            h('a', {
              className: 'pv-pro-syncaction feedback',
              href: 'https://github.com/bytedd/dsh-feishu-prompt-library/issues/new',
              target: '_blank',
              rel: 'noopener noreferrer',
              title: '在 GitHub 提交反馈',
            }, h(Icon, { name: 'external', size: 13 }), '反馈'))))
    }

    /* --- components/prompt-card.js --- */
    function PromptCardMenu(props) {
      var prompt = props.prompt

      return h('div', { className: 'pv-pro-cardmenu', role: 'menu' },
        h('button', { type: 'button', role: 'menuitem', onClick: () => { props.onClose(); props.onEdit(prompt) } }, h(Icon, { name: 'edit', size: 12 }), '编辑提示词'),
        h('div', { className: 'pv-pro-menudivider', role: 'separator' }),
        h('button', { type: 'button', role: 'menuitem', className: 'danger', onClick: () => { props.onClose(); props.onDelete(prompt) } }, h(Icon, { name: 'trash', size: 12 }), '删除提示词'))
    }

    function PromptCard(props) {
      var prompt = props.prompt
      var menuHook = useState(false)
      var menu = menuHook[0]
      var setMenu = menuHook[1]
      var ref = useRef(null)

      useEffect(() => {
        if (!menu) return undefined
        function onPointerDown(event) {
          if (ref.current && !ref.current.contains(event.target)) setMenu(false)
        }
        function onKey(event) {
          if (event.key === 'Escape') setMenu(false)
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [menu])

      return h('article', {
        className: 'pv-pro-card' + (menu ? ' open' : ''),
        ref: ref,
        onDoubleClick: (event) => {
          if (event && event.target && event.target.closest && event.target.closest('button')) return
          props.onEdit(prompt)
        },
        title: '双击编辑',
      },
      h('div', { className: 'pv-pro-cardtop' },
        h('span', { className: 'pv-pro-cardcat' }, props.categoryName || '未分类'),
        h('span', { className: 'pv-pro-cardindex' }, formatCount(props.index + 1))),
      h('h2', { className: 'pv-pro-cardtitle' }, prompt.title || '未命名提示词'),
      h('p', { className: 'pv-pro-cardbody' }, prompt.content || '（空）'),
      h('div', { className: 'pv-pro-tagrow' },
        (prompt.tags || []).slice(0, 3).map((tag, idx) => h('span', { className: 'pv-pro-tag', key: tag + '-' + idx }, tag)),
        h('span', { className: 'pv-pro-cardmeta' }, h(Icon, { name: 'clock', size: 10 }), relativeTime(prompt.updatedAt))),
      h('div', { className: 'pv-pro-cardactions' },
        h('button', { type: 'button', className: 'pv-pro-cardaction copy', onClick: () => props.onCopy(prompt) }, h(Icon, { name: 'copy', size: 12 }), h('span', null, '复制')),
        h('button', { type: 'button', className: 'pv-pro-cardaction more', title: '更多操作', 'aria-label': '更多操作', 'aria-haspopup': 'menu', 'aria-expanded': menu ? 'true' : 'false', onClick: () => setMenu(!menu) }, '⋯'),
        menu ? h(PromptCardMenu, {
          prompt: prompt,
          onEdit: props.onEdit,
          onDelete: props.onDelete,
          onClose: () => setMenu(false),
        }) : null))
    }

    function QuickCapture(props) {
      var restoredDraft = useRestoredCaptureDraft('prompt')
      var expandedHook = useState(Boolean(restoredDraft))
      var expanded = expandedHook[0]
      var setExpanded = expandedHook[1]
      var titleHook = useState(restoredDraft ? restoredDraft.title : '')
      var title = titleHook[0]
      var setTitle = titleHook[1]
      var contentHook = useState(restoredDraft ? restoredDraft.content : '')
      var content = contentHook[0]
      var setContent = contentHook[1]
      var tagsHook = useState(restoredDraft ? restoredDraft.tags : '')
      var tags = tagsHook[0]
      var setTags = tagsHook[1]
      var categoryHook = useState(restoreCaptureCategory(restoredDraft, props.categoryOptions, props.categoryId))
      var categoryId = categoryHook[0]
      var setCategoryId = categoryHook[1]
      var busyHook = useState(false)
      var busy = busyHook[0]
      var setBusy = busyHook[1]
      var generatingHook = useState(false)
      var generating = generatingHook[0]
      var setGenerating = generatingHook[1]
      var busyRef = useRef(false)
      var ref = useRef(null)
      var contentRef = useRef(null)
      var focusTimerRef = useRef(null)
      var draftPersistence = useCaptureDraftPersistence('prompt', {
        title: title,
        content: content,
        tags: tags,
        categoryId: categoryId,
        expanded: expanded,
      })

      useEffect(() => () => {
        if (focusTimerRef.current) clearTimeout(focusTimerRef.current)
      }, [])

      useEffect(() => {
        if (!String(content || '').trim() && !String(title || '').trim() && !String(tags || '').trim()) {
          setCategoryId(props.categoryId || '')
        }
      }, [props.categoryId])

      useEffect(() => {
        if (!expanded) return undefined
        function onPointerDown(event) {
          if (ref.current && !ref.current.contains(event.target) && shouldCollapseCapture({ title: title, content: content, tags: tags })) {
            setExpanded(false)
          }
        }
        function onKey(event) {
          if (event.key === 'Escape' && shouldCollapseCapture({ title: title, content: content, tags: tags })) setExpanded(false)
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [expanded, title, content, tags])

      function openCapture() {
        setExpanded(true)
        if (focusTimerRef.current) clearTimeout(focusTimerRef.current)
        focusTimerRef.current = setTimeout(() => { if (contentRef.current) contentRef.current.focus() }, 0)
      }

      async function submit(event) {
        if (event) event.preventDefault()
        if (busyRef.current) return
        if (!String(content || '').trim()) {
          openCapture()
          props.onToast('先输入提示词正文')
          return
        }
        var submittedDraft = { title: title, content: content, categoryId: categoryId, tags: tags }
        var payload = buildPromptPayload(submittedDraft)
        busyRef.current = true
        setBusy(true)
        try {
          var aiFailure = null
          if (!payload.title || (!payload.categoryId && hasSelectableCategories(props.categoryOptions))) {
            setGenerating(true)
            try {
              var enriched = await enrichMissingMetadata('prompt', payload, props.categoryOptions)
              payload.title = enriched.title
              payload.categoryId = enriched.categoryId
              if (enriched.aiFailed) aiFailure = formatAiMetadataFailure('prompt', enriched.aiError)
            } finally {
              setGenerating(false)
            }
          }
          payload.title = String(payload.title || '').slice(0, 30)
          var data = await api('/prompt', { prompt: payload })
          assertApiOk(data, '保存失败', props.onState)
          if (draftPersistence.clearIfCurrent(submittedDraft)) {
            setTitle('')
            setContent('')
            setTags('')
            setExpanded(false)
            props.onToast(aiFailure ? '已按未设置标题和分类保存' : '已收藏并同步')
          } else {
            props.onToast('提示词已收藏，后续编辑已保留为草稿')
          }
          if (aiFailure && typeof props.onAiFailure === 'function') {
            props.onAiFailure(aiFailure)
          }
        } catch (error) {
          props.onToast('保存失败：' + error.message)
        } finally {
          busyRef.current = false
          setBusy(false)
        }
      }

      return h('form', { className: 'pv-pro-capture' + (expanded ? ' expanded' : ''), ref: ref, onSubmit: submit },
        h('div', { className: 'pv-pro-capturebar' },
          h('span', { className: 'pv-pro-captureicon' }, h(Icon, { name: 'plus', size: 15 })),
          h('button', {
            type: 'button',
            className: 'pv-pro-capturetrigger',
            onClick: openCapture,
            'aria-expanded': expanded ? 'true' : 'false',
          },
          h('span', null, expanded ? '补充标题、标签和正文' : '快速收藏一段提示词'),
          h('span', { className: 'pv-pro-shortcut' }, props.shortcutSave)),
          h('button', { className: 'pv-pro-btn primary', type: 'submit', disabled: busy }, busy ? (generating ? 'AI 生成中…' : '保存中…') : '保存')),
        h('div', { className: 'pv-pro-capturefields' },
          h('input', { className: 'pv-pro-input pv-pro-capturetitle', placeholder: '标题（可留空，保存时由 AI 自动生成标题和分类）', value: title, onChange: (event) => setTitle(event.target.value) }),
          h('input', { className: 'pv-pro-input pv-pro-capturetags', placeholder: '标签，用逗号分隔', value: tags, onChange: (event) => setTags(event.target.value) }),
          h(ChoiceSelect, { value: categoryId, options: props.categoryOptions, onChange: setCategoryId, up: true, small: true, label: '收藏到目录' }),
          h('textarea', {
            className: 'pv-pro-textarea',
            placeholder: '把提示词正文粘贴到这里，换行和 Tab 会原样保留。',
            value: content,
            ref: contentRef,
            onChange: (event) => setContent(event.target.value),
            onKeyDown: (event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') submit(event)
            },
          })))
    }

    /* --- components/note-card.js --- */
    function NoteCardMenu(props) {
      var note = props.note
      return h('div', { className: 'pv-pro-cardmenu', role: 'menu' },
        h('button', { type: 'button', role: 'menuitem', onClick: () => { props.onClose(); props.onEdit(note) } },
          h(Icon, { name: 'edit', size: 12 }), '编辑手记'),
        h('button', { type: 'button', role: 'menuitem', onClick: () => { props.onClose(); props.onTogglePin(note) } },
          h(Icon, { name: 'pin', size: 12 }), note.pinned ? '取消置顶' : '置顶手记'),
        h('button', { type: 'button', role: 'menuitem', onClick: () => { props.onClose(); props.onPromote(note) } },
          h(Icon, { name: 'promote', size: 12 }), '转为提示词'),
        h('div', { className: 'pv-pro-menudivider', role: 'separator' }),
        h('button', { type: 'button', role: 'menuitem', className: 'danger', onClick: () => { props.onClose(); props.onDelete(note) } },
          h(Icon, { name: 'trash', size: 12 }), '删除手记'))
    }

    function NoteCard(props) {
      var note = props.note
      var menuHook = useState(false)
      var menuOpen = menuHook[0]
      var setMenuOpen = menuHook[1]
      var cardRef = useRef(null)

      useEffect(() => {
        if (!menuOpen) return undefined
        function onPointerDown(event) {
          if (cardRef.current && !cardRef.current.contains(event.target)) setMenuOpen(false)
        }
        function onKey(event) {
          if (event.key === 'Escape') setMenuOpen(false)
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [menuOpen])

      var tags = Array.isArray(note.tags) ? note.tags : []

      return h('article', {
        className: 'pv-pro-card pv-pro-notecard' + (note.pinned ? ' pinned' : '') + (menuOpen ? ' open' : ''),
        ref: cardRef,
        onDoubleClick: (event) => {
          if (event && event.target && event.target.closest && event.target.closest('button')) return
          props.onEdit(note)
        },
        title: '双击编辑',
      },
      h('div', { className: 'pv-pro-cardtop' },
        h('div', { className: 'pv-pro-notemeta' },
          h('span', { className: 'pv-pro-cardcat' }, props.categoryName || '未分类'),
          note.pinned ? h('span', { className: 'pv-pro-notepinbadge' }, h(Icon, { name: 'pin', size: 10 }), '已置顶') : null),
        h('span', { className: 'pv-pro-cardindex' }, formatCount((Number(props.index) || 0) + 1))),
      h('h2', { className: 'pv-pro-cardtitle pv-pro-notetitle' }, note.title || '未命名手记'),
      h('p', { className: 'pv-pro-cardbody' }, note.content || '（空）'),
      h('div', { className: 'pv-pro-tagrow' },
        tags.slice(0, 3).map((tag, idx) => h('button', {
          key: tag + '-' + idx,
          type: 'button',
          className: 'pv-pro-tag pv-pro-notetag' + (props.activeTag === tag ? ' active' : ''),
          onClick: () => props.onSelectTag && props.onSelectTag(tag),
        }, '#' + tag)),
        h('span', { className: 'pv-pro-cardmeta' }, h(Icon, { name: 'clock', size: 10 }), relativeTime(note.updatedAt || note.createdAt))),
      h('div', { className: 'pv-pro-cardactions' },
        h('button', {
          type: 'button',
          className: 'pv-pro-cardaction copy',
          onClick: () => props.onCopy(note),
        }, h(Icon, { name: 'copy', size: 12 }), h('span', null, '复制')),
        h('button', {
          type: 'button',
          className: 'pv-pro-cardaction note-pin' + (note.pinned ? ' active' : ''),
          disabled: Boolean(props.pinning),
          title: note.pinned ? '取消置顶' : '置顶手记',
          'aria-label': note.pinned ? '取消置顶' : '置顶手记',
          onClick: () => props.onTogglePin(note),
        }, h(Icon, { name: 'pin', size: 12 })),
        h('button', {
          type: 'button',
          className: 'pv-pro-cardaction more',
          title: '更多操作',
          'aria-label': '更多操作',
          'aria-haspopup': 'menu',
          'aria-expanded': menuOpen ? 'true' : 'false',
          onClick: () => setMenuOpen(!menuOpen),
        }, '⋯'),
        menuOpen ? h(NoteCardMenu, {
          note: note,
          onClose: () => setMenuOpen(false),
          onEdit: props.onEdit,
          onTogglePin: props.onTogglePin,
          onPromote: props.onPromote,
          onDelete: props.onDelete,
        }) : null))
    }

    function NoteQuickCapture(props) {
      var restoredDraft = useRestoredCaptureDraft('note')
      var expandedHook = useState(Boolean(restoredDraft))
      var expanded = expandedHook[0]
      var setExpanded = expandedHook[1]
      var titleHook = useState(restoredDraft ? restoredDraft.title : '')
      var title = titleHook[0]
      var setTitle = titleHook[1]
      var contentHook = useState(restoredDraft ? restoredDraft.content : '')
      var content = contentHook[0]
      var setContent = contentHook[1]
      var categoryHook = useState(restoreCaptureCategory(restoredDraft, props.categoryOptions, props.categoryId))
      var categoryId = categoryHook[0]
      var setCategoryId = categoryHook[1]
      var tagsHook = useState(restoredDraft ? restoredDraft.tags : '')
      var tags = tagsHook[0]
      var setTags = tagsHook[1]
      var pinnedHook = useState(Boolean(restoredDraft && restoredDraft.pinned))
      var pinned = pinnedHook[0]
      var setPinned = pinnedHook[1]
      var savingHook = useState(false)
      var saving = savingHook[0]
      var setSaving = savingHook[1]
      var generatingHook = useState(false)
      var generating = generatingHook[0]
      var setGenerating = generatingHook[1]
      var savingRef = useRef(false)
      var boxRef = useRef(null)
      var bodyRef = useRef(null)
      var focusTimerRef = useRef(null)
      var draftPersistence = useCaptureDraftPersistence('note', {
        title: title,
        content: content,
        tags: tags,
        categoryId: categoryId,
        pinned: pinned,
        expanded: expanded,
      })

      useEffect(() => () => {
        if (focusTimerRef.current) clearTimeout(focusTimerRef.current)
      }, [])

      useEffect(() => {
        if (shouldCollapseCapture({ title: title, content: content, tags: tags })) {
          setCategoryId(props.categoryId || '')
        }
      }, [props.categoryId])

      useEffect(() => {
        if (!expanded) return undefined
        function onPointerDown(event) {
          if (boxRef.current && !boxRef.current.contains(event.target) && shouldCollapseCapture({ title: title, content: content, tags: tags })) {
            setExpanded(false)
          }
        }
        function onKey(event) {
          if (event.key === 'Escape' && shouldCollapseCapture({ title: title, content: content, tags: tags })) {
            setExpanded(false)
          }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKey)
        return () => {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKey)
        }
      }, [expanded, title, content, tags])

      function open() {
        setExpanded(true)
        if (focusTimerRef.current) clearTimeout(focusTimerRef.current)
        focusTimerRef.current = setTimeout(() => { if (bodyRef.current) bodyRef.current.focus() }, 20)
      }

      async function save() {
        if (savingRef.current) return
        var trimmed = content.trim()
        if (!trimmed) {
          open()
          props.onToast('先写下一点使用心得再保存')
          return
        }
        var submittedDraft = { title: title, content: content, categoryId: categoryId, tags: tags, pinned: pinned }
        savingRef.current = true
        setSaving(true)
        try {
          var extracted = extractInlineTags(trimmed)
          var mergedTags = buildTags(extracted.tags.concat(buildTags(tags)))
          var payload = buildNotePayload({
            title: title,
            content: extracted.content,
            categoryId: categoryId,
            tags: mergedTags,
            pinned: pinned,
          })
          var aiFailure = null
          if (!payload.title || (!payload.categoryId && hasSelectableCategories(props.categoryOptions))) {
            setGenerating(true)
            try {
              var enriched = await enrichMissingMetadata('note', payload, props.categoryOptions)
              payload.title = enriched.title
              payload.categoryId = enriched.categoryId
              if (enriched.aiFailed) aiFailure = formatAiMetadataFailure('note', enriched.aiError)
            } finally {
              setGenerating(false)
            }
          }
          var data = await api('/note', { note: payload })
          assertApiOk(data, '保存失败', props.onState)
          if (draftPersistence.clearIfCurrent(submittedDraft)) {
            setTitle('')
            setContent('')
            setTags('')
            setPinned(false)
            setExpanded(false)
            props.onToast(aiFailure ? '已按未设置标题和分类保存' : '已记入使用手记')
          } else {
            props.onToast('手记已记录，后续编辑已保留为草稿')
          }
          if (aiFailure && typeof props.onAiFailure === 'function') {
            props.onAiFailure(aiFailure)
          }
        } catch (error) {
          props.onToast('保存失败：' + error.message)
        } finally {
          savingRef.current = false
          setSaving(false)
        }
      }

      return h('div', { className: 'pv-pro-capture pv-pro-notecapture' + (expanded ? ' expanded' : ''), ref: boxRef },
        h('div', { className: 'pv-pro-capturebar' },
          h('span', { className: 'pv-pro-captureicon' }, h(Icon, { name: 'note', size: 15 })),
          h('button', { type: 'button', className: 'pv-pro-capturetrigger', onClick: open },
            h('span', null, expanded ? '补充标题、目录、标签和正文（正文支持 #标签）' : '随手记一条 AI 使用心得…'),
            h('span', { className: 'pv-pro-shortcut' }, props.shortcutSave)),
          h('button', {
            type: 'button',
            className: 'pv-pro-btn primary',
            disabled: saving,
            onClick: () => expanded ? save() : open(),
          }, saving ? (generating ? 'AI 生成中…' : '保存中…') : '记录')),
        h('div', { className: 'pv-pro-capturefields pv-pro-notecapturefields' },
          h('input', {
            className: 'pv-pro-input pv-pro-capturetitle',
            placeholder: '标题（可留空，保存时由 AI 自动生成标题和分类）',
            value: title,
            onChange: (event) => setTitle(event.target.value),
          }),
          h('input', {
            className: 'pv-pro-input pv-pro-capturetags',
            placeholder: '标签（可选，逗号分隔）',
            value: tags,
            onChange: (event) => setTags(event.target.value),
          }),
          h(ChoiceSelect, {
            value: categoryId,
            options: props.categoryOptions || [{ value: '', label: '未分类' }],
            onChange: setCategoryId,
            up: true,
            small: true,
            label: '记录到目录',
          }),
          h('textarea', {
            ref: bodyRef,
            className: 'pv-pro-textarea',
            placeholder: '例如：让 Claude 重构代码前，先让它列出改动清单再动手 #编程 #Claude',
            value: content,
            onChange: (event) => setContent(event.target.value),
            onKeyDown: (event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                event.preventDefault()
                save()
              } else if (event.key === 'Escape' && shouldCollapseCapture({ title: title, content: content, tags: tags })) {
                setExpanded(false)
              }
            },
          }),
          h('label', { className: 'pv-pro-check pv-pro-notecapturepin' },
            h('input', {
              type: 'checkbox',
              checked: pinned,
              onChange: (event) => setPinned(event.target.checked),
            }),
            '置顶这条手记')))
    }

    function NoteEditorDrawer(props) {
      var note = props.note || null
      var titleHook = useState(note ? (note.title || '') : '')
      var title = titleHook[0]
      var setTitle = titleHook[1]
      var contentHook = useState(note ? (note.content || '') : '')
      var content = contentHook[0]
      var setContent = contentHook[1]
      var categoryHook = useState(note ? (note.categoryId || '') : (props.defaultCategory || ''))
      var categoryId = categoryHook[0]
      var setCategoryId = categoryHook[1]
      var tagsHook = useState(note ? (note.tags || []).join(', ') : '')
      var tags = tagsHook[0]
      var setTags = tagsHook[1]
      var pinnedHook = useState(Boolean(note && note.pinned))
      var pinned = pinnedHook[0]
      var setPinned = pinnedHook[1]
      var savingHook = useState(false)
      var saving = savingHook[0]
      var setSaving = savingHook[1]
      var savingRef = useRef(false)
      var submitRef = useRef(null)
      var drawerRef = useDialogFocus()
      var titleRef = useRef(null)

      useEffect(() => {
        setTitle(note ? (note.title || '') : '')
        setContent(note ? (note.content || '') : '')
        setCategoryId(note ? (note.categoryId || '') : (props.defaultCategory || ''))
        setTags(note ? (note.tags || []).join(', ') : '')
        setPinned(Boolean(note && note.pinned))
      }, [note && note.id])

      async function submit() {
        if (savingRef.current) return
        if (!content.trim()) {
          props.onToast('手记内容不能为空')
          return
        }
        savingRef.current = true
        setSaving(true)
        try {
          await props.onSave(buildNotePayload({
            id: note ? note.id : '',
            title: title,
            content: content,
            categoryId: categoryId,
            tags: tags,
            pinned: pinned,
          }))
        } finally {
          savingRef.current = false
          setSaving(false)
        }
      }
      submitRef.current = submit

      useEffect(() => {
        var timer = setTimeout(() => { if (titleRef.current) titleRef.current.focus() }, 20)
        return () => clearTimeout(timer)
      }, [])

      useEffect(() => {
        function onKey(event) {
          if (event.key === 'Escape' && !savingRef.current) props.onClose()
          if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
            event.preventDefault()
            if (submitRef.current) submitRef.current()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [props.onClose])

      return h('div', { className: 'pv-pro-overlay', onPointerDown: (event) => { if (event.target === event.currentTarget && !saving) props.onClose() } },
        h('section', { className: 'pv-pro-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': note ? '编辑使用手记' : '记一条使用手记', ref: drawerRef },
          h('header', { className: 'pv-pro-dialoghead' },
            h('div', { style: { flex: 1, minWidth: 0 } },
              h('div', { className: 'pv-pro-dialogtitle' }, note ? '编辑使用手记' : '记一条使用手记'),
              h('div', { className: 'pv-pro-dialognote' }, (props.autoSync ? '保存后自动同步到飞书「使用手记」数据表' : '保存到本地') + ' · ' + props.shortcutSave + ' 快速保存')),
            h('button', { type: 'button', className: 'pv-pro-iconbtn', 'aria-label': '关闭', disabled: saving, onClick: props.onClose }, h(Icon, { name: 'close', size: 17 }))),
          h('div', { className: 'pv-pro-drawerbody' },
            h('label', { className: 'pv-pro-field' },
              h('span', { className: 'pv-pro-label' }, '标题'),
              h('input', {
                ref: titleRef,
                className: 'pv-pro-input',
                placeholder: '给这条使用手记起一个标题（可选）',
                value: title,
                onChange: (event) => setTitle(event.target.value),
              })),
            h('div', { className: 'pv-pro-fieldrow' },
              h('div', { className: 'pv-pro-field' },
                h('span', { className: 'pv-pro-label' }, '目录'),
                h(ChoiceSelect, {
                  value: categoryId,
                  options: props.categoryOptions || [{ value: '', label: '未分类' }],
                  onChange: setCategoryId,
                  label: '目录',
                })),
              h('label', { className: 'pv-pro-field' },
                h('span', { className: 'pv-pro-label' }, '标签'),
                h('input', {
                  className: 'pv-pro-input',
                  placeholder: '用逗号分隔，例如：Claude, 编程, 避坑',
                  value: tags,
                  onChange: (event) => setTags(event.target.value),
                }))),
            h('label', { className: 'pv-pro-field grow' },
              h('span', { className: 'pv-pro-label' }, '正文'),
              h('textarea', {
                className: 'pv-pro-textarea',
                placeholder: '写下你的 AI 使用心得、避坑经验或技巧…',
                value: content,
                onChange: (event) => setContent(event.target.value),
              })),
            h('label', { className: 'pv-pro-check' },
              h('input', {
                type: 'checkbox',
                checked: pinned,
                onChange: (event) => setPinned(event.target.checked),
              }),
              '置顶这条使用手记')),
          h('footer', { className: 'pv-pro-dialogfoot' },
            h('span', { className: 'grow' }, note && note.updatedAt ? '最近更新 · ' + relativeTime(note.updatedAt) : props.shortcutSave + ' 保存'),
            h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: saving, onClick: props.onClose }, '取消'),
            h('button', { type: 'button', className: 'pv-pro-btn primary', disabled: saving, onClick: submit }, saving ? '保存中…' : '保存'))))
    }

    /* --- components/editor-drawer.js --- */
    function EditorDrawer(props) {
      var prompt = props.prompt
      var titleHook = useState(prompt ? prompt.title : '')
      var title = titleHook[0]
      var setTitle = titleHook[1]
      var contentHook = useState(prompt ? prompt.content : '')
      var content = contentHook[0]
      var setContent = contentHook[1]
      var categoryHook = useState(prompt ? prompt.categoryId || '' : props.defaultCategory || '')
      var categoryId = categoryHook[0]
      var setCategoryId = categoryHook[1]
      var tagsHook = useState(prompt ? (prompt.tags || []).join(', ') : '')
      var tags = tagsHook[0]
      var setTags = tagsHook[1]
      var savingHook = useState(false)
      var saving = savingHook[0]
      var setSaving = savingHook[1]
      var savingRef = useRef(false)
      var submitRef = useRef(null)
      var dialogRef = useDialogFocus()

      useEffect(() => {
        setTitle(prompt ? prompt.title : '')
        setContent(prompt ? prompt.content : '')
        setCategoryId(prompt ? prompt.categoryId || '' : props.defaultCategory || '')
        setTags(prompt ? (prompt.tags || []).join(', ') : '')
      }, [prompt && prompt.id])

      async function save() {
        if (savingRef.current) return
        if (!String(content || '').trim()) {
          if (typeof props.onToast === 'function') props.onToast('正文不能为空')
          return
        }
        savingRef.current = true
        setSaving(true)
        try {
          await props.onSave(buildPromptPayload({ id: prompt ? prompt.id : '', title: title, content: content, categoryId: categoryId, tags: tags }))
        } finally {
          savingRef.current = false
          setSaving(false)
        }
      }
      submitRef.current = save

      useEffect(() => {
        function onKey(event) {
          if (event.key === 'Escape' && !savingRef.current) props.onClose()
          if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
            event.preventDefault()
            if (submitRef.current) submitRef.current()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [props.onClose])

      return h('div', { className: 'pv-pro-overlay', onPointerDown: (event) => { if (event.target === event.currentTarget && !saving) props.onClose() } },
        h('section', { className: 'pv-pro-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pv-pro-editor-title', ref: dialogRef },
          h('header', { className: 'pv-pro-dialoghead' },
            h('div', { style: { flex: 1, minWidth: 0 } },
              h('div', { className: 'pv-pro-dialogtitle', id: 'pv-pro-editor-title' }, prompt ? '编辑提示词' : '新建提示词'),
              h('div', { className: 'pv-pro-dialognote' }, '正文中的换行、空行和 Tab 会原样保留')),
            h('button', { type: 'button', className: 'pv-pro-iconbtn', title: '关闭', 'aria-label': '关闭编辑', disabled: saving, onClick: props.onClose }, h(Icon, { name: 'close', size: 17 }))),
          h('div', { className: 'pv-pro-drawerbody' },
            h('label', { className: 'pv-pro-field' },
              h('span', { className: 'pv-pro-label' }, '标题'),
              h('input', { className: 'pv-pro-input', autoFocus: true, value: title, placeholder: '给这条提示词起一个清楚的名字', onChange: (event) => setTitle(event.target.value) })),
            h('div', { className: 'pv-pro-fieldrow' },
              h('div', { className: 'pv-pro-field' },
                h('span', { className: 'pv-pro-label' }, '目录'),
                h(ChoiceSelect, { value: categoryId, options: props.categoryOptions, onChange: setCategoryId, label: '目录' })),
              h('label', { className: 'pv-pro-field' },
                h('span', { className: 'pv-pro-label' }, '标签'),
                h('input', { className: 'pv-pro-input', value: tags, placeholder: '用逗号分隔，例如：文案, 润色', onChange: (event) => setTags(event.target.value) }))),
            h('label', { className: 'pv-pro-field grow' },
              h('span', { className: 'pv-pro-label' }, '正文'),
              h('textarea', { className: 'pv-pro-textarea', value: content, placeholder: '写下提示词正文…', onChange: (event) => setContent(event.target.value) }))),
          h('footer', { className: 'pv-pro-dialogfoot' },
            h('span', { className: 'grow' }, props.shortcutSave + ' 保存'),
            h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: saving, onClick: props.onClose }, '取消'),
            h('button', { type: 'button', className: 'pv-pro-btn primary', disabled: saving, onClick: save }, saving ? '保存中…' : '保存修改'))))
    }

    /* --- components/import-panel.js --- */
    async function imageFileSource(file) {
      if (!file || !/^image\/(png|jpeg|webp|gif)$/i.test(file.type || '')) {
        throw new Error('只支持 PNG、JPEG、WebP 或 GIF 图片')
      }
      if (file.size > 10 * 1024 * 1024) throw new Error('图片不能超过 10 MB')
      var dataUrl = await new Promise((resolve, reject) => {
        var reader = new FileReader()
        reader.onload = () => resolve(String(reader.result || ''))
        reader.onerror = () => reject(new Error('读取图片失败'))
        reader.readAsDataURL(file)
      })
      var comma = dataUrl.indexOf(',')
      if (comma < 0) throw new Error('读取图片失败')
      return {
        kind: 'image',
        value: '',
        title: file.name || '图片',
        image: {
          data: dataUrl.slice(comma + 1),
          mediaType: file.type,
        },
      }
    }

    function ImportPanel(props) {
      var request = props.request || {}
      var isNote = request.kind === 'note'
      var initialSource = request.source || { kind: 'auto', mode: 'organize', value: '' }
      var phaseHook = useState(initialSource.value || initialSource.image ? 'analyzing' : 'input')
      var phase = phaseHook[0]
      var setPhase = phaseHook[1]
      var textHook = useState(String(initialSource.value || ''))
      var sourceText = textHook[0]
      var setSourceText = textHook[1]
      var imageHook = useState(initialSource.image || null)
      var image = imageHook[0]
      var setImage = imageHook[1]
      var fileNameHook = useState(initialSource.title || '')
      var fileName = fileNameHook[0]
      var setFileName = fileNameHook[1]
      var draftHook = useState(null)
      var draft = draftHook[0]
      var setDraft = draftHook[1]
      var tagsTextHook = useState('')
      var tagsText = tagsTextHook[0]
      var setTagsText = tagsTextHook[1]
      var errorHook = useState('')
      var error = errorHook[0]
      var setError = errorHook[1]
      var savingHook = useState(false)
      var saving = savingHook[0]
      var setSaving = savingHook[1]
      var savingRef = useRef(false)
      var saveRef = useRef(null)
      var fileRef = useRef(null)
      var startedRef = useRef(false)
      var mountedRef = useRef(true)
      var analyzeSeqRef = useRef(0)
      var dialogRef = useDialogFocus()

      useEffect(() => {
        mountedRef.current = true
        return () => { mountedRef.current = false }
      }, [])

      async function analyze(sourceOverride) {
        var source = sourceOverride || (image
          ? { ...initialSource, kind: 'image', value: '', image: image, mode: initialSource.mode, title: fileName }
          : {
            ...initialSource,
            kind: initialSource.mode === 'exact' ? 'text' : 'auto',
            value: sourceText,
          })
        if (!source.image && !String(source.value || '').trim()) {
          setPhase('input')
          setError('请先粘贴内容、链接或选择图片')
          return
        }
        var reqId = analyzeSeqRef.current + 1
        analyzeSeqRef.current = reqId
        setPhase('analyzing')
        setError('')
        try {
          var data = await api('/import/analyze', {
            kind: isNote ? 'note' : 'prompt',
            source: source,
            instruction: request.instruction || '',
          })
          if (!mountedRef.current || reqId !== analyzeSeqRef.current) return
          if (!data.ok || !data.draft) throw new Error(data.message || (isNote ? '生成手记失败' : '生成提示词失败'))
          var nextDraft = {
            ...data.draft,
            categoryId: data.draft.categoryId || props.defaultCategory || '',
          }
          if (isNote) nextDraft.pinned = Boolean(data.draft.pinned)
          setDraft(nextDraft)
          setTagsText(Array.isArray(data.draft.tags) ? data.draft.tags.join(', ') : '')
          setPhase('review')
        } catch (failure) {
          if (!mountedRef.current || reqId !== analyzeSeqRef.current) return
          setError(failure.message)
          setPhase('error')
        }
      }

      useEffect(() => {
        if (startedRef.current) return
        startedRef.current = true
        if (initialSource.value || initialSource.image) analyze(initialSource)
      }, [])

      async function chooseImage(file) {
        try {
          var next = await imageFileSource(file)
          setImage(next.image)
          setFileName(next.title)
          setError('')
        } catch (failure) {
          setError(failure.message)
        }
      }

      async function saveDraft() {
        if (!draft || savingRef.current) return
        if (!String(draft.content || '').trim()) {
          setError(isNote ? '手记内容不能为空' : '提示词正文不能为空')
          return
        }
        savingRef.current = true
        setSaving(true)
        setError('')
        try {
          var data = isNote
            ? await api('/note', {
              note: buildNotePayload({
                title: String(draft.title || '').trim(),
                categoryId: draft.categoryId || '',
                tags: buildTags(tagsText),
                content: draft.content,
                pinned: Boolean(draft.pinned),
              }),
            })
            : await api('/prompt', {
              prompt: {
                title: String(draft.title || '').trim(),
                categoryId: draft.categoryId || '',
                tags: buildTags(tagsText),
                content: draft.content,
              },
            })
          assertApiOk(data, '保存失败', props.onState)
          props.onToast(isNote ? '已记入使用手记' : '已加入飞书云词库')
          props.onClose()
        } catch (failure) {
          setError('保存失败：' + failure.message)
        } finally {
          savingRef.current = false
          setSaving(false)
        }
      }
      saveRef.current = saveDraft

      useEffect(() => {
        function onKey(event) {
          if (event.key === 'Escape' && !savingRef.current) props.onClose()
          if (phase === 'review' && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
            event.preventDefault()
            if (saveRef.current) saveRef.current()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [phase, props.onClose])

      var source = draft && draft.source ? draft.source : null

      return h('div', { className: 'pv-pro-overlay', onPointerDown: (event) => { if (event.target === event.currentTarget && !saving) props.onClose() } },
        h('section', { className: 'pv-pro-drawer pv-pro-import-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pv-pro-import-title', ref: dialogRef },
          h('header', { className: 'pv-pro-dialoghead' },
            h('div', { style: { flex: 1, minWidth: 0 } },
              h('div', { className: 'pv-pro-dialogtitle', id: 'pv-pro-import-title' }, isNote
                ? '智能整理手记'
                : (initialSource.mode === 'exact' ? '确认保存提示词' : '智能整理提示词')),
              h('div', { className: 'pv-pro-dialognote' }, isNote
                ? '分析内容并提炼可编辑手记草稿'
                : (initialSource.mode === 'exact' ? '正文将原样保存' : '分析内容并生成可编辑草稿'))),
            h('button', { type: 'button', className: 'pv-pro-iconbtn', title: '关闭', 'aria-label': '关闭智能整理', disabled: saving, onClick: props.onClose }, h(Icon, { name: 'close', size: 17 }))),
          h('div', { className: 'pv-pro-drawerbody pv-pro-import-body' },
            (phase === 'input' || phase === 'error') ? h('label', { className: 'pv-pro-field' },
              h('span', { className: 'pv-pro-label' }, '内容或链接'),
              h('textarea', {
                className: 'pv-pro-import-source',
                autoFocus: true,
                placeholder: '粘贴一段文字、网页链接、图片链接或视频链接，也可以拖入图片…',
                value: sourceText,
                onChange: (event) => setSourceText(event.target.value),
                onDragOver: (event) => event.preventDefault(),
                onDrop: (event) => {
                  event.preventDefault()
                  var file = event.dataTransfer.files && event.dataTransfer.files[0]
                  if (file) chooseImage(file)
                },
              }),
              h('div', { className: 'pv-pro-import-tools' },
                h('input', {
                  className: 'pv-pro-import-file',
                  ref: fileRef,
                  type: 'file',
                  accept: 'image/png,image/jpeg,image/webp,image/gif',
                  onChange: (event) => {
                    var file = event.target.files && event.target.files[0]
                    event.target.value = ''
                    if (file) chooseImage(file)
                  },
                }),
                h('button', { type: 'button', className: 'pv-pro-btn secondary', onClick: () => fileRef.current && fileRef.current.click() }, '选择图片'),
                fileName ? h('span', { className: 'pv-pro-hint' }, '已选择：' + fileName) : null,
                image ? h('button', {
                  type: 'button',
                  className: 'pv-pro-btn text',
                  onClick: () => {
                    setImage(null)
                    setFileName('')
                  },
                }, '清除图片') : null,
                h('span', { style: { flex: 1 } }),
                h('button', { type: 'button', className: 'pv-pro-btn primary', onClick: () => analyze() }, '开始整理'))) :
            phase === 'analyzing' ? h('div', { className: 'pv-pro-import-status' },
              h('span', { className: 'pv-pro-import-spinner' }),
              h('span', null, isNote
                ? '正在识别数据源并提炼手记草稿…'
                : (initialSource.mode === 'exact' ? '正在解析完整提示词…' : '正在识别数据源并生成提示词草稿…'))) :
              h('div', { className: 'pv-pro-import-review' },
                h('div', { className: 'pv-pro-label' }, '整理结果'),
                h('div', { className: 'pv-pro-import-source-meta' },
                  h('span', null, source ? (source.kind || '数据源') : '数据源'),
                  source && source.title ? h('span', null, source.title) : null,
                  source && source.url ? h('span', null, source.url) : null),
                source && source.excerpt ? h('div', { className: 'pv-pro-hint' }, source.excerpt + (source.excerpt.length >= 240 ? '…' : '')) : null,
                (draft && draft.warnings || []).map((warning, idx) => h('div', { className: 'pv-pro-import-warning', key: warning + '-' + idx }, warning)),
                h('label', { className: 'pv-pro-field' },
                  h('span', { className: 'pv-pro-label' }, '标题'),
                  h('input', { className: 'pv-pro-input', value: draft ? draft.title : '', onChange: (event) => setDraft({ ...draft, title: event.target.value }) })),
                h('div', { className: 'pv-pro-fieldrow' },
                  h('div', { className: 'pv-pro-field' },
                    h('span', { className: 'pv-pro-label' }, isNote ? '目录' : '分组'),
                    h(ChoiceSelect, {
                      value: draft ? draft.categoryId || '' : '',
                      options: props.categoryOptions,
                      onChange: (value) => setDraft({ ...draft, categoryId: value }),
                    })),
                  h('label', { className: 'pv-pro-field' },
                    h('span', { className: 'pv-pro-label' }, '标签'),
                    h('input', {
                      className: 'pv-pro-input',
                      value: tagsText,
                      placeholder: isNote ? '用逗号分隔，例如：Claude, 编程, 避坑' : '用逗号分隔，例如：文案, 润色',
                      onChange: (event) => setTagsText(event.target.value),
                    }))),
                h('label', { className: 'pv-pro-field grow' },
                  h('span', { className: 'pv-pro-label' }, isNote ? '手记正文' : '提示词正文'),
                  h('textarea', {
                    className: 'pv-pro-textarea',
                    value: draft ? draft.content : '',
                    onChange: (event) => setDraft({ ...draft, content: event.target.value }),
                  })),
                isNote ? h('label', { className: 'pv-pro-check' },
                  h('input', {
                    type: 'checkbox',
                    checked: Boolean(draft && draft.pinned),
                    onChange: (event) => setDraft({ ...draft, pinned: event.target.checked }),
                  }),
                  '置顶这条使用手记') : null),
            error ? h('div', { className: 'pv-pro-import-warning' }, error) : null),
          h('footer', { className: 'pv-pro-dialogfoot' },
            h('span', { className: 'grow' }, initialSource.mode === 'exact' ? '正文不会经过 AI 改写' : '确认前不会保存或同步'),
            h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: saving, onClick: props.onClose }, '取消'),
            (phase === 'review' || phase === 'analyzing') ? h('button', {
              type: 'button',
              className: 'pv-pro-btn secondary',
              disabled: phase === 'analyzing',
              onClick: () => analyze(),
            }, phase === 'analyzing' ? '整理中…' : '重新整理') : null,
            phase === 'review' ? h('button', { type: 'button', className: 'pv-pro-btn primary', disabled: saving, onClick: saveDraft }, saving ? '保存中…' : (isNote ? '添加到手记' : '添加到词库')) : null)))
    }

    /* --- components/dialogs.js --- */
    function LinkModeDialog(props) {
      var info = props.info || {}
      var dialogRef = useDialogFocus()
      var busyRef = useRef(Boolean(props.busy))
      var cancelRef = useRef(props.onCancel)
      busyRef.current = Boolean(props.busy)
      cancelRef.current = props.onCancel

      useEffect(() => {
        function onKey(event) {
          if (event.key === 'Escape' && !busyRef.current && typeof cancelRef.current === 'function') {
            cancelRef.current()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [])

      var readable = info.ok !== false && info.readable !== false
      var localKnown = typeof info.localCount === 'number'
      var localCount = Number(info.localCount) || 0
      var localNoteCount = Number(info.localNoteCount) || 0
      var remoteCount = Number(info.remoteCount) || 0
      var remoteNoteCount = Number(info.remoteNoteCount) || 0
      var hasNotes = localNoteCount > 0 || remoteNoteCount > 0
      var canOverwrite = Boolean(readable && info.overwriteAvailable)
      var blockedReason = !readable
        ? (info.message || '远端读取失败')
        : (info.reason || '远端不是标准词库结构')

      return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget && !props.busy) props.onCancel() } },
        h('section', { className: 'pv-pro-modal pv-pro-confirm pv-pro-linkmode', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'pv-pro-linkmode-title', ref: dialogRef },
          h('div', {
            className: 'pv-pro-confirm-icon',
            style: { color: 'var(--accent)', background: 'var(--accent-pale)' },
          }, h(Icon, { name: 'external', size: 18 })),
          h('h2', { id: 'pv-pro-linkmode-title' }, '关联这张多维表格？'),
          h('div', { className: 'pv-pro-linkmode-counts' },
            h('div', { className: 'pv-pro-linkmode-count' },
              h('b', null, localKnown ? (localCount + ' 条' + (hasNotes ? ' · 手记 ' + localNoteCount + ' 条' : '')) : '未知'),
              h('span', null, '本地词库')),
            h('div', { className: 'pv-pro-linkmode-count' },
              h('b', null, readable ? (remoteCount + ' 条' + (hasNotes ? ' · 手记 ' + remoteNoteCount + ' 条' : '')) : '读取失败'),
              h('span', null, readable ? '远端词库（' + (Number(info.tableCount) || 0) + ' 张数据表）' : '远端词库'))),
          h('div', { className: 'pv-pro-linkmode-option' },
            h('strong', null, '合并'),
            h('span', null, '保留本地内容：远端记录拉回本地，本地记录推送到远端。')),
          h('div', { className: 'pv-pro-linkmode-option' },
            h('strong', null, '用远端覆盖本地'),
            h('span', null, '只改本地：关联后本地词库与远端完全一致。本地独有的内容会先备份再移除，不会向远端写入任何内容，也不改远端结构。')),
          canOverwrite ? null : h('div', { className: 'pv-pro-linkmode-blocked' }, '「用远端覆盖本地」不可用：' + blockedReason + '。本地数据和远端配置都不会改变。'),
          h('div', { className: 'pv-pro-confirm-actions' },
            h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: props.busy, onClick: props.onCancel }, '取消'),
            h('button', { type: 'button', className: 'pv-pro-btn primary', disabled: props.busy, onClick: () => props.onChoose('merge') }, props.busy ? '处理中…' : '合并'),
            h('button', {
              type: 'button',
              className: 'pv-pro-btn danger',
              disabled: props.busy || !canOverwrite,
              title: canOverwrite ? '' : blockedReason,
              onClick: () => props.onChoose('overwrite'),
            }, props.busy ? '处理中…' : '用远端覆盖本地'))))
    }

    function ConfirmDialog(props) {
      var dialogRef = useDialogFocus()
      var busyRef = useRef(Boolean(props.busy))
      var cancelRef = useRef(props.onCancel)
      busyRef.current = Boolean(props.busy)
      cancelRef.current = props.onCancel

      useEffect(() => {
        function onKey(event) {
          if (event.key === 'Escape' && !busyRef.current && typeof cancelRef.current === 'function') {
            cancelRef.current()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [])

      return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget && !props.busy) props.onCancel() } },
        h('section', { className: 'pv-pro-modal pv-pro-confirm', role: 'alertdialog', 'aria-modal': 'true', ref: dialogRef },
          h('div', {
            className: 'pv-pro-confirm-icon',
            style: props.danger === false ? { color: 'var(--accent)', background: 'var(--accent-pale)' } : undefined,
          }, h(Icon, { name: props.danger === false ? 'plus' : 'trash', size: 18 })),
          h('h2', null, props.title),
          h('p', null, props.description),
          h('div', { className: 'pv-pro-confirm-actions' },
            h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: props.busy, onClick: props.onCancel }, '取消'),
            h('button', { type: 'button', className: 'pv-pro-btn ' + (props.danger === false ? 'primary' : 'danger'), disabled: props.busy, onClick: props.onConfirm }, props.busy ? '处理中…' : props.confirmLabel))))
    }

    function NoticeDialog(props) {
      var dialogRef = useDialogFocus()
      var closeRef = useRef(props.onClose)
      closeRef.current = props.onClose

      useEffect(() => {
        function onKey(event) {
          if (event.key === 'Escape' && typeof closeRef.current === 'function') closeRef.current()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [])

      return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget) props.onClose() } },
        h('section', { className: 'pv-pro-modal pv-pro-confirm', role: 'alertdialog', 'aria-modal': 'true', ref: dialogRef },
          h('div', { className: 'pv-pro-confirm-icon' }, h(Icon, { name: 'close', size: 18 })),
          h('h2', null, props.title),
          h('p', null, props.description),
          h('div', { className: 'pv-pro-confirm-actions' },
            h('button', { type: 'button', className: 'pv-pro-btn primary', onClick: props.onClose }, props.confirmLabel || '知道了'))))
    }

    /* --- components/settings-dialog.js --- */
    function formatDuration(ms) {
      var value = Number(ms) || 0
      if (value <= 0) return ''
      if (value < 1000) return value + 'ms'
      return (value / 1000).toFixed(1) + 's'
    }

    function SettingsDialog(props) {
      var state = props.state || {}
      var lark = state.lark || {}
      var remote = state.remote || {}
      var settings = state.settings || {}
      var backup = state.backup || {}
      var remoteUrl = safeExternalUrl(remote.url)
      var syncEntries = useMemo(
        () => (Array.isArray(remote.syncLog) ? remote.syncLog.slice().reverse() : []),
        [remote.syncLog],
      )
      var urlHook = useState('')
      var url = urlHook[0]
      var setUrl = urlHook[1]
      var busyHook = useState('')
      var busy = busyHook[0]
      var setBusy = busyHook[1]
      var confirmNewHook = useState(false)
      var confirmNew = confirmNewHook[0]
      var setConfirmNew = confirmNewHook[1]
      var linkChoiceHook = useState(null)
      var linkChoice = linkChoiceHook[0]
      var setLinkChoice = linkChoiceHook[1]
      var backupDirHook = useState(backup.dir || '')
      var backupDir = backupDirHook[0]
      var setBackupDir = backupDirHook[1]
      var snapshotsHook = useState(Array.isArray(props.initialSnapshots) ? props.initialSnapshots : [])
      var snapshots = snapshotsHook[0]
      var setSnapshots = snapshotsHook[1]
      var snapshotsLoadingHook = useState(false)
      var snapshotsLoading = snapshotsLoadingHook[0]
      var setSnapshotsLoading = snapshotsLoadingHook[1]
      var restoreTargetHook = useState(null)
      var restoreTarget = restoreTargetHook[0]
      var setRestoreTarget = restoreTargetHook[1]
      var activeSectionHook = useState('sync')
      var activeSection = activeSectionHook[0]
      var setActiveSection = activeSectionHook[1]
      var logFilterHook = useState('all')
      var logFilter = logFilterHook[0]
      var setLogFilter = logFilterHook[1]
      var dialogRef = useDialogFocus()
      var contentRef = useRef(null)
      var sectionRefs = useRef({})
      var mountedRef = useRef(true)
      var busyRef = useRef('')
      var inFlightRef = useRef(Object.create(null))
      var snapshotsReqIdRef = useRef(0)
      var closeRef = useRef(props.onClose)
      closeRef.current = props.onClose

      useEffect(() => {
        mountedRef.current = true
        return () => { mountedRef.current = false }
      }, [])

      var currentBackupDir = String(backup.dir || '')
      var backupDirDirty = backupDir.trim() !== currentBackupDir
      var backupConfigured = backup.configured !== false
      var promptCount = Array.isArray(state.prompts) ? state.prompts.length : 0
      var noteCount = Array.isArray(state.notes) ? state.notes.length : 0

      var changedCount = useMemo(() => {
        var count = 0
        for (var i = 0; i < syncEntries.length; i += 1) {
          if (syncEntries[i] && syncEntries[i].ok !== false && syncEntries[i].changed) count += 1
        }
        return count
      }, [syncEntries])

      var errorCount = useMemo(() => {
        var count = 0
        for (var i = 0; i < syncEntries.length; i += 1) {
          if (syncEntries[i] && syncEntries[i].ok === false) count += 1
        }
        return count
      }, [syncEntries])

      var filteredEntries = useMemo(() => {
        if (logFilter === 'changed') {
          return syncEntries.filter((entry) => entry && entry.ok !== false && entry.changed)
        }
        if (logFilter === 'error') {
          return syncEntries.filter((entry) => entry && entry.ok === false)
        }
        return syncEntries
      }, [syncEntries, logFilter])

      var localSnapCount = useMemo(() => snapshots.filter((s) => s && s.kind !== 'remote').length, [snapshots])
      var remoteSnapCount = useMemo(() => snapshots.filter((s) => s && s.kind === 'remote').length, [snapshots])

      var syncStatus = useMemo(() => {
        if (!lark.installed) {
          return {
            tone: lark.checking ? 'warn' : 'idle',
            label: lark.checking ? '检测飞书 CLI 中…' : '未安装飞书 CLI',
          }
        }
        if (!lark.loggedIn) {
          return { tone: 'warn', label: '等待飞书授权' }
        }
        if (!remote.linked) {
          return { tone: 'idle', label: '仅本地模式' }
        }
        if (remote.lastError) {
          return { tone: 'error', label: '同步异常' }
        }
        if (remote.syncing || busy === 'sync') {
          return { tone: 'warn', label: '正在同步…' }
        }
        return {
          tone: 'ok',
          label: remote.lastSyncedAt ? '已连接 · ' + relativeTime(remote.lastSyncedAt) + '同步' : '已连接飞书',
        }
      }, [lark.installed, lark.checking, lark.loggedIn, remote.linked, remote.lastError, remote.syncing, remote.lastSyncedAt, busy])

      async function loadSnapshots() {
        if (typeof props.onListBackups !== 'function') return
        var reqId = snapshotsReqIdRef.current + 1
        snapshotsReqIdRef.current = reqId
        setSnapshotsLoading(true)
        try {
          var result = await props.onListBackups()
          if (mountedRef.current && reqId === snapshotsReqIdRef.current && result && Array.isArray(result.snapshots)) {
            setSnapshots(result.snapshots)
          }
        } catch (_) {
          /* Snapshot listing is best-effort inside settings. */
        } finally {
          if (mountedRef.current && reqId === snapshotsReqIdRef.current) setSnapshotsLoading(false)
        }
      }

      async function run(kind, operation) {
        if (inFlightRef.current[kind]) return
        inFlightRef.current[kind] = true
        busyRef.current = kind
        setBusy(kind)
        try {
          await operation()
        } catch (error) {
          if (typeof props.onToast === 'function') {
            props.onToast(error && error.message ? error.message : '设置失败')
          }
        } finally {
          delete inFlightRef.current[kind]
          if (busyRef.current === kind) {
            var remaining = Object.keys(inFlightRef.current)
            var nextBusy = remaining.length ? remaining[remaining.length - 1] : ''
            busyRef.current = nextBusy
            if (mountedRef.current) setBusy(nextBusy)
          }
        }
      }

      useEffect(() => {
        if (backup.dir) setBackupDir(backup.dir)
      }, [backup.dir])

      useEffect(() => {
        loadSnapshots()
      }, [backup.dir])

      useEffect(() => {
        function onKey(event) {
          if (event.key === 'Escape' && !busyRef.current && !confirmNew && !linkChoice && !restoreTarget) {
            if (typeof closeRef.current === 'function') closeRef.current()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [confirmNew, linkChoice, restoreTarget])

      // 关联前先只读探查远端：拿到本地/远端条数，以及「用远端覆盖本地」是否可用。
      async function requestLink(overrideUrl) {
        var target = String(overrideUrl !== undefined ? overrideUrl : url).trim()
        if (!target) return
        await run('inspect', async () => {
          var info = await props.onInspect(target)
          setLinkChoice({ url: target, info: info || { ok: false, message: '读取远端失败' } })
        })
      }

      function chooseLinkMode(mode) {
        var target = linkChoice
        setLinkChoice(null)
        if (!target) return
        run('link', async () => {
          await props.onLink(target.url, mode)
          setUrl('')
        })
      }

      function requestCreate() {
        if (remote.linked) {
          setConfirmNew(true)
          return
        }
        run('create', props.onCreate)
      }

      function saveBackupPath() {
        var trimmed = backupDir.trim()
        if (!trimmed || !backupDirDirty || busy === 'backup') return
        run('backup', async () => {
          var result = await props.onSettings({ backupDir: trimmed })
          if (!result || result.ok === false) throw new Error((result && result.message) || '备份目录保存失败')
          if (result.state && result.state.backup && result.state.backup.dir) {
            setBackupDir(result.state.backup.dir)
          }
          props.onToast('备份已迁移到新目录')
        })
      }

      function scrollToSection(sectionId) {
        setActiveSection(sectionId)
        var node = sectionRefs.current && sectionRefs.current[sectionId]
        if (node && typeof node.scrollIntoView === 'function') {
          node.scrollIntoView({ behavior: 'smooth', block: 'start' })
        }
      }

      function handleContentScroll() {
        var container = contentRef.current
        if (!container) return
        var order = ['sync', 'logs', 'backup', 'prefs']
        var containerTop = container.getBoundingClientRect().top
        var current = order[0]
        for (var i = 0; i < order.length; i += 1) {
          var el = sectionRefs.current[order[i]]
          if (!el) continue
          if (el.getBoundingClientRect().top - containerTop <= 48) {
            current = order[i]
          }
        }
        if (container.scrollTop + container.clientHeight >= container.scrollHeight - 12) {
          current = order[order.length - 1]
        }
        setActiveSection(current)
      }

      var navItems = [
        { id: 'sync', label: '云端同步', icon: 'cloud', dot: syncStatus.tone },
        { id: 'logs', label: '同步记录', icon: 'clock', badge: remote.linked && syncEntries.length > 0 ? String(syncEntries.length) : '' },
        { id: 'backup', label: '备份与灾备', icon: 'shield', badge: snapshots.length > 0 ? String(snapshots.length) : '' },
        { id: 'prefs', label: '通用偏好', icon: 'sliders' },
      ]

      var storeFilePath = '~/.dsh/feishu-prompt-library/store.json'

      return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget && !busy) props.onClose() } },
        h('section', {
          className: 'pv-pro-modal pv-pro-settings-modal',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': 'pv-pro-settings-title',
          ref: dialogRef,
        },
        h('header', { className: 'pv-pro-dialoghead' },
          h('div', { style: { flex: 1, minWidth: 0 } },
            h('div', { className: 'pv-pro-dialogtitle', id: 'pv-pro-settings-title' }, '设置'),
            h('div', { className: 'pv-pro-dialognote' }, '飞书同步连接、记录、灾备快照与本地偏好')),
          h('div', { className: 'pv-pro-settings-headmeta' },
            h('span', { className: 'pv-pro-settings-pill ' + syncStatus.tone },
              h('span', { className: 'pv-pro-settings-navdot ' + syncStatus.tone }),
              syncStatus.label),
            h('button', { type: 'button', className: 'pv-pro-iconbtn', title: '关闭', 'aria-label': '关闭设置', disabled: Boolean(busy), onClick: props.onClose }, h(Icon, { name: 'close', size: 17 })))),
        h('div', { className: 'pv-pro-settings-shell' },
          h('nav', { className: 'pv-pro-settings-nav', 'aria-label': '设置分组' },
            navItems.map((item) => h('button', {
              key: item.id,
              type: 'button',
              className: 'pv-pro-settings-navitem' + (activeSection === item.id ? ' active' : ''),
              'aria-current': activeSection === item.id ? 'location' : undefined,
              onClick: () => scrollToSection(item.id),
            },
            h(Icon, { name: item.icon, size: 15 }),
            h('span', { className: 'pv-pro-settings-navlabel' }, item.label),
            item.dot ? h('span', { className: 'pv-pro-settings-navdot ' + item.dot }) : null,
            item.badge ? h('span', { className: 'pv-pro-settings-navbadge' }, item.badge) : null)),
            h('div', { className: 'pv-pro-settings-navfoot' },
              h('span', { className: 'pv-pro-settings-statlabel' }, '本地词库'),
              h('span', { className: 'pv-pro-settings-stats' }, promptCount + ' 条提示词 · ' + noteCount + ' 条手记'))),
          h('div', {
            className: 'pv-pro-settings-content',
            ref: contentRef,
            onScroll: handleContentScroll,
          },
          /* ---- Section 1: 云端同步 ---- */
          h('section', {
            className: 'pv-pro-settings-group',
            id: 'pv-settings-sync',
            ref: (el) => { sectionRefs.current.sync = el },
          },
          h('div', { className: 'pv-pro-settings-grouphead' },
            h('div', { className: 'pv-pro-settings-grouptitle' },
              h(Icon, { name: 'cloud', size: 15 }),
              '云端同步')),
          h('div', { className: 'pv-pro-settings-card' },
            /* Block 1: 飞书 CLI 环境 */
            h('div', { className: 'pv-pro-settings-block' },
              h('div', { className: 'pv-pro-settings-row' },
                h('div', { className: 'pv-pro-settings-rowcopy' },
                  h('div', { className: 'pv-pro-settings-rowtitle' },
                    h(Icon, { name: 'terminal', size: 14 }),
                    '飞书 CLI',
                    h('span', {
                      className: 'pv-pro-settings-tag ' + (lark.installed
                        ? (lark.loggedIn ? 'ok' : 'warn')
                        : (lark.checking ? '' : 'warn')),
                    }, lark.installed
                      ? (lark.loggedIn ? '已授权' : '未登录')
                      : (lark.checking ? '检测中…' : '未安装')),
                    lark.installed && lark.version
                      ? h('span', { className: 'pv-pro-settings-tag mono' }, lark.version)
                      : null,
                    lark.installed && lark.userName
                      ? h('span', { className: 'pv-pro-settings-tag' }, lark.userName)
                      : null),
                  h('div', { className: 'pv-pro-settings-rowdesc' }, lark.installed
                    ? (lark.loggedIn
                      ? 'CLI 登录状态正常，支持双向同步飞书多维表格。'
                      : '请先完成飞书账号授权，授权后点击「我已登录」。')
                    : (lark.checking
                      ? '正在后台检测飞书 CLI 环境…'
                      : '未检测到 lark-cli，请先安装后再重新检测。'))),
                h('div', { className: 'pv-pro-inline' },
                  lark.installed && !lark.loggedIn
                    ? h('button', {
                      type: 'button',
                      className: 'pv-pro-btn primary',
                      disabled: busy === 'login',
                      onClick: () => run('login', props.onLogin),
                    }, busy === 'login' ? '获取中…' : '去授权')
                    : null,
                  lark.installed && !lark.loggedIn
                    ? h('button', {
                      type: 'button',
                      className: 'pv-pro-btn secondary',
                      disabled: busy === 'refresh',
                      onClick: () => run('refresh', props.onRefresh),
                    }, '我已登录')
                    : null,
                  (!lark.installed || lark.loggedIn)
                    ? h('button', {
                      type: 'button',
                      className: 'pv-pro-settings-mini ghost',
                      disabled: busy === 'refresh' || typeof props.onRefresh !== 'function',
                      onClick: () => run('refresh', props.onRefresh),
                      title: '重新检测飞书 CLI 与登录状态',
                    }, h(Icon, { name: 'refresh', size: 13 }), busy === 'refresh' ? '检测中…' : '重新检测')
                    : null)),
              !lark.installed
                ? h('div', { className: 'pv-pro-settings-cmdbar' },
                  h('code', null, INSTALL_COMMAND),
                  h('button', {
                    type: 'button',
                    className: 'pv-pro-settings-mini',
                    onClick: async () => {
                      var ok = await copyText(INSTALL_COMMAND)
                      props.onToast(ok ? '安装命令已复制' : '复制失败')
                    },
                  }, h(Icon, { name: 'copy', size: 12 }), '复制安装命令'))
                : null),

            /* Block 2: 远程多维表格 */
            h('div', { className: 'pv-pro-settings-block' },
              h('div', { className: 'pv-pro-settings-row' },
                h('div', { className: 'pv-pro-settings-rowcopy' },
                  h('div', { className: 'pv-pro-settings-rowtitle' },
                    '远程多维表格',
                    h('span', {
                      className: 'pv-pro-settings-tag ' + (!remote.linked
                        ? ''
                        : (remote.lastError ? 'error' : (remote.syncing ? 'warn' : 'ok'))),
                    }, !remote.linked ? '未关联' : (remote.lastError ? '同步异常' : (remote.syncing ? '同步中…' : '已关联')))),
                  h('div', {
                    className: 'pv-pro-settings-rowdesc',
                    title: remote.lastSyncedAt ? new Date(Number(remote.lastSyncedAt)).toLocaleString() : '',
                  }, remote.linked
                    ? (remote.lastSyncedAt ? '上次同步 ' + relativeTime(remote.lastSyncedAt) + (settings.autoSync ? '，自动同步已开启。' : '，自动同步已关闭。') : '已关联，尚未完成首次同步。')
                    : '尚未关联多维表格，提示词与手记目前仅保存在本机。')),
                remote.linked
                  ? h('button', {
                    type: 'button',
                    className: 'pv-pro-btn primary',
                    disabled: busy === 'sync' || Boolean(remote.syncing),
                    onClick: () => run('sync', props.onSync),
                  },
                  h('span', { className: (busy === 'sync' || remote.syncing) ? 'pv-pro-spin' : '' }, h(Icon, { name: 'refresh', size: 14 })),
                  (busy === 'sync' || remote.syncing) ? '同步中…' : '立即同步')
                  : null),
              remote.linked && remote.lastError
                ? h('div', { className: 'pv-pro-settings-alert', role: 'alert' },
                  h(Icon, { name: 'warning', size: 14 }),
                  h('span', null, '最近一次同步失败：' + remote.lastError))
                : null,
              remote.linked && remoteUrl
                ? h('div', { className: 'pv-pro-settings-basebar' },
                  h(Icon, { name: 'link', size: 14 }),
                  h('a', {
                    className: 'pv-pro-settings-baseurl',
                    href: remoteUrl,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                    title: remoteUrl,
                  }, remoteUrl),
                  h('div', { className: 'pv-pro-settings-baseactions' },
                    h('a', {
                      className: 'pv-pro-settings-mini',
                      href: remoteUrl,
                      target: '_blank',
                      rel: 'noopener noreferrer',
                    }, h(Icon, { name: 'external', size: 12 }), '打开'),
                    h('button', {
                      type: 'button',
                      className: 'pv-pro-settings-mini',
                      onClick: async () => {
                        var ok = await copyText(remoteUrl)
                        props.onToast(ok ? '已复制多维表格链接' : '复制失败')
                      },
                    }, h(Icon, { name: 'copy', size: 12 }), '复制'),
                    h('button', {
                      type: 'button',
                      className: 'pv-pro-settings-mini ghost',
                      disabled: busy === 'inspect' || busy === 'link',
                      title: '重新探查当前多维表格，可选择合并或用远端覆盖本地',
                      onClick: () => requestLink(remote.url),
                    }, busy === 'inspect' ? '读取中…' : '重新关联')))
                : null),

            /* Block 3: 关联或新建同步表 */
            h('div', { className: 'pv-pro-settings-block' },
              h('div', { className: 'pv-pro-settings-subhead' },
                h('span', { className: 'pv-pro-settings-sublabel' }, remote.linked ? '切换至其他多维表格' : '关联已有飞书多维表格')),
              h('div', { className: 'pv-pro-inline' },
                h('input', {
                  className: 'pv-pro-input',
                  placeholder: remote.linked ? '粘贴新的多维表格链接（/base/…）' : '粘贴多维表格链接（/base/…）',
                  value: url,
                  onChange: (event) => setUrl(event.target.value),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter' && url.trim() && busy !== 'link' && busy !== 'inspect') {
                      event.preventDefault()
                      requestLink()
                    }
                  },
                }),
                h('button', {
                  type: 'button',
                  className: 'pv-pro-btn ' + (url.trim() ? 'primary' : 'secondary'),
                  disabled: busy === 'link' || busy === 'inspect' || !url.trim(),
                  onClick: () => requestLink(),
                }, busy === 'inspect' ? '读取远端中…' : busy === 'link' ? '关联中…' : '关联')),
              h('div', { className: 'pv-pro-settings-row' },
                h('div', { className: 'pv-pro-settings-rowcopy' },
                  h('div', { className: 'pv-pro-settings-rowdesc' }, remote.linked
                    ? '在飞书中另建独立词库表，原表不受影响，仅切换同步目标。'
                    : '还没有现成的多维表格？可一键在飞书中新建并完成首次同步。')),
                h('button', {
                  type: 'button',
                  className: 'pv-pro-btn secondary',
                  disabled: busy === 'create',
                  onClick: requestCreate,
                }, h(Icon, { name: 'plus', size: 13 }), busy === 'create' ? '创建并切换中…' : '新建并切换同步表'))))),

          /* ---- Section 2: 同步记录 ---- */
          h('section', {
            className: 'pv-pro-settings-group',
            id: 'pv-settings-logs',
            ref: (el) => { sectionRefs.current.logs = el },
          },
          h('div', { className: 'pv-pro-settings-grouphead' },
            h('div', { className: 'pv-pro-settings-grouptitle' },
              h(Icon, { name: 'clock', size: 15 }),
              '同步记录'),
            remote.linked && syncEntries.length > 0
              ? h('div', { className: 'pv-pro-settings-seg', role: 'tablist', 'aria-label': '筛选同步记录' },
                h('button', {
                  type: 'button',
                  role: 'tab',
                  'aria-selected': logFilter === 'all' ? 'true' : 'false',
                  className: 'pv-pro-settings-segbtn' + (logFilter === 'all' ? ' active' : ''),
                  onClick: () => setLogFilter('all'),
                }, '全部 ' + syncEntries.length),
                h('button', {
                  type: 'button',
                  role: 'tab',
                  'aria-selected': logFilter === 'changed' ? 'true' : 'false',
                  className: 'pv-pro-settings-segbtn' + (logFilter === 'changed' ? ' active' : ''),
                  onClick: () => setLogFilter('changed'),
                }, '有变化' + (changedCount > 0 ? ' ' + changedCount : '')),
                h('button', {
                  type: 'button',
                  role: 'tab',
                  'aria-selected': logFilter === 'error' ? 'true' : 'false',
                  className: 'pv-pro-settings-segbtn' + (logFilter === 'error' ? ' active' : ''),
                  onClick: () => setLogFilter('error'),
                }, '异常' + (errorCount > 0 ? ' ' + errorCount : '')))
              : null),
          h('div', { className: 'pv-pro-settings-card' },
            !remote.linked
              ? h('div', { className: 'pv-pro-settings-block' },
                h('div', { className: 'pv-pro-settings-empty' },
                  h(Icon, { name: 'clock', size: 15 }),
                  '关联多维表格后开始记录同步详情。'))
              : syncEntries.length === 0
                ? h('div', { className: 'pv-pro-settings-block' },
                  h('div', { className: 'pv-pro-settings-empty' },
                    h(Icon, { name: 'clock', size: 15 }),
                    '还没有同步记录。'))
                : filteredEntries.length === 0
                  ? h('div', { className: 'pv-pro-settings-block' },
                    h('div', { className: 'pv-pro-settings-empty' },
                      h(Icon, { name: 'clock', size: 15 }),
                      logFilter === 'error' ? '没有失败记录，同步状态良好。' : '当前筛选条件下暂无记录。'))
                  : h('div', { className: 'pv-pro-synclog', role: 'list' }, filteredEntries.map(function (entry, index) {
                    var isError = entry.ok === false
                    var isChanged = !isError && Boolean(entry.changed)
                    var durationText = formatDuration(entry.durationMs)
                    return h('div', {
                      key: String(entry.at) + '-' + index,
                      className: 'pv-pro-synclogrow' + (isError ? ' error' : (isChanged ? ' changed' : '')),
                      role: 'listitem',
                      title: new Date(Number(entry.at)).toLocaleString()
                        + (entry.durationMs ? ' · 耗时 ' + Number(entry.durationMs) + ' ms' : ''),
                    },
                    h('span', { className: 'pv-pro-synclogdot' + (isError ? ' error' : (isChanged ? ' changed' : '')) }),
                    h('span', { className: 'pv-pro-synclogtime' }, formatSyncTime(entry.at)),
                    h('span', { className: 'pv-pro-synclogreason' }, syncReasonLabel(entry.reason)),
                    h('span', { className: 'pv-pro-synclogdetail' }, syncChangeLabel(entry)),
                    durationText ? h('span', { className: 'pv-pro-synclogdur' }, durationText) : null)
                  })),
            remote.linked
              ? h('div', { className: 'pv-pro-settings-cardfoot' },
                h('span', { className: 'pv-pro-hint' }, '共 ' + (Number(remote.syncTotal) || 0) + ' 次同步 · 本地保留 ' + syncEntries.length + ' 条（上限 100）'))
              : null)),

          /* ---- Section 3: 备份与灾备 ---- */
          h('section', {
            className: 'pv-pro-settings-group',
            id: 'pv-settings-backup',
            ref: (el) => { sectionRefs.current.backup = el },
          },
          h('div', { className: 'pv-pro-settings-grouphead' },
            h('div', { className: 'pv-pro-settings-grouptitle' },
              h(Icon, { name: 'shield', size: 15 }),
              '备份与灾备')),
          h('div', { className: 'pv-pro-settings-card' },
            /* Block 1: 灾备快照 */
            h('div', { className: 'pv-pro-settings-block' },
              h('div', { className: 'pv-pro-sectionhead' },
                h('div', { className: 'pv-pro-settings-rowtitle' },
                  '灾备快照',
                  h('span', { className: 'pv-pro-settings-tag' },
                    snapshots.length > 0
                      ? ('本地 ' + localSnapCount + '/3 · 远端 ' + remoteSnapCount + '/3')
                      : '本地/远端各最多 3 份')),
                h('button', {
                  type: 'button',
                  className: 'pv-pro-btn text pv-pro-snaprefresh',
                  disabled: snapshotsLoading || busy === 'restore',
                  onClick: loadSnapshots,
                },
                h('span', { className: snapshotsLoading ? 'pv-pro-spin' : '' }, h(Icon, { name: 'refresh', size: 12 })),
                snapshotsLoading ? '刷新中…' : '刷新')),
              h('div', { className: 'pv-pro-settings-rowdesc' }, '发生覆盖或批量删除前自动保留快照。恢复仅覆盖本地数据，不会自动推送到飞书，确认无误后再手动同步。'),
              snapshots.length === 0
                ? h('div', { className: 'pv-pro-settings-empty' },
                  h(Icon, { name: 'shield', size: 15 }),
                  snapshotsLoading ? '正在加载快照…' : '暂无灾备快照。')
                : h('div', { className: 'pv-pro-snaplist', role: 'list' }, snapshots.map(function (snap) {
                  var isRemote = snap.kind === 'remote'
                  var countText = (Number(snap.promptCount) || 0) + ' 条提示词'
                    + (Number(snap.noteCount) > 0 ? ' · ' + Number(snap.noteCount) + ' 条手记' : '')
                  return h('div', { key: snap.id, className: 'pv-pro-snaprow', role: 'listitem' },
                    h('span', { className: 'pv-pro-snapbadge' + (isRemote ? ' remote' : ' local') }, isRemote ? '远端覆盖前' : '本地覆盖前'),
                    h('span', { className: 'pv-pro-snaptime', title: new Date(Number(snap.createdAt)).toLocaleString() }, formatSyncTime(snap.createdAt)),
                    h('span', { className: 'pv-pro-snapcount' }, countText),
                    h('button', {
                      type: 'button',
                      className: 'pv-pro-btn secondary pv-pro-snapbtn',
                      disabled: busy === 'restore' || typeof props.onRestoreBackup !== 'function',
                      onClick: () => setRestoreTarget(snap),
                    }, '恢复到本地'))
                }))),

            /* Block 2: 备份目录 */
            h('div', { className: 'pv-pro-settings-block' },
              h('div', { className: 'pv-pro-sectionhead' },
                h('div', { className: 'pv-pro-settings-rowtitle' },
                  '备份目录',
                  h('span', { className: 'pv-pro-settings-tag' + (backupConfigured ? ' ok' : '') },
                    backupConfigured ? '自定义目录' : '默认目录')),
                h('span', { className: 'pv-pro-hint' }, '常规备份与灾备快照各最多保留 3 份')),
              h('div', { className: 'pv-pro-inline' },
                h('input', {
                  className: 'pv-pro-input pv-pro-settings-mono',
                  value: backupDir,
                  placeholder: '绝对路径，或 ~/backups',
                  onChange: (event) => setBackupDir(event.target.value),
                  onKeyDown: (event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      saveBackupPath()
                    }
                  },
                }),
                h('button', {
                  type: 'button',
                  className: 'pv-pro-btn ' + (backupDirDirty ? 'primary' : 'secondary'),
                  disabled: busy === 'backup' || !backupDir.trim() || !backupDirDirty,
                  onClick: saveBackupPath,
                }, busy === 'backup' ? '迁移中…' : '保存路径')),
              h('div', { className: 'pv-pro-inline' },
                h('button', {
                  type: 'button',
                  className: 'pv-pro-btn secondary',
                  disabled: busy === 'backup' || busy === 'openBackup',
                  onClick: () => run('openBackup', async () => {
                    await props.onOpenBackup()
                    props.onToast('已打开备份目录')
                  }),
                }, h(Icon, { name: 'folder', size: 13 }), busy === 'openBackup' ? '打开中…' : '打开目录'),
                h('button', {
                  type: 'button',
                  className: 'pv-pro-btn secondary',
                  disabled: busy === 'backup' || busy === 'openBackup' || (!backupConfigured && !backupDirDirty),
                  onClick: () => run('backup', async () => {
                    var result = await props.onSettings({ backupDir: '' })
                    if (!result || result.ok === false) throw new Error((result && result.message) || '恢复默认失败')
                    if (result.state && result.state.backup && result.state.backup.dir) {
                      setBackupDir(result.state.backup.dir)
                    }
                    props.onToast('已恢复默认备份目录')
                  }),
                }, '恢复默认'))),

            /* Block 3: 本地数据位置 */
            h('div', { className: 'pv-pro-settings-block' },
              h('div', { className: 'pv-pro-settings-subhead' },
                h('span', { className: 'pv-pro-settings-sublabel' }, '本地数据文件')),
              h('div', { className: 'pv-pro-settings-pathrow' },
                h('span', { className: 'pv-pro-settings-path', title: storeFilePath }, storeFilePath),
                h('button', {
                  type: 'button',
                  className: 'pv-pro-settings-mini',
                  onClick: async () => {
                    var ok = await copyText(storeFilePath)
                    props.onToast(ok ? '已复制数据文件路径' : '复制失败')
                  },
                }, h(Icon, { name: 'copy', size: 12 }), '复制路径'))))),

          /* ---- Section 4: 通用偏好 ---- */
          h('section', {
            className: 'pv-pro-settings-group',
            id: 'pv-settings-prefs',
            ref: (el) => { sectionRefs.current.prefs = el },
          },
          h('div', { className: 'pv-pro-settings-grouphead' },
            h('div', { className: 'pv-pro-settings-grouptitle' },
              h(Icon, { name: 'sliders', size: 15 }),
              '通用偏好')),
          h('div', { className: 'pv-pro-settings-card' },
            h('label', { className: 'pv-pro-settings-toggle' },
              h('div', { className: 'pv-pro-settings-rowcopy' },
                h('div', { className: 'pv-pro-settings-rowtitle' }, '本地与远端自动同步'),
                h('div', { className: 'pv-pro-settings-rowdesc' }, '统一控制以下双向同步时机，保存后立即生效。'),
                h('div', { className: 'pv-pro-settings-rowdesc' }, '远端变更：打开或切回词库、窗口重新获得焦点、页面重新可见时检查（面板触发有 15 秒冷却时间）。'),
                h('div', { className: 'pv-pro-settings-rowdesc' }, '提示词：新建、编辑、快速收藏、导入确认、手记转提示词、删除。'),
                h('div', { className: 'pv-pro-settings-rowdesc' }, '使用手记：新建、编辑、快速记录、命令记录、导入确认、置顶或取消置顶、删除。'),
                h('div', { className: 'pv-pro-settings-rowdesc' }, '目录：提示词目录新建、重命名、删除；手记目录重命名或删除且影响已有手记。'),
                h('div', { className: 'pv-pro-settings-rowdesc' }, '后台：合并连续编辑、自动同步期间发生的后续变更，以及检测到远端表丢失后的自动恢复。'),
                h('div', { className: 'pv-pro-settings-rowdesc' }, '关闭后，本地仍正常保存，待执行的自动同步会取消，进行中的同步会完成。立即同步、合并关联和新建同步表仍可主动同步。')),
              h('span', { className: 'pv-pro-switch' },
                h('input', {
                  type: 'checkbox',
                  role: 'switch',
                  checked: Boolean(settings.autoSync),
                  'aria-label': '本地与远端自动同步',
                  disabled: Boolean(busy),
                  onChange: (event) => {
                    var checked = event.target.checked
                    return run('autoSync', () => props.onSettings({ autoSync: checked }))
                  },
                }),
                h('span', { className: 'pv-pro-switch-track', 'aria-hidden': 'true' }))),
            h('label', { className: 'pv-pro-settings-toggle' },
              h('div', { className: 'pv-pro-settings-rowcopy' },
                h('div', { className: 'pv-pro-settings-rowtitle' }, '复制时包含标题'),
                h('div', { className: 'pv-pro-settings-rowdesc' }, settings.copyMode === 'title+content'
                  ? '当前模式：点击卡片「复制」时将标题与正文合并复制。'
                  : '当前模式：点击卡片「复制」时仅复制提示词正文。')),
              h('span', { className: 'pv-pro-switch' },
                h('input', {
                  type: 'checkbox',
                  role: 'switch',
                  checked: settings.copyMode === 'title+content',
                  disabled: Boolean(busy),
                  onChange: (event) => {
                    var nextMode = event.target.checked ? 'title+content' : 'content'
                    return run('copyMode', () => props.onSettings({ copyMode: nextMode }))
                  },
                }),
                h('span', { className: 'pv-pro-switch-track', 'aria-hidden': 'true' }))))))),
        linkChoice ? h(LinkModeDialog, {
          info: linkChoice.info,
          busy: busy === 'link',
          onCancel: () => setLinkChoice(null),
          onChoose: chooseLinkMode,
        }) : null,
        confirmNew ? h(ConfirmDialog, {
          title: '新建并切换同步表？',
          description: '将在飞书中新建一张独立的 Base，把当前本地词库同步过去，并把后续自动同步目标切换到新表。现有远程表不会被删除，但会停止自动同步。',
          confirmLabel: '新建并切换',
          danger: false,
          busy: busy === 'create',
          onCancel: () => setConfirmNew(false),
          onConfirm: () => {
            setConfirmNew(false)
            run('create', props.onCreate)
          },
        }) : null,
        restoreTarget ? h(ConfirmDialog, {
          title: '恢复这份快照到本地？',
          description: '将用这份' + (restoreTarget.kind === 'remote' ? '远端覆盖前' : '本地覆盖前') + '快照（'
            + (Number(restoreTarget.promptCount) || 0) + ' 条提示词'
            + (Number(restoreTarget.noteCount) > 0 ? '、' + Number(restoreTarget.noteCount) + ' 条使用手记' : '')
            + '）替换当前本地词库。恢复前会自动备份当前本地数据，且不会自动推送到飞书，确认无误后再点击「立即同步」。',
          confirmLabel: '确认恢复',
          danger: true,
          busy: busy === 'restore',
          onCancel: () => setRestoreTarget(null),
          onConfirm: () => {
            var target = restoreTarget
            setRestoreTarget(null)
            run('restore', async () => {
              await props.onRestoreBackup(target.id)
              await loadSnapshots()
            })
          },
        }) : null))
    }

    /* --- app.js --- */
    function App() {
      var stateHook = useState(null)
      var state = stateHook[0]
      var setState = stateHook[1]
      var loadErrorHook = useState('')
      var loadError = loadErrorHook[0]
      var setLoadError = loadErrorHook[1]
      var filterHook = useState({ categoryId: 'all', query: '', sort: 'updated' })
      var filter = filterHook[0]
      var setFilter = filterHook[1]
      var editorHook = useState(null)
      var editor = editorHook[0]
      var setEditor = editorHook[1]
      var settingsHook = useState(false)
      var settingsOpen = settingsHook[0]
      var setSettingsOpen = settingsHook[1]
      var importRequestHook = useState(null)
      var importRequest = importRequestHook[0]
      var setImportRequest = importRequestHook[1]
      var dismissedErrorHook = useState('')
      var dismissedError = dismissedErrorHook[0]
      var setDismissedError = dismissedErrorHook[1]
      var confirmHook = useState(null)
      var confirmDialog = confirmHook[0]
      var setConfirmDialog = confirmHook[1]
      var confirmBusyHook = useState(false)
      var confirmBusy = confirmBusyHook[0]
      var setConfirmBusy = confirmBusyHook[1]
      var aiAlertHook = useState(null)
      var aiAlertDialog = aiAlertHook[0]
      var setAiAlertDialog = aiAlertHook[1]
      var noticeHook = useState('')
      var notice = noticeHook[0]
      var setNotice = noticeHook[1]
      var authorizingHook = useState(false)
      var authorizing = authorizingHook[0]
      var setAuthorizing = authorizingHook[1]
      var discoveredHook = useState([])
      var discoveredBases = discoveredHook[0]
      var setDiscoveredBases = discoveredHook[1]
      var discoveredDismissedHook = useState(false)
      var discoveredDismissed = discoveredDismissedHook[0]
      var setDiscoveredDismissed = discoveredDismissedHook[1]
      var linkingDiscoveredHook = useState(false)
      var linkingDiscovered = linkingDiscoveredHook[0]
      var setLinkingDiscovered = linkingDiscoveredHook[1]
      var modeHook = useState('prompts')
      var mode = modeHook[0]
      var setMode = modeHook[1]
      var noteFilterHook = useState({ view: 'all', categoryId: 'all', tag: '', query: '' })
      var noteFilter = noteFilterHook[0]
      var setNoteFilter = noteFilterHook[1]
      var noteEditorHook = useState(null)
      var noteEditor = noteEditorHook[0]
      var setNoteEditor = noteEditorHook[1]
      var pinningHook = useState({})
      var pinningNotes = pinningHook[0]
      var setPinningNotes = pinningHook[1]
      var pinningRef = useRef(Object.create(null))
      var confirmBusyRef = useRef(false)
      var authorizingRef = useRef(false)
      var syncingActionRef = useRef(false)
      var linkingDiscoveredRef = useRef(false)
      var toastTimer = useRef(null)
      var latestRevisionRef = useRef(-1)
      var latestStateSeqRef = useRef(-1)
      var loadingRef = useRef(false)
      var discoverRequestedRef = useRef(false)

      var platform = currentPlatform()
      var shortcutSave = shortcutLabel(platform, '↵')
      var shortcutEditor = shortcutLabel(platform, 'S')

      function applyState(nextState) {
        if (!nextState || !Array.isArray(nextState.prompts)) return
        var rev = Number(nextState.revision) || 0
        var seq = Number(nextState.stateSeq)
        var hasSeq = Number.isFinite(seq) && seq > 0
        if (rev < latestRevisionRef.current) return
        if (rev === latestRevisionRef.current && hasSeq) {
          if (seq <= latestStateSeqRef.current) return
        }
        latestRevisionRef.current = rev
        if (hasSeq) latestStateSeqRef.current = seq
        setState(nextState)
      }

      function toast(text) {
        setNotice(text)
        if (toastTimer.current) clearTimeout(toastTimer.current)
        toastTimer.current = setTimeout(() => setNotice(''), 2000)
      }

      async function load() {
        if (loadingRef.current) return
        loadingRef.current = true
        try {
          var data = await api('/state')
          if (data && Array.isArray(data.prompts)) {
            applyState(data)
            setLoadError('')
          }
        } catch (error) {
          setLoadError(error.message)
        } finally {
          loadingRef.current = false
        }
      }

      async function refreshLark(force) {
        try {
          var result = await api('/lark/status' + (force ? '?force=1' : ''), {})
          if (!result || !result.state) return
          applyState(result.state)
        } catch (_) {
          /* The local library remains usable when CLI status detection fails. */
        }
      }

      async function refreshAll() {
        await load()
        await refreshLark(true)
      }

      useEffect(() => {
        load()
        refreshLark(true)
        function pollIfVisible() {
          if (typeof document !== 'undefined' && document.hidden === true) return
          load()
        }
        function onVisibility() {
          if (typeof document !== 'undefined' && document.hidden !== true) load()
        }
        var timer = setInterval(pollIfVisible, 5000)
        if (typeof document !== 'undefined' && document.addEventListener) {
          document.addEventListener('visibilitychange', onVisibility)
        }
        return () => {
          clearInterval(timer)
          if (typeof document !== 'undefined' && document.removeEventListener) {
            document.removeEventListener('visibilitychange', onVisibility)
          }
          if (toastTimer.current) clearTimeout(toastTimer.current)
        }
      }, [])

      useEffect(() => {
        if (!state || !state.remote || !state.remote.syncing) return undefined
        var timer = setInterval(load, 800)
        return () => clearInterval(timer)
      }, [Boolean(state && state.remote && state.remote.syncing)])

      useEffect(() => {
        if (!state || state.remote.linked || !state.lark || !state.lark.installed || !state.lark.loggedIn) {
          if (state && state.remote && state.remote.linked && discoveredBases.length) setDiscoveredBases([])
          return undefined
        }
        if (discoverRequestedRef.current) return undefined
        discoverRequestedRef.current = true
        var alive = true
        api('/remote/discover').then((data) => {
          if (alive && data && Array.isArray(data.matches) && data.matches.length) {
            setDiscoveredBases(data.matches)
          }
        }).catch(() => {})
        return () => { alive = false }
      }, [Boolean(state && state.remote && state.remote.linked), Boolean(state && state.lark && state.lark.installed && state.lark.loggedIn)])

      useEffect(() => {
        function onSync(event) {
          var synced = event && event.detail
          if (!synced) return
          if (synced.state) applyState(synced.state)
          if (synced.ok && (synced.recreated || synced.created > 0 || synced.deleted > 0)) {
            setNotice(syncSuccessMessage(synced))
            if (toastTimer.current) clearTimeout(toastTimer.current)
            toastTimer.current = setTimeout(() => setNotice(''), 2400)
          }
        }
        window.addEventListener('feishu-library-sync-complete', onSync)
        return () => window.removeEventListener('feishu-library-sync-complete', onSync)
      }, [])

      useEffect(() => {
        if (!state || importRequest) return undefined
        var alive = true
        var checking = false
        async function claimPending() {
          if (checking) return
          if (typeof document !== 'undefined' && document.hidden === true) return
          checking = true
          try {
            var pending = await api('/import/pending')
            if (!pending || !pending.pending || !pending.pending.id) return
            var claimed = await api('/import/pending/' + encodeURIComponent(pending.pending.id) + '/claim', {})
            if (alive && claimed && claimed.draft) {
              if (claimed.draft.kind === 'note') setMode('notes')
              else if (claimed.draft.kind === 'prompt') setMode('prompts')
              setImportRequest(claimed.draft)
            }
          } catch (_) {
            /* A second client or expiry can consume the draft first. */
          } finally {
            checking = false
          }
        }
        claimPending()
        var timer = setInterval(claimPending, 900)
        return () => {
          alive = false
          clearInterval(timer)
        }
      }, [Boolean(state), Boolean(importRequest)])

      useEffect(() => {
        function onKey(event) {
          if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
            event.preventDefault()
            var search = document.querySelector('.pv-pro-search input')
            if (search) search.focus()
          }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [])

      var categories = (state && state.categories) || []
      var noteCategories = (state && state.noteCategories) || []
      var prompts = (state && state.prompts) || []
      var notes = (state && state.notes) || []
      var categoryOptions = useMemo(
        () => [{ value: '', label: '未分类' }].concat(categories.map((cat) => ({ value: cat.id, label: cat.name }))),
        [categories],
      )
      var noteCategoryOptions = useMemo(
        () => [{ value: '', label: '未分类' }].concat(noteCategories.map((cat) => ({ value: cat.id, label: cat.name }))),
        [noteCategories],
      )
      var categoryNameMap = useMemo(() => {
        var map = Object.create(null)
        for (var i = 0; i < categories.length; i += 1) {
          if (categories[i] && categories[i].id) map[categories[i].id] = categories[i].name || ''
        }
        return map
      }, [categories])
      var noteCategoryNameMap = useMemo(() => {
        var map = Object.create(null)
        for (var i = 0; i < noteCategories.length; i += 1) {
          if (noteCategories[i] && noteCategories[i].id) map[noteCategories[i].id] = noteCategories[i].name || ''
        }
        return map
      }, [noteCategories])

      function categoryName(id) {
        return (id && categoryNameMap[id]) || ''
      }

      function noteCategoryName(id) {
        return (id && noteCategoryNameMap[id]) || ''
      }

      var hasUncategorizedPrompts = useMemo(() => hasUncategorizedItems(prompts, categories), [prompts, categories])
      var hasUncategorizedNotes = useMemo(() => hasUncategorizedItems(notes, noteCategories), [notes, noteCategories])

      useEffect(() => {
        if (filter.categoryId === 'all') return
        if (filter.categoryId === UNCATEGORIZED_ID) {
          if (!hasUncategorizedPrompts) setFilter((prev) => ({ ...prev, categoryId: 'all' }))
          return
        }
        var exists = categories.some((cat) => cat.id === filter.categoryId)
        if (!exists) setFilter((prev) => ({ ...prev, categoryId: 'all' }))
      }, [categories, filter.categoryId, hasUncategorizedPrompts])

      var visible = useMemo(() => {
        var query = filter.query.trim().toLowerCase()
        var categoryIdSet = buildCategoryIdSet(categories)
        return prompts.filter((prompt) => {
          if (filter.categoryId === UNCATEGORIZED_ID) {
            if (!isItemUncategorized(prompt, categoryIdSet)) return false
          } else if (filter.categoryId !== 'all' && prompt.categoryId !== filter.categoryId) {
            return false
          }
          if (!query) return true
          return (String(prompt.title || '') + ' ' + String(prompt.content || '') + ' ' + (prompt.tags || []).join(' ')).toLowerCase().indexOf(query) >= 0
        }).sort((a, b) => filter.sort === 'title'
          ? String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN')
          : (b.updatedAt || 0) - (a.updatedAt || 0))
      }, [prompts, categories, filter.categoryId, filter.query, filter.sort])

      useEffect(() => {
        if (!noteFilter.tag) return
        var exists = notes.some((note) => Array.isArray(note.tags) && note.tags.indexOf(noteFilter.tag) >= 0)
        if (!exists) setNoteFilter((prev) => ({ ...prev, tag: '' }))
      }, [notes, noteFilter.tag])

      useEffect(() => {
        if (noteFilter.categoryId === 'all') return
        if (noteFilter.categoryId === UNCATEGORIZED_ID) {
          if (!hasUncategorizedNotes) setNoteFilter((prev) => ({ ...prev, categoryId: 'all' }))
          return
        }
        var exists = noteCategories.some((cat) => cat.id === noteFilter.categoryId)
        if (!exists) setNoteFilter((prev) => ({ ...prev, categoryId: 'all' }))
      }, [noteCategories, noteFilter.categoryId, hasUncategorizedNotes])

      var visibleNotes = useMemo(() => {
        var query = noteFilter.query.trim().toLowerCase()
        var noteCategoryIdSet = buildCategoryIdSet(noteCategories)
        return notes.filter((note) => {
          if (noteFilter.tag) {
            if (!Array.isArray(note.tags) || note.tags.indexOf(noteFilter.tag) < 0) return false
          } else if (noteFilter.categoryId === UNCATEGORIZED_ID) {
            if (!isItemUncategorized(note, noteCategoryIdSet)) return false
          } else if (noteFilter.categoryId !== 'all') {
            if ((note.categoryId || '') !== noteFilter.categoryId) return false
          } else if (noteFilter.view === 'pinned' && !note.pinned) {
            return false
          }
          if (!query) return true
          var catName = noteCategoryName(note.categoryId)
          return (String(note.title || '') + ' ' + String(note.content || '') + ' ' + catName + ' ' + (note.tags || []).join(' ')).toLowerCase().indexOf(query) >= 0
        }).sort((a, b) => {
          var pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
          if (pinDiff !== 0) return pinDiff
          return (b.updatedAt || 0) - (a.updatedAt || 0)
        })
      }, [notes, noteCategories, noteFilter.view, noteFilter.categoryId, noteFilter.tag, noteFilter.query])

      async function copyPrompt(prompt) {
        var modeSetting = (state && state.settings && state.settings.copyMode) || 'content'
        var text = modeSetting === 'title+content'
          ? String(prompt.title || '') + '\n\n' + String(prompt.content || '')
          : String(prompt.content || '')
        var ok = await copyText(text)
        toast(ok ? '已复制到剪贴板' : '复制失败，请打开提示词手动复制')
      }

      async function copyNote(note) {
        var text = note.title
          ? String(note.title) + '\n\n' + String(note.content || '')
          : String(note.content || '')
        var ok = await copyText(text)
        toast(ok ? '已复制到剪贴板' : '复制失败，请打开手记手动复制')
      }

      async function savePrompt(input) {
        try {
          if (!String(input.content || '').trim()) {
            toast('正文不能为空')
            return
          }
          var payload = buildPromptPayload(input)
          var aiFailure = null
          if (!payload.title || (!payload.categoryId && hasSelectableCategories(categoryOptions))) {
            var enriched = await enrichMissingMetadata('prompt', payload, categoryOptions)
            payload.title = enriched.title
            payload.categoryId = enriched.categoryId
            if (enriched.aiFailed) aiFailure = formatAiMetadataFailure('prompt', enriched.aiError)
          }
          var promoted = Boolean(editor && editor.promotedFromNote)
          payload.title = String(payload.title || '').slice(0, 30)
          var data = await api('/prompt', { prompt: payload })
          assertApiOk(data, '保存失败', applyState)
          setEditor(null)
          if (aiFailure) {
            toast('已按未设置标题和分类保存')
            setAiAlertDialog(aiFailure)
          } else if (promoted) {
            setMode('prompts')
            toast('已转为提示词并保存到词库')
          } else {
            toast(input.id ? '修改已保存并同步' : '提示词已收藏')
          }
        } catch (error) {
          toast('保存失败：' + error.message)
        }
      }

      async function saveNote(input) {
        try {
          if (!String(input.content || '').trim()) {
            toast('手记内容不能为空')
            return
          }
          var payload = buildNotePayload(input)
          var aiFailure = null
          if (!payload.title || (!payload.categoryId && hasSelectableCategories(noteCategoryOptions))) {
            var enriched = await enrichMissingMetadata('note', payload, noteCategoryOptions)
            payload.title = enriched.title
            payload.categoryId = enriched.categoryId
            if (enriched.aiFailed) aiFailure = formatAiMetadataFailure('note', enriched.aiError)
          }
          var data = await api('/note', { note: payload })
          assertApiOk(data, '保存失败', applyState)
          setNoteEditor(null)
          if (aiFailure) {
            toast('已按未设置标题和分类保存')
            setAiAlertDialog(aiFailure)
          } else {
            toast(input.id ? '手记已更新' : '已记入使用手记')
          }
        } catch (error) {
          toast('保存失败：' + error.message)
        }
      }

      async function togglePinNote(note) {
        if (!note || !note.id || pinningRef.current[note.id]) return
        pinningRef.current[note.id] = true
        setPinningNotes((prev) => ({ ...prev, [note.id]: true }))
        try {
          var nextPinned = !note.pinned
          var payload = buildNotePayload({ ...note, pinned: nextPinned })
          var data = await api('/note', { note: payload })
          assertApiOk(data, '操作失败', applyState)
          toast(nextPinned ? '已置顶' : '已取消置顶')
        } catch (error) {
          toast('操作失败：' + error.message)
        } finally {
          delete pinningRef.current[note.id]
          setPinningNotes((prev) => {
            var next = { ...prev }
            delete next[note.id]
            return next
          })
        }
      }

      function promoteNoteToPrompt(note) {
        setEditor({
          promotedFromNote: true,
          prompt: {
            id: '',
            title: note.title || '',
            content: note.content || '',
            categoryId: '',
            tags: Array.isArray(note.tags) ? note.tags : [],
          },
        })
      }

      async function deleteConfirmed() {
        if (!confirmDialog || confirmBusyRef.current) return
        var target = confirmDialog
        confirmBusyRef.current = true
        setConfirmBusy(true)
        try {
          var data
          if (target.kind === 'prompt') {
            data = await api('/prompt/delete', { id: target.item.id })
          } else if (target.kind === 'note') {
            data = await api('/note/delete', { id: target.item.id })
          } else if (target.kind === 'note-category') {
            data = await api('/note-category', { action: 'delete', id: target.item.id })
          } else {
            data = await api('/category', { action: 'delete', id: target.item.id })
          }
          assertApiOk(data, '删除失败', applyState)
          if (target.kind === 'note-category') {
            setNoteFilter((prev) => (prev.categoryId === target.item.id ? { ...prev, categoryId: 'all' } : prev))
          } else if (target.kind === 'category') {
            setFilter((prev) => (prev.categoryId === target.item.id ? { ...prev, categoryId: 'all' } : prev))
          }
          toast(target.kind === 'prompt'
            ? '提示词已删除'
            : (target.kind === 'note'
              ? '使用手记已删除'
              : (target.kind === 'note-category' ? '目录已删除，手记已移到未分类' : '目录已删除，提示词已移到未分类')))
          setConfirmDialog(null)
        } catch (error) {
          toast('删除失败：' + error.message)
        } finally {
          confirmBusyRef.current = false
          setConfirmBusy(false)
        }
      }

      async function createCategory(name) {
        try {
          var data = await api('/category', { action: 'create', name: name })
          assertApiOk(data, '创建目录失败', applyState)
          toast('目录已创建')
        } catch (error) {
          toast('创建目录失败：' + error.message)
        }
      }

      async function renameCategory(id, name) {
        try {
          var data = await api('/category', { action: 'rename', id: id, name: name })
          assertApiOk(data, '重命名失败', applyState)
          toast('目录名称已更新')
        } catch (error) {
          toast('重命名失败：' + error.message)
        }
      }

      async function createNoteCategory(name) {
        try {
          var data = await api('/note-category', { action: 'create', name: name })
          assertApiOk(data, '创建目录失败', applyState)
          toast('目录已创建')
        } catch (error) {
          toast('创建目录失败：' + error.message)
        }
      }

      async function renameNoteCategory(id, name) {
        try {
          var data = await api('/note-category', { action: 'rename', id: id, name: name })
          assertApiOk(data, '重命名失败', applyState)
          toast('目录名称已更新')
        } catch (error) {
          toast('重命名失败：' + error.message)
        }
      }

      async function updateSettings(patch) {
        try {
          var data = await api('/settings', patch)
          if (data.state) applyState(data.state)
          if (!data.ok) throw new Error(data.message || '保存设置失败')
          return data
        } catch (error) {
          toast('设置失败：' + error.message)
          return { ok: false, message: error.message }
        }
      }

      async function openBackupDirectory() {
        var data = await api('/backup/open', {})
        if (!data || data.ok === false) throw new Error((data && data.message) || '打开备份目录失败')
        return data
      }

      async function listBackupSnapshots() {
        var data = await api('/backup/snapshots')
        if (!data || data.ok === false) throw new Error((data && data.message) || '读取灾备快照失败')
        return data
      }

      async function restoreBackupSnapshot(id) {
        var data = await api('/backup/restore', { id: id })
        if (!data || data.ok === false) throw new Error((data && data.message) || '恢复快照失败')
        if (data.state) applyState(data.state)
        var parts = [(Number(data.restoredPrompts) || 0) + ' 条提示词']
        if (Number(data.restoredNotes) > 0) parts.push(Number(data.restoredNotes) + ' 条手记')
        toast('已从快照恢复到本地（' + parts.join('、') + '），确认无误后可点击「立即同步」')
        return data
      }

      // 只读探查远端：任何失败都转成 { ok: false, message }，交给关联弹窗提示并禁用覆盖。
      async function inspectRemote(url) {
        try {
          var data = await api('/remote/inspect', { url: url })
          return data || { ok: false, message: '读取远端失败' }
        } catch (error) {
          return { ok: false, message: error && error.message ? error.message : '读取远端失败' }
        }
      }

      async function linkRemote(url, modeChoice) {
        var chosen = modeChoice === 'overwrite' ? 'overwrite' : 'merge'
        try {
          var data = await api('/remote/link', { url: url, mode: chosen })
          if (data.state) applyState(data.state)
          if (!data.ok) {
            toast(data.message || '关联失败')
          } else if (chosen === 'overwrite') {
            var removed = Number(data.removedLocal) || 0
            var removedNotes = Number(data.removedLocalNotes) || 0
            var removedParts = []
            if (removed) removedParts.push(removed + ' 条提示词')
            if (removedNotes) removedParts.push(removedNotes + ' 条使用手记')
            toast('已用远端覆盖本地词库'
              + (removedParts.length ? '，本地独有的 ' + removedParts.join('、') + '已备份并移除' : '')
              + (data.backupPath ? '（备份：' + data.backupPath + '）' : ''))
          } else {
            toast('已关联并同步')
          }
        } catch (error) {
          toast('关联失败：' + error.message)
        }
      }

      async function createRemote() {
        try {
          var data = await api('/remote/create', {})
          if (data.state) applyState(data.state)
          toast(data.ok ? '已新建并关联多维表格' : (data.message || '创建失败'))
        } catch (error) {
          toast('创建失败：' + error.message)
        }
      }

      async function syncNow() {
        if (syncingActionRef.current) return
        syncingActionRef.current = true
        toast('正在同步…')
        try {
          var data = await api('/sync', { reason: 'manual' })
          if (data.state) applyState(data.state)
          toast(data.ok ? syncSuccessMessage({ ...data, reason: mode === 'notes' ? 'note-save' : 'manual' }) : ('同步失败：' + (data.message || '')))
        } catch (error) {
          toast('同步失败：' + error.message)
        } finally {
          syncingActionRef.current = false
        }
      }

      async function startLogin() {
        if (authorizingRef.current) return
        authorizingRef.current = true
        setAuthorizing(true)
        try {
          var data = await api('/lark/login', {})
          if (data.ok && data.url) {
            var safeLoginUrl = safeExternalUrl(data.url)
            if (!safeLoginUrl) {
              toast('授权链接格式无效')
              return
            }
            window.open(safeLoginUrl, '_blank', 'noopener,noreferrer')
            toast('已打开飞书授权页面')
          } else {
            toast(data.message || '获取授权链接失败')
          }
        } catch (error) {
          toast('获取授权链接失败：' + error.message)
        } finally {
          authorizingRef.current = false
          setAuthorizing(false)
        }
      }

      if (!state) {
        return h('div', { className: 'pv-pro' },
          h('div', { className: 'pv-pro-loading' }, loadError ? '加载失败：' + loadError : '正在加载飞书云词库…'))
      }

      var activePromptCategoryName = filter.categoryId === UNCATEGORIZED_ID
        ? '未分类'
        : (filter.categoryId !== 'all' ? categoryName(filter.categoryId) : '')
      var promptsEyebrow = (filter.categoryId === 'all'
        ? 'ALL PROMPTS'
        : (filter.categoryId === UNCATEGORIZED_ID ? 'UNCATEGORIZED' : activePromptCategoryName.toUpperCase()))
        + ' / ' + (filter.sort === 'title' ? '标题排序' : '最近更新')
      var promptsTitle = filter.categoryId === 'all' ? '把好用的表达，留在这里。' : activePromptCategoryName
      var defaultPromptCategoryId = (filter.categoryId === 'all' || filter.categoryId === UNCATEGORIZED_ID) ? '' : filter.categoryId
      var defaultNoteCategoryId = (noteFilter.categoryId === 'all' || noteFilter.categoryId === UNCATEGORIZED_ID) ? '' : noteFilter.categoryId
      var autoSyncEnabled = Boolean(state.settings && state.settings.autoSync)

      var activeNoteCategoryName = noteFilter.categoryId === UNCATEGORIZED_ID
        ? '未分类'
        : (noteFilter.categoryId !== 'all' ? noteCategoryName(noteFilter.categoryId) : '')
      var notesEyebrow = noteFilter.tag
        ? '#' + noteFilter.tag + ' / 使用手记'
        : (noteFilter.categoryId === UNCATEGORIZED_ID
          ? 'UNCATEGORIZED / 使用手记'
          : (activeNoteCategoryName
            ? activeNoteCategoryName.toUpperCase() + ' / 使用手记'
            : (noteFilter.view === 'pinned' ? 'PINNED / 已置顶' : 'USAGE NOTES / 使用手记')))
      var notesTitle = noteFilter.tag
        ? '#' + noteFilter.tag
        : (activeNoteCategoryName
          ? activeNoteCategoryName
          : (noteFilter.view === 'pinned' ? '已置顶的使用手记' : '把 AI 用顺手的经验，随手记下来。'))

      return h('div', { className: 'pv-pro' },
        h('header', { className: 'pv-pro-topbar' },
          h('div', { className: 'pv-pro-brand' },
            h('span', { className: 'pv-pro-logo' }, h(PromptIcon, { size: 18 })),
            h('div', { style: { minWidth: 0 } },
              h('div', { className: 'pv-pro-brand-name' }, '飞书云词库'),
              h('div', { className: 'pv-pro-brand-meta' }, 'Private collection'))),
          h('div', { className: 'pv-pro-topmain' },
            h('label', { className: 'pv-pro-search' },
              h(Icon, { name: 'search', size: 15 }),
              h('span', { className: 'sr-only' }, mode === 'notes' ? '搜索使用手记' : '搜索提示词'),
              h('input', {
                type: 'search',
                placeholder: mode === 'notes' ? '搜索手记内容、标题或标签' : '搜索标题、正文或标签',
                value: mode === 'notes' ? noteFilter.query : filter.query,
                onChange: (event) => mode === 'notes'
                  ? setNoteFilter({ ...noteFilter, query: event.target.value })
                  : setFilter({ ...filter, query: event.target.value }),
                onKeyDown: (event) => {
                  if (event.key !== 'Escape') return
                  var current = mode === 'notes' ? noteFilter.query : filter.query
                  if (current) {
                    event.preventDefault()
                    if (mode === 'notes') setNoteFilter({ ...noteFilter, query: '' })
                    else setFilter({ ...filter, query: '' })
                  } else if (event.currentTarget && typeof event.currentTarget.blur === 'function') {
                    event.currentTarget.blur()
                  }
                },
              }))),
          h('div', { className: 'pv-pro-topactions' },
            h('button', {
              type: 'button',
              className: 'pv-pro-btn secondary sync-now',
              'aria-label': '立即同步',
              disabled: Boolean(state.remote.syncing),
              onClick: syncNow,
            }, h(Icon, { name: 'refresh', size: 18 }), h('span', { className: 'sync-label' }, state.remote.syncing ? '同步中…' : '立即同步')),
            h('button', {
              type: 'button',
              className: 'pv-pro-btn secondary import-action',
              'aria-label': '智能整理',
              onClick: () => {
                setImportRequest({
                  kind: mode === 'notes' ? 'note' : 'prompt',
                  mode: 'organize',
                  source: { kind: 'auto', mode: 'organize', value: '' },
                })
              },
            }, h(Icon, { name: 'edit', size: 13 }), h('span', { className: 'import-label' }, '智能整理')),
            mode === 'prompts'
              ? h('button', {
                type: 'button',
                className: 'pv-pro-btn primary',
                'aria-label': '新建提示词',
                onClick: () => setEditor({ prompt: null }),
              }, h(Icon, { name: 'plus', size: 14 }), h('span', { className: 'new-label' }, '新建提示词'))
              : h('button', {
                type: 'button',
                className: 'pv-pro-btn primary',
                'aria-label': '记一条手记',
                onClick: () => setNoteEditor({ note: null }),
              }, h(Icon, { name: 'plus', size: 14 }), h('span', { className: 'new-label' }, '记一条手记')))),
        h(Banner, {
          lark: state.lark,
          remote: state.remote,
          localState: state.localState,
          discoveredBases: discoveredBases,
          discoveredDismissed: discoveredDismissed,
          linkingDiscovered: linkingDiscovered,
          dismissedError: dismissedError,
          authorizing: authorizing,
          onRefresh: refreshAll,
          onLogin: startLogin,
          onSettings: () => setSettingsOpen(true),
          onSync: syncNow,
          onSyncDiscovered: async (url) => {
            if (linkingDiscoveredRef.current) return
            linkingDiscoveredRef.current = true
            setLinkingDiscovered(true)
            try {
              await linkRemote(url, 'merge')
            } finally {
              linkingDiscoveredRef.current = false
              setLinkingDiscovered(false)
            }
          },
          onDismissDiscovered: () => setDiscoveredDismissed(true),
          onDismissError: () => setDismissedError(state.remote.lastError),
          onToast: toast,
        }),
        h('div', { className: 'pv-pro-workspace' },
          h(CategoryRail, {
            mode: mode,
            categories: categories,
            noteCategories: noteCategories,
            prompts: prompts,
            notes: notes,
            active: filter.categoryId,
            noteView: noteFilter.view,
            noteCategoryId: noteFilter.categoryId,
            noteTag: noteFilter.tag,
            remote: state.remote,
            autoSync: autoSyncEnabled,
            localState: state.localState,
            onModeChange: (nextMode) => setMode(nextMode),
            onSelect: (categoryId) => setFilter({ ...filter, categoryId: categoryId }),
            onSelectNoteAll: () => setNoteFilter({ ...noteFilter, view: 'all', categoryId: 'all', tag: '' }),
            onSelectNotePinned: () => setNoteFilter({ ...noteFilter, view: 'pinned', categoryId: 'all', tag: '' }),
            onSelectNoteCategory: (categoryId) => setNoteFilter({ ...noteFilter, view: 'all', categoryId: categoryId, tag: '' }),
            onSelectNoteTag: (tag) => setNoteFilter({ ...noteFilter, tag: tag }),
            onCreateCategory: createCategory,
            onRenameCategory: renameCategory,
            onDeleteCategory: (cat) => setConfirmDialog({ kind: 'category', item: cat }),
            onCreateNoteCategory: createNoteCategory,
            onRenameNoteCategory: renameNoteCategory,
            onDeleteNoteCategory: (cat) => setConfirmDialog({ kind: 'note-category', item: cat }),
            onSettings: () => setSettingsOpen(true),
          }),
          mode === 'prompts'
            ? h('main', { className: 'pv-pro-main' },
              h('div', { className: 'pv-pro-scroll' },
                h('div', { className: 'pv-pro-contenthead' },
                  h('div', { className: 'pv-pro-titlewrap' },
                    h('p', { className: 'pv-pro-eyebrow' }, promptsEyebrow),
                    h('h1', { className: 'pv-pro-title' }, promptsTitle),
                    h('p', { className: 'pv-pro-subtitle' }, !state.remote.linked
                      ? visible.length + ' 条提示词 · ' + (state.localState === 'fresh-empty' ? '当前仅本地初始化（暂无远程数据）' : '仅本地数据，尚未关联飞书远程文档')
                      : visible.length + ' 条提示词 · 本地自动保存，' + (autoSyncEnabled ? '自动同步至飞书' : '自动同步已关闭'))),
                  h(ChoiceSelect, { value: filter.sort, options: SORT_OPTIONS, onChange: (value) => setFilter({ ...filter, sort: value }), small: true, label: '排序' })),
                visible.length
                  ? h('section', { className: 'pv-pro-grid' },
                    visible.map((prompt, index) => h(PromptCard, {
                      key: prompt.id,
                      prompt: prompt,
                      index: index,
                      categoryName: categoryName(prompt.categoryId),
                      onEdit: (item) => setEditor({ prompt: item }),
                      onCopy: copyPrompt,
                      onDelete: (item) => setConfirmDialog({ kind: 'prompt', item: item }),
                    })))
                  : h('section', { className: 'pv-pro-empty' },
                    h('div', null,
                      h('strong', null, prompts.length ? '没有匹配的提示词' : '还没有提示词'),
                      prompts.length ? '换个关键词，或者从底部收藏一条新的。' : '从底部快速收藏第一条提示词。'))),
              h(QuickCapture, {
                categoryId: defaultPromptCategoryId,
                categoryOptions: categoryOptions,
                shortcutSave: shortcutSave,
                onState: (next) => applyState(next),
                onToast: toast,
                onAiFailure: setAiAlertDialog,
              }))
            : h('main', { className: 'pv-pro-main' },
              h('div', { className: 'pv-pro-scroll' },
                h('div', { className: 'pv-pro-contenthead' },
                  h('div', { className: 'pv-pro-titlewrap' },
                    h('p', { className: 'pv-pro-eyebrow' }, notesEyebrow),
                    h('h1', { className: 'pv-pro-title' }, notesTitle),
                    h('p', { className: 'pv-pro-subtitle' }, !state.remote.linked
                      ? visibleNotes.length + ' 条使用手记 · 仅本地保存，尚未关联飞书'
                      : visibleNotes.length + ' 条使用手记 · 本地自动保存，' + (autoSyncEnabled ? '自动同步至飞书「使用手记」数据表' : '自动同步已关闭'))),
                  noteFilter.tag
                    ? h('button', {
                      type: 'button',
                      className: 'pv-pro-btn secondary',
                      onClick: () => setNoteFilter({ ...noteFilter, tag: '' }),
                    }, '清除标签筛选')
                    : null),
                visibleNotes.length
                  ? h('section', { className: 'pv-pro-grid' },
                    visibleNotes.map((note, index) => h(NoteCard, {
                      key: note.id,
                      note: note,
                      index: index,
                      categoryName: noteCategoryName(note.categoryId),
                      activeTag: noteFilter.tag,
                      pinning: Boolean(pinningNotes[note.id]),
                      onEdit: (item) => setNoteEditor({ note: item }),
                      onCopy: copyNote,
                      onTogglePin: togglePinNote,
                      onPromote: promoteNoteToPrompt,
                      onDelete: (item) => setConfirmDialog({ kind: 'note', item: item }),
                      onSelectTag: (tag) => setNoteFilter({ ...noteFilter, tag: noteFilter.tag === tag ? '' : tag }),
                    })))
                  : h('section', { className: 'pv-pro-empty' },
                    h('div', null,
                      h('strong', null, notes.length ? '没有匹配的使用手记' : '还没有使用手记'),
                      notes.length
                        ? '换个关键词或切换筛选，或者在底部随手记一条新的。'
                        : '平时和 AI 协作踩过的坑、总结的顺手技巧，随时在底部写一句，也支持在对话里用 /save-note 记录。'))),
              h(NoteQuickCapture, {
                categoryId: defaultNoteCategoryId,
                categoryOptions: noteCategoryOptions,
                shortcutSave: shortcutSave,
                onState: (next) => applyState(next),
                onToast: toast,
                onAiFailure: setAiAlertDialog,
              }))),
        editor ? h(EditorDrawer, {
          prompt: editor.prompt,
          categoryOptions: categoryOptions,
          defaultCategory: defaultPromptCategoryId,
          shortcutSave: shortcutEditor,
          onClose: () => setEditor(null),
          onSave: savePrompt,
          onToast: toast,
        }) : null,
        noteEditor ? h(NoteEditorDrawer, {
          note: noteEditor.note,
          autoSync: autoSyncEnabled && state.remote.linked,
          categoryOptions: noteCategoryOptions,
          defaultCategory: defaultNoteCategoryId,
          shortcutSave: shortcutEditor,
          onClose: () => setNoteEditor(null),
          onSave: saveNote,
          onToast: toast,
        }) : null,
        importRequest ? h(ImportPanel, {
          request: importRequest,
          categoryOptions: importRequest.kind === 'note' ? noteCategoryOptions : categoryOptions,
          defaultCategory: importRequest.kind === 'note' ? defaultNoteCategoryId : defaultPromptCategoryId,
          onClose: () => setImportRequest(null),
          onState: (next) => applyState(next),
          onToast: toast,
        }) : null,
        settingsOpen ? h(SettingsDialog, {
          state: state,
          onClose: () => setSettingsOpen(false),
          onRefresh: refreshAll,
          onLogin: startLogin,
          onInspect: inspectRemote,
          onLink: linkRemote,
          onCreate: createRemote,
          onSync: syncNow,
          onSettings: updateSettings,
          onOpenBackup: openBackupDirectory,
          onListBackups: listBackupSnapshots,
          onRestoreBackup: restoreBackupSnapshot,
          onToast: toast,
        }) : null,
        confirmDialog ? h(ConfirmDialog, {
          title: confirmDialog.kind === 'prompt'
            ? '删除这条提示词？'
            : (confirmDialog.kind === 'note' ? '删除这条使用手记？' : '删除这个目录？'),
          description: confirmDialog.kind === 'prompt'
            ? '「' + (confirmDialog.item.title || '未命名提示词') + '」会从本机删除。' + (state.remote.linked ? (autoSyncEnabled ? '远端删除将自动同步。' : '远端删除将在下次同步时处理。') : '') + '此操作无法撤销。'
            : (confirmDialog.kind === 'note'
              ? '这条使用手记会从本机删除。' + (state.remote.linked ? (autoSyncEnabled ? '远端删除将自动同步。' : '远端删除将在下次同步时处理。') : '') + '此操作无法撤销。'
              : (confirmDialog.kind === 'note-category'
                ? '「' + confirmDialog.item.name + '」目录下的使用手记会保留，并移到未分类。'
                : '「' + confirmDialog.item.name + '」目录下的提示词会保留，并移到未分类。')),
          confirmLabel: '确认删除',
          busy: confirmBusy,
          onCancel: () => setConfirmDialog(null),
          onConfirm: deleteConfirmed,
        }) : null,
        aiAlertDialog ? h(NoticeDialog, {
          title: aiAlertDialog.title,
          description: aiAlertDialog.description,
          onClose: () => setAiAlertDialog(null),
        }) : null,
        notice ? h('div', { className: 'pv-pro-toast', role: 'status' }, notice) : null)
    }

    function startPendingImportWatcher(ctx) {
      if (!ctx.layout || typeof ctx.layout.selectPanel !== 'function') return () => {}
      var disposed = false
      var checking = false
      var openedId = ''
      async function check() {
        if (checking || disposed) return
        if (typeof document !== 'undefined' && document.hidden === true) return
        checking = true
        try {
          var result = await api('/import/pending')
          var pending = result && result.pending
          if (pending && pending.id && pending.id !== openedId) {
            openedId = pending.id
            try { ctx.layout.selectPanel(PANEL_ID) } catch (_) {}
          }
          if (!pending) openedId = ''
        } catch (_) {
          /* The panel remains usable if a pending lookup fails. */
        } finally {
          checking = false
        }
      }
      check()
      var timer = setInterval(check, 850)
      return () => {
        disposed = true
        clearInterval(timer)
      }
    }

    function createActivityPublisher(publish) {
      var disposed = false
      var running = false
      var pending = null

      async function drain() {
        if (running) return
        running = true
        try {
          while (!disposed && pending) {
            var next = pending
            pending = null
            await publish(next.active, next.runSync)
          }
        } finally {
          running = false
        }
      }

      return {
        send(active, runSync) {
          if (disposed) return Promise.resolve()
          var nextActive = Boolean(active)
          var keepRunSync = Boolean(pending && pending.active && pending.runSync && nextActive)
          pending = { active: nextActive, runSync: Boolean(runSync) || keepRunSync }
          return drain()
        },
        dispose() {
          disposed = true
          pending = null
        },
      }
    }

    function startPanelActivityWatcher(ctx) {
      if (!ctx.layout || !ctx.layout.panelInfo) return () => {}
      var disposed = false
      var lastActive = false
      var panelSyncInFlight = false
      var lastPanelSyncAttemptAt = 0
      var clientId = 'panel-' + (
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
      )

      function triggerPanelOpenSync() {
        if (disposed || panelSyncInFlight) return
        var now = Date.now()
        if (lastPanelSyncAttemptAt > 0 && now - lastPanelSyncAttemptAt < PANEL_OPEN_SYNC_COOLDOWN_MS) return
        panelSyncInFlight = true
        lastPanelSyncAttemptAt = now
        api('/sync', { reason: 'panel-open' }).then((synced) => {
          if (disposed) return
          if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
            window.dispatchEvent(new CustomEvent('feishu-library-sync-complete', { detail: synced }))
          }
        }).catch(() => {
          /* Sync failures are rendered by the panel's normal status polling. */
        }).finally(() => {
          panelSyncInFlight = false
        })
      }

      var publisher = createActivityPublisher(async function publish(active, runSync) {
        try {
          var activity = await api('/activity', { active: active, clientId: clientId })
          if (!disposed && shouldRunActivitySync(active && runSync, activity)) {
            triggerPanelOpenSync()
          }
        } catch (_) {
          /* Sync failures are rendered by the panel's normal status polling. */
        }
      })

      function update() {
        var active = false
        try {
          active = isPluginSurfaceActive(ctx.layout.panelInfo.getSnapshot(), document)
        } catch (_) {}
        if (active !== lastActive) {
          var entering = active && !lastActive
          lastActive = active
          publisher.send(active, entering)
        } else if (active) {
          publisher.send(true, false)
        }
      }

      var unsubscribe = typeof ctx.layout.panelInfo.subscribe === 'function'
        ? ctx.layout.panelInfo.subscribe(update)
        : () => {}
      window.addEventListener('focus', update)
      window.addEventListener('blur', update)
      document.addEventListener('visibilitychange', update)
      update()
      var heartbeat = setInterval(update, 10000)
      return () => {
        disposed = true
        publisher.dispose()
        clearInterval(heartbeat)
        unsubscribe()
        window.removeEventListener('focus', update)
        window.removeEventListener('blur', update)
        document.removeEventListener('visibilitychange', update)
        api('/activity', { active: false, clientId: clientId }).catch(() => {})
      }
    }

    function apply(ctx) {
      ensureStyle()
      if (ctx.slots && ctx.slots.inject) {
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, App))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 20,
          label: () => '飞书云词库',
          locale: NS,
        }, PromptIcon))
      }
      if (ctx.effect) ctx.effect(() => startPendingImportWatcher(ctx), 'feishu-prompt-library: pending imports')
      if (ctx.effect) ctx.effect(() => startPanelActivityWatcher(ctx), 'feishu-prompt-library: panel activity')
    }

    exports.apply = apply
    exports.App = App
    exports.Banner = Banner
    exports.CategoryRail = CategoryRail
    exports.UNCATEGORIZED_ID = UNCATEGORIZED_ID
    exports.hasUncategorizedItems = hasUncategorizedItems
    exports.createActivityPublisher = createActivityPublisher
    exports.inject = ['slots', 'layout']
    exports.name = 'feishu-prompt-library'
    exports.buildPromptPayload = buildPromptPayload
    exports.buildNotePayload = buildNotePayload
    exports.extractInlineTags = extractInlineTags
    exports.isPluginSurfaceActive = isPluginSurfaceActive
    exports.shouldRunActivitySync = shouldRunActivitySync
    exports.shouldShowSyncError = shouldShowSyncError
    exports.syncSuccessMessage = syncSuccessMessage
    exports.syncReasonLabel = syncReasonLabel
    exports.syncChangeLabel = syncChangeLabel
    exports.formatSyncTime = formatSyncTime
    exports.PromptIcon = PromptIcon
    exports.PromptCardMenu = PromptCardMenu
    exports.NoteCard = NoteCard
    exports.NoteCardMenu = NoteCardMenu
    exports.NoteQuickCapture = NoteQuickCapture
    exports.QuickCapture = QuickCapture
    exports.NoteEditorDrawer = NoteEditorDrawer
    exports.ImportPanel = ImportPanel
    exports.readCaptureDraft = readCaptureDraft
    exports.saveCaptureDraft = saveCaptureDraft
    exports.clearCaptureDraft = clearCaptureDraft
    exports.restoreCaptureCategory = restoreCaptureCategory
    exports.SettingsDialog = SettingsDialog
    exports.LinkModeDialog = LinkModeDialog
    exports.NoticeDialog = NoticeDialog
    exports.enrichMissingMetadata = enrichMissingMetadata
    exports.shouldCollapseCapture = shouldCollapseCapture
    exports.trapDialogKey = trapDialogKey
    exports.shortcutLabel = shortcutLabel
    return module.exports
  },
})
