// ─────────────────────────────────────────────────────────────────────────────
// 样式：统一注入一次 <style>，类名一律 wfo- 前缀。
// 视觉对齐 Ant Design 5：控件圆角 6px、卡片 8px、黑色低透明度描边、品牌蓝、
// Ant 语义色（success / warning / error / processing）与 4px 节奏的间距。
// ─────────────────────────────────────────────────────────────────────────────

var WFO_CSS = `
.wfo-page {
  flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden;
  color: var(--wfo-text);
  background: var(--wfo-bg);
  font-size: 14px; line-height: 1.5714;
  --wfo-font: var(--dsw-font, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Helvetica Neue', Arial, sans-serif);
  --wfo-mono-font: var(--dsw-font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace);
  --wfo-radius: 6px;
  --wfo-radius-lg: 8px;
  --wfo-radius-pill: 999px;
  --wfo-transition: 0.2s;
  --wfo-shadow-card: 0 1px 2px rgba(0, 0, 0, 0.03), 0 1px 6px -1px rgba(0, 0, 0, 0.02), 0 2px 4px rgba(0, 0, 0, 0.02);
  --wfo-shadow-hover: 0 1px 2px rgba(0, 0, 0, 0.04), 0 4px 12px rgba(0, 0, 0, 0.06);
  --wfo-shadow-modal: 0 6px 16px 0 rgba(0, 0, 0, 0.08), 0 3px 6px -4px rgba(0, 0, 0, 0.12), 0 9px 28px 8px rgba(0, 0, 0, 0.05);

  /* 浅色（Ant Design 默认亮色） */
  --wfo-bg: #ffffff;
  --wfo-card: #ffffff;
  --wfo-fill: rgba(0, 0, 0, 0.02);
  --wfo-fill-secondary: rgba(0, 0, 0, 0.06);
  --wfo-fill-tertiary: rgba(0, 0, 0, 0.04);
  --wfo-border: #d9d9d9;
  --wfo-border-split: rgba(5, 5, 5, 0.06);
  --wfo-text: rgba(0, 0, 0, 0.88);
  --wfo-text-secondary: rgba(0, 0, 0, 0.65);
  --wfo-muted: rgba(0, 0, 0, 0.45);
  --wfo-heading: rgba(0, 0, 0, 0.88);
  --wfo-primary: #1677ff;
  --wfo-primary-hover: #4096ff;
  --wfo-primary-active: #0958d9;
  --wfo-primary-text: #ffffff;
  --wfo-primary-bg: #e6f4ff;
  --wfo-primary-border: #91caff;
  --wfo-primary-hover-bg: #bae0ff;
  --wfo-ok: #52c41a;
  --wfo-ok-text: #389e0d;
  --wfo-ok-bg: #f6ffed;
  --wfo-ok-border: #b7eb8f;
  --wfo-warn: #faad14;
  --wfo-warn-text: #d48806;
  --wfo-warn-bg: #fffbe6;
  --wfo-warn-border: #ffe58f;
  --wfo-err: #ff4d4f;
  --wfo-err-text: #cf1322;
  --wfo-err-bg: #fff2f0;
  --wfo-err-border: #ffccc7;
  --wfo-mask: rgba(0, 0, 0, 0.45);
  --wfo-on-color: #ffffff;
}
body[data-ds-dark-theme] .wfo-page {
  /* 暗色（Ant Design darkAlgorithm） */
  --wfo-bg: #141414;
  --wfo-card: #141414;
  --wfo-fill: rgba(255, 255, 255, 0.08);
  --wfo-fill-secondary: rgba(255, 255, 255, 0.12);
  --wfo-fill-tertiary: rgba(255, 255, 255, 0.04);
  --wfo-border: #424242;
  --wfo-border-split: rgba(253, 253, 253, 0.12);
  --wfo-text: rgba(255, 255, 255, 0.85);
  --wfo-text-secondary: rgba(255, 255, 255, 0.65);
  --wfo-muted: rgba(255, 255, 255, 0.45);
  --wfo-heading: rgba(255, 255, 255, 0.85);
  --wfo-primary: #1668dc;
  --wfo-primary-hover: #3c89e8;
  --wfo-primary-active: #1554ad;
  --wfo-primary-bg: #111a2c;
  --wfo-primary-border: #15395b;
  --wfo-primary-hover-bg: #112a45;
  --wfo-ok-text: #49aa19;
  --wfo-ok-bg: #162312;
  --wfo-ok-border: #274916;
  --wfo-warn-text: #d89614;
  --wfo-warn-bg: #2b2111;
  --wfo-warn-border: #594214;
  --wfo-err-text: #d32029;
  --wfo-err-bg: #2a1213;
  --wfo-err-border: #58181c;
  --wfo-mask: rgba(0, 0, 0, 0.6);
  --wfo-shadow-card: 0 1px 2px rgba(0, 0, 0, 0.16), 0 1px 6px -1px rgba(0, 0, 0, 0.12), 0 2px 4px rgba(0, 0, 0, 0.1);
  --wfo-shadow-hover: 0 1px 2px rgba(0, 0, 0, 0.24), 0 4px 12px rgba(0, 0, 0, 0.2);
  --wfo-shadow-modal: 0 6px 16px rgba(0, 0, 0, 0.32), 0 3px 6px -4px rgba(0, 0, 0, 0.24), 0 9px 28px 8px rgba(0, 0, 0, 0.2);
}
.wfo-page { font-family: var(--wfo-font); }
.wfo-page * { box-sizing: border-box; }
.wfo-page button { font: inherit; }
.wfo-page input, .wfo-page textarea, .wfo-page select { font: inherit; color: inherit; }
.wfo-page :focus-visible { outline: 2px solid var(--wfo-primary); outline-offset: 2px; }

.wfo-topbar { flex: 0 0 auto; display: flex; align-items: center; gap: 12px; padding: 16px 24px; border-bottom: 1px solid var(--wfo-border-split); }
.wfo-topbar-title { font-size: 16px; font-weight: 600; line-height: 24px; color: var(--wfo-heading); }
.wfo-topbar-sub { margin-top: 2px; font-size: 13px; color: var(--wfo-muted); }
.wfo-topbar-actions { display: flex; align-items: center; gap: 8px; }
.wfo-spacer { flex: 1; }
.wfo-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 24px; }
.wfo-muted { color: var(--wfo-muted); }
.wfo-small { font-size: 12px; }
.wfo-mono { font-family: var(--wfo-mono-font); font-size: 12px; }
.wfo-req { color: var(--wfo-err); }
.wfo-h2 { font-size: 15px; font-weight: 600; color: var(--wfo-heading); margin: 0 0 12px; }
.wfo-h3 { font-size: 13px; font-weight: 600; color: var(--wfo-heading); margin: 0 0 8px; }

/* 按钮：Ant Design Button */
.wfo-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: 32px; padding: 0 15px; border-radius: var(--wfo-radius); border: 1px solid var(--wfo-border); background: var(--wfo-card); color: var(--wfo-text); cursor: pointer; white-space: nowrap; font-size: 14px; line-height: 1; transition: all var(--wfo-transition); }
.wfo-btn:hover:not(:disabled) { color: var(--wfo-primary); border-color: var(--wfo-primary); }
.wfo-btn:active:not(:disabled) { color: var(--wfo-primary-active); border-color: var(--wfo-primary-active); }
.wfo-btn:disabled { color: var(--wfo-muted); background: var(--wfo-fill-tertiary); border-color: var(--wfo-border); cursor: not-allowed; }
.wfo-btn-sm { height: 24px; padding: 0 7px; font-size: 12px; gap: 4px; }
.wfo-btn-primary { background: var(--wfo-primary); border-color: var(--wfo-primary); color: var(--wfo-primary-text); box-shadow: 0 2px 0 rgba(0, 0, 0, 0.02); }
.wfo-btn-primary:hover:not(:disabled) { background: var(--wfo-primary-hover); border-color: var(--wfo-primary-hover); color: var(--wfo-primary-text); }
.wfo-btn-primary:active:not(:disabled) { background: var(--wfo-primary-active); border-color: var(--wfo-primary-active); }
.wfo-btn-primary:disabled { background: var(--wfo-fill-tertiary); border-color: var(--wfo-border); color: var(--wfo-muted); }
.wfo-btn-danger { color: var(--wfo-err); border-color: var(--wfo-err); }
.wfo-btn-danger:hover:not(:disabled) { color: var(--wfo-err-text); border-color: var(--wfo-err-text); }
.wfo-btn-text { border-color: transparent; background: transparent; padding: 0 7px; }
.wfo-btn-text:hover:not(:disabled) { background: var(--wfo-fill-tertiary); border-color: transparent; }
.wfo-btn-danger.wfo-btn-text:hover:not(:disabled) { background: var(--wfo-err-bg); color: var(--wfo-err-text); }
.wfo-btn-danger.wfo-btn-text { color: var(--wfo-err); }
.wfo-iconbtn { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: var(--wfo-radius); border: none; background: transparent; cursor: pointer; color: var(--wfo-text-secondary); transition: all var(--wfo-transition); }
.wfo-iconbtn:hover:not(:disabled) { background: var(--wfo-fill-tertiary); color: var(--wfo-heading); }
.wfo-iconbtn:disabled { opacity: 0.35; cursor: not-allowed; }
.wfo-iconbtn.active { background: var(--wfo-primary-bg); color: var(--wfo-primary); }
.wfo-iconbtn-danger:hover:not(:disabled) { background: var(--wfo-err-bg); color: var(--wfo-err); }

/* 表单：Ant Design Form 控件 */
.wfo-field { display: flex; flex-direction: column; gap: 6px; margin-bottom: 16px; min-width: 0; }
.wfo-field-label { font-size: 13px; color: var(--wfo-text-secondary); }
.wfo-field-hint { font-size: 12px; color: var(--wfo-muted); }
.wfo-input, .wfo-textarea, .wfo-select { width: 100%; padding: 4px 11px; min-height: 32px; border-radius: var(--wfo-radius); border: 1px solid var(--wfo-border); background: var(--wfo-card); color: var(--wfo-text); outline: none; transition: border-color var(--wfo-transition), box-shadow var(--wfo-transition); }
.wfo-select { appearance: none; padding-right: 28px; background-image: linear-gradient(45deg, transparent 50%, var(--wfo-muted) 50%), linear-gradient(135deg, var(--wfo-muted) 50%, transparent 50%); background-position: calc(100% - 15px) 14px, calc(100% - 10px) 14px; background-size: 5px 5px; background-repeat: no-repeat; }
.wfo-input::placeholder, .wfo-textarea::placeholder { color: var(--wfo-muted); }
.wfo-input:hover, .wfo-textarea:hover, .wfo-select:hover { border-color: var(--wfo-primary-hover); }
.wfo-input:focus, .wfo-textarea:focus, .wfo-select:focus { border-color: var(--wfo-primary); box-shadow: 0 0 0 2px var(--wfo-primary-bg); }
.wfo-textarea { line-height: 1.5714; padding: 5px 11px; min-height: 64px; resize: vertical; }
.wfo-row { display: flex; gap: 12px; align-items: center; }
.wfo-row-wrap { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.wfo-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; }
.wfo-grow { flex: 1; min-width: 0; }
.wfo-inline-check { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; white-space: nowrap; }

/* Switch */
.wfo-toggle { position: relative; width: 44px; height: 22px; border-radius: var(--wfo-radius-pill); border: 1px solid transparent; background: var(--wfo-fill-secondary); cursor: pointer; padding: 0; flex: 0 0 auto; transition: background var(--wfo-transition); vertical-align: middle; }
.wfo-toggle .wfo-toggle-knob { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: var(--wfo-on-color); box-shadow: 0 2px 4px rgba(0, 35, 11, 0.2); transition: left var(--wfo-transition); }
.wfo-toggle.on { background: var(--wfo-primary); }
.wfo-toggle.on .wfo-toggle-knob { left: 24px; }
.wfo-toggle:disabled { opacity: 0.4; cursor: not-allowed; }

/* Tabs：线型选项卡 */
.wfo-tabs { display: inline-flex; gap: 24px; border-bottom: 1px solid var(--wfo-border-split); }
.wfo-tab { position: relative; border: none; background: transparent; padding: 8px 0; cursor: pointer; color: var(--wfo-text-secondary); transition: color var(--wfo-transition); white-space: nowrap; }
.wfo-tab:hover { color: var(--wfo-primary-hover); }
.wfo-tab.active { color: var(--wfo-primary); font-weight: 500; }
.wfo-tab.active::after { content: ''; position: absolute; left: 0; right: 0; bottom: -1px; height: 2px; border-radius: 2px; background: var(--wfo-primary); }
.wfo-tab-count { margin-left: 4px; font-size: 12px; color: var(--wfo-muted); }
.wfo-tab.active .wfo-tab-count { color: var(--wfo-primary); }

/* 标签 / 徽标 */
.wfo-badge { display: inline-flex; align-items: center; gap: 6px; padding: 0 8px; height: 22px; border-radius: var(--wfo-radius); font-size: 12px; line-height: 20px; border: 1px solid transparent; white-space: nowrap; background: var(--wfo-fill); border-color: var(--wfo-border); color: var(--wfo-text-secondary); }
.wfo-badge::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.wfo-st-running { background: var(--wfo-primary-bg); border-color: var(--wfo-primary-border); color: var(--wfo-primary); }
.wfo-st-running::before { animation: wfo-pulse 1.4s ease-in-out infinite; }
.wfo-st-awaiting_confirmation { background: var(--wfo-warn-bg); border-color: var(--wfo-warn-border); color: var(--wfo-warn-text); }
.wfo-st-completed { background: var(--wfo-ok-bg); border-color: var(--wfo-ok-border); color: var(--wfo-ok-text); }
.wfo-st-failed { background: var(--wfo-err-bg); border-color: var(--wfo-err-border); color: var(--wfo-err-text); }
.wfo-st-cancelled, .wfo-st-pending { color: var(--wfo-muted); }
@keyframes wfo-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
.wfo-chip { display: inline-flex; align-items: center; height: 20px; padding: 0 7px; border-radius: var(--wfo-radius-xs, 4px); font-size: 12px; line-height: 20px; background: var(--wfo-fill); border: 1px solid var(--wfo-border-split); color: var(--wfo-text-secondary); white-space: nowrap; }
.wfo-chip-accent { background: var(--wfo-primary-bg); border-color: var(--wfo-primary-border); color: var(--wfo-primary); }
.wfo-chip-warn { background: var(--wfo-warn-bg); border-color: var(--wfo-warn-border); color: var(--wfo-warn-text); }
.wfo-chip-err { background: var(--wfo-err-bg); border-color: var(--wfo-err-border); color: var(--wfo-err-text); }
.wfo-chip-ok { background: var(--wfo-ok-bg); border-color: var(--wfo-ok-border); color: var(--wfo-ok-text); }

/* 容器：Card / Section */
.wfo-card { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius-lg); background: var(--wfo-card); box-shadow: var(--wfo-shadow-card); padding: 20px; margin-bottom: 16px; }
.wfo-card-head { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
.wfo-card-title { font-weight: 600; font-size: 15px; color: var(--wfo-heading); }
.wfo-section { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius-lg); background: var(--wfo-card); box-shadow: var(--wfo-shadow-card); padding: 16px 20px; margin-bottom: 16px; }
.wfo-section-title { font-weight: 600; font-size: 14px; color: var(--wfo-heading); margin-bottom: 12px; display: flex; align-items: center; gap: 8px; }

/* Alert / 提示 */
.wfo-notice { display: flex; align-items: center; gap: 8px; padding: 7px 12px; border-radius: var(--wfo-radius); border: 1px solid; margin-bottom: 12px; font-size: 13px; }
.wfo-notice-ok { background: var(--wfo-ok-bg); border-color: var(--wfo-ok-border); color: var(--wfo-ok-text); }
.wfo-notice-err { background: var(--wfo-err-bg); border-color: var(--wfo-err-border); color: var(--wfo-err-text); }
.wfo-notice-floating { position: fixed; top: 16px; left: 50%; transform: translateX(-50%); z-index: 3000; box-shadow: var(--wfo-shadow-hover); }
.wfo-errobox { display: flex; gap: 8px; padding: 9px 12px; border-radius: var(--wfo-radius); margin-bottom: 16px; background: var(--wfo-err-bg); border: 1px solid var(--wfo-err-border); color: var(--wfo-err-text); white-space: pre-wrap; word-break: break-word; font-size: 13px; }
.wfo-warnbox { display: flex; gap: 8px; padding: 9px 12px; border-radius: var(--wfo-radius); margin-bottom: 12px; background: var(--wfo-warn-bg); border: 1px solid var(--wfo-warn-border); color: var(--wfo-warn-text); white-space: pre-wrap; font-size: 13px; }
.wfo-infobox { display: flex; gap: 8px; padding: 9px 12px; border-radius: var(--wfo-radius); margin-bottom: 12px; background: var(--wfo-primary-bg); border: 1px solid var(--wfo-primary-border); color: var(--wfo-primary); font-size: 13px; }
.wfo-empty { padding: 48px 16px; text-align: center; color: var(--wfo-muted); border: 1px dashed var(--wfo-border); border-radius: var(--wfo-radius-lg); background: var(--wfo-fill-tertiary); font-size: 13px; }

.wfo-pre { margin: 0; padding: 12px; border-radius: var(--wfo-radius); background: var(--wfo-fill-tertiary); border: 1px solid var(--wfo-border-split); white-space: pre-wrap; word-break: break-word; font-family: var(--wfo-mono-font); font-size: 12px; line-height: 1.6; max-height: 360px; overflow-y: auto; }
.wfo-pre-tall { max-height: 520px; }

/* Modal：Ant Design Modal */
.wfo-modal-mask { position: fixed; inset: 0; z-index: 2000; background: var(--wfo-mask); display: flex; align-items: flex-start; justify-content: center; padding: 80px 24px 24px; overflow-y: auto; animation: wfo-fade-in 0.2s; }
.wfo-modal { max-width: 94vw; width: 100%; max-height: calc(100vh - 120px); display: flex; flex-direction: column; border-radius: var(--wfo-radius-lg); background: var(--wfo-card); color: var(--wfo-text); box-shadow: var(--wfo-shadow-modal); animation: wfo-zoom-in 0.2s; }
@keyframes wfo-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes wfo-zoom-in { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: none; } }
.wfo-modal-head { display: flex; align-items: center; padding: 16px 24px 8px; gap: 8px; }
.wfo-modal-title { font-weight: 600; font-size: 16px; color: var(--wfo-heading); flex: 1; }
.wfo-modal-close { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border: none; background: transparent; cursor: pointer; color: var(--wfo-muted); border-radius: var(--wfo-radius); }
.wfo-modal-close:hover { background: var(--wfo-fill-tertiary); color: var(--wfo-heading); }
.wfo-modal-body { padding: 8px 24px 16px; overflow-y: auto; flex: 1; min-height: 0; }
.wfo-modal-body > .wfo-field:last-child { margin-bottom: 0; }
.wfo-modal-foot { padding: 10px 16px; margin-top: 8px; border-top: 1px solid var(--wfo-border-split); display: flex; justify-content: flex-end; gap: 8px; }

/* Agent 管理 */
.wfo-harness-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 24px; border-bottom: 1px solid var(--wfo-border-split); background: var(--wfo-fill-tertiary); flex: 0 0 auto; }
.wfo-harness { display: inline-flex; align-items: center; gap: 6px; padding: 2px 10px; border-radius: var(--wfo-radius); background: var(--wfo-card); border: 1px solid var(--wfo-border-split); font-size: 13px; }
.wfo-harness-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--wfo-muted); }
.wfo-harness-dot.ok { background: var(--wfo-ok); }
.wfo-harness-dot.no { background: var(--wfo-fill-secondary); }
.wfo-harness-ver { color: var(--wfo-muted); font-size: 12px; }
.wfo-cols { flex: 1; min-height: 0; display: flex; }
.wfo-col-list { width: 300px; flex: 0 0 auto; border-right: 1px solid var(--wfo-border-split); overflow-y: auto; padding: 16px; background: var(--wfo-fill-tertiary); }
.wfo-col-main { flex: 1; min-width: 0; overflow-y: auto; padding: 24px; }
.wfo-agent-item { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius-lg); padding: 12px 14px; margin-bottom: 8px; cursor: pointer; background: var(--wfo-card); transition: all var(--wfo-transition); }
.wfo-agent-item:hover { border-color: var(--wfo-primary); }
.wfo-agent-item.active { border-color: var(--wfo-primary); background: var(--wfo-primary-bg); }
.wfo-agent-item-head { display: flex; align-items: center; gap: 8px; }
.wfo-color-dot { width: 8px; height: 8px; border-radius: 50%; flex: 0 0 auto; }
.wfo-agent-name { font-weight: 600; color: var(--wfo-heading); }
.wfo-agent-role { color: var(--wfo-muted); font-size: 12px; }
.wfo-agent-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
.wfo-color-swatches { display: flex; flex-wrap: wrap; gap: 8px; }
.wfo-swatch { width: 22px; height: 22px; border-radius: 4px; border: 2px solid transparent; cursor: pointer; padding: 0; transition: transform var(--wfo-transition); }
.wfo-swatch:hover { transform: scale(1.12); }
.wfo-swatch.active { box-shadow: 0 0 0 2px var(--wfo-card), 0 0 0 4px var(--wfo-primary); }

.wfo-skill-list { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius); padding: 8px 12px; max-height: 220px; overflow-y: auto; }
.wfo-skill-group { margin-bottom: 8px; }
.wfo-skill-source { font-size: 11px; font-weight: 600; color: var(--wfo-muted); text-transform: uppercase; letter-spacing: 0.4px; margin: 4px 0; }
.wfo-skill-row { display: flex; align-items: center; gap: 8px; padding: 3px 0; cursor: pointer; }
.wfo-skill-name { font-family: var(--wfo-mono-font); font-size: 12px; }
.wfo-skill-desc { color: var(--wfo-muted); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }

.wfo-mcp-list { display: flex; flex-direction: column; gap: 8px; }
.wfo-mcp-row { display: flex; flex-direction: column; gap: 6px; border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius); padding: 10px 12px; }
.wfo-mcp-line { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }

.wfo-details { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius); padding: 8px 12px; margin-bottom: 12px; }
.wfo-details > summary { cursor: pointer; font-size: 13px; font-weight: 500; color: var(--wfo-heading); user-select: none; }
.wfo-details-body { padding-top: 8px; }

.wfo-test-result { margin-top: 12px; border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius); padding: 12px; }

/* Workflows：模版广场 */
.wfo-tpl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 16px; }
.wfo-tpl-card { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius-lg); padding: 20px; display: flex; flex-direction: column; gap: 12px; background: var(--wfo-card); box-shadow: var(--wfo-shadow-card); transition: box-shadow var(--wfo-transition), border-color var(--wfo-transition); }
.wfo-tpl-card:hover { box-shadow: var(--wfo-shadow-hover); border-color: var(--wfo-primary-border); }
.wfo-tpl-name { font-weight: 600; font-size: 16px; line-height: 24px; color: var(--wfo-heading); }
.wfo-tpl-desc { color: var(--wfo-text-secondary); font-size: 13px; min-height: 40px; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.wfo-tpl-meta { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 12px; color: var(--wfo-muted); }
.wfo-tpl-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; padding-top: 16px; border-top: 1px solid var(--wfo-border-split); margin-top: auto; }
.wfo-tpl-actions .wfo-spacer { flex: 1; }
.wfo-active-card { display: flex; flex-direction: column; gap: 8px; border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius-lg); padding: 14px 16px; cursor: pointer; background: var(--wfo-card); box-shadow: var(--wfo-shadow-card); transition: all var(--wfo-transition); }
.wfo-active-card + .wfo-active-card { margin-top: 8px; }
.wfo-active-card:hover { border-color: var(--wfo-primary); box-shadow: var(--wfo-shadow-hover); }
.wfo-progress { height: 6px; border-radius: var(--wfo-radius-pill); background: var(--wfo-fill-secondary); overflow: hidden; }
.wfo-progress-bar { height: 100%; border-radius: var(--wfo-radius-pill); background: var(--wfo-primary); transition: width 0.3s; }
.wfo-list-row { display: flex; align-items: center; gap: 16px; padding: 12px 16px; background: var(--wfo-card); border-bottom: 1px solid var(--wfo-border-split); transition: background var(--wfo-transition); }
.wfo-list-row:first-child { border-top-left-radius: var(--wfo-radius-lg); border-top-right-radius: var(--wfo-radius-lg); }
.wfo-list-row:last-child { border-bottom-left-radius: var(--wfo-radius-lg); border-bottom-right-radius: var(--wfo-radius-lg); }
.wfo-list-row:hover { background: var(--wfo-fill-tertiary); }

/* 悬停提示 */
.wfo-hovertip-trigger { position: relative; display: block; outline: none; }
.wfo-hovertip-trigger:focus-visible .wfo-flownode { box-shadow: 0 0 0 2px var(--wfo-primary); }
.wfo-hovertip { position: absolute; z-index: 10; bottom: calc(100% + 8px); padding: 10px 12px; border-radius: var(--wfo-radius); background: var(--wfo-card); border: 1px solid var(--wfo-border-split); box-shadow: var(--wfo-shadow-modal); font-size: 12px; font-weight: 400; line-height: 1.6; color: var(--wfo-text-secondary); white-space: normal; pointer-events: none; animation: wfo-fade-in 0.15s; }
.wfo-hovertip::after { content: ''; position: absolute; top: 100%; left: 50%; margin-left: -5px; border-top: 5px solid var(--wfo-card); border-left: 5px solid transparent; border-right: 5px solid transparent; }
.wfo-flownode-tip { display: flex; flex-direction: column; gap: 4px; }
.wfo-flownode-tip-title { font-weight: 600; color: var(--wfo-heading); font-size: 13px; }
.wfo-flownode-tip-row { display: block; }
.wfo-flownode-tip-warn { color: var(--wfo-warn-text); }
.wfo-flownode-tip-muted { color: var(--wfo-muted); }

/* 模版详情流程图 */
.wfo-flowgraph { position: relative; padding: 16px; border-radius: var(--wfo-radius-lg); background: var(--wfo-fill-tertiary); background-image: radial-gradient(var(--wfo-border) 1px, transparent 1px); background-size: 16px 16px; overflow-x: auto; }
.wfo-flowgraph-track { display: flex; align-items: stretch; min-width: max-content; }
.wfo-flowgraph-stage { position: relative; display: flex; flex-direction: column; gap: 8px; padding-right: 36px; }
.wfo-flowgraph-stage:last-child { padding-right: 0; }
.wfo-flowgraph-connector { position: absolute; top: 50%; right: 10px; width: 16px; height: 1px; background: var(--wfo-border); }
.wfo-flowgraph-connector::after { content: ''; position: absolute; right: -1px; top: -3.5px; border-left: 5px solid var(--wfo-border); border-top: 4px solid transparent; border-bottom: 4px solid transparent; }
.wfo-flowgraph-stage-head { display: flex; align-items: center; gap: 6px; min-height: 24px; }
.wfo-flowgraph-stage-name { font-size: 13px; font-weight: 600; color: var(--wfo-heading); white-space: nowrap; }
.wfo-flowgraph-lanes { display: flex; flex-direction: column; gap: 6px; }
.wfo-flowgraph-stage.parallel .wfo-flowgraph-lanes { position: relative; padding-left: 10px; }
.wfo-flowgraph-stage.parallel .wfo-flowgraph-lanes::before { content: ''; position: absolute; left: 0; top: 12px; bottom: 12px; width: 2px; border-radius: 2px; background: var(--wfo-primary-border); }
.wfo-flownode { width: 176px; padding: 8px 12px; border-radius: var(--wfo-radius); border: 1px solid var(--wfo-border); background: var(--wfo-card); box-shadow: var(--wfo-shadow-card); cursor: default; transition: box-shadow var(--wfo-transition), border-color var(--wfo-transition), transform var(--wfo-transition); }
.wfo-hovertip-trigger:hover .wfo-flownode { border-color: var(--wfo-primary); box-shadow: var(--wfo-shadow-hover); transform: translateY(-1px); }
.wfo-flownode.parallel { background: var(--wfo-primary-bg); border-color: var(--wfo-primary-border); }
.wfo-flownode.unbound { border-style: dashed; }
.wfo-flownode-name { font-size: 13px; font-weight: 500; color: var(--wfo-heading); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wfo-flownode.parallel .wfo-flownode-name { color: var(--wfo-primary); }
.wfo-flownode-agent { margin-top: 2px; font-size: 11px; color: var(--wfo-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.wfo-flownode.unbound .wfo-flownode-agent { color: var(--wfo-warn-text); }

/* 模版详情弹窗 */
.wfo-detail-meta { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 12px; }
.wfo-detail-desc { margin: 0 0 16px; color: var(--wfo-text-secondary); }
.wfo-detail-stages { list-style: none; margin: 0; padding: 0; position: relative; }
.wfo-detail-stage { position: relative; padding: 0 0 16px 40px; }
.wfo-detail-stage:last-child { padding-bottom: 0; }
.wfo-detail-stage:not(:last-child)::before { content: ''; position: absolute; left: 11px; top: 28px; bottom: 4px; width: 1px; background: var(--wfo-border); }
.wfo-detail-stage .wfo-stage-index { position: absolute; left: 0; top: 2px; }
.wfo-detail-stage-head { display: flex; align-items: center; gap: 8px; min-height: 24px; flex-wrap: wrap; }
.wfo-detail-stage-name { font-size: 14px; font-weight: 600; color: var(--wfo-heading); }
.wfo-detail-stage-purpose { margin-top: 4px; color: var(--wfo-text-secondary); font-size: 13px; }
.wfo-detail-slots { margin-top: 8px; display: flex; flex-direction: column; gap: 6px; }
.wfo-detail-slot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px 12px; border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius); background: var(--wfo-fill-tertiary); font-size: 13px; }
.wfo-detail-slot-name { font-weight: 500; color: var(--wfo-heading); }
.wfo-detail-slot-duty { color: var(--wfo-muted); }
.wfo-detail-instructions { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--wfo-border-split); }
.wfo-detail-instructions-text { white-space: pre-wrap; color: var(--wfo-text-secondary); font-size: 13px; }

/* 模版编辑器 */
.wfo-editor-top { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; margin-bottom: 16px; }
.wfo-stage-card { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius-lg); padding: 16px 20px; margin-bottom: 16px; background: var(--wfo-card); box-shadow: var(--wfo-shadow-card); }
.wfo-stage-head { display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }
.wfo-stage-index { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border-radius: var(--wfo-radius-pill); background: var(--wfo-primary-bg); border: 1px solid var(--wfo-primary-border); color: var(--wfo-primary); font-size: 12px; font-weight: 600; flex: 0 0 auto; }
.wfo-stage-title-input { flex: 1; min-width: 0; }
.wfo-slot-box { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius); padding: 12px 16px 0; margin-bottom: 8px; background: var(--wfo-fill-tertiary); }
.wfo-slot-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 12px; color: var(--wfo-text-secondary); font-weight: 500; }
.wfo-canvas-wrap { display: flex; gap: 16px; min-height: 440px; }
.wfo-canvas { flex: 1; min-width: 0; position: relative; border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius-lg); overflow: auto; background-image: radial-gradient(var(--wfo-border) 1px, transparent 1px); background-size: 16px 16px; min-height: 440px; }
.wfo-canvas-inner { position: relative; min-width: 100%; min-height: 440px; }
.wfo-node { position: absolute; width: 220px; padding: 10px 12px; border-radius: var(--wfo-radius-lg); border: 1px solid var(--wfo-border); background: var(--wfo-card); cursor: grab; user-select: none; box-shadow: var(--wfo-shadow-card); transition: box-shadow var(--wfo-transition), border-color var(--wfo-transition); }
.wfo-node:hover { box-shadow: var(--wfo-shadow-hover); }
.wfo-node.selected { border-color: var(--wfo-primary); box-shadow: 0 0 0 3px var(--wfo-primary-bg); }
.wfo-node:active { cursor: grabbing; }
.wfo-node-title { font-weight: 600; font-size: 13px; color: var(--wfo-heading); display: flex; align-items: center; gap: 8px; }
.wfo-node-meta { font-size: 12px; color: var(--wfo-muted); margin-top: 6px; }
.wfo-canvas-side { width: 380px; flex: 0 0 auto; overflow-y: auto; max-height: 560px; }

/* 运行监控 */
.wfo-meta-line { display: flex; flex-wrap: wrap; gap: 16px; font-size: 13px; color: var(--wfo-muted); }
.wfo-meta-line b { color: var(--wfo-text); font-weight: 400; }
.wfo-steps { display: flex; gap: 8px; flex-wrap: wrap; }
.wfo-step { flex: 1; min-width: 150px; display: flex; flex-direction: column; gap: 6px; padding: 12px; border: 1px solid var(--wfo-border); border-radius: var(--wfo-radius-lg); background: var(--wfo-card); cursor: pointer; text-align: left; transition: all var(--wfo-transition); }
.wfo-step:hover { border-color: var(--wfo-primary); }
.wfo-step.selected { border-color: var(--wfo-primary); box-shadow: 0 0 0 2px var(--wfo-primary-bg); }
.wfo-step-top { display: flex; align-items: center; gap: 8px; }
.wfo-step-num { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: var(--wfo-radius-pill); background: var(--wfo-fill); border: 1px solid var(--wfo-border); color: var(--wfo-text-secondary); font-size: 12px; font-weight: 600; flex: 0 0 auto; }
.wfo-step.wfo-step-completed .wfo-step-num { background: var(--wfo-ok-bg); border-color: var(--wfo-ok-border); color: var(--wfo-ok-text); }
.wfo-step.wfo-step-running .wfo-step-num { background: var(--wfo-primary); border-color: var(--wfo-primary); color: var(--wfo-on-color); }
.wfo-step.wfo-step-awaiting_confirmation .wfo-step-num { background: var(--wfo-warn-bg); border-color: var(--wfo-warn-border); color: var(--wfo-warn-text); }
.wfo-step.wfo-step-failed .wfo-step-num { background: var(--wfo-err-bg); border-color: var(--wfo-err-border); color: var(--wfo-err-text); }
.wfo-step-name { font-weight: 500; font-size: 13px; color: var(--wfo-heading); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }
.wfo-step-meta { font-size: 12px; color: var(--wfo-muted); display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }

.wfo-slot { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius-lg); padding: 12px 16px; margin-bottom: 8px; background: var(--wfo-card); }
.wfo-slot-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.wfo-slot-name { font-weight: 500; color: var(--wfo-heading); }
.wfo-slot-meta { font-size: 12px; color: var(--wfo-muted); display: flex; gap: 12px; flex-wrap: wrap; margin: 4px 0; }
.wfo-toolrow { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0; }
.wfo-log-list { max-height: 220px; overflow-y: auto; border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius); padding: 8px 12px; margin: 8px 0; background: var(--wfo-fill-tertiary); }
.wfo-log-row { display: flex; gap: 8px; font-size: 12px; padding: 2px 0; }
.wfo-log-time { color: var(--wfo-muted); font-family: var(--wfo-mono-font); flex: 0 0 auto; }
.wfo-log-level { flex: 0 0 auto; font-weight: 500; }
.wfo-log-error { color: var(--wfo-err-text); }
.wfo-log-warn { color: var(--wfo-warn-text); }

.wfo-files { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius); overflow: hidden; }
.wfo-file-row { display: flex; gap: 12px; padding: 8px 12px; font-size: 13px; border-top: 1px solid var(--wfo-border-split); align-items: center; }
.wfo-file-row:first-child { border-top: none; }
.wfo-file-row:hover { background: var(--wfo-fill-tertiary); }
.wfo-file-path { flex: 1; font-family: var(--wfo-mono-font); font-size: 12px; word-break: break-all; }

.wfo-chat { display: flex; flex-direction: column; gap: 8px; }
.wfo-chat-msgs { display: flex; flex-direction: column; gap: 12px; max-height: 340px; overflow-y: auto; }
.wfo-msg { display: flex; flex-direction: column; max-width: 86%; }
.wfo-msg-user { align-self: flex-end; align-items: flex-end; }
.wfo-msg-assistant { align-self: flex-start; align-items: flex-start; }
.wfo-msg-role { font-size: 12px; color: var(--wfo-muted); margin-bottom: 4px; }
.wfo-msg-text { padding: 8px 12px; border-radius: var(--wfo-radius-lg); border-top-left-radius: 2px; white-space: pre-wrap; word-break: break-word; }
.wfo-msg-user .wfo-msg-text { background: var(--wfo-primary-bg); border: 1px solid var(--wfo-primary-border); color: var(--wfo-text); }
.wfo-msg-assistant .wfo-msg-text { background: var(--wfo-fill-tertiary); }
.wfo-chat-input { display: flex; gap: 8px; align-items: flex-end; }
.wfo-chat-input .wfo-textarea { min-height: 44px; max-height: 140px; }

.wfo-timeline { max-height: 260px; overflow-y: auto; border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius); padding: 8px 12px; }

/* 侧栏 */
.wfo-side-tasks { display: flex; flex-direction: column; gap: 8px; padding: 8px 8px 4px; width: 100%; }
.wfo-side-tasks-head { display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 500; color: var(--wfo-heading); }
.wfo-side-tasks-counts { display: flex; gap: 8px; font-size: 11px; color: var(--wfo-muted); flex-wrap: wrap; }
.wfo-side-run { border: 1px solid var(--wfo-border-split); border-radius: var(--wfo-radius); padding: 8px 10px; cursor: pointer; background: var(--wfo-card); display: flex; flex-direction: column; gap: 4px; transition: all var(--wfo-transition); }
.wfo-side-run:hover { border-color: var(--wfo-primary); }
.wfo-side-run-title { font-size: 12px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wfo-side-run-meta { font-size: 11px; color: var(--wfo-muted); display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.wfo-side-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px; border-radius: var(--wfo-radius-pill); background: var(--wfo-primary); color: var(--wfo-on-color); font-size: 11px; font-weight: 500; line-height: 1; }
.wfo-side-empty { font-size: 12px; color: var(--wfo-muted); padding: 2px 0; }
.wfo-side-link { border: none; background: transparent; color: var(--wfo-primary); cursor: pointer; font-size: 12px; padding: 0; }
.wfo-side-link:hover { color: var(--wfo-primary-hover); }
`