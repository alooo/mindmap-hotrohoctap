export interface ChatInlineData {
  mimeType: string;
  data: string;
}

export interface ChatTurn {
  role: 'user' | 'model';
  text?: string;
  inlineData?: ChatInlineData[];
}

export interface ChatApiRequest {
  action?: 'chat' | 'translate' | 'analyze';
  stream?: boolean;
  systemPrompt?: string;
  messages?: ChatTurn[];
  prompt?: string;
  inlineData?: ChatInlineData[];
  expectJson?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
  model?: string;
  customKeys?: string[];
}

export interface ChatApiSuccess {
  text: string;
  provider: 'gemini' | 'groq';
  model: string;
  usedFallback: boolean;
  fastLane?: boolean;
}

export interface ChatApiError {
  error: string;
  status: number;
  missingApiKey?: boolean;
  details?: string[];
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GROQ_FAST_MODELS = ['llama-3.1-8b-instant', 'qwen/qwen3-32b'] as const;
const GROQ_TRANSLATE_MODELS = ['llama-3.1-8b-instant', 'qwen/qwen3-32b'] as const;
const GROQ_FALLBACK_MODEL = 'qwen/qwen3-32b';

const COMPLEX_PROMPT_RE =
  /đề cương|sơ đồ|phân tích sâu|chi tiết toàn bộ|tóm tắt toàn bộ|viết bài văn|giải chi tiết nhiều bài|outline|mind\s*map|full analysis|comprehensive|essay|write a report/i;

function stripBase64Prefix(raw: string): string {
  const trimmed = (raw || '').trim();
  const match = trimmed.match(/^data:[^;]+;base64,(.*)$/is);
  if (match && typeof match[1] === 'string') {
    return match[1].trim();
  }
  const commaIdx = trimmed.indexOf(',');
  return commaIdx !== -1 ? trimmed.slice(commaIdx + 1).trim() : trimmed;
}

function stripReasoningTags(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>\s*/gi, '').trim();
}

function classifyKey(key: string): 'gemini' | 'groq' | 'other' {
  if (key.startsWith('AIza') || key.startsWith('AQ.')) return 'gemini';
  if (key.startsWith('gsk_')) return 'groq';
  return 'other';
}

function normalizeTurns(body: ChatApiRequest): {
  turns: ChatTurn[];
  hasMedia: boolean;
} {
  let turns: ChatTurn[] = [];
  if (Array.isArray(body.messages) && body.messages.length > 0) {
    turns = body.messages.slice(-9);
  } else if (body.prompt || (Array.isArray(body.inlineData) && body.inlineData.length > 0)) {
    turns = [
      {
        role: 'user',
        text: body.prompt || '',
        inlineData: body.inlineData,
      },
    ];
  }

  let hasMedia = false;
  const cleanedTurns: ChatTurn[] = turns
    .map((t) => {
      const cleanedInline = Array.isArray(t.inlineData)
        ? t.inlineData
            .map((item) => ({
              mimeType: (item.mimeType || 'image/jpeg').trim(),
              data: stripBase64Prefix(item.data),
            }))
            .filter((item) => item.data.length > 0)
        : [];
      if (cleanedInline.length > 0) hasMedia = true;
      return {
        role: t.role === 'model' ? ('model' as const) : ('user' as const),
        text: typeof t.text === 'string' ? t.text : '',
        inlineData: cleanedInline.length > 0 ? cleanedInline : undefined,
      };
    })
    .filter((t) => (t.text && t.text.trim().length > 0) || (t.inlineData && t.inlineData.length > 0));

  return { turns: cleanedTurns, hasMedia };
}

function isSimpleFastLaneQuery(
  action: ChatApiRequest['action'],
  turns: ChatTurn[],
  hasMedia: boolean,
  expectJson?: boolean
): boolean {
  if (action === 'analyze' || action === 'translate' || hasMedia || expectJson) return false;
  const lastTurn = turns[turns.length - 1];
  if (!lastTurn || lastTurn.role !== 'user') return false;
  const text = (lastTurn.text || '').trim();
  if (!text || text.length >= 120) return false;
  if (COMPLEX_PROMPT_RE.test(text)) return false;
  return true;
}

