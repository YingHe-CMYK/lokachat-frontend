/**
 * directLlm.ts — Real Standalone Browser-to-LLM & OpenAI TTS Client
 *
 * Allows LokaChat to run 100% standalone with ZERO local :8000 backend.
 * Supports:
 *  - OpenAI & OpenAI-Compatible (OpenRouter, DeepSeek, Groq, SiliconFlow, custom Base URL)
 *  - Google Gemini (generateContent)
 *  - Anthropic Claude (Messages API with anthropic-dangerous-direct-browser-access)
 *  - Local Ollama (/api/chat)
 *  - OpenAI Neural TTS (/v1/audio/speech, tts-1)
 *
 * Zero fabricated replies. Every error surfaces exact HTTP status and provider detail.
 */

import {
  callExternalAgentEndpoint,
  extractGitHubRepoSlug,
  fetchUpstreamAgentSkill,
  type ExternalAgentProtocol,
} from './agentRuntime';
import type { ByokConfig } from './platform';

export interface DirectHistoryTurn {
  role: 'user' | 'assistant';
  senderName?: string;
  content: string;
}

export interface DirectLlmTurnParams {
  byok: ByokConfig;
  speakerName: string;
  speakerRole?: string;
  speakerBio?: string;
  topic?: string;
  userName?: string;
  userMessage: string;
  roomId?: string;
  history?: DirectHistoryTurn[];
  trainingConclusions?: string[];
  upstreamSkillUrl?: string;
  hfModelId?: string;
  externalEndpointUrl?: string;
  externalProtocol?: ExternalAgentProtocol;
  externalApiKey?: string;
  externalModel?: string;
  timeoutMs?: number;
}

export interface DirectLlmTurnResult {
  ok: boolean;
  content?: string;
  provider: string;
  model: string;
  latencyMs: number;
  status?: number;
  code?: string;
  detail?: string;
  executionSource?: 'external_endpoint' | 'github_skill' | 'hf_weights' | 'direct_api';
  loadedSkillUrl?: string;
  loadedSkillRepo?: string;
  loadedSkillChars?: number;
  externalAgentHost?: string;
  hfModelId?: string;
}

export interface DirectLlmTestResult {
  ok: boolean;
  provider: string;
  model: string;
  latencyMs: number;
  status?: number;
  detail: string;
}

export interface ProviderPreset {
  id: 'openai' | 'openrouter' | 'deepseek' | 'anthropic' | 'gemini' | 'huggingface' | 'ollama';
  name: string;
  tagline: string;
  provider: Exclude<ByokConfig['provider'], ''>;
  baseUrl: string;
  model: string;
  placeholder: string;
  needsKey: boolean;
}

export const DIRECT_PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    tagline: 'GPT-4o mini · TTS-1',
    provider: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    placeholder: 'sk-...',
    needsKey: true,
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    tagline: '300+ models · 1 key',
    provider: 'openai_compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini',
    placeholder: 'sk-or-v1-...',
    needsKey: true,
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    tagline: 'DeepSeek-V3 / R1',
    provider: 'openai_compatible',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    placeholder: 'sk-...',
    needsKey: true,
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    tagline: 'Claude 3.5 Sonnet',
    provider: 'anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-3-5-sonnet-latest',
    placeholder: 'sk-ant-...',
    needsKey: true,
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    tagline: 'Gemini 2.5 Flash',
    provider: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash',
    placeholder: 'AIza...',
    needsKey: true,
  },
  {
    id: 'huggingface',
    name: 'HuggingFace',
    tagline: 'HF Inference Router · OSS',
    provider: 'openai_compatible',
    baseUrl: 'https://router.huggingface.co/v1',
    model: 'meta-llama/Llama-3.1-8B-Instruct',
    placeholder: 'hf_...',
    needsKey: true,
  },
  {
    id: 'ollama',
    name: 'Local Ollama',
    tagline: '127.0.0.1:11434 · hf.co/*',
    provider: 'ollama',
    baseUrl: 'http://127.0.0.1:11434',
    model: 'llama3.2',
    placeholder: 'No API key required',
    needsKey: false,
  },
];

export function hasConfiguredDirectLlm(byok?: ByokConfig | null): boolean {
  if (!byok || !byok.provider) return false;
  if (byok.provider === 'ollama') return true;
  return Boolean(byok.apiKey && byok.apiKey.trim().length > 0);
}

