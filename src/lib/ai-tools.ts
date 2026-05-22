import { jsonSchema, tool } from "ai";

const MAX_EXPRESSION_LENGTH = 120;
const MAX_ABS_RESULT = 1e100;

type WeatherCityInput = {
  city: string;
  date?: string;
};

type CalculateExpressionInput = {
  expression: string;
};

type GenerateRunningPlanInput = {
  city: string;
  date: string;
  durationMinutes: number;
  goal?: string;
  precipitationProbability?: number | null;
  suitabilityReason: string;
  suitable: boolean;
  temperature?: number | null;
  weatherSummary: string;
  windSpeed?: number | null;
};

type GeocodingPlace = {
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
  name: string;
  timezone?: string;
};

type GeocodingResponse = {
  results?: GeocodingPlace[];
};

type WeatherResponse = {
  current?: {
    apparent_temperature?: number;
    is_day?: number;
    precipitation?: number;
    relative_humidity_2m?: number;
    temperature_2m?: number;
    time?: string;
    weather_code?: number;
    wind_direction_10m?: number;
    wind_speed_10m?: number;
  };
  current_units?: Record<string, string>;
  daily?: {
    precipitation_probability_max?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    time?: string[];
    weather_code?: number[];
    wind_speed_10m_max?: number[];
  };
  daily_units?: Record<string, string>;
  timezone?: string;
};

const weatherCodeText: Record<number, string> = {
  0: "晴朗",
  1: "大部晴朗",
  2: "局部多云",
  3: "阴天",
  45: "雾",
  48: "雾凇",
  51: "小毛毛雨",
  53: "中等毛毛雨",
  55: "强毛毛雨",
  56: "冻毛毛雨",
  57: "强冻毛毛雨",
  61: "小雨",
  63: "中雨",
  65: "大雨",
  66: "冻雨",
  67: "强冻雨",
  71: "小雪",
  73: "中雪",
  75: "大雪",
  77: "雪粒",
  80: "小阵雨",
  81: "中等阵雨",
  82: "强阵雨",
  85: "小阵雪",
  86: "强阵雪",
  95: "雷暴",
  96: "雷暴伴小冰雹",
  99: "雷暴伴强冰雹",
};

class ExpressionParser {
  private index = 0;

  constructor(private readonly input: string) {}

  parse() {
    const value = this.parseAdditive();
    this.skipSpaces();

    if (this.index < this.input.length) {
      throw new Error(`表达式在第 ${this.index + 1} 个字符附近不合法。`);
    }

    return this.assertFinite(value);
  }

  private parseAdditive(): number {
    let value = this.parseMultiplicative();

    while (true) {
      this.skipSpaces();

      if (this.consume("+")) {
        value = this.assertFinite(value + this.parseMultiplicative());
        continue;
      }

      if (this.consume("-")) {
        value = this.assertFinite(value - this.parseMultiplicative());
        continue;
      }

      return value;
    }
  }

  private parseMultiplicative(): number {
    let value = this.parsePower();

    while (true) {
      this.skipSpaces();

      if (this.consume("*")) {
        value = this.assertFinite(value * this.parsePower());
        continue;
      }

      if (this.consume("/")) {
        const divisor = this.parsePower();

        if (divisor === 0) {
          throw new Error("除数不能为 0。");
        }

        value = this.assertFinite(value / divisor);
        continue;
      }

      if (this.consume("%")) {
        const divisor = this.parsePower();

        if (divisor === 0) {
          throw new Error("取余的除数不能为 0。");
        }

        value = this.assertFinite(value % divisor);
        continue;
      }

      return value;
    }
  }

  private parsePower(): number {
    const base = this.parseUnary();
    this.skipSpaces();

    if (!this.consume("^")) {
      return base;
    }

    const exponent = this.parsePower();

    // 控制指数范围，避免模型传入极端表达式导致服务端计算出 Infinity。
    if (Math.abs(exponent) > 1000) {
      throw new Error("指数绝对值不能超过 1000。");
    }

    return this.assertFinite(base ** exponent);
  }

  private parseUnary(): number {
    this.skipSpaces();

    if (this.consume("+")) {
      return this.parseUnary();
    }

    if (this.consume("-")) {
      return this.assertFinite(-this.parseUnary());
    }

    return this.parsePrimary();
  }

  private parsePrimary(): number {
    this.skipSpaces();

    if (this.consume("(")) {
      const value = this.parseAdditive();
      this.skipSpaces();

      if (!this.consume(")")) {
        throw new Error("缺少右括号。");
      }

      return value;
    }

    return this.parseNumber();
  }

