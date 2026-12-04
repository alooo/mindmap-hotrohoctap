import { Branch, ProcessedImage, QuestionDifficulty, QuizQuestion } from '../types';
import { clampMastery } from '../utils/spacedRepetition';
import { stripDataUrlPrefix } from '../utils/fileProcessor';
import { getChatApiUrl } from '../utils/apiEndpoint';
import { AppLang } from '../utils/i18n';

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

async function executeWithFailover<T>(params: {
  systemPrompt?: string;
  userText: string;
  images?: ProcessedImage[];
  expectJson?: boolean;
  parseAndValidate: (rawText: string) => T;
}): Promise<{ data: T; usedFallback: boolean; providerLabel: string }> {
  const inlineData = (params.images || [])
    .map((img) => ({
      mimeType: img.mimeType || 'image/jpeg',
      data: stripDataUrlPrefix(img.base64 || img.dataUrl),
    }))
    .filter((item) => item.data.length > 0);

  const res = await fetchWithTimeout(
    getChatApiUrl(),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'analyze',
        systemPrompt: params.systemPrompt,
        prompt: params.userText,
        inlineData: inlineData.length > 0 ? inlineData : undefined,
        expectJson: params.expectJson !== false,
      }),
    },
    inlineData.length > 0 ? 35000 : 20000
  );

  const body = (await res.json().catch(() => ({}))) as {
    text?: string;
    provider?: string;
    model?: string;
    usedFallback?: boolean;
    error?: string;
  };

  if (!res.ok || !body.text) {
    throw new Error(body.error || `Backend /api/chat HTTP ${res.status}`);
  }

  const parsed = params.parseAndValidate(body.text);
  return {
    data: parsed,
    usedFallback: Boolean(body.usedFallback),
    providerLabel: `${body.provider || 'backend'} (${body.model || 'gemini-3.5-flash-lite'})`,
  };
}

