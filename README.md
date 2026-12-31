# dsh-workflow-orchestrator

DSH（DeepSeek Harness）多 Agent 协作编排插件：在本地 DSH Web 工作台内提供

- **Agent 管理**：6 个预置 Agent 角色（全局调度 / 技术方案 / 前端开发 / 后端开发 / CR 审查 / 测试验证）、公共共享上下文层（公共 AGENTS.md、公共 Skills、公共 MCP、默认全局调度 Agent）、Harness 状态栏（DSH / Claude Code / Codex CLI / Antigravity / OpenCode / 自定义 CLI，可重新探测）、测试 Agent。
- **Workflows**：模版广场 + 执行记录；可视化画布与结构化表单双视图编排模版；「使用此模版」发起运行；运行监控（分阶段人工确认、并行槽位、分发指令、日志、工具调用、产出文件、阶段矫正 Agent 对话、从任意阶段重跑、最终交付总结、全局调度时间线、运行内「调整 Agent 配置」面板）。

## 安装与启用

插件已通过 DSH 插件命令安装到 `web` profile：

```bash
dsh plugin --profile web add /Users/yiyihu/Desktop/Items/dsh-workflow-orchestrator
```

安装会做两件事：在 `~/.dsh/profiles/web/package.json` 写入依赖（`link:` 指向本目录）并把包名加入 `dsh.profile.bundles`；插件自带的 `cordis.patch.yml` 向配置中插入一行 `id: workflow-orchestrator` 的插件。

**启用**：重启 `dsh web` 后，左侧栏出现「Agent 管理」与「Workflows」两个入口，底部出现「Workflow 任务」块（宽侧栏下显示运行中/待确认/历史计数与任务卡片，点击可直达运行监控）。Client 端产物 `client.js` 由宿主在启动时读取，修改 `client-src/` 后需 `npm run build:client` 并重启 `dsh web` 才生效。

## 数据目录

默认 `$DSH_HOME/workflow-orchestrator`（即 `~/.dsh/workflow-orchestrator`），可通过插件配置 `dataDir` 覆盖：

| 路径 | 说明 |
| --- | --- |
| `state.json` | 全部业务状态：agents / sharedContext / templates / runs（首次启动由 `lib/seed.js` 写入预置配置） |
| `workspaces/<runId>/NN-阶段名/` | 每次运行的工作区，每个阶段一个 `NN-阶段名` 目录，槽位 Agent 在此落盘产出；删除运行记录时保留 |
| `harness-cache.json` | Harness 探测结果缓存（5 分钟 TTL） |
| `isolated-homes/<agentId>/` | 勾选「隔离配置目录」的 Agent 的独立配置目录 |
| `tmp/` | 临时覆盖配置（dsh headless 子进程的 `--patch` overlay，用完即删） |

插件配置（`cordis.patch.yml` 中该行的 `config`）：

- `dataDir`：数据目录，默认 `$DSH_HOME/workflow-orchestrator`
- `customCliCommand`：自定义 CLI Harness 的探测命令，留空时状态栏显示「未配置」

## 目录结构

```
index.js              宿主入口：加载状态、创建 harness/executor/engine、注册 API
cordis.patch.yml      插件配置补丁（插入 workflow-orchestrator 行）
client.js             构建产物：Web Client 单文件（由 scripts/build-client.mjs 拼接 client-src/*.js）
client-src/
  00-utils.js         API 封装、图标、基础控件、Modal、轮询 hooks、导航桥
  05-styles.js        全部样式（.wfo-*，含深色主题覆盖）
  10-agent-page.js    Agent 管理页 + 公共共享上下文层
  20-workflows-page.js 模版广场 / 执行记录 / 模版编辑器（表单 + 画布）/ 使用此模版弹窗
  30-run-monitor.js   运行监控：阶段详情、槽位卡片、确认弹窗、矫正对话、最终总结、时间线
  35-run-agents-panel.js 运行内 Agent 配置面板：换绑已有 Agent，覆盖模型 / 执行方式 / 上下文
  40-sidebar.js       侧栏入口、Workflow 任务块、主面板注册
lib/
  seed.js             预置 Agent / 公共 AGENTS.md / 预置 4 阶段模版
  store.js            StateStore：state.json 读写（防抖 + 原子写入）、字段归一化
  engine.js           运行引擎：启动、阶段规划、并行/串行槽位、汇总、产物扫描、确认、中止、重跑、矫正对话、重启恢复
  executor.js         Agent 执行适配器：DSH 直连推理 / DSH headless 完整 Agent / Claude Code / Codex CLI / OpenCode / Antigravity / 自定义 CLI
  prompts.js          提示词构造：系统提示、落盘要求、上游产物、规划、汇总、矫正、规划 JSON 解析
  harness.js          Harness 版本探测、Skills 扫描、DSH 工作区列表、模型目录
  api.js              宿主 HTTP API（/dsh-workflow-orchestrator/api/*）
scripts/build-client.mjs  把 client-src/*.js 包进 __ModuleLoader__ 工厂并输出 client.js
test/                 node --test 单元测试（引擎规则 + API 路由）
```

