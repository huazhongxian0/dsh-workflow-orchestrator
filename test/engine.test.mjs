import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { StateStore } from '../lib/store.js'
import { seedState } from '../lib/seed.js'
import { Engine, UserError, scanArtifacts } from '../lib/engine.js'
import { parsePlannerOutput, buildSystemPrompt } from '../lib/prompts.js'
import { fixtureState } from './fixtures.mjs'

const sleep = ms => new Promise(r => setTimeout(r, ms))

function setup(fake, stateFactory = fixtureState) {
  const dataDir = mkdtempSync(join(tmpdir(), 'wfo-test-'))
  const workspace = mkdtempSync(join(tmpdir(), 'wfo-ws-'))
  const store = new StateStore(dataDir)
  store.load(stateFactory)
  const engine = new Engine({ store, invokeAgent: fake.invokeAgent, dataDir })
  return { dataDir, workspace, store, engine }
}

function makeFake(overrides = {}) {
  const calls = []
  const invokeAgent = async (opts) => {
    calls.push({ agent: opts.agent.id, model: opts.agent.model, instructions: opts.agent.instructions, prompt: opts.prompt })
    await sleep(overrides.delay ?? 5)
    if (overrides.fail?.(opts)) throw new Error(overrides.fail(opts))
    const p = opts.prompt
    if (p.includes('【输出格式要求】')) {
      const ids = [...p.matchAll(/slotId=([^\s|]+)/g)].map(m => m[1])
      if (overrides.planMode === 'bad-json') return { text: 'not json at all', sessionId: '', toolCalls: [] }
      if (overrides.planMode === 'throw') throw new Error('planner 调用失败')
      return {
        text: JSON.stringify({ plan: '测试调度规划', tasks: ids.map(id => ({ slotId: id, prompt: `执行槽位 ${id} 的任务` })) }),
        sessionId: '', toolCalls: [],
      }
    }
    if (p.includes('请输出结构化的阶段摘要')) {
      if (overrides.aggMode === 'throw') throw new Error('汇总失败')
      return { text: `阶段汇总 from ${opts.agent.id}`, sessionId: '', toolCalls: [] }
    }
    if (p.includes('你是阶段矫正 Agent')) {
      if (opts.sessionId) return { text: `续接会话回复 ${opts.sessionId}`, sessionId: opts.sessionId, toolCalls: [] }
      return { text: '已按你的要求修改产出文件', sessionId: 'sess-corr-1', toolCalls: [] }
    }
    // 槽位执行（规划直发或降级直发）
    mkdirSync(opts.cwd, { recursive: true })
    writeFileSync(join(opts.cwd, `out-${opts.agent.id}.md`), 'x'.repeat(16))
    return {
      text: `槽位输出 by ${opts.agent.id}`,
      sessionId: `sess-${opts.agent.id}`,
      toolCalls: [{ id: 't1', name: 'write_file', input: '{"path":"out"}', status: 'done' }],
    }
  }
  return { invokeAgent, calls }
}

async function waitSettled(engine, runId) {
  for (let i = 0; i < 500; i++) {
    const task = engine.tasks.get(runId)
    if (task) { await task; continue }
    const run = engine.findRun(runId)
    if (!run || run.status !== 'running') return run
    await sleep(5)
  }
  throw new Error('等待运行结束超时')
}

async function waitCorrection(engine, runId, idx) {
  const key = `${runId}:corr:${idx}`
  for (let i = 0; i < 500; i++) {
    const task = engine.tasks.get(key)
    if (task) { await task; return }
    const run = engine.findRun(runId)
    if (run?.stages[idx]?.correction.status !== 'busy') return
    await sleep(5)
  }
  throw new Error('等待矫正对话超时')
}

const START = workspace => ({
  templateId: 'tpl-sample',
  requirement: '实现一个简单的待办事项接口',
  targetWorkspace: workspace,
})

test('首次启动默认空白初始状态：不预置任何业务模版或 Agent', () => {
  const fake = makeFake()
  const { store } = setup(fake, seedState)
  assert.deepEqual(store.state.agents, [])
  assert.deepEqual(store.state.templates, [])
  assert.deepEqual(store.state.runs, [])
  assert.equal(store.state.sharedContext.agentsMd, '')
  assert.equal(store.state.sharedContext.defaultOrchestratorAgentId, '')
})

