import { Skill } from '../../generated/prisma/enums.js';
import type { AbilityItemView, AbilityStats } from '../progress/ability-stats.types.js';
import type { AnalysisContent, AnalysisWeaknessNote } from './analysis.js';

// Lời khuyên soạn sẵn theo quy tắc (SPRINT-60 phần 2): dùng khi AI lỗi hoặc hết lượt, và làm kết quả
// mẫu khi chưa có GEMINI_API_KEY. Cấu trúc giống kết quả AI để giao diện hiển thị một kiểu

export const SKILL_LABELS: Record<Skill, string> = {
  [Skill.LISTENING]: 'Listening',
  [Skill.READING]: 'Reading',
  [Skill.SPEAKING]: 'Speaking',
  [Skill.WRITING]: 'Writing',
};

const PRACTICE_AGAIN = 'Làm lại các câu sai của mục này và đọc kỹ phần giải thích từng câu.';

/** Mẹo theo kỹ năng – Part (đúng 2 mẹo; thêm một hành động chung thành 3 việc) */
const PART_TIPS: Record<string, [string, string]> = {
  'LISTENING-1': [
    'Trước khi nghe, tự gọi tên người, vật và hành động trong ảnh.',
    'Cảnh giác bẫy từ đồng âm và phương án có vật trong ảnh nhưng sai hành động.',
  ],
  'LISTENING-2': [
    'Nghe kỹ từ để hỏi ở đầu câu (Who, When, Where, Why, How) để loại phương án lạc đề.',
    'Loại phương án lặp lại âm giống câu hỏi; làm quen với kiểu trả lời gián tiếp.',
  ],
  'LISTENING-3': [
    'Đọc trước câu hỏi và phương án trong lúc nghe hướng dẫn để biết cần nghe gì.',
    'Chú ý cách diễn đạt khác nhau (paraphrase) giữa bài nghe và phương án.',
  ],
  'LISTENING-4': [
    'Xác định loại bài nói (thông báo, quảng cáo, tin nhắn) để đoán trước nội dung.',
    'Ghi nhanh số liệu, thời gian, địa điểm trong lúc nghe.',
  ],
  'READING-5': [
    'Ôn lại điểm ngữ pháp, từ vựng trọng tâm của chủ đề theo từng điểm nhỏ.',
    'Đọc cả câu trước khi chọn và luyện tốc độ khoảng 20–30 giây mỗi câu.',
  ],
  'READING-6': [
    'Đọc cả đoạn để nắm mạch ý trước khi điền vào chỗ trống.',
    'Câu chèn và từ nối phải khớp ý với câu trước và câu sau.',
  ],
  'READING-7': [
    'Đọc câu hỏi trước rồi tìm thông tin cần thiết trong đoạn (scanning).',
    'Luyện đoạn kép, đoạn ba có bấm giờ để đủ thời gian cho Part 7.',
  ],
  'SPEAKING-1': [
    'Đọc to một đoạn văn mỗi ngày, ghi âm rồi nghe lại để sửa phát âm.',
    'Ngắt nghỉ đúng dấu câu và nhấn vào từ khóa.',
  ],
  'SPEAKING-2': [
    'Mô tả theo trình tự: tổng quan, người hoặc vật chính, rồi đến chi tiết.',
    'Dùng thì hiện tại tiếp diễn và các từ chỉ vị trí (in front of, next to…).',
  ],
  'SPEAKING-3': [
    'Trả lời thẳng vào ý chính rồi thêm 1–2 câu chi tiết.',
    'Luyện các chủ đề quen thuộc (sở thích, mua sắm, du lịch) để phản xạ nhanh hơn.',
  ],
  'SPEAKING-4': [
    'Trong thời gian chuẩn bị, đọc nhanh bảng thông tin và để ý ngày, giờ, giá.',
    'Trả lời đúng thông tin được hỏi, nhắc lại ý chính của câu hỏi.',
  ],
  'SPEAKING-5': [
    'Nói theo khung: nêu quan điểm, hai lý do, ví dụ, kết luận.',
    'Tập nói đủ 60 giây và tránh dừng lâu giữa chừng.',
  ],
  'WRITING-1': [
    'Dùng đủ hai từ cho sẵn trong một câu đúng ngữ pháp và khớp với tranh.',
    'Kiểm tra chia động từ, mạo từ, số nhiều trước khi nộp.',
  ],
  'WRITING-2': [
    'Trả lời đủ mọi yêu cầu của email (câu hỏi, đề xuất, thông tin cần đưa ra).',
    'Viết theo bố cục email: lời chào, từng ý trong một đoạn, lời kết.',
  ],
  'WRITING-3': [
    'Lập dàn ý trước: mở bài nêu quan điểm, 2–3 đoạn thân bài có ví dụ, kết luận.',
    'Tập viết đủ khoảng 300 từ trong 30 phút.',
  ],
};

