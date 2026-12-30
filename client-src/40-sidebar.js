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