  private parseNumber(): number {
    this.skipSpaces();

    const start = this.index;

    while (this.index < this.input.length) {
      const char = this.input[this.index];

      if (!/[0-9.]/.test(char)) {
        break;
      }

      this.index += 1;
    }

    const raw = this.input.slice(start, this.index);

    if (!raw || raw === "." || raw.split(".").length > 2) {
      throw new Error(`第 ${start + 1} 个字符附近需要一个数字。`);
    }

    return this.assertFinite(Number(raw));
  }

  private consume(char: string) {
    if (this.input[this.index] !== char) {
      return false;
    }

    this.index += 1;
    return true;
  }

  private skipSpaces() {
    while (/\s/.test(this.input[this.index] ?? "")) {
      this.index += 1;
    }
  }

  private assertFinite(value: number) {
    if (!Number.isFinite(value) || Math.abs(value) > MAX_ABS_RESULT) {
      throw new Error("计算结果超出可安全处理范围。");
    }

    return value;
  }
}

function calculateExpression(expression: string) {
  const normalizedExpression = expression.trim();

  if (!normalizedExpression) {
    throw new Error("表达式不能为空。");
  }

  if (normalizedExpression.length > MAX_EXPRESSION_LENGTH) {
    throw new Error(`表达式长度不能超过 ${MAX_EXPRESSION_LENGTH} 个字符。`);
  }

  if (!/^[\d+\-*/%^().\s]+$/.test(normalizedExpression)) {
    throw new Error("表达式只能包含数字、空格、括号和 + - * / % ^ 运算符。");
  }

  return new ExpressionParser(normalizedExpression).parse();
}

function formatDateInTimezone(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone,
    year: "numeric",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("日期格式化失败。");
  }

  return `${year}-${month}-${day}`;
}

function resolveWeatherDate(date: string | undefined, timeZone: string) {
  const normalizedDate = date?.trim().toLowerCase();

  if (!normalizedDate || normalizedDate === "today" || normalizedDate === "今天") {
    return {
      forecastDate: formatDateInTimezone(new Date(), timeZone),
      label: "今天",
      mode: "current" as const,
    };
  }

  if (normalizedDate === "tomorrow" || normalizedDate === "明天") {
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

    return {
      forecastDate: formatDateInTimezone(tomorrow, timeZone),
      label: "明天",
      mode: "forecast" as const,
    };
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate)) {
    return {
      forecastDate: normalizedDate,
      label: normalizedDate,
      mode: "forecast" as const,
    };
  }

  throw new Error("date 只支持 today、tomorrow、今天、明天或 YYYY-MM-DD。");
}

async function fetchJson<T>(url: URL, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    headers: {
      accept: "application/json",
    },
    signal,
  });

  if (!response.ok) {
    throw new Error(`外部服务返回 ${response.status}。`);
  }

  return (await response.json()) as T;
}

function pickDailyForecast(weather: WeatherResponse, forecastDate: string) {
  const daily = weather.daily;
  const dateIndex = daily?.time?.findIndex((item) => item === forecastDate) ?? -1;

  if (!daily || dateIndex < 0) {
    return null;
  }

  const weatherCode = daily.weather_code?.[dateIndex];

  return {
    date: forecastDate,
    precipitationProbability: daily.precipitation_probability_max?.[dateIndex] ?? null,
    summary:
      weatherCode == null ? "未知天气" : (weatherCodeText[weatherCode] ?? "未知天气"),
    temperatureMax: daily.temperature_2m_max?.[dateIndex] ?? null,
    temperatureMin: daily.temperature_2m_min?.[dateIndex] ?? null,
    units: weather.daily_units ?? {},
    weatherCode: weatherCode ?? null,
    windSpeedMax: daily.wind_speed_10m_max?.[dateIndex] ?? null,
  };
}