/** Mẹo theo tiêu chí chấm Speaking/Writing */
const CRITERION_TIPS: Record<string, [string, string]> = {
  pronunciation: [
    'Nghe và nói nhại theo bài mẫu (shadowing), ghi âm lại để so sánh.',
    'Luyện âm cuối và các âm dễ nhầm (th, s/sh, nguyên âm dài và ngắn).',
  ],
  intonation: [
    'Nhấn trọng âm vào từ mang nghĩa, lên giọng cuối câu hỏi Yes/No.',
    'Shadowing theo từng đoạn ngắn để bắt ngữ điệu tự nhiên.',
  ],
  fluency: [
    'Tập nói có bấm giờ, dùng từ nối để giữ mạch thay vì dừng lâu.',
    'Chuẩn bị sẵn vài cụm mở đầu cho từng dạng câu.',
  ],
  grammar: [
    'Ôn các lỗi hay gặp: chia thì, hòa hợp chủ ngữ – động từ, mạo từ.',
    'Xem lại các câu AI đã sửa trong bài và tự viết lại cho đúng.',
  ],
  vocabulary: [
    'Học từ theo chủ đề TOEIC, mỗi từ kèm một câu ví dụ.',
    'Thay các từ lặp lại bằng từ đồng nghĩa phù hợp.',
  ],
  coherence: [
    'Dùng từ nối (First, In addition, However, Therefore) để liên kết các ý.',
    'Mỗi đoạn một ý chính, mở đầu bằng câu chủ đề.',
  ],
  task: [
    'Đọc kỹ đề và gạch chân từng việc phải làm.',
    'Trước khi nộp, kiểm tra đã đáp ứng đủ mọi yêu cầu của đề.',
  ],
};

const GENERIC_TIPS: [string, string] = [
  'Luyện thêm câu thuộc mục này, mỗi lần một bộ ngắn.',
  'Ghi lại lỗi hay mắc để ôn lại trước mỗi lần làm bài.',
];