function resolveKeyPools(
  body: ChatApiRequest,
  env: Record<string, string | undefined>
): { geminiKeys: string[]; groqKeys: string[] } {
  const customKeys = Array.isArray(body.customKeys)
    ? body.customKeys.map((k) => String(k || '').trim()).filter(Boolean)
    : [];

  const serverGeminiKeys = [env.GEMINI_KEY_1, env.GEMINI_KEY_2, env.GEMINI_KEY_3]
    .map((k) => (k || '').trim())
    .filter(Boolean);
  const serverGroqKey = (env.GROQ_KEY || '').trim();

  const customGeminiKeys = customKeys.filter((k) => classifyKey(k) === 'gemini');
  const customGroqKeys = customKeys.filter((k) => classifyKey(k) === 'groq');

  return {
    geminiKeys: Array.from(new Set([...customGeminiKeys, ...serverGeminiKeys])),
    groqKeys: Array.from(
      new Set([...customGroqKeys, ...(serverGroqKey ? [serverGroqKey] : [])])
    ),
  };
}

function buildGeminiPayload(
  turns: ChatTurn[],
  systemPrompt: string | undefined,
  opts: { expectJson?: boolean; temperature?: number; maxOutputTokens?: number }
): Record<string, unknown> {
  const geminiContents = turns.map((turn) => {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (turn.text && turn.text.trim()) {
      parts.push({ text: turn.text });
    }
    if (turn.inlineData) {
      for (const media of turn.inlineData) {
        parts.push({
          inlineData: {
            mimeType: media.mimeType,
            data: media.data,
          },
        });
      }
    }
    return { role: turn.role, parts };
  });

  const payload: Record<string, unknown> = { contents: geminiContents };
  if (systemPrompt && systemPrompt.trim()) {
    payload.systemInstruction = { parts: [{ text: systemPrompt.trim() }] };
  }
  const generationConfig: Record<string, unknown> = {};
  if (opts.expectJson) generationConfig.responseMimeType = 'application/json';
  if (typeof opts.temperature === 'number') generationConfig.temperature = opts.temperature;
  if (typeof opts.maxOutputTokens === 'number') {
    generationConfig.maxOutputTokens = opts.maxOutputTokens;
  }
  if (Object.keys(generationConfig).length > 0) {
    payload.generationConfig = generationConfig;
  }
  return payload;
}

function buildGroqMessages(
  turns: ChatTurn[],
  systemPrompt: string | undefined
): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
  const msgs: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [];
  if (systemPrompt && systemPrompt.trim()) {
    msgs.push({ role: 'system', content: systemPrompt.trim() });
  }
  for (const turn of turns) {
    if (turn.text && turn.text.trim()) {
      msgs.push({
        role: turn.role === 'model' ? 'assistant' : 'user',
        content: turn.text,
      });
    }
  }
  return msgs;
}

async function readErrorMessage(res: Response): Promise<string> {
  try {
    const errJson = (await res.json()) as { error?: { message?: string } };
    if (errJson?.error?.message) return errJson.error.message;
  } catch {
    // ignore
  }
  return res.statusText || `HTTP ${res.status}`;
}

async function callGroqOnce(params: {
  key: string;
  model: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  temperature: number;
  maxTokens?: number;
  expectJson?: boolean;
}): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> {
  const body: Record<string, unknown> = {
    model: params.model,
    messages: params.messages,
    temperature: params.temperature,
  };
  if (params.maxTokens) body.max_tokens = params.maxTokens;
  if (params.expectJson) body.response_format = { type: 'json_object' };

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: `Groq (${params.model}) [${res.status}]: ${await readErrorMessage(res)}`,
    };
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const cleaned = stripReasoningTags(data?.choices?.[0]?.message?.content || '');
  if (!cleaned) {
    return { ok: false, status: 502, error: `Groq (${params.model}) returned empty response.` };
  }
  return { ok: true, text: cleaned };
}

async function callGeminiOnce(params: {
  key: string;
  model: string;
  payload: Record<string, unknown>;
}): Promise<{ ok: true; text: string } | { ok: false; status: number; error: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:generateContent?key=${encodeURIComponent(params.key)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params.payload),
  });

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error: `Gemini (${params.model}) [${res.status}]: ${await readErrorMessage(res)}`,
    };
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
    promptFeedback?: { blockReason?: string };
  };

  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || '')
    .join('')
    .trim();

  if (!text) {
    const reason =
      data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || 'EMPTY';
    return {
      ok: false,
      status: 502,
      error: `Gemini (${params.model}) empty response (${reason})`,
    };
  }

  return { ok: true, text };
}

/**
 * Transform an upstream Groq or Gemini SSE response into a unified SSE ReadableStream:
 * `data: {"delta":"..."}\n\n` ... `data: [DONE]\n\n`
 * Automatically strips `<think>...</think>` reasoning blocks during streaming.
 */
