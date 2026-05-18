import { createOpenAI } from "@ai-sdk/openai";

const DEEPSEEK_BASE_URL = "https://api.deepseek.com";
const KIMI_BASE_URL = "https://api.moonshot.cn/v1";
const OPENAI_BASE_URL = "https://api.openai.com/v1";

function getRawModelName() {
  return (
    process.env.AI_MODEL ??
    process.env.KIMI_MODEL ??
    process.env.MOONSHOT_MODEL ??
    process.env.DEEPSEEK_MODEL ??
    process.env.OPENAI_MODEL
  );
}

function getProviderName() {
  const modelName = getRawModelName()?.trim().toLowerCase();
  let inferredProvider = "openai";

  if (
    process.env.KIMI_API_KEY ||
    process.env.MOONSHOT_API_KEY ||
    modelName?.startsWith("kimi") ||
    modelName?.startsWith("moonshot")
  ) {
    inferredProvider = "kimi";
  }

  if (process.env.DEEPSEEK_API_KEY || modelName?.startsWith("deepseek")) {
    inferredProvider = "deepseek";
  }

  return (process.env.AI_PROVIDER ?? inferredProvider).trim().toLowerCase();
}

export function getAIConfig() {
  const providerName = getProviderName();
  const isDeepSeek = providerName === "deepseek";
  const isKimi = providerName === "kimi" || providerName === "moonshot";
  const apiKey =
    process.env.AI_API_KEY ??
    process.env.KIMI_API_KEY ??
    process.env.MOONSHOT_API_KEY ??
    process.env.DEEPSEEK_API_KEY ??
    process.env.OPENAI_API_KEY;
  const baseURL =
    process.env.AI_BASE_URL ??
    (isDeepSeek
      ? process.env.DEEPSEEK_BASE_URL
      : isKimi
        ? process.env.KIMI_BASE_URL ?? process.env.MOONSHOT_BASE_URL
        : process.env.OPENAI_BASE_URL) ??
    (isDeepSeek ? DEEPSEEK_BASE_URL : isKimi ? KIMI_BASE_URL : OPENAI_BASE_URL);
  const modelName =
    getRawModelName() ??
    (isDeepSeek ? "deepseek-v4-flash" : isKimi ? "kimi-k2.6" : "gpt-5.4-mini");

  return {
    apiKey,
    baseURL,
    modelName,
    providerName,
  };
}

export function createChatModel() {
  const { apiKey, baseURL, modelName, providerName } = getAIConfig();

  if (!apiKey) {
    return {
      error:
        "服务端缺少模型 API Key，请配置 AI_API_KEY、KIMI_API_KEY、DEEPSEEK_API_KEY 或 OPENAI_API_KEY。",
    } as const;
  }

  const provider = createOpenAI({
    apiKey,
    baseURL,
    name: providerName,
  });

  return {
    model: provider.chat(modelName),
    modelName,
    providerName,
  } as const;
}
