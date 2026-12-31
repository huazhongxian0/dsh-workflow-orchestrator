import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { StateStore } from '../lib/store.js'
import { seedState } from '../lib/seed.js'
import { Engine } from '../lib/engine.js'
import { registerApi } from '../lib/api.js'
import { fixtureState } from './fixtures.mjs'

const sleep = ms => new Promise(r => setTimeout(r, ms))
const BASE = '/dsh-workflow-orchestrator/api'

function setup(stateFactory = fixtureState) {
  const dataDir = mkdtempSync(join(tmpdir(), 'wfo-api-'))
  const workspace = mkdtempSync(join(tmpdir(), 'wfo-api-ws-'))
  const store = new StateStore(dataDir)
  store.load(stateFactory)
  const invokeAgent = async (opts) => {
    await sleep(2)
    const p = opts.prompt
    if (p.includes('【输出格式要求】')) {
      const ids = [...p.matchAll(/slotId=([^\s|]+)/g)].map(m => m[1])
      return { text: JSON.stringify({ plan: 'api 规划', tasks: ids.map(id => ({ slotId: id, prompt: `做 ${id}` })) }), sessionId: '', toolCalls: [] }
    }
    if (p.includes('请输出结构化的阶段摘要')) return { text: 'api 阶段汇总', sessionId: '', toolCalls: [] }
    if (p.includes('你是阶段矫正 Agent')) return { text: '已修改', sessionId: 'sess-1', toolCalls: [] }
    return { text: '槽位完成', sessionId: 'sess-slot', toolCalls: [] }
  }
  const engine = new Engine({ store, invokeAgent, dataDir })
  const harness = {
    getHarnesses: async () => [{ id: 'dsh', name: 'DeepSeek Harness', available: true, version: '0.2.3' }],
    probeHarnesses: async () => [{ id: 'dsh', name: 'DeepSeek Harness', available: true, version: '0.2.3' }],
    listModelCatalog: async () => ({ providers: [{ id: 'mock-provider', name: 'MockProvider', models: [{ id: 'mock-model-v1', name: 'mock-model-v1' }] }] }),
    scanSkills: () => [{ id: 'agents:x', source: 'agents', name: 'x', description: '', path: '/tmp/x' }],
    listWorkspaces: () => [{ path: workspace, title: 'ws', updatedAt: '' }],
    home: workspace,
  }
  const routes = []
  const ctx = {
    webServer: { register(route) { routes.push(route); return () => {} } },
    get: () => undefined,
  }
  registerApi(ctx, { store, engine, harness, dataDir, dshHome: join(dataDir, 'dsh') })
  assert.equal(routes.length, 1)
  assert.equal(routes[0].kind, 'prefix')
  assert.equal(routes[0].path, BASE)

  async function call(method, sub, body) {
    const req = Readable.from(body === undefined ? [] : [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))])
    req.method = method
    req.url = BASE + sub
    let resolveDone
    const done = new Promise(r => { resolveDone = r })
    const res = {
      status: 0, headers: {}, body: '', headersSent: false, writableEnded: false,
      writeHead(status, headers) { this.status = status; this.headers = headers || {} },
      end(payload) { if (payload) this.body += String(payload); this.writableEnded = true; resolveDone() },
    }
    await routes[0].handler(req, res)
    await done
    return { status: res.status, body: res.body ? JSON.parse(res.body) : null }
  }
  return { call, store, engine, workspace }
}

async function waitRun(call, runId) {
  for (let i = 0; i < 300; i++) {
    const { body } = await call('GET', `/runs/${runId}`)
    const status = body.run.status
    if (status !== 'running') return body
    await sleep(10)
  }
  throw new Error('run did not settle')
}

test('首次安装默认空业务数据（无预置模版与 Agent）', async () => {
  const { call } = setup(seedState)
  assert.deepEqual((await call('GET', '/agents')).body.agents, [])
  assert.deepEqual((await call('GET', '/templates')).body.templates, [])
  assert.deepEqual((await call('GET', '/runs')).body.runs, [])
  const sc = (await call('GET', '/shared-context')).body.sharedContext
  assert.equal(sc.agentsMd, '')
  assert.equal(sc.defaultOrchestratorAgentId, '')
})

test('meta / probe / summary', async () => {
  const { call } = setup()
  const meta = await call('GET', '/meta')
  assert.equal(meta.status, 200)
  assert.equal(meta.body.harnesses.length, 1)
  assert.equal(meta.body.models.providers[0].id, 'mock-provider')
  assert.equal(meta.body.skills[0].id, 'agents:x')

  const probe = await call('POST', '/probe')
  assert.equal(probe.status, 200)
  assert.equal(probe.body.harnesses[0].available, true)

  const summary = await call('GET', '/summary')
  assert.deepEqual(summary.body.counts, { running: 0, awaiting: 0, history: 0 })
  assert.equal(summary.body.latestRun, null)
})