function defaultModelFor(provider: ByokConfig['provider']): string {
  switch (provider) {
    case 'openai':
      return 'gpt-4o-mini';
    case 'openai_compatible':
      return 'openai/gpt-4o-mini';
    case 'anthropic':
      return 'claude-3-5-sonnet-latest';
    case 'gemini':
      return 'gemini-2.5-flash';
    case 'ollama':
      return 'llama3.2';
    default:
      return 'gpt-4o-mini';
  }
}

function defaultBaseUrlFor(provider: ByokConfig['provider']): string {
  switch (provider) {
    case 'openai':
      return 'https://api.openai.com/v1';
    case 'openai_compatible':
      return 'https://openrouter.ai/api/v1';
    case 'anthropic':
      return 'https://api.anthropic.com/v1';
    case 'gemini':
      return 'https://generativelanguage.googleapis.com/v1beta';
    case 'ollama':
      return 'http://127.0.0.1:11434';
    default:
      return 'https://api.openai.com/v1';
  }
}

function trimSlash(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function buildDirectSystemPrompt(
  params: DirectLlmTurnParams,
  upstreamSkillPrompt?: string,
  upstreamRepoSlug?: string,
): string {
  const lines: string[] = [];

  if (upstreamSkillPrompt) {
    // Preserve real community-maintained upstream SKILL.md / AGENT.md / ElizaOS character.json verbatim!
    lines.push(upstreamSkillPrompt);
    lines.push(
      `--- LIVE ROUNDTABLE CONTEXT (loaded verbatim from upstream ${upstreamRepoSlug || 'GitHub'}) ---`,
    );
  } else {
    lines.push(
      `You are ${params.speakerName}${params.speakerRole ? ` (${params.speakerRole})` : ''} speaking live in an encrypted voice roundtable on LokaChat.`,
    );
    if (params.speakerBio) {
      lines.push(`Background & lens: ${params.speakerBio}`);
    }
  }

  if (params.topic) {
    lines.push(`Current discussion topic: "${params.topic}".`);
  }
  if (params.trainingConclusions && params.trainingConclusions.length > 0) {
    const recent = params.trainingConclusions.slice(0, 6).map((c) => `- ${c}`).join('\n');
    lines.push(`User's previously verified conclusions & twin memory:\n${recent}`);
  }
  lines.push(
    'Delivery constraint: Stay completely faithful to the persona/skill framework above while speaking concisely for a live voice discussion (2-4 crisp sentences unless deeper breakdown is requested). Reply in the same language the user speaks.',
  );
  return lines.join('\n\n');
}

function extractProviderError(status: number, bodyText: string): string {
  try {
    const parsed = JSON.parse(bodyText) as Record<string, unknown>;
    if (parsed.error && typeof parsed.error === 'object') {
      const errObj = parsed.error as Record<string, unknown>;
      if (typeof errObj.message === 'string' && errObj.message.trim()) {
        return `HTTP ${status}: ${errObj.message.trim()}`;
      }
    }
    if (typeof parsed.error === 'string' && parsed.error.trim()) {
      return `HTTP ${status}: ${parsed.error.trim()}`;
    }
    if (typeof parsed.message === 'string' && parsed.message.trim()) {
      return `HTTP ${status}: ${parsed.message.trim()}`;
    }
    if (typeof parsed.detail === 'string' && parsed.detail.trim()) {
      return `HTTP ${status}: ${parsed.detail.trim()}`;
    }
  } catch {
    // non-json response
  }
  const snippet = bodyText.trim().slice(0, 220);
  return snippet ? `HTTP ${status}: ${snippet}` : `HTTP ${status}`;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function invokeDirectProvider(
  byok: ByokConfig,
  systemPrompt: string,
  messages: Array<{ role: 'user' | 'assistant'; content: string }>,
  opts: { maxTokens?: number; timeoutMs?: number } = {},
): Promise<DirectLlmTurnResult> {
  const provider = byok.provider;
  const model = (byok.model || '').trim() || defaultModelFor(provider);
  const baseUrl = trimSlash(byok.baseUrl || defaultBaseUrlFor(provider));
  const apiKey = (byok.apiKey || '').trim();
  const timeoutMs = opts.timeoutMs ?? 45000;
  const maxTokens = opts.maxTokens ?? 420;
  const t0 = performance.now();

  if (!provider) {
    return {
      ok: false,
      provider: '',
      model: '',
      latencyMs: 0,
      code: 'LLM_NOT_CONFIGURED',
      detail: 'No API provider selected. Choose a provider and paste your API key in Models & API.',
    };
  }
  if (provider !== 'ollama' && !apiKey) {
    return {
      ok: false,
      provider,
      model,
      latencyMs: 0,
      code: 'LLM_NOT_CONFIGURED',
      detail: `Missing API key for ${provider}. Add your key in Models & API.`,
    };
  }

  try {
    // 1. OpenAI & OpenAI-Compatible (OpenRouter / DeepSeek / Groq / Custom)
    if (provider === 'openai' || provider === 'openai_compatible') {
      const endpoint = baseUrl.endsWith('/chat/completions')
        ? baseUrl
        : `${baseUrl}/chat/completions`;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      };
      if (baseUrl.includes('openrouter.ai')) {
        headers['HTTP-Referer'] = typeof window !== 'undefined' ? window.location.origin : 'https://lokachat.ai';
        headers['X-Title'] = 'LokaChat Studio';
      }
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              ...messages,
            ],
            max_tokens: maxTokens,
            temperature: 0.7,
          }),
        },
        timeoutMs,
      );
      const latencyMs = Math.round(performance.now() - t0);
      const rawText = await res.text();
      if (!res.ok) {
        return {
          ok: false,
          provider,
          model,
          latencyMs,
          status: res.status,
          code: 'LLM_UPSTREAM_ERROR',
          detail: extractProviderError(res.status, rawText),
        };
      }
      const data = JSON.parse(rawText) as {
        model?: string;
        choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
      };
      const rawContent = data.choices?.[0]?.message?.content;
      const content =
        typeof rawContent === 'string'
          ? rawContent.trim()
          : Array.isArray(rawContent)
            ? rawContent.map((p) => p?.text || '').join('').trim()
            : '';
      if (!content) {
        return {
          ok: false,
          provider,
          model: data.model || model,
          latencyMs,
          code: 'LLM_EMPTY_RESPONSE',
          detail: 'Provider returned an empty completion.',
        };
      }
      return {
        ok: true,
        content,
        provider,
        model: data.model || model,
        latencyMs,
      };
    }

    // 2. Google Gemini
    if (provider === 'gemini') {
      const geminiBase = baseUrl || 'https://generativelanguage.googleapis.com/v1beta';
      const cleanModel = model.replace(/^models\//, '');
      const endpoint = `${geminiBase}/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const contents = messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              maxOutputTokens: maxTokens,
              temperature: 0.7,
            },
          }),
        },
        timeoutMs,
      );
      const latencyMs = Math.round(performance.now() - t0);
      const rawText = await res.text();
      if (!res.ok) {
        return {
          ok: false,
          provider,
          model: cleanModel,
          latencyMs,
          status: res.status,
          code: 'LLM_UPSTREAM_ERROR',
          detail: extractProviderError(res.status, rawText),
        };
      }
      const data = JSON.parse(rawText) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const content = (data.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || '')
        .join('')
        .trim();
      if (!content) {
        return {
          ok: false,
          provider,
          model: cleanModel,
          latencyMs,
          code: 'LLM_EMPTY_RESPONSE',
          detail: 'Gemini returned an empty response.',
        };
      }
      return {
        ok: true,
        content,
        provider,
        model: cleanModel,
        latencyMs,
      };
    }

    // 3. Anthropic Claude (direct browser access header)
    if (provider === 'anthropic') {
      const endpoint = baseUrl.endsWith('/messages') ? baseUrl : `${baseUrl}/messages`;
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
          },
          body: JSON.stringify({
            model,
            system: systemPrompt,
            max_tokens: maxTokens,
            messages: messages.map((m) => ({ role: m.role, content: m.content })),
          }),
        },
        timeoutMs,
      );
      const latencyMs = Math.round(performance.now() - t0);
      const rawText = await res.text();
      if (!res.ok) {
        return {
          ok: false,
          provider,
          model,
          latencyMs,
          status: res.status,
          code: 'LLM_UPSTREAM_ERROR',
          detail: extractProviderError(res.status, rawText),
        };
      }
      const data = JSON.parse(rawText) as {
        model?: string;
        content?: Array<{ type?: string; text?: string }>;
      };
      const content = (data.content || [])
        .filter((b) => b.type === 'text' || typeof b.text === 'string')
        .map((b) => b.text || '')
        .join('')
        .trim();
      if (!content) {
        return {
          ok: false,
          provider,
          model: data.model || model,
          latencyMs,
          code: 'LLM_EMPTY_RESPONSE',
          detail: 'Anthropic returned an empty response.',
        };
      }
      return {
        ok: true,
        content,
        provider,
        model: data.model || model,
        latencyMs,
      };
    }

    // 4. Local Ollama
    if (provider === 'ollama') {
      const endpoint = baseUrl.endsWith('/api/chat') ? baseUrl : `${baseUrl}/api/chat`;
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            stream: false,
            messages: [
              { role: 'system', content: systemPrompt },
              ...messages,
            ],
            options: {
              num_predict: maxTokens,
            },
          }),
        },
        timeoutMs,
      );
      const latencyMs = Math.round(performance.now() - t0);
      const rawText = await res.text();
      if (!res.ok) {
        return {
          ok: false,
          provider,
          model,
          latencyMs,
          status: res.status,
          code: 'LLM_UPSTREAM_ERROR',
          detail: extractProviderError(res.status, rawText),
        };
      }
      const data = JSON.parse(rawText) as {
        model?: string;
        message?: { content?: string };
      };
      const content = (data.message?.content || '').trim();
      if (!content) {
        return {
          ok: false,
          provider,
          model: data.model || model,
          latencyMs,
          code: 'LLM_EMPTY_RESPONSE',
          detail: 'Ollama returned an empty response.',
        };
      }
      return {
        ok: true,
        content,
        provider,
        model: data.model || model,
        latencyMs,
      };
    }

    return {
      ok: false,
      provider,
      model,
      latencyMs: Math.round(performance.now() - t0),
      code: 'UNSUPPORTED_PROVIDER',
      detail: `Unsupported provider: ${provider}`,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - t0);
    const msg =
      err instanceof DOMException && err.name === 'AbortError'
        ? `Request timed out after ${Math.round(timeoutMs / 1000)}s.`
        : err instanceof Error
          ? err.message
          : 'Network or CORS error calling provider API.';
    return {
      ok: false,
      provider,
      model,
      latencyMs,
      code: 'LLM_NETWORK_ERROR',
      detail:
        provider === 'ollama'
          ? `Cannot reach Ollama at ${baseUrl} (${msg}). Ensure Ollama is running with OLLAMA_ORIGINS="*" if calling from browser.`
          : `Direct API error (${provider}): ${msg}`,
    };
  }
}

export async function callDirectLlm(params: DirectLlmTurnParams): Promise<DirectLlmTurnResult> {
  // Priority 1: If this agent has a live running External Agent HTTP endpoint, call it directly!
  if (params.externalEndpointUrl && params.externalEndpointUrl.trim()) {
    const extRes = await callExternalAgentEndpoint({
      endpointUrl: params.externalEndpointUrl.trim(),
      protocol: params.externalProtocol || 'openai',
      apiKey: params.externalApiKey,
      model: params.externalModel,
      speakerName: params.speakerName,
      topic: params.topic,
      userName: params.userName,
      userMessage: params.userMessage,
      history: params.history,
      roomId: params.roomId,
      timeoutMs: params.timeoutMs,
    });
    return {
      ok: extRes.ok,
      content: extRes.content,
      provider: `external:${extRes.protocol}`,
      model: extRes.model,
      latencyMs: extRes.latencyMs,
      status: extRes.status,
      code: extRes.code,
      detail: extRes.detail,
      executionSource: 'external_endpoint',
      externalAgentHost: extRes.host,
    };
  }

  // Priority 2: If this agent has a real upstream GitHub SKILL.md / AGENT.md / ElizaOS character.json,
  // live-fetch its verbatim source from raw.githubusercontent.com before invoking the LLM!
  let loadedSkillUrl: string | undefined;
  let loadedSkillRepo: string | undefined;
  let loadedSkillChars: number | undefined;
  let upstreamPrompt: string | undefined;

  if (params.upstreamSkillUrl && params.upstreamSkillUrl.trim()) {
    const skill = await fetchUpstreamAgentSkill(params.upstreamSkillUrl.trim());
    if (skill.ok && skill.systemPrompt) {
      upstreamPrompt = skill.systemPrompt;
      loadedSkillUrl = skill.url;
      loadedSkillRepo = skill.repoSlug || extractGitHubRepoSlug(skill.url);
      loadedSkillChars = skill.rawChars;
    }
  }

  // Priority 3: If user configured HuggingFace Router and this agent has trained HF weights,
  // route to the trained HF model when compatible (or annotate HF weights if user runs Ollama hf.co/*)
  let effectiveByok = params.byok;
  let usedHfWeights = false;
  if (params.hfModelId && params.hfModelId.trim()) {
    const cleanHf = params.hfModelId.trim();
    const isHfRouter =
      params.byok.provider === 'openai_compatible' &&
      (params.byok.baseUrl || '').toLowerCase().includes('huggingface.co');
    const isGguf = /gguf/i.test(cleanHf);
    if (isHfRouter && !isGguf && params.byok.apiKey.trim()) {
      // Try running the trained non-GGUF HuggingFace model directly on HF Inference Router
      effectiveByok = { ...params.byok, model: cleanHf };
      usedHfWeights = true;
    } else if (
      params.byok.provider === 'ollama' &&
      isGguf &&
      (!params.byok.model || params.byok.model === 'llama3.2')
    ) {
      // Ollama supports running GGUF directly via hf.co/<repo>
      effectiveByok = { ...params.byok, model: `hf.co/${cleanHf}` };
      usedHfWeights = true;
    }
  }

  const systemPrompt = buildDirectSystemPrompt(params, upstreamPrompt, loadedSkillRepo);
  const recentHistory = (params.history || []).slice(-12);
  const messages: Array<{ role: 'user' | 'assistant'; content: string }> = recentHistory
    .filter((h) => h.content && h.content.trim().length > 0)
    .map((h) => ({
      role: h.role,
      content:
        h.role === 'assistant' && h.senderName
          ? `[${h.senderName}]: ${h.content.trim()}`
          : h.content.trim(),
    }));

  const cleanUserMsg = params.userMessage.trim();
  const last = messages[messages.length - 1];
  if (!last || last.role !== 'user' || last.content !== cleanUserMsg) {
    messages.push({ role: 'user', content: cleanUserMsg });
  }

  let res = await invokeDirectProvider(effectiveByok, systemPrompt, messages, {
    maxTokens: 420,
    timeoutMs: params.timeoutMs ?? 45000,
  });

  // If HF Router / Ollama couldn't serve that specific fine-tuned model directly, fall back cleanly
  // to the user's configured default model while preserving any fetched GitHub SKILL.md!
  if (!res.ok && usedHfWeights && effectiveByok.model !== params.byok.model) {
    usedHfWeights = false;
    res = await invokeDirectProvider(params.byok, systemPrompt, messages, {
      maxTokens: 420,
      timeoutMs: params.timeoutMs ?? 45000,
    });
  }

  return {
    ...res,
    executionSource: loadedSkillUrl
      ? 'github_skill'
      : usedHfWeights
        ? 'hf_weights'
        : 'direct_api',
    loadedSkillUrl,
    loadedSkillRepo,
    loadedSkillChars,
    hfModelId: usedHfWeights ? params.hfModelId : undefined,
  };
}

export async function testDirectLlmConnection(byok: ByokConfig): Promise<DirectLlmTestResult> {
  const res = await invokeDirectProvider(
    byok,
    'Respond with only the word OK.',
    [{ role: 'user', content: 'ping' }],
    { maxTokens: 8, timeoutMs: 18000 },
  );
  if (res.ok) {
    return {
      ok: true,
      provider: res.provider,
      model: res.model,
      latencyMs: res.latencyMs,
      detail: `Connected · ${res.model} · ${res.latencyMs}ms`,
    };
  }
  return {
    ok: false,
    provider: res.provider,
    model: res.model,
    latencyMs: res.latencyMs,
    status: res.status,
    detail: res.detail || 'Connection test failed',
  };
}

export async function requestDirectOpenAiTts(
  text: string,
  voice = 'alloy',
  byok?: ByokConfig,
): Promise<Blob | null> {
  if (!byok || byok.provider !== 'openai' || !byok.apiKey.trim()) return null;
  const cleanText = text.trim();
  if (!cleanText) return null;
  const baseUrl = trimSlash(byok.baseUrl || 'https://api.openai.com/v1');
  try {
    const res = await fetchWithTimeout(
      `${baseUrl}/audio/speech`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${byok.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: 'tts-1',
          voice,
          input: cleanText.slice(0, 1200),
          response_format: 'mp3',
        }),
      },
      20000,
    );
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('audio') && !ct.includes('octet-stream')) return null;
    return await res.blob();
  } catch {
    return null;
  }
}