test('完整流程：4 个阶段逐段等待确认并以最终交付总结完成', async () => {
  const fake = makeFake()
  const { engine, workspace, store } = setup(fake)
  const run = engine.startRun(START(workspace))
  assert.equal(run.status, 'running')
  assert.equal(run.title, '四阶段测试工作流 · 实现一个简单的待办事项接口')

  await waitSettled(engine, run.id)
  assert.equal(run.status, 'awaiting_confirmation')
  assert.equal(run.stages[0].status, 'awaiting_confirmation')
  assert.equal(run.stages[0].slots[0].status, 'completed')
  assert.equal(run.stages[0].dispatchPlan, '测试调度规划')
  assert.equal(run.stages[0].slots[0].dispatchPrompt, '执行槽位 sl-plan 的任务')
  assert.equal(run.stages[0].artifacts.length, 1)
  assert.equal(run.stages[0].artifacts[0].path, 'out-agent-planner.md')
  assert.equal(run.stages[1].status, 'pending')

  // 确认第 1 阶段 → 进入并行「并行执行」阶段
  engine.confirmRun(run.id, '方案没问题')
  assert.equal(run.status, 'running')
  assert.equal(run.currentStageIndex, 1)
  await waitSettled(engine, run.id)
  assert.equal(run.status, 'awaiting_confirmation')
  assert.equal(run.stages[0].status, 'completed')
  assert.equal(run.stages[0].acceptanceNote, '方案没问题')
  const execStage = run.stages[1]
  assert.equal(execStage.parallel, true)
  assert.equal(execStage.status, 'awaiting_confirmation')
  assert.equal(execStage.slots.every(s => s.status === 'completed'), true)
  assert.equal(execStage.artifacts.length, 2)
  assert.equal(execStage.summary, '阶段汇总 from agent-orchestrator')

  engine.confirmRun(run.id)
  await waitSettled(engine, run.id)
  assert.equal(run.currentStageIndex, 2)
  assert.equal(run.stages[2].status, 'awaiting_confirmation')

  engine.confirmRun(run.id)
  await waitSettled(engine, run.id)
  assert.equal(run.currentStageIndex, 3)

  engine.confirmRun(run.id)
  assert.equal(run.status, 'completed')
  // 最后阶段是单槽位阶段：阶段汇总直接取槽位输出
  assert.equal(run.finalSummary, '槽位输出 by agent-verifier')
  assert.ok(run.logs.some(l => l.message.includes('工作流已完成')))
  assert.ok(store.state.runs.length === 1)
})

test('调度规划失败 / 无法解析时降级为按槽位职责直发', async () => {
  for (const planMode of ['bad-json', 'throw']) {
    const fake = makeFake({ planMode })
    const { engine, workspace } = setup(fake)
    const run = engine.startRun(START(workspace))
    await waitSettled(engine, run.id)
    assert.equal(run.status, 'awaiting_confirmation', planMode)
    assert.match(run.stages[0].dispatchPlan, /已降级/)
    const prompt = run.stages[0].slots[0].dispatchPrompt
    assert.match(prompt, /【你的分工】方案撰写/)
    assert.match(prompt, /实现一个简单的待办事项接口/)
    assert.ok(run.logs.some(l => l.level === 'warn' && l.message.includes('降级')))
  }
})

test('槽位失败 → 阶段与运行 failed，可重跑恢复；阶段汇总失败用槽位拼接兜底', async () => {
  let failSlot = true
  const fake = makeFake({ fail: (opts) => (failSlot && opts.prompt.includes('执行槽位 sl-plan')) ? '模型 401' : undefined })
  const { engine, workspace } = setup(fake)
  const run = engine.startRun(START(workspace))
  await waitSettled(engine, run.id)
  assert.equal(run.status, 'failed')
  assert.equal(run.stages[0].status, 'failed')
  assert.equal(run.stages[0].slots[0].status, 'failed')
  assert.match(run.stages[0].slots[0].error, /模型 401/)
  assert.match(run.error, /阶段「方案设计」执行失败/)
  // 失败状态下矫正对话不可用
  assert.throws(() => engine.correctionSend(run.id, 0, 'hi'), UserError)
  // 重跑
  failSlot = false
  engine.rerunFromStage(run.id, 0)
  await waitSettled(engine, run.id)
  assert.equal(run.status, 'awaiting_confirmation')
  assert.equal(run.stages[0].slots[0].status, 'completed')
  assert.equal(run.error, '')
})

