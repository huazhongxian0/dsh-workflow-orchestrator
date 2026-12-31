// 宿主 HTTP API：统一挂在 /dsh-workflow-orchestrator/api 前缀下，供 Web Client 半调用。
// 传输入出均为 JSON；业务校验错误用 UserError（4xx），其余错误 500。
import { existsSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { UserError } from './engine.js'
import { normalizeMcp } from './store.js'

const BASE = '/dsh-workflow-orchestrator/api'
const nowIso = () => new Date().toISOString()
const newId = prefix => `${prefix}-${randomUUID().slice(0, 8)}`

/**
 * 注册 API 路由，返回注销函数。
 * @param {any} ctx Cordis 上下文
 * @param {{ store: any, engine: import('./engine.js').Engine, harness: any, dataDir: string, dshHome: string }} deps
 */
export function registerApi(ctx, deps) {
  const { store, engine, harness } = deps

  const handler = async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost')
      let sub = url.pathname.startsWith(BASE) ? url.pathname.slice(BASE.length) : url.pathname
      if (sub.length > 1 && sub.endsWith('/')) sub = sub.slice(0, -1)
      const method = req.method || 'GET'
      await route({ req, res, method, sub })
    } catch (err) {
      const status = err instanceof UserError ? (err.status || 400) : 500
      if (status >= 500) console.error('[workflow-orchestrator] API 错误:', err)
      sendJson(res, status, { ok: false, error: String(err?.message || err) })
    }
  }

  async function route({ req, res, method, sub }) {
    // ── 元信息 ──
    if (method === 'GET' && sub === '/meta') {
      const [harnesses, models] = await Promise.all([
        harness.getHarnesses(false),
        harness.listModelCatalog(ctx.get('llm')),
      ])
      sendJson(res, 200, {
        harnesses,
        models,
        skills: harness.scanSkills(),
        workspaces: harness.listWorkspaces(),
        counts: engine.summary().counts,
        dataDir: deps.dataDir,
        dshHome: deps.dshHome,
      })
      return
    }
    if (method === 'POST' && sub === '/probe') {
      sendJson(res, 200, { harnesses: await harness.probeHarnesses() })
      return
    }
    if (method === 'GET' && sub === '/summary') {
      sendJson(res, 200, engine.summary())
      return
    }

    // ── Agent 角色库 ──
    if (method === 'GET' && sub === '/agents') {
      sendJson(res, 200, { agents: store.state.agents })
      return
    }
    if (method === 'POST' && sub === '/agents') {
      const body = await readJsonBody(req)
      const agent = pickAgentInput(body, null)
      store.state.agents.push(agent)
      store.saveNow()
      sendJson(res, 200, { agent })
      return
    }
    {
      const m = /^\/agents\/([^/]+)$/.exec(sub)
      if (m) {
        const id = decodeURIComponent(m[1])
        const agent = store.state.agents.find(a => a.id === id)
        if (method === 'PUT') {
          if (!agent) throw new UserError('Agent 不存在', 404)
          const body = await readJsonBody(req)
          const next = pickAgentInput(body, agent)
          Object.assign(agent, next)
          store.saveNow()
          sendJson(res, 200, { agent })
          return
        }
        if (method === 'DELETE') {
          if (!agent) throw new UserError('Agent 不存在', 404)
          const idx = store.state.agents.indexOf(agent)
          store.state.agents.splice(idx, 1)
          store.saveNow()
          sendJson(res, 200, { ok: true })
          return
        }
      }
    }
    {
      const m = /^\/agents\/([^/]+)\/test$/.exec(sub)
      if (m && method === 'POST') {
        const agent = store.state.agents.find(a => a.id === decodeURIComponent(m[1]))
        if (!agent) throw new UserError('Agent 不存在', 404)
        const body = await readJsonBody(req)
        const prompt = String(body.prompt || '').trim()
        if (!prompt) throw new UserError('请输入测试 Prompt')
        const cwd = String(body.cwd || '').trim() || harness.listWorkspaces()[0]?.path || harness.home
        if (!existsSync(cwd)) throw new UserError('测试工作目录不存在')
        const result = await engine.testAgent(agent, prompt, cwd)
        sendJson(res, 200, result)
        return
      }
    }

    // ── 公共共享上下文 ──
    if (method === 'GET' && sub === '/shared-context') {
      sendJson(res, 200, { sharedContext: store.state.sharedContext })
      return
    }
    if (method === 'PUT' && sub === '/shared-context') {
      const body = await readJsonBody(req)
      const sc = store.state.sharedContext
      if (typeof body.agentsMd === 'string') sc.agentsMd = body.agentsMd
      if (Array.isArray(body.skills)) sc.skills = [...new Set(body.skills.map(String))]
      if (Array.isArray(body.mcpServers)) sc.mcpServers = body.mcpServers.map(normalizeMcp)
      if (typeof body.defaultOrchestratorAgentId === 'string') sc.defaultOrchestratorAgentId = body.defaultOrchestratorAgentId
      sc.updatedAt = nowIso()
      store.saveNow()
      sendJson(res, 200, { sharedContext: sc })
      return
    }

    // ── Workflow 模版 ──
    if (method === 'GET' && sub === '/templates') {
      sendJson(res, 200, { templates: store.state.templates })
      return
    }
    if (method === 'POST' && sub === '/templates') {
      const body = await readJsonBody(req)
      const input = Array.isArray(body.stages) && body.stages.length ? body : buildSkeletonTemplate(store.state.agents)
      const template = pickTemplateInput(input, null)
      store.state.templates.push(template)
      store.saveNow()
      sendJson(res, 200, { template })
      return
    }
    {
      const m = /^\/templates\/([^/]+)$/.exec(sub)
      if (m) {
        const id = decodeURIComponent(m[1])
        const template = store.state.templates.find(t => t.id === id)
        if (method === 'PUT') {
          if (!template) throw new UserError('Workflow 模版不存在', 404)
          const body = await readJsonBody(req)
          const next = pickTemplateInput(body, template)
          Object.assign(template, next)
          store.saveNow()
          sendJson(res, 200, { template })
          return
        }
        if (method === 'DELETE') {
          if (!template) throw new UserError('Workflow 模版不存在', 404)
          store.state.templates.splice(store.state.templates.indexOf(template), 1)
          store.saveNow()
          sendJson(res, 200, { ok: true })
          return
        }
        if (method === 'GET') {
          if (!template) throw new UserError('Workflow 模版不存在', 404)
          sendJson(res, 200, { template })
          return
        }
      }
    }
    {
      const m = /^\/templates\/([^/]+)\/duplicate$/.exec(sub)
      if (m && method === 'POST') {
        const template = store.state.templates.find(t => t.id === decodeURIComponent(m[1]))
        if (!template) throw new UserError('Workflow 模版不存在', 404)
        const copy = structuredClone(template)
        copy.id = newId('tpl')
        copy.name = `${template.name}（副本）`
        copy.createdAt = nowIso()
        copy.updatedAt = nowIso()
        for (const st of copy.stages) {
          st.id = newId('st')
          for (const sl of st.slots) sl.id = newId('sl')
        }
        store.state.templates.push(copy)
        store.saveNow()
        sendJson(res, 200, { template: copy })
        return
      }
    }

    // ── 运行 ──
    if (method === 'GET' && sub === '/runs') {
      sendJson(res, 200, { runs: engine.runsSummary() })
      return
    }
    if (method === 'POST' && sub === '/runs') {
      const body = await readJsonBody(req)
      const run = engine.startRun(body)
      sendJson(res, 200, { ok: true, runId: run.id })
      return
    }
    {
      const m = /^\/runs\/([^/]+)$/.exec(sub)
      if (m) {
        const id = decodeURIComponent(m[1])
        if (method === 'GET') {
          const run = engine.requireRun(id)
          sendJson(res, 200, { run, templateExists: !!engine.findTemplate(run.templateId) })
          return
        }
        if (method === 'DELETE') {
          engine.deleteRun(id)
          sendJson(res, 200, { ok: true })
          return
        }
      }
    }
    {
      const m = /^\/runs\/([^/]+)\/(confirm|abort|rerun)$/.exec(sub)
      if (m && method === 'POST') {
        const id = decodeURIComponent(m[1])
        const action = m[2]
        const body = await readJsonBody(req)
        if (action === 'confirm') {
          engine.confirmRun(id, body.note)
          sendJson(res, 200, { ok: true })
          return
        }
        if (action === 'abort') {
          engine.abortRun(id)
          sendJson(res, 200, { ok: true })
          return
        }
        if (action === 'rerun') {
          engine.rerunFromStage(id, body.stageIndex)
          sendJson(res, 200, { ok: true })
          return
        }
      }
    }
    {
      const m = /^\/runs\/([^/]+)\/agents$/.exec(sub)
      if (m && method === 'PUT') {
        const id = decodeURIComponent(m[1])
        const body = await readJsonBody(req)
        const run = engine.updateRunAgents(id, body)
        sendJson(res, 200, { ok: true, run })
        return
      }
    }
    {
      const m = /^\/runs\/([^/]+)\/stages\/(\d+)\/messages$/.exec(sub)
      if (m) {
        const id = decodeURIComponent(m[1])
        const idx = Number(m[2])
        if (method === 'GET') {
          const run = engine.requireRun(id)
          const stage = run.stages[idx]
          if (!stage) throw new UserError('阶段不存在', 404)
          sendJson(res, 200, { messages: stage.correction.messages, status: stage.correction.status, error: stage.correction.error })
          return
        }
        if (method === 'POST') {
          const body = await readJsonBody(req)
          const result = engine.correctionSend(id, idx, body.text)
          sendJson(res, 200, result)
          return
        }
      }
    }

    throw new UserError(`未知的 API：${method} ${sub}`, 404)
  }

  const dispose = ctx.webServer.register({ kind: 'prefix', path: BASE, handler })
  return typeof dispose === 'function' ? dispose : () => { /* 宿主未返回 disposer 时无操作 */ }
}

