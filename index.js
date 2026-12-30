// dsh-workflow-orchestrator · 宿主侧入口（Cordis 插件）
// 负责：加载状态、注册 /dsh-workflow-orchestrator/api 路由、接入宿主 LLM 服务与
// dsh headless 子进程作为 Agent 运行端。
import { homedir } from 'node:os'
import { join } from 'node:path'
import Schema from '@deepseek-ai/schemastery'
import { StateStore } from './lib/store.js'
import { seedState } from './lib/seed.js'
import { Engine } from './lib/engine.js'
import { createExecutor } from './lib/executor.js'
import { createHarnessTools } from './lib/harness.js'
import { registerApi } from './lib/api.js'

export const name = 'workflow-orchestrator'

/** 需要宿主 webServer 服务来挂 HTTP 路由；LLM 服务通过 ctx.get('llm') 可选获取。 */
export const inject = ['webServer']

export const Config = Schema.object({
  dataDir: Schema.string().description('数据目录（state.json、运行工作区等）；默认 $DSH_HOME/workflow-orchestrator'),
  customCliCommand: Schema.string().default('').description('自定义 CLI Harness 的探测命令（留空时显示未配置）'),
})

export function apply(ctx, config = {}) {
  const dshHome = process.env.DSH_HOME || join(homedir(), '.dsh')
  const dataDir = config.dataDir || join(dshHome, 'workflow-orchestrator')
  const store = new StateStore(dataDir)
  store.load(seedState)

  const harness = createHarnessTools({
    dataDir,
    dshHome,
    customCliCommand: config.customCliCommand || '',
  })
  const executor = createExecutor({
    getLlm: () => (typeof ctx.get === 'function' ? ctx.get('llm') : undefined),
    dataDir,
    dshHome,
  })
  const engine = new Engine({ store, invokeAgent: executor.invokeAgent, dataDir })
  engine.recoverOnLoad()

  ctx.effect(
    () => registerApi(ctx, { store, engine, harness, dataDir, dshHome }),
    'workflow-orchestrator: api routes',
  )
  console.info(`[workflow-orchestrator] 数据目录：${dataDir}`)
}
