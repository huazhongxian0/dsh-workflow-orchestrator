// 仅用于单元测试的夹具数据（模拟用户自行配置好的多阶段模版与 Agent 角色）。

const PROVIDER = 'mock-provider'
const MODEL = 'mock-model-v1'

function makeAgent(id, name, role, instructions) {
  return {
    id,
    name,
    role,
    description: `${name} 描述`,
    color: '#4f46e5',
    harness: 'dsh',
    provider: PROVIDER,
    model: MODEL,
    reasoningEffort: '',
    executionMode: 'direct',
    inheritContext: true,
    instructions,
    skills: [],
    mcpServers: [],
    cli: { skipPermissions: false, timeoutSec: 0, extraArgs: '', customCommand: '', isolatedConfigDir: false },
  }
}

export function fixtureState() {
  const now = new Date().toISOString()
  return {
    version: 1,
    agents: [
      makeAgent('agent-orchestrator', '调度 Agent', 'Orchestrator', '负责拆分并汇总阶段任务'),
      makeAgent('agent-planner', '规划 Agent', 'Planner', '输出阶段方案'),
      makeAgent('agent-worker-a', '执行 Agent A', 'Worker A', '执行子任务 A'),
      makeAgent('agent-worker-b', '执行 Agent B', 'Worker B', '执行子任务 B'),
      makeAgent('agent-reviewer', '审查 Agent', 'Reviewer', '审查阶段产物'),
      makeAgent('agent-verifier', '验收 Agent', 'Verifier', '执行最终验收'),
    ],
    sharedContext: {
      agentsMd: '# 测试公共规范\n遵守输出结构约定。',
      skills: [],
      mcpServers: [],
      defaultOrchestratorAgentId: 'agent-orchestrator',
      updatedAt: now,
    },
    templates: [
      {
        id: 'tpl-sample',
        name: '四阶段测试工作流',
        description: '用于验证单槽位、并行多槽位与逐段确认的测试模版',
        tags: ['测试'],
        orchestratorAgentId: 'agent-orchestrator',
        orchestratorInstructions: '确保上游产物完整传递给下游阶段。',
        stages: [
          {
            id: 'st-plan',
            name: '方案设计',
            purpose: '输出设计方案',
            outputContract: 'Markdown 方案',
            parallel: false,
            position: { x: 40, y: 100 },
            slots: [
              { id: 'sl-plan', name: '方案撰写', agentId: 'agent-planner', responsibility: '撰写方案' },
            ],
          },
          {
            id: 'st-exec',
            name: '并行执行',
            purpose: '并行完成两个子任务',
            outputContract: '子任务 A 与子任务 B 产出',
            parallel: true,
            position: { x: 320, y: 100 },
            slots: [
              { id: 'sl-a', name: '子任务 A', agentId: 'agent-worker-a', responsibility: '完成 A 部分' },
              { id: 'sl-b', name: '子任务 B', agentId: 'agent-worker-b', responsibility: '完成 B 部分' },
            ],
          },
          {
            id: 'st-review',
            name: '审查校验',
            purpose: '校验一致性与质量',
            outputContract: '审查报告',
            parallel: false,
            position: { x: 600, y: 100 },
            slots: [
              { id: 'sl-review', name: '质量审查', agentId: 'agent-reviewer', responsibility: '核对产物质量' },
            ],
          },
          {
            id: 'st-verify',
            name: '最终验收',
            purpose: '输出最终验收结论',
            outputContract: '验收报告',
            parallel: false,
            position: { x: 880, y: 100 },
            slots: [
              { id: 'sl-verify', name: '验收总结', agentId: 'agent-verifier', responsibility: '输出准出报告' },
            ],
          },
        ],
      },
    ],
    runs: [],
    createdAt: now,
  }
}
