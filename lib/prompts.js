// 所有 Agent 提示词的组装：系统提示（公共共享上下文 + 专属指令）、
// 调度规划、槽位子任务、阶段汇总、阶段矫正。
// 这些是纯函数，不接触 IO，便于测试。

/** 把文本截断到 max 字符（保留头尾）。 */
export function clip(text, max = 20000) {
  const s = String(text ?? '')
  if (s.length <= max) return s
  const head = Math.floor(max * 0.7)
  const tail = max - head - 20
  return `${s.slice(0, head)}\n…（已截断 ${s.length - head - tail} 字）…\n${s.slice(-tail)}`
}

/**
 * 组装某个 Agent 的系统提示：开启继承时先拼公共 AGENTS.md，再拼专属指令；
 * 有专属 Skills 时补充一行可用技能提示。
 */
export function buildSystemPrompt(agent, sharedContext) {
  const parts = []
  if (agent?.inheritContext !== false && sharedContext?.agentsMd && sharedContext.agentsMd.trim()) {
    parts.push(sharedContext.agentsMd.trim())
  }
  if (agent?.instructions && agent.instructions.trim()) parts.push(agent.instructions.trim())
  const skills = Array.isArray(agent?.skills) ? agent.skills.filter(Boolean) : []
  if (skills.length) parts.push(`可用专属 Skills：${skills.join('、')}（可通过 /<技能名> 调用）`)
  return parts.length ? parts.join('\n\n') : undefined
}

/** 阶段产出落盘的产品级约定。 */
export function outputRequirement(outputDir) {
  return [
    '【产出落盘要求】',
    `所有交付文件必须写入本阶段产出目录（绝对路径）：${outputDir}`,
    '最终回复中请列出写入的文件路径清单。',
  ].join('\n')
}

/** 上游阶段上下文：汇总、产出目录、产出文件、验收备注。 */
export function formatUpstream(run, beforeIndex) {
  const chunks = []
  for (let i = 0; i < beforeIndex; i++) {
    const st = run.stages[i]
    if (!st) continue
    const summary = st.summary || st.slots.map(s => s.output).filter(Boolean).join('\n\n') || '（无）'
    const files = st.artifacts.length
      ? st.artifacts.map(f => f.path).join('、')
      : '（无）'
    chunks.push([
      `### 上游阶段「${st.name}」`,
      `- 阶段汇总：${clip(summary, 8000)}`,
      `- 产出目录：${st.outputDir}`,
      `- 产出文件：${files}`,
      `- 用户验收备注：${st.acceptanceNote || '（无）'}`,
    ].join('\n'))
  }
  if (!chunks.length) return '【上游阶段产物】\n（无上游阶段）'
  return `【上游阶段产物】\n${chunks.join('\n\n')}`
}

/** 全局调度 Agent 的阶段调度规划 Prompt。要求输出 JSON：{plan, tasks:[{slotId, prompt}]}。 */
export function buildPlanningPrompt({ run, stage, template, outputDir }) {
  const slotLines = stage.slots.map((slot, i) => {
    const agentName = slot.agentName || '未绑定 Agent'
    return `${i + 1}. slotId=${slot.id} | 分工：${slot.name} | 绑定 Agent：${agentName} | 职责：${slot.responsibility || '（无）'}`
  }).join('\n')
  const mode = stage.parallel && stage.slots.length > 1
    ? `并行（${stage.slots.length} 个槽位同时执行）`
    : `串行（${stage.slots.length} 个槽位按顺序逐个执行）`
  return [
    '你是多 Agent 协作工作流的全局调度 Agent。请为「当前阶段」制定调度规划，并为每个槽位生成完整、可执行、无歧义的子任务 Prompt。',
    '',
    '【用户原始需求】',
    run.requirement,
    '',
    '【Workflow 模版】',
    `名称：${template?.name || run.templateName || ''}`,
    `全局调度编排指令：${template?.orchestratorInstructions || '（无）'}`,
    '',
    '【当前阶段】',
    `- 名称：${stage.name}`,
    `- 阶段作用：${stage.purpose || '（无）'}`,
    `- 执行方式：${mode}`,
    `- 交付产物契约：${stage.outputContract || '（无）'}`,
    '',
    '【槽位列表】',
    slotLines,
    '',
    formatUpstream(run, stage.index),
    '',
    `【本阶段产出目录】${outputDir}`,
    outputRequirement(outputDir),
    '',
    '【输出格式要求】',
    '只输出一个 JSON 对象，不要输出任何其他文字，也不要使用 Markdown 代码块。格式：',
    '{"plan":"<本阶段的调度规划说明>","tasks":[{"slotId":"<槽位 id>","prompt":"<给该槽位的完整子任务 Prompt，包含背景、目标、约束与交付要求，显式传递上游关键产物>"}]}',
    'tasks 必须覆盖上面列出的每一个 slotId。',
  ].join('\n')
}

