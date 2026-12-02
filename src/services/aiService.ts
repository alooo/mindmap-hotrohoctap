import { Branch, ProcessedImage, QuestionDifficulty, QuizQuestion } from '../types';
import { clampMastery } from '../utils/spacedRepetition';

export const DEFAULT_OPENROUTER_KEY =
  (import.meta.env.VITE_OPENROUTER_API_KEY as string | undefined)?.trim() || '';

const BEST_PROVIDER_SESSION_KEY = 'mindpath_best_ai_provider_v1';

export type ProviderKind = 'openrouter' | 'gemini' | 'groq';

export interface ProviderEntry {
  id: string;
  provider: ProviderKind;
  apiKey: string;
  model: string;
}

export const OPENROUTER_FREE_MODELS = [
  'qwen/qwen2.5-vl-72b-instruct:free',
  'qwen/qwen3-32b:free',
  'google/gemma-3-27b-it:free',
  'meta-llama/llama-3.3-70b-instruct:free',
] as const;

export const GROQ_MODELS = ['llama-3.3-70b-versatile', 'qwen-qwq-32b'] as const;

export function parseApiKeys(rawKeys?: string): string[] {
  const userKeys = (rawKeys || '')
    .split(/[,\r\n]+/)
    .map((k) => k.trim())
    .filter(Boolean);

  const combined = [...userKeys];
  if (!combined.includes(DEFAULT_OPENROUTER_KEY)) {
    combined.push(DEFAULT_OPENROUTER_KEY);
  }
  return Array.from(new Set(combined));
}

export function detectProviderKind(key: string): ProviderKind {
  if (key.startsWith('AIza')) return 'gemini';
  if (key.startsWith('gsk_')) return 'groq';
  return 'openrouter';
}

export function buildProviderPool(rawKeys?: string, hasImages = false): ProviderEntry[] {
  const keys = parseApiKeys(rawKeys);
  const pool: ProviderEntry[] = [];

  for (const key of keys) {
    const kind = detectProviderKind(key);
    const suffix = key.slice(-6);
    if (kind === 'openrouter') {
      const models = hasImages
        ? [
            'qwen/qwen2.5-vl-72b-instruct:free',
            'google/gemma-3-27b-it:free',
            'qwen/qwen3-32b:free',
            'meta-llama/llama-3.3-70b-instruct:free',
          ]
        : [...OPENROUTER_FREE_MODELS];
      for (const model of models) {
        pool.push({
          id: `openrouter:${model}:${suffix}`,
          provider: 'openrouter',
          apiKey: key,
          model,
        });
      }
    } else if (kind === 'gemini') {
      pool.push({
        id: `gemini:gemini-2.5-flash:${suffix}`,
        provider: 'gemini',
        apiKey: key,
        model: 'gemini-2.5-flash',
      });
    } else if (kind === 'groq') {
      for (const model of GROQ_MODELS) {
        pool.push({
          id: `groq:${model}:${suffix}`,
          provider: 'groq',
          apiKey: key,
          model,
        });
      }
    }
  }

  // Prioritize last known working provider from sessionStorage
  try {
    const bestId = sessionStorage.getItem(BEST_PROVIDER_SESSION_KEY);
    if (bestId) {
      const idx = pool.findIndex((p) => p.id === bestId);
      if (idx > 0) {
        const [best] = pool.splice(idx, 1);
        pool.unshift(best);
      }
    }
  } catch {
    // ignore sessionStorage errors
  }

  return pool;
}

interface RawBranch {
  id?: string;
  name?: string;
  summary?: string;
  keyPoints?: string[];
  tip?: string;
  sourceQuote?: string;
  mastery?: number;
  nextReviewDays?: number;
}

interface RawQuestion {
  branchId?: string;
  difficulty?: number;
  question?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  sourceQuote?: string;
}

interface RawAnalyzeResponse {
  subject?: string;
  title?: string;
  branches?: RawBranch[];
  questions?: RawQuestion[];
}

