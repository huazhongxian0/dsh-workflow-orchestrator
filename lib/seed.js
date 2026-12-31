// 首次启用且本地尚无 state.json 时写入的空白初始状态。
// Agent 角色、公共共享上下文与 Workflow 模版均属于用户本地业务数据，
// 保存在 $DSH_HOME/workflow-orchestrator/state.json，不随插件代码预置迁移。

/** 生成一份空白初始状态（仅在首次加载且没有 state.json 时调用）。 */
export function seedState() {
  const now = new Date().toISOString()
  return {
    version: 1,
    agents: [],
    sharedContext: {
      agentsMd: '',
      skills: [],
      mcpServers: [],
      defaultOrchestratorAgentId: '',
      updatedAt: now,
    },
    templates: [],
    runs: [],
    createdAt: now,
  }
}
