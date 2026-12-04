import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Send,
  Paperclip,
  Bot,
  Copy,
  Check,
  Loader2,
} from 'lucide-react';
import { resolveImageMimeType, stripDataUrlPrefix } from '../utils/fileProcessor';
import { getChatApiUrl } from '../utils/apiEndpoint';
import { batchTranslateTexts, getCachedTranslation } from '../services/translationService';

interface StudyBotDrawerProps {
  open: boolean;
  isOverlay: boolean;
  lang: BotLang;
  onClose: () => void;
}

interface ChatMedia {
  name: string;
  mimeType: string;
  base64: string;
  dataUrl: string;
  isVideo: boolean;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  originalLang?: BotLang;
  i18nKey?: 'welcome';
  media?: ChatMedia | null;
}

type BotLang = 'vi' | 'en';

const BOT_I18N: Record<
  BotLang,
  {
    title: string;
    placeholder: string;
    send: string;
    thinking: string;
    translating: string;
    attachMedia: string;
    close: string;
    user: string;
    ai: string;
    welcome: string;
    defaultImagePrompt: string;
    systemPrompt: string;
  }
> = {
  vi: {
    title: 'Trợ lý AI & OCR',
    placeholder: 'Hỏi bất cứ điều gì, dán văn bản hoặc gửi ảnh/video (Enter gửi)...',
    send: 'Gửi',
    thinking: 'Đang trả lời...',
    translating: 'Đang dịch...',
    attachMedia: 'Đính kèm ảnh hoặc video',
    close: 'Đóng',
    user: 'Bạn',
    ai: 'StudyBot AI',
    welcome:
      'Xin chào! Mình là **Trợ lý AI & OCR**. Bạn có thể hỏi bất kỳ câu hỏi nào, dán đoạn văn bản cần giải thích/tóm tắt, hoặc gửi **ảnh / video** để mình đọc chữ và trả lời trực tiếp.',
    defaultImagePrompt:
      'Hãy trích xuất chính xác toàn bộ chữ có trong ảnh này, giữ nguyên cấu trúc và công thức nếu có.',
    systemPrompt: [
      'Bạn là trợ lý AI đa năng, thân thiện và thực tế ("hỏi gì đáp nấy").',
      '- Trả lời trực tiếp, tự nhiên và đi thẳng vào trọng tâm mọi câu hỏi hoặc yêu cầu của người dùng. Không ép câu trả lời vào khuôn mẫu cố định (như Study Note / Given data / Dữ kiện / Công thức) trừ khi người dùng thực sự yêu cầu giải bài tập từng bước.',
      '- Trình bày gọn gàng, dễ đọc bằng đoạn văn ngắn hoặc gạch đầu dòng khi phù hợp.',
      '- Khi người dùng gửi ảnh chụp, hình ảnh hoặc video (kèm câu hỏi hoặc không kèm chữ): trích xuất chính xác nội dung chữ/công thức/thông tin quan trọng (OCR) và trả lời trực tiếp theo yêu cầu.',
      '- Luôn trả lời tự nhiên bằng Tiếng Việt.',
    ].join('\n'),
  },
  en: {
    title: 'AI Assistant & OCR',
    placeholder: 'Ask anything, paste text, or attach image/video (Enter to send)...',
    send: 'Send',
    thinking: 'Thinking...',
    translating: 'Translating...',
    attachMedia: 'Attach image or video',
    close: 'Close',
    user: 'You',
    ai: 'StudyBot AI',
    welcome:
      'Hi! I am your **AI & OCR Assistant**. Ask me anything, paste text to explain or summarize, or attach an **image / video** and I will extract the text and answer directly.',
    defaultImagePrompt:
      'Please extract all text from this image accurately, preserving the original structure and any formulas.',
    systemPrompt: [
      'You are a versatile, natural, and helpful AI assistant.',
      '- Answer directly and naturally, addressing exactly what the user asks. Do NOT force responses into a rigid template (such as Study Note / Given data / Core formula) unless the user specifically asks for a step-by-step math/science solution.',
      '- Keep formatting clean and easy to scan using short paragraphs or bullet points when helpful.',
      '- When an image, screenshot, or video is attached (with or without text), accurately extract the text, formulas, or key information (OCR) and directly answer according to the user’s request.',
      '- Always respond naturally in English.',
    ].join('\n'),
  },
};

