import { StudyDeck, ThemeMode } from '../types';
import {
  addDaysToDateStr,
  calculateAvgMastery,
  getDaysUntil,
  getMasteryStyle,
  getTodayDateStr,
} from './spacedRepetition';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function slugifySubject(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'MindPath';
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let linesDrawn = 0;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      linesDrawn += 1;
      if (linesDrawn >= maxLines) {
        ctx.fillText(`${line.slice(0, Math.max(0, line.length - 3))}...`, x, y);
        return y + lineHeight;
      }
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = words[i];
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, y);
    y += lineHeight;
  }
  return y;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

/**
 * Pure HTML5 Canvas 2x Retina MindMap PNG exporter (no html2canvas).
 */
export function exportMindmapToPng(deck: StudyDeck, theme: ThemeMode): void {
  const isDark = theme === 'dark';
  const bg = isDark ? '#141b17' : '#f7f3ea';
  const cardBg = isDark ? '#1b241f' : '#fffdf9';
  const borderCol = isDark ? '#2e3d35' : '#e4dac8';
  const textCol = isDark ? '#ece7db' : '#1c2822';
  const mutedCol = isDark ? '#9eb0a5' : '#5b6961';
  const accentCol = isDark ? '#3d9371' : '#226b4f';

  const branches = deck.branches;
  const cardW = 460;
  const cardH = 162;
  const gapY = 22;
  const pad = 48;
  const rootW = 280;
  const rootH = 116;

  const totalBranchesH = branches.length * cardH + Math.max(0, branches.length - 1) * gapY;
  const logicalW = pad * 2 + rootW + 120 + cardW;
  const logicalH = Math.max(420, pad * 2 + totalBranchesH);

  const scale = 2; // 2x Retina crispness
  const canvas = document.createElement('canvas');
  canvas.width = logicalW * scale;
  canvas.height = logicalH * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, logicalW, logicalH);

  // Root node centered vertically on left
  const rootX = pad;
  const rootY = (logicalH - rootH) / 2;

  // Draw smooth curves first
  const branchesX = rootX + rootW + 120;
  branches.forEach((b, idx) => {
    const by = pad + idx * (cardH + gapY) + cardH / 2;
    const startX = rootX + rootW;
    const startY = rootY + rootH / 2;
    const cpX = startX + 60;

    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.bezierCurveTo(cpX, startY, cpX, by, branchesX, by);
    ctx.strokeStyle = getMasteryStyle(b.mastery, theme).dot;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  });

  // Draw Root Card
  ctx.fillStyle = accentCol;
  roundRect(ctx, rootX, rootY, rootW, rootH, 16);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  ctx.fillText(`${deck.subject.toUpperCase()} • ${branches.length} NHÁNH`, rootX + 18, rootY + 26);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15px Inter, system-ui, sans-serif';
  drawWrappedText(ctx, deck.title, rootX + 18, rootY + 50, rootW - 36, 20, 2);

  const avg = calculateAvgMastery(branches);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '600 12px Inter, system-ui, sans-serif';
  ctx.fillText(`Độ vững trung bình: ${avg}%`, rootX + 18, rootY + rootH - 16);

  // Draw Branch Cards + 3 Key Points
  branches.forEach((b, idx) => {
    const bx = branchesX;
    const by = pad + idx * (cardH + gapY);
    const style = getMasteryStyle(b.mastery, theme);

    ctx.fillStyle = cardBg;
    roundRect(ctx, bx, by, cardW, cardH, 14);
    ctx.fill();

    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Mastery dot + Title
    ctx.fillStyle = style.dot;
    ctx.beginPath();
    ctx.arc(bx + 20, by + 25, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = textCol;
    ctx.font = '700 14px Inter, system-ui, sans-serif';
    ctx.fillText(b.name.slice(0, 42), bx + 34, by + 30);

    // Mastery badge
    ctx.fillStyle = style.badgeBg;
    roundRect(ctx, bx + cardW - 68, by + 13, 52, 22, 11);
    ctx.fill();
    ctx.fillStyle = style.text;
    ctx.font = '700 11px Inter, system-ui, sans-serif';
    ctx.fillText(`${b.mastery}%`, bx + cardW - 54, by + 28);

    // Up to 3 keyPoints
    ctx.fillStyle = mutedCol;
    ctx.font = '400 12px Inter, system-ui, sans-serif';
    let kpY = by + 56;
    b.keyPoints.slice(0, 3).forEach((kp) => {
      const cleanKp = kp.replace(/\$\$/g, '').replace(/\$/g, '');
      kpY = drawWrappedText(ctx, `• ${cleanKp}`, bx + 18, kpY, cardW - 36, 17, 2);
      kpY += 2;
    });
  });

  canvas.toBlob((blob) => {
    if (blob) {
      triggerDownload(blob, `So-do-tu-duy-${slugifySubject(deck.subject)}.png`);
    }
  }, 'image/png');
}

/**
 * Standard iCalendar (.ics) exporter at 20:00 local time with 30-min reminder.
 */
export function exportScheduleToIcs(deck: StudyDeck): void {
  const todayStr = getTodayDateStr();
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MindPath AI//Study Schedule//VI',
    'CALSCALE:GREGORIAN',
  ];

  deck.branches.forEach((b) => {
    const reviewDate = addDaysToDateStr(todayStr, b.nextReviewDays).replace(/-/g, '');
    const uid = `${b.id}-${reviewDate}@mindpath.ai`;
    const desc = [b.summary, ...b.keyPoints.map((kp) => `- ${kp}`)]
      .join('\\n')
      .replace(/,/g, '\\,');

    lines.push(
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTART:${reviewDate}T200000`,
      `DTEND:${reviewDate}T203000`,
      `SUMMARY:Ôn tập [${deck.subject}]: ${b.name}`,
      `DESCRIPTION:${desc}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT30M',
      'ACTION:DISPLAY',
      `DESCRIPTION:Sắp đến giờ ôn "${b.name}"`,
      'END:VALARM',
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  triggerDownload(blob, 'Lich-on-tap-MindPath.ics');
}

function csvEscape(val: string | number): string {
  const s = String(val).replace(/"/g, '""');
  return `"${s}"`;
}

/**
 * UTF-8 BOM CSV exporter for Vietnamese Excel.
 */
export function exportScheduleToCsv(deck: StudyDeck): void {
  const todayStr = getTodayDateStr();
  const daysLeft = getDaysUntil(deck.examDate);

  const header = [
    'Môn học',
    'Nhánh kiến thức',
    'Độ vững (%)',
    'Trạng thái',
    'Ngày ôn tiếp theo',
    'Số ngày còn lại đến kỳ thi',
  ]
    .map(csvEscape)
    .join(',');

  const rows = deck.branches.map((b) => {
    const statusLabel =
      b.mastery < 55 ? 'Cần củng cố gấp' : b.mastery < 80 ? 'Đang ghi nhớ' : 'Đã vững';
    const nextDate = addDaysToDateStr(todayStr, b.nextReviewDays);
    return [
      deck.subject,
      b.name,
      b.mastery,
      statusLabel,
      nextDate,
      Math.max(0, daysLeft),
    ]
      .map(csvEscape)
      .join(',');
  });

  const csvContent = '\uFEFF' + [header, ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, 'Lo-trinh-on-tap.csv');
}
