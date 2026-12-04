import React, { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Camera,
  FileText,
  Trash2,
  Loader2,
  ArrowRight,
  VideoOff,
  BookOpen,
  Sparkles,
  Eye,
  X,
  ScanLine,
} from 'lucide-react';
import { ProcessedImage, StudyDeck } from '../types';
import { addDaysToDateStr, getTodayDateStr } from '../utils/spacedRepetition';
import {
  compressCanvasFrame,
  compressImageFile,
  processUploadedFiles,
} from '../utils/fileProcessor';
import { analyzeDocumentWithOpenRouter, ocrImageWithAI } from '../services/aiService';
import { analyzeDocumentOffline } from '../services/offlineAi';
import { batchTranslateTexts, getCachedTranslation } from '../services/translationService';
import { AppLang, UI_TEXT } from '../utils/i18n';

interface IngestViewProps {
  activeDeck: StudyDeck;
  sampleDecks: StudyDeck[];
  studentGrade: number;
  isMobileLayout: boolean;
  lang?: AppLang;
  onDeckCreated: (deck: StudyDeck) => void;
  onSelectExistingDeck: (deckId: string) => void;
  onGoToMindMap: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

export const IngestView: React.FC<IngestViewProps> = ({
  activeDeck,
  sampleDecks,
  studentGrade,
  isMobileLayout,
  lang = 'vi',
  onDeckCreated,
  onSelectExistingDeck,
  onGoToMindMap,
  onNotify,
}) => {
  const t = UI_TEXT[lang];
  const [titleHint, setTitleHint] = useState('');
  const [subjectHint, setSubjectHint] = useState('');
  const [rawText, setRawText] = useState('');
  // Preserve original editor inputs & language for lossless VI <-> EN switching
  const originalEditorRef = useRef<{
    lang: AppLang;
    titleHint: string;
    subjectHint: string;
    rawText: string;
  }>({ lang, titleHint: '', subjectHint: '', rawText: '' });
  const prevLangRef = useRef<AppLang>(lang);
  const [selectedFiles, setSelectedFiles] = useState<{ name: string; isScanned: boolean }[]>([]);
  const [capturedImages, setCapturedImages] = useState<ProcessedImage[]>([]);
  const [previewImage, setPreviewImage] = useState<ProcessedImage | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isOcrRunning, setIsOcrRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [expandedText, setExpandedText] = useState(false);

  // Sync editor inputs when user switches VI <-> EN without losing original text
  useEffect(() => {
    if (prevLangRef.current === lang) return;
    prevLangRef.current = lang;

    const orig = originalEditorRef.current;
    if (!orig.titleHint && !orig.subjectHint && !orig.rawText) return;

    if (lang === orig.lang) {
      setTitleHint(orig.titleHint);
      setSubjectHint(orig.subjectHint);
      setRawText(orig.rawText);
      return;
    }

    const textsToTranslate = [orig.titleHint, orig.subjectHint, orig.rawText].filter((s) =>
      s.trim()
    );
    if (textsToTranslate.length === 0) return;

    const applyFromCache = () => {
      if (orig.titleHint) {
        setTitleHint(getCachedTranslation(orig.titleHint, lang) || orig.titleHint);
      }
      if (orig.subjectHint) {
        setSubjectHint(getCachedTranslation(orig.subjectHint, lang) || orig.subjectHint);
      }
      if (orig.rawText) {
        setRawText(getCachedTranslation(orig.rawText, lang) || orig.rawText);
      }
    };

    applyFromCache();

    const controller = new AbortController();
    batchTranslateTexts({
      texts: textsToTranslate,
      targetLang: lang,
      signal: controller.signal,
    }).then((res) => {
      if (!controller.signal.aborted && res.translatedCount > 0) {
        applyFromCache();
      }
    });

    return () => controller.abort();
  }, [lang]);

  const updateTitleHint = (val: string) => {
    setTitleHint(val);
    originalEditorRef.current = { ...originalEditorRef.current, lang, titleHint: val };
  };

  const updateSubjectHint = (val: string) => {
    setSubjectHint(val);
    originalEditorRef.current = { ...originalEditorRef.current, lang, subjectHint: val };
  };

  const updateRawText = (val: string) => {
    setRawText(val);
    originalEditorRef.current = { ...originalEditorRef.current, lang, rawText: val };
  };

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const autoSnapTimerRef = useRef<number | null>(null);
  const [webcamActive, setWebcamActive] = useState(false);
  const [hasCapturedOnce, setHasCapturedOnce] = useState(false);

  const stopWebcam = () => {
    if (autoSnapTimerRef.current) {
      window.clearTimeout(autoSnapTimerRef.current);
      autoSnapTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setWebcamActive(false);
  };

  useEffect(() => {
    return () => stopWebcam();
  }, []);

  const wordCount = rawText.trim() ? rawText.trim().split(/\s+/).length : 0;
  const charCount = rawText.length;

  const handleFilesAdded = async (files: File[]) => {
    if (files.length === 0) return;
    setStatusMsg(t.extractingFiles);
    try {
      const { extractedText, images, scannedPdfNames } = await processUploadedFiles(files);
      const scannedSet = new Set(scannedPdfNames);

      setSelectedFiles((prev) => [
        ...prev,
        ...files.map((f) => ({ name: f.name, isScanned: scannedSet.has(f.name) })),
      ]);

      if (extractedText.trim()) {
        setRawText((prev) => {
          const next = prev.trim() ? `${prev.trim()}\n\n${extractedText.trim()}` : extractedText.trim();
          originalEditorRef.current = { ...originalEditorRef.current, lang, rawText: next };
          return next;
        });
      }
      if (images.length > 0) {
        setCapturedImages((prev) => [...prev, ...images]);
      }

      if (scannedPdfNames.length > 0) {
        onNotify(
          'warning',
          lang === 'en'
            ? `Detected scanned PDF (${scannedPdfNames.join(', ')}): converted pages to images for AI OCR.`
            : `Phát hiện PDF dạng scan (${scannedPdfNames.join(', ')}): đã tự động chuyển sang ảnh trang để gửi AI đọc OCR.`
        );
      } else {
        onNotify(
          'success',
          lang === 'en'
            ? `Loaded ${files.length} file(s). You can review and edit the text before analyzing.`
            : `Đã đọc xong ${files.length} tệp. Bạn có thể kiểm tra và chỉnh sửa văn bản trước khi phân tích.`
        );
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Error reading uploaded file.'
            : 'Lỗi khi đọc tệp tải lên.'
      );
    } finally {
      setStatusMsg('');
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const newImgs: ProcessedImage[] = [];
      for (let i = 0; i < files.length; i++) {
        const compressed = await compressImageFile(
          files[i],
          files[i].name || `${t.pagePrefix} ${capturedImages.length + i + 1}.jpg`
        );
        newImgs.push(compressed);
      }
      setCapturedImages((prev) => [...prev, ...newImgs]);
      onNotify(
        'success',
        lang === 'en'
          ? `Added ${newImgs.length} notebook image(s).`
          : `Đã thêm ${newImgs.length} trang ảnh vở ghi.`
      );
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Error processing selected image.'
            : 'Lỗi xử lý ảnh vừa chọn.'
      );
    }
    e.target.value = '';
  };

  const handleOcrAttachedImages = async () => {
    if (capturedImages.length === 0 || isOcrRunning) return;
    if (!navigator.onLine) {
      onNotify('error', t.offlineImageError);
      return;
    }
    setIsOcrRunning(true);
    setStatusMsg(t.ocrScanning);
    try {
      const extractedParts: string[] = [];
      for (let i = 0; i < capturedImages.length; i++) {
        const img = capturedImages[i];
        setStatusMsg(
          lang === 'en'
            ? `Scanning OCR image ${i + 1}/${capturedImages.length}...`
            : `Đang quét chữ (OCR) ảnh ${i + 1}/${capturedImages.length}...`
        );
        const ocrRes = await ocrImageWithAI({ image: img, lang });
        extractedParts.push(ocrRes.text);
      }
      const joined = extractedParts.join('\n\n');
      setRawText((prev) => {
        const next = prev.trim() ? `${prev.trim()}\n\n${joined}` : joined;
        originalEditorRef.current = { ...originalEditorRef.current, lang, rawText: next };
        return next;
      });
      onNotify('success', t.ocrSuccess);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'OCR failed. Please try again.'
            : 'Quét chữ (OCR) thất bại. Vui lòng thử lại.'
      );
    } finally {
      setIsOcrRunning(false);
      setStatusMsg('');
    }
  };

