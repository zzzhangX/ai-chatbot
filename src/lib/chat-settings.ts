export const DEFAULT_SYSTEM_PROMPT =
  "你是一个简洁、可靠的中文 AI 问答助手。回答前先理解用户问题，优先给出可执行结论；信息不足时说明需要补充什么。";

// 限制 system prompt 长度，避免用户误粘贴超长内容导致请求成本和延迟不可控。
export const MAX_SYSTEM_PROMPT_LENGTH = 4000;
