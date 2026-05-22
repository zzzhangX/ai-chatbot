# AI Chatbot Project Context

> 本文件用于给新的 AI/开发代理快速建立项目上下文，减少每次新对话都重新扫描仓库的成本。  
> 如果实际代码与本文冲突，以代码为准，并在修改相关逻辑时同步更新本文。

## 项目定位

这是一个中文 AI 问答助手，基于 Next.js App Router、React、TypeScript、Tailwind CSS 和 Vercel AI SDK 构建。

当前核心能力：

- 基础聊天 UI。
- 流式模型回复。
- 自定义系统提示词。
- 清空对话、停止生成、重新生成最后一次回答。
- 支持 Kimi、DeepSeek、OpenAI 及其他 OpenAI-compatible 模型接口。
- 服务端工具调用：
  - 获取当前时间。
  - 查询城市天气。
  - 安全计算数学表达式。
  - 根据天气生成跑步训练计划。

## 技术栈

- Next.js `16.2.6`
- React `19.2.4`
- TypeScript `^5`
- Tailwind CSS `^4`
- AI SDK：
  - `ai`
  - `@ai-sdk/react`
  - `@ai-sdk/openai`

重要提醒：

- 这是 Next.js 16 项目。修改 Next.js API、路由、配置或构建行为前，先查看 `node_modules/next/dist/docs/` 中对应文档，避免沿用旧版本经验。
- 不要随意引入新依赖。当前功能主要依赖 Next.js、React、Tailwind 和 AI SDK 已有能力。

## 常用命令

```bash
npm run dev
npm run lint
npm run build
```

环境变量初始化：

```bash
cp .env.example .env.local
```

真实密钥只放在 `.env.local`，不要提交。

## 环境变量

推荐统一使用：

```bash
AI_PROVIDER=deepseek
AI_API_KEY=sk-your-api-key
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-v4-flash
```

兼容旧变量：

- `DEEPSEEK_API_KEY`
- `DEEPSEEK_MODEL`
- `KIMI_API_KEY`
- `KIMI_MODEL`
- `MOONSHOT_API_KEY`
- `MOONSHOT_MODEL`
- `OPENAI_API_KEY`
- `OPENAI_MODEL`

配置解析入口在 `src/lib/ai-config.ts`。

## 目录结构

```text
src/
  app/
    api/chat/route.ts       # 服务端聊天接口，负责请求校验、模型调用、工具调用和流式响应
    globals.css             # 全局主题变量和 Tailwind 入口
    layout.tsx              # 根布局、字体、页面 metadata
    page.tsx                # 首页入口，渲染 ChatShell
  components/chat/
    chat-shell.tsx          # 聊天页面主状态容器
    chat-composer.tsx       # 输入框、发送、停止、重生成
    chat-header.tsx         # 顶部区域和清空入口
    message-list.tsx        # 消息列表和空状态切换
    chat-message.tsx        # 单条消息展示
    message-content.tsx     # 轻量 Markdown/代码块/表格渲染
    empty-state.tsx         # 初始示例问题
    system-prompt-panel.tsx # 系统提示词编辑面板
    error-notice.tsx        # 错误提示与重试入口
    chat-data.ts            # 示例问题等静态数据
  lib/
    ai-config.ts            # 模型 Provider、baseURL、model、API Key 解析
    ai-tools.ts             # AI SDK 工具定义和工具执行逻辑
    chat-settings.ts        # 默认系统提示词和长度限制
  types/
    chat.ts                 # UIMessage metadata 类型
```

## 核心数据流

1. `src/app/page.tsx` 渲染 `ChatShell`。
2. `ChatShell` 使用 `useChat` 和 `DefaultChatTransport` 连接 `/api/chat`。
3. 用户发送消息时，前端会把完整 `messages` 和当前 `systemPrompt` 一起提交给服务端。
4. `src/app/api/chat/route.ts` 校验请求体，读取模型配置，调用 `streamText`。
5. `streamText` 使用：
   - `createChatModel()` 返回的 chat model。
   - `convertToModelMessages(messages)` 转换前端消息历史。
   - `chatTools` 注册服务端工具。
   - `stepCountIs(4)` 给工具调用和最终回答留出多步生成空间。
