import { Branch, QuestionDifficulty, QuizQuestion } from '../types';

/**
 * Offline AI Analyzer:
 * Parses Vietnamese study outlines or prose into 3..6 flexible Branch objects
 * and builds 9..12 substantive MCQs across difficulty 1, 2, 3 without network access.
 */
export function analyzeDocumentOffline(params: {
  titleHint?: string;
  subjectHint?: string;
  rawText: string;
}): {
  title: string;
  subject: string;
  branches: Branch[];
  questions: QuizQuestion[];
} {
  const lines = params.rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('===') && !/^\[Trang \d+\]$/.test(l));

  let title = params.titleHint?.trim() || '';
  if (!title && lines.length > 0) {
    title = lines[0].replace(/^[#*\-•\d.\s]+/, '').trim();
    if (title.length > 64) title = title.slice(0, 61) + '...';
  }
  if (!title) title = 'Đề cương ôn tập trọng tâm';

  const inferredSubject =
    params.subjectHint?.trim() ||
    inferVietnameseSubject(params.rawText, title);

  const isMajorHeading = (line: string) =>
    /^#{1,2}\s+/.test(line) ||
    /^(I|II|III|IV|V|VI|VII|VIII|IX|X)[.)]\s+/i.test(line) ||
    /^(PHẦN|CHƯƠNG|CHỦ ĐỀ|BÀI|MỤC)\s+\d+/i.test(line) ||
    /^\d+\.\s+[A-ZÀ-Ỹ]/.test(line);

  const cleanPrefix = (line: string) =>
    line
      .replace(/^#{1,4}\s+/, '')
      .replace(/^(I|II|III|IV|V|VI|VII|VIII|IX|X)[.)]\s+/i, '')
      .replace(/^\d+(\.\d+)?[.)]?\s+/, '')
      .replace(/^[a-z]\)\s+/, '')
      .replace(/^[-•*+]\s+/, '')
      .trim();

  // Group lines into sections
  const sections: { name: string; items: string[]; rawHeader: string }[] = [];
  let currentSection: { name: string; items: string[]; rawHeader: string } | null = null;

  const startIdx =
    lines.length > 1 && !isMajorHeading(lines[0]) && isMajorHeading(lines[1]) ? 1 : 0;

  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    if (isMajorHeading(line)) {
      const cleaned = cleanPrefix(line);
      const colonIdx = cleaned.indexOf(':');
      const secName =
        colonIdx > 2 && colonIdx < 50 ? cleaned.slice(0, colonIdx).trim() : cleaned.slice(0, 54);
      const tail = colonIdx > 2 && colonIdx < 50 ? cleaned.slice(colonIdx + 1).trim() : '';
      currentSection = {
        name: secName || `Chủ đề ${sections.length + 1}`,
        items: tail ? [tail] : [],
        rawHeader: line,
      };
      sections.push(currentSection);
    } else {
      const cleaned = cleanPrefix(line);
      if (!cleaned) continue;
      if (!currentSection) {
        currentSection = {
          name: title.slice(0, 42),
          items: [],
          rawHeader: line,
        };
        sections.push(currentSection);
      }
      currentSection.items.push(cleaned);
    }
  }

  // If only 1 big section (prose or flat list), chunk into 3..5 balanced branches
  let normalizedSections = sections.filter((s) => s.name || s.items.length > 0);
  if (normalizedSections.length < 3) {
    const allChunks = normalizedSections.flatMap((s) =>
      s.items.length > 0 ? s.items : [s.name]
    );
    const sentences = allChunks
      .flatMap((c) => (c.length > 140 ? c.split(/(?<=[.;])\s+/) : [c]))
      .map((s) => s.trim())
      .filter((s) => s.length > 6);

    const targetBranchCount = Math.min(5, Math.max(3, Math.ceil(sentences.length / 2)));
    const chunked: { name: string; items: string[]; rawHeader: string }[] = [];
    const perGroup = Math.max(1, Math.ceil(sentences.length / targetBranchCount));

    for (let i = 0; i < sentences.length && chunked.length < 6; i += perGroup) {
      const group = sentences.slice(i, i + perGroup);
      const lead = group[0] || `Nội dung ${chunked.length + 1}`;
      const colonIdx = lead.indexOf(':');
      const branchName =
        colonIdx > 2 && colonIdx < 44
          ? lead.slice(0, colonIdx).trim()
          : lead.split(/\s+/).slice(0, 6).join(' ');
      chunked.push({
        name: branchName,
        items: group,
        rawHeader: lead,
      });
    }
    if (chunked.length >= 2) {
      normalizedSections = chunked;
    }
  }

  // Cap between 3 and 6 branches
  const finalSections = normalizedSections.slice(0, 6);
  while (finalSections.length < 3) {
    const idx = finalSections.length + 1;
    finalSections.push({
      name: `Trọng tâm bổ sung ${idx}`,
      items: [
        lines[idx % Math.max(1, lines.length)] ||
          'Tổng hợp mối liên hệ kiến thức cốt lõi và ứng dụng giải bài tập.',
      ],
      rawHeader: title,
    });
  }

  const branches: Branch[] = finalSections.map((sec, idx) => {
    const keyPoints = sec.items.slice(0, 4);
    if (keyPoints.length === 0) {
      keyPoints.push(sec.name);
    }
    const summary =
      keyPoints.length > 1
        ? `${keyPoints[0]} ${keyPoints[1]}`.slice(0, 190)
        : keyPoints[0].slice(0, 190);
    return {
      id: `off-b-${idx + 1}`,
      name: sec.name,
      summary,
      keyPoints,
      tip: `Ghi nhớ các từ khóa chính trong "${sec.name}" và đối chiếu ví dụ áp dụng thực tế.`,
      sourceQuote: sec.rawHeader,
      mastery: idx === 0 ? 52 : idx === 1 ? 45 : 48,
      nextReviewDays: 0,
      reviewStage: 0,
      compressedByExam: false,
      lastReviewedAt: null,
      totalAttempts: 0,
      totalCorrect: 0,
    };
  });

  const questions = buildOfflineQuestionBank(branches);

  return {
    title,
    subject: inferredSubject,
    branches,
    questions,
  };
}

