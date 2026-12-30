// 本机 Harness 探测、Skills 扫描、工作区发现、模型目录。
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readdirSync, readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const execFileAsync = promisify(execFile)

export const HARNESS_DEFS = [
  { id: 'dsh', name: 'DeepSeek Harness', command: 'dsh' },
  { id: 'claude-code', name: 'Claude Code', command: 'claude' },
  { id: 'codex', name: 'Codex CLI', command: 'codex' },
  { id: 'antigravity', name: 'Antigravity', command: 'antigravity' },
  { id: 'opencode', name: 'OpenCode', command: 'opencode' },
  { id: 'custom', name: '自定义 CLI Harness', command: null },
]

const HARNESS_CACHE_TTL_MS = 5 * 60 * 1000

/**
 * @param {{ dataDir: string, dshHome: string, customCliCommand?: string, home?: string }} options
 */
export function createHarnessTools({ dataDir, dshHome, customCliCommand = '', home = homedir() }) {
  const cacheFile = join(dataDir, 'harness-cache.json')
  let memCache = null
  let modelCache = null

  async function probeCommand(command, args) {
    try {
      const { stdout, stderr } = await execFileAsync(command, args, {
        timeout: 8000,
        maxBuffer: 1024 * 1024,
        env: process.env,
      })
      const line = `${stdout || ''}`.trim().split('\n')[0] || `${stderr || ''}`.trim().split('\n')[0] || ''
      return { ok: true, version: line.trim().slice(0, 120) }
    } catch (err) {
      if (err?.code === 'ENOENT') return { ok: false, version: '', detail: '未安装' }
      const out = `${err?.stdout || ''}${err?.stderr || ''}`.trim()
      const first = out.split('\n').find(l => l.trim())
      if (first && /\d+\.\d+/.test(first)) return { ok: true, version: first.trim().slice(0, 120) }
      return { ok: false, version: '', detail: String(err?.message || err).split('\n')[0].slice(0, 160) }
    }
  }

  /** 重新探测全部 Harness（dsh / claude-code / codex / antigravity / opencode / custom）。 */
  async function probeHarnesses() {
    const results = []
    for (const def of HARNESS_DEFS) {
      if (def.id === 'custom') {
        const cmd = String(customCliCommand || '').trim()
        if (!cmd) {
          results.push({ id: def.id, name: def.name, available: false, version: '', detail: '未配置自定义 CLI 命令' })
          continue
        }
        const [bin, ...rest] = cmd.split(/\s+/)
        const res = await probeCommand(bin, rest.length ? [...rest, '--version'] : ['--version'])
        results.push({ id: def.id, name: def.name, available: res.ok, version: res.version, detail: res.ok ? '' : res.detail || '' })
        continue
      }
      const res = await probeCommand(def.command, ['--version'])
      results.push({ id: def.id, name: def.name, available: res.ok, version: res.version, detail: res.ok ? '' : res.detail || '' })
    }
    memCache = { at: Date.now(), harnesses: results }
    try {
      mkdirSync(dataDir, { recursive: true })
      writeFileSync(cacheFile, JSON.stringify(memCache, null, 2))
    } catch { /* 缓存写失败不影响探测结果 */ }
    return results
  }

  /** 返回 Harness 状态（默认用 5 分钟内的缓存，force 时重新探测）。 */
  async function getHarnesses(force = false) {
    if (!force) {
      if (memCache && Date.now() - memCache.at < HARNESS_CACHE_TTL_MS) return memCache.harnesses
      if (!memCache && existsSync(cacheFile)) {
        try {
          const disk = JSON.parse(readFileSync(cacheFile, 'utf8'))
          if (disk && Array.isArray(disk.harnesses) && Date.now() - Number(disk.at || 0) < HARNESS_CACHE_TTL_MS) {
            memCache = disk
            return disk.harnesses
          }
        } catch { /* 损坏的缓存直接忽略 */ }
      }
    }
    return probeHarnesses()
  }

  /** 扫描本机 Skills：agents / claude / dsh / gemini / custom 五个来源。 */
  function scanSkills() {
    const sources = [
      { source: 'agents', dir: join(home, '.agents', 'skills') },
      { source: 'claude', dir: join(home, '.claude', 'skills') },
      { source: 'dsh', dir: join(dshHome, 'skills') },
      { source: 'gemini', dir: join(home, '.gemini', 'skills') },
      { source: 'custom', dir: join(dataDir, 'skills') },
    ]
    const items = []
    for (const { source, dir } of sources) {
      let entries = []
      try { entries = readdirSync(dir, { withFileTypes: true }) } catch { continue }
      for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith('.')) continue
        const skillDir = join(dir, entry.name)
        const meta = readSkillMeta(skillDir)
        items.push({
          id: `${source}:${entry.name}`,
          source,
          name: entry.name,
          description: meta.description,
          path: skillDir,
        })
      }
    }
    return items
  }

  /** 从 $DSH_HOME/storages/workspace.json 读出本机已发现的工作区列表。 */
  function listWorkspaces() {
    const file = join(dshHome, 'storages', 'workspace.json')
    const out = []
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8'))
      const table = parsed?.tables?.workspaces || {}
      for (const ws of Object.values(table)) {
        if (ws && typeof ws.path === 'string' && ws.path) {
          out.push({ path: ws.path, title: String(ws.title || ws.path.split('/').pop() || ws.path), updatedAt: String(ws.updatedAt || '') })
        }
      }
    } catch { /* 没有工作区存储时返回空列表 */ }
    out.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)))
    return out
  }

  /** 通过宿主 LLM 服务枚举 提供方 → 模型（模型选择与探测用）。 */
  async function listModelCatalog(llm) {
    if (modelCache && Date.now() - modelCache.at < 20_000) return modelCache.catalog
    const catalog = { providers: [] }
    if (llm && typeof llm.listProviders === 'function') {
      let providers = []
      try { providers = llm.listProviders() || [] } catch { providers = [] }
      for (const p of providers) {
        let models = []
        try { models = await llm.listModels(p.id) } catch { models = [] }
        catalog.providers.push({
          id: p.id,
          name: p.name || p.id,
          models: (Array.isArray(models) ? models : []).map(m => ({
            id: m.id,
            name: m.name || m.id,
            description: m.description || '',
          })),
        })
      }
    }
    modelCache = { at: Date.now(), catalog }
    return catalog
  }

  return { probeHarnesses, getHarnesses, scanSkills, listWorkspaces, listModelCatalog, home }
}

function readSkillMeta(dir) {
  try {
    const skillFile = join(dir, 'SKILL.md')
    if (!existsSync(skillFile)) return { description: '' }
    const text = readFileSync(skillFile, 'utf8')
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
    if (fm) {
      const m = /^description:\s*(.+)$/m.exec(fm[1])
      if (m) return { description: cleanupScalar(m[1]).slice(0, 200) }
    }
    const line = text.split('\n').map(l => l.trim()).find(l => l && !l.startsWith('#') && !l.startsWith('---'))
    return { description: (line || '').slice(0, 200) }
  } catch {
    return { description: '' }
  }
}

function cleanupScalar(v) {
  const s = String(v || '').trim()
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1)
  return s
}

/** 判断路径是否为存在的目录。 */
export function isDirectory(p) {
  try { return statSync(p).isDirectory() } catch { return false }
}
