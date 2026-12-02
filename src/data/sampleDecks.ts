import { StudyDeck } from '../types';
import { addDaysToDateStr, getTodayDateStr } from '../utils/spacedRepetition';

export function createSampleDecks(): StudyDeck[] {
  const today = getTodayDateStr();
  const examToan = addDaysToDateStr(today, 10);
  const examKhtn = addDaysToDateStr(today, 14);
  const examSu = addDaysToDateStr(today, 6);
  const nowIso = new Date().toISOString();

  const toan9: StudyDeck = {
    id: 'sample-toan-9',
    title: 'Toán học 9 — Ôn thi vào 10 (Trọng tâm)',
    subject: 'Toán học 9',
    grade: 9,
    examDate: examToan,
    createdAt: nowIso,
    updatedAt: nowIso,
    sourceFiles: ['De_cuong_Toan_9_On_thi_vao_10.pdf (Mẫu)'],
    rawText: `Toán học 9 — Ôn thi vào lớp 10 THPT
I. Hệ phương trình bậc nhất hai ẩn
- Dạng tổng quát: $\\begin{cases} ax + by = c \\\\ a'x + b'y = c' \\end{cases}$
- Phương pháp giải chuẩn: Phương pháp thế và phương pháp cộng đại số.
- Biện luận số nghiệm: Có nghiệm duy nhất khi $\\frac{a}{a'} \\neq \\frac{b}{b'}$; vô nghiệm khi $\\frac{a}{a'} = \\frac{b}{b'} \\neq \\frac{c}{c'}$; vô số nghiệm khi $\\frac{a}{a'} = \\frac{b}{b'} = \\frac{c}{c'}$.
II. Căn bậc hai & Biến đổi căn thức
- Điều kiện xác định: $\\sqrt{A}$ có nghĩa khi $A \\ge 0$; $\\frac{1}{\\sqrt{A}}$ có nghĩa khi $A > 0$.
- Hằng đẳng thức căn bậc hai: $\\sqrt{A^2} = |A| = A$ nếu $A \\ge 0$, và $-A$ nếu $A < 0$.
- Trục căn thức ở mẫu: $\\frac{m}{\\sqrt{A} \\pm \\sqrt{B}} = \\frac{m(\\sqrt{A} \\mp \\sqrt{B})}{A - B}$ với $A \\ge 0, B \\ge 0, A \\neq B$.
III. Phương trình bậc hai & Hệ thức Vi-ét
- Công thức nghiệm: $ax^2 + bx + c = 0$ ($a \\neq 0$), $\\Delta = b^2 - 4ac$.
- Hệ thức Vi-ét: Khi $\\Delta \\ge 0$, tổng hai nghiệm $x_1 + x_2 = -\\frac{b}{a}$ và tích hai nghiệm $x_1 x_2 = \\frac{c}{a}$.
- Nhẩm nghiệm: $a + b + c = 0 \\Rightarrow x_1 = 1, x_2 = \\frac{c}{a}$; $a - b + c = 0 \\Rightarrow x_1 = -1, x_2 = -\\frac{c}{a}$.
IV. Tứ giác nội tiếp & Góc với đường tròn
- Định nghĩa: Tứ giác có 4 đỉnh cùng nằm trên một đường tròn.
- Dấu hiệu nhận biết cốt lõi: Tổng hai góc đối bằng $180^\\circ$ ($\\widehat{A} + \\widehat{C} = 180^\\circ$); hai đỉnh kề nhau cùng nhìn cạnh chứa hai đỉnh còn lại dưới hai góc bằng nhau; góc ngoài tại một đỉnh bằng góc trong tại đỉnh đối diện.`,
    branches: [
      {
        id: 'toan-b1',
        name: 'Hệ phương trình bậc nhất hai ẩn',
        summary:
          'Giải hệ bằng phương pháp thế hoặc cộng đại số; biện luận số nghiệm qua tỉ số các hệ số.',
        keyPoints: [
          'Điều kiện nghiệm duy nhất: $\\frac{a}{a\'} \\neq \\frac{b}{b\'}$ (hai đường thẳng cắt nhau).',
          'Vô nghiệm khi $\\frac{a}{a\'} = \\frac{b}{b\'} \\neq \\frac{c}{c\'}$ (hai đường thẳng song song).',
          'Giải bài toán lập hệ: Đặt ẩn kèm đơn vị & điều kiện, biểu diễn đại lượng và kiểm tra nghiệm.',
        ],
        tip: 'Mẹo: Luôn kiểm tra nhanh $\\frac{a}{a\'}$ và $\\frac{b}{b\'}$ trước khi giải để phát hiện ngay hệ có tham số $m$ bị suy biến.',
        sourceQuote: 'Có nghiệm duy nhất khi $\\frac{a}{a\'} \\neq \\frac{b}{b\'}$.',
        mastery: 82,
        nextReviewDays: 7,
        reviewStage: 3,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 5,
        totalCorrect: 5,
      },
      {
        id: 'toan-b2',
        name: 'Căn bậc hai & Biến đổi căn thức',
        summary:
          'Điều kiện xác định của căn thức, hằng đẳng thức $\\sqrt{A^2} = |A|$ và kỹ thuật rút gọn biểu thức chứa căn.',
        keyPoints: [
          'Điều kiện xác định: $\\sqrt{A}$ tồn tại khi $A \\ge 0$; ở mẫu số $\\frac{1}{\\sqrt{A}}$ cần $A > 0$.',
          'Hằng đẳng thức: $\\sqrt{A^2} = |A|$ — tuyệt đối không bỏ dấu giá trị tuyệt đối khi chưa xét dấu $A$.',
          'Nhân lượng liên hợp: $(\\sqrt{a} - \\sqrt{b})(\\sqrt{a} + \\sqrt{b}) = a - b$ để khử căn ở mẫu.',
        ],
        tip: 'Mẹo: Khi gặp $\\sqrt{7 - 4\\sqrt{3}}$, hãy tách $7 - 4\\sqrt{3} = (2 - \\sqrt{3})^2$ và nhớ kiểm tra $2 > \\sqrt{3}$ trước khi phá trị tuyệt đối!',
        sourceQuote: 'Hằng đẳng thức căn bậc hai: $\\sqrt{A^2} = |A|$.',
        mastery: 64,
        nextReviewDays: 1,
        reviewStage: 1,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 4,
        totalCorrect: 3,
      },
      {
        id: 'toan-b3',
        name: 'Phương trình bậc hai & Hệ thức Vi-ét',
        summary:
          'Biệt thức $\\Delta$, công thức nghiệm và ứng dụng hệ thức Vi-ét ($x_1 + x_2 = -\\frac{b}{a}, x_1 x_2 = \\frac{c}{a}$) tìm tham số $m$.',
        keyPoints: [
          'Điều kiện áp dụng Vi-ét: Phương trình bậc hai $a \\neq 0$ VÀ $\\Delta = b^2 - 4ac \\ge 0$.',
          'Hệ thức chuẩn: $x_1 + x_2 = -\\frac{b}{a}$ và $x_1 x_2 = \\frac{c}{a}$.',
          'Biến đổi đối xứng hay gặp: $x_1^2 + x_2^2 = (x_1 + x_2)^2 - 2x_1 x_2$; $|x_1 - x_2| = \\sqrt{(x_1 + x_2)^2 - 4x_1 x_2}$.',
        ],
        tip: 'Mẹo chống mất điểm: 90% học sinh quên xét $\\Delta \\ge 0$ trước khi thay Vi-ét! Luôn viết điều kiện $\\Delta \\ge 0$ ngay dòng đầu.',
        sourceQuote: '$x_1 + x_2 = -\\frac{b}{a}, x_1 x_2 = \\frac{c}{a}$ khi $\\Delta \\ge 0$.',
        mastery: 42,
        nextReviewDays: 0,
        reviewStage: 0,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 5,
        totalCorrect: 2,
      },
      {
        id: 'toan-b4',
        name: 'Tứ giác nội tiếp & Góc với đường tròn',
        summary:
          'Các dấu hiệu chứng minh tứ giác nội tiếp, tính chất góc nội tiếp và góc tạo bởi tia tiếp tuyến và dây cung.',
        keyPoints: [
          'Dấu hiệu 1 (hay dùng nhất): Tổng hai góc đối bằng $180^\\circ$ (như hai góc vuông đối nhau).',
          'Dấu hiệu 2: Hai đỉnh kề nhau cùng nhìn đoạn thẳng nối hai đỉnh còn lại dưới cùng một góc $\\alpha$.',
          'Góc nội tiếp và góc tạo bởi tia tiếp tuyến – dây cung cùng chắn một cung thì bằng nhau và bằng nửa góc ở tâm.',
        ],
        tip: 'Mẹo vẽ hình: Khi đề cho hai đường cao cắt nhau tại trực tâm $H$, lập tức đánh dấu các cặp góc $90^\\circ$ để nhìn ra ngay ít nhất 2 tứ giác nội tiếp.',
        sourceQuote: 'Tổng hai góc đối bằng $180^\\circ$ hoặc hai đỉnh kề cùng nhìn một cạnh dưới góc bằng nhau.',
        mastery: 58,
        nextReviewDays: 0,
        reviewStage: 0,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 3,
        totalCorrect: 2,
      },
    ],
    questions: [
      // Branch 1: Hệ phương trình
      {
        id: 'toan-q1',
        branchId: 'toan-b1',
        difficulty: 1,
        question:
          'Hệ phương trình $\\begin{cases} ax + by = c \\\\ a\'x + b\'y = c\' \\end{cases}$ (với các hệ số khác 0) có nghiệm duy nhất khi nào?',
        options: [
          '$\\frac{a}{a\'} \\neq \\frac{b}{b\'}$',
          '$\\frac{a}{a\'} = \\frac{b}{b\'} \\neq \\frac{c}{c\'}$',
          '$\\frac{a}{a\'} = \\frac{b}{b\'} = \\frac{c}{c\'}$',
          '$a \\cdot a\' + b \\cdot b\' = 0$',
        ],
        correctIndex: 0,
        explanation:
          'Hai đường thẳng biểu diễn hai phương trình cắt nhau tại một điểm duy nhất khi hệ số góc khác nhau, tức là $\\frac{a}{a\'} \\neq \\frac{b}{b\'}$.',
        sourceQuote: 'Có nghiệm duy nhất khi $\\frac{a}{a\'} \\neq \\frac{b}{b\'}$.',
      },
      {
        id: 'toan-q2',
        branchId: 'toan-b1',
        difficulty: 2,
        question:
          'Nghiệm của hệ phương trình $\\begin{cases} 2x + y = 5 \\\\ x - y = 1 \\end{cases}$ là cặp $(x; y)$ nào sau đây?',
        options: ['$(2; 1)$', '$(1; 3)$', '$(3; -1)$', '$(2; -1)$'],
        correctIndex: 0,
        explanation:
          'Cộng từng vế hai phương trình ta được $3x = 6 \\Rightarrow x = 2$. Thay vào $x - y = 1$ suy ra $y = 1$.',
        sourceQuote: 'Phương pháp cộng đại số: khử một ẩn bằng cách cộng hoặc trừ từng vế.',
      },
      {
        id: 'toan-q3',
        branchId: 'toan-b1',
        difficulty: 3,
        question:
          'Tìm tất cả giá trị của $m$ để hệ $\\begin{cases} mx + 2y = 4 \\\\ x + (m - 1)y = 2 \\end{cases}$ vô nghiệm.',
        options: ['$m = -1$', '$m = 2$', '$m = -1$ hoặc $m = 2$', '$m = 1$'],
        correctIndex: 0,
        explanation:
          'Hệ vô nghiệm khi $\\frac{m}{1} = \\frac{2}{m - 1} \\neq \\frac{4}{2} = 2$. Giải $m(m-1) = 2 \\Rightarrow m^2 - m - 2 = 0 \\Rightarrow m = 2$ hoặc $m = -1$. Với $m = 2$ thì tỉ số đều bằng $2$ (vô số nghiệm), nên chỉ nhận $m = -1$.',
        sourceQuote: 'Vô nghiệm khi $\\frac{a}{a\'} = \\frac{b}{b\'} \\neq \\frac{c}{c\'}$.',
      },
      // Branch 2: Căn bậc hai
      {
        id: 'toan-q4',
        branchId: 'toan-b2',
        difficulty: 1,
        question: 'Biểu thức $\\sqrt{2x - 6}$ xác định (có nghĩa) với các giá trị nào của $x$?',
        options: ['$x \\ge 3$', '$x > 3$', '$x \\le 3$', '$x \\ge -3$'],
        correctIndex: 0,
        explanation:
          'Căn bậc hai $\\sqrt{A}$ xác định khi $A \\ge 0$, do đó $2x - 6 \\ge 0 \\Leftrightarrow x \\ge 3$.',
        sourceQuote: '$\\sqrt{A}$ có nghĩa khi $A \\ge 0$.',
      },
      {
        id: 'toan-q5',
        branchId: 'toan-b2',
        difficulty: 2,
        question: 'Rút gọn biểu thức $P = \\sqrt{(3 - \\sqrt{10})^2} + 3$ ta được kết quả bằng:',
        options: ['$\\sqrt{10}$', '$6 - \\sqrt{10}$', '$-\\sqrt{10}$', '$6 + \\sqrt{10}$'],
        correctIndex: 0,
        explanation:
          'Vì $3 = \\sqrt{9} < \\sqrt{10}$ nên $3 - \\sqrt{10} < 0$. Do đó $\\sqrt{(3 - \\sqrt{10})^2} = |3 - \\sqrt{10}| = \\sqrt{10} - 3$. Cộng thêm $3$ được $\\sqrt{10}$.',
        sourceQuote: '$\\sqrt{A^2} = |A| = -A$ nếu $A < 0$.',
      },
      {
        id: 'toan-q6',
        branchId: 'toan-b2',
        difficulty: 3,
        question:
          'Giá trị của biểu thức $M = \\frac{2}{\\sqrt{5} - \\sqrt{3}} - \\sqrt{12}$ sau khi trục căn thức ở mẫu là:',
        options: ['$\\sqrt{5} - \\sqrt{3}$', '$\\sqrt{5} + \\sqrt{3}$', '$\\sqrt{5} - 3\\sqrt{3}$', '$2\\sqrt{5}$'],
        correctIndex: 0,
        explanation:
          'Ta có $\\frac{2}{\\sqrt{5} - \\sqrt{3}} = \\frac{2(\\sqrt{5} + \\sqrt{3})}{5 - 3} = \\sqrt{5} + \\sqrt{3}$. Lại có $\\sqrt{12} = 2\\sqrt{3}$. Vậy $M = \\sqrt{5} + \\sqrt{3} - 2\\sqrt{3} = \\sqrt{5} - \\sqrt{3}$.',
        sourceQuote: '$\\frac{m}{\\sqrt{A} - \\sqrt{B}} = \\frac{m(\\sqrt{A} + \\sqrt{B})}{A - B}$.',
      },
      // Branch 3: Phương trình bậc hai & Vi-ét
      {
        id: 'toan-q7',
        branchId: 'toan-b3',
        difficulty: 1,
        question:
          'Cho phương trình $2x^2 - 5x + 1 = 0$ có hai nghiệm $x_1, x_2$. Theo hệ thức Vi-ét, tổng $x_1 + x_2$ và tích $x_1 x_2$ lần lượt là:',
        options: [
          '$x_1 + x_2 = \\frac{5}{2},\\; x_1 x_2 = \\frac{1}{2}$',
          '$x_1 + x_2 = -\\frac{5}{2},\\; x_1 x_2 = \\frac{1}{2}$',
          '$x_1 + x_2 = 5,\\; x_1 x_2 = 1$',
          '$x_1 + x_2 = \\frac{5}{2},\\; x_1 x_2 = -\\frac{1}{2}$',
        ],
        correctIndex: 0,
        explanation:
          'Với $a = 2, b = -5, c = 1$ và $\\Delta = 25 - 8 = 17 > 0$, ta có $x_1 + x_2 = -\\frac{b}{a} = \\frac{5}{2}$ và $x_1 x_2 = \\frac{c}{a} = \\frac{1}{2}$.',
        sourceQuote: '$x_1 + x_2 = -\\frac{b}{a}$ và $x_1 x_2 = \\frac{c}{a}$.',
      },
      {
        id: 'toan-q8',
        branchId: 'toan-b3',
        difficulty: 2,
        question:
          'Không giải phương trình, hãy tính giá trị $A = x_1^2 + x_2^2$ biết $x_1, x_2$ là nghiệm của phương trình $x^2 - 4x + 1 = 0$.',
        options: ['$14$', '$16$', '$18$', '$12$'],
        correctIndex: 0,
        explanation:
          'Theo Vi-ét: $x_1 + x_2 = 4$, $x_1 x_2 = 1$. Khi đó $x_1^2 + x_2^2 = (x_1 + x_2)^2 - 2x_1 x_2 = 4^2 - 2 \\cdot 1 = 14$.',
        sourceQuote: '$x_1^2 + x_2^2 = (x_1 + x_2)^2 - 2x_1 x_2$.',
      },
      {
        id: 'toan-q9',
        branchId: 'toan-b3',
        difficulty: 3,
        question:
          'Tìm giá trị của tham số $m$ để phương trình $x^2 - 2(m + 1)x + m^2 + 2 = 0$ có hai nghiệm phân biệt thỏa mãn $x_1^2 + x_2^2 = 10$.',
        options: ['$m = 1$', '$m = -3$', '$m = 1$ hoặc $m = -3$', '$m = 2$'],
        correctIndex: 0,
        explanation:
          'Điều kiện có 2 nghiệm phân biệt: $\\Delta\' = (m+1)^2 - (m^2+2) = 2m - 1 > 0 \\Leftrightarrow m > \\frac{1}{2}$. Theo Vi-ét: $x_1 + x_2 = 2(m+1)$, $x_1 x_2 = m^2 + 2$. Suy ra $4(m+1)^2 - 2(m^2+2) = 10 \\Leftrightarrow 2m^2 + 8m - 10 = 0 \\Leftrightarrow m = 1$ hoặc $m = -5$. Đối chiếu $m > \\frac{1}{2}$, chỉ nhận $m = 1$.',
        sourceQuote: 'Luôn kiểm tra điều kiện $\\Delta > 0$ trước khi kết luận giá trị tham số $m$.',
      },
      // Branch 4: Tứ giác nội tiếp
      {
        id: 'toan-q10',
        branchId: 'toan-b4',
        difficulty: 1,
        question:
          'Cho tứ giác $ABCD$ nội tiếp đường tròn $(O)$ có $\\widehat{A} = 105^\\circ$. Số đo góc $\\widehat{C}$ bằng bao nhiêu?',
        options: ['$75^\\circ$', '$105^\\circ$', '$85^\\circ$', '$90^\\circ$'],
        correctIndex: 0,
        explanation:
          'Trong tứ giác nội tiếp, tổng hai góc đối nhau bằng $180^\\circ$. Do đó $\\widehat{C} = 180^\\circ - 105^\\circ = 75^\\circ$.',
        sourceQuote: 'Tổng hai góc đối bằng $180^\\circ$.',
      },
      {
        id: 'toan-q11',
        branchId: 'toan-b4',
        difficulty: 2,
        question:
          'Cho đường tròn $(O)$ và dây $AB$. Góc ở tâm $\\widehat{AOB} = 110^\\circ$. Một điểm $M$ nằm trên cung lớn $AB$. Số đo góc nội tiếp $\\widehat{AMB}$ là:',
        options: ['$55^\\circ$', '$110^\\circ$', '$70^\\circ$', '$220^\\circ$'],
        correctIndex: 0,
        explanation:
          'Góc nội tiếp $\\widehat{AMB}$ và góc ở tâm $\\widehat{AOB}$ cùng chắn cung nhỏ $AB$, nên $\\widehat{AMB} = \\frac{1}{2}\\widehat{AOB} = 55^\\circ$.',
        sourceQuote: 'Góc nội tiếp bằng nửa số đo góc ở tâm cùng chắn một cung.',
      },
      {
        id: 'toan-q12',
        branchId: 'toan-b4',
        difficulty: 3,
        question:
          'Cho tam giác nhọn $ABC$ có hai đường cao $BD$ và $CE$ cắt nhau tại $H$. Khẳng định nào sau đây SAI?',
        options: [
          'Tứ giác $BCDE$ không nội tiếp được đường tròn',
          'Tứ giác $ADHE$ nội tiếp đường tròn đường kính $AH$',
          'Tứ giác $BCDE$ nội tiếp đường tròn đường kính $BC$',
          '$\\widehat{ADE} = \\widehat{ABC}$',
        ],
        correctIndex: 0,
        explanation:
          'Vì $\\widehat{BEC} = \\widehat{BDC} = 90^\\circ$, hai đỉnh $E, D$ kề nhau cùng nhìn cạnh $BC$ dưới góc $90^\\circ$ nên tứ giác $BCDE$ nội tiếp đường tròn đường kính $BC$. Do đó khẳng định $BCDE$ không nội tiếp là SAI.',
        sourceQuote: 'Hai đỉnh kề nhau cùng nhìn một cạnh dưới hai góc bằng nhau thì tứ giác nội tiếp.',
      },
    ],
    adaptiveLogs: [
      {
        id: 'log-init-toan',
        timestamp: nowIso,
        branchId: 'toan-b3',
        branchName: 'Phương trình bậc hai & Hệ thức Vi-ét',
        type: 'remedial_inserted',
        message:
          'Phát hiện độ vững nhánh Vi-ét mới đạt 42%. Hệ thống ưu tiên xếp lịch ôn Hôm nay và đưa câu hỏi nhánh này lên đầu hàng đợi.',
      },
    ],
  };

  const khtn9: StudyDeck = {
    id: 'sample-khtn-9',
    title: 'Khoa học Tự nhiên 9 — Vật lí & Hóa học',
    subject: 'KHTN 9',
    grade: 9,
    examDate: examKhtn,
    createdAt: nowIso,
    updatedAt: nowIso,
    sourceFiles: ['De_cuong_KHTN_9_Ly_Hoa.docx (Mẫu)'],
    rawText: `Khoa học Tự nhiên 9 — Trọng tâm Vật lí & Hóa học
I. Định luật Ohm & Công suất điện
- Định luật Ohm: $I = \\frac{U}{R}$ với $I$ (A), $U$ (V), $R$ ($\\Omega$).
- Điện trở dây dẫn: $R = \\rho\\frac{l}{S}$.
- Mạch nối tiếp: $I = I_1 = I_2$, $R_{tđ} = R_1 + R_2$; mạch song song: $U = U_1 = U_2$, $\\frac{1}{R_{tđ}} = \\frac{1}{R_1} + \\frac{1}{R_2}$.
- Công suất điện: $P = U \\cdot I = I^2 R = \\frac{U^2}{R}$.
II. Thấu kính hội tụ & Thấu kính phân kì
- Thấu kính hội tụ (rìa mỏng): Chùm tia tới song song cho chùm tia ló hội tụ tại tiêu điểm $F$. Vật đặt ngoài khoảng tiêu cự ($d > f$) cho ảnh thật ngược chiều; đặt trong ($d < f$) cho ảnh ảo cùng chiều lớn hơn vật.
- Thấu kính phân kì (rìa dày): Luôn cho ảnh ảo, cùng chiều, nhỏ hơn vật với mọi vị trí vật thật.
III. Dãy hoạt động hóa học của kim loại
- Thứ tự chuẩn: $\\text{K, Na, Mg, Al, Zn, Fe, Pb, (H), Cu, Ag, Au}$.
- Ý nghĩa: Kim loại đứng trước H đẩy được H ra khỏi dung dịch acid ($\\text{HCl}, \\text{H}_2\\text{SO}_4$ loãng); kim loại đứng trước (trừ K, Na, Ca) đẩy được kim loại đứng sau ra khỏi dung dịch muối.
IV. Alkane & Ethylic Alcohol ($C_2H_5OH$)
- Alkane: Hydrocarbon no mạch hở có công thức chung $C_nH_{2n+2}$ ($n \\ge 1$), phản ứng đặc trưng là phản ứng thế với $Cl_2$ ngoài ánh sáng.
- Ethylic Alcohol: Công thức cấu tạo $CH_3-CH_2-OH$ (chứa nhóm $-OH$), tác dụng với $Na$ giải phóng khí $H_2$, cháy tỏa nhiều nhiệt và lên men giấm tạo acetic acid.`,
    branches: [
      {
        id: 'khtn-b1',
        name: 'Định luật Ohm & Công suất điện',
        summary:
          'Mối liên hệ $I = \\frac{U}{R}$, quy tắc mạch nối tiếp – song song và công thức công suất điện $P = UI$.',
        keyPoints: [
          'Định luật Ohm: $I = \\frac{U}{R}$ — điện trở $R$ đặc trưng cho mức độ cản trở dòng điện, không phụ thuộc $U, I$.',
          'Mạch nối tiếp: $R_{tđ} = R_1 + R_2$; Mạch song song: $R_{tđ} = \\frac{R_1 R_2}{R_1 + R_2}$.',
          'Công suất điện $P = U \\cdot I = I^2 R = \\frac{U^2}{R}$ và nhiệt lượng Jun–Len-xơ $Q = I^2 R t$.',
        ],
        tip: 'Mẹo nhớ công thức: Đọc câu "Tôi Yêu Em" tương ứng $P = U \\cdot I$ (hoặc $U = I \\cdot R$ "Ước gì Yêu Em Rồi").',
        sourceQuote: 'Công thức chuẩn: $I = \\frac{U}{R}$ và $P = U \\cdot I = I^2 R$.',
        mastery: 78,
        nextReviewDays: 3,
        reviewStage: 2,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 4,
        totalCorrect: 3,
      },
      {
        id: 'khtn-b2',
        name: 'Thấu kính hội tụ & Thấu kính phân kì',
        summary:
          'Đường truyền 3 tia sáng đặc biệt qua thấu kính và đặc điểm ảnh thật/ảnh ảo theo vị trí vật.',
        keyPoints: [
          'Tia qua quang tâm $O$ luôn truyền thẳng không đổi hướng ở cả hai loại thấu kính.',
          'Thấu kính hội tụ: $d > 2f \\rightarrow$ ảnh thật nhỏ hơn; $f < d < 2f \\rightarrow$ ảnh thật lớn hơn; $d < f \\rightarrow$ ảnh ảo lớn hơn vật.',
          'Thấu kính phân kì: Mọi vị trí vật thật luôn cho ảnh ảo, cùng chiều và nhỏ hơn vật.',
        ],
        tip: 'Mẹo phân biệt nhanh: Cầm thấu kính đưa sát dòng chữ — chữ phóng to lên là hội tụ (kính lúp), chữ thu nhỏ lại là phân kì.',
        sourceQuote: 'Thấu kính phân kì luôn cho ảnh ảo, cùng chiều, nhỏ hơn vật.',
        mastery: 45,
        nextReviewDays: 0,
        reviewStage: 0,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 4,
        totalCorrect: 1,
      },
      {
        id: 'khtn-b3',
        name: 'Dãy hoạt động hóa học kim loại',
        summary:
          'Quy luật sắp xếp mức độ hoạt động hóa học giảm dần từ $\\text{K}$ đến $\\text{Au}$ và khả năng đẩy $\\text{H}_2$ hoặc muối.',
        keyPoints: [
          'Dãy chuẩn: $\\text{K, Na, Mg, Al, Zn, Fe, Pb, (H), Cu, Ag, Au}$.',
          'Kim loại trước $\\text{H}$ phản ứng với dung dịch $\\text{HCl}, \\text{H}_2\\text{SO}_4$ loãng giải phóng $\\text{H}_2$.',
          'Kim loại kiềm/kiềm thổ ($\text{K, Na, Ca}$) tác dụng với nước trước rồi kiềm mới phản ứng với muối, không đẩy trực tiếp kim loại yếu như $\\text{Fe, Zn}$.',
        ],
        tip: 'Câu thần chú kinh điển: "Khi Nào May Áo Záp Sắt Phải Hỏi Cửa Hàng Á Phi Âu".',
        sourceQuote: 'Kim loại đứng trước H đẩy được H ra khỏi dung dịch acid loãng.',
        mastery: 85,
        nextReviewDays: 7,
        reviewStage: 3,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 6,
        totalCorrect: 6,
      },
      {
        id: 'khtn-b4',
        name: 'Alkane & Ethylic Alcohol ($C_2H_5OH$)',
        summary:
          'Cấu tạo, tính chất hóa học đặc trưng của Methane/Alkane và nhóm chức $-OH$ của Ethylic Alcohol.',
        keyPoints: [
          'Alkane có công thức tổng quát $C_nH_{2n+2}$ ($n \\ge 1$), chỉ chứa liên kết đơn, phản ứng thế với $Cl_2$.',
          'Ethylic Alcohol ($C_2H_5OH$) tác dụng với $Na$ tạo khí $H_2$: $2C_2H_5OH + 2Na \\to 2C_2H_5ONa + H_2\\uparrow$.',
          'Độ cồn là số mL ethylic alcohol nguyên chất có trong $100\\text{ mL}$ dung dịch hỗn hợp rượu – nước.',
        ],
        tip: 'Mẹo: Nhận biết nhóm $-OH$ của rượu bằng kim loại kiềm $Na$ (sủi bọt khí $H_2$ không màu), khác với Alkane không phản ứng với $Na$.',
        sourceQuote: 'Ethylic Alcohol chứa nhóm $-OH$, tác dụng với Na giải phóng $H_2$.',
        mastery: 60,
        nextReviewDays: 1,
        reviewStage: 1,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 3,
        totalCorrect: 2,
      },
    ],
    questions: [
      // Branch 1: Ohm
      {
        id: 'khtn-q1',
        branchId: 'khtn-b1',
        difficulty: 1,
        question:
          'Biểu thức đúng của định luật Ohm cho đoạn mạch có điện trở $R$ đặt dưới hiệu điện thế $U$ là:',
        options: ['$I = \\frac{U}{R}$', '$I = U \\cdot R$', '$I = \\frac{R}{U}$', '$U = \\frac{I}{R}$'],
        correctIndex: 0,
        explanation:
          'Cường độ dòng điện tỉ lệ thuận với hiệu điện thế $U$ và tỉ lệ nghịch với điện trở $R$: $I = \\frac{U}{R}$.',
        sourceQuote: 'Công thức chuẩn: $I = \\frac{U}{R}$.',
      },
      {
        id: 'khtn-q2',
        branchId: 'khtn-b1',
        difficulty: 2,
        question:
          'Hai điện trở $R_1 = 6\\,\\Omega$ và $R_2 = 12\\,\\Omega$ mắc song song vào hiệu điện thế $U = 12\\text{ V}$. Cường độ dòng điện mạch chính là:',
        options: ['$3\\text{ A}$', '$0{,}67\\text{ A}$', '$2\\text{ A}$', '$1\\text{ A}$'],
        correctIndex: 0,
        explanation:
          'Điện trở tương đương $R_{tđ} = \\frac{6 \\cdot 12}{6 + 12} = 4\\,\\Omega$. Cường độ dòng điện mạch chính $I = \\frac{U}{R_{tđ}} = \\frac{12}{4} = 3\\text{ A}$.',
        sourceQuote: 'Mạch song song: $\\frac{1}{R_{tđ}} = \\frac{1}{R_1} + \\frac{1}{R_2}$.',
      },
      {
        id: 'khtn-q3',
        branchId: 'khtn-b1',
        difficulty: 3,
        question:
          'Một bóng đèn có ghi $220\\text{ V} - 100\\text{ W}$ được mắc vào hiệu điện thế $110\\text{ V}$ (coi điện trở không đổi). Công suất tiêu thụ thực tế của đèn là:',
        options: ['$25\\text{ W}$', '$50\\text{ W}$', '$100\\text{ W}$', '$400\\text{ W}$'],
        correctIndex: 0,
        explanation:
          'Vì $P = \\frac{U^2}{R}$, khi hiệu điện thế giảm đi $2$ lần ($220\\text{ V} \\to 110\\text{ V}$) thì công suất giảm $2^2 = 4$ lần, tức $P = \\frac{100}{4} = 25\\text{ W}$.',
        sourceQuote: '$P = \\frac{U^2}{R}$, khi $R$ không đổi thì $P$ tỉ lệ thuận với $U^2$.',
      },
      // Branch 2: Thấu kính
      {
        id: 'khtn-q4',
        branchId: 'khtn-b2',
        difficulty: 1,
        question:
          'Tia sáng tới đi qua quang tâm $O$ của một thấu kính mỏng bất kì sẽ cho tia ló như thế nào?',
        options: [
          'Tiếp tục truyền thẳng theo phương của tia tới',
          'Đi qua tiêu điểm ảnh chính $F\'$',
          'Song song với trục chính',
          'Bị phản xạ ngược lại hoàn toàn',
        ],
        correctIndex: 0,
        explanation:
          'Tia tới qua quang tâm $O$ của cả thấu kính hội tụ và phân kì đều truyền thẳng không bị đổi hướng.',
        sourceQuote: 'Tia qua quang tâm O truyền thẳng.',
      },
      {
        id: 'khtn-q5',
        branchId: 'khtn-b2',
        difficulty: 2,
        question:
          'Đặt một vật sáng trước thấu kính phân kì có tiêu cự $f = 15\\text{ cm}$ ở khoảng cách $d = 10\\text{ cm}$. Ảnh thu được có đặc điểm gì?',
        options: [
          'Ảnh ảo, cùng chiều và nhỏ hơn vật',
          'Ảnh ảo, cùng chiều và lớn hơn vật',
          'Ảnh thật, ngược chiều và lớn hơn vật',
          'Ảnh thật, ngược chiều và nhỏ hơn vật',
        ],
        correctIndex: 0,
        explanation:
          'Thấu kính phân kì luôn cho ảnh ảo, cùng chiều và nhỏ hơn vật với mọi vị trí của vật thật.',
        sourceQuote: 'Thấu kính phân kì luôn cho ảnh ảo, cùng chiều, nhỏ hơn vật.',
      },
      {
        id: 'khtn-q6',
        branchId: 'khtn-b2',
        difficulty: 3,
        question:
          'Dùng thấu kính hội tụ có tiêu cự $f = 12\\text{ cm}$ để quan sát một vật nhỏ như kính lúp, thu được ảnh ảo lớn hơn vật. Khoảng cách $d$ từ vật đến thấu kính phải thỏa mãn:',
        options: ['$d < 12\\text{ cm}$', '$12\\text{ cm} < d < 24\\text{ cm}$', '$d = 24\\text{ cm}$', '$d > 24\\text{ cm}$'],
        correctIndex: 0,
        explanation:
          'Để thấu kính hội tụ cho ảnh ảo cùng chiều lớn hơn vật (tác dụng như kính lúp), vật phải đặt trong khoảng tiêu cự: $0 < d < f = 12\\text{ cm}$.',
        sourceQuote: 'Đặt vật trong khoảng tiêu cự ($d < f$) cho ảnh ảo cùng chiều lớn hơn vật.',
      },
      // Branch 3: Dãy hoạt động kim loại
      {
        id: 'khtn-q7',
        branchId: 'khtn-b3',
        difficulty: 1,
        question:
          'Kim loại nào sau đây KHÔNG tác dụng với dung dịch $\\text{HCl}$ loãng để giải phóng khí $\\text{H}_2$?',
        options: ['$\\text{Cu}$', '$\\text{Fe}$', '$\\text{Zn}$', '$\\text{Mg}$'],
        correctIndex: 0,
        explanation:
          'Trong dãy hoạt động hóa học, đồng ($\\text{Cu}$) đứng sau hydro ($\\text{H}$) nên không đẩy được $\\text{H}_2$ ra khỏi dung dịch acid $\\text{HCl}$.',
        sourceQuote: 'Kim loại đứng trước H mới đẩy được H ra khỏi acid loãng.',
      },
      {
        id: 'khtn-q8',
        branchId: 'khtn-b3',
        difficulty: 2,
        question:
          'Ngâm một đinh sắt ($\\text{Fe}$) sạch vào dung dịch $\\text{CuSO}_4$ màu xanh lam. Hiện tượng quan sát được là:',
        options: [
          'Có lớp kim loại màu đỏ bám vào đinh sắt, màu xanh dung dịch nhạt dần',
          'Có khí $\\text{H}_2$ thoát ra mạnh và dung dịch chuyển sang màu tím',
          'Đinh sắt không có hiện tượng gì xảy ra',
          'Xuất hiện kết tủa trắng không tan trong dung dịch',
        ],
        correctIndex: 0,
        explanation:
          '$\\text{Fe}$ đứng trước $\\text{Cu}$ nên đẩy $\\text{Cu}$ ra khỏi muối: $\\text{Fe} + \\text{CuSO}_4 \\to \\text{FeSO}_4 + \\text{Cu}\\downarrow$ (đỏ).',
        sourceQuote: 'Kim loại đứng trước đẩy kim loại đứng sau ra khỏi dung dịch muối.',
      },
      {
        id: 'khtn-q9',
        branchId: 'khtn-b3',
        difficulty: 3,
        question:
          'Cho kim loại $\\text{Na}$ vào dung dịch $\\text{CuSO}_4$ dư. Sản phẩm rắn thu được sau phản ứng gồm:',
        options: [
          'Kết tủa xanh $\\text{Cu(OH)}_2$',
          'Kim loại đồng màu đỏ $\\text{Cu}$',
          'Chỉ có dung dịch $\\text{Na}_2\\text{SO}_4$ trong suốt',
          'Hỗn hợp $\\text{Cu}$ và $\\text{Na}_2\\text{O}$',
        ],
        correctIndex: 0,
        explanation:
          '$\\text{Na}$ phản ứng với nước trong dung dịch trước: $2\\text{Na} + 2\\text{H}_2\\text{O} \\to 2\\text{NaOH} + \\text{H}_2\\uparrow$. Sau đó $\\text{NaOH}$ tác dụng với $\\text{CuSO}_4$ tạo kết tủa xanh $\\text{Cu(OH)}_2$.',
        sourceQuote: 'Kim loại kiềm (K, Na) tác dụng với nước trước, không đẩy trực tiếp kim loại ra khỏi muối.',
      },
      // Branch 4: Alkane & Ethylic Alcohol
      {
        id: 'khtn-q10',
        branchId: 'khtn-b4',
        difficulty: 1,
        question: 'Công thức tổng quát của dãy đồng đẳng Alkane (hydrocarbon no, mạch hở) là:',
        options: [
          '$C_nH_{2n+2}\\;(n \\ge 1)$',
          '$C_nH_{2n}\\;(n \\ge 2)$',
          '$C_nH_{2n-2}\\;(n \\ge 2)$',
          '$C_nH_{2n-6}\\;(n \\ge 6)$',
        ],
        correctIndex: 0,
        explanation:
          'Alkane chỉ chứa liên kết đơn $C-C$ và $C-H$ nên có công thức chung $C_nH_{2n+2}$ với $n \\ge 1$ (đầu dãy là $CH_4$).',
        sourceQuote: 'Alkane có công thức chung $C_nH_{2n+2}$ ($n \\ge 1$).',
      },
      {
        id: 'khtn-q11',
        branchId: 'khtn-b4',
        difficulty: 2,
        question:
          'Để phân biệt bình đựng Ethylic Alcohol ($C_2H_5OH$) và bình đựng Methane lỏng/Alkane có thể dùng hóa chất nào?',
        options: ['Kim loại Natri ($Na$)', 'Nước vôi trong', 'Dung dịch muối ăn $NaCl$', 'Giấy quỳ tím khô'],
        correctIndex: 0,
        explanation:
          'Ethylic Alcohol có nhóm $-OH$ nên tác dụng với $Na$ giải phóng khí $H_2$ sủi bọt, còn Alkane không phản ứng với $Na$.',
        sourceQuote: '$2C_2H_5OH + 2Na \\to 2C_2H_5ONa + H_2\\uparrow$.',
      },
      {
        id: 'khtn-q12',
        branchId: 'khtn-b4',
        difficulty: 3,
        question:
          'Một chai rượu ethylic có nhãn ghi $40^\\circ$. Thể tích ethylic alcohol nguyên chất có trong $250\\text{ mL}$ rượu này là:',
        options: ['$100\\text{ mL}$', '$40\\text{ mL}$', '$150\\text{ mL}$', '$62{,}5\\text{ mL}$'],
        correctIndex: 0,
        explanation:
          'Độ cồn $= \\frac{V_{\\text{rượu nguyên chất}}}{V_{\\text{dung dịch}}} \\times 100 \\Rightarrow V_{\\text{nguyên chất}} = \\frac{40 \\times 250}{100} = 100\\text{ mL}$.',
        sourceQuote: 'Độ cồn là số mL ethylic alcohol nguyên chất trong $100\\text{ mL}$ dung dịch.',
      },
    ],
    adaptiveLogs: [
      {
        id: 'log-init-khtn',
        timestamp: nowIso,
        branchId: 'khtn-b2',
        branchName: 'Thấu kính hội tụ & Thấu kính phân kì',
        type: 'remedial_inserted',
        message:
          'Nhánh Thấu kính đang ở mức 45%. Hệ thống ưu tiên ôn luyện ngay hôm nay để củng cố quy tắc dựng ảnh.',
      },
    ],
  };

  const su9: StudyDeck = {
    id: 'sample-lichsu-9',
    title: 'Lịch sử 9 — Việt Nam từ 1945 đến Đổi mới',
    subject: 'Lịch sử 9',
    grade: 9,
    examDate: examSu,
    createdAt: nowIso,
    updatedAt: nowIso,
    sourceFiles: ['De_cuong_Lich_su_9_Trong_tam.pdf (Mẫu)'],
    rawText: `Lịch sử 9 — Lịch sử Việt Nam hiện đại (1945–nay)
I. Cách mạng tháng Tám năm 1945
- Thời cơ ngàn năm có một: Phát xít Nhật đầu hàng Đồng minh không điều kiện (15/8/1945).
- Diễn biến nhanh gọn: Giành chính quyền tại Hà Nội (19/8), Huế (23/8), Sài Gòn (25/8/1945).
- Ngày 2/9/1945: Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập khai sinh nước Việt Nam Dân chủ Cộng hòa.
II. Kháng chiến chống thực dân Pháp (1945–1954)
- Toàn quốc kháng chiến (19/12/1946) với đường lối "Toàn dân, toàn diện, trường kỳ, tự lực cánh sinh".
- Các mốc thắng lợi lớn: Việt Bắc thu – đông 1947 (phá âm mưu đánh nhanh thắng nhanh), Biên giới thu – đông 1950 (giành quyền chủ động chiến lược), Điện Biên Phủ (7/5/1954) dẫn tới Hiệp định Giơ-ne-vơ (21/7/1954).
III. Kháng chiến chống Mỹ cứu nước (1954–1975)
- Phong trào Đồng khởi (1959–1960) chuyển cách mạng miền Nam từ giữ gìn lực lượng sang thế tiến công.
- Đánh bại các chiến lược chiến tranh: Chiến tranh đặc biệt, Chiến tranh cục bộ (Mậu Thân 1968), Việt Nam hóa chiến tranh (Điện Biên Phủ trên không 1972 -> Hiệp định Pa-ri 1973).
- Đại thắng mùa Xuân 1975 với đỉnh cao Chiến dịch Hồ Chí Minh (30/4/1975) giải phóng hoàn toàn miền Nam, thống nhất đất nước.
IV. Công cuộc Đổi mới từ năm 1986
- Đại hội VI của Đảng (12/1986) khởi xướng đường lối Đổi mới toàn diện, trọng tâm là đổi mới kinh tế.
- Xóa bỏ cơ chế tập trung quan liêu bao cấp, chuyển sang nền kinh tế hàng hóa nhiều thành phần theo định hướng XHCN, mở rộng hội nhập quốc tế.`,
    branches: [
      {
        id: 'su-b1',
        name: 'Cách mạng tháng Tám năm 1945',
        summary:
          'Chớp thời cơ Nhật đầu hàng Đồng minh (8/1945), Tổng khởi nghĩa thắng lợi nhanh chóng trên cả nước.',
        keyPoints: [
          'Ngày 15/8/1945: Nhật đầu hàng Đồng minh — "thời cơ ngàn năm có một" trước khi quân Đồng minh vào Đông Dương.',
          'Khởi nghĩa tại các đô thị lớn: Hà Nội (19/8), Huế (23/8), Sài Gòn (25/8/1945).',
          'Ngày 2/9/1945 tại Quảng trường Ba Đình: Tuyên ngôn Độc lập khai sinh nước VNDCCH.',
        ],
        tip: 'Mẹo nhớ 3 mốc ngày liên hoàn: 19 (Hà Nội) + 4 = 23 (Huế) + 2 = 25 (Sài Gòn) -> 2/9 Tuyên ngôn Độc lập.',
        sourceQuote: 'Hà Nội (19/8), Huế (23/8), Sài Gòn (25/8/1945) và 2/9/1945 đọc Tuyên ngôn Độc lập.',
        mastery: 84,
        nextReviewDays: 5,
        reviewStage: 3,
        compressedByExam: true,
        lastReviewedAt: nowIso,
        totalAttempts: 5,
        totalCorrect: 5,
      },
      {
        id: 'su-b2',
        name: 'Kháng chiến chống Pháp (1945–1954)',
        summary:
          'Từ Toàn quốc kháng chiến (19/12/1946) đến chiến thắng Điện Biên Phủ (7/5/1954) và Hiệp định Giơ-ne-vơ.',
        keyPoints: [
          'Chiến dịch Việt Bắc thu – đông 1947: Làm phá sản hoàn toàn chiến lược "đánh nhanh thắng nhanh" của Pháp.',
          'Chiến dịch Biên giới thu – đông 1950: Mở thông liên lạc quốc tế, giành quyền chủ động trên chiến trường chính Bắc Bộ.',
          'Chiến thắng Điện Biên Phủ (7/5/1954): Quyết định buộc Pháp ký Hiệp định Giơ-ne-vơ (21/7/1954).',
        ],
        tip: 'Mẹo phân biệt 3 chiến dịch: 1947 = Bảo vệ căn cứ địa; 1950 = Giành chủ động chiến lược; 1954 = Quyết chiến chiến lược kết thúc chiến tranh.',
        sourceQuote: 'Việt Bắc 1947, Biên giới 1950 và Điện Biên Phủ 7/5/1954.',
        mastery: 66,
        nextReviewDays: 1,
        reviewStage: 1,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 3,
        totalCorrect: 2,
      },
      {
        id: 'su-b3',
        name: 'Kháng chiến chống Mỹ (1954–1975)',
        summary:
          'Đánh bại các chiến lược chiến tranh của Mỹ và giải phóng hoàn toàn miền Nam qua Chiến dịch Hồ Chí Minh (30/4/1975).',
        keyPoints: [
          'Phong trào Đồng khởi (1959–1960): Đưa cách mạng miền Nam từ thế giữ gìn lực lượng sang thế tiến công.',
          'Tổng tiến công Mậu Thân 1968: Làm lung lay ý chí xâm lược, buộc Mỹ tuyên bố "phi Mỹ hóa" và đàm phán Pa-ri.',
          'Trận "Điện Biên Phủ trên không" (12/1972) -> Hiệp định Pa-ri (27/1/1973) -> Chiến dịch Hồ Chí Minh (30/4/1975).',
        ],
        tip: 'Gắn cặp sự kiện – kết quả: Mậu Thân 1968 -> Ngồi vào bàn đàm phán Pa-ri; Điện Biên Phủ trên không 1972 -> Ký Hiệp định Pa-ri 1973.',
        sourceQuote: 'Chiến dịch Hồ Chí Minh (30/4/1975) giải phóng hoàn toàn miền Nam.',
        mastery: 48,
        nextReviewDays: 0,
        reviewStage: 0,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 4,
        totalCorrect: 2,
      },
      {
        id: 'su-b4',
        name: 'Công cuộc Đổi mới từ năm 1986',
        summary:
          'Đường lối Đổi mới toàn diện từ Đại hội VI (12/1986), xóa bỏ bao cấp và phát triển kinh tế nhiều thành phần.',
        keyPoints: [
          'Bối cảnh: Khủng hoảng kinh tế – xã hội cuối thập niên 1970 – đầu 1980 đòi hỏi thay đổi tư duy.',
          'Đại hội VI (12/1986): Đổi mới toàn diện nhưng trọng tâm là đổi mới kinh tế, gắn liền với đổi mới chính trị từng bước.',
          'Thành tựu nổi bật: Từ nước thiếu lương thực trở thành nước xuất khẩu gạo hàng đầu, bình thường hóa quan hệ và gia nhập ASEAN (1995), WTO (2007).',
        ],
        tip: 'Điểm then chốt hay hỏi thi: Đổi mới KHÔNG phải thay đổi mục tiêu XHCN mà là đổi mới hình thức, bước đi và cơ chế quản lý kinh tế.',
        sourceQuote: 'Đại hội VI (12/1986): Trọng tâm là đổi mới kinh tế, xóa bỏ cơ chế bao cấp.',
        mastery: 52,
        nextReviewDays: 0,
        reviewStage: 0,
        compressedByExam: false,
        lastReviewedAt: nowIso,
        totalAttempts: 3,
        totalCorrect: 1,
      },
    ],
    questions: [
      // Branch 1: CMT8 1945
      {
        id: 'su-q1',
        branchId: 'su-b1',
        difficulty: 1,
        question:
          'Sự kiện quốc tế nào trực tiếp tạo ra "thời cơ ngàn năm có một" cho Tổng khởi nghĩa tháng Tám năm 1945 ở Việt Nam?',
        options: [
          'Phát xít Nhật tuyên bố đầu hàng Đồng minh không điều kiện (15/8/1945)',
          'Phát xít Đức đầu hàng Đồng minh ở châu Âu (5/1945)',
          'Chiến tranh thế giới thứ hai bùng nổ (9/1939)',
          'Pháp ký Hiệp định sơ bộ với Việt Nam',
        ],
        correctIndex: 0,
        explanation:
          'Ngày 15/8/1945, Nhật đầu hàng Đồng minh làm quân Nhật ở Đông Dương mất hết tinh thần, trong khi quân Đồng minh chưa kịp kéo vào — đây là thời cơ ngàn năm có một.',
        sourceQuote: 'Phát xít Nhật đầu hàng Đồng minh không điều kiện (15/8/1945).',
      },
      {
        id: 'su-q2',
        branchId: 'su-b1',
        difficulty: 2,
        question:
          'Thứ tự thời gian giành chính quyền ở ba đô thị lớn trong Cách mạng tháng Tám năm 1945 là:',
        options: [
          'Hà Nội (19/8) $\\rightarrow$ Huế (23/8) $\\rightarrow$ Sài Gòn (25/8)',
          'Huế (19/8) $\\rightarrow$ Hà Nội (23/8) $\\rightarrow$ Sài Gòn (25/8)',
          'Sài Gòn (19/8) $\\rightarrow$ Hà Nội (23/8) $\\rightarrow$ Huế (25/8)',
          'Hà Nội (19/8) $\\rightarrow$ Sài Gòn (23/8) $\\rightarrow$ Huế (25/8)',
        ],
        correctIndex: 0,
        explanation:
          'Thắng lợi ở Hà Nội ngày 19/8/1945 cổ vũ mạnh mẽ cả nước, tiếp nối bằng thắng lợi tại Huế (23/8) và Sài Gòn (25/8/1945).',
        sourceQuote: 'Hà Nội (19/8), Huế (23/8), Sài Gòn (25/8/1945).',
      },
      {
        id: 'su-q3',
        branchId: 'su-b1',
        difficulty: 3,
        question:
          'Vì sao Đảng và Chủ tịch Hồ Chí Minh quyết định phát động Tổng khởi nghĩa giành chính quyền ngay trước khi quân Đồng minh tiến vào Đông Dương?',
        options: [
          'Để ta ở tư thế người làm chủ đất nước đón quân Đồng minh, tránh nguy cơ bị giải giáp và tái chiếm thuộc địa',
          'Vì quân đội Nhật đã rút hết về nước từ tháng 7/1945',
          'Để kịp nhận viện trợ vũ khí trực tiếp từ thực dân Pháp',
          'Vì các tỉnh miền Nam đã giành được chính quyền từ đầu năm 1945',
        ],
        correctIndex: 0,
        explanation:
          'Nếu chậm trễ, quân Tưởng (miền Bắc) và quân Anh – Pháp (miền Nam) sẽ tiến vào giải giáp Nhật với tư cách kẻ chiến thắng, khiến việc giành độc lập vô cùng khó khăn.',
        sourceQuote: 'Chớp thời cơ giành chính quyền trước khi quân Đồng minh vào Đông Dương.',
      },
      // Branch 2: Chống Pháp
      {
        id: 'su-q4',
        branchId: 'su-b2',
        difficulty: 1,
        question:
          'Chiến thắng nào của quân dân ta đã làm phá sản hoàn toàn kế hoạch "đánh nhanh thắng nhanh" của thực dân Pháp?',
        options: [
          'Chiến dịch Việt Bắc thu – đông 1947',
          'Chiến dịch Biên giới thu – đông 1950',
          'Chiến dịch Điện Biên Phủ 1954',
          'Chiến dịch Hòa Bình 1951–1952',
        ],
        correctIndex: 0,
        explanation:
          'Chiến thắng Việt Bắc thu – đông 1947 bảo vệ an toàn cơ quan đầu não kháng chiến và buộc Pháp chuyển sang đánh lâu dài.',
        sourceQuote: 'Việt Bắc thu – đông 1947 (phá âm mưu đánh nhanh thắng nhanh).',
      },
      {
        id: 'su-q5',
        branchId: 'su-b2',
        difficulty: 2,
        question:
          'Ý nghĩa chiến lược quan trọng nhất của chiến thắng Biên giới thu – đông năm 1950 là gì?',
        options: [
          'Giành được quyền chủ động trên chiến trường chính Bắc Bộ và khai thông biên giới Việt – Trung',
          'Buộc thực dân Pháp phải rút toàn bộ quân đội về nước ngay lập tức',
          'Chấm dứt hoàn toàn sự can thiệp của Mỹ vào Đông Dương',
          'Giải phóng hoàn toàn đồng bằng sông Cửu Long',
        ],
        correctIndex: 0,
        explanation:
          'Từ sau Chiến dịch Biên giới 1950, quân ta chuyển từ thế bị động sang thế chủ động tiến công trên chiến trường chính Bắc Bộ.',
        sourceQuote: 'Biên giới thu – đông 1950 (giành quyền chủ động chiến lược).',
      },
      {
        id: 'su-q6',
        branchId: 'su-b2',
        difficulty: 3,
        question:
          'Mối liên hệ trực tiếp giữa chiến thắng Điện Biên Phủ (7/5/1954) và Hiệp định Giơ-ne-vơ (21/7/1954) là:',
        options: [
          'Thắng lợi quân sự quyết định tại Điện Biên Phủ đã xoay chuyển cục diện, buộc Pháp ký Hiệp định Giơ-ne-vơ công nhận độc lập, chủ quyền của Việt Nam',
          'Hiệp định Giơ-ne-vơ được ký trước rồi quân ta mới mở chiến dịch Điện Biên Phủ',
          'Hai sự kiện diễn ra độc lập, không tác động tới kết quả của nhau',
          'Điện Biên Phủ thất bại nên ta phải ký Hiệp định Giơ-ne-vơ nhượng bộ toàn bộ miền Bắc',
        ],
        correctIndex: 0,
        explanation:
          'Chiến thắng Điện Biên Phủ giáng đòn quyết định vào ý chí xâm lược của Pháp và can thiệp Mỹ, tạo thế mạnh trên bàn đàm phán Giơ-ne-vơ.',
        sourceQuote: 'Điện Biên Phủ (7/5/1954) dẫn tới Hiệp định Giơ-ne-vơ (21/7/1954).',
      },
      // Branch 3: Chống Mỹ
      {
        id: 'su-q7',
        branchId: 'su-b3',
        difficulty: 1,
        question:
          'Phong trào nào trong những năm 1959–1960 đã chuyển cách mạng miền Nam từ thế giữ gìn lực lượng sang thế tiến công?',
        options: [
          'Phong trào Đồng khởi (tiêu biểu ở Bến Tre)',
          'Phong trào "Phá ấp chiến lược"',
          'Cuộc Tổng tiến công Tết Mậu Thân',
          'Phong trào "Ba sẵn sàng"',
        ],
        correctIndex: 0,
        explanation:
          'Phong trào Đồng khởi (1959–1960) làm lung lay tận gốc chính quyền Ngô Đình Diệm và dẫn đến sự ra đời của Mặt trận Dân tộc Giải phóng miền Nam Việt Nam.',
        sourceQuote: 'Phong trào Đồng khởi (1959–1960) chuyển cách mạng miền Nam sang thế tiến công.',
      },
      {
        id: 'su-q8',
        branchId: 'su-b3',
        difficulty: 2,
        question:
          'Thắng lợi quân sự nào cuối năm 1972 đã buộc Mỹ phải quay lại bàn đàm phán và ký Hiệp định Pa-ri (1/1973)?',
        options: [
          'Chiến thắng "Điện Biên Phủ trên không" (12 ngày đêm cuối 1972)',
          'Chiến thắng Ấp Bắc (1963)',
          'Chiến thắng Vạn Tường (1965)',
          'Chiến dịch Tây Nguyên (3/1975)',
        ],
        correctIndex: 0,
        explanation:
          'Quân dân miền Bắc đánh bại cuộc tập kích đường không chiến lược bằng B-52 của Mỹ trong 12 ngày đêm tháng 12/1972 ("Điện Biên Phủ trên không").',
        sourceQuote: 'Điện Biên Phủ trên không 1972 -> Hiệp định Pa-ri 1973.',
      },
      {
        id: 'su-q9',
        branchId: 'su-b3',
        difficulty: 3,
        question:
          'Điểm chung lớn nhất về nghệ thuật chỉ đạo chiến tranh giữa Cách mạng tháng Tám 1945 và Đại thắng mùa Xuân 1975 là gì?',
        options: [
          'Nhạy bén nắm bắt và tận dụng thời cơ chiến lược, tập trung lực lượng đánh nhanh, thắng gọn vào đầu não đối phương',
          'Chỉ sử dụng đấu tranh ngoại giao mà không cần đấu tranh vũ trang',
          'Phụ thuộc hoàn toàn vào lực lượng quân đội bên ngoài',
          'Chỉ tiến hành khởi nghĩa ở vùng rừng núi phía Bắc',
        ],
        correctIndex: 0,
        explanation:
          'Cả năm 1945 và mùa Xuân 1975, Đảng ta đều nhận định đúng thời cơ lịch sử chín muồi, kịp thời bổ sung quyết tâm chiến lược để giành thắng lợi trọn vẹn với tổn thất ít nhất.',
        sourceQuote: 'Đỉnh cao Chiến dịch Hồ Chí Minh (30/4/1975) giải phóng hoàn toàn miền Nam.',
      },
      // Branch 4: Đổi mới 1986
      {
        id: 'su-q10',
        branchId: 'su-b4',
        difficulty: 1,
        question:
          'Đường lối Đổi mới đất nước được Đảng Cộng sản Việt Nam chính thức đề ra tại Đại hội nào?',
        options: [
          'Đại hội đại biểu toàn quốc lần thứ VI (12/1986)',
          'Đại hội lần thứ IV (12/1976)',
          'Đại hội lần thứ V (3/1982)',
          'Đại hội lần thứ VII (6/1991)',
        ],
        correctIndex: 0,
        explanation:
          'Đại hội VI tháng 12/1986 mở đầu công cuộc Đổi mới toàn diện đất nước.',
        sourceQuote: 'Đại hội VI của Đảng (12/1986) khởi xướng đường lối Đổi mới.',
      },
      {
        id: 'su-q11',
        branchId: 'su-b4',
        difficulty: 2,
        question:
          'Trong đường lối Đổi mới năm 1986, lĩnh vực nào được Đảng xác định là trọng tâm hàng đầu?',
        options: [
          'Đổi mới về kinh tế (xóa bỏ bao cấp, phát triển kinh tế hàng hóa nhiều thành phần)',
          'Đổi mới về quân sự và quốc phòng',
          'Thay đổi hoàn toàn hệ thống chính trị đa nguyên',
          'Chỉ tập trung phát triển công nghiệp nặng quy mô lớn',
        ],
        correctIndex: 0,
        explanation:
          'Đảng chủ trương đổi mới toàn diện nhưng lấy đổi mới kinh tế làm trọng tâm, đồng thời từng bước đổi mới tổ chức và phương thức hoạt động của hệ thống chính trị.',
        sourceQuote: 'Trọng tâm là đổi mới kinh tế, xóa bỏ cơ chế bao cấp.',
      },
      {
        id: 'su-q12',
        branchId: 'su-b4',
        difficulty: 3,
        question:
          'Bài học kinh nghiệm cốt lõi từ thực tiễn hơn 35 năm Đổi mới giúp Việt Nam chuyển từ nước thiếu ăn thành quốc gia xuất khẩu nông sản hàng đầu là:',
        options: [
          'Giải phóng sức sản xuất, gắn đổi mới cơ chế quản lý (như Khoán 10) với phát huy nội lực và mở cửa hội nhập kinh tế quốc tế',
          'Quay trở lại cơ chế phân phối tem phiếu tập trung bao cấp',
          'Đóng cửa nền kinh tế, hạn chế hợp tác thương mại với các nước khác',
          'Xóa bỏ hoàn toàn vai trò kinh tế hộ gia đình và kinh tế tư nhân',
        ],
        correctIndex: 0,
        explanation:
          'Việc trao quyền tự chủ cho người lao động, phát triển kinh tế nhiều thành phần và chủ động hội nhập (ASEAN, WTO) đã khơi thông mạnh mẽ nguồn lực phát triển.',
        sourceQuote: 'Chuyển sang nền kinh tế hàng hóa nhiều thành phần và mở rộng hội nhập quốc tế.',
      },
    ],
    adaptiveLogs: [
      {
        id: 'log-init-su',
        timestamp: nowIso,
        branchId: 'su-b1',
        branchName: 'Cách mạng tháng Tám năm 1945',
        type: 'exam_compressed',
        message:
          'Ngày thi Lịch sử 9 chỉ còn 6 ngày: chu kì ôn 7 ngày của nhánh Cách mạng tháng Tám đã được nén xuống còn 5 ngày để kịp ôn trước khi thi.',
      },
    ],
  };

  return [toan9, khtn9, su9];
}
