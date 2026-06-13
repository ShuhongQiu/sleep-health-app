import type { AIExtractedLog, AIConfig } from './types';
import { DAILY_LOG_SYSTEM_PROMPT, DAILY_LOG_USER_TEMPLATE } from './prompts';

const CONFIG_KEY = 'ai_config';

export function getAIConfig(): AIConfig {
  try {
    return JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null') ?? defaultConfig();
  } catch {
    return defaultConfig();
  }
}

export function saveAIConfig(cfg: AIConfig) {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
}

function defaultConfig(): AIConfig {
  return {
    apiKey: '',
    model: 'claude-sonnet-4-6',
    baseUrl: 'https://api.anthropic.com',
  };
}

export function isAIConfigured(): boolean {
  return !!getAIConfig().apiKey.trim();
}

/**
 * 调用 Claude API 提取日志结构化数据。
 * 前端直接调用需要在 Anthropic Console 开启 CORS，
 * 或者通过用户自建的轻量代理（设置页可配置 baseUrl）。
 */
export async function extractDailyLog(
  text: string,
  date: string,
  onStream?: (partial: string) => void
): Promise<AIExtractedLog> {
  const cfg = getAIConfig();
  if (!cfg.apiKey) throw new Error('请先在设置中填写 AI API Key');

  const body = {
    model: cfg.model,
    max_tokens: 1024,
    system: DAILY_LOG_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: DAILY_LOG_USER_TEMPLATE(text, date) }],
    stream: !!onStream,
  };

  const res = await fetch(`${cfg.baseUrl}/v1/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': cfg.apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-calls': 'true',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`AI 请求失败 (${res.status}): ${err.slice(0, 200)}`);
  }

  let rawJson = '';

  if (onStream && res.body) {
    // Streaming
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let accumulated = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      for (const line of chunk.split('\n')) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6);
        if (data === '[DONE]') break;
        try {
          const ev = JSON.parse(data);
          if (ev.type === 'content_block_delta' && ev.delta?.text) {
            accumulated += ev.delta.text;
            onStream(accumulated);
          }
        } catch { /* ignore parse errors in stream */ }
      }
    }
    rawJson = accumulated;
  } else {
    const data = await res.json();
    rawJson = data.content?.[0]?.text ?? '';
  }

  return parseExtractedLog(rawJson, text);
}

function parseExtractedLog(raw: string, originalText: string): AIExtractedLog {
  // Extract JSON block from the response (handles ```json ... ``` wrapping)
  const match = raw.match(/```json\s*([\s\S]*?)```/) ?? raw.match(/({[\s\S]*})/);
  const jsonStr = match ? (match[1] ?? match[0]) : raw.trim();

  let parsed: Partial<AIExtractedLog> = {};
  try {
    parsed = JSON.parse(jsonStr);
  } catch {
    // If JSON parse fails, return minimal structure
    parsed = { summary: raw.slice(0, 100), confidence: 0.3 };
  }

  return {
    ...parsed,
    rawText: originalText,
    tags: parsed.tags ?? [],
    summary: parsed.summary ?? '今日日志已记录',
    confidence: parsed.confidence ?? 0.8,
  } as AIExtractedLog;
}