test('Agent CRUD 与校验', async () => {
  const { call } = setup(seedState)
  const list = await call('GET', '/agents')
  assert.equal(list.body.agents.length, 0)

  const created = await call('POST', '/agents', { name: '我的 Agent', harness: 'claude-code', model: 'claude-sonnet-4-6' })
  assert.equal(created.status, 200)
  const id = created.body.agent.id
  assert.equal(created.body.agent.harness, 'claude-code')

  const bad = await call('POST', '/agents', { name: '   ' })
  assert.equal(bad.status, 400)
  assert.match(bad.body.error, /名称/)

  const updated = await call('PUT', `/agents/${id}`, { ...created.body.agent, name: '改名了', inheritContext: false })
  assert.equal(updated.body.agent.name, '改名了')
  assert.equal(updated.body.agent.inheritContext, false)

  const del = await call('DELETE', `/agents/${id}`)
  assert.equal(del.status, 200)
  assert.equal((await call('GET', '/agents')).body.agents.length, 0)

  const missing = await call('PUT', '/agents/nope', { name: 'x' })
  assert.equal(missing.status, 404)
})

test('公共共享上下文读写', async () => {
  const { call } = setup(seedState)
  const got = await call('GET', '/shared-context')
  assert.equal(got.body.sharedContext.agentsMd, '')
  assert.equal(got.body.sharedContext.defaultOrchestratorAgentId, '')

  const put = await call('PUT', '/shared-context', {
    agentsMd: '新的公共规范',
    skills: ['agents:a', 'agents:a', 'claude:b'],
    mcpServers: [{ name: 'fs', transport: 'stdio', command: 'npx', args: '-y fs', enabled: true }],
    defaultOrchestratorAgentId: 'agent-planner',
  })
  assert.equal(put.status, 200)
  assert.equal(put.body.sharedContext.agentsMd, '新的公共规范')
  assert.deepEqual(put.body.sharedContext.skills, ['agents:a', 'claude:b'])
  assert.equal(put.body.sharedContext.mcpServers[0].transport, 'stdio')
  assert.equal(put.body.sharedContext.defaultOrchestratorAgentId, 'agent-planner')
})

test('模版 CRUD：新增带默认单阶段空白骨架、复制、删除', async () => {
  const { call } = setup(seedState)
  const created = await call('POST', '/templates')
  assert.equal(created.status, 200)
  const tpl = created.body.template
  assert.equal(tpl.name, '未命名模版')
  assert.equal(tpl.stages.length, 1)
  assert.equal(tpl.stages[0].name, '阶段 1')
  assert.equal(tpl.stages[0].slots.length, 1)
  assert.equal(tpl.stages[0].slots[0].agentId, '')

  const badName = await call('POST', '/templates', { name: '   ' })
  assert.equal(badName.status, 400)

  const updated = await call('PUT', `/templates/${tpl.id}`, { ...tpl, name: '改名的模版', tags: 'a，b, a' })
  assert.equal(updated.body.template.name, '改名的模版')
  assert.deepEqual(updated.body.template.tags, ['a', 'b'])

  const dup = await call('POST', `/templates/${tpl.id}/duplicate`)
  assert.equal(dup.status, 200)
  assert.match(dup.body.template.name, /副本/)
  assert.notEqual(dup.body.template.id, tpl.id)

  const del = await call('DELETE', `/templates/${tpl.id}`)
  assert.equal(del.status, 200)
  assert.equal((await call('GET', '/templates')).body.templates.length, 1)
})