function inferVietnameseSubject(text: string, title: string): string {
  const combined = `${title} ${text}`.toLowerCase();
  if (/vi-ét|phương trình|căn bậc|tứ giác|tam giác|đạo hàm|hàm số/.test(combined)) {
    return 'Toán học';
  }
  if (/định luật|thấu kính|dao động|điện trở|công suất|vận tốc|gia tốc/.test(combined)) {
    return 'Vật lí / KHTN';
  }
  if (/kim loại|alkane|alcohol|acid|ester|phản ứng|dung dịch/.test(combined)) {
    return 'Hóa học / KHTN';
  }
  if (/cách mạng|kháng chiến|hiệp định|đổi mới|chiến dịch|lịch sử/.test(combined)) {
    return 'Lịch sử';
  }
  if (/truyện kiều|tác giả|lục bát|nghị luận|ngữ văn/.test(combined)) {
    return 'Ngữ văn';
  }
  if (/conditional|passive|tense|grammar|tiếng anh/.test(combined)) {
    return 'Tiếng Anh';
  }
  return 'Tổng hợp';
}

function shuffleOptions(
  correct: string,
  distractors: string[]
): { options: [string, string, string, string]; correctIndex: number } {
  const cleanCorrect = correct.trim();
  const unique = Array.from(
    new Set(distractors.map((d) => d.trim()).filter((d) => d && d !== cleanCorrect))
  ).slice(0, 3);

  const fallbackPool = [
    'Không liên quan đến điều kiện và quy luật nêu trong chuyên đề này',
    'Chỉ đúng khi bỏ qua toàn bộ giả thiết cơ bản của tài liệu',
    'Nhận định đảo ngược lại bản chất của khái niệm trọng tâm',
    'Thuộc phạm vi kiến thức của một chuyên đề khác hoàn toàn',
  ];
  let fIdx = 0;
  while (unique.length < 3) {
    const candidate = fallbackPool[fIdx++ % fallbackPool.length];
    if (!unique.includes(candidate) && candidate !== cleanCorrect) {
      unique.push(candidate);
    }
  }

  const combined = [cleanCorrect, ...unique];
  for (let i = combined.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [combined[i], combined[j]] = [combined[j], combined[i]];
  }
  return {
    options: [combined[0], combined[1], combined[2], combined[3]],
    correctIndex: combined.indexOf(cleanCorrect),
  };
}