async function getWeather(city: string, date: string | undefined, signal?: AbortSignal) {
  const normalizedCity = city.trim();

  if (!normalizedCity) {
    throw new Error("城市名称不能为空。");
  }

  const geocodingUrl = new URL(
    "https://geocoding-api.open-meteo.com/v1/search",
  );
  geocodingUrl.searchParams.set("name", normalizedCity);
  geocodingUrl.searchParams.set("count", "1");
  geocodingUrl.searchParams.set("language", "zh");
  geocodingUrl.searchParams.set("format", "json");

  const geocoding = await fetchJson<GeocodingResponse>(geocodingUrl, signal);
  const place = geocoding.results?.[0];

  if (!place) {
    throw new Error(`未找到城市：${normalizedCity}。`);
  }

  const timeZone = place.timezone ?? "Asia/Shanghai";
  const resolvedDate = resolveWeatherDate(date, timeZone);
  const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
  weatherUrl.searchParams.set("latitude", String(place.latitude));
  weatherUrl.searchParams.set("longitude", String(place.longitude));
  weatherUrl.searchParams.set(
    "current",
    [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "wind_speed_10m",
      "wind_direction_10m",
    ].join(","),
  );
  weatherUrl.searchParams.set(
    "daily",
    [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "precipitation_probability_max",
      "wind_speed_10m_max",
    ].join(","),
  );
  weatherUrl.searchParams.set("timezone", "auto");
  weatherUrl.searchParams.set("forecast_days", "3");

  const weather = await fetchJson<WeatherResponse>(weatherUrl, signal);
  const current = weather.current;
  const forecast = pickDailyForecast(weather, resolvedDate.forecastDate);

  if (!current && !forecast) {
    throw new Error(`暂时无法获取 ${normalizedCity} 的实时天气。`);
  }

  const weatherCode = current?.weather_code;

  return {
    ok: true,
    city: normalizedCity,
    date: resolvedDate.forecastDate,
    label: resolvedDate.label,
    location: {
      admin1: place.admin1 ?? "",
      country: place.country ?? "",
      latitude: place.latitude,
      longitude: place.longitude,
      name: place.name,
      timezone: weather.timezone ?? timeZone,
    },
    mode: resolvedDate.mode,
    current:
      current == null
        ? null
        : {
            apparentTemperature: current.apparent_temperature ?? null,
            humidity: current.relative_humidity_2m ?? null,
            isDay: current.is_day === 1,
            observedAt: current.time ?? "",
            precipitation: current.precipitation ?? null,
            summary:
              weatherCode == null
                ? "未知天气"
                : (weatherCodeText[weatherCode] ?? "未知天气"),
            temperature: current.temperature_2m ?? null,
            units: weather.current_units ?? {},
            windDirection: current.wind_direction_10m ?? null,
            windSpeed: current.wind_speed_10m ?? null,
          },
    forecast,
  };
}

function generateRunningPlan({
  city,
  date,
  durationMinutes,
  goal,
  precipitationProbability,
  suitabilityReason,
  suitable,
  temperature,
  weatherSummary,
  windSpeed,
}: GenerateRunningPlanInput) {
  const safeDuration = Math.min(Math.max(Math.round(durationMinutes), 10), 120);

  if (!suitable) {
    return {
      ok: false,
      city,
      date,
      reason: suitabilityReason,
      suggestion: "当前天气条件不适合生成户外跑步训练计划，建议改为室内低冲击训练。",
    };
  }

  const warmup = Math.max(5, Math.round(safeDuration * 0.2));
  const cooldown = Math.max(5, Math.round(safeDuration * 0.17));
  const main = Math.max(1, safeDuration - warmup - cooldown);
  const isHot = temperature != null && temperature >= 28;
  const isWindy = windSpeed != null && windSpeed >= 25;
  const hasRainRisk =
    precipitationProbability != null && precipitationProbability >= 40;

  return {
    ok: true,
    city,
    date,
    durationMinutes: safeDuration,
    goal: goal?.trim() || "轻松有氧跑",
    plan: [
      {
        minutes: warmup,
        phase: "热身",
        instruction: "快走到轻松慢跑，加入踝关节、髋部和肩部动态活动。",
      },
      {
        minutes: main,
        phase: "主训练",
        instruction: isHot
          ? "保持能完整说话的轻松配速，避免冲刺，注意补水。"
          : "以轻松跑为主，中间加入 3 次 30 秒稍快跑，每次后慢跑恢复。",
      },
      {
        minutes: cooldown,
        phase: "放松",
        instruction: "逐步降到快走，结束后做小腿、股四头肌和臀部拉伸。",
      },
    ],
    precautions: [
      `天气：${weatherSummary}，${suitabilityReason}`,
      hasRainRisk ? "有降水概率，路线尽量选择防滑路面并准备轻薄雨具。" : "",
      isWindy ? "风力偏大，优先选择环线或有遮挡路线。" : "",
      isHot ? "气温偏高，降低配速并避开正午时段。" : "",
    ].filter(Boolean),
  };
}

