import { NavTab, StudyDeck } from '../types';
import { AppLang } from '../utils/i18n';
import { getChatApiUrl } from '../utils/apiEndpoint';

const TRANS_CACHE_KEY = 'mindpath_trans_cache_v2';
const MAX_CACHE_ENTRIES = 2400;

let memoryCache: Map<string, string> | null = null;

/** Fast FNV-1a 32-bit hash for compact localStorage cache keys */
function hashString(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

function makeCacheKey(text: string, targetLang: AppLang): string {
  const trimmed = text.trim();
  return `${targetLang}:${trimmed.length}:${hashString(trimmed)}`;
}

function ensureCacheLoaded(): Map<string, string> {
  if (memoryCache) return memoryCache;
  memoryCache = new Map<string, string>();
  try {
    const raw = localStorage.getItem(TRANS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string') {
            memoryCache.set(k, v);
          }
        }
      }
    }
  } catch {
    // ignore corrupted cache
  }
  return memoryCache;
}

function persistCache(): void {
  const cache = ensureCacheLoaded();
  try {
    if (cache.size > MAX_CACHE_ENTRIES) {
      const excess = cache.size - MAX_CACHE_ENTRIES;
      const keys = cache.keys();
      for (let i = 0; i < excess; i++) {
        const next = keys.next();
        if (!next.done) cache.delete(next.value);
      }
    }
    const obj: Record<string, string> = {};
    cache.forEach((v, k) => {
      obj[k] = v;
    });
    localStorage.setItem(TRANS_CACHE_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedTranslation(text: string, targetLang: AppLang): string | undefined {
  const trimmed = text.trim();
  if (!trimmed) return text;
  const cache = ensureCacheLoaded();
  return cache.get(makeCacheKey(trimmed, targetLang));
}

export function setCachedTranslation(text: string, targetLang: AppLang, translated: string): void {
  const trimmed = text.trim();
  if (!trimmed || !translated.trim()) return;
  const cache = ensureCacheLoaded();
  cache.set(makeCacheKey(trimmed, targetLang), translated.trim());
}

function shouldSkipTranslation(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  // Pure numbers, punctuation, or pure LaTeX math symbols without letters
  if (/^[\d\s.,+\-*/=<>^_{}()[\]$\\:;!?%'"•–—→]+$/.test(trimmed)) return true;
  return false;
}

/**
 * Collect ONLY strings currently visible on `activeTab` (Priority 1)
 * so switching VI <-> EN translates the visible screen in < 1 second.
 */
export function collectPriorityStringsForTab(
  activeDeck: StudyDeck,
  allDecks: StudyDeck[],
  activeTab: NavTab,
  targetLang: AppLang
): string[] {
  const out: string[] = [];
  const push = (s?: string) => {
    if (s && s.trim() && !shouldSkipTranslation(s)) {
      out.push(s.trim());
    }
  };

  // Always translate deck titles & subjects for header dropdown + sample deck cards
  for (const d of allDecks) {
    if ((d.sourceLang || 'vi') !== targetLang) {
      push(d.title);
      push(d.subject);
    }
  }

  if ((activeDeck.sourceLang || 'vi') === targetLang) {
    return out;
  }

  if (activeTab === 'ingest') {
    // Only titles & subjects are visible in IngestView right-hand sample cards
    return out;
  }

  if (activeTab === 'mindmap') {
    for (const b of activeDeck.branches) {
      push(b.name);
      push(b.summary);
      for (const kp of b.keyPoints) push(kp);
      push(b.tip);
      push(b.sourceQuote);
    }
    return out;
  }

  if (activeTab === 'schedule') {
    for (const b of activeDeck.branches) {
      push(b.name);
      push(b.summary);
    }
    return out;
  }

  // activeTab === 'quiz'
  for (const b of activeDeck.branches) {
    push(b.name);
    push(b.summary);
  }
  for (const q of activeDeck.questions) {
    push(q.question);
    for (const opt of q.options) push(opt);
    push(q.explanation);
    push(q.sourceQuote);
  }
  for (const log of activeDeck.adaptiveLogs.slice(0, 12)) {
    push(log.branchName);
    push(log.message);
  }
  return out;
}

/**
 * Collect remaining strings of `activeDeck` for silent background prefetching.
 */
export function collectBackgroundStringsForDeck(
  activeDeck: StudyDeck,
  targetLang: AppLang
): string[] {
  if ((activeDeck.sourceLang || 'vi') === targetLang) return [];
  return collectDeckStrings(activeDeck, false);
}

export function collectDeckStrings(deck: StudyDeck, includeRawText = true): string[] {
  const out: string[] = [];
  const push = (s?: string) => {
    if (s && s.trim() && !shouldSkipTranslation(s)) {
      out.push(s.trim());
    }
  };

  push(deck.title);
  push(deck.subject);
  if (includeRawText && deck.rawText && deck.rawText.trim().length <= 8000) {
    push(deck.rawText);
  }

  for (const b of deck.branches) {
    push(b.name);
    push(b.summary);
    for (const kp of b.keyPoints) push(kp);
    push(b.tip);
    push(b.sourceQuote);
  }

  for (const q of deck.questions) {
    push(q.question);
    for (const opt of q.options) push(opt);
    push(q.explanation);
    push(q.sourceQuote);
  }

  for (const log of deck.adaptiveLogs) {
    push(log.branchName);
    push(log.message);
  }

  return out;
}

export function translateDeckFromCache(deck: StudyDeck, targetLang: AppLang): StudyDeck {
  const sourceLang = deck.sourceLang || 'vi';
  if (sourceLang === targetLang) return deck;

  const tr = (s?: string): string => {
    if (!s) return s || '';
    return getCachedTranslation(s, targetLang) || s;
  };
  const trOpt = (s?: string): string | undefined => {
    if (!s) return s;
    return getCachedTranslation(s, targetLang) || s;
  };

  return {
    ...deck,
    title: tr(deck.title),
    subject: tr(deck.subject),
    rawText: deck.rawText ? tr(deck.rawText) : deck.rawText,
    branches: deck.branches.map((b) => ({
      ...b,
      name: tr(b.name),
      summary: tr(b.summary),
      keyPoints: b.keyPoints.map((kp) => tr(kp)),
      tip: tr(b.tip),
      sourceQuote: trOpt(b.sourceQuote),
    })),
    questions: deck.questions.map((q) => ({
      ...q,
      question: tr(q.question),
      options: [
        tr(q.options[0]),
        tr(q.options[1]),
        tr(q.options[2]),
        tr(q.options[3]),
      ] as [string, string, string, string],
      explanation: tr(q.explanation),
      sourceQuote: trOpt(q.sourceQuote),
    })),
    adaptiveLogs: deck.adaptiveLogs.map((log) => ({
      ...log,
      branchName: tr(log.branchName),
      message: tr(log.message),
    })),
  };
}

function cleanJsonBlock(raw: string): string {
  let cleaned = raw.trim();
  const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) cleaned = fence[1].trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    cleaned = cleaned.slice(start, end + 1);
  }
  return cleaned;
}

async function callTranslateChunk(
  chunk: string[],
  targetLang: AppLang,
  signal?: AbortSignal
): Promise<{ data?: Record<string, string>; error?: string }> {
  const targetName = targetLang === 'en' ? 'English' : 'Vietnamese';
  const payloadObj: Record<string, string> = {};
  chunk.forEach((txt, idx) => {
    payloadObj[String(idx)] = txt;
  });

  const prompt = [
    `Translate all string values in the JSON object below into natural, accurate ${targetName}.`,
    `STRICT RULES:`,
    `1. Return ONLY a valid JSON object with the EXACT same numeric keys ("0", "1", ...).`,
    `2. Preserve all LaTeX formulas ($...$, $$...$$), markdown formatting (**bold**, \`code\`), numbers, and symbols intact.`,
    `3. If a value is already in ${targetName}, keep it natural in ${targetName}.`,
    `4. Do not add any commentary outside the JSON.`,
    ``,
    JSON.stringify(payloadObj),
  ].join('\n');

  try {
    const res = await fetch(getChatApiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal,
      body: JSON.stringify({
        action: 'translate',
        prompt,
        expectJson: true,
        temperature: 0,
      }),
    });

    const body = (await res.json().catch(() => ({}))) as {
      text?: string;
      error?: string;
    };

    if (res.ok && body.text) {
      return { data: JSON.parse(cleanJsonBlock(body.text)) as Record<string, string> };
    }

    return { error: body.error || `Translation HTTP ${res.status}` };
  } catch (err) {
    if (signal?.aborted) throw err;
    return { error: err instanceof Error ? err.message : String(err) };
  }
}

export interface BatchTranslateResult {
  translatedCount: number;
  error?: string;
}

export async function batchTranslateTexts(params: {
  texts: string[];
  targetLang: AppLang;
  signal?: AbortSignal;
}): Promise<BatchTranslateResult> {
  const { texts, targetLang, signal } = params;

  // Deduplicate and filter already cached
  const uniqueMissing: string[] = [];
  const seen = new Set<string>();
  for (const raw of texts) {
    const trimmed = raw.trim();
    if (!trimmed || shouldSkipTranslation(trimmed) || seen.has(trimmed)) continue;
    seen.add(trimmed);
    if (!getCachedTranslation(trimmed, targetLang)) {
      uniqueMissing.push(trimmed);
    }
  }

  if (uniqueMissing.length === 0) {
    return { translatedCount: 0 };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { translatedCount: 0, error: 'Offline' };
  }

  // Chunk into batches of max 35 items or ~9500 chars
  const chunks: string[][] = [];
  let current: string[] = [];
  let currentLen = 0;

  for (const item of uniqueMissing) {
    if (current.length >= 35 || (current.length > 0 && currentLen + item.length > 9500)) {
      chunks.push(current);
      current = [];
      currentLen = 0;
    }
    current.push(item);
    currentLen += item.length;
  }
  if (current.length > 0) chunks.push(current);

  let translatedCount = 0;
  try {
    for (const chunk of chunks) {
      if (signal?.aborted) break;
      const chunkRes = await callTranslateChunk(chunk, targetLang, signal);
      if (!chunkRes.data) {
        return { translatedCount, error: chunkRes.error };
      }
      const resultObj = chunkRes.data;
      chunk.forEach((orig, idx) => {
        const val = resultObj[String(idx)];
        if (typeof val === 'string' && val.trim()) {
          setCachedTranslation(orig, targetLang, val.trim());
          translatedCount += 1;
        }
      });
      persistCache();
    }
    return { translatedCount };
  } catch (err) {
    persistCache();
    return {
      translatedCount,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