test('阶段汇总失败时使用槽位输出拼接兜底', async () => {
  const fake = makeFake({ aggMode: 'throw' })
  const { engine, workspace } = setup(fake)
  const run = engine.startRun(START(workspace))
  await waitSettled(engine, run.id)
  engine.confirmRun(run.id)
  await waitSettled(engine, run.id)
  const execStage = run.stages[1]
  assert.equal(execStage.status, 'awaiting_confirmation')
  assert.match(execStage.summary, /【子任务 A】/)
  assert.match(execStage.summary, /【子任务 B】/)
  assert.ok(run.logs.some(l => l.level === 'warn' && l.message.includes('兜底')))
})

test('阶段矫正对话：忙碌时拒绝确认与新消息；完成后刷新产出清单并支持会话续接', async () => {
  const fake = makeFake()
  const { engine, workspace } = setup(fake)
  const run = engine.startRun(START(workspace))
  await waitSettled(engine, run.id)
  const stage = run.stages[0]

  assert.throws(() => engine.correctionSend(run.id, 1, 'pending 阶段不能对话'), UserError)

  engine.correctionSend(run.id, 0, '帮我把产出的文档改短一点')
  assert.equal(stage.correction.status, 'busy')
  assert.throws(() => engine.correctionSend(run.id, 0, '第二条'), UserError)
  assert.throws(() => engine.confirmRun(run.id), UserError)
  await waitCorrection(engine, run.id, 0)
  assert.equal(stage.correction.status, 'idle')
  assert.equal(stage.correction.messages.length, 2)
  assert.equal(stage.correction.messages[0].role, 'user')
  assert.equal(stage.correction.messages[1].role, 'assistant')
  assert.match(stage.correction.messages[1].text, /已按你的要求修改产出文件/)
  assert.equal(stage.correction.sessionId, 'sess-corr-1')

  engine.correctionSend(run.id, 0, '再改一次')
  await waitCorrection(engine, run.id, 0)
  assert.equal(stage.correction.messages.length, 4)
  assert.match(stage.correction.messages[3].text, /续接会话回复 sess-corr-1/)

  // 确认后回收矫正会话（sessionId 清空、对话保留）
  engine.confirmRun(run.id)
  assert.equal(stage.correction.sessionId, '')
  assert.equal(stage.correction.messages.length, 4)
  await waitSettled(engine, run.id)
  assert.equal(run.currentStageIndex, 1)
})

test('中止、重跑规则与“原模版不存在”保护', async () => {
  const fake = makeFake({ delay: 30 })
  const { engine, workspace, store } = setup(fake)
  const run = engine.startRun(START(workspace))

  // 运行中禁止重跑
  assert.throws(() => engine.rerunFromStage(run.id, 0), UserError)
  engine.abortRun(run.id)
  assert.equal(run.status, 'cancelled')
  assert.equal(run.error, '用户手动中止工作流')
  await sleep(60)
  // 被中止的异步任务不得覆盖 cancelled 状态
  assert.equal(run.status, 'cancelled')
  // 取消后仍可通过重跑恢复
  engine.rerunFromStage(run.id, 0)
  await waitSettled(engine, run.id)
  assert.equal(run.status, 'awaiting_confirmation')

  // 待确认状态下不能回溯到更早阶段
  engine.confirmRun(run.id)
  await waitSettled(engine, run.id)
  assert.equal(run.currentStageIndex, 1)
  assert.equal(run.status, 'awaiting_confirmation')
  assert.throws(() => engine.rerunFromStage(run.id, 0), /只能从当前待确认阶段/)

  // 当前待确认阶段可以重跑
  engine.rerunFromStage(run.id, 1)
  await waitSettled(engine, run.id)
  assert.equal(run.status, 'awaiting_confirmation')
  assert.equal(run.stages[1].status, 'awaiting_confirmation')

  // 模版被删除后无法重跑
  store.state.templates = []
  assert.throws(() => engine.rerunFromStage(run.id, 1), /原模版已不存在/)
})

