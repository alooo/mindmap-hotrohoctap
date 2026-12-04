# MindPath AI — Trợ lý Sơ đồ Tư duy & Lộ trình Ôn thi Cá nhân hóa

> **English Summary:** *MindPath AI* is a lightweight, client-first EdTech web application built with **React + TypeScript + Vite + Tailwind CSS + Netlify Functions**. It helps students turn textbooks, PDFs, DOCX files, and handwritten notebook photos (via AI OCR) into interactive mind maps, adaptive practice quizzes, and exam-aware Spaced Repetition study schedules — with instant Vietnamese ↔ English switching and an integrated streaming AI Tutor.

---

## ✨ Tính năng nổi bật

- **Nạp tài liệu & OCR thông minh (`IngestView`):**
  - Hỗ trợ tải lên `.pdf` (tự động nhận diện PDF scan), `.docx`, `.txt`, `.md`, `.csv` và ảnh chụp vở ghi.
  - Trích xuất chữ viết tay & công thức Toán – Lý – Hóa (chuẩn LaTeX `$...$`) bằng AI OCR, kèm chế độ **AI Offline** dự phòng khi mất mạng.
  - Tích hợp sẵn 3 bộ đề cương mẫu chất lượng cao: **Toán học 9**, **Khoa học Tự nhiên 9**, **Lịch sử 9**.
- **Sơ đồ tư duy tương tác (`MindMapFlow` & `NodeDrawer`):**
  - Vẽ cây kiến thức trực quan với `@xyflow/react` + `dagre`, hỗ trợ đổi hướng Ngang/Dọc, ẩn/hiện ý con, chỉnh sửa nhánh trực tiếp, xuất ảnh **PNG** và in/lưu **PDF**.
- **Luyện tập thích ứng (`AdaptiveQuizView`):**
  - Hệ thống câu hỏi 3 mức độ (*Nhận biết – Thông hiểu – Vận dụng*), tự động điều chỉnh độ khó và sinh câu hỏi củng cố khi trả lời sai.
- **Lịch ôn tập Spaced Repetition & Pomodoro (`ScheduleView`, `PomodoroWidget`):**
  - Tự động nén chu kỳ ôn tập theo **Ngày thi mục tiêu**, vẽ biểu đồ Đường cong Trí nhớ Ebbinghaus theo thời gian thực, xuất lịch `.ics` & `.csv`, tích hợp đồng hồ Pomodoro 25p/5p và hệ thống XP.
- **Trợ lý AI StudyBot (`StudyBotDrawer`):**
  - Hỏi đáp đa năng theo thời gian thực (**SSE Streaming**), đọc ảnh/video (OCR), nhớ ngữ cảnh hội thoại và **Fast Lane** qua Groq cho câu hỏi ngắn.
- **Song ngữ Việt – Anh tức thì (`VI ↔ EN`):**
  - Chuyển đổi toàn bộ giao diện tĩnh ngay lập tức, dịch nội dung động theo mức ưu tiên và lưu cache thông minh trong `localStorage`.

---

## 🛠️ Công nghệ sử dụng

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Mind Map & Math:** `@xyflow/react`, `dagre`, `katex`, `lucide-react`
- **Document & OCR:** `pdfjs-dist`, `mammoth`, HTML5 Canvas (nén & resize ảnh)
- **Backend / Serverless:** Netlify Functions v2 (`netlify/functions/chat.ts`) hỗ trợ SSE Streaming, xoay vòng key Gemini và fallback Groq

---

## 🚀 Cài đặt & Triển khai (Local & Netlify)

### 1. Chạy trên máy cá nhân (Local)

```bash
npm install
cp .env.example .env
```

Mở file `.env` và điền các API Key của bạn (không dùng tiền tố `VITE_` để tránh lộ key ra bundle frontend):

```env
GEMINI_KEY_1=your_gemini_key_1
GEMINI_KEY_2=your_gemini_key_2
GEMINI_KEY_3=your_gemini_key_3
GROQ_KEY=your_groq_key
```

Khởi chạy server dev (tích hợp sẵn middleware `/api/chat`):

```bash
npm run dev
```

### 2. Deploy lên Netlify

1. Kết nối repo GitHub này với Netlify (hoặc chạy `npm run build` để lấy thư mục `dist`).
2. Trong **Site configuration → Environment variables** trên Netlify, thêm 4 biến môi trường:
   - `GEMINI_KEY_1`
   - `GEMINI_KEY_2`
   - `GEMINI_KEY_3`
   - `GROQ_KEY` (tùy chọn, dùng cho Fast Lane & fallback)
3. Redeploy để Netlify Functions (`/.netlify/functions/chat` qua `/api/chat`) hoạt động.
