// ─────────────────────────────────────────────────────────────────────────────
// Workflows 页面：模版广场、执行记录、模版编辑器（结构化表单 + 可视化画布）、发起任务弹窗
// ─────────────────────────────────────────────────────────────────────────────

/** 模版详情：大弹窗竖向展示全部阶段、槽位与调度配置（只读）。 */
function TemplateDetailDialog(props) {
  var template = props.template
  var agents = props.agents || []
  function agentName(id) {
    for (var i = 0; i < agents.length; i++) { if (agents[i].id === id) return agents[i].name }
    return id
  }
  var stages = template.stages || []
  var tags = template.tags || []
  var orchestrator = template.orchestratorAgentId ? agentName(template.orchestratorAgentId) : '默认'
  return h(Modal, {
    title: template.name,
    onClose: props.onClose,
    width: 1000,
    footer: h(Btn, { kind: 'primary', icon: 'play', onClick: function () { props.onUse(template) } }, '使用此模版'),
  },
    h('div', { className: 'wfo-detail-meta' },
      h(Chip, null, stages.length + ' 阶段'),
      h(Chip, null, '调度：' + orchestrator),
      tags.map(function (t, i) { return h(Chip, { key: i, tone: 'accent' }, t) })),
    template.description ? h('p', { className: 'wfo-detail-desc' }, template.description) : null,
    h(StageFlowGraph, { stages: stages, agentName: agentName }),
    template.orchestratorInstructions
      ? h('div', { className: 'wfo-detail-instructions' },
          h('div', { className: 'wfo-h3' }, '全局调度 Agent 编排指令'),
          h('div', { className: 'wfo-detail-instructions-text' }, template.orchestratorInstructions))
      : null)
}

function StageFlowGraph(props) {
  var stages = props.stages || []
  return h('div', { className: 'wfo-flowgraph' },
    h('div', { className: 'wfo-flowgraph-track' }, stages.map(function (st, i) {
      var stageSlots = st.slots || []
      var parallel = st.parallel && stageSlots.length > 1
      return h('div', { key: st.id || i, className: 'wfo-flowgraph-stage' + (parallel ? ' parallel' : '') },
        h('div', { className: 'wfo-flowgraph-stage-head' },
          h('span', { className: 'wfo-stage-index' }, String(i + 1)),
          h('span', { className: 'wfo-flowgraph-stage-name' }, st.name || '未命名'),
          parallel ? h(Chip, { tone: 'accent' }, '并行') : (stageSlots.length > 1 ? h(Chip, null, stageSlots.length + ' 槽位') : null)),
        parallel
          ? h('div', { className: 'wfo-flowgraph-lanes' }, stageSlots.map(function (sl, k) {
              return h(FlowNode, { key: sl.id || k, slot: sl, stage: st, index: k, agentName: props.agentName })
            }))
          : h('div', { className: 'wfo-flowgraph-lanes' },
              stageSlots.length
                ? stageSlots.map(function (sl, k) { return h(FlowNode, { key: sl.id || k, slot: sl, stage: st, index: 0, agentName: props.agentName }) })
                : h(FlowNode, { slot: {}, stage: st, index: 0, agentName: props.agentName })),
        i < stages.length - 1 ? h('span', { className: 'wfo-flowgraph-connector', 'aria-hidden': true }) : null)
    })))
}

/** 流程节点矩形：悬停或聚焦时弹出该槽位的完整职责说明。 */
function FlowNode(props) {
  var slot = props.slot || {}
  var stage = props.stage || {}
  var parallel = stage.parallel && (stage.slots || []).length > 1
  var agent = slot.agentId ? props.agentName(slot.agentId) : ''
  return h(HoverTip, {
    containerWidth: 940,
    tip: h('span', { className: 'wfo-flownode-tip' },
      h('span', { className: 'wfo-flownode-tip-title' }, stage.name || '未命名', ' · ', slot.name || '槽位'),
      stage.purpose ? h('span', { className: 'wfo-flownode-tip-row' }, stage.purpose) : null,
      agent ? h('span', { className: 'wfo-flownode-tip-row' }, 'Agent：' + agent) : h('span', { className: 'wfo-flownode-tip-row wfo-flownode-tip-warn' }, '未绑定 Agent'),
      slot.responsibility ? h('span', { className: 'wfo-flownode-tip-row' }, slot.responsibility) : null,
      stage.outputContract ? h('span', { className: 'wfo-flownode-tip-row wfo-flownode-tip-muted' }, '交付：' + stage.outputContract) : null),
  }, h('div', { className: 'wfo-flownode' + (parallel ? ' parallel' : '') + (agent ? '' : ' unbound') },
    h('div', { className: 'wfo-flownode-name' }, slot.name || (parallel ? '槽位 ' + (props.index + 1) : stage.name || '未命名')),
    h('div', { className: 'wfo-flownode-agent' }, agent || '未绑定')))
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
  var tags = template.tags || []
  var orchestrator = template.orchestratorAgentId ? agentName(template.orchestratorAgentId) : '默认'
  return h('div', { className: 'wfo-tpl-card' },
    h('div', { className: 'wfo-tpl-name' }, template.name),
    h('div', { className: 'wfo-tpl-desc' }, template.description || '暂无简介'),
    tags.length ? h('div', { className: 'wfo-row-wrap' }, tags.map(function (t, i) { return h(Chip, { key: i, tone: 'accent' }, t) })) : null,
    h('div', { className: 'wfo-tpl-meta' },
      h(Icon, { name: 'workflows', size: 13 }),
      h('span', null, stages.length + ' 阶段 · ' + slotCount + ' 槽位'),
      h('span', null, '·'),
      h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 220 } }, '调度：' + orchestrator)),
    h('div', { className: 'wfo-tpl-actions' },
      h(Btn, { kind: 'primary', onClick: function () { props.onUse(template) } }, '运行'),
      h(Btn, { onClick: function () { props.onDetail(template) } }, '详情'),
      h(Btn, { onClick: function () { props.onEdit(template) } }, '编辑'),
      h(Btn, { onClick: function () { props.onDuplicate(template) } }, '复制'),
      h(Btn, { danger: true, onClick: function () { props.onDelete(template) } }, '删除')))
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
      h(Btn, { size: 'sm', kind: 'text', danger: true, icon: 'trash', onClick: function () { props.onDelete(r) } }, '删除'))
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
  var detailState = useState(null)
  var detail = detailState[0]
  var setDetail = detailState[1]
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
      h('div', { className: 'wfo-topbar-actions' },
        notice ? h(Notice, { notice: notice, className: 'wfo-notice-floating' }) : null,
        h(Btn, { icon: 'refresh', onClick: refresh }, '刷新'),
        h(Btn, { kind: 'primary', icon: 'plus', onClick: createTemplate }, '新增模版'))),
    h('div', { className: 'wfo-topbar', style: { paddingTop: 8, paddingBottom: 8 } },
      h(Tabs, {
        value: tab, onChange: setTab,
        items: [
          { value: 'templates', label: '模版广场', count: templates.length },
          { value: 'history', label: '执行记录', count: runs.length },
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
                    onDetail: function (t) { setDetail(t) },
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
    }) : null,
    detail ? h(TemplateDetailDialog, {
      template: detail,
      agents: agentList,
      onClose: function () { setDetail(null) },
      onUse: function (t) { setDetail(null); setLaunch({ template: t }) },
    }) : null)
}