export const chatTools = {
  getCurrentTime: tool({
    description:
      "获取服务器当前日期和时间。适合回答现在几点、今天日期、当前时间等问题。",
    inputSchema: jsonSchema<Record<string, never>>({
      additionalProperties: false,
      properties: {},
      type: "object",
    }),
    execute: () => {
      const now = new Date();

      return {
        ok: true,
        iso: now.toISOString(),
        locale: "Asia/Shanghai",
        // 服务端统一返回中国时区格式，避免模型自行猜测用户所在时区。
        formatted: new Intl.DateTimeFormat("zh-CN", {
          dateStyle: "full",
          timeStyle: "medium",
          timeZone: "Asia/Shanghai",
        }).format(now),
        timestamp: now.getTime(),
      };
    },
  }),
  getWeather: tool({
    description:
      "查询指定城市天气，支持当前天气和未来日期预测。跑步建议、出行建议等任务必须先调用本工具获取天气依据。",
    inputSchema: jsonSchema<WeatherCityInput>({
      additionalProperties: false,
      properties: {
        city: {
          description: "要查询天气的城市名称。",
          minLength: 1,
          type: "string",
        },
        date: {
          description:
            "可选。支持 today、tomorrow、今天、明天或 YYYY-MM-DD。用户问明天时传 tomorrow。",
          type: "string",
        },
      },
      required: ["city"],
      type: "object",
    }),
    execute: async ({ city, date }, { abortSignal }) => {
      try {
        return await getWeather(city, date, abortSignal);
      } catch (error) {
        // 外部接口失败不应中断整次聊天，返回结构化错误让模型向用户解释原因。
        return {
          ok: false,
          city: city.trim(),
          error: error instanceof Error ? error.message : "天气查询失败。",
        };
      }
    },
  }),
  generateRunningPlan: tool({
    description:
      "根据已经查询到的天气和适跑判断，生成跑步训练计划。只有需要训练计划时调用；若用户要求先判断天气，应先调用 getWeather。",
    inputSchema: jsonSchema<GenerateRunningPlanInput>({
      additionalProperties: false,
      properties: {
        city: {
          description: "训练所在城市。",
          minLength: 1,
          type: "string",
        },
        date: {
          description: "训练日期，优先使用 getWeather 返回的 date。",
          minLength: 1,
          type: "string",
        },
        durationMinutes: {
          description: "训练总时长，单位分钟。",
          maximum: 120,
          minimum: 10,
          type: "number",
        },
        goal: {
          description: "训练目标，例如轻松有氧、恢复跑、燃脂。",
          type: "string",
        },
        precipitationProbability: {
          description: "降水概率，来自天气工具，可为空。",
          type: ["number", "null"],
        },
        suitabilityReason: {
          description: "模型基于天气得出的适跑或不适跑理由。",
          minLength: 1,
          type: "string",
        },
        suitable: {
          description: "模型基于天气判断是否适合户外跑步。",
          type: "boolean",
        },
        temperature: {
          description: "参考气温，优先使用预测最高温或当前体感温度，可为空。",
          type: ["number", "null"],
        },
        weatherSummary: {
          description: "天气摘要，来自天气工具。",
          minLength: 1,
          type: "string",
        },
        windSpeed: {
          description: "参考风速，单位以天气工具返回为准，可为空。",
          type: ["number", "null"],
        },
      },
      required: [
        "city",
        "date",
        "durationMinutes",
        "suitabilityReason",
        "suitable",
        "weatherSummary",
      ],
      type: "object",
    }),
    execute: (input) => {
      // 训练计划工具只做结构化生成，适跑判断由模型基于天气结果完成，便于最终回答解释理由。
      return generateRunningPlan(input);
    },
  }),
  calculateExpression: tool({
    description:
      "安全计算数学表达式。支持数字、空格、括号和 + - * / % ^ 运算符。",
    inputSchema: jsonSchema<CalculateExpressionInput>({
      additionalProperties: false,
      properties: {
        expression: {
          description: "需要计算的数学表达式，例如：(12 + 8) * 3 / 2。",
          minLength: 1,
          type: "string",
        },
      },
      required: ["expression"],
      type: "object",
    }),
    execute: ({ expression }) => {
      try {
        const result = calculateExpression(expression);

        return {
          ok: true,
          expression: expression.trim(),
          result,
        };
      } catch (error) {
        // 表达式来自模型生成参数，返回错误比抛异常更容易让模型修正或提示用户。
        return {
          ok: false,
          expression: expression.trim(),
          error: error instanceof Error ? error.message : "表达式计算失败。",
        };
      }
    },
  }),
};