6. 服务端通过 `toUIMessageStreamResponse` 返回 UI Message Stream。
7. 前端根据 `status`、`messages`、`error` 更新聊天界面。

## 服务端聊天接口

入口：`src/app/api/chat/route.ts`

主要职责：

- 生成 `requestId`，便于日志排查。
- 校验 `messages` 必须是数组。
- 调用 `createChatModel()` 读取模型配置。
- 处理系统提示词，最长使用 `MAX_SYSTEM_PROMPT_LENGTH`。
- 注入工具调用规则 `TOOL_WORKFLOW_PROMPT`：
  - 跑步/户外训练建议必须先查天气。
  - 天气适合时才生成户外跑步计划。
  - 最终回答按 Markdown 输出。
- 处理流式输出 metadata：
  - start 阶段写入模型、服务商、请求 ID。
  - finish 阶段写入耗时、token 用量、结束原因。
- 捕获请求解析、模型配置、流式生成错误并返回中文提示。

修改建议：

- 新增工具时优先改 `src/lib/ai-tools.ts`，再在 `TOOL_WORKFLOW_PROMPT` 中补充必要的调用规则。
- 不要在接口错误里暴露 API Key、完整请求头或其他敏感信息。
- 保持返回给用户的错误为中文、简洁、可操作。

## 模型配置

入口：`src/lib/ai-config.ts`

逻辑概览：

- `getRawModelName()` 按优先级读取模型名。
- `getProviderName()` 根据显式 `AI_PROVIDER`、API Key 或模型名前缀推断服务商。
- `getAIConfig()` 组装 `apiKey`、`baseURL`、`modelName`、`providerName`。
- `createChatModel()` 使用 `createOpenAI()` 创建 OpenAI-compatible provider，再返回 `provider.chat(modelName)`。

设计原因：

- DeepSeek、Kimi 和 OpenAI 都可以走 OpenAI-compatible chat completions。
- 统一 `AI_*` 环境变量，减少不同服务商切换时的代码改动。
- 兼容旧变量，避免已有 `.env.local` 失效。

## 工具调用

入口：`src/lib/ai-tools.ts`

已注册工具：

- `getCurrentTime`
  - 返回服务器当前时间。
  - 固定用 `Asia/Shanghai` 格式化，避免模型自行猜时区。
- `getWeather`
  - 使用 Open-Meteo geocoding 和 forecast API。
  - 支持 `today`、`tomorrow`、`今天`、`明天`、`YYYY-MM-DD`。
  - 外部 API 失败时返回结构化错误，不直接中断整次聊天。
- `generateRunningPlan`
  - 基于模型已经完成的适跑判断生成结构化训练计划。
  - 时长限制在 10 到 120 分钟。
  - 根据高温、风大、降水概率补充注意事项。
- `calculateExpression`
  - 使用自定义 `ExpressionParser`，不使用 `eval`。
  - 只允许数字、空格、括号和 `+ - * / % ^`。
  - 限制表达式长度、指数和结果范围，防止极端输入拖垮服务端。

修改建议：

- 工具入参必须通过 `jsonSchema` 明确约束。
- 外部接口工具优先返回 `{ ok: false, error }`，让模型向用户解释失败原因。
- 涉及用户安全或建议类能力时，工具结果要保留足够依据，方便最终回答解释。

## 前端状态与组件

主入口：`src/components/chat/chat-shell.tsx`

关键状态：

- `input`：当前输入框内容。
- `systemPrompt`：当前系统提示词。
- `messages`：AI SDK 管理的 UI 消息列表。
- `status`：`submitted`、`streaming`、`ready`、`error` 等生成状态。
- `error`：请求或流式生成错误。

关键交互：

- Enter 发送，Shift + Enter 换行。
- 中文输入法组合输入期间不触发 Enter 发送。
- 正在生成时可以停止。
- 有用户消息时可以重新生成最后一次回答。
- 清空对话时会先停止正在进行的生成，再清空浏览器内状态。

组件职责：

