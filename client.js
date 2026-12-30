/* dsh-workflow-orchestrator · Web 客户端 bundle（由 scripts/build-client.mjs 从 client-src/ 生成，请勿手改） */
window.__ModuleLoader__.load({
  id: 'dsh-workflow-orchestrator',
  factory(require) {
    var React = require('react')
    var h = React.createElement
    var useState = React.useState
    var useEffect = React.useEffect
    var useRef = React.useRef
    var useMemo = React.useMemo
    var useCallback = React.useCallback

// ===== 00-utils.js =====
// ─────────────────────────────────────────────────────────────────────────────
// 基础：常量、API 调用、导航桥、格式化工具、图标、基础组件、Hooks
// ─────────────────────────────────────────────────────────────────────────────

var PANEL_AGENTS = 'wfo-agents'
var PANEL_WORKFLOWS = 'wfo-workflows'
var API_BASE = '/dsh-workflow-orchestrator/api'

var STATUS_LABEL = {
  pending: '待执行',
  running: '执行中',
  awaiting_confirmation: '待确认',
  completed: '已完成',
  failed: '失败',
  cancelled: '已取消',
}

var HARNESS_OPTIONS = [
  { value: 'dsh', label: 'DSH（DeepSeek Harness）' },
  { value: 'claude-code', label: 'Claude Code' },
  { value: 'codex', label: 'Codex CLI' },
  { value: 'antigravity', label: 'Antigravity' },
  { value: 'opencode', label: 'OpenCode' },
  { value: 'custom', label: '自定义 CLI' },
]

var HARNESS_LABEL = {}
HARNESS_OPTIONS.forEach(function (o) { HARNESS_LABEL[o.value] = o.label })

var COLOR_PALETTE = [
  '#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899',
  '#ef4444', '#14b8a6', '#6366f1', '#84cc16', '#f97316', '#64748b',
]

var REASONING_OPTIONS = [
  { value: '', label: '默认' },
  { value: 'off', label: 'off（关闭）' },
  { value: 'low', label: 'low（低）' },
  { value: 'medium', label: 'medium（中）' },
  { value: 'high', label: 'high（高）' },
  { value: 'max', label: 'max（最高）' },
]

/** 跨组件导航桥：侧栏卡片点击 → 选中 Workflows 面板并打开对应运行监控。 */
var navBridge = {
  pendingRunId: null,
  listeners: new Set(),
  openRun: function (id) {
    this.pendingRunId = id
    var self = this
    Array.from(self.listeners).forEach(function (fn) {
      try { fn(id) } catch (e) { /* 监听器异常不影响其他监听器 */ }
    })
  },
  subscribe: function (fn) {
    this.listeners.add(fn)
    var self = this
    return function () { self.listeners.delete(fn) }
  },
}

function api(path, options) {
  options = options || {}
  var init = { method: options.method || 'GET', headers: {} }
  if (options.body !== undefined) {
    init.headers['content-type'] = 'application/json'
    init.body = JSON.stringify(options.body)
  }
  return fetch(API_BASE + path, init).then(function (res) {
    return res.json().catch(function () { return null }).then(function (data) {
      if (!res.ok || (data && data.ok === false && data.error)) {
        throw new Error((data && data.error) || ('请求失败（HTTP ' + res.status + '）'))
      }
      return data || {}
    })
  })
}

function clone(v) { return JSON.parse(JSON.stringify(v)) }
function uid(prefix) { return prefix + '-' + Math.random().toString(36).slice(2, 10) }

function pad2(n) { return n < 10 ? '0' + n : '' + n }

function fmtDateTime(value) {
  if (!value) return '—'
  var d = new Date(value)
  if (isNaN(d.getTime())) return String(value)
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds())
}

function fmtClock(value) {
  if (!value) return '—'
  var d = new Date(value)
  if (isNaN(d.getTime())) return String(value)
  return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds())
}

function fmtDuration(ms) {
  if (ms === null || ms === undefined || !isFinite(ms) || ms < 0) return '—'
  if (ms < 1000) return Math.round(ms) + 'ms'
  var s = Math.round(ms / 1000)
  if (s < 60) return s + ' 秒'
  var m = Math.floor(s / 60)
  if (m < 60) return m + ' 分 ' + (s % 60) + ' 秒'
  return Math.floor(m / 60) + ' 小时 ' + (m % 60) + ' 分'
}

function fmtBytes(n) {
  var v = Number(n) || 0
  if (v < 1024) return v + ' B'
  if (v < 1024 * 1024) return (v / 1024).toFixed(1) + ' KB'
  return (v / 1024 / 1024).toFixed(1) + ' MB'
}

function elapsedOf(startedAt, endedAt) {
  if (!startedAt) return null
  var start = new Date(startedAt).getTime()
  var end = endedAt ? new Date(endedAt).getTime() : Date.now()
  if (isNaN(start) || isNaN(end)) return null
  return Math.max(0, end - start)
}

// ── 图标（内联 SVG path） ─────────────────────────────────────────────────────

var ICON_PATHS = {
  agents: ['M4 7.5h16v11H4z', 'M8 7.5V4.5h8v3', 'M9 12h.01', 'M15 12h.01', 'M9 15.5h6'],
  workflows: ['M4 5h7v4.5H4z', 'M13 14.5h7V19h-7z', 'M7.5 9.5v7.5H13', 'M13 7.25h3a2 2 0 0 1 2 2v5.25'],
  plus: ['M12 5v14', 'M5 12h14'],
  trash: ['M4 7h16', 'M9 7V4.5h6V7', 'M6.5 7l1 12.5h9l1-12.5', 'M10 11v5', 'M14 11v5'],
  copy: ['M9 9h10v10H9z', 'M5 15V5h10'],
  refresh: ['M20 11a8 8 0 1 0-2.3 6.2', 'M20 5v6h-6'],
  back: ['M15 5l-7 7 7 7'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  play: ['M7 5l12 7-12 7z'],
  stop: ['M6 6h12v12H6z'],
  edit: ['M4 20l4.5-1 10-10-3.5-3.5-10 10z', 'M13.5 7l3.5 3.5'],
  check: ['M5 12.5l4.5 4.5L19 7'],
  chevronDown: ['M6 9l6 6 6-6'],
  chevronRight: ['M9 6l6 6-6 6'],
  up: ['M12 19V5', 'M6 11l6-6 6 6'],
  down: ['M12 5v14', 'M6 13l6 6 6-6'],
  warn: ['M12 4l9 16H3z', 'M12 10v4', 'M12 17h.01'],
  dot: ['M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0-6 0'],
  send: ['M4 12l16-8-6 16-2.5-6.5z', 'M11.5 13.5L20 4'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
  file: ['M6 3h8l4 4v14H6z', 'M14 3v4h4'],
  sliders: ['M4 7h10', 'M18 7h2', 'M4 17h2', 'M10 17h10', 'M14 5v4', 'M6 15v4'],
  eye: ['M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
}

function Icon(props) {
  var paths = ICON_PATHS[props.name] || []
  var size = props.size || 16
  return h('svg', {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: props.strokeWidth || 1.8,
    strokeLinecap: 'round', strokeLinejoin: 'round',
    className: 'wfo-icon ' + (props.className || ''), 'aria-hidden': true,
  }, paths.map(function (d, i) { return h('path', { key: i, d: d }) }))
}

// ── 基础组件 ─────────────────────────────────────────────────────────────────

function Btn(props) {
  var cls = 'wfo-btn' + (props.kind ? ' wfo-btn-' + props.kind : '') + (props.size === 'sm' ? ' wfo-btn-sm' : '') + (props.className ? ' ' + props.className : '')
  return h('button', {
    type: 'button', className: cls, title: props.title, disabled: props.disabled,
    onClick: props.onClick, style: props.style,
  }, props.icon ? h(Icon, { name: props.icon, size: props.size === 'sm' ? 13 : 15 }) : null, props.children)
}

function IconBtn(props) {
  return h('button', {
    type: 'button', className: 'wfo-iconbtn' + (props.danger ? ' wfo-iconbtn-danger' : '') + (props.active ? ' active' : ''),
    title: props.title, 'aria-label': props.title, disabled: props.disabled, onClick: props.onClick,
  }, h(Icon, { name: props.icon, size: 15 }))
}

function Field(props) {
  return h('label', { className: 'wfo-field' + (props.className ? ' ' + props.className : '') },
    props.label ? h('span', { className: 'wfo-field-label' }, props.label, props.required ? h('span', { className: 'wfo-req' }, ' *') : null) : null,
    props.children,
    props.hint ? h('span', { className: 'wfo-field-hint' }, props.hint) : null)
}

function Input(props) {
  var rest = Object.assign({}, props)
  delete rest.className
  return h('input', Object.assign({ className: 'wfo-input ' + (props.className || '') }, rest))
}

function Textarea(props) {
  var rest = Object.assign({}, props)
  delete rest.className
  return h('textarea', Object.assign({ className: 'wfo-textarea ' + (props.className || '') }, rest))
}

function Select(props) {
  var options = props.options || []
  return h('select', {
    className: 'wfo-select ' + (props.className || ''), value: props.value === undefined || props.value === null ? '' : props.value,
    onChange: function (e) { props.onChange(e.target.value) }, disabled: props.disabled, style: props.style, title: props.title,
  }, options.map(function (o) {
    return h('option', { key: String(o.value), value: o.value, disabled: o.disabled }, o.label)
  }))
}

function Toggle(props) {
  return h('button', {
    type: 'button', role: 'switch', 'aria-checked': props.checked ? 'true' : 'false',
    className: 'wfo-toggle' + (props.checked ? ' on' : ''), disabled: props.disabled,
    onClick: function () { if (!props.disabled) props.onChange(!props.checked) },
  }, h('span', { className: 'wfo-toggle-knob' }))
}

function Tabs(props) {
  return h('div', { className: 'wfo-tabs' }, (props.items || []).map(function (it) {
    return h('button', {
      key: it.value, type: 'button',
      className: 'wfo-tab' + (props.value === it.value ? ' active' : ''),
      onClick: function () { props.onChange(it.value) },
    }, it.label)
  }))
}

function StatusBadge(props) {
  return h('span', { className: 'wfo-badge wfo-st-' + props.status }, STATUS_LABEL[props.status] || props.status)
}

function Chip(props) {
  return h('span', { className: 'wfo-chip' + (props.tone ? ' wfo-chip-' + props.tone : ''), title: props.title, style: props.style }, props.children)
}

function Notice(props) {
  if (!props.notice) return null
  return h('div', { className: 'wfo-notice ' + (props.notice.kind === 'err' ? 'wfo-notice-err' : 'wfo-notice-ok') }, props.notice.text)
}

function Modal(props) {
  useEffect(function () {
    function onKey(e) { if (e.key === 'Escape' && props.onClose) props.onClose() }
    window.addEventListener('keydown', onKey)
    return function () { window.removeEventListener('keydown', onKey) }
  }, [])
  return h('div', {
    className: 'wfo-modal-mask',
    onMouseDown: function (e) { if (e.target === e.currentTarget && props.onClose) props.onClose() },
  }, h('div', { className: 'wfo-modal', style: { width: props.width || 560 } },
    h('div', { className: 'wfo-modal-head' },
      h('div', { className: 'wfo-modal-title' }, props.title),
      h('button', { type: 'button', className: 'wfo-modal-close', onClick: props.onClose, title: '关闭' }, '✕')),
    h('div', { className: 'wfo-modal-body' }, props.children),
    props.footer ? h('div', { className: 'wfo-modal-foot' }, props.footer) : null))
}

function Empty(props) {
  return h('div', { className: 'wfo-empty' }, props.children)
}

function Pre(props) {
  return h('pre', { className: 'wfo-pre ' + (props.className || '') }, props.text || '')
}

/** 让组件在 props.key 变化时整体重建：包一层 key。 */
function keyed(Comp, key) { return h(Comp, { key: key }) }

// ── Hooks ────────────────────────────────────────────────────────────────────

/** 用 ref 保存最新的回调，按固定间隔轮询；active=false 时停止。 */
function usePoll(fn, ms, active) {
  var ref = useRef(fn)
  ref.current = fn
  var on = active === undefined ? true : active
  useEffect(function () {
    if (!on) return undefined
    ref.current()
    var t = window.setInterval(function () { ref.current() }, ms)
    return function () { window.clearInterval(t) }
  }, [ms, on])
}

function useSummary(ms) {
  var state = useState(null)
  var summary = state[0]
  var setSummary = state[1]
  usePoll(function () {
    api('/summary').then(setSummary).catch(function () { /* 轮询失败保持上次值 */ })
  }, ms || 3000, true)
  return summary
}

function useFlash() {
  var state = useState(null)
  var notice = state[0]
  var setNotice = state[1]
  var timer = useRef(null)
  var flash = useCallback(function (kind, text) {
    setNotice({ kind: kind, text: text })
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(function () { setNotice(null) }, 4000)
  }, [])
  return [notice, flash]
}


// ===== 05-styles.js =====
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


// ===== 10-agent-page.js =====
// ─────────────────────────────────────────────────────────────────────────────
// Agent 管理页：本机 Harness 状态条、Agent 角色库（列表 + 编辑器 + 测试）、公共共享上下文层
// ─────────────────────────────────────────────────────────────────────────────

function HarnessBar(props) {
  var harnesses = props.harnesses || []
  return h('div', { className: 'wfo-harness-bar' },
    h('span', { className: 'wfo-small wfo-muted' }, '本机 Harness 状态：'),
    harnesses.map(function (hh) {
      return h('span', { key: hh.id, className: 'wfo-harness', title: hh.detail || hh.version || '' },
        h('span', { className: 'wfo-harness-dot ' + (hh.available ? 'ok' : 'no') }),
        h('span', null, hh.name),
        h('span', { className: 'wfo-harness-ver' }, hh.available ? (hh.version || '已安装') : (hh.detail || '未检测到')))
    }),
    h('div', { className: 'wfo-spacer' }),
    h(Btn, { size: 'sm', icon: 'refresh', disabled: props.busy, onClick: props.onProbe }, props.busy ? '探测中…' : '重新探测'))
}

function AgentListItem(props) {
  var agent = props.agent
  var chips = []
  chips.push(h(Chip, { key: 'h' }, HARNESS_LABEL[agent.harness] || agent.harness))
  if (agent.model) chips.push(h(Chip, { key: 'm' }, agent.model))
  if (agent.harness === 'dsh') {
    chips.push(h(Chip, { key: 'e', tone: agent.executionMode === 'agent' ? 'accent' : undefined }, agent.executionMode === 'agent' ? 'Agent 工具' : '直连推理'))
  }
  if (agent.reasoningEffort) chips.push(h(Chip, { key: 'r' }, '推理 ' + agent.reasoningEffort))
  if (agent.inheritContext) chips.push(h(Chip, { key: 'i', tone: 'ok' }, '继承共享'))
  return h('div', { className: 'wfo-agent-item' + (props.active ? ' active' : ''), onClick: props.onClick },
    h('div', { className: 'wfo-agent-item-head' },
      h('span', { className: 'wfo-color-dot', style: { background: agent.color || '#6366f1' } }),
      h('span', { className: 'wfo-agent-name' }, agent.name),
      h('span', { className: 'wfo-agent-role' }, agent.role || '')),
    agent.description ? h('div', { className: 'wfo-small wfo-muted', style: { marginTop: 4 } }, agent.description) : null,
    h('div', { className: 'wfo-agent-chips' }, chips))
}

function SkillPicker(props) {
  var allSkills = props.allSkills || []
  var value = props.value || []
  var selected = {}
  value.forEach(function (id) { selected[id] = true })
  var known = {}
  allSkills.forEach(function (sk) { known[sk.id] = true })
  var extras = value.filter(function (id) { return !known[id] })
  var groups = {}
  var order = []
  allSkills.forEach(function (sk) {
    if (!groups[sk.source]) { groups[sk.source] = []; order.push(sk.source) }
    groups[sk.source].push(sk)
  })
  if (!allSkills.length && !extras.length) {
    return h('div', { className: 'wfo-muted wfo-small' }, props.emptyHint || '未在本机扫描到 Skills')
  }
  function toggle(id, checked) {
    var next = value.filter(function (v) { return v !== id })
    if (checked) next.push(id)
    props.onChange(next)
  }
  return h('div', { className: 'wfo-skill-list' },
    order.map(function (source) {
      return h('div', { key: source, className: 'wfo-skill-group' },
        h('div', { className: 'wfo-skill-source' }, source),
        groups[source].map(function (sk) {
          return h('label', { key: sk.id, className: 'wfo-skill-row', title: sk.description || sk.path || sk.id },
            h('input', { type: 'checkbox', checked: !!selected[sk.id], onChange: function (e) { toggle(sk.id, e.target.checked) } }),
            h('span', { className: 'wfo-skill-name' }, sk.name),
            sk.description ? h('span', { className: 'wfo-skill-desc' }, sk.description) : null)
        }))
    }),
    extras.length ? h('div', { className: 'wfo-skill-group' },
      h('div', { className: 'wfo-skill-source' }, '已选（未在本机扫描到）'),
      extras.map(function (id) {
        return h('label', { key: id, className: 'wfo-skill-row' },
          h('input', { type: 'checkbox', checked: true, onChange: function () { toggle(id, false) } }),
          h('span', { className: 'wfo-skill-name' }, id))
      })) : null)
}

function McpEditor(props) {
  var list = props.servers || []
  function update(i, patch) {
    props.onChange(list.map(function (s, j) { return j === i ? Object.assign({}, s, patch) : s }))
  }
  function add() {
    props.onChange(list.concat([{ id: uid('mcp'), name: '', transport: 'stdio', command: '', args: '', url: '', enabled: true }]))
  }
  function remove(i) {
    props.onChange(list.filter(function (_, j) { return j !== i }))
  }
  return h('div', { className: 'wfo-mcp-list' },
    list.map(function (s, i) {
      var transportSelect = h('select', {
        className: 'wfo-select', style: { width: 84 }, value: s.transport || 'stdio',
        onChange: function (e) { update(i, { transport: e.target.value }) },
      }, ['stdio', 'http', 'sse'].map(function (t) { return h('option', { key: t, value: t }, t) }))
      var endpoint = s.transport === 'stdio'
        ? [
            h('input', { key: 'cmd', className: 'wfo-input', placeholder: 'command（如 npx）', style: { width: 140 }, value: s.command || '', onChange: function (e) { update(i, { command: e.target.value }) } }),
            h('input', { key: 'args', className: 'wfo-input', placeholder: 'args（如 -y @modelcontextprotocol/server-filesystem）', style: { flex: 1, minWidth: 160 }, value: s.args || '', onChange: function (e) { update(i, { args: e.target.value }) } }),
          ]
        : h('input', { className: 'wfo-input', placeholder: 'URL（http:// 或 https://）', style: { flex: 1, minWidth: 180 }, value: s.url || '', onChange: function (e) { update(i, { url: e.target.value }) } })
      return h('div', { key: s.id || i, className: 'wfo-mcp-row' },
        h('div', { className: 'wfo-mcp-line' },
          h('input', { className: 'wfo-input', placeholder: '名称', style: { width: 110 }, value: s.name || '', onChange: function (e) { update(i, { name: e.target.value }) } }),
          transportSelect,
          endpoint,
          h('label', { className: 'wfo-inline-check' },
            h('input', { type: 'checkbox', checked: s.enabled !== false, onChange: function (e) { update(i, { enabled: e.target.checked }) } }), '启用'),
          h(Btn, { size: 'sm', kind: 'danger', onClick: function () { remove(i) } }, '删除')))
    }),
    h('div', null, h(Btn, { size: 'sm', icon: 'plus', onClick: add }, '新增 MCP Server')))
}

function AgentEditor(props) {
  var agent = props.agent
  var meta = props.meta || {}
  var shared = props.shared
  var draftState = useState(function () { return clone(agent) })
  var draft = draftState[0]
  var setDraft = draftState[1]
  var dirtyState = useState(false)
  var dirty = dirtyState[0]
  var setDirty = dirtyState[1]
  var savingState = useState(false)
  var saving = savingState[0]
  var setSaving = savingState[1]

  var providers = (meta.models && meta.models.providers) || []
  var customInit = !providers.some(function (p) { return p.id === agent.provider && (p.models || []).some(function (m) { return m.id === agent.model }) })
  var customState = useState(!!customInit)
  var customModel = customState[0]
  var setCustomModel = customState[1]

  var testPromptState = useState('')
  var testPrompt = testPromptState[0]
  var setTestPrompt = testPromptState[1]
  var testCwdState = useState((meta.workspaces && meta.workspaces[0] && meta.workspaces[0].path) || '')
  var testCwd = testCwdState[0]
  var setTestCwd = testCwdState[1]
  var testRunningState = useState(false)
  var testRunning = testRunningState[0]
  var setTestRunning = testRunningState[1]
  var testResultState = useState(null)
  var testResult = testResultState[0]
  var setTestResult = testResultState[1]

  function set(patch) {
    setDraft(function (d) { return Object.assign({}, d, patch) })
    setDirty(true)
  }
  function setCli(patch) {
    setDraft(function (d) { return Object.assign({}, d, { cli: Object.assign({}, d.cli, patch) }) })
    setDirty(true)
  }

  function save() {
    setSaving(true)
    api('/agents/' + encodeURIComponent(draft.id), { method: 'PUT', body: draft }).then(function (d) {
      props.onSaved(d.agent)
      setDraft(clone(d.agent))
      setDirty(false)
      props.flash('ok', 'Agent 已保存')
    }).catch(function (e) { props.flash('err', e.message) }).finally(function () { setSaving(false) })
  }

  function remove() {
    if (!window.confirm('确定删除 Agent「' + draft.name + '」吗？')) return
    api('/agents/' + encodeURIComponent(draft.id), { method: 'DELETE' }).then(function () {
      props.flash('ok', '已删除 Agent')
      props.onDeleted()
    }).catch(function (e) { props.flash('err', e.message) })
  }

  function runTest() {
    if (!testPrompt.trim() || testRunning) return
    setTestRunning(true)
    setTestResult(null)
    api('/agents/' + encodeURIComponent(draft.id) + '/test', { method: 'POST', body: { prompt: testPrompt.trim(), cwd: testCwd.trim() } })
      .then(function (d) { setTestResult(d) })
      .catch(function (e) { setTestResult({ ok: false, error: e.message, logs: [], toolCalls: [], durationMs: 0 }) })
      .finally(function () { setTestRunning(false) })
  }

  // 模型下拉选项
  var modelOptions = [{ value: '', label: '请选择模型…' }]
  providers.forEach(function (p) {
    (p.models || []).forEach(function (m) {
      modelOptions.push({ value: p.id + '::' + m.id, label: (p.name || p.id) + ' / ' + m.id })
    })
  })
  modelOptions.push({ value: '__custom__', label: '自定义（手动输入 Provider 与模型）' })
  var modelValue = customModel ? '__custom__' : (draft.provider && draft.model ? draft.provider + '::' + draft.model : '')
  function onModelChange(v) {
    if (v === '__custom__') { setCustomModel(true); return }
    setCustomModel(false)
    if (!v) { set({ provider: '', model: '' }); return }
    var idx = v.indexOf('::')
    set({ provider: v.slice(0, idx), model: v.slice(idx + 2) })
  }

  var harnesses = meta.harnesses || []
  var harnessAvail = {}
  harnesses.forEach(function (hh) { harnessAvail[hh.id] = hh.available })
  var harnessSelectOptions = HARNESS_OPTIONS.map(function (o) {
    var avail = harnessAvail[o.value]
    return { value: o.value, label: o.label + (avail === false ? '（未检测到）' : '') }
  })

  var inheritedMcp = ((shared && shared.mcpServers) || []).filter(function (m) { return m.enabled !== false })
  var workspaceOptions = (meta.workspaces || []).map(function (w) { return w.path })

  return h('div', null,
    h('div', { className: 'wfo-card' },
      h('div', { className: 'wfo-card-head' },
        h('span', { className: 'wfo-color-dot', style: { background: draft.color || '#6366f1', width: 12, height: 12 } }),
        h('span', { className: 'wfo-card-title' }, draft.name || '未命名 Agent'),
        dirty ? h(Chip, { tone: 'warn' }, '未保存') : null,
        h('div', { className: 'wfo-spacer' }),
        h(Btn, { kind: 'primary', disabled: saving || !dirty, onClick: save }, saving ? '保存中…' : '保存'),
        h(Btn, { kind: 'danger', disabled: saving, onClick: remove }, '删除')),
      h('div', { className: 'wfo-grid2' },
        h(Field, { label: '名称', required: true }, h(Input, { value: draft.name || '', onChange: function (e) { set({ name: e.target.value }) } })),
        h(Field, { label: '分工角色' }, h(Input, { value: draft.role || '', onChange: function (e) { set({ role: e.target.value }) } }))),
      h(Field, { label: '角色说明' }, h(Textarea, { rows: 2, value: draft.description || '', onChange: function (e) { set({ description: e.target.value }) } })),
      h(Field, { label: '色标' },
        h('div', { className: 'wfo-row-wrap' },
          h('div', { className: 'wfo-color-swatches' },
            COLOR_PALETTE.map(function (c) {
              return h('button', {
                key: c, type: 'button', title: c,
                className: 'wfo-swatch' + ((draft.color || '').toLowerCase() === c ? ' active' : ''),
                style: { background: c }, onClick: function () { set({ color: c }) },
              })
            })),
          h('input', { className: 'wfo-input', style: { width: 90 }, value: draft.color || '', onChange: function (e) { set({ color: e.target.value }) } })))),

    h('div', { className: 'wfo-card' },
      h('div', { className: 'wfo-h2' }, '运行配置'),
      h('div', { className: 'wfo-grid2' },
        h(Field, { label: '接入 Harness' },
          h(Select, { value: draft.harness || 'dsh', onChange: function (v) { set({ harness: v }) }, options: harnessSelectOptions })),
        h(Field, { label: '推理强度' },
          h(Select, { value: draft.reasoningEffort || '', onChange: function (v) { set({ reasoningEffort: v }) }, options: REASONING_OPTIONS }))),
      h(Field, { label: '模型', hint: '优先列出本机探测到的模型，也可手动输入 Provider 与模型 ID' },
        h('div', { className: 'wfo-row' },
          h(Select, { className: 'wfo-grow', value: modelValue, onChange: onModelChange, options: modelOptions }),
          customModel ? [
            h(Input, { key: 'p', placeholder: 'Provider（如 tokenbank）', style: { width: 150 }, value: draft.provider || '', onChange: function (e) { set({ provider: e.target.value }) } }),
            h(Input, { key: 'm', placeholder: '模型 ID', style: { width: 190 }, value: draft.model || '', onChange: function (e) { set({ model: e.target.value }) } }),
          ] : null)),
      (draft.harness || 'dsh') === 'dsh'
        ? h(Field, { label: 'DSH 执行模式' },
            h('div', { className: 'wfo-row-wrap' },
              [
                { value: 'direct', title: '直连推理模式', desc: '轻量快速，适合编排 / 方案' },
                { value: 'agent', title: '完整 Agent 模式', desc: '自带文件 / 终端 / 搜索工具，自动免审批' },
              ].map(function (opt) {
                var on = (draft.executionMode || 'direct') === opt.value
                return h('button', {
                  key: opt.value, type: 'button',
                  className: 'wfo-btn' + (on ? ' wfo-btn-primary' : ''),
                  title: opt.desc, onClick: function () { set({ executionMode: opt.value }) },
                }, opt.title + ' — ' + opt.desc)
              })))
        : null,
      h(Field, { label: '是否继承公共共享上下文' },
        h('div', { className: 'wfo-row' },
          h(Toggle, { checked: draft.inheritContext !== false, onChange: function (v) { set({ inheritContext: v }) } }),
          h('span', { className: 'wfo-small wfo-muted' }, draft.inheritContext !== false ? '执行时自动合并注入公共 AGENTS.md / Skills / MCP' : '不继承公共上下文'))),
      h('details', { className: 'wfo-details' },
        h('summary', null, 'CLI 选项'),
        h('div', { className: 'wfo-details-body' },
          h('div', { className: 'wfo-grid2' },
            h(Field, { label: '跳过权限确认' },
              h('div', { className: 'wfo-row' },
                h(Toggle, { checked: !!(draft.cli && draft.cli.skipPermissions), onChange: function (v) { setCli({ skipPermissions: v }) } }),
                h('span', { className: 'wfo-small wfo-muted' }, '以 CLI 的免确认标志运行'))),
            h(Field, { label: '超时时间（秒）', hint: '0 表示使用默认 600 秒' },
              h(Input, { type: 'number', min: 0, value: draft.cli && draft.cli.timeoutSec ? draft.cli.timeoutSec : 0, onChange: function (e) { setCli({ timeoutSec: Math.max(0, Number(e.target.value) || 0) }) } }))),
          h(Field, { label: '额外参数', hint: '附加到该 Harness 命令行末尾的参数' },
            h(Input, { value: (draft.cli && draft.cli.extraArgs) || '', onChange: function (e) { setCli({ extraArgs: e.target.value }) } })),
          h(Field, { label: '自定义命令 / 参数模板', hint: '仅「自定义 CLI」Harness 使用；支持 {prompt} {model} {provider} {cwd} 占位符' },
            h(Textarea, { rows: 2, value: (draft.cli && draft.cli.customCommand) || '', placeholder: '例如：my-cli --model {model} {prompt}', onChange: function (e) { setCli({ customCommand: e.target.value }) } })),
          h(Field, { label: '隔离配置目录' },
            h('div', { className: 'wfo-row' },
              h(Toggle, { checked: !!(draft.cli && draft.cli.isolatedConfigDir), onChange: function (v) { setCli({ isolatedConfigDir: v }) } }),
              h('span', { className: 'wfo-small wfo-muted' }, '为该 Agent 使用独立的 CLI 配置目录')))))),

    h('div', { className: 'wfo-card' },
      h('div', { className: 'wfo-h2' }, '专属配置'),
      h(Field, { label: '专属 AGENTS 指令' },
        h(Textarea, { rows: 6, value: draft.instructions || '', onChange: function (e) { set({ instructions: e.target.value }) } })),
      h(Field, { label: '专属 Skills' },
        h(SkillPicker, { allSkills: meta.skills || [], value: draft.skills || [], onChange: function (v) { set({ skills: v }) } })),
      h(Field, { label: '专属 MCP Servers' },
        h(McpEditor, { servers: draft.mcpServers || [], onChange: function (v) { set({ mcpServers: v }) } }),
        inheritedMcp.length
          ? h('div', { className: 'wfo-small wfo-muted', style: { marginTop: 6 } },
              '从公共层继承的 MCP：' + inheritedMcp.map(function (m) { return m.name || m.command || m.url || m.id }).join('、'))
          : null)),

    h('div', { className: 'wfo-card' },
      h('div', { className: 'wfo-h2' }, '测试 Agent'),
      h(Field, { label: '测试 Prompt' },
        h(Textarea, { rows: 3, value: testPrompt, placeholder: '输入一段测试 Prompt，验证该 Agent 的运行端、模型与指令是否生效', onChange: function (e) { setTestPrompt(e.target.value) } })),
      h(Field, { label: '工作目录', hint: workspaceOptions.length ? '可从已发现的工作区中选择，也可输入任意本地绝对路径' : '输入本地绝对路径' },
        h('div', { className: 'wfo-row' },
          h(Input, { className: 'wfo-grow', value: testCwd, onChange: function (e) { setTestCwd(e.target.value) } }),
          workspaceOptions.length ? h('select', {
            className: 'wfo-select', style: { width: 190 }, value: '',
            onChange: function (e) { if (e.target.value) setTestCwd(e.target.value) },
          }, [{ value: '', label: '选择已发现的工作区…' }].concat((meta.workspaces || []).map(function (w) { return { value: w.path, label: w.title || w.path } })).map(function (o) { return h('option', { key: o.value, value: o.value }, o.label) })) : null)),
      h(Btn, { kind: 'primary', icon: 'play', disabled: testRunning || !testPrompt.trim(), onClick: runTest }, testRunning ? '运行中…' : '运行测试'),
      testResult ? h('div', { className: 'wfo-test-result' },
        h('div', { className: 'wfo-row', style: { marginBottom: 6 } },
          h(Chip, { tone: testResult.ok ? 'ok' : 'err' }, testResult.ok ? '成功' : '失败'),
          h('span', { className: 'wfo-small wfo-muted' }, '耗时 ' + fmtDuration(testResult.durationMs)),
          testResult.sessionId ? h('span', { className: 'wfo-small wfo-muted' }, '会话 ' + testResult.sessionId) : null),
        testResult.error ? h('div', { className: 'wfo-errobox' }, testResult.error) : null,
        testResult.toolCalls && testResult.toolCalls.length
          ? h('div', { className: 'wfo-toolrow' }, testResult.toolCalls.map(function (tc, i) { return h(Chip, { key: i }, '工具：' + tc.name) }))
          : null,
        testResult.ok ? h(Pre, { text: testResult.text || '（无输出）' }) : null,
        testResult.logs && testResult.logs.length
          ? h('details', { className: 'wfo-details', style: { marginTop: 8 } },
              h('summary', null, '日志（' + testResult.logs.length + '）'),
              h('div', { className: 'wfo-log-list' }, testResult.logs.map(function (l, i) {
                return h('div', { key: i, className: 'wfo-log-row' },
                  h('span', { className: 'wfo-log-time' }, fmtClock(l.time)),
                  h('span', { className: 'wfo-log-level' }, l.level || 'info'),
                  h('span', null, l.message))
              })))
          : null)
        : null))
}

function SharedContextTab(props) {
  var shared = props.shared
  var state = useState(function () { return shared ? clone(shared) : null })
  var draft = state[0]
  var setDraft = state[1]
  var savingState = useState(false)
  var saving = savingState[0]
  var setSaving = savingState[1]

  useEffect(function () {
    if (shared && !draft) setDraft(clone(shared))
  }, [shared])

  if (!draft) return h('div', { className: 'wfo-scroll' }, h(Empty, null, '加载中…'))
  function set(patch) { setDraft(function (d) { return Object.assign({}, d, patch) }) }
  function save() {
    setSaving(true)
    api('/shared-context', {
      method: 'PUT',
      body: {
        agentsMd: draft.agentsMd,
        skills: draft.skills,
        mcpServers: draft.mcpServers,
        defaultOrchestratorAgentId: draft.defaultOrchestratorAgentId,
      },
    }).then(function (d) {
      setDraft(clone(d.sharedContext))
      props.onSaved(d.sharedContext)
      props.flash('ok', '公共共享上下文已保存')
    }).catch(function (e) { props.flash('err', e.message) }).finally(function () { setSaving(false) })
  }
  var agentOptions = [{ value: '', label: '未设置' }].concat((props.agents || []).map(function (a) {
    return { value: a.id, label: a.name + (a.role ? ' · ' + a.role : '') }
  }))
  return h('div', { className: 'wfo-scroll' },
    h('div', { className: 'wfo-infobox' }, '所有开启「继承公共共享上下文」的 Agent 执行时，会自动合并注入此处的公共 AGENTS.md、公共 Skills 与公共 MCP Servers。'),
    h('div', { className: 'wfo-card' },
      h(Field, { label: '默认全局调度 Agent' },
        h(Select, { value: draft.defaultOrchestratorAgentId || '', onChange: function (v) { set({ defaultOrchestratorAgentId: v }) }, options: agentOptions })),
      h(Field, { label: '公共 AGENTS.md' },
        h(Textarea, { rows: 12, value: draft.agentsMd || '', onChange: function (e) { set({ agentsMd: e.target.value }) } })),
      h(Field, { label: '公共 Skills' },
        h(SkillPicker, { allSkills: (props.meta && props.meta.skills) || [], value: draft.skills || [], onChange: function (v) { set({ skills: v }) } })),
      h(Field, { label: '公共 MCP Servers' },
        h(McpEditor, { servers: draft.mcpServers || [], onChange: function (v) { set({ mcpServers: v }) } })),
      h('div', { className: 'wfo-row' },
        h(Btn, { kind: 'primary', disabled: saving, onClick: save }, saving ? '保存中…' : '保存公共共享上下文'),
        h('span', { className: 'wfo-small wfo-muted' }, '最近更新：' + (draft.updatedAt ? fmtDateTime(draft.updatedAt) : '—')))))
}

function AgentManagerPage() {
  var tabState = useState('agents')
  var tab = tabState[0]
  var setTab = tabState[1]
  var agentsState = useState([])
  var agents = agentsState[0]
  var setAgents = agentsState[1]
  var sharedState = useState(null)
  var shared = sharedState[0]
  var setShared = sharedState[1]
  var metaState = useState(null)
  var meta = metaState[0]
  var setMeta = metaState[1]
  var selState = useState(null)
  var selId = selState[0]
  var setSelId = selState[1]
  var flashPair = useFlash()
  var notice = flashPair[0]
  var flash = flashPair[1]
  var loadState = useState(true)
  var loading = loadState[0]
  var setLoading = loadState[1]
  var probeState = useState(false)
  var probeBusy = probeState[0]
  var setProbeBusy = probeState[1]

  var reloadAgents = useCallback(function () {
    return api('/agents').then(function (d) { setAgents(d.agents || []) })
  }, [])
  var reloadShared = useCallback(function () {
    return api('/shared-context').then(function (d) { setShared(d.sharedContext) })
  }, [])
  var reloadMeta = useCallback(function () {
    return api('/meta').then(setMeta).catch(function (e) { flash('err', e.message) })
  }, [flash])

  useEffect(function () {
    Promise.all([reloadAgents(), reloadShared(), reloadMeta()])
      .catch(function (e) { flash('err', e.message) })
      .finally(function () { setLoading(false) })
  }, [])

  function probe() {
    setProbeBusy(true)
    api('/probe', { method: 'POST' }).then(function (d) {
      setMeta(function (m) { return m ? Object.assign({}, m, { harnesses: d.harnesses }) : m })
    }).catch(function (e) { flash('err', e.message) }).finally(function () { setProbeBusy(false) })
  }

  function createAgent() {
    var providers = (meta && meta.models && meta.models.providers) || []
    var firstProvider = providers[0]
    var firstModel = firstProvider && firstProvider.models && firstProvider.models[0]
    var body = {
      name: '新 Agent',
      role: '',
      color: COLOR_PALETTE[agents.length % COLOR_PALETTE.length],
      harness: 'dsh',
      provider: firstProvider ? firstProvider.id : '',
      model: firstModel ? firstModel.id : '',
      executionMode: 'direct',
      inheritContext: true,
    }
    api('/agents', { method: 'POST', body: body }).then(function (d) {
      return reloadAgents().then(function () {
        setSelId(d.agent.id)
        setTab('agents')
        flash('ok', '已创建新 Agent')
      })
    }).catch(function (e) { flash('err', e.message) })
  }

  var selectedAgent = null
  for (var i = 0; i < agents.length; i++) { if (agents[i].id === selId) { selectedAgent = agents[i]; break } }

  return h('div', { className: 'wfo-page' },
    h('div', { className: 'wfo-topbar' },
      h('div', null,
        h('div', { className: 'wfo-topbar-title' }, 'Agent 管理'),
        h('div', { className: 'wfo-topbar-sub' }, '管理可复用的 Agent 角色配置与公共共享上下文，并测试 Agent'))),
    h(HarnessBar, { harnesses: (meta && meta.harnesses) || [], busy: probeBusy, onProbe: probe }),
    h('div', { className: 'wfo-topbar', style: { paddingTop: 8, paddingBottom: 8 } },
      h(Tabs, {
        value: tab, onChange: setTab,
        items: [
          { value: 'agents', label: 'Agent 角色库 (' + agents.length + ')' },
          { value: 'shared', label: '公共共享上下文层' },
        ],
      }),
      h('div', { className: 'wfo-spacer' }),
      notice ? h(Notice, { notice: notice }) : null,
      tab === 'agents' ? h(Btn, { icon: 'plus', onClick: createAgent }, '新建 Agent') : null),
    loading
      ? h('div', { className: 'wfo-scroll' }, h(Empty, null, '加载中…'))
      : tab === 'agents'
        ? h('div', { className: 'wfo-cols' },
            h('div', { className: 'wfo-col-list' },
              agents.length === 0
                ? h(Empty, null, '还没有 Agent，点击右上角「新建 Agent」')
                : agents.map(function (a) {
                    return h(AgentListItem, { key: a.id, agent: a, active: a.id === selId, onClick: function () { setSelId(a.id) } })
                  })),
            h('div', { className: 'wfo-col-main' },
              selectedAgent
                ? h(AgentEditor, {
                    key: selectedAgent.id,
                    agent: selectedAgent,
                    agents: agents,
                    shared: shared,
                    meta: meta,
                    flash: flash,
                    onSaved: function (a) { setAgents(function (list) { return list.map(function (x) { return x.id === a.id ? a : x }) }) },
                    onDeleted: function () { setSelId(null); reloadAgents() },
                  })
                : h(Empty, null, '从左侧选择一个 Agent 进行编辑，或新建一个 Agent')))
        : h(SharedContextTab, { shared: shared, agents: agents, meta: meta, onSaved: setShared, flash: flash }))
}


// ===== 20-workflows-page.js =====
// ─────────────────────────────────────────────────────────────────────────────
// Workflows 页面：模版广场、执行记录、模版编辑器（结构化表单 + 可视化画布）、发起任务弹窗
// ─────────────────────────────────────────────────────────────────────────────

function StageChainPreview(props) {
  var stages = props.stages || []
  return h('div', { className: 'wfo-flow' }, stages.map(function (st, i) {
    var parallel = st.parallel && st.slots && st.slots.length > 1
    return h('span', { key: st.id || i, style: { display: 'inline-flex', alignItems: 'center', gap: 4 } },
      i > 0 ? h('span', { className: 'wfo-flow-arrow' }, '⇒') : null,
      h('span', { className: 'wfo-flow-stage' },
        st.name || '未命名',
        parallel ? h('span', { className: 'wfo-chip wfo-chip-accent' }, '并行') : null))
  }))
}

function TemplateCard(props) {
  var template = props.template
  var agents = props.agents || []
  function agentName(id) {
    for (var i = 0; i < agents.length; i++) { if (agents[i].id === id) return agents[i].name }
    return id || '默认'
  }
  var stages = template.stages || []
  var slotCount = 0
  stages.forEach(function (st) { slotCount += (st.slots || []).length })
  return h('div', { className: 'wfo-tpl-card' },
    h('div', { className: 'wfo-tpl-name' }, template.name),
    h('div', { className: 'wfo-row-wrap' },
      h(Chip, null, stages.length + ' 阶段 · ' + slotCount + ' 槽位'),
      h(Chip, null, '调度 Agent：' + (template.orchestratorAgentId ? agentName(template.orchestratorAgentId) : '默认')),
      (template.tags || []).map(function (t, i) { return h(Chip, { key: i, tone: 'accent' }, t) })),
    h('div', { className: 'wfo-tpl-desc' }, template.description || '（暂无简介）'),
    h(StageChainPreview, { stages: stages }),
    h('div', { className: 'wfo-tpl-actions' },
      h(Btn, { kind: 'primary', size: 'sm', icon: 'play', onClick: function () { props.onUse(template) } }, '使用此模版'),
      h(Btn, { size: 'sm', icon: 'edit', onClick: function () { props.onEdit(template) } }, '编辑编排'),
      h(Btn, { size: 'sm', icon: 'copy', onClick: function () { props.onDuplicate(template) } }, '复制'),
      h(Btn, { size: 'sm', kind: 'danger', icon: 'trash', onClick: function () { props.onDelete(template) } }, '删除')))
}

function ActiveTaskCard(props) {
  var run = props.run
  return h('div', { className: 'wfo-active-card', onClick: function () { props.onOpen(run) } },
    h('div', { className: 'wfo-row' },
      h('span', { style: { fontWeight: 600, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, run.title),
      h(StatusBadge, { status: run.status }),
      h(Btn, { size: 'sm', kind: 'danger', onClick: function (e) { if (e && e.stopPropagation) e.stopPropagation(); props.onCancel(run) } }, '取消')),
    h('div', { className: 'wfo-row-wrap wfo-small wfo-muted' },
      h('span', null, '阶段 ' + (run.currentStageIndex + 1) + '/' + run.stageCount),
      h('span', null, '当前节点：' + (run.currentStageName || '—')),
      run.parallel ? h(Chip, { tone: 'accent' }, '并行') : null,
      run.orchestratorAgentName ? h('span', null, '调度 Agent：' + run.orchestratorAgentName) : null),
    h('div', { className: 'wfo-progress' }, h('div', { className: 'wfo-progress-bar', style: { width: Math.max(3, run.progress || 0) + '%' } })))
}

function HistoryView(props) {
  var runs = props.runs || []
  if (!runs.length) return h(Empty, null, '还没有执行记录')
  return h('div', null, runs.map(function (r) {
    return h('div', { key: r.id, className: 'wfo-list-row' },
      h('div', { className: 'wfo-grow', style: { minWidth: 0 } },
        h('div', { className: 'wfo-row-wrap' },
          h('span', { style: { fontWeight: 600 } }, r.title),
          h(StatusBadge, { status: r.status }),
          h(Chip, null, r.templateName)),
        h('div', { className: 'wfo-small wfo-muted', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, r.requirementSnippet || '（无需求摘要）')),
      h('span', { className: 'wfo-small wfo-muted', style: { whiteSpace: 'nowrap' } }, fmtDateTime(r.createdAt)),
      h(Btn, { size: 'sm', onClick: function () { props.onOpen(r) } }, '查看详情'),
      h(Btn, { size: 'sm', kind: 'danger', onClick: function () { props.onDelete(r) } }, '删除'))
  }))
}

// ── 模版编辑器 ────────────────────────────────────────────────────────────────

function StageEditorCard(props) {
  var stage = props.stage
  var stages = props.stages || []
  var agents = props.agents || []
  var total = props.total || 1
  var index = props.index || 0
  var slots = stage.slots || []

  function patch(p) { props.onPatch(p) }
  function patchSlot(j, p) {
    patch({ slots: slots.map(function (sl, k) { return k === j ? Object.assign({}, sl, p) : sl }) })
  }
  function addSlot() {
    patch({ slots: slots.concat([{ id: uid('sl'), name: '新槽位', agentId: '', responsibility: '' }]) })
  }
  function removeSlot(j) {
    if (slots.length <= 1) return
    patch({ slots: slots.filter(function (_, k) { return k !== j }) })
  }
  var agentOptions = [{ value: '', label: '未绑定' }].concat(agents.map(function (a) {
    return { value: a.id, label: a.name + (a.role ? ' · ' + a.role : '') }
  }))
  return h('div', { className: 'wfo-stage-card' },
    h('div', { className: 'wfo-stage-head' },
      h('span', { className: 'wfo-stage-index' }, String(index + 1)),
      h('span', { className: 'wfo-small wfo-muted', style: { flex: 1 } }, '阶段 ' + (index + 1) + ' / ' + total),
      props.onMove ? [
        h(IconBtn, { key: 'u', icon: 'up', title: '上移', disabled: index === 0, onClick: function () { props.onMove(-1) } }),
        h(IconBtn, { key: 'd', icon: 'down', title: '下移', disabled: index === total - 1, onClick: function () { props.onMove(1) } }),
      ] : null,
      props.onInsert ? h(Btn, { size: 'sm', onClick: props.onInsert }, '插入节点') : null,
      props.onRemove ? h(Btn, { size: 'sm', kind: 'danger', onClick: props.onRemove }, '删除') : null),
    h('div', { className: 'wfo-grid2' },
      h(Field, { label: '节点名称', required: true }, h(Input, { value: stage.name || '', onChange: function (e) { patch({ name: e.target.value }) } })),
      h(Field, { label: 'Agent 数量' },
        h('div', { className: 'wfo-row', style: { paddingTop: 4 } },
          h('span', null, slots.length + ' 个槽位'),
          h('span', { className: 'wfo-small wfo-muted' }, (stage.parallel && slots.length > 1) ? '多 Agent 并行' : '串行执行')))),
    h(Field, { label: '节点作用' }, h(Textarea, { rows: 2, value: stage.purpose || '', onChange: function (e) { patch({ purpose: e.target.value }) } })),
    h(Field, { label: '交付产物契约（outputContract）' }, h(Textarea, { rows: 2, value: stage.outputContract || '', onChange: function (e) { patch({ outputContract: e.target.value }) } })),
    h(Field, { label: '多 Agent 执行模式' },
      h('div', { className: 'wfo-row' },
        h(Toggle, { checked: !!stage.parallel, onChange: function (v) { patch({ parallel: v }) } }),
        h('span', { className: 'wfo-small wfo-muted' }, stage.parallel ? '并行协作：槽位同时执行' : '串行：槽位按顺序逐个执行'))),
    h('div', { className: 'wfo-h3' }, '槽位配置'),
    slots.map(function (sl, j) {
      return h('div', { key: sl.id || j, className: 'wfo-slot-box' },
        h('div', { className: 'wfo-slot-head' },
          h('span', null, '槽位 ' + (j + 1)),
          h('div', { className: 'wfo-spacer' }),
          slots.length > 1 ? h(Btn, { size: 'sm', kind: 'danger', onClick: function () { removeSlot(j) } }, '移除槽位') : null),
        h('div', { className: 'wfo-grid2' },
          h(Field, { label: '分工名称' }, h(Input, { value: sl.name || '', onChange: function (e) { patchSlot(j, { name: e.target.value }) } })),
          h(Field, { label: '绑定本地 Agent' }, h(Select, { value: sl.agentId || '', onChange: function (v) { patchSlot(j, { agentId: v }) }, options: agentOptions }))),
        h(Field, { label: '具体职责' }, h(Textarea, { rows: 2, value: sl.responsibility || '', onChange: function (e) { patchSlot(j, { responsibility: e.target.value }) } })))
    }),
    h(Btn, { size: 'sm', icon: 'plus', onClick: addSlot }, '添加槽位'))
}

var CANVAS_NODE_W = 220
var CANVAS_NODE_H = 78

function StageCanvas(props) {
  var stages = props.stages || []
  var dragRef = useRef(null)
  function onPointerDown(e, i) {
    if (e.button !== 0) return
    var st = stages[i]
    dragRef.current = { i: i, sx: e.clientX, sy: e.clientY, ox: st.position.x || 0, oy: st.position.y || 0, moved: false }
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch (err) { /* 合成事件没有 pointerId 时忽略 */ }
  }
  function onPointerMove(e) {
    var d = dragRef.current
    if (!d) return
    var dx = e.clientX - d.sx
    var dy = e.clientY - d.sy
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return
    d.moved = true
    if (props.onMove) props.onMove(d.i, { x: Math.max(0, Math.round(d.ox + dx)), y: Math.max(0, Math.round(d.oy + dy)) })
  }
  function onPointerUp() {
    var d = dragRef.current
    if (!d) return
    dragRef.current = null
    if (!d.moved && props.onSelect) props.onSelect(d.i)
  }
  var maxX = 720
  var maxY = 420
  stages.forEach(function (st) {
    maxX = Math.max(maxX, (st.position.x || 0) + CANVAS_NODE_W + 140)
    maxY = Math.max(maxY, (st.position.y || 0) + CANVAS_NODE_H + 120)
  })
  var connectors = []
  for (var i = 0; i < stages.length - 1; i++) {
    var a = stages[i].position
    var b = stages[i + 1].position
    var x1 = (a.x || 0) + CANVAS_NODE_W
    var y1 = (a.y || 0) + CANVAS_NODE_H / 2
    var x2 = b.x || 0
    var y2 = (b.y || 0) + CANVAS_NODE_H / 2
    connectors.push(h('path', {
      key: 'c' + i, fill: 'none', stroke: 'var(--wfo-muted)', strokeWidth: 1.5, markerEnd: 'url(#wfo-arrow)',
      d: 'M' + x1 + ' ' + y1 + ' C ' + (x1 + 60) + ' ' + y1 + ', ' + (x2 - 60) + ' ' + y2 + ', ' + x2 + ' ' + y2,
    }))
  }
  return h('div', { className: 'wfo-canvas-wrap' },
    h('div', { className: 'wfo-canvas' },
      h('div', { className: 'wfo-canvas-inner', style: { width: maxX, height: maxY } },
        h('svg', { style: { position: 'absolute', left: 0, top: 0, width: maxX, height: maxY, pointerEvents: 'none' } },
          h('defs', null, h('marker', { id: 'wfo-arrow', markerWidth: 8, markerHeight: 8, refX: 7, refY: 4, orient: 'auto' },
            h('path', { d: 'M0 0 L8 4 L0 8 z', fill: 'var(--wfo-muted)' }))),
          connectors),
        stages.map(function (st, i2) {
          var cnt = (st.slots || []).length
          return h('div', {
            key: st.id || i2,
            className: 'wfo-node' + (props.selectedIndex === i2 ? ' selected' : ''),
            style: { left: (st.position.x || 0), top: (st.position.y || 0) },
            onPointerDown: function (e) { onPointerDown(e, i2) },
            onPointerMove: onPointerMove,
            onPointerUp: onPointerUp,
          },
            h('div', { className: 'wfo-node-title' },
              h('span', { className: 'wfo-stage-index', style: { width: 18, height: 18, fontSize: 10 } }, String(i2 + 1)),
              h('span', null, st.name || '未命名阶段')),
            h('div', { className: 'wfo-node-meta' },
              cnt + ' 槽位 · ' + ((st.parallel && cnt > 1) ? '并行' : '串行')))
        }))),
    h('div', { className: 'wfo-canvas-side' }, props.editor || null))
}

function TemplateEditor(props) {
  var template = props.template
  var agents = props.agents || []
  var draftState = useState(function () { return clone(template) })
  var draft = draftState[0]
  var setDraft = draftState[1]
  var viewState = useState('form')
  var view = viewState[0]
  var setView = viewState[1]
  var selState = useState(0)
  var selStage = selState[0]
  var setSelStage = selState[1]
  var savingState = useState(false)
  var saving = savingState[0]
  var setSaving = savingState[1]
  var dirtyState = useState(false)
  var dirty = dirtyState[0]
  var setDirty = dirtyState[1]
  var tagsState = useState((template.tags || []).join('，'))
  var tagsText = tagsState[0]
  var setTagsText = tagsState[1]
  var flashPair = useFlash()
  var notice = flashPair[0]
  var flash = flashPair[1]

  function set(patch) {
    setDraft(function (d) { return Object.assign({}, d, patch) })
    setDirty(true)
  }
  function setStage(i, patch) {
    setDraft(function (d) {
      var stages = d.stages.slice()
      stages[i] = Object.assign({}, stages[i], patch)
      return Object.assign({}, d, { stages: stages })
    })
    setDirty(true)
  }
  function nextPosition() {
    var maxX = 40
    draft.stages.forEach(function (st) { maxX = Math.max(maxX, (st.position && st.position.x) || 0) })
    return { x: maxX + 280, y: 100 }
  }
  function newStage() {
    return {
      id: uid('st'), name: '新阶段', purpose: '', outputContract: '', parallel: false,
      position: nextPosition(), slots: [{ id: uid('sl'), name: '新槽位', agentId: '', responsibility: '' }],
    }
  }
  function addStageAfter(i) {
    var stages = draft.stages.slice()
    stages.splice(i + 1, 0, newStage())
    set({ stages: stages })
    setSelStage(i + 1)
  }
  function addStageAtEnd() {
    var stages = draft.stages.concat([newStage()])
    set({ stages: stages })
    setSelStage(stages.length - 1)
  }
  function moveStage(i, dir) {
    var j = i + dir
    if (j < 0 || j >= draft.stages.length) return
    var stages = draft.stages.slice()
    var tmp = stages[i]
    stages[i] = stages[j]
    stages[j] = tmp
    set({ stages: stages })
    if (selStage === i) setSelStage(j)
    else if (selStage === j) setSelStage(i)
  }
  function removeStage(i) {
    if (draft.stages.length <= 1) { flash('err', '至少保留一个阶段'); return }
    if (!window.confirm('确定删除阶段「' + (draft.stages[i].name || '未命名') + '」吗？')) return
    var stages = draft.stages.filter(function (_, k) { return k !== i })
    set({ stages: stages })
    setSelStage(Math.min(selStage, stages.length - 1))
  }

  function save() {
    if (saving) return Promise.resolve(null)
    setSaving(true)
    return api('/templates/' + encodeURIComponent(draft.id), { method: 'PUT', body: draft })
      .then(function (d) {
        setDraft(clone(d.template))
        setDirty(false)
        flash('ok', '模版已保存')
        if (props.onSaved) props.onSaved(d.template)
        return d.template
      })
      .catch(function (e) { flash('err', e.message); return null })
      .finally(function () { setSaving(false) })
  }
  function saveAndRun() {
    save().then(function (tpl) { if (tpl && props.onRun) props.onRun(tpl) })
  }

  var orchestratorOptions = [{ value: '', label: '使用公共共享上下文的默认调度 Agent' }].concat(agents.map(function (a) {
    return { value: a.id, label: a.name + (a.role ? ' · ' + a.role : '') }
  }))
  var selStageData = draft.stages[selStage]
  var canvasEditor = selStageData
    ? h(StageEditorCard, {
        stage: selStageData, index: selStage, total: draft.stages.length, agents: agents,
        onPatch: function (p) { setStage(selStage, p) },
        onMove: function (dir) { moveStage(selStage, dir) },
        onInsert: function () { addStageAfter(selStage) },
        onRemove: function () { removeStage(selStage) },
      })
    : null

  return h('div', { className: 'wfo-page' },
    h('div', { className: 'wfo-topbar' },
      h(IconBtn, { icon: 'back', title: '返回', onClick: props.onBack }),
      h('div', { className: 'wfo-topbar-title' }, '编辑编排'),
      dirty ? h(Chip, { tone: 'warn' }, '未保存') : null,
      h('div', { className: 'wfo-spacer' }),
      h(Tabs, { value: view, onChange: setView, items: [{ value: 'form', label: '结构化表单' }, { value: 'canvas', label: '可视化画布' }] }),
      h(Btn, { disabled: saving || !dirty, onClick: save }, saving ? '保存中…' : '保存'),
      h(Btn, { kind: 'primary', icon: 'play', disabled: saving, onClick: saveAndRun }, '保存并运行')),
    h('div', { className: 'wfo-scroll' },
      h(Notice, { notice: notice }),
      h('div', { className: 'wfo-card' },
        h('div', { className: 'wfo-grid2' },
          h(Field, { label: '模版名称', required: true }, h(Input, { value: draft.name || '', onChange: function (e) { set({ name: e.target.value }) } })),
          h(Field, { label: '标签', hint: '逗号分隔' }, h(Input, {
            value: tagsText,
            onChange: function (e) {
              setTagsText(e.target.value)
              set({ tags: e.target.value.split(/[,，]/).map(function (t) { return t.trim() }).filter(Boolean) })
            },
          }))),
        h(Field, { label: '模版简介' }, h(Textarea, { rows: 2, value: draft.description || '', onChange: function (e) { set({ description: e.target.value }) } })),
        h('div', { className: 'wfo-grid2' },
          h(Field, { label: '全局调度 Agent' }, h(Select, { value: draft.orchestratorAgentId || '', onChange: function (v) { set({ orchestratorAgentId: v }) }, options: orchestratorOptions })),
          h('div', null)),
        h(Field, { label: '全局调度 Agent 编排指令' }, h(Textarea, { rows: 3, value: draft.orchestratorInstructions || '', onChange: function (e) { set({ orchestratorInstructions: e.target.value }) } }))),
      view === 'form'
        ? h('div', null,
            draft.stages.map(function (st, i) {
              return h(StageEditorCard, {
                key: st.id || i, stage: st, index: i, total: draft.stages.length, agents: agents,
                onPatch: function (p) { setStage(i, p) },
                onMove: function (dir) { moveStage(i, dir) },
                onInsert: function () { addStageAfter(i) },
                onRemove: function () { removeStage(i) },
              })
            }),
            h(Btn, { icon: 'plus', onClick: addStageAtEnd }, '新增节点'))
        : h(StageCanvas, {
            stages: draft.stages,
            selectedIndex: selStage,
            onSelect: setSelStage,
            onMove: function (i, pos) { setStage(i, { position: pos }) },
            editor: canvasEditor,
          })))
}

// ── 发起任务弹窗 ──────────────────────────────────────────────────────────────

function LaunchDialog(props) {
  var template = props.template
  var agents = props.agents || []
  var meta = props.meta || {}
  var shared = props.shared
  var defaultOrch = template.orchestratorAgentId || (shared && shared.defaultOrchestratorAgentId) || ''
  var titleState = useState('')
  var title = titleState[0]
  var setTitle = titleState[1]
  var wsState = useState((meta.workspaces && meta.workspaces[0] && meta.workspaces[0].path) || '')
  var workspace = wsState[0]
  var setWorkspace = wsState[1]
  var orchState = useState(defaultOrch)
  var orchestrator = orchState[0]
  var setOrchestrator = orchState[1]
  var reqState = useState('')
  var requirement = reqState[0]
  var setRequirement = reqState[1]
  var busyState = useState(false)
  var busy = busyState[0]
  var setBusy = busyState[1]
  var errState = useState('')
  var err = errState[0]
  var setErr = errState[1]

  function submit() {
    if (busy) return
    if (!requirement.trim()) { setErr('请填写需求 / 任务详细描述'); return }
    if (!workspace.trim()) { setErr('请选择或填写目标工作区目录（绝对路径）'); return }
    setBusy(true)
    setErr('')
    api('/runs', {
      method: 'POST',
      body: {
        templateId: template.id,
        title: title.trim(),
        requirement: requirement.trim(),
        targetWorkspace: workspace.trim(),
        orchestratorAgentId: orchestrator,
      },
    }).then(function (d) {
      props.onStarted(d.runId)
    }).catch(function (e) {
      setErr(e.message)
      setBusy(false)
    })
  }

  var orchestratorOptions = [{ value: '', label: '使用模版 / 公共默认' }].concat(agents.map(function (a) {
    return { value: a.id, label: a.name + (a.role ? ' · ' + a.role : '') }
  }))
  var workspaceOptions = (meta.workspaces || []).map(function (w) { return { value: w.path, label: w.title || w.path } })

  return h(Modal, {
    title: '使用模版发起任务',
    onClose: props.onClose,
    width: 620,
    footer: [
      h(Btn, { key: 'cancel', onClick: props.onClose }, '取消'),
      h(Btn, { key: 'go', kind: 'primary', icon: 'play', disabled: busy, onClick: submit }, busy ? '启动中…' : '启动运行'),
    ],
  },
    h('div', { className: 'wfo-small wfo-muted', style: { marginBottom: 10 } }, '模版：' + template.name),
    err ? h('div', { className: 'wfo-errobox' }, err) : null,
    h(Field, { label: '任务标题（可选）', hint: '标题缺省时按「模版名 · 需求前 28 字」生成' },
      h(Input, { value: title, onChange: function (e) { setTitle(e.target.value) } })),
    h(Field, { label: '目标工作区目录', required: true },
      h('div', { className: 'wfo-row' },
        h(Input, { className: 'wfo-grow', placeholder: '/绝对路径/到/目标代码仓库', value: workspace, onChange: function (e) { setWorkspace(e.target.value) } }),
        workspaceOptions.length
          ? h('select', {
              className: 'wfo-select', style: { width: 190 }, value: '',
              onChange: function (e) { if (e.target.value) setWorkspace(e.target.value) },
            }, [{ value: '', label: '选择已发现的工作区…' }].concat(workspaceOptions).map(function (o) {
              return h('option', { key: o.value, value: o.value }, o.label)
            }))
          : null)),
    h(Field, { label: '本次全局调度 Agent', hint: '可覆盖模版默认的全局调度 Agent' },
      h(Select, { value: orchestrator, onChange: setOrchestrator, options: orchestratorOptions })),
    h(Field, { label: '需求 / 任务详细描述', required: true },
      h(Textarea, { rows: 5, value: requirement, placeholder: '描述本次要完成的需求或任务', onChange: function (e) { setRequirement(e.target.value) } })))
}

// ── Workflows 页面主组件 ──────────────────────────────────────────────────────

function WorkflowsPage() {
  var routeState = useState({ view: 'list' })
  var route = routeState[0]
  var setRoute = routeState[1]
  var tabState = useState('templates')
  var tab = tabState[0]
  var setTab = tabState[1]
  var templatesState = useState([])
  var templates = templatesState[0]
  var setTemplates = templatesState[1]
  var runsState = useState([])
  var runs = runsState[0]
  var setRuns = runsState[1]
  var metaState = useState(null)
  var meta = metaState[0]
  var setMeta = metaState[1]
  var sharedState = useState(null)
  var shared = sharedState[0]
  var setShared = sharedState[1]
  var launchState = useState(null)
  var launch = launchState[0]
  var setLaunch = launchState[1]
  var flashPair = useFlash()
  var notice = flashPair[0]
  var flash = flashPair[1]

  var load = useCallback(function () {
    return Promise.all([api('/templates'), api('/runs')]).then(function (res) {
      setTemplates(res[0].templates || [])
      setRuns(res[1].runs || [])
    })
  }, [])

  useEffect(function () {
    load().catch(function (e) { flash('err', e.message) })
    api('/meta').then(setMeta).catch(function () { /* 元信息加载失败时页面仍可用 */ })
    api('/shared-context').then(function (d) { setShared(d.sharedContext) }).catch(function () { /* 同上 */ })
  }, [])

  usePoll(function () {
    if (route.view === 'list') load().catch(function () { /* 轮询失败保持当前列表 */ })
  }, 3000, route.view === 'list')

  useEffect(function () {
    function take(id) {
      navBridge.pendingRunId = null
      setTab('templates')
      setRoute({ view: 'monitor', runId: id, backTab: 'templates' })
    }
    if (navBridge.pendingRunId) take(navBridge.pendingRunId)
    return navBridge.subscribe(take)
  }, [])

  var agents = meta && meta.agents ? meta.agents : []
  // agents 不在 /meta 里返回：单独取一次缓存
  var agentsState = useState([])
  var agentList = agentsState[0]
  var setAgentList = agentsState[1]
  useEffect(function () {
    api('/agents').then(function (d) { setAgentList(d.agents || []) }).catch(function () { /* 列表页可用性不依赖它 */ })
  }, [route.view])

  var activeRuns = runs.filter(function (r) { return r.status === 'running' || r.status === 'awaiting_confirmation' })

  function openMonitor(runId, backTab) {
    setRoute({ view: 'monitor', runId: runId, backTab: backTab || 'templates' })
  }
  function openEditor(templateId) {
    setRoute({ view: 'editor', templateId: templateId })
  }
  function backToList() {
    setRoute({ view: 'list' })
    load().catch(function () { /* 返回后刷新失败时保留旧数据 */ })
  }
  function refresh() {
    load().then(function () { flash('ok', '已刷新') }).catch(function (e) { flash('err', e.message) })
  }
  function createTemplate() {
    api('/templates', { method: 'POST', body: {} }).then(function (d) {
      return load().then(function () { openEditor(d.template.id) })
    }).catch(function (e) { flash('err', e.message) })
  }
  function duplicateTemplate(tpl) {
    api('/templates/' + encodeURIComponent(tpl.id) + '/duplicate', { method: 'POST' }).then(function () {
      return load().then(function () { flash('ok', '已复制模版') })
    }).catch(function (e) { flash('err', e.message) })
  }
  function deleteTemplate(tpl) {
    if (!window.confirm('确定删除模版「' + tpl.name + '」吗？历史运行仍可查看，但无法确认或重跑。')) return
    api('/templates/' + encodeURIComponent(tpl.id), { method: 'DELETE' }).then(function () {
      return load().then(function () { flash('ok', '已删除模版') })
    }).catch(function (e) { flash('err', e.message) })
  }
  function cancelRun(run) {
    api('/runs/' + encodeURIComponent(run.id) + '/abort', { method: 'POST' }).then(function () {
      return load().then(function () { flash('ok', '已中止运行') })
    }).catch(function (e) { flash('err', e.message) })
  }
  function deleteRun(run) {
    if (!window.confirm('确定删除执行记录「' + run.title + '」吗？磁盘上的运行产物目录不会被删除。')) return
    api('/runs/' + encodeURIComponent(run.id), { method: 'DELETE' }).then(function () {
      return load().then(function () { flash('ok', '已删除执行记录') })
    }).catch(function (e) { flash('err', e.message) })
  }

  if (route.view === 'monitor') {
    return h(RunMonitor, {
      key: route.runId,
      runId: route.runId,
      onBack: function () { setTab(route.backTab || 'templates'); backToList() },
    })
  }

  if (route.view === 'editor') {
    var editing = null
    for (var i = 0; i < templates.length; i++) { if (templates[i].id === route.templateId) { editing = templates[i]; break } }
    if (!editing) {
      return h('div', { className: 'wfo-page' },
        h('div', { className: 'wfo-topbar' }, h(IconBtn, { icon: 'back', title: '返回', onClick: backToList }), h('div', { className: 'wfo-topbar-title' }, '编辑编排')),
        h('div', { className: 'wfo-scroll' }, h(Empty, null, '模版不存在或已删除')))
    }
    return h(TemplateEditor, {
      key: editing.id + ':' + editing.updatedAt,
      template: editing,
      agents: agentList,
      meta: meta,
      onBack: backToList,
      onSaved: function () { load().catch(function () {}) },
      onRun: function (tpl) { setLaunch({ template: tpl }) },
    })
  }

  // 列表视图
  return h('div', { className: 'wfo-page' },
    h('div', { className: 'wfo-topbar' },
      h('div', null,
        h('div', { className: 'wfo-topbar-title' }, 'Workflows'),
        h('div', { className: 'wfo-topbar-sub' }, '多 Agent 协作编排：选择模版发起运行，逐阶段人工确认与矫正')),
      h('div', { className: 'wfo-spacer' }),
      notice ? h(Notice, { notice: notice }) : null,
      h(Btn, { icon: 'refresh', onClick: refresh }, '刷新'),
      h(Btn, { kind: 'primary', icon: 'plus', onClick: createTemplate }, '新增模版')),
    h('div', { className: 'wfo-topbar', style: { paddingTop: 8, paddingBottom: 8 } },
      h(Tabs, {
        value: tab, onChange: setTab,
        items: [
          { value: 'templates', label: '模版广场 (' + templates.length + ')' },
          { value: 'history', label: '执行记录 (' + runs.length + ')' },
        ],
      })),
    h('div', { className: 'wfo-scroll' },
      tab === 'templates'
        ? h('div', null,
            activeRuns.length
              ? h('div', { className: 'wfo-section' },
                  h('div', { className: 'wfo-section-title' }, '正在执行中的模版任务', h(Chip, { tone: 'accent' }, String(activeRuns.length))),
                  activeRuns.map(function (r) {
                    return h(ActiveTaskCard, {
                      key: r.id, run: r,
                      onOpen: function (run) { openMonitor(run.id, 'templates') },
                      onCancel: cancelRun,
                    })
                  }))
              : null,
            templates.length === 0
              ? h(Empty, null, '还没有 Workflow 模版，点击右上角「新增模版」创建一个')
              : h('div', { className: 'wfo-tpl-grid' }, templates.map(function (tpl) {
                  return h(TemplateCard, {
                    key: tpl.id, template: tpl, agents: agentList,
                    onUse: function (t) { setLaunch({ template: t }) },
                    onEdit: function (t) { openEditor(t.id) },
                    onDuplicate: duplicateTemplate,
                    onDelete: deleteTemplate,
                  })
                })))
        : h(HistoryView, {
            runs: runs,
            onOpen: function (r) { openMonitor(r.id, 'history') },
            onDelete: deleteRun,
          })),
    launch ? h(LaunchDialog, {
      template: launch.template,
      agents: agentList,
      meta: meta,
      shared: shared,
      onClose: function () { setLaunch(null) },
      onStarted: function (runId) {
        setLaunch(null)
        openMonitor(runId, 'templates')
      },
    }) : null)
}


// ===== 30-run-monitor.js =====
// ─────────────────────────────────────────────────────────────────────────────
// 运行监控：顶栏操作、任务目标、阶段步骤条、阶段详情（槽位 / 汇总 / 产出 / 矫正对话）、
// 最终交付总结、全局调度时间线、确认弹窗
// ─────────────────────────────────────────────────────────────────────────────

function StageSlotCard(props) {
  var slot = props.slot
  var openPromptState = useState(false)
  var openPrompt = openPromptState[0]
  var setOpenPrompt = openPromptState[1]
  var openLogsState = useState(false)
  var openLogs = openLogsState[0]
  var setOpenLogs = openLogsState[1]
  var ag = slot.agentSnapshot || {}
  var modelText = [HARNESS_LABEL[ag.harness] || ag.harness || '', ag.model || ''].filter(Boolean).join(' / ')
  var dur = elapsedOf(slot.startedAt, slot.endedAt)
  var logs = slot.logs || []
  var toolCalls = slot.toolCalls || []
  return h('div', { className: 'wfo-slot' },
    h('div', { className: 'wfo-slot-head' },
      h('span', { className: 'wfo-slot-name' }, slot.name),
      h(StatusBadge, { status: slot.status }),
      h('div', { className: 'wfo-spacer' }),
      h(Btn, { size: 'sm', onClick: function () { setOpenPrompt(!openPrompt) } }, '分发指令'),
      h(Btn, { size: 'sm', onClick: function () { setOpenLogs(!openLogs) } }, '日志 (' + logs.length + ')')),
    h('div', { className: 'wfo-slot-meta' },
      h('span', null, slot.agentName || '未绑定 Agent'),
      modelText ? h('span', null, modelText) : null,
      dur !== null ? h('span', null, '耗时 ' + fmtDuration(dur)) : null,
      slot.sessionId ? h('span', { className: 'wfo-mono', title: slot.sessionId }, '会话 ' + slot.sessionId) : null),
    toolCalls.length
      ? h('div', { className: 'wfo-toolrow' }, toolCalls.map(function (tc, i) {
          return h(Chip, { key: tc.id || i, tone: tc.status === 'error' ? 'err' : undefined, title: tc.input || '' }, '工具：' + tc.name)
        }))
      : null,
    openPrompt
      ? h('div', { style: { marginTop: 6 } },
          h('div', { className: 'wfo-small wfo-muted', style: { marginBottom: 2 } }, '分发指令'),
          h(Pre, { text: slot.dispatchPrompt || '（无）' }))
      : null,
    openLogs
      ? h('div', { className: 'wfo-log-list' }, logs.length
          ? logs.map(function (l, i) {
              return h('div', { key: i, className: 'wfo-log-row' },
                h('span', { className: 'wfo-log-time' }, fmtClock(l.time)),
                h('span', { className: 'wfo-log-level' + (l.level === 'error' ? ' wfo-log-error' : l.level === 'warn' ? ' wfo-log-warn' : '') }, l.level || 'info'),
                h('span', null, l.message))
            })
          : h('div', { className: 'wfo-small wfo-muted' }, '暂无日志'))
      : null,
    slot.error ? h('div', { className: 'wfo-errobox', style: { marginTop: 6 } }, slot.error) : null,
    (slot.status === 'completed' || slot.output)
      ? h('div', { style: { marginTop: 6 } },
          h('div', { className: 'wfo-small wfo-muted', style: { marginBottom: 2 } }, '输出内容'),
          h(Pre, { text: slot.output || '（无输出）' }))
      : (slot.status === 'running' ? h('div', { className: 'wfo-small wfo-muted', style: { marginTop: 6 } }, '执行中…') : null))
}

function ConfirmDialog(props) {
  var stage = props.stage
  var isLast = props.isLast
  var title = isLast ? '确认完成工作流' : '确认阶段「' + (stage ? stage.name : '') + '」并进入下一阶段'
  return h(Modal, {
    title: title,
    onClose: props.onClose,
    width: 520,
    footer: [
      h(Btn, { key: 'cancel', onClick: props.onClose }, '取消'),
      h(Btn, { key: 'ok', kind: 'primary', icon: 'check', disabled: props.busy, onClick: props.onConfirm }, props.busy ? '确认中…' : (isLast ? '确认完成' : '确认并继续')),
    ],
  },
    h('div', { className: 'wfo-small wfo-muted', style: { marginBottom: 8 } },
      isLast ? '确认后工作流将完成并输出最终交付总结。' : '确认后将进入下一阶段；验收备注会注入下游阶段的上下文。'),
    h(Field, { label: '阶段验收备注（可选）' },
      h(Textarea, { rows: 3, value: props.note, placeholder: '可选：填写验收备注，将注入下游阶段上下文', onChange: function (e) { props.onNote(e.target.value) } })))
}

function RunMonitor(props) {
  var runId = props.runId
  var dataState = useState(null)
  var data = dataState[0]
  var setData = dataState[1]
  var loadErrState = useState('')
  var loadError = loadErrState[0]
  var setLoadError = loadErrState[1]
  var opErrState = useState('')
  var opError = opErrState[0]
  var setOpError = opErrState[1]
  var selState = useState(null)
  var selected = selState[0]
  var setSelected = selState[1]
  var confirmState = useState(false)
  var confirmOpen = confirmState[0]
  var setConfirmOpen = confirmState[1]
  var noteState = useState('')
  var note = noteState[0]
  var setNote = noteState[1]
  var busyState = useState(false)
  var busy = busyState[0]
  var setBusy = busyState[1]
  var corrInputState = useState('')
  var corrInput = corrInputState[0]
  var setCorrInput = corrInputState[1]
  var corrSendingState = useState(false)
  var corrSending = corrSendingState[0]
  var setCorrSending = corrSendingState[1]
  var showFilesState = useState(true)
  var showFiles = showFilesState[0]
  var setShowFiles = showFilesState[1]

  var load = useCallback(function () {
    return api('/runs/' + encodeURIComponent(runId)).then(function (d) {
      setData(d)
      setLoadError('')
    }).catch(function (e) { setLoadError(e.message) })
  }, [runId])

  useEffect(function () { load() }, [load])
  usePoll(function () { load() }, 1500, true)

  if (!data || !data.run) {
    return h('div', { className: 'wfo-page' },
      h('div', { className: 'wfo-topbar' },
        h(IconBtn, { icon: 'back', title: '返回', onClick: props.onBack }),
        h('div', { className: 'wfo-topbar-title' }, '运行监控')),
      h('div', { className: 'wfo-scroll' },
        loadError ? h('div', { className: 'wfo-errobox' }, loadError) : h(Empty, null, '加载中…')))
  }

  var run = data.run
  var stages = run.stages || []
  var stageIdx = (selected === null || selected < 0 || selected >= stages.length)
    ? Math.min(run.currentStageIndex || 0, Math.max(stages.length - 1, 0))
    : selected
  var stage = stages[stageIdx]
  var lastIndex = stages.length - 1
  var isLast = run.currentStageIndex >= lastIndex
  var finished = run.status === 'completed' || run.status === 'failed' || run.status === 'cancelled'

  function act(promise) {
    setBusy(true)
    setOpError('')
    return promise.catch(function (e) { setOpError(e.message) }).then(function () {
      setBusy(false)
      load()
    })
  }
  function doAbort() { act(api('/runs/' + encodeURIComponent(runId) + '/abort', { method: 'POST' })) }
  function doRerun(idx) {
    act(api('/runs/' + encodeURIComponent(runId) + '/rerun', { method: 'POST', body: { stageIndex: idx } }))
      .then(function () { setSelected(null) })
  }
  function doConfirm() {
    if (busy) return
    setBusy(true)
    setOpError('')
    api('/runs/' + encodeURIComponent(runId) + '/confirm', { method: 'POST', body: { note: note } }).then(function () {
      setConfirmOpen(false)
      setNote('')
      setSelected(null)
    }).catch(function (e) {
      setOpError(e.message)
      setConfirmOpen(false)
    }).finally(function () {
      setBusy(false)
      load()
    })
  }
  function sendCorr() {
    var text = corrInput.trim()
    if (!text || corrSending) return
    setCorrSending(true)
    setOpError('')
    api('/runs/' + encodeURIComponent(runId) + '/stages/' + stageIdx + '/messages', { method: 'POST', body: { text: text } })
      .then(function () { setCorrInput('') })
      .catch(function (e) { setOpError(e.message) })
      .finally(function () {
        setCorrSending(false)
        load()
      })
  }

  var corr = (stage && stage.correction) || { status: 'idle', messages: [], error: '' }
  var corrDisabled = corr.status === 'busy' || run.status === 'failed' || run.status === 'cancelled'
  var corrPlaceholder = corrDisabled
    ? (run.status === 'failed' || run.status === 'cancelled' ? '运行已终止，对话不可用' : '阶段矫正 Agent 处理中…')
    : '输入消息，让阶段矫正 Agent 修改本阶段产出或回答问题'

  var chatBlock = stage && stage.status !== 'pending'
    ? h('div', null,
        h('div', { className: 'wfo-h3', style: { marginTop: 12 } }, '阶段矫正 Agent 对话'),
        h('div', { className: 'wfo-chat' },
          corr.messages.length
            ? h('div', { className: 'wfo-chat-msgs' }, corr.messages.map(function (m, i) {
                return h('div', { key: m.id || ('m' + i), className: 'wfo-msg ' + (m.role === 'user' ? 'wfo-msg-user' : 'wfo-msg-assistant') },
                  h('div', { className: 'wfo-msg-role' }, (m.role === 'user' ? '我' : '矫正 Agent') + ' · ' + fmtClock(m.time)),
                  h('div', { className: 'wfo-msg-text' }, m.text))
              }))
            : h('div', { className: 'wfo-small wfo-muted' }, '可以让阶段矫正 Agent 修改本阶段产出文件，或询问产出内容。'),
          corr.status === 'busy' ? h('div', { className: 'wfo-warnbox' }, '阶段矫正 Agent 处理中，请稍候…') : null,
          corr.error ? h('div', { className: 'wfo-errobox' }, '矫正对话失败：' + corr.error) : null,
          h('div', { className: 'wfo-chat-input' },
            h(Textarea, { className: 'wfo-grow', rows: 2, value: corrInput, disabled: corrDisabled, placeholder: corrPlaceholder, onChange: function (e) { setCorrInput(e.target.value) } }),
            h(Btn, { kind: 'primary', icon: 'send', disabled: corrDisabled || corrSending || !corrInput.trim(), onClick: sendCorr }, corrSending ? '发送中…' : '发送'))))
    : null

  var artifacts = (stage && stage.artifacts) || []
  var stageDetail = stage
    ? h('div', { className: 'wfo-section' },
        h('div', { className: 'wfo-section-title' },
          h('span', null, '阶段详情 · ' + stage.name),
          h(StatusBadge, { status: stage.status }),
          h('div', { className: 'wfo-spacer' }),
          run.status !== 'running'
            ? h(Btn, {
                size: 'sm', icon: 'refresh', disabled: busy || !data.templateExists,
                title: data.templateExists ? '' : '原模版已不存在，无法重跑',
                onClick: function () { doRerun(stageIdx) },
              }, '从此阶段重跑')
            : null),
        stage.purpose ? h('div', { className: 'wfo-small wfo-muted', style: { marginBottom: 8 } }, stage.purpose) : null,
        stage.error ? h('div', { className: 'wfo-errobox' }, stage.error) : null,
        h('div', { className: 'wfo-h3' }, '全局调度 Agent 分发规划'),
        h(Pre, { text: stage.dispatchPlan || '（尚未生成调度规划）' }),
        h('div', { className: 'wfo-h3', style: { marginTop: 10 } }, '槽位（' + (stage.slots || []).length + '）'),
        (stage.slots || []).map(function (slot) { return h(StageSlotCard, { key: slot.id, slot: slot }) }),
        (stage.slots || []).length > 1
          ? h('div', null,
              h('div', { className: 'wfo-h3', style: { marginTop: 10 } }, '全局调度 Agent · 阶段并行汇总产物'),
              h(Pre, { text: stage.summary || '（尚未生成阶段汇总）' }))
          : null,
        h('div', { className: 'wfo-h3', style: { marginTop: 10 } }, '用户阶段验收备注'),
        h('div', { className: 'wfo-small', style: { marginBottom: 10, whiteSpace: 'pre-wrap' } }, stage.acceptanceNote || '（无）'),
        h('div', {
          className: 'wfo-section-title', style: { cursor: 'pointer', marginBottom: 6 },
          onClick: function () { setShowFiles(!showFiles) },
        },
          h(Icon, { name: showFiles ? 'chevronDown' : 'chevronRight', size: 13 }),
          h('span', null, '产出文件（' + artifacts.length + '）')),
        showFiles
          ? (artifacts.length
              ? h('div', { className: 'wfo-files' }, artifacts.map(function (f) {
                  return h('div', { key: f.path, className: 'wfo-file-row' },
                    h('span', { className: 'wfo-file-path' }, f.path),
                    h('span', { className: 'wfo-muted' }, fmtBytes(f.size)),
                    h('span', { className: 'wfo-muted' }, fmtDateTime(f.mtime)))
                }))
              : h('div', { className: 'wfo-warnbox' }, '本阶段无落盘产出，可能 Agent 未按约定写入阶段目录。'))
          : null,
        chatBlock)
    : null

  return h('div', { className: 'wfo-page' },
    h('div', { className: 'wfo-topbar', style: { flexDirection: 'column', alignItems: 'stretch', gap: 8 } },
      h('div', { className: 'wfo-row' },
        h(IconBtn, { icon: 'back', title: '返回', onClick: props.onBack }),
        h('div', { className: 'wfo-topbar-title', style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, run.title),
        h(StatusBadge, { status: run.status }),
        (run.status === 'running' || run.status === 'awaiting_confirmation')
          ? h(Btn, { kind: 'danger', icon: 'stop', disabled: busy, onClick: doAbort }, '中止工作流')
          : null,
        run.status === 'awaiting_confirmation'
          ? h(Btn, { kind: 'primary', icon: 'check', disabled: busy, onClick: function () { setConfirmOpen(true) } }, isLast ? '确认，完成工作流' : '确认，进入下一阶段 →')
          : null,
        finished
          ? h(Btn, {
              icon: 'refresh', disabled: busy || !data.templateExists,
              title: data.templateExists ? '' : '原模版已不存在，无法重跑',
              onClick: function () { doRerun(stageIdx) },
            }, '从当前选中阶段重新执行')
          : null),
      h('div', { className: 'wfo-meta-line' },
        h('span', null, '模版：', h('b', null, run.templateName)),
        h('span', null, '全局调度 Agent：', h('b', null, run.orchestratorAgentName)),
        h('span', null, '目标代码仓库：', h('b', { className: 'wfo-mono' }, run.targetWorkspace)),
        h('span', null, '运行工作区：', h('b', { className: 'wfo-mono' }, run.runWorkspace)),
        h('span', null, '耗时：', h('b', null, fmtDuration(elapsedOf(run.startedAt, run.endedAt)))))),

    h('div', { className: 'wfo-scroll' },
      h('div', { className: 'wfo-section' },
        h('div', { className: 'wfo-section-title' }, '任务目标'),
        h('div', { style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }, run.requirement)),
      run.error ? h('div', { className: 'wfo-errobox' }, '异常信息：' + run.error) : null,
      opError ? h('div', { className: 'wfo-errobox' }, '操作错误：' + opError) : null,
      run.status === 'awaiting_confirmation'
        ? h('div', { className: 'wfo-warnbox' }, '待确认：阶段「' + ((stages[run.currentStageIndex] || {}).name || '') + '」已完成，请查看产出并确认后继续；确认前可与阶段矫正 Agent 对话修改产出，也可填写验收备注。')
        : null,
      h('div', { className: 'wfo-section' },
        h('div', { className: 'wfo-section-title' }, '流程执行进度'),
        h('div', { className: 'wfo-steps' }, stages.map(function (st, i) {
          var parallel = st.parallel && st.slots.length > 1
          var dur = elapsedOf(st.startedAt, st.endedAt)
          return h('button', {
            key: st.id || i, type: 'button',
            className: 'wfo-step wfo-step-' + st.status + (i === stageIdx ? ' selected' : ''),
            onClick: function () { setSelected(i) },
          },
            h('div', { className: 'wfo-step-top' },
              h('span', { className: 'wfo-step-num' }, String(i + 1)),
              h('span', { className: 'wfo-step-name' }, st.name),
              h(StatusBadge, { status: st.status })),
            h('div', { className: 'wfo-step-meta' },
              parallel ? h(Chip, { tone: 'accent' }, '并行') : null,
              h('span', null, (st.slots || []).length + ' 个 Agent'),
              dur !== null ? h('span', null, fmtDuration(dur)) : null))
        }))),
      stageDetail,
      run.status === 'completed'
        ? h('div', { className: 'wfo-section' },
            h('div', { className: 'wfo-section-title' }, '工作流最终交付总结'),
            h(Pre, { text: run.finalSummary || '工作流已完成', className: 'wfo-pre-tall' }))
        : null,
      h('div', { className: 'wfo-section' },
        h('div', { className: 'wfo-section-title' }, '全局调度时间线'),
        h('div', { className: 'wfo-timeline' }, (run.logs || []).map(function (l, i) {
          return h('div', { key: i, className: 'wfo-log-row' },
            h('span', { className: 'wfo-log-time' }, fmtClock(l.time)),
            h('span', { className: 'wfo-log-level' + (l.level === 'error' ? ' wfo-log-error' : l.level === 'warn' ? ' wfo-log-warn' : '') }, l.level || 'info'),
            h('span', null, l.message))
        })))),
    confirmOpen
      ? h(ConfirmDialog, {
          stage: stages[run.currentStageIndex], isLast: isLast, busy: busy, note: note,
          onNote: setNote,
          onClose: function () { setConfirmOpen(false) },
          onConfirm: doConfirm,
        })
      : null)
}


// ===== 40-sidebar.js =====
// ─────────────────────────────────────────────────────────────────────────────
// 侧栏：两个主入口图标（Agent 管理 / Workflows）、Workflows 运行中角标、
// 「Workflow 任务」常驻区（挂在 sidebar.footer.action）；插件 apply 入口
// ─────────────────────────────────────────────────────────────────────────────

function SidebarAgentsIcon(props) {
  return h(Icon, { name: 'agents', size: (props && props.size) || 16 })
}

function SidebarWorkflowsIcon(props) {
  return h(Icon, { name: 'workflows', size: (props && props.size) || 16 })
}

/** Workflows 侧栏入口的「运行中数量」角标（sidebar.panellist.trailing）。 */
function SidebarWorkflowsTrailing() {
  var summary = useSummary(3000)
  if (!summary || !summary.counts || !summary.counts.running) return null
  return h('span', { className: 'wfo-side-badge', title: summary.counts.running + ' 个运行中' }, String(summary.counts.running))
}

/** 侧栏常驻的「Workflow 任务」区：运行中 / 待确认 / 历史数量 + 最多 3 条运行中卡片。 */
function SidebarTasksBlock(props) {
  var summary = useSummary(3000)
  if (!props.wide) return null
  if (!summary) return null
  var counts = summary.counts || { running: 0, awaiting: 0, history: 0 }
  var runningCards = summary.runningCards || []
  var latest = summary.latestRun
  return h('div', { className: 'wfo-side-tasks' },
    h('div', { className: 'wfo-side-tasks-head' },
      h('span', null, 'Workflow 任务'),
      h('button', { type: 'button', className: 'wfo-side-link', onClick: props.openWorkflows }, '打开 Workflows')),
    h('div', { className: 'wfo-side-tasks-counts' },
      h('span', null, '运行中 ' + counts.running),
      h('span', null, '待确认 ' + counts.awaiting),
      h('span', null, '历史 ' + counts.history)),
    runningCards.length
      ? runningCards.map(function (c) {
          return h('div', {
            key: c.id, className: 'wfo-side-run', title: c.title,
            onClick: function () { props.openRun(c.id) },
          },
            h('div', { className: 'wfo-side-run-title' }, c.title),
            h('div', { className: 'wfo-side-run-meta' },
              h('span', null, (c.stageIndex + 1) + '/' + c.stageCount + ' · ' + (c.currentStageName || '')),
              c.parallel ? h('span', { className: 'wfo-chip wfo-chip-accent' }, '并行') : null),
            h('div', { className: 'wfo-progress' },
              h('div', { className: 'wfo-progress-bar', style: { width: Math.max(3, c.progress || 0) + '%' } })))
        })
      : latest
        ? h('div', {
            className: 'wfo-side-run', title: latest.title,
            onClick: function () { props.openRun(latest.id) },
          },
            h('div', { className: 'wfo-side-run-title' }, latest.title),
            h('div', { className: 'wfo-side-run-meta' },
              h('span', null, '最近：' + (STATUS_LABEL[latest.status] || latest.status) + ' · ' + (latest.stageIndex + 1) + '/' + latest.stageCount)))
        : h('div', { className: 'wfo-side-empty' }, '暂无运行任务，点击「打开 Workflows」发起一次运行'))
}

function installWfoStyles() {
  if (typeof document === 'undefined' || !document.head) return null
  var existing = document.getElementById('wfo-styles')
  if (existing && existing.parentNode) existing.parentNode.removeChild(existing)
  var el = document.createElement('style')
  el.id = 'wfo-styles'
  el.textContent = WFO_CSS
  document.head.appendChild(el)
  return el
}

function apply(ctx) {
  if (typeof document !== 'undefined' && document.head) {
    var styleEl = installWfoStyles()
    ctx.effect(function () {
      return function () { if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl) }
    }, 'dsh-workflow-orchestrator: styles')
  }

  function selectWorkflowsPanel() {
    try { ctx.layout.selectPanel(PANEL_WORKFLOWS) } catch (err) { /* 布局服务不可用时保持当前面板 */ }
  }
  function openRun(id) {
    navBridge.openRun(id)
    selectWorkflowsPanel()
  }
  function openWorkflows() {
    selectWorkflowsPanel()
  }

  ctx.slots.inject('sidebar.panellist', function () {
    var off1 = ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_AGENTS, order: 30, label: 'Agent 管理' }, SidebarAgentsIcon)
    var off2 = ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_WORKFLOWS, order: 31, label: 'Workflows' }, SidebarWorkflowsIcon)
    return function () {
      if (typeof off1 === 'function') off1()
      if (typeof off2 === 'function') off2()
    }
  })

  ctx.slots.inject('sidebar.panellist.trailing', function () {
    return ctx.slots.register({ name: 'sidebar.panellist.trailing', id: PANEL_WORKFLOWS }, SidebarWorkflowsTrailing)
  })

  ctx.slots.inject('sidebar.footer.action', function () {
    return ctx.slots.register({
      name: 'sidebar.footer.action',
      id: 'wfo-tasks',
      inject: function () { return { openRun: openRun, openWorkflows: openWorkflows } },
    }, SidebarTasksBlock)
  })

  ctx.slots.inject('main', function () {
    var offA = ctx.slots.register({ name: 'main', key: PANEL_AGENTS }, AgentManagerPage)
    var offB = ctx.slots.register({ name: 'main', key: PANEL_WORKFLOWS }, WorkflowsPage)
    return function () {
      if (typeof offA === 'function') offA()
      if (typeof offB === 'function') offB()
    }
  })
}


    return { name: 'dsh-workflow-orchestrator', inject: ['slots', 'layout'], apply: apply }
  },
})
