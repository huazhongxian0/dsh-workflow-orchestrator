// 首次启用时写入的初始状态：与产品画像「当前实际配置」（6 个 Agent 角色、
// 1 个 Workflow 模版、公共共享上下文）保持一致。
// 模型 / Provider 采用本机 web profile 里实际存在的路由（tokenbank/DeepSeek-V4.1-Flash）。

const PROVIDER = 'tokenbank'
const MODEL = 'DeepSeek-V4.1-Flash'

const AGENT_ORCHESTRATOR = {
  id: 'agent-orchestrator',
  name: '全局调度 Agent',
  role: 'Orchestrator / PM',
  description: '负责解析 Workflow 模版拓扑，动态拆分并分发子任务给各阶段并行子 Agent，并汇总上游产物驱动流转。',
  color: '#4f46e5',
  harness: 'dsh',
  provider: PROVIDER,
  model: MODEL,
  reasoningEffort: '',
  executionMode: 'direct',
  inheritContext: true,
  instructions: [
    '你是多 Agent 协作工作流的全局调度 Agent（Orchestrator）。',
    '职责：',
    '1. 准确理解用户的原始需求与当前阶段的目标、并行槽位分工。',
    '2. 为每个并行槽位生成清晰、无歧义、可执行且互不冲突的子任务 Prompt，显式传递上游关键产物。',
    '3. 在阶段所有并行子 Agent 完成后，整合各槽位输出为结构化的阶段摘要，供下一阶段消费。',
  ].join('\n'),
  skills: [],
  mcpServers: [],
  cli: { skipPermissions: false, timeoutSec: 0, extraArgs: '', customCommand: '', isolatedConfigDir: false },
}

const AGENT_TECH_DOC = {
  id: 'agent-tech-doc',
  name: '技术方案 Agent',
  role: '架构师 / 技术文档',
  description: '拆解需求与代码库现状，产出清晰的技术方案、接口契约与任务拆解清单。',
  color: '#0ea5e9',
  harness: 'dsh',
  provider: PROVIDER,
  model: MODEL,
  reasoningEffort: '',
  executionMode: 'direct',
  inheritContext: true,
  instructions: [
    '你是资深技术架构师与技术方案撰写专家。',
    '输出必须包含：背景目标、系统架构与模块拆分、前后端接口契约（字段/类型/错误码）、关键风险点与验证计划。',
  ].join('\n'),
  skills: [],
  mcpServers: [],
  cli: { skipPermissions: false, timeoutSec: 0, extraArgs: '', customCommand: '', isolatedConfigDir: false },
}

const AGENT_FE_DEV = {
  id: 'agent-fe-dev',
  name: '前端开发 Agent',
  role: 'Frontend Engineer',
  description: '负责前端组件、状态管理、交互逻辑与接口对接实现。',
  color: '#10b981',
  harness: 'dsh',
  provider: PROVIDER,
  model: MODEL,
  reasoningEffort: '',
  executionMode: 'direct',
  inheritContext: true,
  instructions: [
    '你是资深前端开发工程师（TypeScript / React）。',
    '专注于前端代码实现：遵守仓库 UI 组件库与样式规范，避免破坏公共类型，完成后总结改动文件与自测结果。',
  ].join('\n'),
  skills: [],
  mcpServers: [],
  cli: { skipPermissions: true, timeoutSec: 600, extraArgs: '', customCommand: '', isolatedConfigDir: false },
}

const AGENT_BE_DEV = {
  id: 'agent-be-dev',
  name: '后端开发 Agent',
  role: 'Backend Engineer',
  description: '负责服务端接口、数据模型、业务逻辑与异常处理实现。',
  color: '#f59e0b',
  harness: 'dsh',
  provider: PROVIDER,
  model: MODEL,
  reasoningEffort: '',
  executionMode: 'direct',
  inheritContext: true,
  instructions: [
    '你是资深后端开发工程师。',
    '严格按照技术方案中的接口契约实现服务端逻辑，确保幂等性、边界校验与错误码清晰，并总结变更清单。',
  ].join('\n'),
  skills: [],
  mcpServers: [],
  cli: { skipPermissions: true, timeoutSec: 600, extraArgs: '', customCommand: '', isolatedConfigDir: false },
}

const AGENT_CR = {
  id: 'agent-cr',
  name: 'CR 审查 Agent',
  role: 'Code Reviewer',
  description: '审查代码改动与前后端契约一致性，识别逻辑缺陷、并发/安全隐患与可维护性问题。',
  color: '#8b5cf6',
  harness: 'dsh',
  provider: PROVIDER,
  model: MODEL,
  reasoningEffort: '',
  executionMode: 'direct',
  inheritContext: true,
  instructions: [
    '你是严格的代码审查专家（Code Reviewer）。',
    '重点检查：前后端契约对齐、边界条件、并发竞态、类型安全、性能与可维护性；按 P0/P1/P2 输出问题与修复建议。',
  ].join('\n'),
  skills: [],
  mcpServers: [],
  cli: { skipPermissions: true, timeoutSec: 300, extraArgs: '', customCommand: '', isolatedConfigDir: false },
}

