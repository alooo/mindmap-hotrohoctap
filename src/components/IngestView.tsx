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

interface IngestViewProps {
  activeDeck: StudyDeck;
  sampleDecks: StudyDeck[];
  apiKey: string;
  studentGrade: number;
  isMobileLayout: boolean;
  onDeckCreated: (deck: StudyDeck) => void;
  onSelectExistingDeck: (deckId: string) => void;
  onGoToMindMap: () => void;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', message: string) => void;
}

export const IngestView: React.FC<IngestViewProps> = ({
  activeDeck,
  sampleDecks,
  apiKey,
  studentGrade,
  isMobileLayout,
  onDeckCreated,
  onSelectExistingDeck,
  onGoToMindMap,
  onNotify,
}) => {
  const [titleHint, setTitleHint] = useState('');
  const [subjectHint, setSubjectHint] = useState('');
  const [rawText, setRawText] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<{ name: string; isScanned: boolean }[]>([]);
  const [capturedImages, setCapturedImages] = useState<ProcessedImage[]>([]);
  const [previewImage, setPreviewImage] = useState<ProcessedImage | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [expandedText, setExpandedText] = useState(false);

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
    setStatusMsg('Đang trích xuất văn bản từ tệp trên trình duyệt...');
    try {
      const { extractedText, images, scannedPdfNames } = await processUploadedFiles(files);
      const scannedSet = new Set(scannedPdfNames);

      setSelectedFiles((prev) => [
        ...prev,
        ...files.map((f) => ({ name: f.name, isScanned: scannedSet.has(f.name) })),
      ]);

      if (extractedText.trim()) {
        setRawText((prev) =>
          prev.trim() ? `${prev.trim()}\n\n${extractedText.trim()}` : extractedText.trim()
        );
      }
      if (images.length > 0) {
        setCapturedImages((prev) => [...prev, ...images]);
      }

      if (scannedPdfNames.length > 0) {
        onNotify(
          'warning',
          `Phát hiện PDF dạng scan (${scannedPdfNames.join(', ')}): đã tự động chuyển sang ảnh trang để gửi Gemini đọc OCR.`
        );
      } else {
        onNotify('success', `Đã đọc xong ${files.length} tệp. Bạn có thể kiểm tra và chỉnh sửa văn bản trước khi phân tích.`);
      }
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Lỗi khi đọc tệp tải lên.'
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
          files[i].name || `Trang vở ${capturedImages.length + i + 1}.jpg`
        );
        newImgs.push(compressed);
      }
      setCapturedImages((prev) => [...prev, ...newImgs]);
      onNotify('success', `Đã thêm ${newImgs.length} trang ảnh vở ghi.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Lỗi xử lý ảnh vừa chọn.');
    }
    e.target.value = '';
  };

  const runAutoCaptureAndOcr = async () => {
    if (!videoRef.current) return;
    try {
      const img = compressCanvasFrame(videoRef.current, capturedImages.length + 1);
      setCapturedImages((prev) => [...prev, img]);
      setHasCapturedOnce(true);
      stopWebcam();

      if (navigator.onLine) {
        setStatusMsg('Đang quét chữ (OCR) từ ảnh vừa chụp...');
        try {
          const ocrRes = await ocrImageWithAI({ image: img, apiKey });
          setRawText((prev) =>
            prev.trim() ? `${prev.trim()}\n\n${ocrRes.text}` : ocrRes.text
          );
          onNotify('success', 'Đã chụp & quét chữ vào khung nội dung.');
        } catch {
          onNotify('info', 'Đã lưu ảnh chụp. Bạn có thể bấm Phân tích AI trực tiếp.');
        } finally {
          setStatusMsg('');
        }
      } else {
        onNotify('info', `Đã chụp ${img.name}.`);
      }
    } catch (err) {
      stopWebcam();
      onNotify('error', err instanceof Error ? err.message : 'Lỗi chụp ảnh từ camera.');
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
      onNotify(
        'warning',
        'Không thể mở Camera trên thiết bị này. Hãy dùng ô Ảnh vở ghi.'
      );
    }
  };

  const handleAnalyze = async () => {
    if (!rawText.trim() && capturedImages.length === 0) {
      onNotify(
        'warning',
        'Vui lòng tải file, chụp ảnh vở ghi, dán nội dung đề cương hoặc chọn 1 đề cương mẫu bên phải.'
      );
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
        setStatusMsg('Đang phân tích bằng AI...');
        try {
          const aiRes = await analyzeDocumentWithOpenRouter({
            titleHint,
            subjectHint,
            textContent: rawText,
            images: capturedImages,
            apiKey,
          });
          result = aiRes;
          if (aiRes.usedFallback) {
            onNotify('info', 'Đã tự động chuyển sang nguồn AI dự phòng.');
          }
        } catch (err) {
          if (rawText.trim()) {
            usedOffline = true;
            setStatusMsg('Các nguồn AI bận — chuyển sang AI Offline cục bộ...');
            result = analyzeDocumentOffline({
              titleHint,
              subjectHint,
              rawText,
            });
            onNotify('info', 'Đã tự động chuyển sang nguồn AI dự phòng (Offline).');
          } else {
            throw err;
          }
        }
      } else {
        if (!rawText.trim() && capturedImages.length > 0) {
          throw new Error(
            'Thiết bị đang ngoại tuyến nên chưa thể đọc ảnh chụp. Hãy kết nối mạng hoặc gõ tóm tắt vào khung văn bản để dùng AI Offline.'
          );
        }
        usedOffline = true;
        onNotify('info', 'Đang bị mất mạng — Tự động phân tích bằng AI Offline cục bộ');
        setStatusMsg('AI Offline đang phân tích đề cương và xây dựng sơ đồ...');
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
        branches: result.branches,
        questions: result.questions,
        adaptiveLogs: [
          {
            id: `log-create-${Date.now()}`,
            timestamp: nowIso,
            branchId: result.branches[0]?.id || 'b-1',
            branchName: result.branches[0]?.name || result.title,
            type: 'mastery_boost',
            message: `Đã khởi tạo ${result.branches.length} nhánh kiến thức và ${result.questions.length} câu hỏi (${usedOffline ? 'AI Offline' : 'Gemini 2.5 Flash'}).`,
          },
        ],
      };

      onDeckCreated(newDeck);
      onNotify(
        'success',
        `Đã tạo "${newDeck.title}" gồm ${newDeck.branches.length} nhánh & ${newDeck.questions.length} câu hỏi!`
      );
      onGoToMindMap();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Lỗi khi phân tích tài liệu.');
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
                Nạp tài liệu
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
                  Tải tài liệu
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
                  <span>Ảnh vở ghi</span>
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
                        Tắt camera
                      </>
                    ) : (
                      <>
                        <Camera className="w-3.5 h-3.5 text-[var(--mp-accent)]" />
                        Chụp
                      </>
                    )}
                  </button>
                  {hasCapturedOnce && !webcamActive && (
                    <button
                      type="button"
                      onClick={startWebcam}
                      className="min-h-[40px] px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] hover:bg-[var(--mp-subtle)] text-xs font-medium text-[var(--mp-accent)]"
                    >
                      Chụp lại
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
                  Đang căn nét — tự động chụp &amp; quét chữ sau 2.5 giây...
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
                      <span className="text-[10px] font-bold">(PDF scan → Ảnh)</span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="hover:text-[var(--mp-danger)] ml-0.5"
                      aria-label={`Bỏ file ${f.name}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Thumbnail Grid with Preview & Delete */}
            {capturedImages.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--mp-muted)]">
                  Trang ảnh đính kèm ({capturedImages.length} trang — chạm để xem trước):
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
                            {img.fromScannedPdf ? `Scan ${idx + 1}` : `Trang ${idx + 1}`}
                          </span>
                          <Eye className="w-3 h-3 shrink-0 text-[var(--mp-accent)]" />
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCapturedImages((prev) => prev.filter((item) => item.id !== img.id))
                        }
                        aria-label={`Xóa ${img.name}`}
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
                  Môn học
                </label>
                <input
                  type="text"
                  value={subjectHint}
                  onChange={(e) => setSubjectHint(e.target.value)}
                  placeholder="VD: Toán học, Vật lí, Lịch sử..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[var(--mp-muted)] mb-1">
                  Tên bộ đề cương
                </label>
                <input
                  type="text"
                  value={titleHint}
                  onChange={(e) => setTitleHint(e.target.value)}
                  placeholder="Tự đặt theo tiêu đề tài liệu nếu trống"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-bg)] text-sm text-[var(--mp-text)] focus:outline-none focus:border-[var(--mp-accent)]"
                />
              </div>
            </div>

            {/* Editable Extracted Textarea */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-[var(--mp-text)]">
                  Nội dung tài liệu
                </label>
                <div className="flex items-center gap-2.5 text-[11px] text-[var(--mp-muted)]">
                  <span>
                    {wordCount} từ • {charCount} ký tự
                  </span>
                  <button
                    type="button"
                    onClick={() => setExpandedText((v) => !v)}
                    className="text-[var(--mp-accent)] hover:underline font-medium"
                  >
                    {expandedText ? 'Thu gọn' : 'Mở rộng khung'}
                  </button>
                  {(rawText || capturedImages.length > 0 || selectedFiles.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setRawText('');
                        setTitleHint('');
                        setSubjectHint('');
                        setSelectedFiles([]);
                        setCapturedImages([]);
                      }}
                      className="text-[var(--mp-danger)] hover:underline font-medium"
                    >
                      Xóa trắng
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={expandedText ? 16 : 9}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Dán hoặc chỉnh sửa nội dung..."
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
                    Đang phân tích...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Phân tích AI
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onGoToMindMap}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--mp-border)] bg-[var(--mp-card)] text-sm font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)] flex items-center justify-center gap-1.5"
              >
                <span>Mở Sơ đồ hiện tại</span>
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
                Đề cương mẫu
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
                          {sample.branches.length} nhánh • {sample.questions.length} câu hỏi •{' '}
                          {sample.subject}
                        </div>
                      </div>
                      {isCurrent && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--mp-accent)] text-[var(--mp-accent-fg)] shrink-0">
                          Đang mở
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
                        Mở Sơ đồ &amp; 12 câu hỏi
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTitleHint(sample.title);
                          setSubjectHint(sample.subject);
                          setRawText(sample.rawText || '');
                          onNotify('info', `Đã nạp văn bản "${sample.subject}" vào khung chỉnh sửa.`);
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg border border-[var(--mp-border)] bg-[var(--mp-card)] text-[11px] font-medium text-[var(--mp-text)] hover:bg-[var(--mp-subtle)]"
                      >
                        Nạp vào khung text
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
                aria-label="Đóng xem trước"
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
