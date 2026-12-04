import { ProcessedImage } from '../types';

export interface PdfExtractionResult {
  text: string;
  isScanned: boolean;
  scannedImages: ProcessedImage[];
  numPages: number;
}

export async function extractPdfWithScanDetection(file: File): Promise<PdfExtractionResult> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const pagesText: string[] = [];
  let meaningfulCharCount = 0;

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    const joined = strings.join(' ').trim();
    meaningfulCharCount += joined.replace(/\s+/g, '').length;
    if (joined) {
      pagesText.push(`[Trang ${i}]\n${joined}`);
    }
  }

  const avgCharsPerPage = pdf.numPages > 0 ? meaningfulCharCount / pdf.numPages : 0;
  const isScanned = avgCharsPerPage < 25;
  const scannedImages: ProcessedImage[] = [];

  if (isScanned) {
    const maxPagesToRender = Math.min(pdf.numPages, 6);
    for (let i = 1; i <= maxPagesToRender; i++) {
      const page = await pdf.getPage(i);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(2, 1400 / Math.max(baseViewport.width, 1));
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport, canvas }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        const base64 = dataUrl.split(',')[1] || '';
        scannedImages.push({
          id: `pdf-scan-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          name: `${file.name} (Trang ${i})`,
          dataUrl,
          base64,
          mimeType: 'image/jpeg',
          fromScannedPdf: true,
        });
      }
    }
  }

  return {
    text: pagesText.join('\n\n'),
    isScanned,
    scannedImages,
    numPages: pdf.numPages,
  };
}

export async function extractTextFromDocx(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return result.value;
}

export async function extractTextFromTxt(file: File): Promise<string> {
  return file.text();
}

/**
 * Strip `data:image/...;base64,` prefix and return pure Base64 string.
 */
export function stripDataUrlPrefix(dataUrl: string): string {
  const trimmed = dataUrl.trim();
  const match = trimmed.match(/^data:[^;]+;base64,(.*)$/is);
  if (match && typeof match[1] === 'string') {
    return match[1].trim();
  }
  const commaIdx = trimmed.indexOf(',');
  return commaIdx !== -1 ? trimmed.slice(commaIdx + 1).trim() : trimmed;
}

/**
 * Infer real image MIME type from File.type, Data URL header, or file name.
 */
export function resolveImageMimeType(fileType?: string, dataUrl?: string, fileName?: string): string {
  const normalized = (fileType || '').toLowerCase().trim();
  if (
    normalized === 'image/jpeg' ||
    normalized === 'image/png' ||
    normalized === 'image/webp' ||
    normalized === 'image/gif'
  ) {
    return normalized;
  }
  if (normalized === 'image/jpg') return 'image/jpeg';

  if (dataUrl) {
    const headerMatch = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/i);
    if (headerMatch?.[1]) {
      const m = headerMatch[1].toLowerCase();
      return m === 'image/jpg' ? 'image/jpeg' : m;
    }
  }

  const lowerName = (fileName || '').toLowerCase();
  if (lowerName.endsWith('.png')) return 'image/png';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.gif')) return 'image/gif';
  return 'image/jpeg';
}

/**
 * Process an image file or blob:
 * - Reads via FileReader.readAsDataURL
 * - Preserves real MIME type (image/jpeg, image/png, image/webp)
 * - Resizes via Canvas (quality ~0.85) only if width or height exceeds 1600px
 * - Always strips `data:...;base64,` prefix for `base64`
 */
export function compressImageFile(file: File | Blob, name = 'anh-vo.jpg'): Promise<ProcessedImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const realMime = resolveImageMimeType(file.type, rawDataUrl, name);
      const isSupportedDirect =
        realMime === 'image/jpeg' || realMime === 'image/png' || realMime === 'image/webp';

      const img = new Image();
      img.onerror = () => reject(new Error('Tệp ảnh bị lỗi hoặc không được hỗ trợ.'));
      img.onload = () => {
        const MAX_DIM = 1600;
        let { width, height } = img;

        if (width <= MAX_DIM && height <= MAX_DIM && isSupportedDirect) {
          resolve({
            id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            name,
            dataUrl: rawDataUrl,
            base64: stripDataUrlPrefix(rawDataUrl),
            mimeType: realMime,
          });
          return;
        }

        if (width > MAX_DIM || height > MAX_DIM) {
          const scale = MAX_DIM / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ Canvas 2D.'));
          return;
        }

        const outMime =
          realMime === 'image/png'
            ? 'image/png'
            : realMime === 'image/webp'
              ? 'image/webp'
              : 'image/jpeg';

        if (outMime === 'image/jpeg') {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);

        const dataUrl =
          outMime === 'image/png'
            ? canvas.toDataURL('image/png')
            : canvas.toDataURL(outMime, 0.85);
        const base64 = stripDataUrlPrefix(dataUrl);
        resolve({
          id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name,
          dataUrl,
          base64,
          mimeType: outMime,
        });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function compressCanvasFrame(
  videoEl: HTMLVideoElement,
  pageNumber: number
): ProcessedImage {
  const MAX_DIM = 1600;
  let width = videoEl.videoWidth || 1280;
  let height = videoEl.videoHeight || 720;
  if (width > MAX_DIM || height > MAX_DIM) {
    const scale = MAX_DIM / Math.max(width, height);
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Không thể khởi tạo khung hình camera.');
  }
  ctx.drawImage(videoEl, 0, 0, width, height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  const base64 = stripDataUrlPrefix(dataUrl);

  return {
    id: `cam-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `Trang vở ${pageNumber}.jpg`,
    dataUrl,
    base64,
    mimeType: 'image/jpeg',
  };
}

export interface UploadedBatchResult {
  extractedText: string;
  images: ProcessedImage[];
  fileNames: string[];
  scannedPdfNames: string[];
}

export async function processUploadedFiles(files: File[]): Promise<UploadedBatchResult> {
  const textParts: string[] = [];
  const images: ProcessedImage[] = [];
  const fileNames: string[] = [];
  const scannedPdfNames: string[] = [];

  for (const file of files) {
    fileNames.push(file.name);
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
      const pdfRes = await extractPdfWithScanDetection(file);
      if (pdfRes.isScanned) {
        scannedPdfNames.push(file.name);
        images.push(...pdfRes.scannedImages);
      }
      if (pdfRes.text.trim()) {
        textParts.push(`=== Tệp PDF: ${file.name} ===\n${pdfRes.text}`);
      }
    } else if (
      lower.endsWith('.docx') ||
      file.type ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      const text = await extractTextFromDocx(file);
      if (text.trim()) {
        textParts.push(`=== Tệp DOCX: ${file.name} ===\n${text}`);
      }
    } else if (
      lower.endsWith('.txt') ||
      lower.endsWith('.md') ||
      lower.endsWith('.csv') ||
      file.type.startsWith('text/')
    ) {
      const text = await extractTextFromTxt(file);
      if (text.trim()) {
        textParts.push(`=== Tệp văn bản: ${file.name} ===\n${text}`);
      }
    } else if (
      file.type.startsWith('image/') ||
      /\.(jpg|jpeg|png|webp)$/i.test(lower)
    ) {
      const compressed = await compressImageFile(file, file.name);
      images.push(compressed);
    }
  }

  return {
    extractedText: textParts.join('\n\n'),
    images,
    fileNames,
    scannedPdfNames,
  };
}