test('从已完成运行的中间阶段重跑会重置后续阶段', async () => {
  const fake = makeFake()
  const { engine, workspace } = setup(fake)
  const run = engine.startRun(START(workspace))
  await waitSettled(engine, run.id)
  engine.confirmRun(run.id); await waitSettled(engine, run.id)
  engine.confirmRun(run.id); await waitSettled(engine, run.id)
  engine.confirmRun(run.id); await waitSettled(engine, run.id)
  engine.confirmRun(run.id)
  assert.equal(run.status, 'completed')

  engine.rerunFromStage(run.id, 1)
  assert.equal(run.status, 'running')
  assert.equal(run.currentStageIndex, 1)
  assert.equal(run.stages[0].status, 'completed')
  await waitSettled(engine, run.id)
  assert.equal(run.status, 'awaiting_confirmation')
  assert.equal(run.stages[1].status, 'awaiting_confirmation')
  assert.equal(run.stages[2].status, 'pending')
  assert.equal(run.stages[3].status, 'pending')
  assert.equal(run.finalSummary, '')
})

test('调整运行内 Agent 配置：换绑已有 Agent、覆盖模型与上下文，重跑使用新快照', async () => {
  const fake = makeFake()
  const { engine, workspace, store } = setup(fake)
  const run = engine.startRun(START(workspace))
  await waitSettled(engine, run.id)
  assert.equal(run.status, 'awaiting_confirmation')

  const libPlanner = store.state.agents.find(a => a.id === 'agent-planner')
  engine.updateRunAgents(run.id, {
    orchestrator: {
      agentId: 'agent-planner',
      snapshot: { provider: 'alt-provider', model: 'alt-model', instructions: '只做调度', reasoningEffort: 'high', inheritContext: false },
    },
    slots: [{ stageIndex: 0, slotId: 'sl-plan', agentId: 'agent-reviewer', snapshot: { model: 'alt-model' } }],
  })
  assert.equal(run.orchestratorAgentId, 'agent-planner')
  assert.equal(run.orchestratorAgentName, '规划 Agent')
  assert.equal(run.orchestratorSnapshot.provider, 'alt-provider')
  assert.equal(run.orchestratorSnapshot.model, 'alt-model')
  assert.equal(run.orchestratorSnapshot.instructions, '只做调度')
  assert.equal(run.orchestratorSnapshot.reasoningEffort, 'high')
  assert.equal(run.orchestratorSnapshot.inheritContext, false)
  // 未覆盖的字段沿用 Agent 库配置；Agent 库与模版本身不被修改
  assert.equal(run.orchestratorSnapshot.role, libPlanner.role)
  assert.equal(libPlanner.model, 'mock-model-v1')
  assert.equal(run.stages[0].slots[0].agentId, 'agent-reviewer')
  assert.equal(run.stages[0].slots[0].agentName, '审查 Agent')
  assert.equal(run.stages[0].slots[0].agentSnapshot.model, 'alt-model')
  assert.ok(run.logs.some(l => l.message.includes('已调整本次运行的 Agent 配置')))

  // 重跑后规划与槽位调用都使用新快照
  fake.calls.length = 0
  engine.rerunFromStage(run.id, 0)
  await waitSettled(engine, run.id)
  assert.equal(fake.calls[0].agent, 'agent-planner')
  assert.equal(fake.calls[0].model, 'alt-model')
  assert.equal(fake.calls[0].instructions, '只做调度')
  assert.equal(fake.calls[1].agent, 'agent-reviewer')
  assert.equal(fake.calls[1].model, 'alt-model')

  // 校验错误
  assert.throws(() => engine.updateRunAgents(run.id, {}), /没有可更新的 Agent 配置/)
  assert.throws(() => engine.updateRunAgents(run.id, { orchestrator: { agentId: 'nope' } }), /要换绑的 Agent 不存在/)
  assert.throws(() => engine.updateRunAgents(run.id, { slots: [{ stageIndex: 99, slotId: 'x' }] }), /阶段不存在/)
  assert.throws(() => engine.updateRunAgents(run.id, { slots: [{ stageIndex: 0, slotId: 'nope' }] }), /不存在槽位/)
  assert.throws(() => engine.updateRunAgents('run-nope', { orchestrator: {} }), /运行记录不存在/)
})

