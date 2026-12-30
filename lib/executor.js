// Agent 执行器：按 Agent 的「接入 Harness」把一次任务提示交给对应的运行端。
//   dsh 直连推理  → 宿主 ctx.llm.stream（无工具）
//   dsh 完整 Agent → dsh --profile headless --json（带文件/终端/搜索工具，自动免审批）
//   claude-code   → claude -p --output-format stream-json
//   codex         → codex exec --json
//   opencode      → opencode run
//   antigravity   → antigravity -p（未安装时显式报错）
//   custom        → Agent 的「自定义命令/参数模板」经 shell 执行
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { buildSystemPrompt, clip } from './prompts.js'

const DEFAULT_TIMEOUT_SEC = 600

/** 按 Agent 配置算出的执行超时（毫秒）。 */
export function timeoutMsFor(agent) {
  const sec = Number(agent?.cli?.timeoutSec)
  return (Number.isFinite(sec) && sec > 0 ? sec : DEFAULT_TIMEOUT_SEC) * 1000
}

/**
 * @param {{ getLlm: () => any, dataDir: string, dshHome: string }} deps
 */
export function createExecutor({ getLlm, dataDir, dshHome }) {
  /**
   * 执行一个 Agent。
   * @param {{ agent: object, prompt: string, cwd: string, sessionId?: string, signal?: AbortSignal,
   *   sharedContext?: object, timeoutMs?: number,
   *   onLog?: (entry: {level: string, message: string}) => void,
   *   onToolCall?: (call: {id?: string, name: string, input?: string, status?: string}) => void }} opts
   * @returns {Promise<{text: string, sessionId: string, toolCalls: object[]}>}
   */
  async function invokeAgent(opts) {
    const { agent } = opts
    if (!agent) throw new Error('Agent 配置缺失')
    const harness = agent.harness || 'dsh'
    switch (harness) {
      case 'dsh':
        if ((agent.executionMode || 'direct') === 'agent') return runDshAgent(opts)
        return runDshDirect(opts)
      case 'claude-code': return runClaude(opts)
      case 'codex': return runCodex(opts)
      case 'opencode': return runOpenCode(opts)
      case 'antigravity': return runAntigravity(opts)
      case 'custom': return runCustom(opts)
      default: throw new Error(`未知的 Harness：${harness}`)
    }
  }

  // ── dsh 直连推理：通过宿主 LLM 服务（无工具） ─────────────────────────────
  async function runDshDirect({ agent, prompt, signal, sharedContext, onLog }) {
    const llm = getLlm()
    if (!llm || typeof llm.stream !== 'function') throw new Error('DSH LLM 服务不可用')
    if (!agent.provider || !agent.model) throw new Error(`Agent「${agent.name}」未配置 Provider / 模型`)
    const request = {
      provider: agent.provider,
      model: agent.model,
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
    }
    const system = buildSystemPrompt(agent, sharedContext)
    if (system) request.system = system
    if (agent.reasoningEffort) request.reasoningEffort = agent.reasoningEffort
    if (signal) request.signal = signal
    onLog?.({ level: 'info', message: `直连推理：${agent.provider} / ${agent.model}` })

    let text = ''
    const blockTexts = []
    let failure = null
    for await (const chunk of llm.stream(request)) {
      if (!chunk || typeof chunk !== 'object') continue
      if (chunk.type === 'text-delta') {
        text += chunk.text ?? ''
      } else if (chunk.type === 'block-end' && chunk.block?.type === 'text') {
        blockTexts.push(chunk.block.text ?? '')
      } else if (chunk.type === 'finish') {
        const reason = chunk.reason
        if (reason && (reason.kind === 'error' || reason.kind === 'aborted')) {
          failure = reason.failure || { message: reason.kind === 'aborted' ? '模型调用被取消' : '模型调用失败' }
        }
      }
    }
    if (failure) {
      const err = new Error(`${failure.code ? `${failure.code}: ` : ''}${failure.message || '模型调用失败'}`)
      if (failure.code === 'ABORTED') err.name = 'AbortError'
      throw err
    }
    if (!text && blockTexts.length) text = blockTexts.join('')
    return { text: text.trim(), sessionId: '', toolCalls: [] }
  }

  // ── dsh 完整 Agent 模式：dsh --profile headless --json ────────────────────
  async function runDshAgent({ agent, prompt, cwd, sessionId, signal, timeoutMs, onLog, onToolCall }) {
    const overlay = writeHeadlessOverlay(agent.provider, agent.model)
    const args = [
      '--profile', 'headless', '--patch', overlay, '--json',
      '--approval-policy', 'never', '--permission-mode', 'danger-full-access',
    ]
    if (sessionId) args.push('--session-id', sessionId)
    args.push(...splitArgs(agent.cli?.extraArgs))
    const env = { ...process.env }
    if (agent.cli?.isolatedConfigDir) {
      env.DSH_HOME = isolatedHome(agent)
    }
    onLog?.({ level: 'info', message: `完整 Agent 模式：dsh headless（${agent.provider || '默认'}/${agent.model || '默认'}）` })
    const state = newOutputState()
    const limit = timeoutMs || timeoutMsFor(agent)
    try {
      const res = await spawnCapture('dsh', args, {
        cwd, env, input: prompt, signal, timeoutMs: limit,
        onLine: line => parseDshLine(line, state, onLog, onToolCall),
      })
      if (res.timedOut) throw new Error(`执行超时（${Math.round(limit / 1000)} 秒）`)
      if (res.aborted) throw abortError()
      if (state.error) throw new Error(state.error)
      if (state.finalReason && (state.finalReason.kind === 'error' || state.finalReason.kind === 'aborted')) {
        const f = state.finalReason.error || {}
        throw new Error(`${f.code ? `${f.code}: ` : ''}${f.message || 'Agent 执行失败'}`)
      }
      if (!state.final && res.code !== 0) {
        throw new Error(`dsh headless 退出码 ${res.code}${res.stderrTail ? `：${tailLine(res.stderrTail)}` : ''}`)
      }
      const text = (state.finalText ?? state.textParts.join('\n')).trim()
      return { text, sessionId: state.sessionId || sessionId || '', toolCalls: state.toolCalls }
    } finally {
      try { rmSync(overlay, { force: true }) } catch { /* 临时覆盖文件清理失败可忽略 */ }
    }
  }

  function writeHeadlessOverlay(provider, model) {
    const dir = join(dataDir, 'tmp')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, `headless-overlay-${randomUUID().slice(0, 8)}.yml`)
    const lines = [
      '- id: credentials',
      '  disabled: false',
      '- id: authorization',
      '  disabled: false',
      '- id: deepseek-account',
      '  disabled: false',
    ]
    const providers = extractWebProvidersBlock()
    if (providers) {
      lines.push('- id: llm-pi-ai', "  name: '@deepseek-ai/dsh-llm-pi-ai'", '  config:', providers)
    }
    if (provider && model) {
      lines.push(
        '- id: agent-default-model',
        "  name: '@deepseek-ai/dsh-agent-default-model'",
        '  config:',
        `    provider: ${JSON.stringify(provider)}`,
        `    model: ${JSON.stringify(model)}`,
      )
    }
    writeFileSync(file, `${lines.join('\n')}\n`)
    return file
  }

  /** 从本机 web profile 的用户补丁里原样复制 llm-pi-ai 的 providers 配置块。 */
  function extractWebProvidersBlock() {
    const file = join(dshHome, 'profiles', 'web', 'cordis.patch.yml')
    if (!existsSync(file)) return ''
    let lines
    try { lines = readFileSync(file, 'utf8').split('\n') } catch { return '' }
    let start = -1
    for (let i = 0; i < lines.length; i++) {
      if (/^- id:\s*llm-pi-ai\s*$/.test(lines[i])) {
        for (let j = i + 1; j < lines.length; j++) {
          if (/^- /.test(lines[j])) break
          if (/^    providers:\s*$/.test(lines[j])) { start = j; break }
        }
        break
      }
    }
    if (start < 0) return ''
    const block = [lines[start]]
    for (let i = start + 1; i < lines.length; i++) {
      const line = lines[i]
      if (line.length > 0 && !/^\s/.test(line)) break
      block.push(line)
    }
    while (block.length > 1 && !block[block.length - 1].trim()) block.pop()
    return block.length > 1 ? block.join('\n') : ''
  }

  function parseDshLine(line, state, onLog, onToolCall) {
    const ev = tryParseJson(line)
    if (!ev || typeof ev !== 'object') {
      if (line.trim()) onLog?.({ level: 'info', message: `dsh 输出：${clip(line.trim(), 400)}` })
      return
    }
    switch (ev.type) {
      case 'session':
        if (ev.sessionId) state.sessionId = String(ev.sessionId)
        break
      case 'text':
        if (typeof ev.text === 'string') state.textParts.push(ev.text)
        break
      case 'tool_call': {
        const call = {
          id: String(ev.callId || randomUUID().slice(0, 8)),
          name: String(ev.tool || 'tool').slice(0, 80),
          input: summarizeInput(ev.input),
          status: 'running',
        }
        state.byId.set(call.id, call)
        state.toolCalls.push(call)
        onToolCall?.(call)
        break
      }
      case 'tool_result': {
        const call = state.byId.get(String(ev.callId || ''))
        if (call) {
          call.status = ev.status === 'error' ? 'error' : 'done'
          onToolCall?.(call)
        }
        break
      }
      case 'status':
        if (ev.phase === 'turn_end' && ev.reason) {
          state.finalReason = ev.reason
          if (ev.reason.kind === 'error') {
            const f = ev.reason.error || {}
            state.error = `${f.code ? `${f.code}: ` : ''}${f.message || 'Agent 执行失败'}`
          }
        }
        break
      case 'error':
        state.error = String(ev.message || '未知错误')
        break
      case 'final':
        state.final = true
        if (typeof ev.text === 'string') state.finalText = ev.text
        if (ev.sessionId) state.sessionId = String(ev.sessionId)
        if (ev.reason) state.finalReason = ev.reason
        break
      default:
        break
    }
  }

  // ── Claude Code ────────────────────────────────────────────────────────────
  async function runClaude({ agent, prompt, cwd, sessionId, signal, timeoutMs, onLog, onToolCall }) {
    const args = ['-p', '--output-format', 'stream-json', '--verbose']
    if (agent.model) args.push('--model', agent.model)
    if (agent.cli?.skipPermissions) args.push('--dangerously-skip-permissions')
    if (sessionId) args.push('--resume', sessionId)
    args.push(...splitArgs(agent.cli?.extraArgs))
    const env = { ...process.env }
    if (agent.cli?.isolatedConfigDir) {
      env.CLAUDE_CONFIG_DIR = isolatedHome(agent)
    }
    onLog?.({ level: 'info', message: `claude -p：${agent.model || '默认模型'}` })
    const state = { sessionId: sessionId || '', resultText: null, error: null, toolCalls: [], byId: new Map() }
    const limit = timeoutMs || timeoutMsFor(agent)
    const res = await spawnCapture('claude', args, {
      cwd, env, input: prompt, signal, timeoutMs: limit,
      onLine: (line) => parseClaudeLine(line, state, onLog, onToolCall),
    })
    if (res.timedOut) throw new Error(`执行超时（${Math.round(limit / 1000)} 秒）`)
    if (res.aborted) throw abortError()
    if (state.error) throw new Error(state.error)
    if (state.resultText === null) {
      throw new Error(`claude 未返回结果（退出码 ${res.code}）${res.stderrTail ? `：${tailLine(res.stderrTail)}` : ''}`)
    }
    return { text: String(state.resultText).trim(), sessionId: state.sessionId || '', toolCalls: state.toolCalls }
  }

  function parseClaudeLine(line, state, onLog, onToolCall) {
    const ev = tryParseJson(line)
    if (!ev || typeof ev !== 'object') return
    if (ev.type === 'system' && ev.subtype === 'init' && ev.session_id) {
      state.sessionId = String(ev.session_id)
    } else if (ev.type === 'assistant' && ev.message && Array.isArray(ev.message.content)) {
      for (const block of ev.message.content) {
        if (block?.type === 'tool_use') {
          const call = {
            id: String(block.id || randomUUID().slice(0, 8)),
            name: String(block.name || 'tool').slice(0, 80),
            input: summarizeInput(block.input),
            status: 'running',
          }
          state.toolCalls.push(call)
          state.byId.set(call.id, call)
          onToolCall?.(call)
        }
      }
    } else if (ev.type === 'user' && ev.message && Array.isArray(ev.message.content)) {
      for (const block of ev.message.content) {
        if (block?.type === 'tool_result') {
          const call = state.byId.get(String(block.tool_use_id || ''))
          if (call) { call.status = block.is_error ? 'error' : 'done'; onToolCall?.(call) }
        }
      }
    } else if (ev.type === 'result') {
      if (ev.session_id) state.sessionId = String(ev.session_id)
      if (ev.is_error) state.error = String(ev.result || 'claude 执行失败')
      else state.resultText = String(ev.result ?? '')
    }
  }

  // ── Codex CLI ──────────────────────────────────────────────────────────────
  async function runCodex({ agent, prompt, cwd, sessionId, signal, timeoutMs, onLog, onToolCall }) {
    const common = ['--json', '--skip-git-repo-check']
    if (agent.model) common.push('-m', agent.model)
    if (agent.cli?.skipPermissions) common.push('--dangerously-bypass-approvals-and-sandbox')
    common.push(...splitArgs(agent.cli?.extraArgs))
    const args = sessionId
      ? ['exec', 'resume', ...common, sessionId, '-']
      : ['exec', ...common, '-']
    const env = { ...process.env }
    if (agent.cli?.isolatedConfigDir) env.CODEX_HOME = isolatedHome(agent)
    onLog?.({ level: 'info', message: `codex exec：${agent.model || '默认模型'}` })
    const state = { sessionId: sessionId || '', text: null, error: null, toolCalls: [], byId: new Map() }
    const limit = timeoutMs || timeoutMsFor(agent)
    const res = await spawnCapture('codex', args, {
      cwd, env, input: prompt, signal, timeoutMs: limit,
      onLine: (line) => parseCodexLine(line, state, onLog, onToolCall),
    })
    if (res.timedOut) throw new Error(`执行超时（${Math.round(limit / 1000)} 秒）`)
    if (res.aborted) throw abortError()
    if (state.error) throw new Error(state.error)
    if (state.text === null && res.code !== 0) {
      throw new Error(`codex 退出码 ${res.code}${res.stderrTail ? `：${tailLine(res.stderrTail)}` : ''}`)
    }
    return { text: String(state.text ?? '').trim(), sessionId: state.sessionId || '', toolCalls: state.toolCalls }
  }

  function parseCodexLine(line, state, onLog, onToolCall) {
    const ev = tryParseJson(line)
    if (!ev || typeof ev !== 'object') return
    if (ev.type === 'thread.started' && ev.thread_id) {
      state.sessionId = String(ev.thread_id)
    } else if (ev.type === 'item.completed' && ev.item) {
      const item = ev.item
      if (item.type === 'agent_message' && typeof item.text === 'string') {
        state.text = item.text
      } else if (item.type === 'command_execution') {
        const call = {
          id: String(item.id || randomUUID().slice(0, 8)),
          name: 'command_execution',
          input: clip(String(item.command || ''), 300),
          status: item.status === 'failed' ? 'error' : 'done',
        }
        state.toolCalls.push(call)
        onToolCall?.(call)
      } else if (item.type === 'mcp_tool_call') {
        const call = {
          id: String(item.id || randomUUID().slice(0, 8)),
          name: `${item.server || 'mcp'}.${item.tool || 'tool'}`.slice(0, 80),
          input: summaryOf(item.arguments),
          status: item.status === 'failed' ? 'error' : 'done',
        }
        state.toolCalls.push(call)
        onToolCall?.(call)
      }
    } else if (ev.type === 'turn.failed') {
      state.error = String(ev.error?.message || 'codex 执行失败')
    } else if (ev.type === 'error') {
      state.error = String(ev.message || 'codex 执行失败')
    }
  }

  // ── OpenCode ───────────────────────────────────────────────────────────────
  async function runOpenCode({ agent, prompt, cwd, signal, timeoutMs, onLog }) {
    const args = ['run', prompt]
    if (agent.model) args.push('--model', agent.model)
    args.push(...splitArgs(agent.cli?.extraArgs))
    const env = { ...process.env }
    if (agent.cli?.isolatedConfigDir) env.XDG_CONFIG_HOME = isolatedHome(agent)
    onLog?.({ level: 'info', message: `opencode run：${agent.model || '默认模型'}` })
    const limit = timeoutMs || timeoutMsFor(agent)
    const res = await spawnCapture('opencode', args, { cwd, env, signal, timeoutMs: limit })
    if (res.timedOut) throw new Error(`执行超时（${Math.round(limit / 1000)} 秒）`)
    if (res.aborted) throw abortError()
    if (res.code !== 0) throw new Error(`opencode 退出码 ${res.code}${res.stderrTail ? `：${tailLine(res.stderrTail)}` : ''}`)
    return { text: res.stdoutTail.trim(), sessionId: '', toolCalls: [] }
  }

  // ── Antigravity ────────────────────────────────────────────────────────────
  async function runAntigravity({ agent, prompt, cwd, signal, timeoutMs, onLog }) {
    const args = ['-p', prompt]
    if (agent.model) args.push('--model', agent.model)
    if (agent.cli?.skipPermissions) args.push('--dangerously-skip-permissions')
    args.push(...splitArgs(agent.cli?.extraArgs))
    onLog?.({ level: 'info', message: `antigravity：${agent.model || '默认模型'}` })
    const limit = timeoutMs || timeoutMsFor(agent)
    const res = await spawnCapture('antigravity', args, { cwd, env: process.env, signal, timeoutMs: limit })
    if (res.timedOut) throw new Error(`执行超时（${Math.round(limit / 1000)} 秒）`)
    if (res.aborted) throw abortError()
    if (res.code !== 0) throw new Error(`antigravity 退出码 ${res.code}${res.stderrTail ? `：${tailLine(res.stderrTail)}` : ''}`)
    return { text: res.stdoutTail.trim(), sessionId: '', toolCalls: [] }
  }

  // ── 自定义 CLI ─────────────────────────────────────────────────────────────
  async function runCustom({ agent, prompt, cwd, signal, timeoutMs, onLog }) {
    const template = String(agent.cli?.customCommand || '').trim()
    if (!template) throw new Error(`Agent「${agent.name}」未配置自定义 CLI 命令模板`)
    const command = template
      .replaceAll('{prompt}', shellQuote(prompt))
      .replaceAll('{model}', shellQuote(agent.model || ''))
      .replaceAll('{provider}', shellQuote(agent.provider || ''))
      .replaceAll('{cwd}', shellQuote(cwd || ''))
    const env = { ...process.env }
    if (agent.cli?.isolatedConfigDir) env.HOME = isolatedHome(agent)
    onLog?.({ level: 'info', message: `自定义 CLI：${template.slice(0, 120)}` })
    const limit = timeoutMs || timeoutMsFor(agent)
    const res = await spawnCapture('/bin/sh', ['-c', command], { cwd, env, signal, timeoutMs: limit })
    if (res.timedOut) throw new Error(`执行超时（${Math.round(limit / 1000)} 秒）`)
    if (res.aborted) throw abortError()
    if (res.code !== 0) throw new Error(`自定义 CLI 退出码 ${res.code}${res.stderrTail ? `：${tailLine(res.stderrTail)}` : ''}`)
    return { text: res.stdoutTail.trim(), sessionId: '', toolCalls: [] }
  }

  function isolatedHome(agent) {
    const dir = join(dataDir, 'isolated-homes', String(agent.id || 'agent').replaceAll(/[^a-zA-Z0-9_.-]/g, '_'))
    mkdirSync(dir, { recursive: true })
    return dir
  }

  return { invokeAgent }
}