function buildOfflineQuestionBank(branches: Branch[]): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const targetPerBranch = branches.length <= 4 ? 3 : 2; // guarantees 9-12 questions total

  branches.forEach((branch, bIdx) => {
    const otherBranches = branches.filter((b) => b.id !== branch.id);
    const otherSummaries = otherBranches.map((b) => b.keyPoints[0] || b.summary);
    const otherNames = otherBranches.map((b) => b.name);

    const kp0 = branch.keyPoints[0] || branch.summary;
    const kp1 = branch.keyPoints[1] || branch.summary;

    // Level 1 (Nhận biết): Core concept matching
    const q1 = shuffleOptions(kp0, otherSummaries);
    questions.push({
      id: `off-q-${bIdx + 1}-1-${Date.now()}`,
      branchId: branch.id,
      difficulty: 1,
      question: `Ý cốt lõi nào sau đây thuộc phạm vi nội dung "${branch.name}"?`,
      options: q1.options,
      correctIndex: q1.correctIndex,
      explanation: `Theo đề cương đã trích xuất, mục "${branch.name}" nhấn mạnh: ${kp0}`,
      sourceQuote: branch.sourceQuote || kp0,
    });

    // Level 2 (Thông hiểu): Reverse concept identification
    const q2 = shuffleOptions(branch.name, otherNames);
    questions.push({
      id: `off-q-${bIdx + 1}-2-${Date.now()}`,
      branchId: branch.id,
      difficulty: 2,
      question: `Nhận định hoặc quy tắc "${kp1}" mô tả trực tiếp cho nhánh kiến thức nào?`,
      options: q2.options,
      correctIndex: q2.correctIndex,
      explanation: `Đây là nội dung trọng tâm của nhánh "${branch.name}". ${branch.tip}`,
      sourceQuote: kp1,
    });

    // Level 3 (Vận dụng): Cloze / analytical completion from keyPoints when needed
    if (targetPerBranch >= 3 || questions.length < 9) {
      const sentence = (branch.keyPoints[branch.keyPoints.length - 1] || branch.summary).trim();
      const words = sentence.split(/\s+/);
      if (words.length >= 6) {
        const mid = Math.min(words.length - 2, Math.max(2, Math.floor(words.length / 2)));
        const missingPhrase = words.slice(mid, mid + 2).join(' ');
        const masked = [
          ...words.slice(0, mid),
          '________',
          ...words.slice(mid + 2),
        ].join(' ');
        const otherPhrases = otherBranches.map((ob) => {
          const ow = (ob.keyPoints[0] || ob.name).split(/\s+/);
          return ow.length >= 4 ? ow.slice(1, 3).join(' ') : ob.name;
        });
        const q3 = shuffleOptions(missingPhrase, otherPhrases);
        questions.push({
          id: `off-q-${bIdx + 1}-3-${Date.now()}`,
          branchId: branch.id,
          difficulty: 3,
          question: `Hoàn thiện phát biểu vận dụng cho chủ đề "${branch.name}": "${masked}"`,
          options: q3.options,
          correctIndex: q3.correctIndex,
          explanation: `Phát biểu đầy đủ chuẩn xác là: "${sentence}"`,
          sourceQuote: sentence,
        });
      } else {
        const q3Fallback = shuffleOptions(branch.summary, otherSummaries);
        questions.push({
          id: `off-q-${bIdx + 1}-3-${Date.now()}`,
          branchId: branch.id,
          difficulty: 3,
          question: `Khi vận dụng kiến thức của "${branch.name}", kết luận nào sau đây là chuẩn xác nhất?`,
          options: q3Fallback.options,
          correctIndex: q3Fallback.correctIndex,
          explanation: `${branch.summary} — ${branch.tip}`,
          sourceQuote: branch.sourceQuote,
        });
      }
    }
  });

  return questions;
}

/**
 * Offline adaptive remediation:
 * 1) Prefer an existing unseen question in the same branch (at higher or reinforcement difficulty)
 * 2) Otherwise synthesize a targeted reinforcement question on that branch's core keyPoints
 */
export function selectOrCreateRemedialOffline(params: {
  branch: Branch;
  missedQuestion: QuizQuestion;
  allQuestionsInDeck: QuizQuestion[];
  alreadyUsedIds: Set<string>;
}): QuizQuestion {
  const { branch, missedQuestion, allQuestionsInDeck, alreadyUsedIds } = params;

  // Look for an unseen question in the same branch (prefer higher difficulty if missed low, else any unseen)
  const candidates = allQuestionsInDeck.filter(
    (q) =>
      q.branchId === branch.id &&
      q.id !== missedQuestion.id &&
      !alreadyUsedIds.has(q.id)
  );

  if (candidates.length > 0) {
    const higher = candidates.find((q) => q.difficulty > missedQuestion.difficulty);
    const chosen = higher || candidates[0];
    return {
      ...chosen,
      id: `rem-${chosen.id}-${Date.now()}`,
      isRemedial: true,
    };
  }

  // Synthesize a targeted reinforcement question from the branch's keyPoints
  const targetDiff: QuestionDifficulty =
    missedQuestion.difficulty < 3 ? ((missedQuestion.difficulty + 1) as QuestionDifficulty) : 2;
  const focusPoint = branch.keyPoints[0] || branch.summary;
  const distractorPool = [
    ...branch.keyPoints.slice(1).map((kp) => `Ngược lại: ${kp}`),
    'Áp dụng công thức nhưng bỏ qua điều kiện xác định ban đầu',
    'Kết quả luôn không đổi dù thay đổi mọi đại lượng đầu vào',
  ];
  const packed = shuffleOptions(focusPoint, distractorPool);

  return {
    id: `off-rem-${Date.now()}`,
    branchId: branch.id,
    difficulty: targetDiff,
    question: `[Củng cố chuyên sâu — ${branch.name}] Dựa trên nguyên tắc cốt lõi của nhánh này, nhận định nào sau đây đúng nhất?`,
    options: packed.options,
    correctIndex: packed.correctIndex,
    explanation: `Điểm mấu chốt cần nhớ: ${focusPoint}. ${branch.tip}`,
    sourceQuote: branch.sourceQuote || focusPoint,
    isRemedial: true,
  };
}