/** 8,5% (dấu phẩy thập phân kiểu Việt Nam) */
export function formatPercent(value: number | null): string {
  return value === null ? '—' : `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;
}

function trendPhrase(item: AbilityItemView): string {
  const { direction, recent, previous } = item.trend;
  if (direction === 'DECLINING') {
    return ` Kết quả đang giảm: 30 ngày gần đây ${formatPercent(recent)}, trước đó ${formatPercent(previous)}.`;
  }
  if (direction === 'IMPROVING') {
    return ` Kết quả đang tăng (${formatPercent(previous)} lên ${formatPercent(recent)}), hãy giữ nhịp luyện tập.`;
  }
  return '';
}

function tipsOf(item: AbilityItemView): [string, string] {
  if (item.kind === 'CRITERION') return CRITERION_TIPS[item.criterion ?? ''] ?? GENERIC_TIPS;
  const part = item.part ?? item.parts[0];
  return PART_TIPS[`${item.skill}-${part}`] ?? GENERIC_TIPS;
}

function explanationOf(item: AbilityItemView): string {
  const skill = SKILL_LABELS[item.skill];
  const severity = item.severity === 'SEVERE' ? ' Đây là điểm yếu nặng, nên ưu tiên trước.' : '';
  if (item.kind === 'TOPIC') {
    return (
      `Chủ đề "${item.name}" (${skill}, Part ${item.parts.join(', ')}) chỉ đúng ` +
      `${formatPercent(item.rate)} trên ${item.samples} lượt câu, dưới mức ${item.threshold}%.` +
      severity +
      trendPhrase(item)
    );
  }
  if (item.kind === 'OPEN_PART') {
    return (
      `Dạng câu ${skill} Part ${item.part} (${item.name}) đạt ${formatPercent(item.rate)} điểm ` +
      `trên ${item.samples} câu đã chấm, dưới mức ${item.threshold}%.` +
      severity +
      trendPhrase(item)
    );
  }
  return (
    `Tiêu chí "${item.name}" của ${skill} đạt ${formatPercent(item.rate)} (trung bình ` +
    `${((item.rate / 100) * 5).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}/5) trên ` +
    `${item.samples} câu, dưới mức ${item.threshold}%.` +
    severity +
    trendPhrase(item)
  );
}

/** Chỉ phần định danh của điểm yếu (con số nằm trong ảnh chụp số liệu) */
export function weaknessRef(
  item: AbilityItemView,
): Pick<
  AnalysisWeaknessNote,
  'kind' | 'skill' | 'part' | 'parts' | 'topicId' | 'criterion' | 'name'
> {
  return {
    kind: item.kind,
    skill: item.skill,
    part: item.part,
    parts: item.parts,
    topicId: item.topicId,
    criterion: item.criterion,
    name: item.name,
  };
}

function summaryOf(stats: AbilityStats): string {
  const parts = stats.skills
    .filter((skill) => skill.dataStatus !== 'NONE' && skill.rate !== null)
    .map((skill) => {
      const label = SKILL_LABELS[skill.skill];
      const kind =
        skill.skill === Skill.LISTENING || skill.skill === Skill.READING ? 'đúng' : 'đạt';
      const trend =
        skill.trend.direction === 'IMPROVING'
          ? ', đang tăng'
          : skill.trend.direction === 'DECLINING'
            ? ', đang giảm'
            : '';
      return `${label} ${kind} ${formatPercent(skill.rate)}${trend}`;
    });
  const sentences = [`Trong ${stats.thresholds.windowDays} ngày gần nhất: ${parts.join('; ')}.`];
  const [first] = stats.weaknesses;
  sentences.push(
    first
      ? `Cần ưu tiên cải thiện "${first.name}" (${SKILL_LABELS[first.skill]}) trước tiên.`
      : 'Chưa có mục nào dưới ngưỡng yếu, hãy tiếp tục luyện đều để giữ phong độ.',
  );
  return sentences.join(' ');
}

function notesOf(stats: AbilityStats): string[] {
  const notes = stats.skills
    .filter((skill) => skill.highSkip)
    .map((skill) => {
      const label = SKILL_LABELS[skill.skill];
      const open = skill.skill === Skill.SPEAKING || skill.skill === Skill.WRITING;
      return (
        `Bạn bỏ trống ${formatPercent(skill.skipRate)} câu ${label} (${skill.skipped}/${skill.samples}). ` +
        (open
          ? 'Hãy cố gắng trả lời mọi câu, kể cả khi chưa chắc, vì câu bỏ trống bị 0 điểm.'
          : 'Có thể do chưa làm hết bài: hãy luyện làm đủ đề trong thời gian quy định và chọn đáp án thay vì bỏ trống.')
      );
    });
  for (const gap of stats.foundationGaps) {
    notes.push(
      `Câu mức Dễ của ${SKILL_LABELS[gap.skill]} chỉ đúng ${formatPercent(gap.accuracy)}: ` +
        'nên ôn lại kiến thức nền (từ vựng, ngữ pháp cơ bản) trước khi luyện câu khó.',
    );
  }
  return notes.slice(0, 3);
}

/** Lời khuyên theo quy tắc từ số liệu năng lực */
export function ruleAdvice(stats: AbilityStats): AnalysisContent {
  return {
    summary: summaryOf(stats),
    weaknesses: stats.weaknesses.map((item) => ({
      ...weaknessRef(item),
      explanation: explanationOf(item),
      actions: [...tipsOf(item), PRACTICE_AGAIN],
    })),
    strengths: stats.strengths.length
      ? `Bạn đang làm tốt: ${stats.strengths.map((item) => `"${item.name}" (${formatPercent(item.rate)})`).join(', ')}.`
      : '',
    notes: notesOf(stats),
  };
}
