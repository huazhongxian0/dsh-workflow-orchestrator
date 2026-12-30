// JSON 文件状态存储：单文件 state.json，原子写（临时文件 + rename）。
// 写入可用 saveSoon() 合并高频的日志增量，生命周期转换处用 saveNow()。
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export class StateStore {
  /**
   * @param {string} dataDir 数据目录（含 state.json 与运行工作区）。
   */
  constructor(dataDir) {
    this.dataDir = dataDir
    this.file = join(dataDir, 'state.json')
    this.state = null
    this._timer = null
  }

  /**
   * 读取 state.json；不存在则用 seedFn() 生成初始状态并落盘。
   * @param {() => object} seedFn 初始状态工厂。
   */
  load(seedFn) {
    mkdirSync(this.dataDir, { recursive: true })
    let raw = null
    if (existsSync(this.file)) {
      try {
        raw = JSON.parse(readFileSync(this.file, 'utf8'))
      } catch (err) {
        console.error(`[workflow-orchestrator] state.json 无法解析，将以空状态启动：${err.message}`)
        raw = null
      }
    }
    if (!raw || typeof raw !== 'object') {
      this.state = normalizeState(seedFn())
      this.saveNow()
    } else {
      this.state = normalizeState(raw, seedFn)
    }
    return this.state
  }

  /** 立即落盘并取消挂起的延迟保存。 */
  saveNow() {
    if (this._timer) { clearTimeout(this._timer); this._timer = null }
    if (!this.state) return
    const tmp = `${this.file}.tmp`
    writeFileSync(tmp, JSON.stringify(this.state, null, 2))
    renameSync(tmp, this.file)
  }

  /** 延迟合并保存（250ms）。 */
  saveSoon() {
    if (this._timer) return
    this._timer = setTimeout(() => {
      this._timer = null
      try { this.saveNow() } catch (err) { console.error(`[workflow-orchestrator] 保存状态失败：${err.message}`) }
    }, 250)
    this._timer.unref?.()
  }
}

/** 把读取到的状态补齐为当前版本形状（容忍旧字段缺失）。 */
function normalizeState(raw, seedFn) {
  const seed = typeof seedFn === 'function' ? seedFn() : null
  const state = {
    version: 1,
    agents: Array.isArray(raw.agents) ? raw.agents : (seed?.agents ?? []),
    sharedContext: normalizeSharedContext(raw.sharedContext, seed),
    templates: Array.isArray(raw.templates) ? raw.templates : (seed?.templates ?? []),
    runs: Array.isArray(raw.runs) ? raw.runs : [],
    createdAt: raw.createdAt || new Date().toISOString(),
  }
  for (const agent of state.agents) normalizeAgent(agent)
  for (const template of state.templates) normalizeTemplate(template)
  for (const run of state.runs) normalizeRun(run)
  return state
}

function normalizeSharedContext(sc, seed) {
  const base = {
    agentsMd: seed?.sharedContext?.agentsMd ?? '',
    skills: [],
    mcpServers: [],
    defaultOrchestratorAgentId: seed?.sharedContext?.defaultOrchestratorAgentId ?? '',
    updatedAt: seed?.sharedContext?.updatedAt ?? new Date().toISOString(),
  }
  if (!sc || typeof sc !== 'object') return base
  return {
    agentsMd: typeof sc.agentsMd === 'string' ? sc.agentsMd : base.agentsMd,
    skills: Array.isArray(sc.skills) ? sc.skills.map(String) : [],
    mcpServers: Array.isArray(sc.mcpServers) ? sc.mcpServers.map(normalizeMcp) : [],
    defaultOrchestratorAgentId: typeof sc.defaultOrchestratorAgentId === 'string' ? sc.defaultOrchestratorAgentId : base.defaultOrchestratorAgentId,
    updatedAt: sc.updatedAt || base.updatedAt,
  }
}

export function normalizeMcp(server) {
  return {
    id: String(server?.id || `mcp-${Math.random().toString(36).slice(2, 10)}`),
    name: String(server?.name || ''),
    transport: ['stdio', 'http', 'sse'].includes(server?.transport) ? server.transport : 'stdio',
    command: String(server?.command || ''),
    args: String(server?.args || ''),
    url: String(server?.url || ''),
    enabled: server?.enabled !== false,
  }
}