function createUnifiedSseStream(
  upstreamBody: ReadableStream<Uint8Array>,
  provider: 'groq' | 'gemini',
  meta: { model: string; fastLane: boolean }
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8');

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = upstreamBody.getReader();
      let buffer = '';
      let insideThink = false;
      let pendingTag = '';

      const emitDelta = (rawChunk: string) => {
        if (!rawChunk) return;
        let text = pendingTag + rawChunk;
        pendingTag = '';
        let out = '';

        while (text.length > 0) {
          if (insideThink) {
            const closeIdx = text.indexOf('</think>');
            if (closeIdx === -1) {
              // Keep tail in case `</think>` spans chunks
              pendingTag = text.slice(-8);
              text = '';
            } else {
              text = text.slice(closeIdx + 8).replace(/^\s+/, '');
              insideThink = false;
            }
          } else {
            const openIdx = text.indexOf('<think>');
            if (openIdx === -1) {
              // Hold up to 6 trailing chars if they could start `<think>`
              const ltIdx = text.lastIndexOf('<');
              if (ltIdx !== -1 && text.length - ltIdx < 7 && '<think>'.startsWith(text.slice(ltIdx))) {
                out += text.slice(0, ltIdx);
                pendingTag = text.slice(ltIdx);
              } else {
                out += text;
              }
              text = '';
            } else {
              out += text.slice(0, openIdx);
              text = text.slice(openIdx + 7);
              insideThink = true;
            }
          }
        }

        if (out) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: out })}\n\n`));
        }
      };

      try {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ meta: { provider, model: meta.model, fastLane: meta.fastLane } })}\n\n`
          )
        );

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const jsonStr = trimmed.slice(5).trim();
            if (!jsonStr || jsonStr === '[DONE]') continue;
            try {
              const parsed = JSON.parse(jsonStr) as {
                choices?: Array<{ delta?: { content?: string } }>;
                candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
              };
              const chunkText =
                provider === 'groq'
                  ? parsed?.choices?.[0]?.delta?.content || ''
                  : parsed?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
              if (chunkText) emitDelta(chunkText);
            } catch {
              // ignore partial SSE JSON lines
            }
          }
        }

        if (!insideThink && pendingTag) {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ delta: pendingTag })}\n\n`));
        }
        controller.enqueue(encoder.encode('data: [DONE]\n\n'));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: msg })}\n\n`));
      } finally {
        reader.releaseLock();
        controller.close();
      }
    },
  });
}

async function openGroqStream(params: {
  key: string;
  model: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  temperature: number;
  maxTokens?: number;
}): Promise<{ ok: true; body: ReadableStream<Uint8Array> } | { ok: false; status: number; error: string }> {
  const reqBody: Record<string, unknown> = {
    model: params.model,
    messages: params.messages,
    temperature: params.temperature,
    stream: true,
  };
  if (params.maxTokens) reqBody.max_tokens = params.maxTokens;

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(reqBody),
  });

  if (!res.ok || !res.body) {
    return {
      ok: false,
      status: res.status || 502,
      error: `Groq (${params.model}) [${res.status}]: ${await readErrorMessage(res)}`,
    };
  }
  return { ok: true, body: res.body };
}

async function openGeminiStream(params: {
  key: string;
  model: string;
  payload: Record<string, unknown>;
}): Promise<{ ok: true; body: ReadableStream<Uint8Array> } | { ok: false; status: number; error: string }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    params.model
  )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(params.key)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params.payload),
  });

  if (!res.ok || !res.body) {
    return {
      ok: false,
      status: res.status || 502,
      error: `Gemini (${params.model}) [${res.status}]: ${await readErrorMessage(res)}`,
    };
  }
  return { ok: true, body: res.body };
}