async function callBackendChatStream(
  lang: BotLang,
  promptText: string,
  media?: ChatMedia | null,
  history: ChatMessage[] = [],
  onChunk?: (partialText: string) => void
): Promise<string> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return lang === 'en'
      ? '⚠️ You appear to be offline. Please check your internet connection and try again.'
      : '⚠️ Trình duyệt đang ngoại tuyến (offline). Vui lòng kiểm tra kết nối mạng và thử lại.';
  }

  const effectivePrompt = promptText || (media ? BOT_I18N[lang].defaultImagePrompt : '');

  const currentInlineData: Array<{ mimeType: string; data: string }> = [];
  if (media) {
    const pureBase64 = stripDataUrlPrefix(media.base64 || media.dataUrl);
    if (!pureBase64) {
      return lang === 'en'
        ? '⚠️ Could not extract Base64 image data from the attached file. Please try selecting the image again.'
        : '⚠️ Không thể trích xuất dữ liệu Base64 từ tệp ảnh đính kèm. Vui lòng thử chọn lại ảnh.';
    }
    currentInlineData.push({
      mimeType: media.mimeType || 'image/jpeg',
      data: pureBase64,
    });
  }

  // Send only recent history (max 8 messages; backend trims to 4 on Fast Lane)
  // Never stuff entire deck/outline content into routine chat messages
  const recentHistory = history
    .filter((m) => m.id !== 'welcome' && m.text.trim().length > 0)
    .slice(-8)
    .map((m) => ({
      role: m.role === 'ai' ? ('model' as const) : ('user' as const),
      text: m.text,
    }));

  const payload = {
    action: 'chat' as const,
    stream: true,
    systemPrompt: BOT_I18N[lang].systemPrompt,
    messages: [
      ...recentHistory,
      {
        role: 'user' as const,
        text: effectivePrompt,
        ...(currentInlineData.length > 0 ? { inlineData: currentInlineData } : {}),
      },
    ],
  };

  try {
    const res = await fetch(getChatApiUrl(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    // Stream SSE tokens in real time as soon as the first token arrives
    if (res.ok && contentType.includes('text/event-stream') && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let fullText = '';
      let streamErr = '';

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const dataStr = trimmed.slice(5).trim();
            if (!dataStr || dataStr === '[DONE]') continue;
            try {
              const parsed = JSON.parse(dataStr) as {
                delta?: string;
                error?: string;
              };
              if (parsed.error) {
                streamErr = parsed.error;
              } else if (parsed.delta) {
                fullText += parsed.delta;
                onChunk?.(fullText);
              }
            } catch {
              // ignore partial SSE lines
            }
          }
        }
      } finally {
        reader.releaseLock();
      }

      if (fullText) return fullText;
      if (streamErr) {
        return lang === 'en'
          ? `⚠️ AI stream error:\n\n\`${streamErr}\``
          : `⚠️ Lỗi luồng phản hồi AI:\n\n\`${streamErr}\``;
      }
      return lang === 'en'
        ? '⚠️ AI returned an empty response. Please try again.'
        : '⚠️ AI trả về phản hồi trống. Vui lòng thử lại.';
    }

    // Fallback JSON response (or error JSON)
    const data = (await res.json().catch(() => ({}))) as {
      text?: string;
      error?: string;
      details?: string[];
    };

    if (!res.ok || !data.text) {
      const errDetail =
        data.error ||
        (Array.isArray(data.details) && data.details.length > 0
          ? data.details[data.details.length - 1]
          : `HTTP ${res.status} (${res.statusText})`);
      return lang === 'en'
        ? `⚠️ AI request failed:\n\n\`${errDetail}\``
        : `⚠️ Gọi AI thất bại:\n\n\`${errDetail}\``;
    }

    onChunk?.(data.text);
    return data.text;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    return lang === 'en'
      ? `⚠️ Could not reach \`/api/chat\`:\n\n\`${msg}\``
      : `⚠️ Không thể kết nối tới \`/api/chat\`:\n\n\`${msg}\``;
  }
}

const CodeBlock: React.FC<{ lang: string; code: string }> = ({ lang, code }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="my-2 rounded-lg overflow-hidden bg-[#1e293b] text-[#f8fafc] text-xs">
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/10 text-[11px] text-slate-300">
        <span>{lang || 'code'}</span>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(code).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-white/20 hover:bg-white/10"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'OK' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto font-mono leading-relaxed">{code}</pre>
    </div>
  );
};

const MarkdownMessage: React.FC<{ text: string }> = ({ text }) => {
  const segments = text.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-1.5 text-xs sm:text-sm leading-relaxed">
      {segments.map((seg, i) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3);
          const firstNl = inner.indexOf('\n');
          const lang = firstNl > -1 ? inner.slice(0, firstNl).trim() : '';
          const code = firstNl > -1 ? inner.slice(firstNl + 1) : inner;
          return <CodeBlock key={i} lang={lang} code={code.trim()} />;
        }

        const formatted = seg
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
          .replace(/\*(.+?)\*/g, '<em>$1</em>')
          .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-[var(--mp-subtle)] font-mono text-[11px]">$1</code>')
          .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
          .replace(/\n/g, '<br />');

        return <div key={i} dangerouslySetInnerHTML={{ __html: formatted }} />;
      })}
    </div>
  );
};

