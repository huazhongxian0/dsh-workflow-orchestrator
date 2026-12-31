// ─────────────────────────────────────────────────────────────────────────────
// 运行内 Agent 配置面板：为本次运行换绑已有 Agent，或覆盖模型 / 执行方式 / 上下文。
// 保存后只更新该运行的快照，不改 Agent 库与模版；之后新启动的阶段、重跑与阶段矫正都使用新配置。
// ─────────────────────────────────────────────────────────────────────────────

var RUN_ORCHESTRATOR_KEY = '__orchestrator__'

function runAgentModelText(snapshot) {
  var ag = snapshot || {}
  var model = [ag.provider, ag.model].filter(Boolean).join(' / ')
  return [HARNESS_LABEL[ag.harness] || ag.harness || '', model].filter(Boolean).join(' · ')
}

function runAgentSnapshotBase(agentId, name, snapshot) {
  if (snapshot && typeof snapshot === 'object') return clone(snapshot)
  return {
    id: agentId || '', name: name || '未命名 Agent', role: '', description: '', color: '#6366f1',
    harness: 'dsh', provider: '', model: '', reasoningEffort: '', executionMode: 'direct',
    inheritContext: true, instructions: '', skills: [], mcpServers: [], cli: {},
  }
}

function buildRunAgentEntries(run) {
  var entries = [{
    key: RUN_ORCHESTRATOR_KEY, kind: 'orchestrator',
    label: '全局调度 Agent',
    agentId: run.orchestratorAgentId || '',
    snapshot: runAgentSnapshotBase(run.orchestratorAgentId, run.orchestratorAgentName, run.orchestratorSnapshot),
  }]
  ;(run.stages || []).forEach(function (st, si) {
    (st.slots || []).forEach(function (slot) {
      entries.push({
        key: si + ':' + slot.id, kind: 'slot',
        stageIndex: si, stageName: st.name || ('阶段 ' + (si + 1)), slotId: slot.id, slotName: slot.name || '槽位',
        label: slot.name || '槽位',
        agentId: slot.agentId || '',
        snapshot: runAgentSnapshotBase(slot.agentId, slot.agentName, slot.agentSnapshot),
      })
    })
  })
  return entries
}

/** 树形分区：全局调度 Agent 一组，每个阶段一组，组内按槽位列出。 */
function groupRunAgentEntries(entries, stages) {
  var groups = []
  var orch = entries.filter(function (e) { return e.kind === 'orchestrator' })
  if (orch.length) groups.push({ title: '全局调度', items: orch })
  ;(stages || []).forEach(function (st, si) {
    var items = entries.filter(function (e) { return e.kind === 'slot' && e.stageIndex === si })
    if (items.length) groups.push({ title: '阶段 ' + (si + 1) + ' · ' + (st.name || ''), items: items })
  })
  return groups
}

