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
      props.onEditAgent ? h(Btn, { size: 'sm', icon: 'sliders', onClick: props.onEditAgent }, '调整配置') : null,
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
  var metaState = useState(null)
  var meta = metaState[0]
  var setMeta = metaState[1]
  var agentsState = useState([])
  var agentsLib = agentsState[0]
  var setAgentsLib = agentsState[1]
  var panelState = useState(null)
  var panelKey = panelState[0]
  var setPanelKey = panelState[1]
  var noticeState = useState(null)
  var notice = noticeState[0]
  var setNotice = noticeState[1]
  var noticeTimer = useRef(null)

  var load = useCallback(function () {
    return api('/runs/' + encodeURIComponent(runId)).then(function (d) {
      setData(d)
      setLoadError('')
    }).catch(function (e) { setLoadError(e.message) })
  }, [runId])

  var loadAgentsMeta = useCallback(function () {
    api('/meta').then(setMeta).catch(function () { /* 模型目录缺失时面板仍可手动输入 Provider 与模型 */ })
    return api('/agents').then(function (d) { setAgentsLib(d.agents || []) }).catch(function () { /* Agent 库缺失时面板仍可调整当前快照 */ })
  }, [])

  useEffect(function () { load() }, [load])
  useEffect(function () { loadAgentsMeta() }, [loadAgentsMeta])
  usePoll(function () { load() }, 1500, true)

  function openAgentsPanel(key) {
    setPanelKey(key || RUN_ORCHESTRATOR_KEY)
    loadAgentsMeta()
  }
  function flashNotice(kind, text) {
    setNotice({ kind: kind, text: text })
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(function () { setNotice(null) }, 4000)
  }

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
        (stage.slots || []).map(function (slot) {
          return h(StageSlotCard, {
            key: slot.id, slot: slot,
            onEditAgent: function () { openAgentsPanel(stageIdx + ':' + slot.id) },
          })
        }),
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
        h(Btn, { icon: 'sliders', onClick: function () { openAgentsPanel() } }, '调整 Agent 配置'),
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
      notice ? h(Notice, { notice: notice }) : null,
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
      : null,
    panelKey
      ? h(RunAgentsPanel, {
          run: run,
          agents: agentsLib,
          meta: meta,
          initialKey: panelKey,
          onClose: function () { setPanelKey(null) },
          onSaved: function () {
            setPanelKey(null)
            flashNotice('ok', '已更新本次运行的 Agent 配置，后续阶段 / 重跑 / 阶段矫正将使用新配置')
            load()
          },
        })
      : null)
}