test('运行生命周期 API：发起 → 待确认 → 矫正对话 → 确认 → 完成；错误状态码', async () => {
  const { call, workspace } = setup()
  const noReq = await call('POST', '/runs', { templateId: 'tpl-sample', requirement: '', targetWorkspace: workspace })
  assert.equal(noReq.status, 400)

  const started = await call('POST', '/runs', { templateId: 'tpl-sample', requirement: '做一个登录页', targetWorkspace: workspace })
  assert.equal(started.status, 200)
  const runId = started.body.runId

  let detail = await waitRun(call, runId)
  assert.equal(detail.run.status, 'awaiting_confirmation')
  assert.equal(detail.templateExists, true)

  // 执行记录列表与侧栏摘要
  const runs = await call('GET', '/runs')
  assert.equal(runs.body.runs[0].id, runId)
  const summary = await call('GET', '/summary')
  assert.equal(summary.body.counts.awaiting, 1)

  // 矫正对话
  const msg = await call('POST', `/runs/${runId}/stages/0/messages`, { text: '把文档改短' })
  assert.equal(msg.status, 200)
  for (let i = 0; i < 200; i++) {
    detail = (await call('GET', `/runs/${runId}`)).body
    if (detail.run.stages[0].correction.status === 'idle') break
    await sleep(5)
  }
  assert.equal(detail.run.stages[0].correction.messages.length, 2)

  // 确认下一阶段
  const confirm = await call('POST', `/runs/${runId}/confirm`, { note: 'OK' })
  assert.equal(confirm.status, 200)
  detail = await waitRun(call, runId)
  assert.equal(detail.run.currentStageIndex, 1)
  assert.equal(detail.run.status, 'awaiting_confirmation')
  assert.equal(detail.run.stages[0].acceptanceNote, 'OK')

  // 非法确认（非待确认状态下的其它操作）
  const badRerun = await call('POST', `/runs/${runId}/rerun`, { stageIndex: 0 })
  assert.equal(badRerun.status, 409)

  // 中止
  const abort = await call('POST', `/runs/${runId}/abort`)
  assert.equal(abort.status, 200)
  detail = (await call('GET', `/runs/${runId}`)).body
  assert.equal(detail.run.status, 'cancelled')
  assert.equal(detail.run.stages[1].status, 'cancelled')

  // 已取消后不可对话
  const denied = await call('POST', `/runs/${runId}/stages/1/messages`, { text: 'hi' })
  assert.equal(denied.status, 409)

  // 从阶段 1 重跑恢复
  const rerun = await call('POST', `/runs/${runId}/rerun`, { stageIndex: 1 })
  assert.equal(rerun.status, 200)
  detail = await waitRun(call, runId)
  assert.equal(detail.run.status, 'awaiting_confirmation')

  // 删除记录
  const del = await call('DELETE', `/runs/${runId}`)
  assert.equal(del.status, 200)
  assert.equal((await call('GET', '/runs')).body.runs.length, 0)
  const gone = await call('GET', `/runs/${runId}`)
  assert.equal(gone.status, 404)
})

test('未知路由 404，非法 JSON 400', async () => {
  const { call } = setup()
  const unknown = await call('GET', '/nope')
  assert.equal(unknown.status, 404)
  const bad = await call('POST', '/agents', '{not json')
  assert.equal(bad.status, 400)
  assert.match(bad.body.error, /JSON/)
})

test('调整运行内 Agent 配置 API：PUT /runs/:id/agents', async () => {
  const { call, workspace, store } = setup()
  const started = await call('POST', '/runs', { templateId: 'tpl-sample', requirement: '做一个登录页', targetWorkspace: workspace })
  const runId = started.body.runId
  await waitRun(call, runId)

  const res = await call('PUT', `/runs/${runId}/agents`, {
    orchestrator: { agentId: 'agent-planner', snapshot: { provider: 'alt-provider', model: 'alt-model', instructions: '只做调度' } },
    slots: [{ stageIndex: 0, slotId: 'sl-plan', snapshot: { reasoningEffort: 'low' } }],
  })
  assert.equal(res.status, 200)
  assert.equal(res.body.run.orchestratorAgentId, 'agent-planner')
  assert.equal(res.body.run.orchestratorSnapshot.model, 'alt-model')
  assert.equal(res.body.run.orchestratorSnapshot.instructions, '只做调度')
  const detail = await call('GET', `/runs/${runId}`)
  assert.equal(detail.body.run.stages[0].slots[0].agentId, 'agent-planner')
  assert.equal(detail.body.run.stages[0].slots[0].agentSnapshot.reasoningEffort, 'low')
  // Agent 库未被修改
  assert.equal(store.state.agents.find(a => a.id === 'agent-planner').model, 'mock-model-v1')

  const noChange = await call('PUT', `/runs/${runId}/agents`, {})
  assert.equal(noChange.status, 400)
  const missingAgent = await call('PUT', `/runs/${runId}/agents`, { orchestrator: { agentId: 'nope' } })
  assert.equal(missingAgent.status, 404)
  const badStage = await call('PUT', `/runs/${runId}/agents`, { slots: [{ stageIndex: 9, slotId: 'x' }] })
  assert.equal(badStage.status, 404)
  const missingRun = await call('PUT', '/runs/run-nope/agents', { orchestrator: {} })
  assert.equal(missingRun.status, 404)
})