  const runAutoCaptureAndOcr = async () => {
    if (!videoRef.current) return;
    try {
      const img = compressCanvasFrame(videoRef.current, capturedImages.length + 1);
      setCapturedImages((prev) => [...prev, img]);
      setHasCapturedOnce(true);
      stopWebcam();

      if (navigator.onLine) {
        setStatusMsg(t.ocrScanning);
        try {
          const ocrRes = await ocrImageWithAI({ image: img, lang });
          setRawText((prev) => {
            const next = prev.trim() ? `${prev.trim()}\n\n${ocrRes.text}` : ocrRes.text;
            originalEditorRef.current = { ...originalEditorRef.current, lang, rawText: next };
            return next;
          });
          onNotify('success', t.ocrSuccess);
        } catch (err) {
          onNotify(
            'error',
            err instanceof Error
              ? err.message
              : lang === 'en'
                ? 'OCR failed for captured image.'
                : 'Lỗi quét chữ (OCR) từ ảnh vừa chụp.'
          );
        } finally {
          setStatusMsg('');
        }
      } else {
        onNotify(
          'info',
          lang === 'en' ? `Captured ${img.name}.` : `Đã chụp ${img.name}.`
        );
      }
    } catch (err) {
      stopWebcam();
      onNotify(
        'error',
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Camera capture error.'
            : 'Lỗi chụp ảnh từ camera.'
      );
    }
  };

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setWebcamActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        autoSnapTimerRef.current = window.setTimeout(() => {
          runAutoCaptureAndOcr();
        }, 2500);
      }, 50);
    } catch {
      onNotify('warning', t.cameraErrorWarn);
    }
  };

  const handleAnalyze = async () => {
    if (!rawText.trim() && capturedImages.length === 0) {
      onNotify('warning', t.ingestEmptyWarn);
      return;
    }

    stopWebcam();
    setIsProcessing(true);

    try {
      let result: {
        title: string;
        subject: string;
        branches: StudyDeck['branches'];
        questions: StudyDeck['questions'];
      };
      let usedOffline = false;

      if (navigator.onLine) {
        setStatusMsg(t.analyzingStatus);
        try {
          const aiRes = await analyzeDocumentWithOpenRouter({
            titleHint,
            subjectHint,
            textContent: rawText,
            images: capturedImages,
            lang,
          });
          result = aiRes;
          if (aiRes.usedFallback) {
            onNotify('info', t.fallbackAiToast);
          }
        } catch (err) {
          if (rawText.trim()) {
            usedOffline = true;
            setStatusMsg(t.offlineFallbackStatus);
            result = analyzeDocumentOffline({
              titleHint,
              subjectHint,
              rawText,
            });
            onNotify('info', t.offlineFallbackToast);
          } else {
            throw err;
          }
        }
      } else {
        if (!rawText.trim() && capturedImages.length > 0) {
          throw new Error(t.offlineImageError);
        }
        usedOffline = true;
        onNotify('info', t.offlineAnalyzeToast);
        setStatusMsg(t.offlineAnalyzeStatus);
        result = analyzeDocumentOffline({
          titleHint,
          subjectHint,
          rawText,
        });
      }

      const nowIso = new Date().toISOString();
      const newDeck: StudyDeck = {
        id: `deck-${Date.now()}`,
        title: result.title,
        subject: result.subject,
        grade: studentGrade,
        examDate: activeDeck.examDate || addDaysToDateStr(getTodayDateStr(), 14),
        createdAt: nowIso,
        updatedAt: nowIso,
        sourceFiles: [
          ...selectedFiles.map((f) => f.name),
          ...capturedImages.map((i) => i.name),
        ],
        rawText,
        sourceLang: lang,
        branches: result.branches,
        questions: result.questions,
        adaptiveLogs: [
          {
            id: `log-create-${Date.now()}`,
            timestamp: nowIso,
            branchId: result.branches[0]?.id || 'b-1',
            branchName: result.branches[0]?.name || result.title,
            type: 'mastery_boost',
            message:
              lang === 'en'
                ? `Initialized ${result.branches.length} knowledge branches and ${result.questions.length} questions (${usedOffline ? 'Offline AI' : 'Gemini AI'}).`
                : `Đã khởi tạo ${result.branches.length} nhánh kiến thức và ${result.questions.length} câu hỏi (${usedOffline ? 'AI Offline' : 'Gemini AI'}).`,
          },
        ],
      };

      onDeckCreated(newDeck);
      onNotify(
        'success',
        lang === 'en'
          ? `Created "${newDeck.title}" with ${newDeck.branches.length} branches & ${newDeck.questions.length} questions!`
          : `Đã tạo "${newDeck.title}" gồm ${newDeck.branches.length} nhánh & ${newDeck.questions.length} câu hỏi!`
      );
      onGoToMindMap();
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error
          ? err.message
          : lang === 'en'
            ? 'Error analyzing material.'
            : 'Lỗi khi phân tích tài liệu.'
      );
    } finally {
      setIsProcessing(false);
      setStatusMsg('');
    }
  };

  return (
    <div className={`mx-auto p-4 ${isMobileLayout ? 'pb-24' : 'md:p-6 max-w-6xl pb-10'} space-y-5`}>
      {/* Main 2-column layout */}
      <div className={`grid gap-5 ${isMobileLayout ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
        {/* Left: Input & Extracted Textarea */}
        <div className={`${isMobileLayout ? '' : 'lg:col-span-7'} space-y-4`}>
          <div className="rounded-2xl bg-[var(--mp-card)] border border-[var(--mp-border)] p-4 md:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-[var(--mp-text)]">
                {t.ingestTitle}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Dropzone */}
              <label
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFilesAdded(Array.from(e.dataTransfer.files || []));
                }}
                className="min-h-[92px] rounded-xl border border-dashed border-[var(--mp-border)] bg-[var(--mp-bg)] hover:border-[var(--mp-accent)] p-3 flex flex-col items-center justify-center text-center cursor-pointer transition-colors"
              >
                <Upload className="w-5 h-5 text-[var(--mp-accent)] mb-1" />
                <span className="text-xs font-semibold text-[var(--mp-text)]">
                  {t.uploadDoc}
                </span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.docx,.txt,.md,.csv,image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    handleFilesAdded(Array.from(e.target.files || []));
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </label>

              {/* Multi-photo / Camera */}
              <div className="flex flex-col gap-2">
                <label className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:border-[var(--mp-accent)] text-xs font-semibold text-[var(--mp-text)] flex items-center justify-center gap-1.5 cursor-pointer">
                  <Camera className="w-4 h-4 text-[var(--mp-accent)]" />
                  <span>{t.notebookPhoto}</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoSelect}
                    className="hidden"
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={webcamActive ? stopWebcam : startWebcam}
                    className="flex-1 min-h-[40px] px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-card)] hover:bg-[var(--mp-subtle)] text-xs font-semibold text-[var(--mp-text)] flex items-center justify-center gap-1.5"
                  >
                    {webcamActive ? (
                      <>
                        <VideoOff className="w-3.5 h-3.5" />
                        {t.stopCamera}
                      </>
                    ) : (
                      <>
                        <Camera className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                        {t.captureBtn}
                      </>
                    )}
                  </button>
                  {hasCapturedOnce && !webcamActive && (
                    <button
                      type="button"
                      onClick={startWebcam}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:bg-[var(--mp-subtle)] text-xs font-medium text-[var(--mp-accent)]"
                    >
                      {t.retakeBtn}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Webcam view */}
            {webcamActive && (
              <div className="rounded-xl border border-[var(--mp-border)] bg-black p-2.5 space-y-2 relative">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full max-h-56 object-contain rounded-lg"
                />
                <div className="text-center text-xs text-white/90 font-medium">
                  {t.autoCaptureHint}
                </div>
              </div>
            )}

            {/* Uploaded Files Chips (including Scanned PDF badge) */}
            {selectedFiles.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {selectedFiles.map((f, idx) => (
                  <span
                    key={`${f.name}-${idx}`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] border ${
                      f.isScanned
                        ? 'bg-[var(--mp-warn-soft)] border-[var(--mp-warn)]/40 text-[var(--mp-warn)]'
                        : 'bg-[var(--mp-subtle)] border-[var(--mp-border)] text-[var(--mp-text)]'
                    }`}
                  >
                    {f.isScanned ? (
                      <ScanLine className="w-3 h-3 shrink-0" />
                    ) : (
                      <FileText className="w-3 h-3 text-[var(--mp-accent)] shrink-0" />
                    )}
                    <span className="max-w-[170px] truncate font-medium">{f.name}</span>
                    {f.isScanned && (
                      <span className="text-[10px] font-bold">{t.scannedPdfBadge}</span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="hover:text-[var(--mp-danger)] ml-0.5"
                      aria-label={`${t.removeFileAria} ${f.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Thumbnail Grid with Preview, OCR & Delete */}
            {capturedImages.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-[var(--mp-muted)]">
                    {t.attachedImagesLabel} ({capturedImages.length} {t.pagesTapPreview}):
                  </div>
                  <button
                    type="button"
                    disabled={isOcrRunning || isProcessing}
                    onClick={handleOcrAttachedImages}
                    className="px-2.5 py-1 rounded-lg border border-[var(--mp-accent)]/40 bg-[var(--mp-accent-soft)] text-[var(--mp-accent)] text-[11px] font-semibold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1 shrink-0"
                  >
                    {isOcrRunning ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <ScanLine className="w-3 h-3" />
                    )}
                    <span>{t.ocrBtn}</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {capturedImages.map((img, idx) => (
                    <div
                      key={img.id}
                      className="group relative rounded-xl border border-[var(--mp-border)] overflow-hidden bg-[var(--mp-bg)]"
                    >
                      <button
                        type="button"
                        onClick={() => setPreviewImage(img)}
                        className="block w-full text-left focus:outline-none"
                      >
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className="w-full h-24 object-cover"
                        />
                        <div className="px-2 py-1 text-[10px] text-[var(--mp-muted)] truncate bg-[var(--mp-card)] flex items-center justify-between gap-1">
                          <span className="truncate">
                            {img.fromScannedPdf ? `${t.scanPrefix} ${idx + 1}` : `${t.pagePrefix} ${idx + 1}`}
                          </span>
                          <Eye className="w-3 h-3 shrink-0 text-[var(--mp-accent)]" />
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCapturedImages((prev) => prev.filter((item) => item.id !== img.id))
                        }
                        aria-label={`${t.deleteItemAria} ${img.name}`}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[var(--mp-card)]/95 border border-[var(--mp-border)] text-[var(--mp-danger)] flex items-center justify-center shadow-sm hover:scale-105 transition-transform"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Subject & Title hints */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-[var(--mp-muted)] mb-1">
                  {t.subjectLabel}
                </label>
                <input
                  type="text"
                  value={subjectHint}
                  onChange={(e) => updateSubjectHint(e.target.value)}
                  placeholder={t.subjectPlaceholder}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--mp-muted)] mb-1">
                  {t.deckTitleLabel}
                </label>
                <input
                  type="text"
                  value={titleHint}
                  onChange={(e) => updateTitleHint(e.target.value)}
                  placeholder={t.deckTitlePlaceholder}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
                />
              </div>
            </div>

            {/* Editable Extracted Textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-[var(--mp-text)]">
                  {t.docContentLabel}
                </label>
                <div className="flex items-center gap-2.5 text-[11px] text-[var(--mp-muted)]">
                  <span>
                    {wordCount} {t.words} • {charCount} {t.chars}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExpandedText((v) => !v)}
                    className="text-[var(--mp-accent)] hover:underline font-medium"
                  >
                    {expandedText ? t.collapse : t.expand}
                  </button>
                  {(rawText || capturedImages.length > 0 || selectedFiles.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setRawText('');
                        setTitleHint('');
                        setSubjectHint('');
                        originalEditorRef.current = { lang, titleHint: '', subjectHint: '', rawText: '' };
                        setSelectedFiles([]);
                        setCapturedImages([]);
                      }}
                      className="text-[var(--mp-danger)] hover:underline font-medium"
                    >
                      {t.clearText}
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={expandedText ? 16 : 9}
                value={rawText}
                onChange={(e) => updateRawText(e.target.value)}
                placeholder={t.docContentPlaceholder}
                className="w-full p-3.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] leading-relaxed focus:outline-none focus:border-[var(--mp-accent)]"
              />
            </div>

            {statusMsg && (
              <div className="p-3 rounded-xl bg-[var(--mp-subtle)] text-[var(--mp-accent)] text-xs flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}

            {/* Primary Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleAnalyze}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-sm font-semibold hover:bg-[var(--mp-accent-hover)] disabled:opacity-60 flex items-center justify-center gap-2 shadow-sm"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {t.analyzing}
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    {t.analyzeAi}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onGoToMindMap}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-card)] text-sm font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] flex items-center justify-center gap-1.5"
              >
                <span>{t.openCurrentMap}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: 3 Built-in High-Quality Demo Decks */}
        <div className={`${isMobileLayout ? '' : 'lg:col-span-5'} space-y-4`}>
          <div className="rounded-2xl bg-[var(--mp-card)] border border-[var(--mp-border)] p-4 md:p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[var(--mp-accent)]" />
              <h2 className="text-sm font-bold text-[var(--mp-text)]">
                {t.sampleDecksTitle}
              </h2>
            </div>

            <div className="space-y-2.5">
              {sampleDecks.map((sample) => {
                const isCurrent = sample.id === activeDeck.id;
                return (
                  <div
                    key={sample.id}
                    className={`p-3.5 rounded-xl border transition-colors space-y-2 ${
                      isCurrent
                        ? 'border-[var(--mp-accent)] bg-[var(--mp-accent-soft)]/50'
                        : 'border-[var(--mp-border)] bg-[var(--mp-bg)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[var(--mp-text)]">
                          {sample.title}
                        </div>
                        <div className="text-[11px] text-[var(--mp-muted)] mt-0.5">
                          {sample.branches.length} {t.branchesUnit} • {sample.questions.length} {t.questionsUnit} •{' '}
                          {sample.subject}
                        </div>
                      </div>
                      {isCurrent && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] shrink-0">
                          {t.activeBadge}
                        </span>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectExistingDeck(sample.id);
                          onGoToMindMap();
                        }}
                        className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] text-[11px] font-semibold hover:bg-[var(--mp-accent-hover)]"
                      >
                        {t.openMapQuiz}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateTitleHint(sample.title);
                          updateSubjectHint(sample.subject);
                          updateRawText(sample.rawText || '');
                          onNotify('info', `${t.loadedSampleToast}: "${sample.subject}".`);
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-card)] text-[11px] font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)]"
                      >
                        {t.loadToText}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Image Preview Lightbox Modal */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-[75] bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full rounded-2xl bg-[var(--mp-card)] border border-[var(--mp-border)] overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--mp-border)]">
              <span className="text-xs font-bold text-[var(--mp-text)] truncate">
                {previewImage.name}
              </span>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label={t.closePreview}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--mp-muted)] hover:bg-[var(--mp-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-black/90 flex items-center justify-center max-h-[78vh] overflow-auto p-2">
              <img
                src={previewImage.dataUrl}
                alt={previewImage.name}
                className="max-h-[74vh] w-auto object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