export const StudyBotDrawer: React.FC<StudyBotDrawerProps> = ({
  open,
  isOverlay,
  lang,
  onClose,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'ai',
      text: '',
      i18nKey: 'welcome',
    },
  ]);
  const [input, setInput] = useState('');
  const [media, setMedia] = useState<ChatMedia | null>(null);
  const [sending, setSending] = useState(false);
  const [translatingChat, setTranslatingChat] = useState(false);
  const [transVersion, setTransVersion] = useState(0);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  // Prioritized chat translation when drawer is open & user switches VI <-> EN:
  // 1. Immediately translate only the 6 most recent visible messages
  // 2. Silently translate older messages in background
  useEffect(() => {
    if (!open) return;

    const candidates = messages
      .filter((m) => !m.i18nKey && m.text.trim().length > 0 && (m.originalLang || 'vi') !== lang)
      .map((m) => m.text);

    if (candidates.length === 0) return;

    const recentUncached = candidates
      .slice(-6)
      .filter((txt) => !getCachedTranslation(txt, lang));
    const olderUncached = candidates
      .slice(0, -6)
      .filter((txt) => !getCachedTranslation(txt, lang));

    if (recentUncached.length === 0 && olderUncached.length === 0) return;

    const controller = new AbortController();
    const run = async () => {
      if (recentUncached.length > 0) {
        setTranslatingChat(true);
        const res = await batchTranslateTexts({
          texts: recentUncached,
          targetLang: lang,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        setTranslatingChat(false);
        if (res.translatedCount > 0) {
          setTransVersion((v) => v + 1);
        }
      }
      if (olderUncached.length > 0 && !controller.signal.aborted) {
        const res = await batchTranslateTexts({
          texts: olderUncached,
          targetLang: lang,
          signal: controller.signal,
        });
        if (!controller.signal.aborted && res.translatedCount > 0) {
          setTransVersion((v) => v + 1);
        }
      }
    };

    void run();

    return () => {
      controller.abort();
      setTranslatingChat(false);
    };
  }, [open, lang, messages]);

  if (!open) return null;

  const t = BOT_I18N[lang];

  const getDisplayMessageText = (m: ChatMessage): string => {
    if (m.i18nKey) return t[m.i18nKey];
    if (!m.text) return '';
    if ((m.originalLang || 'vi') === lang) return m.text;
    // Reference transVersion to re-evaluate after cache updates
    void transVersion;
    return getCachedTranslation(m.text, lang) || m.text;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onerror = () => {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'ai',
          originalLang: lang,
          text:
            lang === 'en'
              ? `⚠️ Failed to read file \`${file.name}\`.`
              : `⚠️ Không thể đọc tệp \`${file.name}\`.`,
        },
      ]);
    };
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const isVideo = file.type.startsWith('video/');
      const realMime = isVideo
        ? file.type || 'video/mp4'
        : resolveImageMimeType(file.type, dataUrl, file.name);
      const isResizableImage =
        !isVideo &&
        realMime.startsWith('image/') &&
        realMime !== 'image/gif' &&
        realMime !== 'image/svg+xml';

      if (!isResizableImage) {
        const base64 = stripDataUrlPrefix(dataUrl);
        setMedia({
          name: file.name,
          mimeType: realMime,
          base64,
          dataUrl,
          isVideo,
        });
        return;
      }

      const img = new Image();
      img.onerror = () => {
        // Fallback: send raw stripped base64 if Image decode fails
        const base64 = stripDataUrlPrefix(dataUrl);
        setMedia({
          name: file.name,
          mimeType: realMime,
          base64,
          dataUrl,
          isVideo: false,
        });
      };
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        const rawBase64 = stripDataUrlPrefix(dataUrl);
        // Keep original if dimensions <= 1600px and base64 payload < 3.5MB (safe for Netlify Function 6MB limit)
        if (width <= maxDim && height <= maxDim && rawBase64.length < 3_500_000) {
          setMedia({
            name: file.name,
            mimeType: realMime,
            base64: rawBase64,
            dataUrl,
            isVideo: false,
          });
          return;
        }
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setMedia({ name: file.name, mimeType: realMime, base64: rawBase64, dataUrl, isVideo: false });
          return;
        }
        const outMime =
          realMime === 'image/png' && rawBase64.length < 3_500_000
            ? 'image/png'
            : realMime === 'image/webp'
              ? 'image/webp'
              : 'image/jpeg';
        if (outMime === 'image/jpeg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);
        const resizedDataUrl =
          outMime === 'image/png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL(outMime, 0.85);
        const base64 = stripDataUrlPrefix(resizedDataUrl);
        setMedia({
          name: file.name,
          mimeType: outMime,
          base64,
          dataUrl: resizedDataUrl,
          isVideo: false,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if ((!trimmed && !media) || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      originalLang: lang,
      media,
    };
    const aiMsgId = `a-${Date.now() + 1}`;
    const pendingMedia = media;
    const historySnapshot = messages;
    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: aiMsgId, role: 'ai', text: '', originalLang: lang },
    ]);
    setInput('');
    setMedia(null);
    setSending(true);

    const finalReply = await callBackendChatStream(
      lang,
      trimmed,
      pendingMedia,
      historySnapshot,
      (partialText) => {
        setMessages((prev) =>
          prev.map((m) => (m.id === aiMsgId ? { ...m, text: partialText } : m))
        );
      }
    );
    setMessages((prev) =>
      prev.map((m) => (m.id === aiMsgId ? { ...m, text: finalReply, originalLang: lang } : m))
    );
    setSending(false);
  };

  return (
    <>
      {isOverlay && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/40"
          aria-hidden="true"
        />
      )}
      <aside
        className={
          isOverlay
            ? 'fixed inset-y-0 right-0 z-50 w-full max-w-[400px] bg-[var(--mp-card)] border-l border-[var(--mp-border)] flex flex-col shadow-2xl'
            : 'w-[360px] lg:w-[390px] shrink-0 bg-[var(--mp-card)] border-l border-[var(--mp-border)] flex flex-col h-full'
        }
      >
        {/* Header */}
        <div className="h-14 px-4 border-b border-[var(--mp-border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Bot className="w-4 h-4 text-[var(--mp-accent)] shrink-0" />
            <span className="font-bold text-sm text-[var(--mp-text)] truncate">{t.title}</span>
            {translatingChat && (
              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[var(--mp-accent-soft)] text-[var(--mp-accent)] shrink-0">
                <Loader2 className="w-2.5 h-2.5 animate-spin" />
                {t.translating}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="w-8 h-8 rounded-lg text-[var(--mp-muted)] hover:bg-[var(--mp-subtle)] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[var(--mp-bg)]">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col gap-1 ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <span className="text-[10px] font-semibold text-[var(--mp-muted)]">
              {m.role === 'user' ? t.user : t.ai}
            </span>
            {m.media && (
              m.media.isVideo ? (
                <video
                  src={m.media.dataUrl}
                  controls
                  className="max-w-[220px] max-h-[160px] rounded-lg border border-[var(--mp-border)]"
                />
              ) : (
                <img
                  src={m.media.dataUrl}
                  alt={m.media.name}
                  className="max-w-[220px] max-h-[160px] rounded-lg border border-[var(--mp-border)] object-cover"
                />
              )
            )}
            {getDisplayMessageText(m) && (
              <div
                className={`max-w-[90%] px-3.5 py-2.5 rounded-2xl ${
                  m.role === 'user'
                    ? 'bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] rounded-br-sm text-xs sm:text-sm'
                    : 'bg-[var(--mp-card)] border border-[var(--mp-border)] text-[var(--mp-text)] rounded-bl-sm'
                }`}
              >
                {m.role === 'ai' ? (
                  <MarkdownMessage text={getDisplayMessageText(m)} />
                ) : (
                  <div className="whitespace-pre-wrap">{getDisplayMessageText(m)}</div>
                )}
              </div>
            )}
          </div>
        ))}
        {sending && (
          <div className="text-xs text-[var(--mp-muted)] italic">{t.thinking}</div>
        )}
        <div ref={listEndRef} />
      </div>

      {/* Composer */}
      <div className="p-3 border-t border-[var(--mp-border)] bg-[var(--mp-card)] space-y-2 shrink-0">
        {media && (
          <div className="flex items-center gap-2 p-2 rounded-xl bg-[var(--mp-bg)] border border-[var(--mp-border)]">
            {media.isVideo ? (
              <video src={media.dataUrl} className="h-12 w-16 rounded object-cover" />
            ) : (
              <img src={media.dataUrl} alt={media.name} className="h-12 w-16 rounded object-cover" />
            )}
            <span className="flex-1 text-xs text-[var(--mp-muted)] truncate">{media.name}</span>
            <button
              type="button"
              onClick={() => setMedia(null)}
              className="w-6 h-6 rounded-md text-[var(--mp-muted)] hover:text-[var(--mp-danger)]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-end gap-2 p-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)]">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label={t.attachMedia}
            title={t.attachMedia}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--mp-muted)] hover:text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={t.placeholder}
            className="flex-1 bg-transparent border-none outline-none resize-none text-xs sm:text-sm text-[var(--mp-text)] max-h-28 py-1"
          />
          <button
            type="button"
            disabled={sending || (!input.trim() && !media)}
            onClick={handleSend}
            className="h-8 px-3 rounded-lg bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-xs font-semibold disabled:opacity-50 flex items-center gap-1 shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t.send}</span>
          </button>
          </div>
        </div>
      </aside>
    </>
  );
};