export async function processChatRequest(
  body: ChatApiRequest,
  env: Record<string, string | undefined> = process.env
): Promise<{ status: number; payload: ChatApiSuccess | ChatApiError }> {
  const { turns, hasMedia } = normalizeTurns(body);
  if (turns.length === 0) {
    return {
      status: 400,
      payload: { error: 'Empty request: provide messages, prompt, or inlineData.', status: 400 },
    };
  }

  const { geminiKeys, groqKeys } = resolveKeyPools(body, env);
  if (geminiKeys.length === 0 && groqKeys.length === 0) {
    return {
      status: 503,
      payload: {
        error: 'No API keys configured on server (GEMINI_KEY_1..3 / GROQ_KEY).',
        status: 503,
        missingApiKey: true,
      },
    };
  }

  const action = body.action || 'chat';
  const fastLane = isSimpleFastLaneQuery(action, turns, hasMedia, body.expectJson);
  const requestedModel = (body.model || '').trim() || DEFAULT_GEMINI_MODEL;
  const geminiModels = Array.from(new Set([requestedModel, DEFAULT_GEMINI_MODEL]));

  const effectiveTurns = fastLane ? turns.slice(-5) : turns;
  const effectiveSystem = fastLane
    ? `${body.systemPrompt ? `${body.systemPrompt}\n` : ''}Keep the answer concise, natural, and straight to the point.`
    : body.systemPrompt;

  const errors: string[] = [];
  let lastStatus = 502;
  let attempts = 0;

  // TRANSLATE ACTION or FAST LANE: Prioritize GROQ first for lowest latency
  if ((action === 'translate' || fastLane) && !hasMedia && groqKeys.length > 0) {
    const groqModels = action === 'translate' ? GROQ_TRANSLATE_MODELS : GROQ_FAST_MODELS;
    const groqMessages = buildGroqMessages(effectiveTurns, effectiveSystem);
    const temp = action === 'translate' ? 0 : typeof body.temperature === 'number' ? body.temperature : 0.25;
    const maxTokens = fastLane ? body.maxOutputTokens || 512 : body.maxOutputTokens;

    for (const groqKey of groqKeys) {
      for (const model of groqModels) {
        attempts += 1;
        try {
          const res = await callGroqOnce({
            key: groqKey,
            model,
            messages: groqMessages,
            temperature: temp,
            maxTokens,
            expectJson: body.expectJson,
          });
          if (res.ok) {
            return {
              status: 200,
              payload: {
                text: res.text,
                provider: 'groq',
                model,
                usedFallback: attempts > 1,
                fastLane,
              },
            };
          }
          lastStatus = res.status;
          errors.push(res.error);
          if (res.status === 401 || res.status === 403 || res.status === 429) break;
        } catch (err) {
          errors.push(`Groq (${model}) network error: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }
  }

  // GEMINI ROTATION (GEMINI_KEY_1 -> GEMINI_KEY_2 -> GEMINI_KEY_3)
  const geminiPayload = buildGeminiPayload(effectiveTurns, effectiveSystem, {
    expectJson: body.expectJson,
    temperature: action === 'translate' ? 0 : body.temperature,
    maxOutputTokens: fastLane ? body.maxOutputTokens || 512 : body.maxOutputTokens,
  });

  for (const key of geminiKeys) {
    for (const model of geminiModels) {
      attempts += 1;
      try {
        const res = await callGeminiOnce({ key, model, payload: geminiPayload });
        if (res.ok) {
          return {
            status: 200,
            payload: {
              text: res.text,
              provider: 'gemini',
              model,
              usedFallback: attempts > 1,
              fastLane,
            },
          };
        }
        lastStatus = res.status;
        errors.push(res.error);
        if (res.status === 429 || res.status === 503 || res.status === 401 || res.status === 403) {
          break;
        }
      } catch (err) {
        errors.push(`Gemini (${model}) network error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  // FALLBACK TO GROQ (for non-fastLane, non-translate text requests when all Gemini keys fail)
  if (action !== 'translate' && !fastLane && !hasMedia && groqKeys.length > 0) {
    const groqMessages = buildGroqMessages(effectiveTurns, effectiveSystem);
    for (const groqKey of groqKeys) {
      try {
        const res = await callGroqOnce({
          key: groqKey,
          model: GROQ_FALLBACK_MODEL,
          messages: groqMessages,
          temperature: typeof body.temperature === 'number' ? body.temperature : 0.3,
          maxTokens: body.maxOutputTokens,
          expectJson: body.expectJson,
        });
        if (res.ok) {
          return {
            status: 200,
            payload: {
              text: res.text,
              provider: 'groq',
              model: GROQ_FALLBACK_MODEL,
              usedFallback: true,
            },
          };
        }
        lastStatus = res.status;
        errors.push(res.error);
      } catch (err) {
        errors.push(`Groq fallback error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  return {
    status: lastStatus >= 400 ? lastStatus : 502,
    payload: {
      error: errors[errors.length - 1] || 'All AI providers failed.',
      status: lastStatus,
      details: errors,
    },
  };
}

export async function processStreamingChatRequest(
  body: ChatApiRequest,
  env: Record<string, string | undefined> = process.env
): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  const { turns, hasMedia } = normalizeTurns(body);
  if (turns.length === 0) {
    return new Response(
      JSON.stringify({ error: 'Empty request: provide messages, prompt, or inlineData.', status: 400 }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const { geminiKeys, groqKeys } = resolveKeyPools(body, env);
  if (geminiKeys.length === 0 && groqKeys.length === 0) {
    return new Response(
      JSON.stringify({
        error: 'No API keys configured on server (GEMINI_KEY_1..3 / GROQ_KEY).',
        status: 503,
        missingApiKey: true,
      }),
      { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  const action = body.action || 'chat';
  const fastLane = isSimpleFastLaneQuery(action, turns, hasMedia, body.expectJson);
  const requestedModel = (body.model || '').trim() || DEFAULT_GEMINI_MODEL;
  const geminiModels = Array.from(new Set([requestedModel, DEFAULT_GEMINI_MODEL]));

  const effectiveTurns = fastLane ? turns.slice(-5) : turns.slice(-9);
  const effectiveSystem = fastLane
    ? `${body.systemPrompt ? `${body.systemPrompt}\n` : ''}Keep the answer concise, natural, and straight to the point.`
    : body.systemPrompt;

  const sseHeaders = {
    ...corsHeaders,
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  };

  const errors: string[] = [];
  let lastStatus = 502;

  // 1. FAST LANE: Try Groq streaming FIRST (lowest TTFT for simple short questions)
  if (fastLane && !hasMedia && groqKeys.length > 0) {
    const groqMessages = buildGroqMessages(effectiveTurns, effectiveSystem);
    for (const groqKey of groqKeys) {
      for (const model of GROQ_FAST_MODELS) {
        try {
          const streamRes = await openGroqStream({
            key: groqKey,
            model,
            messages: groqMessages,
            temperature: typeof body.temperature === 'number' ? body.temperature : 0.25,
            maxTokens: body.maxOutputTokens || 512,
          });
          if (streamRes.ok) {
            return new Response(
              createUnifiedSseStream(streamRes.body, 'groq', { model, fastLane: true }),
              { status: 200, headers: sseHeaders }
            );
          }
          lastStatus = streamRes.status;
          errors.push(streamRes.error);
          if (streamRes.status === 401 || streamRes.status === 403 || streamRes.status === 429) {
            break;
          }
        } catch (err) {
          errors.push(`Groq (${model}) stream error: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }
  }

  // 2. GEMINI STREAMING ROTATION (GEMINI_KEY_1 -> GEMINI_KEY_2 -> GEMINI_KEY_3)
  const geminiPayload = buildGeminiPayload(effectiveTurns, effectiveSystem, {
    temperature: body.temperature,
    maxOutputTokens: fastLane ? body.maxOutputTokens || 512 : body.maxOutputTokens,
  });

  for (const key of geminiKeys) {
    for (const model of geminiModels) {
      try {
        const streamRes = await openGeminiStream({ key, model, payload: geminiPayload });
        if (streamRes.ok) {
          return new Response(
            createUnifiedSseStream(streamRes.body, 'gemini', { model, fastLane }),
            { status: 200, headers: sseHeaders }
          );
        }
        lastStatus = streamRes.status;
        errors.push(streamRes.error);
        if (
          streamRes.status === 429 ||
          streamRes.status === 503 ||
          streamRes.status === 401 ||
          streamRes.status === 403
        ) {
          break;
        }
      } catch (err) {
        errors.push(`Gemini (${model}) stream error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  // 3. GROQ STREAMING FALLBACK (text-only complex queries when all Gemini keys fail)
  if (!fastLane && !hasMedia && groqKeys.length > 0) {
    const groqMessages = buildGroqMessages(effectiveTurns, effectiveSystem);
    for (const groqKey of groqKeys) {
      try {
        const streamRes = await openGroqStream({
          key: groqKey,
          model: GROQ_FALLBACK_MODEL,
          messages: groqMessages,
          temperature: typeof body.temperature === 'number' ? body.temperature : 0.3,
          maxTokens: body.maxOutputTokens,
        });
        if (streamRes.ok) {
          return new Response(
            createUnifiedSseStream(streamRes.body, 'groq', {
              model: GROQ_FALLBACK_MODEL,
              fastLane: false,
            }),
            { status: 200, headers: sseHeaders }
          );
        }
        lastStatus = streamRes.status;
        errors.push(streamRes.error);
      } catch (err) {
        errors.push(`Groq fallback stream error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  }

  return new Response(
    JSON.stringify({
      error: errors[errors.length - 1] || 'All AI providers failed.',
      status: lastStatus,
      details: errors,
    }),
    {
      status: lastStatus >= 400 ? lastStatus : 502,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    }
  );
}

export default async function handler(req: Request): Promise<Response> {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method Not Allowed', status: 405 }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await req.json()) as ChatApiRequest;
    if (body.stream) {
      return await processStreamingChatRequest(body, process.env);
    }
    const { status, payload } = await processChatRequest(body, process.env);
    return new Response(JSON.stringify(payload), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON payload';
    return new Response(JSON.stringify({ error: msg, status: 400 }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
}
