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
          { value: 'agents', label: 'Agent 角色库', count: agents.length },
          { value: 'shared', label: '公共共享上下文层' },
        ],
      }),
      h('div', { className: 'wfo-spacer' }),
      h('div', { className: 'wfo-topbar-actions' },
        notice ? h(Notice, { notice: notice, className: 'wfo-notice-floating' }) : null,
        tab === 'agents' ? h(Btn, { icon: 'plus', onClick: createAgent }, '新建 Agent') : null)),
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