export async function analyzeDocumentWithOpenRouter(params: {
  titleHint: string;
  subjectHint: string;
  textContent: string;
  images: ProcessedImage[];
  lang?: AppLang;
}): Promise<{
  title: string;
  subject: string;
  branches: Branch[];
  questions: QuizQuestion[];
  usedFallback: boolean;
}> {
  const isEn = params.lang === 'en';
  const systemPrompt = isEn
    ? `You are an expert MindPath AI study designer.
Read the material (text and/or notebook photos) and return ONLY one valid JSON object:
{
  "subject": "Subject name",
  "title": "Concise study deck title",
  "branches": [
    {
      "id": "b-1",
      "name": "Branch title (3-7 words)",
      "summary": "1-2 sentence summary. Wrap formulas in $...$ or $$...$$ LaTeX.",
      "keyPoints": ["Key point 1", "Key point 2", "Key point 3"],
      "tip": "1 quick memory tip.",
      "mastery": 45,
      "nextReviewDays": 0
    }
  ],
  "questions": [
    {
      "branchId": "b-1",
      "difficulty": 1,
      "question": "Question text (use $...$ for formulas)",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Detailed explanation."
    }
  ]
}
Rules: 3-6 branches; 8-12 questions distributed across branches covering levels 1 (Recall), 2 (Understand), 3 (Apply). Write everything in clear, natural English.`
    : `Bạn là chuyên gia sư phạm MindPath AI cho học sinh Việt Nam.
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
  if (params.titleHint.trim()) {
    textParts.push(
      isEn ? `Suggested title: ${params.titleHint.trim()}` : `Tiêu đề gợi ý: ${params.titleHint.trim()}`
    );
  }
  if (params.subjectHint.trim()) {
    textParts.push(
      isEn ? `Suggested subject: ${params.subjectHint.trim()}` : `Môn học gợi ý: ${params.subjectHint.trim()}`
    );
  }
  if (params.textContent.trim()) {
    textParts.push(
      isEn
        ? `Material content:\n${params.textContent.slice(0, 45000)}`
        : `Nội dung tài liệu:\n${params.textContent.slice(0, 45000)}`
    );
  }
  if (textParts.length === 0) {
    textParts.push(
      isEn
        ? 'Please accurately extract all text from the attached image(s), preserving structure and formulas, and build the mind map + quiz questions.'
        : 'Hãy trích xuất chính xác toàn bộ chữ có trong các ảnh đính kèm, giữ nguyên cấu trúc và công thức nếu có, rồi xây dựng sơ đồ tư duy + câu hỏi ôn tập.'
    );
  }

  const { data: parsed, usedFallback } = await executeWithFailover<RawAnalyzeResponse>({
    systemPrompt,
    userText: textParts.join('\n\n'),
    images: params.images,
    expectJson: true,
    parseAndValidate: (raw) => {
      const obj: RawAnalyzeResponse = JSON.parse(cleanJsonResponse(raw));
      if (!Array.isArray(obj.branches) || obj.branches.length === 0) {
        throw new Error(isEn ? 'AI JSON is missing branches.' : 'JSON thiếu danh sách branches.');
      }
      return obj;
    },
  });

  const branches: Branch[] = parsed.branches!.slice(0, 6).map((b, idx) => ({
    id: b.id?.trim() || `b-${idx + 1}`,
    name: b.name?.trim() || (isEn ? `Knowledge Branch ${idx + 1}` : `Nhánh kiến thức ${idx + 1}`),
    summary: b.summary?.trim() || (isEn ? 'Core summary.' : 'Tóm tắt trọng tâm kiến thức.'),
    keyPoints:
      Array.isArray(b.keyPoints) && b.keyPoints.length > 0
        ? b.keyPoints.map((kp) => String(kp).trim()).filter(Boolean)
        : [b.summary?.trim() || (isEn ? `Key focus of ${b.name || `Branch ${idx + 1}`}` : `Trọng tâm của ${b.name || `Nhánh ${idx + 1}`}`)],
    tip:
      b.tip?.trim() ||
      (isEn
        ? 'Review the core formulas/milestones and explain them in your own words.'
        : 'Ôn lại công thức/mốc sự kiện và tự giải thích bằng lời của mình.'),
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
        explanation:
          q.explanation?.trim() ||
          (isEn ? 'Compare against the key points in the mind map.' : 'Đối chiếu lại với ý cốt lõi trong sơ đồ.'),
        sourceQuote: q.sourceQuote?.trim() || undefined,
      };
    });

  return {
    title:
      parsed.title?.trim() ||
      params.titleHint.trim() ||
      (isEn ? 'New Study Deck' : 'Đề cương ôn tập mới'),
    subject:
      parsed.subject?.trim() ||
      params.subjectHint.trim() ||
      (isEn ? 'General' : 'Tổng hợp'),
    branches,
    questions,
    usedFallback,
  };
}

export async function generateRemedialQuestionWithOpenRouter(params: {
  branch: Branch;
  missedQuestion: QuizQuestion;
  chosenWrongOption: string;
  lang?: AppLang;
}): Promise<QuizQuestion> {
  const isEn = params.lang === 'en';
  const prompt = isEn
    ? `The student answered INCORRECTLY on a question in branch "${params.branch.name}".
- Original question (level ${params.missedQuestion.difficulty}): ${params.missedQuestion.question}
- Wrong option chosen: ${params.chosenWrongOption}
- Correct answer: ${params.missedQuestion.options[params.missedQuestion.correctIndex]}
- Key points: ${params.branch.keyPoints.join(' | ')}

Create 1 NEW remedial question (do not repeat the old one) targeting this misconception. Use $...$ LaTeX for formulas.
Return ONLY JSON:
{
  "difficulty": ${params.missedQuestion.difficulty < 3 ? params.missedQuestion.difficulty + 1 : 2},
  "question": "New remedial question text",
  "options": ["A", "B", "C", "D"],
  "correctIndex": 0,
  "explanation": "Clear explanation addressing the misconception."
}`
    : `Học sinh vừa trả lời SAI câu hỏi thuộc nhánh "${params.branch.name}".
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
    userText: prompt,
    expectJson: true,
    parseAndValidate: (raw) => {
      const obj = JSON.parse(cleanJsonResponse(raw)) as RawQuestion;
      if (!obj.question || !Array.isArray(obj.options) || obj.options.length < 4) {
        throw new Error(isEn ? 'Invalid remedial question JSON.' : 'JSON câu hỏi củng cố không hợp lệ.');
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
  lang?: AppLang;
}): Promise<{ text: string; usedFallback: boolean }> {
  const isEn = params.lang === 'en';
  const prompt = isEn
    ? 'Please accurately extract all text from this image, preserving the original structure and any formulas (wrap math/science formulas in $...$). Return only the extracted text without extra commentary.'
    : 'Hãy trích xuất chính xác toàn bộ chữ có trong ảnh này, giữ nguyên cấu trúc và công thức nếu có (công thức Toán/Lý/Hóa bọc trong $...$). Chỉ trả về nội dung văn bản, không thêm lời bình.';

  const { data, usedFallback } = await executeWithFailover<string>({
    userText: prompt,
    images: [params.image],
    expectJson: false,
    parseAndValidate: (raw) => {
      const cleaned = raw.trim();
      if (!cleaned) throw new Error(isEn ? 'OCR returned empty text.' : 'OCR trả về rỗng.');
      return cleaned;
    },
  });

  return { text: data, usedFallback };
}
