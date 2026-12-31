// 运行引擎：发起运行、阶段调度规划 → 槽位执行 → 阶段汇总 → 产出扫描 → 等待确认，
// 以及确认、中止、从阶段重跑、阶段矫正对话、重启恢复与执行记录保留。
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { join, isAbsolute } from 'node:path'
import { randomUUID } from 'node:crypto'
import {
  buildPlanningPrompt, buildSlotFallbackPrompt, buildAggregationPrompt, buildCorrectionPrompt,
  parsePlannerOutput, fallbackSummary, clip,
} from './prompts.js'
import { timeoutMsFor } from './executor.js'
import { normalizeMcp } from './store.js'

export const MAX_RUNS = 100
const HARNESS_IDS = new Set(['dsh', 'claude-code', 'codex', 'antigravity', 'opencode', 'custom'])
const MAX_RUN_LOGS = 500
const MAX_SLOT_LOGS = 500
const MAX_SLOT_TOOL_CALLS = 200
const MAX_CORRECTION_MESSAGES = 200

const nowIso = () => new Date().toISOString()
const newId = prefix => `${prefix}-${randomUUID().slice(0, 8)}`

/** 调用方能看懂的校验/状态错误（HTTP 映射 4xx）。 */
export class UserError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.name = 'UserError'
    this.status = status
  }
}

/** 阶段产出目录名：`NN-阶段名`，去掉不安全的路径字符。 */
export function sanitizeDirName(name) {
  const cleaned = String(name ?? '').trim()
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 40)
  return cleaned || '阶段'
}