## Agent 执行方式

每个 Agent 可配置 `harness`、`provider`、`model`、`executionMode`、`reasoningEffort`、`cli`（skipPermissions / timeoutSec / extraArgs / customCommand / isolatedConfigDir）、`instructions`、`skills`、`mcpServers`、`inheritContext`。

- **DSH · 直连推理（direct）**：通过宿主 `llm` 服务 `stream()` 直接调用模型，只返回文本、没有文件/终端工具（与产品画像现状一致：此类 Agent 不会落盘产出）。尊重 `reasoningEffort`。
- **DSH · 完整 Agent（agent）**：拉起 `dsh --profile headless --json --approval-policy never --permission-mode danger-full-access` 子进程（自带文件/终端/搜索工具、自动免审批），cwd 为阶段产出目录；通过临时 `--patch` overlay 启用凭据服务并复用 web profile 的 `llm-pi-ai` providers 与默认模型；支持 `--session-id` 续聊（矫正对话复用会话）。
- **Claude Code**：`claude -p --output-format stream-json --verbose [--model] [--dangerously-skip-permissions] [--resume id]`，prompt 走 stdin。
- **Codex CLI**：`codex exec --json --skip-git-repo-check [-m model] [--dangerously-bypass-approvals-and-sandbox] -`；续聊 `codex exec resume`。
- **OpenCode**：`opencode run <prompt> [--model m]`。
- **Antigravity**：`antigravity -p <prompt> [--model m] [--dangerously-skip-permissions]`。
- **自定义 CLI**：按命令模板替换 `{prompt}` `{model}` `{provider}` `{cwd}` 后经 `/bin/sh -c` 执行。

所有外部 CLI 都受 `cli.timeoutSec` 超时约束；`cli.isolatedConfigDir` 为真时把各自的配置环境变量指向 `dataDir/isolated-homes/<agentId>`（dsh → `DSH_HOME`，Claude Code → `CLAUDE_CONFIG_DIR`，Codex → `CODEX_HOME`，OpenCode → `XDG_CONFIG_HOME`，自定义 CLI → `HOME`）。

## 业务规则摘要（实现于 `lib/engine.js`）

- 运行状态：`pending / running / awaiting_confirmation / completed / failed / cancelled`；阶段与槽位同构。
- 阶段流程：规划（全局调度 Agent 输出 `{plan, tasks:[{slotId,prompt}]}`，失败或非 JSON 时降级为按槽位职责的默认分发指令）→ 槽位执行（`parallel` 用 `Promise.allSettled`，任一失败即中止其余并置阶段失败；非并行则串行并把前序槽位输出附给后续槽位）→ 多槽位时调度 Agent 汇总（失败时降级拼接）→ 扫描 `outputDir` 产物 → 进入 `awaiting_confirmation`。
- 确认闸门：`confirm` 仅在 `awaiting_confirmation` 时可用（可带验收备注）；最后阶段确认后运行 `completed` 并写 `finalSummary`；否则进入下一阶段。
- 阶段矫正 Agent：仅对非 `pending` 阶段开放；运行 `failed/cancelled` 时拒绝；同一阶段 busy 时 409；历史最多 200 条消息；复用会话；上下文包含阶段信息、分发指令、槽位输出、当前产物清单与产出目录。
- 重跑：运行中不可重跑；`awaiting_confirmation` 下只能从当前待确认阶段重跑（不能回溯）；原模版已删除则拒绝；重跑清空该阶段及之后所有阶段（保留矫正对话历史），不清空工作区已有文件（非破坏性）；有矫正对话进行中时拒绝。
- 运行内 Agent 配置调整（`updateRunAgents`）：针对单次运行替换全局调度 Agent 或任一阶段槽位的 Agent 快照——`agentId` 变更时以 Agent 库中该 Agent 的配置为底，再合并 `snapshot` 中的执行字段（provider / model / reasoningEffort / harness / executionMode / inheritContext / instructions / skills / mcpServers / cli）。只改本次运行快照，不改 Agent 库与模版；保存后新启动的阶段、从阶段重跑与阶段矫正对话立即使用新配置，已在执行中的槽位不受影响。换绑不存在的 Agent、未知阶段或槽位返回 404，空调整返回 400。每次调整写入全局调度时间线。
- 中止：`running/awaiting_confirmation` 可中止，运行/阶段/槽位置 `cancelled`，矫正对话复位为 idle。
- 重启恢复：`running` → `cancelled`（提示「应用重启导致运行中断，可从阶段重跑恢复」）；`awaiting_confirmation` 保持不变；busy 的矫正对话复位。
- 运行历史最多保留 100 条；运行日志最多 500 条、槽位日志 500 条、槽位工具调用 200 条。
- 模版删除不影响已有运行（运行持有阶段/槽位/Agent 快照），但之后无法从该运行重跑（「原模版已不存在，无法重跑」）。

