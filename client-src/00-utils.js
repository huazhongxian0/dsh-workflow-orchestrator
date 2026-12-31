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
  right: ['M9 6l6 6-6 6'],
}

function Icon(props) {
  var paths = ICON_PATHS[props.name] || []
  var size = props.size || 16
  var filled = props.name === 'play' || props.name === 'stop'
  return h('svg', {
    width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
    stroke: 'currentColor', strokeWidth: props.strokeWidth || (filled ? 0 : 1.8), fill: filled ? 'currentColor' : 'none',
    strokeLinecap: 'round', strokeLinejoin: 'round',
    className: 'wfo-icon ' + (props.className || ''), 'aria-hidden': true,
  }, paths.map(function (d, i) { return h('path', { key: i, d: d }) }))
}

// ── 基础组件 ─────────────────────────────────────────────────────────────────

function Btn(props) {
  var cls = 'wfo-btn' + (props.kind ? ' wfo-btn-' + props.kind : '') + (props.danger ? ' wfo-btn-danger' : '') + (props.size === 'sm' ? ' wfo-btn-sm' : '') + (props.className ? ' ' + props.className : '')
  return h('button', {
    type: 'button', className: cls, title: props.title, disabled: props.disabled,
    onClick: props.onClick, style: props.style,
  }, props.icon ? h(Icon, { name: props.icon, size: props.size === 'sm' ? 12 : 14 }) : null, props.children)
}

/** 悬停提示：在容器内相对定位，鼠标进入后延迟显示，避免遮挡时抖动。 */
function HoverTip(props) {
  var state = useState(false)
  var open = state[0]
  var setOpen = state[1]
  var timer = useRef(null)
  useEffect(function () { return function () { window.clearTimeout(timer.current) } }, [])
  function show(delay) {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(function () { setOpen(true) }, delay)
  }
  function hide() {
    window.clearTimeout(timer.current)
    setOpen(false)
  }
  var width = props.width || 280
  var left = Math.min(Math.max(props.anchorLeft || 0, width / 2 + 4), (props.containerWidth || 600) - width / 2 - 4)
  return h('span', {
    className: 'wfo-hovertip-trigger', tabIndex: 0,
    onMouseEnter: function () { show(150) }, onMouseLeave: hide,
    onFocus: function () { show(0) }, onBlur: hide,
  }, props.children, open ? h('span', {
    className: 'wfo-hovertip' + (props.placement === 'top' ? ' wfo-hovertip-top' : ''),
    style: { left: left, width: width },
    role: 'tooltip',
  }, props.children && props.tip) : null)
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

/** Tabs：线型选项卡；item.label 为标题，item.count 以次要数字显示。 */
function Tabs(props) {
  return h('div', { className: 'wfo-tabs', role: 'tablist' }, (props.items || []).map(function (it) {
    return h('button', {
      key: it.value, type: 'button', role: 'tab', 'aria-selected': props.value === it.value ? 'true' : 'false',
      className: 'wfo-tab' + (props.value === it.value ? ' active' : ''),
      onClick: function () { props.onChange(it.value) },
    }, it.label, it.count === undefined ? null : h('span', { className: 'wfo-tab-count' }, it.count))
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
  var kind = props.notice.kind === 'err' ? 'wfo-notice-err' : 'wfo-notice-ok'
  return h('div', { className: 'wfo-notice ' + kind + (props.className ? ' ' + props.className : '') },
    h(Icon, { name: props.notice.kind === 'err' ? 'warn' : 'check', size: 14 }), h('span', null, props.notice.text))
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
      h('button', { type: 'button', className: 'wfo-modal-close', onClick: props.onClose, title: '关闭', 'aria-label': '关闭' },
        h(Icon, { name: 'close', size: 14 }))),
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