/** 扫描阶段产出目录：相对路径、字节数、修改时间（倒序）。 */
export function scanArtifacts(dir) {
  const out = []
  const walk = (abs, rel) => {
    let entries
    try { entries = readdirSync(abs, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue
      const childAbs = join(abs, entry.name)
      const childRel = rel ? `${rel}/${entry.name}` : entry.name
      if (entry.isDirectory()) walk(childAbs, childRel)
      else if (entry.isFile()) {
        try {
          const st = statSync(childAbs)
          out.push({ path: childRel, size: st.size, mtime: st.mtimeMs })
        } catch { /* 文件在扫描间隙被删除时跳过 */ }
      }
    }
  }
  walk(dir, '')
  out.sort((a, b) => b.mtime - a.mtime || a.path.localeCompare(b.path))
  return out
}

function abortError() {
  const err = new Error('已取消')
  err.name = 'AbortError'
  return err
}

function timeoutMsOf(agent) {
  return timeoutMsFor(agent)
}

/**
 * 把客户端提交的 Agent 调整字段合并到快照；只接受 Agent 配置字段，其余字段保持原值。
 * @param {object} base 现有快照或换绑 Agent 的库配置
 * @param {object} [patch] 调整字段
 * @returns {object} 归一化后的快照
 */
export function sanitizeRunAgentSnapshot(base, patch) {
  const next = structuredClone(base && typeof base === 'object' ? base : {})
  const src = patch && typeof patch === 'object' ? patch : {}
  for (const key of ['name', 'role', 'description', 'color', 'provider', 'model', 'reasoningEffort', 'instructions']) {
    if (typeof src[key] === 'string') next[key] = src[key]
  }
  if (HARNESS_IDS.has(src.harness)) next.harness = src.harness
  if (src.executionMode === 'agent' || src.executionMode === 'direct') next.executionMode = src.executionMode
  if (typeof src.inheritContext === 'boolean') next.inheritContext = src.inheritContext
  if (Array.isArray(src.skills)) next.skills = [...new Set(src.skills.map(String).filter(Boolean))]
  if (Array.isArray(src.mcpServers)) next.mcpServers = src.mcpServers.map(normalizeMcp)
  if (src.cli && typeof src.cli === 'object') {
    next.cli = {
      skipPermissions: src.cli.skipPermissions === true,
      timeoutSec: Math.max(0, Math.min(86400, Math.floor(Number(src.cli.timeoutSec) || 0))),
      extraArgs: String(src.cli.extraArgs ?? ''),
      customCommand: String(src.cli.customCommand ?? ''),
      isolatedConfigDir: src.cli.isolatedConfigDir === true,
    }
  }
  next.harness = HARNESS_IDS.has(next.harness) ? next.harness : 'dsh'
  next.executionMode = next.executionMode === 'agent' ? 'agent' : 'direct'
  next.inheritContext = next.inheritContext !== false
  next.name = String(next.name || '').trim() || '未命名 Agent'
  next.role = String(next.role || '')
  next.description = String(next.description || '')
  next.color = String(next.color || '#6366f1')
  next.provider = String(next.provider || '')
  next.model = String(next.model || '')
  next.reasoningEffort = String(next.reasoningEffort || '')
  next.instructions = String(next.instructions || '')
  next.skills = Array.isArray(next.skills) ? next.skills.map(String) : []
  next.mcpServers = Array.isArray(next.mcpServers) ? next.mcpServers.map(normalizeMcp) : []
  next.cli = next.cli && typeof next.cli === 'object' ? next.cli : {}
  return next
}

function describeRunAgent(snapshot, rebound) {
  const model = [snapshot.provider, snapshot.model].filter(Boolean).join(' / ')
  return `${rebound ? '换绑为 ' : ''}${snapshot.name}${model ? `（${model}）` : ''}`
}

export class Engine {
  /**
   * @param {{ store: import('./store.js').StateStore, invokeAgent: Function, dataDir: string, dshHome?: string }} deps
   */
  constructor({ store, invokeAgent, dataDir }) {
    this.store = store
    this.invokeAgent = invokeAgent
    this.dataDir = dataDir
    /** @type {Map<string, {controller: AbortController}>} */
    this.active = new Map()
    /** @type {Map<string, Promise<void>>} */
    this.tasks = new Map()
  }

  get state() { return this.store.state }
  persistNow() { this.store.saveNow() }
  persistSoon() { this.store.saveSoon() }

  findAgent(id) { return this.state.agents.find(a => a.id === id) }
  findTemplate(id) { return this.state.templates.find(t => t.id === id) }
  findRun(id) { return this.state.runs.find(r => r.id === id) }
  requireRun(id) {
    const run = this.findRun(id)
    if (!run) throw new UserError('运行记录不存在', 404)
    return run
  }

  pushLog(run, level, message) {
    run.logs.push({ time: nowIso(), level, message: String(message).slice(0, 4000) })
    if (run.logs.length > MAX_RUN_LOGS) run.logs.splice(0, run.logs.length - MAX_RUN_LOGS)
    this.persistSoon()
  }

  // ── 发起运行 ──────────────────────────────────────────────────────────────

  startRun(input = {}) {
    const template = this.findTemplate(input.templateId)
    if (!template) throw new UserError('Workflow 模版不存在')
    if (!template.stages.length) throw new UserError('模版至少需要一个阶段')
    const requirement = String(input.requirement || '').trim()
    if (!requirement) throw new UserError('请填写需求 / 任务详细描述')
    const targetWorkspace = String(input.targetWorkspace || '').trim()
    if (!targetWorkspace || !isAbsolute(targetWorkspace)) throw new UserError('请填写目标工作区的绝对路径')
    let targetStat
    try { targetStat = statSync(targetWorkspace) } catch { throw new UserError('目标工作区目录不存在') }
    if (!targetStat.isDirectory()) throw new UserError('目标工作区不是目录')

    for (const st of template.stages) {
      if (!st.slots.length) throw new UserError(`阶段「${st.name}」至少需要一个槽位`)
      for (const slot of st.slots) {
        if (!this.findAgent(slot.agentId)) {
          throw new UserError(`阶段「${st.name}」槽位「${slot.name}」绑定的 Agent 不存在（${slot.agentId || '未绑定'}）`)
        }
      }
    }
    const orchestratorId = input.orchestratorAgentId || template.orchestratorAgentId || this.state.sharedContext.defaultOrchestratorAgentId
    const orchestrator = this.findAgent(orchestratorId)
    if (!orchestrator) throw new UserError('全局调度 Agent 不存在，请检查模版或公共共享上下文配置')

    const runId = newId('run')
    const runWorkspace = join(this.dataDir, 'workspaces', runId)
    mkdirSync(runWorkspace, { recursive: true })
    const title = String(input.title || '').trim() || `${template.name} · ${requirement.slice(0, 28)}`
    const startedAt = nowIso()

    const stages = template.stages.map((st, index) => {
      const outputDir = join(runWorkspace, `${String(index + 1).padStart(2, '0')}-${sanitizeDirName(st.name)}`)
      return {
        index,
        name: st.name,
        purpose: st.purpose || '',
        outputContract: st.outputContract || '',
        parallel: !!(st.parallel && st.slots.length > 1),
        outputDir,
        status: 'pending',
        dispatchPlan: '',
        slots: st.slots.map(slot => {
          const agent = this.findAgent(slot.agentId)
          return {
            id: slot.id,
            name: slot.name,
            responsibility: slot.responsibility || '',
            agentId: slot.agentId,
            agentName: agent.name,
            agentSnapshot: structuredClone(agent),
            status: 'pending',
            dispatchPrompt: '',
            output: '',
            logs: [],
            toolCalls: [],
            sessionId: '',
            error: '',
            startedAt: null,
            endedAt: null,
          }
        }),
        summary: '',
        acceptanceNote: '',
        artifacts: [],
        error: '',
        startedAt: null,
        endedAt: null,
        correction: { status: 'idle', messages: [], sessionId: '', error: '' },
      }
    })

    const run = {
      id: runId,
      title,
      requirement,
      targetWorkspace,
      runWorkspace,
      templateId: template.id,
      templateName: template.name,
      orchestratorAgentId: orchestrator.id,
      orchestratorAgentName: orchestrator.name,
      orchestratorSnapshot: structuredClone(orchestrator),
      status: 'running',
      currentStageIndex: 0,
      stages,
      logs: [],
      finalSummary: '',
      error: '',
      createdAt: startedAt,
      startedAt,
      endedAt: null,
    }
    this.pushLog(run, 'info', `运行已启动：模版「${template.name}」，目标工作区 ${targetWorkspace}`)
    this.state.runs.unshift(run)
    if (this.state.runs.length > MAX_RUNS) this.state.runs.length = MAX_RUNS
    this.persistNow()
    this._launchStage(runId, 0)
    return run
  }

  // ── 阶段执行 ──────────────────────────────────────────────────────────────

  _launchStage(runId, index) {
    const run = this.findRun(runId)
    if (!run) return
    const controller = new AbortController()
    const previous = this.active.get(runId)
    if (previous) previous.controller.abort()
    this.active.set(runId, { controller })
    const task = (async () => {
      try {
        await this._executeStage(run, index, controller.signal)
      } catch (err) {
        this._failRun(run, index, err)
      } finally {
        if (this.active.get(runId)?.controller === controller) this.active.delete(runId)
        if (this.findRun(runId)) this.persistNow()
      }
    })()
    this.tasks.set(runId, task)
    task.finally(() => { if (this.tasks.get(runId) === task) this.tasks.delete(runId) })
  }

  async _executeStage(run, index, signal) {
    const stage = run.stages[index]
    const template = this.findTemplate(run.templateId)
    const orchestrator = run.orchestratorSnapshot || this.findAgent(run.orchestratorAgentId)
    const stageTimeout = timeoutMsOf(orchestrator)

    stage.status = 'running'
    stage.startedAt = nowIso()
    stage.endedAt = null
    stage.error = ''
    stage.dispatchPlan = ''
    stage.summary = ''
    stage.artifacts = []
    run.currentStageIndex = index
    for (const slot of stage.slots) {
      slot.status = 'pending'
      slot.dispatchPrompt = ''
      slot.output = ''
      slot.logs = []
      slot.toolCalls = []
      slot.sessionId = ''
      slot.error = ''
      slot.startedAt = null
      slot.endedAt = null
    }
    this.pushLog(run, 'info', `开始执行阶段「${stage.name}」（${index + 1}/${run.stages.length}）`)
    this.persistNow()
    mkdirSync(stage.outputDir, { recursive: true })

    // 1) 全局调度 Agent 制定调度规划 + 各槽位子任务 Prompt；失败时降级直发。
    let tasks = null
    let plan = ''
    try {
      const planningPrompt = buildPlanningPrompt({ run, stage, template, outputDir: stage.outputDir })
      const res = await this.invokeAgent({
        agent: orchestrator,
        prompt: planningPrompt,
        cwd: stage.outputDir,
        sharedContext: this.state.sharedContext,
        signal,
        timeoutMs: stageTimeout,
        onLog: entry => this.pushLog(run, entry.level === 'error' ? 'warn' : 'info', `[调度规划] ${entry.message}`),
      })
      if (signal.aborted) throw abortError()
      const parsed = parsePlannerOutput(res.text)
      if (!parsed) throw new Error('调度规划输出无法解析为 JSON')
      tasks = new Map(parsed.tasks.map(t => [t.slotId, t.prompt]))
      plan = parsed.plan || ''
      const missing = stage.slots.filter(slot => !tasks.has(slot.id))
      if (missing.length) {
        this.pushLog(run, 'warn', `调度规划缺少槽位 ${missing.map(s => s.name).join('、')} 的子任务，已按模版职责补全`)
      }
      this.pushLog(run, 'info', `调度规划完成：${parsed.tasks.length} 个子任务`)
    } catch (err) {
      if (signal.aborted || err?.name === 'AbortError') throw abortError()
      tasks = null
      plan = `（已降级）全局调度规划失败：${String(err?.message || err).slice(0, 500)}。已按模版阶段 / 槽位职责直接组装子任务 Prompt 分发。`
      this.pushLog(run, 'warn', `全局调度规划调用失败，降级为按模版阶段/槽位职责直接组装子任务 Prompt：${err?.message || err}`)
    }
    stage.dispatchPlan = plan
    for (const slot of stage.slots) {
      slot.dispatchPrompt = (tasks && tasks.get(slot.id))
        || buildSlotFallbackPrompt({ run, stage, slot, outputDir: stage.outputDir })
    }
    this.persistNow()

    // 2) 槽位执行：并行阶段同时执行，串行阶段顺序执行并把前序输出传给后续槽位。
    if (stage.parallel) {
      this.pushLog(run, 'info', `阶段「${stage.name}」并行执行 ${stage.slots.length} 个槽位`)
      const stageController = new AbortController()
      const onParentAbort = () => stageController.abort()
      signal.addEventListener('abort', onParentAbort, { once: true })
      try {
        const results = await Promise.allSettled(stage.slots.map(slot =>
          this._runSlot(run, stage, slot, slot.dispatchPrompt, '', stageController.signal)))
        const failed = results.find(r => r.status === 'rejected')
        if (failed) {
          stageController.abort()
          throw failed.reason
        }
      } finally {
        signal.removeEventListener('abort', onParentAbort)
      }
    } else {
      for (const slot of stage.slots) {
        if (signal.aborted) throw abortError()
        const prev = stage.slots.slice(0, stage.slots.indexOf(slot)).filter(s => s.output).map(s => `### 槽位「${s.name}」输出\n${clip(s.output, 8000)}`).join('\n\n')
        const extraContext = prev ? `【前序槽位输出】\n${prev}` : ''
        await this._runSlot(run, stage, slot, slot.dispatchPrompt, extraContext, signal)
      }
    }
    if (signal.aborted) throw abortError()

    // 3) 阶段汇总：多槽位由全局调度 Agent 汇总，单槽位直接取输出；失败时拼接兜底。
    if (stage.slots.length > 1) {
      try {
        const aggPrompt = buildAggregationPrompt({ run, stage })
        const res = await this.invokeAgent({
          agent: orchestrator,
          prompt: aggPrompt,
          cwd: stage.outputDir,
          sharedContext: this.state.sharedContext,
          signal,
          timeoutMs: stageTimeout,
          onLog: entry => this.pushLog(run, entry.level === 'error' ? 'warn' : 'info', `[阶段汇总] ${entry.message}`),
        })
        if (signal.aborted) throw abortError()
        stage.summary = (res.text || '').trim() || fallbackSummary(stage)
      } catch (err) {
        if (signal.aborted || err?.name === 'AbortError') throw abortError()
        this.pushLog(run, 'warn', `阶段汇总失败，使用槽位输出拼接兜底：${err?.message || err}`)
        stage.summary = fallbackSummary(stage)
      }
    } else {
      stage.summary = stage.slots[0]?.output || ''
    }

    // 4) 产出扫描
    stage.artifacts = scanArtifacts(stage.outputDir)
    this.pushLog(run, 'info', `阶段「${stage.name}」产出文件 ${stage.artifacts.length} 个`)

    // 5) 确认门：停在 awaiting_confirmation 等待人工确认。
    stage.status = 'awaiting_confirmation'
    stage.endedAt = nowIso()
    run.status = 'awaiting_confirmation'
    run.currentStageIndex = index
    this.pushLog(run, 'info', `阶段「${stage.name}」已完成，等待用户确认`)
    this.persistNow()
  }

  async _runSlot(run, stage, slot, prompt, extraContext, signal) {
    const agent = slot.agentSnapshot
    if (!agent) throw new UserError(`槽位「${slot.name}」绑定的 Agent 已不存在`)
    slot.status = 'running'
    slot.startedAt = nowIso()
    slot.endedAt = null
    slot.error = ''
    this.pushLog(run, 'info', `槽位「${slot.name}」开始执行（${slot.agentName}）`)
    const fullPrompt = extraContext ? `${prompt}\n\n${extraContext}` : prompt
    const slotLog = (level, message) => {
      slot.logs.push({ time: nowIso(), level: level || 'info', message: String(message).slice(0, 2000) })
      if (slot.logs.length > MAX_SLOT_LOGS) slot.logs.splice(0, slot.logs.length - MAX_SLOT_LOGS)
      this.persistSoon()
    }
    try {
      const res = await this.invokeAgent({
        agent,
        prompt: fullPrompt,
        cwd: stage.outputDir,
        sessionId: '',
        sharedContext: this.state.sharedContext,
        signal,
        timeoutMs: timeoutMsOf(agent),
        onLog: entry => slotLog(entry.level, entry.message),
        onToolCall: (call) => {
          const rec = {
            id: String(call.id || newId('tc')),
            name: String(call.name || 'tool').slice(0, 80),
            input: call.input ? String(call.input).slice(0, 500) : '',
            status: call.status || 'running',
          }
          const i = slot.toolCalls.findIndex(c => c.id === rec.id)
          if (i >= 0) slot.toolCalls[i] = { ...slot.toolCalls[i], ...rec }
          else slot.toolCalls.push(rec)
          if (slot.toolCalls.length > MAX_SLOT_TOOL_CALLS) slot.toolCalls.splice(0, slot.toolCalls.length - MAX_SLOT_TOOL_CALLS)
          this.persistSoon()
        },
      })
      slot.output = res.text || ''
      slot.sessionId = res.sessionId || ''
      if (!slot.toolCalls.length && Array.isArray(res.toolCalls)) {
        slot.toolCalls = res.toolCalls.slice(0, MAX_SLOT_TOOL_CALLS).map(c => ({
          id: String(c.id || newId('tc')),
          name: String(c.name || 'tool').slice(0, 80),
          input: c.input ? String(c.input).slice(0, 500) : '',
          status: c.status || 'done',
        }))
      }
      slot.status = 'completed'
      slot.endedAt = nowIso()
      this.pushLog(run, 'info', `槽位「${slot.name}」执行完成`)
      this.persistSoon()
      return slot
    } catch (err) {
      slot.endedAt = nowIso()
      if (signal?.aborted || run.status === 'cancelled' || err?.name === 'AbortError') {
        slot.status = 'cancelled'
        slot.error = '已取消'
        throw abortError()
      }
      slot.status = 'failed'
      slot.error = String(err?.message || err).slice(0, 2000)
      slotLog('error', slot.error)
      this.pushLog(run, 'error', `槽位「${slot.name}」执行失败：${slot.error}`)
      throw err
    }
  }

  _failRun(run, index, err) {
    if (run.status === 'cancelled' || run.status === 'completed' || run.status === 'failed') return
    const stage = run.stages[index]
    const message = String(err?.message || err || '未知错误').slice(0, 2000)
    if (stage) {
      if (stage.status !== 'cancelled') {
        stage.status = 'failed'
        stage.error = stage.error || message
        stage.endedAt = nowIso()
      }
      for (const slot of stage.slots) {
        if (slot.status === 'running') {
          slot.status = 'failed'
          slot.error = slot.error || message
          slot.endedAt = nowIso()
        }
      }
    }
    run.status = 'failed'
    run.error = `阶段「${stage?.name ?? '?'}」执行失败：${message}`
    run.endedAt = nowIso()
    this.pushLog(run, 'error', run.error)
    this.persistNow()
  }

  // ── 确认门 / 中止 / 重跑 ──────────────────────────────────────────────────

  confirmRun(runId, note) {
    const run = this.requireRun(runId)
    if (run.status !== 'awaiting_confirmation') throw new UserError('仅「待确认」状态可执行确认', 409)
    const stage = run.stages[run.currentStageIndex]
    if (!stage) throw new UserError('当前阶段不存在', 409)
    if (stage.correction?.status === 'busy') throw new UserError('阶段矫正 Agent 正在处理中，请等待本轮处理结束后再确认', 409)
    if (typeof note === 'string' && note.trim()) stage.acceptanceNote = note.trim()

    // 回收本阶段矫正会话（保留对话记录）
    stage.correction.status = 'idle'
    stage.correction.sessionId = ''
    stage.correction.error = ''
    stage.status = 'completed'
    stage.endedAt = stage.endedAt || nowIso()
    this.pushLog(run, 'info', `用户确认阶段「${stage.name}」${stage.acceptanceNote ? `（验收备注：${stage.acceptanceNote}）` : ''}`)

    if (run.currentStageIndex >= run.stages.length - 1) {
      run.status = 'completed'
      run.endedAt = nowIso()
      const slotTexts = stage.slots.map(s => s.output).filter(Boolean).join('\n\n')
      run.finalSummary = (stage.summary || slotTexts || '工作流已完成').trim()
      this.pushLog(run, 'info', '工作流已完成，输出最终交付总结')
      this.persistNow()
      return run
    }
    run.currentStageIndex += 1
    run.status = 'running'
    run.error = ''
    this.persistNow()
    this._launchStage(runId, run.currentStageIndex)
    return run
  }

  abortRun(runId) {
    const run = this.requireRun(runId)
    if (run.status !== 'running' && run.status !== 'awaiting_confirmation') {
      throw new UserError('仅运行中或待确认状态可中止工作流', 409)
    }
    const active = this.active.get(runId)
    if (active) active.controller.abort()
    run.status = 'cancelled'
    run.endedAt = nowIso()
    run.error = '用户手动中止工作流'
    const stage = run.stages[run.currentStageIndex]
    if (stage) {
      if (stage.status === 'running' || stage.status === 'awaiting_confirmation') stage.status = 'cancelled'
      for (const slot of stage.slots) {
        if (slot.status === 'running') { slot.status = 'cancelled'; slot.endedAt = nowIso() }
      }
    }
    for (const st of run.stages) {
      if (st.correction) { st.correction.status = 'idle'; st.correction.sessionId = ''; st.correction.error = '' }
    }
    this.pushLog(run, 'warn', '用户手动中止工作流')
    this.persistNow()
    return run
  }

  rerunFromStage(runId, stageIndex) {
    const run = this.requireRun(runId)
    if (run.status === 'running') throw new UserError('运行中禁止重跑，请先中止工作流', 409)
    const idx = Number(stageIndex)
    if (!Number.isInteger(idx) || idx < 0 || idx >= run.stages.length) throw new UserError('无效的阶段序号')
    if (!this.findTemplate(run.templateId)) throw new UserError('原模版已不存在，无法重跑', 409)
    if (run.status === 'awaiting_confirmation' && idx !== run.currentStageIndex) {
      throw new UserError('待确认状态下只能从当前待确认阶段开始重跑，不能回溯到更早阶段', 409)
    }
    if (run.stages.some(s => s.correction?.status === 'busy')) {
      throw new UserError('阶段矫正 Agent 正在处理中，请稍候再重跑', 409)
    }
    for (let i = idx; i < run.stages.length; i++) {
      const st = run.stages[i]
      st.status = 'pending'
      st.error = ''
      st.dispatchPlan = ''
      st.summary = ''
      st.acceptanceNote = ''
      st.artifacts = []
      st.startedAt = null
      st.endedAt = null
      // 既有矫正对话保留，仅重置会话状态
      st.correction.status = 'idle'
      st.correction.error = ''
      for (const slot of st.slots) {
        slot.status = 'pending'
        slot.dispatchPrompt = ''
        slot.output = ''
        slot.logs = []
        slot.toolCalls = []
        slot.sessionId = ''
        slot.error = ''
        slot.startedAt = null
        slot.endedAt = null
      }
    }
    run.finalSummary = ''
    run.status = 'running'
    run.error = ''
    run.endedAt = null
    run.currentStageIndex = idx
    this.pushLog(run, 'info', `从阶段「${run.stages[idx].name}」重新执行`)
    this.persistNow()
    this._launchStage(runId, idx)
    return run
  }

  // ── 调整运行内 Agent 配置 ──────────────────────────────────────────────────

  /**
   * 调整本次运行使用的 Agent（换绑已有 Agent 与执行参数）。只更新该运行的快照，
   * 不改 Agent 库与模版；之后新启动的阶段、从阶段重跑与阶段矫正对话都使用新配置。
   * @param {string} runId 运行 id
   * @param {{ orchestrator?: object, slots?: Array<{ stageIndex: number, slotId: string, agentId?: string, snapshot?: object }> }} input
   * @returns {object} 更新后的运行
   */
  updateRunAgents(runId, input = {}) {
    const run = this.requireRun(runId)
    const changes = []
    if (input.orchestrator && typeof input.orchestrator === 'object') {
      const next = this._resolveRunAgent(run.orchestratorSnapshot, run.orchestratorAgentId, input.orchestrator, '全局调度 Agent')
      run.orchestratorAgentId = next.agentId
      run.orchestratorAgentName = next.snapshot.name
      run.orchestratorSnapshot = next.snapshot
      changes.push(`全局调度 Agent → ${describeRunAgent(next.snapshot, next.rebound)}`)
    }
    for (const item of Array.isArray(input.slots) ? input.slots : []) {
      const idx = Number(item?.stageIndex)
      const stage = Number.isInteger(idx) ? run.stages[idx] : undefined
      if (!stage) throw new UserError('阶段不存在', 404)
      const slot = stage.slots.find(s => s.id === item?.slotId)
      if (!slot) throw new UserError(`阶段「${stage.name}」中不存在槽位（${item?.slotId || '未指定'}）`, 404)
      const next = this._resolveRunAgent(slot.agentSnapshot, slot.agentId, item, `阶段「${stage.name}」槽位「${slot.name}」`)
      slot.agentId = next.agentId
      slot.agentName = next.snapshot.name
      slot.agentSnapshot = next.snapshot
      changes.push(`阶段「${stage.name}」槽位「${slot.name}」 → ${describeRunAgent(next.snapshot, next.rebound)}`)
    }
    if (!changes.length) throw new UserError('没有可更新的 Agent 配置')
    this.pushLog(run, 'info', `已调整本次运行的 Agent 配置：${changes.join('；')}`)
    this.persistNow()
    return run
  }

  /** 解析一条 Agent 调整：agentId 变更时从 Agent 库取新快照为底，再用 snapshot 字段覆盖。 */
  _resolveRunAgent(currentSnapshot, currentAgentId, item, label) {
    const requestedId = item.agentId === undefined || item.agentId === null ? currentAgentId : String(item.agentId)
    let rebound = false
    let base
    if (requestedId && requestedId !== currentAgentId) {
      const agent = this.findAgent(requestedId)
      if (!agent) throw new UserError(`${label}：要换绑的 Agent 不存在（${requestedId}）`, 404)
      base = structuredClone(agent)
      rebound = true
    } else {
      base = structuredClone(currentSnapshot || (requestedId ? this.findAgent(requestedId) : null) || {})
    }
    return { agentId: requestedId, snapshot: sanitizeRunAgentSnapshot(base, item.snapshot), rebound }
  }

  // ── 阶段矫正对话 ──────────────────────────────────────────────────────────

  correctionSend(runId, stageIndex, text) {
    const run = this.requireRun(runId)
    const idx = Number(stageIndex)
    const stage = Number.isInteger(idx) ? run.stages[idx] : undefined
    if (!stage) throw new UserError('阶段不存在', 404)
    if (stage.status === 'pending') throw new UserError('仅非 pending 阶段可发起阶段矫正对话', 409)
    if (run.status === 'failed' || run.status === 'cancelled') throw new UserError('运行已终止，无法继续阶段矫正对话', 409)
    const content = String(text ?? '').trim()
    if (!content) throw new UserError('消息不能为空')
    const corr = stage.correction
    if (corr.status === 'busy') throw new UserError('阶段矫正 Agent 正在处理中，请稍候', 409)
    corr.messages.push({ id: newId('msg'), role: 'user', text: content, time: nowIso() })
    trimMessages(corr.messages)
    corr.status = 'busy'
    corr.error = ''
    this.pushLog(run, 'info', `阶段「${stage.name}」收到用户矫正消息`)
    this.persistNow()
    const task = this._runCorrectionTurn(runId, idx)
    this.tasks.set(`${runId}:corr:${idx}`, task)
    task.finally(() => { if (this.tasks.get(`${runId}:corr:${idx}`) === task) this.tasks.delete(`${runId}:corr:${idx}`) })
    return { ok: true }
  }

  async _runCorrectionTurn(runId, stageIndex) {
    const run = this.findRun(runId)
    const stage = run?.stages[stageIndex]
    const corr = stage?.correction
    if (!run || !stage || !corr) return
    try {
      const artifacts = scanArtifacts(stage.outputDir)
      const prompt = buildCorrectionPrompt({ run, stage, messages: corr.messages, artifacts, outputDir: stage.outputDir })
      let res
      try {
        res = await this._invokeCorrection(run, stage, prompt, corr.sessionId || undefined)
      } catch (err) {
        if (corr.sessionId) {
          this.pushLog(run, 'warn', `阶段「${stage.name}」矫正会话续接失败，已用历史消息回放兜底：${err?.message || err}`)
          corr.sessionId = ''
          res = await this._invokeCorrection(run, stage, prompt, undefined)
        } else {
          throw err
        }
      }
      if (res.sessionId) corr.sessionId = res.sessionId
      corr.messages.push({ id: newId('msg'), role: 'assistant', text: (res.text || '（无回复）').trim() || '（无回复）', time: nowIso() })
      trimMessages(corr.messages)
      stage.artifacts = scanArtifacts(stage.outputDir)
      this.pushLog(run, 'info', `阶段「${stage.name}」矫正对话完成，已刷新产出文件清单（${stage.artifacts.length} 个）`)
    } catch (err) {
      corr.error = String(err?.message || err).slice(0, 2000)
      this.pushLog(run, 'warn', `阶段「${stage.name}」矫正对话失败：${corr.error}`)
    } finally {
      corr.status = 'idle'
      if (this.findRun(runId)) this.persistNow()
    }
  }

  _invokeCorrection(run, stage, prompt, sessionId) {
    const orchestrator = run.orchestratorSnapshot || this.findAgent(run.orchestratorAgentId)
    if (!orchestrator) return Promise.reject(new Error('全局调度 Agent 已不存在，无法进行阶段矫正'))
    // 矫正需要修改产出文件，强制以「完整 Agent 模式」执行
    const agent = { ...orchestrator, executionMode: 'agent' }
    return this.invokeAgent({
      agent,
      prompt,
      cwd: stage.outputDir,
      sessionId,
      sharedContext: this.state.sharedContext,
      timeoutMs: timeoutMsOf(orchestrator),
      onLog: entry => this.pushLog(run, 'info', `[阶段矫正] ${entry.message}`),
    })
  }

  // ── 删除与恢复 ────────────────────────────────────────────────────────────

  deleteRun(runId) {
    const run = this.findRun(runId)
    if (!run) throw new UserError('运行记录不存在', 404)
    if (run.status === 'running' || run.status === 'awaiting_confirmation') {
      try { this.abortRun(runId) } catch { /* 尽力中止；删除仍然继续 */ }
    }
    const idx = this.state.runs.findIndex(r => r.id === runId)
    if (idx >= 0) this.state.runs.splice(idx, 1)
    this.persistNow()
    return { ok: true }
  }

  /** 宿主启动时调用：running 运行中断标记 cancelled；矫正 busy 重置 idle。 */
  recoverOnLoad() {
    let changed = false
    for (const run of this.state.runs) {
      if (run.status === 'running') {
        run.status = 'cancelled'
        run.endedAt = run.endedAt || nowIso()
        run.error = '应用重启导致运行中断，可从阶段重跑恢复'
        const stage = run.stages[run.currentStageIndex]
        if (stage && (stage.status === 'running' || stage.status === 'awaiting_confirmation')) stage.status = 'cancelled'
        for (const st of run.stages) {
          for (const slot of st.slots) {
            if (slot.status === 'running') slot.status = 'cancelled'
          }
        }
        this.pushLog(run, 'warn', '运行因应用重启被中断，已标记为已取消（可重跑节点）')
        changed = true
      }
      for (const st of run.stages) {
        if (st.correction?.status === 'busy') { st.correction.status = 'idle'; changed = true }
      }
    }
    if (changed) this.persistNow()
  }

  // ── 查询 ──────────────────────────────────────────────────────────────────

  summary() {
    const runs = this.state.runs
    const running = runs.filter(r => r.status === 'running')
    const awaiting = runs.filter(r => r.status === 'awaiting_confirmation')
    const history = runs.filter(r => r.status === 'completed' || r.status === 'failed' || r.status === 'cancelled').length
    const card = (r) => {
      const total = r.stages.length
      const idx = Math.min(Math.max(r.currentStageIndex, 0), Math.max(total - 1, 0))
      const st = r.stages[idx]
      const completed = r.stages.filter(s => s.status === 'completed').length
      const partial = st && (st.status === 'running' || st.status === 'awaiting_confirmation') ? 0.5 : 0
      return {
        id: r.id,
        title: r.title,
        status: r.status,
        stageIndex: idx,
        stageCount: total,
        currentStageName: st?.name || '',
        parallel: !!(st?.parallel && st.slots.length > 1),
        progress: total ? Math.round(((completed + partial) / total) * 100) : 0,
        orchestratorAgentName: r.orchestratorAgentName || '',
        createdAt: r.createdAt,
      }
    }
    return {
      counts: { running: running.length, awaiting: awaiting.length, history },
      runningCards: running.slice(0, 3).map(card),
      latestRun: runs[0] ? card(runs[0]) : null,
    }
  }

  runsSummary() {
    return this.state.runs.map((r) => {
      const total = r.stages.length
      const idx = Math.min(Math.max(r.currentStageIndex, 0), Math.max(total - 1, 0))
      const st = r.stages[idx]
      const completed = r.stages.filter(s => s.status === 'completed').length
      const partial = st && (st.status === 'running' || st.status === 'awaiting_confirmation') ? 0.5 : 0
      return {
        id: r.id,
        title: r.title,
        status: r.status,
        templateId: r.templateId,
        templateName: r.templateName,
        requirementSnippet: r.requirement.slice(0, 80),
        currentStageIndex: idx,
        stageCount: total,
        currentStageName: st?.name || '',
        parallel: !!(st?.parallel && st.slots.length > 1),
        progress: total ? Math.round(((completed + partial) / total) * 100) : 0,
        orchestratorAgentName: r.orchestratorAgentName || '',
        createdAt: r.createdAt,
        startedAt: r.startedAt,
        endedAt: r.endedAt,
        error: r.error || '',
      }
    })
  }

  /** 测试 Agent：输入 Prompt 与工作目录后直接执行，返回输出/日志/工具调用/耗时。 */
  async testAgent(agent, prompt, cwd) {
    const started = Date.now()
    const logs = []
    const toolCalls = []
    try {
      const res = await this.invokeAgent({
        agent,
        prompt,
        cwd,
        sharedContext: this.state.sharedContext,
        timeoutMs: Math.min(timeoutMsOf(agent), 10 * 60 * 1000),
        onLog: entry => logs.push({ time: nowIso(), level: entry.level || 'info', message: String(entry.message || '') }),
        onToolCall: call => toolCalls.push({ name: call.name, input: call.input, status: call.status }),
      })
      return {
        ok: true,
        text: res.text || '',
        sessionId: res.sessionId || '',
        logs,
        toolCalls,
        durationMs: Date.now() - started,
      }
    } catch (err) {
      return { ok: false, error: String(err?.message || err), logs, toolCalls, durationMs: Date.now() - started }
    }
  }
}

function trimMessages(messages) {
  if (messages.length > MAX_CORRECTION_MESSAGES) {
    messages.splice(0, messages.length - MAX_CORRECTION_MESSAGES)
  }
}