- `ChatShell`：组合页面、管理状态、连接 API。
- `ChatComposer`：输入和操作按钮。
- `MessageList`：消息列表、空状态、连接中状态。
- `ChatMessage`：单条消息和 metadata 展示。
- `MessageContent`：轻量 Markdown 渲染。
- `SystemPromptPanel`：系统提示词编辑与重置。

## Markdown 渲染

入口：`src/components/chat/message-content.tsx`

当前是轻量自研渲染，不依赖完整 Markdown 库。

支持：

- 围栏代码块。
- 行内代码。
- 粗体。
- 1 到 4 级标题。
- 分割线。
- 有序/无序列表。
- 简单 Markdown 表格。
- 普通段落。

注意：

- 解析能力不是完整 Markdown 规范。
- 如果后续需要链接、嵌套列表、引用、HTML sanitization 等能力，再评估是否引入成熟 Markdown 渲染库。
- 当前项目没有引入 Markdown 依赖，改动时不要为了小需求直接增加重依赖。

## 样式约定

入口：`src/app/globals.css`

- Tailwind CSS 通过 `@import "tailwindcss"` 引入。
- 主题颜色主要使用 CSS 变量，例如：
  - `--app-bg`
  - `--app-fg`
  - `--muted-fg`
  - `--accent`
  - `--assistant-bubble`
  - `--user-bubble`
- 组件内大量使用 Tailwind 任意值语法，例如 `bg-(--app-bg)`。

修改建议：

- 新增视觉样式优先复用全局 CSS 变量。
- 保持中文聊天产品的简洁、稳定、可读风格。
- 不要把页面重构成复杂营销页；首屏就是实际聊天应用。

## 类型约定

入口：`src/types/chat.ts`

- `ChatUIMessage` 基于 AI SDK `UIMessage<ChatMessageMetadata>`。
- metadata 字段包括：
  - `createdAt`
  - `durationMs`
  - `finishReason`
  - `inputTokens`
  - `outputTokens`
  - `totalTokens`
  - `model`
  - `provider`
  - `requestId`

新增消息元数据时：

- 先更新 `ChatMessageMetadata`。
- 再更新服务端 `messageMetadata`。
- 最后更新前端展示组件，避免类型和 UI 脱节。

## 常见修改入口

- 改模型默认值或服务商推断：`src/lib/ai-config.ts`
- 改默认系统提示词：`src/lib/chat-settings.ts`
- 改聊天 API 行为：`src/app/api/chat/route.ts`
- 新增 AI 工具：`src/lib/ai-tools.ts`
- 改主页面状态逻辑：`src/components/chat/chat-shell.tsx`
- 改输入框交互：`src/components/chat/chat-composer.tsx`
- 改消息渲染：`src/components/chat/message-content.tsx`
- 改空状态示例问题：`src/components/chat/chat-data.ts`
- 改整体主题色：`src/app/globals.css`

## 开发约束

- 先分析需求和现有实现，再改代码。
- 优先小范围修改，不做无关重构。
- 保持 TypeScript 严格类型，不用 `any` 绕过问题。
- 关键逻辑保留简洁中文注释，解释为什么这样做。
- 前端改动要考虑加载中、错误、空数据、重复提交、停止生成等状态。
- 后端改动要考虑参数校验、外部接口失败、敏感信息隐藏和统一错误提示。
- 不提交 `.env.local`、API Key、token 或真实用户数据。
- 修改 Next.js 相关 API 前先查本项目安装版本对应文档。

## 验证清单

文档或纯类型改动：

```bash
npm run lint
```

涉及运行时、API、工具调用或构建配置：

```bash
npm run lint
npm run build
```

人工验证建议：

- 启动 `npm run dev`。
- 打开 `http://localhost:3000`。
- 验证基础对话。
- 验证停止生成。
- 验证重新生成。
- 验证清空对话。
- 验证系统提示词修改后会随请求发送。
- 用以下问题验证工具调用：
  - `现在几点？`
  - `帮我查一下上海天气`
  - `计算 (12 + 8) * 3 / 2`
  - `帮我判断明天东京适不适合跑步，如果适合，帮我生成一个 30 分钟训练计划`