function RunAgentsPanel(props) {
  var run = props.run
  var agents = props.agents || []
  var meta = props.meta || {}
  var entriesState = useState(function () { return buildRunAgentEntries(run) })
  var entries = entriesState[0]
  var setEntries = entriesState[1]
  var selState = useState(props.initialKey || RUN_ORCHESTRATOR_KEY)
  var sel = selState[0]
  var setSel = selState[1]
  var customState = useState(false)
  var customMode = customState[0]
  var setCustomMode = customState[1]
  var savingState = useState(false)
  var saving = savingState[0]
  var setSaving = savingState[1]
  var errState = useState('')
  var err = errState[0]
  var setErr = errState[1]

  var selected = entries[0]
  for (var i = 0; i < entries.length; i++) { if (entries[i].key === sel) { selected = entries[i]; break } }
  var snap = selected.snapshot || {}

  function findLibAgent(id) {
    for (var j = 0; j < agents.length; j++) { if (agents[j].id === id) return agents[j] }
    return null
  }
  function updateSelected(fn) {
    setEntries(function (list) {
      return list.map(function (e) {
        if (e.key !== selected.key) return e
        var patch = fn(e)
        return patch ? Object.assign({}, e, patch) : e
      })
    })
    setErr('')
  }
  function setSnapshot(patch) { updateSelected(function () { return { snapshot: Object.assign({}, snap, patch) } }) }
  function selectEntry(key) { setSel(key); setCustomMode(false); setErr('') }
  function rebind(agentId) {
    var lib = findLibAgent(agentId)
    setCustomMode(false)
    if (lib) updateSelected(function () { return { agentId: agentId, snapshot: clone(lib) } })
    else updateSelected(function () { return { agentId: agentId } })
  }
  function resetToLibrary() {
    var lib = findLibAgent(selected.agentId)
    if (!lib) { setErr('Agent 库中已不存在该 Agent，无法恢复为库配置'); return }
    setCustomMode(false)
    updateSelected(function () { return { snapshot: clone(lib) } })
  }

  function save() {
    if (saving) return
    setSaving(true)
    setErr('')
    var orchestrator = null
    var slots = []
    entries.forEach(function (e) {
      if (e.kind === 'orchestrator') orchestrator = { agentId: e.agentId, snapshot: e.snapshot }
      else slots.push({ stageIndex: e.stageIndex, slotId: e.slotId, agentId: e.agentId, snapshot: e.snapshot })
    })
    api('/runs/' + encodeURIComponent(run.id) + '/agents', {
      method: 'PUT',
      body: { orchestrator: orchestrator, slots: slots },
    }).then(function () { props.onSaved() }).catch(function (e) {
      setErr(e.message)
      setSaving(false)
    })
  }

  // ── 左侧：本次运行的 Agent 列表 ──
  var groups = groupRunAgentEntries(entries, run.stages || [])
  var listPane = h('div', { style: { flex: '0 0 230px', width: 230, maxHeight: '58vh', overflowY: 'auto', paddingRight: 4 } },
    h('div', { className: 'wfo-small wfo-muted', style: { marginBottom: 6 } }, '本次运行的 Agent'),
    groups.map(function (g, gi) {
      return h('div', { key: 'g' + gi },
        h('div', { className: 'wfo-small wfo-muted', style: { margin: '10px 0 6px', fontWeight: 600 } }, g.title),
        g.items.map(function (e) {
          var active = e.key === selected.key
          return h('button', {
            key: e.key, type: 'button',
            onClick: function () { selectEntry(e.key) },
            style: {
              display: 'block', width: '100%', textAlign: 'left', cursor: 'pointer', marginBottom: 6,
              padding: '8px 10px', borderRadius: 8,
              border: '1px solid ' + (active ? 'var(--wfo-primary)' : 'var(--wfo-border-split)'),
              background: active ? 'var(--wfo-primary-bg)' : 'var(--wfo-card)',
              color: 'var(--wfo-text)',
            },
          },
            h('div', { style: { fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, e.label),
            h('div', { className: 'wfo-small wfo-muted', style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
              (e.snapshot.name || '未命名 Agent') + (runAgentModelText(e.snapshot) ? ' · ' + runAgentModelText(e.snapshot) : '')))
        }))
    }))

  // ── 右侧：选中 Agent 的配置 ──
  var providers = (meta.models && meta.models.providers) || []
  var catalogModels = []
  providers.forEach(function (p) {
    (p.models || []).forEach(function (m) {
      catalogModels.push({ value: p.id + '::' + m.id, label: (p.name || p.id) + ' / ' + m.id })
    })
  })
  var curModel = snap.provider && snap.model ? snap.provider + '::' + snap.model : ''
  var inCatalog = catalogModels.some(function (o) { return o.value === curModel })
  var showCustom = customMode || (!!curModel && !inCatalog)
  var modelOptions = [{ value: '', label: '请选择模型…' }].concat(catalogModels)
  modelOptions.push({ value: '__custom__', label: '自定义（手动输入 Provider 与模型）' })
  function onModelChange(v) {
    if (v === '__custom__') { setCustomMode(true); return }
    setCustomMode(false)
    if (!v) { setSnapshot({ provider: '', model: '' }); return }
    var idx = v.indexOf('::')
    setSnapshot({ provider: v.slice(0, idx), model: v.slice(idx + 2) })
  }

  var bindOptions = agents.map(function (a) { return { value: a.id, label: a.name + (a.role ? ' · ' + a.role : '') } })
  if (!bindOptions.some(function (o) { return o.value === selected.agentId })) {
    bindOptions.unshift({
      value: selected.agentId,
      label: (snap.name || '当前 Agent') + (selected.agentId ? '（已不在 Agent 库）' : '（未绑定）'),
    })
  }

  var harnessAvail = {}
  ;(meta.harnesses || []).forEach(function (hh) { harnessAvail[hh.id] = hh.available })
  var harnessOptions = HARNESS_OPTIONS.map(function (o) {
    return { value: o.value, label: o.label + (harnessAvail[o.value] === false ? '（未检测到）' : '') }
  })

  var editTitle = selected.kind === 'orchestrator'
    ? '全局调度 Agent'
    : '阶段「' + selected.stageName + '」 · 槽位「' + selected.slotName + '」'

  var editorPane = h('div', { style: { flex: 1, minWidth: 0, maxHeight: '58vh', overflowY: 'auto', paddingRight: 4 } },
    h('div', { className: 'wfo-h2', style: { marginBottom: 10 } }, editTitle),
    h(Field, { label: '绑定已有 Agent', hint: '换绑会以该 Agent 的库配置为起点，仍可在下方覆盖本次运行的参数' },
      h('div', { className: 'wfo-row' },
        h(Select, { className: 'wfo-grow', value: selected.agentId || '', onChange: rebind, options: bindOptions }),
        h(Btn, { size: 'sm', disabled: !findLibAgent(selected.agentId), title: '把下方字段恢复为该 Agent 在 Agent 库中的当前配置', onClick: resetToLibrary }, '恢复为库配置'))),
    h('div', { className: 'wfo-grid2' },
      h(Field, { label: '接入 Harness' },
        h(Select, { value: snap.harness || 'dsh', onChange: function (v) { setSnapshot({ harness: v }) }, options: harnessOptions })),
      h(Field, { label: '推理强度' },
        h(Select, { value: snap.reasoningEffort || '', onChange: function (v) { setSnapshot({ reasoningEffort: v }) }, options: REASONING_OPTIONS }))),
    h(Field, { label: '模型', hint: '优先列出本机探测到的模型，也可手动输入 Provider 与模型 ID' },
      h('div', { className: 'wfo-row' },
        h(Select, { className: 'wfo-grow', value: showCustom ? '__custom__' : curModel, onChange: onModelChange, options: modelOptions }),
        showCustom ? [
          h(Input, { key: 'p', placeholder: 'Provider（如 tokenbank）', style: { width: 150 }, value: snap.provider || '', onChange: function (e) { setSnapshot({ provider: e.target.value }) } }),
          h(Input, { key: 'm', placeholder: '模型 ID', style: { width: 190 }, value: snap.model || '', onChange: function (e) { setSnapshot({ model: e.target.value }) } }),
        ] : null)),
    (snap.harness || 'dsh') === 'dsh'
      ? h(Field, { label: 'DSH 执行模式', hint: '直连推理只返回文本、无文件/终端工具；完整 Agent 自带文件/终端/搜索工具并自动免审批' },
          h(Select, {
            value: snap.executionMode === 'agent' ? 'agent' : 'direct',
            onChange: function (v) { setSnapshot({ executionMode: v }) },
            options: [
              { value: 'direct', label: '直连推理（无工具）' },
              { value: 'agent', label: '完整 Agent（文件 / 终端 / 搜索工具）' },
            ],
          }))
      : null,
    h(Field, { label: '是否继承公共共享上下文' },
      h('div', { className: 'wfo-row' },
        h(Toggle, { checked: snap.inheritContext !== false, onChange: function (v) { setSnapshot({ inheritContext: v }) } }),
        h('span', { className: 'wfo-small wfo-muted' }, snap.inheritContext !== false ? '执行时合并注入公共 AGENTS.md / Skills / MCP' : '不继承公共上下文'))),
    h(Field, { label: '专属 AGENTS 指令' },
      h(Textarea, { rows: 5, value: snap.instructions || '', onChange: function (e) { setSnapshot({ instructions: e.target.value }) } })),
    h(Field, { label: '专属 Skills' },
      h(SkillPicker, { allSkills: meta.skills || [], value: snap.skills || [], onChange: function (v) { setSnapshot({ skills: v }) } })))

  return h(Modal, {
    title: '调整本次运行的 Agent 配置',
    onClose: props.onClose,
    width: 900,
    footer: [
      h(Btn, { key: 'cancel', onClick: props.onClose }, '取消'),
      h(Btn, { key: 'save', kind: 'primary', disabled: saving, onClick: save }, saving ? '保存中…' : '保存并应用'),
    ],
  },
    h('div', { className: 'wfo-infobox' },
      '修改只作用于本次运行（不修改 Agent 库与模版）：保存后新启动的阶段、从阶段重跑与阶段矫正对话都使用新配置。'),
    err ? h('div', { className: 'wfo-errobox' }, err) : null,
    h('div', { style: { display: 'flex', gap: 16, alignItems: 'flex-start' } }, listPane, editorPane))
}
