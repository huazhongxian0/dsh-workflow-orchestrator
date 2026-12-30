// ─────────────────────────────────────────────────────────────────────────────
// 样式：统一注入一次 <style>，类名一律 wfo- 前缀。
// ─────────────────────────────────────────────────────────────────────────────

var WFO_CSS = `
.wfo-page {
  flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden;
  --wfo-border: #e5e7eb;
  --wfo-text: #111827;
  --wfo-muted: #6b7280;
  --wfo-soft: rgba(127, 127, 127, 0.07);
  --wfo-soft2: rgba(127, 127, 127, 0.14);
  --wfo-accent: #4f46e5;
  --wfo-accent-soft: rgba(79, 70, 229, 0.10);
  --wfo-ok: #059669;
  --wfo-ok-soft: rgba(5, 150, 105, 0.12);
  --wfo-warn: #b45309;
  --wfo-warn-soft: rgba(180, 83, 9, 0.12);
  --wfo-err: #dc2626;
  --wfo-err-soft: rgba(220, 38, 38, 0.10);
  --wfo-card: #ffffff;
  color: var(--wfo-text);
  background: rgba(255, 255, 255, 0.92);
  font-size: 13px; line-height: 1.55;
}
body[data-ds-dark-theme] .wfo-page {
  --wfo-text: #e5e7eb; --wfo-muted: #9ca3af;
  --wfo-border: #2b313c;
  --wfo-card: #181c24;
  --wfo-accent: #818cf8; --wfo-accent-soft: rgba(129, 140, 248, 0.16);
  background: rgba(20, 23, 29, 0.92);
}
.wfo-page * { box-sizing: border-box; }
.wfo-page button { font: inherit; }
.wfo-page input, .wfo-page textarea, .wfo-page select { font: inherit; color: inherit; }

.wfo-topbar { flex: 0 0 auto; display: flex; align-items: center; gap: 12px; padding: 12px 24px; border-bottom: 1px solid var(--wfo-border); }
.wfo-topbar-title { font-size: 17px; font-weight: 600; }
.wfo-topbar-sub { font-size: 12px; color: var(--wfo-muted); }
.wfo-spacer { flex: 1; }
.wfo-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 18px 24px 48px; }
.wfo-muted { color: var(--wfo-muted); }
.wfo-small { font-size: 12px; }
.wfo-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; }
.wfo-req { color: var(--wfo-err); }
.wfo-h2 { font-size: 14px; font-weight: 600; margin: 0 0 8px; }
.wfo-h3 { font-size: 13px; font-weight: 600; margin: 0 0 6px; }

.wfo-btn { display: inline-flex; align-items: center; gap: 5px; padding: 5px 12px; border-radius: 7px; border: 1px solid var(--wfo-border); background: var(--wfo-card); cursor: pointer; white-space: nowrap; }
.wfo-btn:hover:not(:disabled) { background: var(--wfo-soft); }
.wfo-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.wfo-btn-sm { padding: 2px 8px; font-size: 12px; border-radius: 6px; }
.wfo-btn-primary { background: var(--wfo-accent); border-color: var(--wfo-accent); color: #fff; }
.wfo-btn-primary:hover:not(:disabled) { filter: brightness(1.08); background: var(--wfo-accent); }
.wfo-btn-danger { color: var(--wfo-err); border-color: color-mix(in srgb, var(--wfo-err) 40%, var(--wfo-border)); }
.wfo-btn-ghost { border-color: transparent; background: transparent; }
.wfo-iconbtn { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 6px; border: none; background: transparent; cursor: pointer; color: var(--wfo-muted); }
.wfo-iconbtn:hover:not(:disabled) { background: var(--wfo-soft2); color: var(--wfo-text); }
.wfo-iconbtn:disabled { opacity: 0.35; cursor: not-allowed; }
.wfo-iconbtn-danger:hover:not(:disabled) { color: var(--wfo-err); }

.wfo-field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; min-width: 0; }
.wfo-field-label { font-size: 12px; color: var(--wfo-muted); }
.wfo-field-hint { font-size: 11px; color: var(--wfo-muted); }
.wfo-input, .wfo-textarea, .wfo-select { width: 100%; padding: 5px 8px; border-radius: 7px; border: 1px solid var(--wfo-border); background: var(--wfo-card); outline: none; }
.wfo-input:focus, .wfo-textarea:focus, .wfo-select:focus { border-color: var(--wfo-accent); box-shadow: 0 0 0 2px var(--wfo-accent-soft); }
.wfo-textarea { resize: vertical; min-height: 60px; line-height: 1.5; }
.wfo-row { display: flex; gap: 10px; align-items: center; }
.wfo-row-wrap { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
.wfo-grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.wfo-grow { flex: 1; min-width: 0; }
.wfo-inline-check { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; white-space: nowrap; }

.wfo-toggle { position: relative; width: 34px; height: 20px; border-radius: 999px; border: none; background: var(--wfo-soft2); cursor: pointer; padding: 0; flex: 0 0 auto; transition: background 0.15s; vertical-align: middle; }
.wfo-toggle .wfo-toggle-knob { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0,0,0,0.25); transition: left 0.15s; }
.wfo-toggle.on { background: var(--wfo-accent); }
.wfo-toggle.on .wfo-toggle-knob { left: 16px; }
.wfo-toggle:disabled { opacity: 0.4; cursor: not-allowed; }

.wfo-tabs { display: inline-flex; padding: 3px; border-radius: 9px; background: var(--wfo-soft); gap: 2px; }
.wfo-tab { border: none; background: transparent; padding: 4px 12px; border-radius: 7px; cursor: pointer; color: var(--wfo-muted); }
.wfo-tab.active { background: var(--wfo-card); color: var(--wfo-text); font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,0.08); }

.wfo-badge { display: inline-flex; align-items: center; padding: 1px 7px; border-radius: 999px; font-size: 11px; font-weight: 500; white-space: nowrap; background: var(--wfo-soft2); }
.wfo-st-running { background: var(--wfo-accent-soft); color: var(--wfo-accent); }
.wfo-st-awaiting_confirmation { background: var(--wfo-warn-soft); color: var(--wfo-warn); }
.wfo-st-completed { background: var(--wfo-ok-soft); color: var(--wfo-ok); }
.wfo-st-failed { background: var(--wfo-err-soft); color: var(--wfo-err); }
.wfo-st-cancelled { background: var(--wfo-soft2); color: var(--wfo-muted); }
.wfo-st-pending { background: var(--wfo-soft2); color: var(--wfo-muted); }
.wfo-chip { display: inline-flex; align-items: center; padding: 0 6px; border-radius: 5px; font-size: 11px; background: var(--wfo-soft2); color: var(--wfo-muted); white-space: nowrap; }
.wfo-chip-accent { background: var(--wfo-accent-soft); color: var(--wfo-accent); }
.wfo-chip-warn { background: var(--wfo-warn-soft); color: var(--wfo-warn); }
.wfo-chip-err { background: var(--wfo-err-soft); color: var(--wfo-err); }
.wfo-chip-ok { background: var(--wfo-ok-soft); color: var(--wfo-ok); }

.wfo-card { border: 1px solid var(--wfo-border); border-radius: 10px; background: var(--wfo-card); padding: 12px 14px; margin-bottom: 12px; }
.wfo-card-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
.wfo-card-title { font-weight: 600; font-size: 13.5px; }
.wfo-section { border: 1px solid var(--wfo-border); border-radius: 10px; padding: 12px 14px; margin-bottom: 12px; }
.wfo-section-title { font-weight: 600; font-size: 13px; margin-bottom: 8px; display: flex; align-items: center; gap: 8px; }

.wfo-notice { padding: 8px 12px; border-radius: 8px; margin-bottom: 10px; font-size: 12.5px; }
.wfo-notice-ok { background: var(--wfo-ok-soft); color: var(--wfo-ok); }
.wfo-notice-err { background: var(--wfo-err-soft); color: var(--wfo-err); }
.wfo-errobox { padding: 8px 12px; border-radius: 8px; margin-bottom: 10px; background: var(--wfo-err-soft); color: var(--wfo-err); white-space: pre-wrap; word-break: break-word; }
.wfo-warnbox { padding: 8px 12px; border-radius: 8px; margin-bottom: 10px; background: var(--wfo-warn-soft); color: var(--wfo-warn); white-space: pre-wrap; }
.wfo-infobox { padding: 8px 12px; border-radius: 8px; margin-bottom: 10px; background: var(--wfo-accent-soft); color: var(--wfo-accent); }
.wfo-empty { padding: 28px 16px; text-align: center; color: var(--wfo-muted); border: 1px dashed var(--wfo-border); border-radius: 10px; }

.wfo-pre { margin: 0; padding: 10px 12px; border-radius: 8px; background: var(--wfo-soft); white-space: pre-wrap; word-break: break-word; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; line-height: 1.55; max-height: 360px; overflow-y: auto; }
.wfo-pre-tall { max-height: 520px; }

.wfo-notice-floating { position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 3000; box-shadow: 0 4px 16px rgba(0,0,0,0.15); }

/* 弹窗 */
.wfo-modal-mask { position: fixed; inset: 0; z-index: 2000; background: rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center; padding: 24px; }
.wfo-modal { max-width: 94vw; max-height: 88vh; display: flex; flex-direction: column; border-radius: 12px; background: #ffffff; color: #111827; box-shadow: 0 12px 48px rgba(0,0,0,0.25); border: 1px solid rgba(127,127,127,0.2); }
body[data-ds-dark-theme] .wfo-modal { background: #181c24; color: #e5e7eb; }
.wfo-modal-head { display: flex; align-items: center; padding: 14px 16px 10px; gap: 8px; }
.wfo-modal-title { font-weight: 600; font-size: 14px; flex: 1; }
.wfo-modal-close { border: none; background: transparent; cursor: pointer; color: #6b7280; font-size: 14px; padding: 2px 6px; border-radius: 6px; }
.wfo-modal-close:hover { background: rgba(127,127,127,0.12); }
.wfo-modal-body { padding: 4px 16px 12px; overflow-y: auto; flex: 1; min-height: 0; }
.wfo-modal-foot { padding: 10px 16px 14px; display: flex; justify-content: flex-end; gap: 8px; border-top: 1px solid rgba(127,127,127,0.15); }

/* Agent 管理 */
.wfo-harness-bar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 24px; border-bottom: 1px solid var(--wfo-border); background: var(--wfo-soft); flex: 0 0 auto; }
.wfo-harness { display: inline-flex; align-items: center; gap: 5px; padding: 2px 9px; border-radius: 999px; background: var(--wfo-card); border: 1px solid var(--wfo-border); font-size: 12px; }
.wfo-harness-dot { width: 7px; height: 7px; border-radius: 50%; background: #9ca3af; }
.wfo-harness-dot.ok { background: #10b981; }
.wfo-harness-dot.no { background: #d1d5db; }
.wfo-harness-ver { color: var(--wfo-muted); font-size: 11px; }
.wfo-cols { flex: 1; min-height: 0; display: flex; }
.wfo-col-list { width: 320px; flex: 0 0 auto; border-right: 1px solid var(--wfo-border); overflow-y: auto; padding: 12px; }
.wfo-col-main { flex: 1; min-width: 0; overflow-y: auto; padding: 16px 20px 48px; }
.wfo-agent-item { border: 1px solid var(--wfo-border); border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; cursor: pointer; background: var(--wfo-card); }
.wfo-agent-item:hover { border-color: var(--wfo-accent); }
.wfo-agent-item.active { border-color: var(--wfo-accent); box-shadow: 0 0 0 2px var(--wfo-accent-soft); }
.wfo-agent-item-head { display: flex; align-items: center; gap: 8px; }
.wfo-color-dot { width: 10px; height: 10px; border-radius: 50%; flex: 0 0 auto; }
.wfo-agent-name { font-weight: 600; }
.wfo-agent-role { color: var(--wfo-muted); font-size: 12px; }
.wfo-agent-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
.wfo-color-swatches { display: flex; flex-wrap: wrap; gap: 6px; }
.wfo-swatch { width: 22px; height: 22px; border-radius: 6px; border: 2px solid transparent; cursor: pointer; padding: 0; }
.wfo-swatch.active { border-color: var(--wfo-text); }

.wfo-skill-list { border: 1px solid var(--wfo-border); border-radius: 8px; padding: 8px 10px; max-height: 220px; overflow-y: auto; }
.wfo-skill-group { margin-bottom: 6px; }
.wfo-skill-source { font-size: 11px; font-weight: 600; color: var(--wfo-muted); text-transform: uppercase; margin: 2px 0; }
.wfo-skill-row { display: flex; align-items: center; gap: 6px; padding: 2px 0; cursor: pointer; }
.wfo-skill-name { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
.wfo-skill-desc { color: var(--wfo-muted); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }

.wfo-mcp-list { display: flex; flex-direction: column; gap: 6px; }
.wfo-mcp-row { display: flex; flex-direction: column; gap: 4px; border: 1px solid var(--wfo-border); border-radius: 8px; padding: 6px 8px; }
.wfo-mcp-line { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }

.wfo-details { border: 1px solid var(--wfo-border); border-radius: 8px; padding: 6px 10px; margin-bottom: 10px; }
.wfo-details > summary { cursor: pointer; font-size: 12.5px; font-weight: 600; user-select: none; }
.wfo-details-body { padding-top: 8px; }

.wfo-test-result { margin-top: 10px; border: 1px solid var(--wfo-border); border-radius: 8px; padding: 10px; }

/* Workflows：模版广场 */
.wfo-tpl-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(330px, 1fr)); gap: 12px; }
.wfo-tpl-card { border: 1px solid var(--wfo-border); border-radius: 10px; padding: 12px 14px; display: flex; flex-direction: column; gap: 8px; background: var(--wfo-card); }
.wfo-tpl-card:hover { border-color: var(--wfo-accent); }
.wfo-tpl-name { font-weight: 600; font-size: 14px; line-height: 1.4; }
.wfo-tpl-desc { color: var(--wfo-muted); font-size: 12px; min-height: 32px; }
.wfo-flow { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; font-size: 12px; }
.wfo-flow-stage { display: inline-flex; align-items: center; gap: 3px; padding: 1px 6px; border-radius: 6px; background: var(--wfo-soft2); }
.wfo-flow-arrow { color: var(--wfo-muted); }
.wfo-tpl-actions { display: flex; gap: 6px; flex-wrap: wrap; }
.wfo-active-card { display: flex; flex-direction: column; gap: 6px; border: 1px solid var(--wfo-border); border-radius: 10px; padding: 10px 12px; cursor: pointer; background: var(--wfo-card); }
.wfo-active-card:hover { border-color: var(--wfo-accent); }
.wfo-progress { height: 5px; border-radius: 999px; background: var(--wfo-soft2); overflow: hidden; }
.wfo-progress-bar { height: 100%; border-radius: 999px; background: var(--wfo-accent); transition: width 0.3s; }
.wfo-list-row { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid var(--wfo-border); border-radius: 8px; margin-bottom: 6px; }
.wfo-list-row:hover { border-color: var(--wfo-accent); }

/* 模版编辑器 */
.wfo-editor-top { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
.wfo-stage-card { border: 1px solid var(--wfo-border); border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; }
.wfo-stage-head { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; }
.wfo-stage-index { display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 50%; background: var(--wfo-accent); color: #fff; font-size: 12px; font-weight: 600; flex: 0 0 auto; }
.wfo-stage-title-input { flex: 1; min-width: 0; }
.wfo-slot-box { border: 1px dashed var(--wfo-border); border-radius: 8px; padding: 8px 10px; margin-bottom: 6px; }
.wfo-slot-head { display: flex; align-items: center; gap: 6px; margin-bottom: 4px; font-size: 12px; color: var(--wfo-muted); }
.wfo-canvas-wrap { display: flex; gap: 12px; min-height: 440px; }
.wfo-canvas { flex: 1; min-width: 0; position: relative; border: 1px solid var(--wfo-border); border-radius: 10px; overflow: auto; background-image: radial-gradient(var(--wfo-soft2) 1px, transparent 1px); background-size: 16px 16px; min-height: 440px; }
.wfo-canvas-inner { position: relative; min-width: 100%; min-height: 440px; }
.wfo-node { position: absolute; width: 220px; padding: 8px 10px; border-radius: 10px; border: 1.5px solid var(--wfo-border); background: var(--wfo-card); cursor: grab; user-select: none; box-shadow: 0 1px 3px rgba(0,0,0,0.08); }
.wfo-node.selected { border-color: var(--wfo-accent); box-shadow: 0 0 0 2px var(--wfo-accent-soft); }
.wfo-node:active { cursor: grabbing; }
.wfo-node-title { font-weight: 600; font-size: 12.5px; display: flex; align-items: center; gap: 5px; }
.wfo-node-meta { font-size: 11px; color: var(--wfo-muted); margin-top: 3px; }
.wfo-canvas-side { width: 380px; flex: 0 0 auto; overflow-y: auto; max-height: 560px; }

/* 运行监控 */
.wfo-meta-line { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; color: var(--wfo-muted); }
.wfo-meta-line b { color: var(--wfo-text); font-weight: 500; }
.wfo-steps { display: flex; gap: 6px; flex-wrap: wrap; }
.wfo-step { flex: 1; min-width: 150px; display: flex; flex-direction: column; gap: 4px; padding: 8px 10px; border: 1.5px solid var(--wfo-border); border-radius: 9px; background: var(--wfo-card); cursor: pointer; text-align: left; }
.wfo-step:hover { border-color: var(--wfo-accent); }
.wfo-step.selected { border-color: var(--wfo-accent); box-shadow: 0 0 0 2px var(--wfo-accent-soft); }
.wfo-step-top { display: flex; align-items: center; gap: 6px; }
.wfo-step-num { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 50%; background: var(--wfo-soft2); font-size: 11px; font-weight: 600; flex: 0 0 auto; }
.wfo-step.wfo-step-completed .wfo-step-num { background: var(--wfo-ok); color: #fff; }
.wfo-step.wfo-step-running .wfo-step-num { background: var(--wfo-accent); color: #fff; }
.wfo-step.wfo-step-awaiting_confirmation .wfo-step-num { background: var(--wfo-warn); color: #fff; }
.wfo-step.wfo-step-failed .wfo-step-num { background: var(--wfo-err); color: #fff; }
.wfo-step-name { font-weight: 600; font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }
.wfo-step-meta { font-size: 11px; color: var(--wfo-muted); display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }

.wfo-slot { border: 1px solid var(--wfo-border); border-radius: 9px; padding: 10px 12px; margin-bottom: 8px; }
.wfo-slot-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.wfo-slot-name { font-weight: 600; }
.wfo-slot-meta { font-size: 11.5px; color: var(--wfo-muted); display: flex; gap: 10px; flex-wrap: wrap; margin: 3px 0; }
.wfo-toolrow { display: flex; flex-wrap: wrap; gap: 4px; margin: 4px 0; }
.wfo-log-list { max-height: 220px; overflow-y: auto; border: 1px solid var(--wfo-border); border-radius: 6px; padding: 6px 8px; margin: 6px 0; }
.wfo-log-row { display: flex; gap: 8px; font-size: 12px; padding: 1px 0; }
.wfo-log-time { color: var(--wfo-muted); font-family: ui-monospace, Menlo, monospace; flex: 0 0 auto; }
.wfo-log-level { flex: 0 0 auto; font-weight: 600; }
.wfo-log-error { color: var(--wfo-err); }
.wfo-log-warn { color: var(--wfo-warn); }

.wfo-files { border: 1px solid var(--wfo-border); border-radius: 8px; overflow: hidden; }
.wfo-file-row { display: flex; gap: 10px; padding: 5px 10px; font-size: 12px; border-top: 1px solid var(--wfo-border); align-items: center; }
.wfo-file-row:first-child { border-top: none; }
.wfo-file-path { flex: 1; font-family: ui-monospace, Menlo, monospace; word-break: break-all; }

.wfo-chat { display: flex; flex-direction: column; gap: 8px; }
.wfo-chat-msgs { display: flex; flex-direction: column; gap: 8px; max-height: 340px; overflow-y: auto; }
.wfo-msg { display: flex; flex-direction: column; max-width: 86%; }
.wfo-msg-user { align-self: flex-end; align-items: flex-end; }
.wfo-msg-assistant { align-self: flex-start; align-items: flex-start; }
.wfo-msg-role { font-size: 11px; color: var(--wfo-muted); margin-bottom: 2px; }
.wfo-msg-text { padding: 7px 10px; border-radius: 10px; white-space: pre-wrap; word-break: break-word; }
.wfo-msg-user .wfo-msg-text { background: var(--wfo-accent); color: #fff; }
.wfo-msg-assistant .wfo-msg-text { background: var(--wfo-soft2); }
.wfo-chat-input { display: flex; gap: 8px; align-items: flex-end; }
.wfo-chat-input .wfo-textarea { min-height: 44px; max-height: 140px; }

.wfo-timeline { max-height: 260px; overflow-y: auto; border: 1px solid var(--wfo-border); border-radius: 8px; padding: 6px 10px; }

/* 侧栏 */
.wfo-side-tasks { display: flex; flex-direction: column; gap: 6px; padding: 8px 8px 4px; width: 100%; }
.wfo-side-tasks-head { display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 600; }
.wfo-side-tasks-counts { display: flex; gap: 8px; font-size: 11px; color: var(--wfo-muted); flex-wrap: wrap; }
.wfo-side-run { border: 1px solid var(--wfo-border); border-radius: 8px; padding: 6px 8px; cursor: pointer; background: var(--wfo-card); display: flex; flex-direction: column; gap: 4px; }
.wfo-side-run:hover { border-color: var(--wfo-accent); }
.wfo-side-run-title { font-size: 12px; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wfo-side-run-meta { font-size: 11px; color: var(--wfo-muted); display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.wfo-side-badge { display: inline-flex; align-items: center; justify-content: center; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px; background: var(--wfo-accent); color: #fff; font-size: 10px; font-weight: 600; }
.wfo-side-empty { font-size: 11.5px; color: var(--wfo-muted); padding: 2px 0; }
.wfo-side-link { border: none; background: transparent; color: var(--wfo-accent); cursor: pointer; font-size: 11px; padding: 0; }
`