test('重启恢复：running → cancelled，awaiting_confirmation 保持，矫正 busy → idle', () => {
  const fake = makeFake()
  const { engine, workspace, store, dataDir } = setup(fake)
  const started = engine.startRun(START(workspace))
  const running = structuredClone(started)
  running.id = 'run-running-1'
  running.status = 'running'
  running.stages[0].status = 'running'
  running.stages[0].slots[0].status = 'running'
  const awaiting = structuredClone(started)
  awaiting.id = 'run-await-1'
  awaiting.status = 'awaiting_confirmation'
  awaiting.stages[0].status = 'awaiting_confirmation'
  awaiting.stages[0].correction.status = 'busy'
  store.state.runs.push(running, awaiting)
  store.saveNow()

  const store2 = new StateStore(dataDir)
  store2.load(seedState)
  const engine2 = new Engine({ store: store2, invokeAgent: fake.invokeAgent, dataDir })
  engine2.recoverOnLoad()
  const r1 = engine2.findRun('run-running-1')
  const r2 = engine2.findRun('run-await-1')
  assert.equal(r1.status, 'cancelled')
  assert.equal(r1.stages[0].status, 'cancelled')
  assert.equal(r1.stages[0].slots[0].status, 'cancelled')
  assert.match(r1.error, /重启/)
  assert.equal(r2.status, 'awaiting_confirmation')
  assert.equal(r2.stages[0].correction.status, 'idle')
})

test('执行记录上限 100 条；summary 计数正确', async () => {
  const fake = makeFake()
  const { engine, workspace, store } = setup(fake)
  store.state.runs = Array.from({ length: 100 }, (_, i) => ({
    id: `run-old-${i}`, title: `旧运行 ${i}`, status: 'completed', currentStageIndex: 0,
    stages: [{ name: 'S', status: 'completed', slots: [] }], logs: [], requirement: '', createdAt: '',
  }))
  const run = engine.startRun(START(workspace))
  assert.equal(store.state.runs.length, 100)
  assert.equal(store.state.runs[0].id, run.id)
  await waitSettled(engine, run.id)
  const summary = engine.summary()
  assert.equal(summary.counts.awaiting, 1)
  assert.equal(summary.counts.running, 0)
  assert.equal(summary.counts.history, 99)
  assert.equal(summary.latestRun.id, run.id)
  assert.equal(summary.latestRun.currentStageName, '方案设计')
})

test('校验：缺少模版/需求/工作区/绑定 Agent 时报错', () => {
  const fake = makeFake()
  const { engine, workspace } = setup(fake)
  assert.throws(() => engine.startRun({ templateId: 'nope', requirement: 'x', targetWorkspace: workspace }), /模版不存在/)
  assert.throws(() => engine.startRun({ templateId: 'tpl-sample', requirement: '', targetWorkspace: workspace }), /需求/)
  assert.throws(() => engine.startRun({ templateId: 'tpl-sample', requirement: 'x', targetWorkspace: 'relative/path' }), /绝对路径/)
  assert.throws(() => engine.startRun({ templateId: 'tpl-sample', requirement: 'x', targetWorkspace: '/no/such/dir/xyz' }), /不存在/)
  engine.state.agents = engine.state.agents.filter(a => a.id !== 'agent-worker-a')
  assert.throws(() => engine.startRun(START(workspace)), /绑定的 Agent 不存在/)
})

test('parsePlannerOutput 容忍代码块与包裹文字', () => {
  const ok = parsePlannerOutput('好的：\n```json\n{"plan":"p","tasks":[{"slotId":"a","prompt":"do"}]}\n```')
  assert.equal(ok.plan, 'p')
  assert.equal(ok.tasks.length, 1)
  assert.equal(parsePlannerOutput('no json'), null)
  assert.equal(parsePlannerOutput('{"plan":"p","tasks":[]}'), null)
  assert.deepEqual(parsePlannerOutput('{"tasks":[{"slotId":"a","prompt":"x"}]}').plan, '')
})

test('buildSystemPrompt 合并公共上下文与专属指令', () => {
  const shared = { agentsMd: '公共规范' }
  const agent = { inheritContext: true, instructions: '专属指令', skills: ['agents:x'] }
  const sys = buildSystemPrompt(agent, shared)
  assert.match(sys, /公共规范/)
  assert.match(sys, /专属指令/)
  assert.match(sys, /agents:x/)
  assert.equal(buildSystemPrompt({ ...agent, inheritContext: false }, shared).includes('公共规范'), false)
})

test('scanArtifacts 列出相对路径并跳过 .git', () => {
  const dir = mkdtempSync(join(tmpdir(), 'wfo-scan-'))
  mkdirSync(join(dir, 'sub'))
  writeFileSync(join(dir, 'a.md'), 'hello')
  writeFileSync(join(dir, 'sub', 'b.md'), 'world!')
  const files = scanArtifacts(dir)
  assert.deepEqual(files.map(f => f.path).sort(), ['a.md', 'sub/b.md'])
  assert.equal(files.find(f => f.path === 'sub/b.md').size, 6)
})