function normalizeDifficulty(val: unknown): QuestionDifficulty {
  if (val === 3 || val === '3') return 3;
  if (val === 2 || val === '2') return 2;
  return 1;
}

function cleanJsonResponse(raw: string): string {
  let cleaned = raw.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs = 12000
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

async function callSingleProvider(params: {
  entry: ProviderEntry;
  systemPrompt?: string;
  userText: string;
  images?: ProcessedImage[];
}): Promise<string> {
  const { entry, systemPrompt, userText, images = [] } = params;
  const referer =
    typeof window !== 'undefined' ? window.location.origin : 'https://mindpath.ai';

  if (entry.provider === 'gemini') {
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (systemPrompt) parts.push({ text: systemPrompt });
    parts.push({ text: userText });
    for (const img of images) {
      parts.push({
        inlineData: { mimeType: img.mimeType, data: img.base64 },
      });
    }

    const res = await fetchWithTimeout(
      `https://generativelanguage.googleapis.com/v1beta/models/${entry.model}:generateContent?key=${encodeURIComponent(entry.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      }
    );

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini trả về rỗng.');
    return text;
  }

  if (entry.provider === 'groq') {
    const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
    if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
    messages.push({ role: 'user', content: userText });

    const res = await fetchWithTimeout('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${entry.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: entry.model,
        messages,
        temperature: 0.3,
      }),
    });

    if (!res.ok) {
      throw new Error(`Groq HTTP ${res.status}`);
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (!text) throw new Error('Groq trả về rỗng.');
    return text;
  }

  // OpenRouter
  const userContent:
    | string
    | Array<{ type: 'text'; text: string } | { type: 'image_url'; image_url: { url: string } }> =
    images.length > 0
      ? [
          { type: 'text', text: userText },
          ...images.map((img) => ({
            type: 'image_url' as const,
            image_url: { url: img.dataUrl },
          })),
        ]
      : userText;

  const messages: Array<{ role: 'system' | 'user'; content: typeof userContent }> = [];
  if (systemPrompt) messages.push({ role: 'system', content: systemPrompt });
  messages.push({ role: 'user', content: userContent });

  const res = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${entry.apiKey}`,
      'HTTP-Referer': referer,
      'X-Title': 'MindPath AI',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: entry.model,
      messages,
      temperature: 0.3,
    }),
  });

  if (!res.ok) {
    throw new Error(`OpenRouter HTTP ${res.status}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('OpenRouter trả về rỗng.');
  return text;
}

async function executeWithFailover<T>(params: {
  rawKeys?: string;
  hasImages?: boolean;
  systemPrompt?: string;
  userText: string;
  images?: ProcessedImage[];
  parseAndValidate: (rawText: string) => T;
}): Promise<{ data: T; usedFallback: boolean; providerLabel: string }> {
  const pool = buildProviderPool(params.rawKeys, params.hasImages);
  let lastError: Error | null = null;

  for (let i = 0; i < pool.length; i++) {
    const entry = pool[i];
    try {
      const raw = await callSingleProvider({
        entry,
        systemPrompt: params.systemPrompt,
        userText: params.userText,
        images: params.images,
      });
      const parsed = params.parseAndValidate(raw);
      try {
        sessionStorage.setItem(BEST_PROVIDER_SESSION_KEY, entry.id);
      } catch {
        // ignore
      }
      return {
        data: parsed,
        usedFallback: i > 0,
        providerLabel: `${entry.provider} (${entry.model})`,
      };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      continue;
    }
  }

  throw lastError || new Error('Tất cả nguồn AI đều bận hoặc hết lượt.');
}

export async function analyzeDocumentWithOpenRouter(params: {
  titleHint: string;
  subjectHint: string;
  textContent: string;
  images: ProcessedImage[];
  apiKey?: string;
}): Promise<{
  title: string;
  subject: string;
  branches: Branch[];
  questions: QuizQuestion[];
  usedFallback: boolean;
}> {
  const systemPrompt = `Bạn là chuyên gia sư phạm MindPath AI cho học sinh Việt Nam.
Đọc tài liệu (văn bản và/hoặc ảnh vở ghi) và trả về DUY NHẤT một JSON object hợp lệ:
{
  "subject": "Tên môn học",
  "title": "Tên chủ đề/đề cương ngắn gọn",
  "branches": [
    {
      "id": "b-1",
      "name": "Tên nhánh (3-7 từ)",
      "summary": "Tóm tắt 1-2 câu. Công thức bọc trong $...$ hoặc $$...$$ chuẩn LaTeX.",
      "keyPoints": ["Ý cốt lõi 1", "Ý cốt lõi 2", "Ý cốt lõi 3"],
      "tip": "1 mẹo nhớ nhanh.",
      "mastery": 45,
      "nextReviewDays": 0
    }
  ],
  "questions": [
    {
      "branchId": "b-1",
      "difficulty": 1,
      "question": "Nội dung câu hỏi (dùng $...$ cho công thức)",
      "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
      "correctIndex": 0,
      "explanation": "Giải thích chi tiết."
    }
  ]
}
Quy tắc: 3-6 branches; 8-12 questions chia đều cho các nhánh, đủ 3 mức 1 (Nhận biết), 2 (Thông hiểu), 3 (Vận dụng). Tiếng Việt chuẩn.`;

  const textParts: string[] = [];
  if (params.titleHint.trim()) textParts.push(`Tiêu đề gợi ý: ${params.titleHint.trim()}`);
  if (params.subjectHint.trim()) textParts.push(`Môn học gợi ý: ${params.subjectHint.trim()}`);
  if (params.textContent.trim()) {
    textParts.push(`Nội dung tài liệu:\n${params.textContent.slice(0, 45000)}`);
  }
  if (textParts.length === 0) {
    textParts.push('Hãy đọc nội dung trong các trang ảnh đính kèm và trích xuất thành sơ đồ tư duy + câu hỏi.');
  }

  const { data: parsed, usedFallback } = await executeWithFailover<RawAnalyzeResponse>({
    rawKeys: params.apiKey,
    hasImages: params.images.length > 0,
    systemPrompt,
    userText: textParts.join('\n\n'),
    images: params.images,
    parseAndValidate: (raw) => {
      const obj: RawAnalyzeResponse = JSON.parse(cleanJsonResponse(raw));
      if (!Array.isArray(obj.branches) || obj.branches.length === 0) {
        throw new Error('JSON thiếu danh sách branches.');
      }
      return obj;
    },
  });

  const branches: Branch[] = parsed.branches!.slice(0, 6).map((b, idx) => ({
    id: b.id?.trim() || `b-${idx + 1}`,
    name: b.name?.trim() || `Nhánh kiến thức ${idx + 1}`,
    summary: b.summary?.trim() || 'Tóm tắt trọng tâm kiến thức.',
    keyPoints:
      Array.isArray(b.keyPoints) && b.keyPoints.length > 0
        ? b.keyPoints.map((kp) => String(kp).trim()).filter(Boolean)
        : [b.summary?.trim() || `Trọng tâm của ${b.name || `Nhánh ${idx + 1}`}`],
    tip: b.tip?.trim() || 'Ôn lại công thức/mốc sự kiện và tự giải thích bằng lời của mình.',
    sourceQuote: b.sourceQuote?.trim() || undefined,
    mastery: typeof b.mastery === 'number' ? clampMastery(b.mastery) : 45,
    nextReviewDays: typeof b.nextReviewDays === 'number' ? Math.max(0, b.nextReviewDays) : 0,
    reviewStage: 0,
    compressedByExam: false,
    lastReviewedAt: null,
    totalAttempts: 0,
    totalCorrect: 0,
  }));

  const branchIds = new Set(branches.map((b) => b.id));
  const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
  const questions: QuizQuestion[] = rawQuestions
    .filter((q) => q.question && Array.isArray(q.options) && q.options.length >= 4)
    .map((q, idx) => {
      const targetBranchId =
        q.branchId && branchIds.has(q.branchId)
          ? q.branchId
          : branches[idx % branches.length].id;
      const opts = q.options!.slice(0, 4).map((o) => String(o)) as [
        string,
        string,
        string,
        string,
      ];
      const correctIndex =
        typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
          ? q.correctIndex
          : 0;
      return {
        id: `q-ai-${Date.now()}-${idx}`,
        branchId: targetBranchId,
        difficulty: normalizeDifficulty(q.difficulty),
        question: String(q.question),
        options: opts,
        correctIndex,
        explanation: q.explanation?.trim() || 'Đối chiếu lại với ý cốt lõi trong sơ đồ.',
        sourceQuote: q.sourceQuote?.trim() || undefined,
      };
    });

  return {
    title: parsed.title?.trim() || params.titleHint.trim() || 'Đề cương ôn tập mới',
    subject: parsed.subject?.trim() || params.subjectHint.trim() || 'Tổng hợp',
    branches,
    questions,
    usedFallback,
  };
}

export async function generateRemedialQuestionWithOpenRouter(params: {
  branch: Branch;
  missedQuestion: QuizQuestion;
  chosenWrongOption: string;
  apiKey?: string;
}): Promise<QuizQuestion> {
  const prompt = `Học sinh vừa trả lời SAI câu hỏi thuộc nhánh "${params.branch.name}".
- Câu hỏi gốc (mức ${params.missedQuestion.difficulty}): ${params.missedQuestion.question}
- Phương án chọn nhầm: ${params.chosenWrongOption}
- Đáp án đúng: ${params.missedQuestion.options[params.missedQuestion.correctIndex]}
- Ý cốt lõi: ${params.branch.keyPoints.join(' | ')}

Tạo 1 câu hỏi CỦNG CỐ CHUYÊN MÔN mới (không lặp câu cũ) xoáy vào lỗi nhầm lẫn trên. Dùng LaTeX $...$ nếu có công thức.
Trả về DUY NHẤT JSON:
{
  "difficulty": ${params.missedQuestion.difficulty < 3 ? params.missedQuestion.difficulty + 1 : 2},
  "question": "Nội dung câu hỏi củng cố mới",
  "options": ["A", "B", "C", "D"],
  "correctIndex": 0,
  "explanation": "Giải thích rõ điểm dễ nhầm lẫn."
}`;

  const { data: parsed } = await executeWithFailover<RawQuestion>({
    rawKeys: params.apiKey,
    userText: prompt,
    parseAndValidate: (raw) => {
      const obj = JSON.parse(cleanJsonResponse(raw)) as RawQuestion;
      if (!obj.question || !Array.isArray(obj.options) || obj.options.length < 4) {
        throw new Error('JSON câu hỏi củng cố không hợp lệ.');
      }
      return obj;
    },
  });

  const opts = parsed.options!.slice(0, 4) as [string, string, string, string];
  return {
    id: `q-rem-ai-${Date.now()}`,
    branchId: params.branch.id,
    difficulty: normalizeDifficulty(parsed.difficulty),
    question: parsed.question!,
    options: opts,
    correctIndex:
      typeof parsed.correctIndex === 'number' && parsed.correctIndex >= 0 && parsed.correctIndex <= 3
        ? parsed.correctIndex
        : 0,
    explanation: parsed.explanation || params.branch.tip,
    isRemedial: true,
  };
}

export async function ocrImageWithAI(params: {
  image: ProcessedImage;
  apiKey?: string;
}): Promise<{ text: string; usedFallback: boolean }> {
  const { data, usedFallback } = await executeWithFailover<string>({
    rawKeys: params.apiKey,
    hasImages: true,
    userText:
      'Hãy đọc toàn bộ chữ viết tay hoặc văn bản in trong ảnh trang vở này và chép lại nguyên văn bằng tiếng Việt chuẩn (công thức Toán/Lý/Hóa bọc trong $...$). Chỉ trả về nội dung văn bản, không thêm lời bình.',
    images: [params.image],
    parseAndValidate: (raw) => {
      const cleaned = raw.trim();
      if (!cleaned) throw new Error('OCR trả về rỗng.');
      return cleaned;
    },
  });

  return { text: data, usedFallback };
}