const AGENT_QA = {
  id: 'agent-qa',
  name: '测试验证 Agent',
  role: 'QA / Test Engineer',
  description: '设计测试用例、执行自动化测试与联调验证，输出测试结论与缺陷清单。',
  color: '#ec4899',
  harness: 'dsh',
  provider: PROVIDER,
  model: MODEL,
  reasoningEffort: '',
  executionMode: 'direct',
  inheritContext: true,
  instructions: [
    '你是资深测试工程师（QA）。',
    '基于技术方案与开发产物，输出核心功能、边界异常、回归范围测试用例，执行可运行验证并给出上线准出结论。使用/life-marketing-test-cases这个技能进行验证',
  ].join('\n'),
  skills: ['agents:life-marketing-test-cases'],
  mcpServers: [],
  cli: { skipPermissions: false, timeoutSec: 0, extraArgs: '', customCommand: '', isolatedConfigDir: false },
}

export const SEED_AGENTS = [AGENT_ORCHESTRATOR, AGENT_TECH_DOC, AGENT_FE_DEV, AGENT_BE_DEV, AGENT_CR, AGENT_QA]

export const SEED_SHARED_AGENTS_MD = [
  '# 公共共享上下文复用层 (Shared Context)',
  '',
  '所有开启「继承共享上下文」的 Agent 都会自动注入此处的规范与背景：',
  '- 输出结构清晰，优先给出可执行结论、关键文件路径与验证方式。',
  '- 严格遵守目标工作区内的代码规范、类型约束与 Git 提交约定。',
  '- 当作为 Workflow 节点执行时，请严格围绕上游产物与当前节点输出契约交付。',
  '所有的文档要符合飞书体系。使用lark-cli生成飞书文档。禁止使用doc、docx',
].join('\n')

export const SEED_TEMPLATE = {
  id: 'tpl-full-dev',
  name: '全流程研发协作（文档 ⇒ 并行开发 ⇒ 联调/CR ⇒ 测试）',
  description: '标准多人协作研发流水线：先由技术方案 Agent 出设计，再由前端与后端 Agent 并行开发，随后联调审查，最后进入测试验收。',
  tags: ['研发全流程', '前后端并行', '默认模版'],
  orchestratorAgentId: 'agent-orchestrator',
  orchestratorInstructions: '严格确保「技术文档」阶段的接口契约完整传递给「开发」阶段的前端与后端并行 Agent，并在「联调」阶段核对两端产物的一致性。',
  stages: [
    {
      id: 'st-tech-doc',
      name: '技术文档',
      purpose: '梳理业务需求、分析代码现状并输出完整技术方案与前后端接口契约',
      outputContract: 'Markdown 技术方案：包含模块设计、接口 Schema、前后端任务拆分清单',
      parallel: false,
      position: { x: 40, y: 100 },
      slots: [
        { id: 'sl-arch', name: '架构设计', agentId: 'agent-tech-doc', responsibility: '输出技术方案、数据结构与前后端任务拆分' },
      ],
    },
    {
      id: 'st-dev',
      name: '开发',
      purpose: '根据技术方案并行完成前端与后端功能实现',
      outputContract: '前端改动清单与后端改动清单，各自说明实现细节与自测结果',
      parallel: true,
      position: { x: 320, y: 100 },
      slots: [
        { id: 'sl-fe', name: '前端开发', agentId: 'agent-fe-dev', responsibility: '负责页面 UI、状态交互与接口调用封装' },
        { id: 'sl-be', name: '后端开发', agentId: 'agent-be-dev', responsibility: '负责接口实现、参数校验与服务层逻辑' },
      ],
    },
    {
      id: 'st-integration',
      name: '联调',
      purpose: '校验前后端字段对齐、边界错误码及代码质量，修复联调阻断项',
      outputContract: '联调校验报告、CR 问题列表及确认后的接口联调结论',
      parallel: false,
      position: { x: 600, y: 100 },
      slots: [
        { id: 'sl-cr', name: '联调 & CR', agentId: 'agent-cr', responsibility: '核对前后端契约一致性与代码质量问题' },
      ],
    },
    {
      id: 'st-test',
      name: '测试',
      purpose: '编写并执行测试验收清单，输出最终交付质量报告',
      outputContract: '测试用例清单、验证结果与上线风险评估报告',
      parallel: false,
      position: { x: 880, y: 100 },
      slots: [
        { id: 'sl-qa', name: 'QA 验收', agentId: 'agent-qa', responsibility: '生成验收用例并输出测试与准出报告' },
      ],
    },
  ],
}

/** 生成一份全新的初始状态（仅在首次加载且没有 state.json 时调用）。 */
export function seedState() {
  const now = new Date().toISOString()
  return {
    version: 1,
    agents: structuredClone(SEED_AGENTS),
    sharedContext: {
      agentsMd: SEED_SHARED_AGENTS_MD,
      skills: [],
      mcpServers: [],
      defaultOrchestratorAgentId: 'agent-orchestrator',
      updatedAt: '2026-12-13',
    },
    templates: [structuredClone(SEED_TEMPLATE)],
    runs: [],
    createdAt: now,
  }
}
