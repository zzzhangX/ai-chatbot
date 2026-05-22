# AI 问答助手

基于 Next.js App Router、Vercel AI SDK、OpenAI-compatible API、TypeScript 和 Tailwind CSS 的基础聊天应用。已支持：

- 基础聊天 UI
- Kimi / DeepSeek / OpenAI 模型接口
- 流式输出
- 服务端工具调用：当前时间、城市天气、数学表达式计算
- 清空对话
- 重新生成最后一次回答
- 停止当前生成

## Getting Started

先配置环境变量：

```bash
cp .env.example .env.local
```

然后在 `.env.local` 中填写真实的模型配置。

DeepSeek 示例：

```bash
AI_PROVIDER=deepseek
AI_API_KEY=sk-your-deepseek-api-key
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-v4-flash
```

Kimi 示例：

```bash
AI_PROVIDER=kimi
AI_API_KEY=sk-your-kimi-api-key
AI_BASE_URL=https://api.moonshot.cn/v1
AI_MODEL=kimi-k2.6
```

OpenAI 示例：

```bash
AI_PROVIDER=openai
AI_API_KEY=sk-your-openai-api-key
AI_BASE_URL=https://api.openai.com/v1
AI_MODEL=gpt-5.4-mini
```

如果服务商接口地址或模型名变化，替换 `AI_BASE_URL` 和 `AI_MODEL` 即可。

启动开发服务：

```bash
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000) 查看页面。

## 主要文件

- `src/app/page.tsx`：聊天界面、输入框、清空、停止生成、重新生成。
- `src/app/api/chat/route.ts`：流式聊天接口，负责请求校验、模型调用和流式响应。
- `src/lib/ai-config.ts`：模型 Provider 配置，支持 Kimi、DeepSeek 和 OpenAI。
- `src/app/globals.css`：全局主题变量和基础样式。

## 验证

```bash
npm run lint
npm run build
```

如果要验证真实对话，请确保 `.env.local` 中存在可用的 `AI_API_KEY`，并在修改环境变量后重启开发服务。

可在聊天框中输入这些问题验证工具调用：

- `现在几点？`
- `帮我查一下上海天气`
- `计算 (12 + 8) * 3 / 2`
- `帮我判断明天东京适不适合跑步，如果适合，帮我生成一个 30 分钟训练计划`