/** 调度规划失败/缺槽位时的降级子任务 Prompt：按模版阶段与槽位职责直接组装。 */
export function buildSlotFallbackPrompt({ run, stage, slot, outputDir }) {
  return [
    '【用户原始需求】',
    run.requirement,
    '',
    `【当前阶段】${stage.name} — ${stage.purpose || '（无）'}`,
    `【阶段交付产物契约】${stage.outputContract || '（无）'}`,
    `【你的分工】${slot.name} — ${slot.responsibility || '（无）'}`,
    '',
    formatUpstream(run, stage.index),
    '',
    `【本阶段产出目录】${outputDir}`,
    outputRequirement(outputDir),
  ].join('\n')
}

/** 多槽位阶段的阶段汇总 Prompt。 */
export function buildAggregationPrompt({ run, stage }) {
  const parts = stage.slots.map((slot) => {
    return `### 槽位「${slot.name}」（${slot.agentName || '未绑定 Agent'}）\n${clip(slot.output || '（无输出）', 12000)}`
  })
  return [
    '你是多 Agent 协作工作流的全局调度 Agent。本阶段的所有槽位已执行完成，请把各槽位输出整合为结构化的「阶段汇总」，供下一阶段消费。',
    '',
    `【用户原始需求】${clip(run.requirement, 3000)}`,
    `【当前阶段】${stage.name} — ${stage.purpose || '（无）'}`,
    `【交付产物契约】${stage.outputContract || '（无）'}`,
    '',
    '【各槽位输出】',
    parts.join('\n\n'),
    '',
    '请输出结构化的阶段摘要：关键结论、已产出的产物与路径、未决问题与给下游的注意事项。',
  ].join('\n')
}

/** 阶段矫正 Agent 的单轮 Prompt：包含完整任务上下文、产出清单与对话记录。 */
export function buildCorrectionPrompt({ run, stage, messages, artifacts, outputDir }) {
  const fileList = artifacts.length
    ? artifacts.map(f => `- ${f.path}（${f.size} 字节）`).join('\n')
    : '（当前无产出文件）'
  const transcript = messages.map((m) => {
    const who = m.role === 'user' ? '用户' : '助手'
    return `${who}：${m.text}`
  }).join('\n')
  return [
    '你是阶段矫正 Agent。你在当前阶段的产出目录内工作，可以直接读取、修改本阶段的产出文件。',
    '',
    '【工作流任务】',
    `标题：${run.title}`,
    `需求：${clip(run.requirement, 4000)}`,
    `目标代码仓库：${run.targetWorkspace}`,
    '',
    `【当前阶段】${stage.name} — ${stage.purpose || '（无）'}`,
    `【阶段交付契约】${stage.outputContract || '（无）'}`,
    `【阶段调度规划】${clip(stage.dispatchPlan || '（无）', 4000)}`,
    `【阶段汇总】${clip(stage.summary || '（无）', 6000)}`,
    '',
    `【产出目录】${outputDir}`,
    '【当前产出文件清单】',
    fileList,
    '',
    '【对话记录】',
    transcript || '（无）',
    '',
    '请根据以上对话处理用户请求：若需修改产出文件，直接写入产出目录，并在回复中简要说明改动；无需修改时直接回答用户问题。',
  ].join('\n')
}

/** 解析调度规划输出为 { plan, tasks }，失败返回 null。 */
export function parsePlannerOutput(text) {
  if (typeof text !== 'string' || !text.trim()) return null
  let src = text.trim()
  const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(src)
  if (fence) src = fence[1].trim()
  let parsed = tryJson(src)
  if (!parsed) {
    const start = src.indexOf('{')
    const end = src.lastIndexOf('}')
    if (start >= 0 && end > start) parsed = tryJson(src.slice(start, end + 1))
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null
  const tasks = Array.isArray(parsed.tasks)
    ? parsed.tasks.filter(t => t && typeof t.slotId === 'string' && typeof t.prompt === 'string' && t.prompt.trim())
    : []
  if (!tasks.length) return null
  return { plan: typeof parsed.plan === 'string' ? parsed.plan : '', tasks }
}

function tryJson(text) {
  try { return JSON.parse(text) } catch { return null }
}

/** 汇总失败时的兜底：拼接所有槽位输出。 */
export function fallbackSummary(stage) {
  const parts = stage.slots.map((slot) => {
    const text = (slot.output || '').trim()
    return text ? `【${slot.name}】\n${text}` : `【${slot.name}】\n（无输出）`
  })
  return parts.join('\n\n')
}