function normalizeAgent(agent) {
  agent.cli = agent.cli && typeof agent.cli === 'object' ? agent.cli : {}
  agent.cli.skipPermissions = agent.cli.skipPermissions === true
  agent.cli.timeoutSec = Number.isFinite(Number(agent.cli.timeoutSec)) ? Number(agent.cli.timeoutSec) : 0
  agent.cli.extraArgs = String(agent.cli.extraArgs || '')
  agent.cli.customCommand = String(agent.cli.customCommand || '')
  agent.cli.isolatedConfigDir = agent.cli.isolatedConfigDir === true
  agent.skills = Array.isArray(agent.skills) ? agent.skills.map(String) : []
  agent.mcpServers = Array.isArray(agent.mcpServers) ? agent.mcpServers.map(normalizeMcp) : []
  agent.inheritContext = agent.inheritContext !== false
  agent.executionMode = agent.executionMode === 'agent' ? 'agent' : 'direct'
  agent.reasoningEffort = String(agent.reasoningEffort || '')
  agent.description = String(agent.description || '')
  agent.instructions = String(agent.instructions || '')
  agent.role = String(agent.role || '')
  agent.name = String(agent.name || '未命名 Agent')
  agent.color = String(agent.color || '#6366f1')
  agent.provider = String(agent.provider || '')
  agent.model = String(agent.model || '')
  agent.harness = String(agent.harness || 'dsh')
  return agent
}

function normalizeTemplate(template) {
  template.tags = Array.isArray(template.tags) ? template.tags.map(String) : []
  template.stages = Array.isArray(template.stages) ? template.stages : []
  template.description = String(template.description || '')
  template.orchestratorInstructions = String(template.orchestratorInstructions || '')
  template.orchestratorAgentId = String(template.orchestratorAgentId || '')
  for (const stage of template.stages) {
    stage.id = String(stage.id || `st-${Math.random().toString(36).slice(2, 10)}`)
    stage.name = String(stage.name || '未命名阶段')
    stage.purpose = String(stage.purpose || '')
    stage.outputContract = String(stage.outputContract || '')
    stage.parallel = stage.parallel === true
    stage.position = {
      x: Number.isFinite(Number(stage.position?.x)) ? Number(stage.position.x) : 40,
      y: Number.isFinite(Number(stage.position?.y)) ? Number(stage.position.y) : 100,
    }
    stage.slots = Array.isArray(stage.slots) ? stage.slots : []
    for (const slot of stage.slots) {
      slot.id = String(slot.id || `sl-${Math.random().toString(36).slice(2, 10)}`)
      slot.name = String(slot.name || '未命名分工')
      slot.agentId = String(slot.agentId || '')
      slot.responsibility = String(slot.responsibility || '')
    }
  }
  return template
}

function normalizeRun(run) {
  run.logs = Array.isArray(run.logs) ? run.logs : []
  run.stages = Array.isArray(run.stages) ? run.stages : []
  run.finalSummary = String(run.finalSummary || '')
  run.error = String(run.error || '')
  for (const stage of run.stages) {
    stage.slots = Array.isArray(stage.slots) ? stage.slots : []
    stage.artifacts = Array.isArray(stage.artifacts) ? stage.artifacts : []
    stage.dispatchPlan = String(stage.dispatchPlan || '')
    stage.summary = String(stage.summary || '')
    stage.acceptanceNote = String(stage.acceptanceNote || '')
    stage.error = String(stage.error || '')
    stage.correction = stage.correction && typeof stage.correction === 'object'
      ? stage.correction : { status: 'idle', messages: [], sessionId: '', error: '' }
    stage.correction.messages = Array.isArray(stage.correction.messages) ? stage.correction.messages : []
    stage.correction.status = stage.correction.status === 'busy' ? 'busy' : 'idle'
    stage.correction.sessionId = String(stage.correction.sessionId || '')
    stage.correction.error = String(stage.correction.error || '')
    for (const slot of stage.slots) {
      slot.logs = Array.isArray(slot.logs) ? slot.logs : []
      slot.toolCalls = Array.isArray(slot.toolCalls) ? slot.toolCalls : []
      slot.output = String(slot.output || '')
      slot.dispatchPrompt = String(slot.dispatchPrompt || '')
      slot.error = String(slot.error || '')
      slot.sessionId = String(slot.sessionId || '')
    }
  }
  return run
}

export { normalizeAgent, normalizeTemplate, normalizeRun }