// ── 请求体与校验 ────────────────────────────────────────────────────────────

async function readJsonBody(req, limit = 4 * 1024 * 1024) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new UserError('请求体过大', 413)
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (!text) return {}
  try {
    const parsed = JSON.parse(text)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    throw new UserError('请求体不是合法 JSON')
  }
}

function sendJson(res, status, payload) {
  if (res.headersSent || res.writableEnded) return
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

const HARNESSES = new Set(['dsh', 'claude-code', 'codex', 'antigravity', 'opencode', 'custom'])

function pickAgentInput(body, existing) {
  const src = { ...(existing || {}), ...(body || {}) }
  const name = String(src.name ?? '').trim()
  if (!name) throw new UserError('Agent 名称不能为空')
  const cli = src.cli && typeof src.cli === 'object' ? src.cli : {}
  const harness = HARNESSES.has(src.harness) ? src.harness : 'dsh'
  return {
    id: existing?.id || newId('agent'),
    name,
    role: String(src.role ?? '').trim(),
    description: String(src.description ?? ''),
    color: String(src.color || '#6366f1'),
    harness,
    provider: String(src.provider ?? '').trim(),
    model: String(src.model ?? '').trim(),
    reasoningEffort: String(src.reasoningEffort ?? '').trim(),
    executionMode: src.executionMode === 'agent' ? 'agent' : 'direct',
    inheritContext: src.inheritContext !== false,
    instructions: String(src.instructions ?? ''),
    skills: Array.isArray(src.skills) ? [...new Set(src.skills.map(String))] : [],
    mcpServers: Array.isArray(src.mcpServers) ? src.mcpServers.map(normalizeMcp) : [],
    cli: {
      skipPermissions: cli.skipPermissions === true,
      timeoutSec: Math.max(0, Math.min(86400, Math.floor(Number(cli.timeoutSec) || 0))),
      extraArgs: String(cli.extraArgs ?? ''),
      customCommand: String(cli.customCommand ?? ''),
      isolatedConfigDir: cli.isolatedConfigDir === true,
    },
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  }
}

function pickTemplateInput(body, existing) {
  const src = { ...(existing || {}), ...(body || {}) }
  const name = String(src.name ?? '').trim()
  if (!name) throw new UserError('模版名称不能为空')
  const stagesIn = Array.isArray(src.stages) ? src.stages : (existing?.stages || [])
  const stages = stagesIn.map((st, i) => ({
    id: st?.id || newId('st'),
    name: String(st?.name ?? '').trim() || `阶段 ${i + 1}`,
    purpose: String(st?.purpose ?? ''),
    outputContract: String(st?.outputContract ?? ''),
    parallel: st?.parallel === true,
    position: {
      x: Number.isFinite(Number(st?.position?.x)) ? Number(st.position.x) : 40,
      y: Number.isFinite(Number(st?.position?.y)) ? Number(st.position.y) : 100,
    },
    slots: (Array.isArray(st?.slots) ? st.slots : []).map((sl, j) => ({
      id: sl?.id || newId('sl'),
      name: String(sl?.name ?? '').trim() || `槽位 ${j + 1}`,
      agentId: String(sl?.agentId ?? ''),
      responsibility: String(sl?.responsibility ?? ''),
    })),
  }))
  return {
    id: existing?.id || newId('tpl'),
    name,
    description: String(src.description ?? ''),
    tags: normalizeTags(src.tags),
    orchestratorAgentId: String(src.orchestratorAgentId ?? ''),
    orchestratorInstructions: String(src.orchestratorInstructions ?? ''),
    stages,
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  }
}

function normalizeTags(value) {
  const raw = Array.isArray(value) ? value : String(value ?? '').split(/[,，]/)
  return [...new Set(raw.map(t => String(t).trim()).filter(Boolean))]
}

/** 新增模版时的默认两阶段骨架：技术文档（1 槽位）+ 开发（2 槽位并行）。 */
function buildSkeletonTemplate(agents) {
  const byId = id => agents.find(a => a.id === id)?.id || ''
  const byRole = word => agents.find(a => String(a.role || '').toLowerCase().includes(word))?.id || ''
  return {
    name: '未命名模版',
    description: '',
    tags: [],
    orchestratorAgentId: '',
    orchestratorInstructions: '',
    stages: [
      {
        name: '技术文档',
        purpose: '梳理业务需求、分析代码现状并输出完整技术方案与前后端接口契约',
        outputContract: 'Markdown 技术方案：包含模块设计、接口 Schema、前后端任务拆分清单',
        parallel: false,
        position: { x: 40, y: 100 },
        slots: [
          { name: '架构设计', agentId: byId('agent-tech-doc') || byRole('架构'), responsibility: '输出技术方案、数据结构与前后端任务拆分' },
        ],
      },
      {
        name: '开发',
        purpose: '根据技术方案并行完成前端与后端功能实现',
        outputContract: '前端改动清单与后端改动清单，各自说明实现细节与自测结果',
        parallel: true,
        position: { x: 320, y: 100 },
        slots: [
          { name: '前端开发', agentId: byId('agent-fe-dev') || byRole('前端'), responsibility: '负责页面 UI、状态交互与接口调用封装' },
          { name: '后端开发', agentId: byId('agent-be-dev') || byRole('后端'), responsibility: '负责接口实现、参数校验与服务层逻辑' },
        ],
      },
    ],
  }
}