## HTTP API（`/dsh-workflow-orchestrator/api`）

沿用 DSH webServer 的登录态鉴权（与页面同一 cookie）。除 GET 外均为 JSON body。

| 方法与路径 | 说明 |
| --- | --- |
| `GET /meta` | harnesses、模型目录、skills、DSH 工作区、计数、dataDir |
| `POST /probe` | 重新探测 Harness 版本 |
| `GET /summary` | 运行计数、运行中卡片（最多 3）、最新运行（侧栏用） |
| `GET /agents` · `POST /agents` | 列表 / 新建 |
| `PUT /agents/:id` · `DELETE /agents/:id` | 更新 / 删除（已有运行与模版持有快照，不受影响） |
| `POST /agents/:id/test` | 测试 Agent：`{prompt, cwd?}` → `{ok, text, sessionId, logs, toolCalls, durationMs, error?}` |
| `GET /shared-context` · `PUT /shared-context` | 公共共享上下文（`agentsMd`, `skills`, `mcpServers`, `defaultOrchestratorAgentId`） |
| `GET /templates` · `POST /templates` | 列表 / 新建（不带 `stages` 时生成两阶段骨架：技术文档 1 槽位 + 开发 2 槽位并行） |
| `GET/PUT/DELETE /templates/:id` | 详情 / 更新 / 删除 |
| `POST /templates/:id/duplicate` | 复制（名称加「（副本）」，重新生成 id） |
| `GET /runs` | 执行记录列表（含阶段名、并行标记、进度、调度 Agent 名） |
| `POST /runs` | 发起运行：`{templateId, title?, requirement, targetWorkspace, orchestratorAgentId?}` |
| `GET /runs/:id` · `DELETE /runs/:id` | 运行详情 `{run, templateExists}` / 删除记录（保留工作区文件） |
| `POST /runs/:id/confirm` | `{note?}` 确认当前阶段 |
| `POST /runs/:id/abort` | 中止运行 |
| `POST /runs/:id/rerun` | `{stageIndex}` 从指定阶段重跑 |
| `PUT /runs/:id/agents` | 调整本次运行的 Agent 配置：`{orchestrator?: {agentId?, snapshot?}, slots?: [{stageIndex, slotId, agentId?, snapshot?}]}` |
| `GET /runs/:id/stages/:idx/messages` | 矫正对话：`{messages, status, error}` |
| `POST /runs/:id/stages/:idx/messages` | `{text}` 发送矫正消息（busy 时 409） |

错误统一返回 `{ok: false, error: string}`，业务校验错误 4xx，未知路由 404。

## 预置配置与对产品画像的适配说明

- 6 个 Agent 的名称、角色、描述、颜色、指令、Skills（测试验证 Agent 带 `agents:life-marketing-test-cases`）、CLI 选项与公共 AGENTS.md 文本、预置模版「全流程研发协作（文档 ⇒ 并行开发 ⇒ 联调/CR ⇒ 测试）」的四阶段拓扑均按产品画像写入 `lib/seed.js`。
- 画像中的模型路由 `traex / DeepSeek-V4.1-Flash-1214` 在本机 DSH web profile 的模型目录中不存在，预置 Agent 因此改用本机实际存在的 `tokenbank / DeepSeek-V4.1-Flash`（其余字段不变）。可在 Agent 编辑器中随时切换 provider/model。
- 本机 `tokenbank` 账户当前返回 `402 Account balance exhausted`，真实运行验证使用了本机可用的 `kimi-coding / kimi-for-coding` 临时 Agent（验证后已清理）。
- Skills 与 MCP 配置当前作为提示词提示（可用专属 Skills 列表）与配置保存，不直接注入到模型工具列表；DSH 直连推理模式本身不带工具。

## 开发

```bash
pnpm install                 # 安装 @deepseek-ai/schemastery（peer: @deepseek-ai/cordis 由 DSH 提供）
npm run build:client         # 拼接 client-src/*.js → client.js（并做 node --check 语法检查）
npm test                     # node --test test/*.test.mjs，共 19 个用例
```

测试不依赖真实模型：`test/engine.test.mjs` 用假的 `invokeAgent` 覆盖阶段流转、并行、失败、确认、中止、重跑、矫正对话、恢复等规则；`test/api.test.mjs` 用假的 webServer 覆盖路由与校验。

本地手工验证插件时可另起一个实例，不影响正在运行的 `dsh web`：

```bash
dsh --profile web --no-open --port 0
# 日志中会打印 http://127.0.0.1:<port>/?token=<TOKEN>
```