// ── 通用子进程封装 ────────────────────────────────────────────────────────────

/**
 * 启动子进程并收集输出。stdout 按行回调 onLine；同时保留尾部用于错误信息。
 * 返回 { code, stderrTail, stdoutTail, timedOut, aborted }。
 */
export function spawnCapture(cmd, args, { cwd, env, input, signal, timeoutMs, onLine, keepTail = 20000 }) {
  return new Promise((resolve, reject) => {
    let child
    try {
      child = spawn(cmd, args, { cwd, env: env || process.env, stdio: ['pipe', 'pipe', 'pipe'] })
    } catch (err) {
      reject(err)
      return
    }
    let pending = ''
    let stdoutTail = ''
    let stderrTail = ''
    let settled = false
    let killed = false
    let timedOut = false

    const kill = () => {
      if (killed) return
      killed = true
      try { child.kill('SIGTERM') } catch { /* 进程可能已退出 */ }
      const force = setTimeout(() => { try { child.kill('SIGKILL') } catch { /* 已退出 */ } }, 2000)
      force.unref?.()
    }
    const timer = timeoutMs > 0
      ? setTimeout(() => { timedOut = true; kill() }, timeoutMs)
      : null
    const onAbort = () => kill()
    if (signal) {
      if (signal.aborted) kill()
      else signal.addEventListener('abort', onAbort)
    }
    const cleanup = () => {
      if (timer) clearTimeout(timer)
      if (signal) signal.removeEventListener('abort', onAbort)
    }

    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      pending += chunk
      stdoutTail = (stdoutTail + chunk).slice(-keepTail)
      let idx
      while ((idx = pending.indexOf('\n')) >= 0) {
        const line = pending.slice(0, idx).replace(/\r$/, '')
        pending = pending.slice(idx + 1)
        if (line.trim()) {
          try { onLine?.(line) } catch (err) { console.error('[workflow-orchestrator] stdout 行处理失败', err) }
        }
      }
    })
    child.stderr.setEncoding('utf8')
    child.stderr.on('data', (chunk) => { stderrTail = (stderrTail + chunk).slice(-keepTail) })
    child.on('error', (err) => {
      if (settled) return
      settled = true
      cleanup()
      reject(new Error(err?.code === 'ENOENT' ? `未找到命令：${cmd}（未安装或不在 PATH 中）` : String(err?.message || err)))
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true
      cleanup()
      if (pending.trim()) {
        try { onLine?.(pending) } catch (err) { console.error('[workflow-orchestrator] stdout 行处理失败', err) }
      }
      resolve({ code: code ?? -1, stdoutTail, stderrTail, timedOut, aborted: signal?.aborted === true })
    })

    if (input != null) {
      child.stdin.on('error', () => { /* 子进程提前退出时的 EPIPE 可忽略 */ })
      child.stdin.end(input)
    } else {
      child.stdin.end()
    }
  })
}

// ── 工具函数 ──────────────────────────────────────────────────────────────────

function newOutputState() {
  return { sessionId: '', textParts: [], finalText: null, final: false, finalReason: null, error: null, toolCalls: [], byId: new Map() }
}

function tryParseJson(text) {
  try { return JSON.parse(text) } catch { return null }
}

function summarizeInput(input) {
  if (input === undefined || input === null) return ''
  if (typeof input === 'string') return clip(input, 300)
  return clip(summaryOf(input), 300)
}

function summaryOf(value) {
  try { return JSON.stringify(value) } catch { return String(value) }
}

function tailLine(text) {
  const lines = String(text || '').trim().split('\n').filter(Boolean)
  return clip(lines.slice(-3).join(' | '), 500)
}

/** 拆分额外参数（处理简单的单/双引号）。 */
export function splitArgs(text) {
  const out = []
  const src = String(text || '')
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g
  let m
  while ((m = re.exec(src)) !== null) out.push(m[1] ?? m[2] ?? m[3])
  return out
}

function shellQuote(value) {
  const s = String(value ?? '')
  return `'${s.replaceAll("'", `'\\''`)}'`
}

function abortError() {
  const err = new Error('已取消')
  err.name = 'AbortError'
  return err
}
