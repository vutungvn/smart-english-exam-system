import { BookOpen, Headphones, Mic, PenLine, type LucideIcon } from 'lucide-react';
import type { Difficulty, QuestionStatus, QuestionType, Skill } from '@/api/generated';
import type { MediaKind } from '@/lib/media-file';
import { msg, t, type Msg } from '@/i18n';

/**
 * Bản sao danh mục TOEIC_PARTS của backend (backend/src/modules/questions/toeic-parts.ts).
 * FE dùng để đổi form theo Part và báo lỗi ngay khi nhập; backend vẫn kiểm tra lại khi lưu.
 * Sửa bên nào thì sửa cả bên kia.
 */
export interface PartRule {
  skill: Skill;
  part: number;
  name: string;
  type: QuestionType;
  optionCount?: number;
  group: 'required' | 'none';
  groupContent?: 'passage' | 'transcript';
  /** Chỉ để hiển thị: tài nguyên câu cần (gắn khi nhập .zip) */
  media: 'none' | 'audio' | 'image' | 'audio+image';
  /** Gợi ý thời gian mặc định cho Speaking (giây), theo Ke_hoach_trien_khai Mục 7.3 */
  defaultSeconds?: { prep: number; response: number };
}

export const PART_RULES: readonly PartRule[] = [
  {
    skill: 'LISTENING',
    part: 1,
    name: 'Photographs',
    type: 'SINGLE_CHOICE',
    optionCount: 4,
    group: 'none',
    media: 'audio+image',
  },
  {
    skill: 'LISTENING',
    part: 2,
    name: 'Question-Response',
    type: 'SINGLE_CHOICE',
    optionCount: 3,
    group: 'none',
    media: 'audio',
  },
  {
    skill: 'LISTENING',
    part: 3,
    name: 'Conversations',
    type: 'SINGLE_CHOICE',
    optionCount: 4,
    group: 'required',
    groupContent: 'transcript',
    media: 'audio',
  },
  {
    skill: 'LISTENING',
    part: 4,
    name: 'Talks',
    type: 'SINGLE_CHOICE',
    optionCount: 4,
    group: 'required',
    groupContent: 'transcript',
    media: 'audio',
  },
  {
    skill: 'READING',
    part: 5,
    name: 'Incomplete Sentences',
    type: 'SINGLE_CHOICE',
    optionCount: 4,
    group: 'none',
    media: 'none',
  },
  {
    skill: 'READING',
    part: 6,
    name: 'Text Completion',
    type: 'SINGLE_CHOICE',
    optionCount: 4,
    group: 'required',
    groupContent: 'passage',
    media: 'none',
  },
  {
    skill: 'READING',
    part: 7,
    name: 'Reading Comprehension',
    type: 'SINGLE_CHOICE',
    optionCount: 4,
    group: 'required',
    groupContent: 'passage',
    media: 'none',
  },
  {
    skill: 'SPEAKING',
    part: 1,
    name: 'Read a text aloud',
    type: 'SPOKEN_RESPONSE',
    group: 'none',
    media: 'none',
    defaultSeconds: { prep: 45, response: 45 },
  },
  {
    skill: 'SPEAKING',
    part: 2,
    name: 'Describe a picture',
    type: 'SPOKEN_RESPONSE',
    group: 'none',
    media: 'image',
    defaultSeconds: { prep: 45, response: 30 },
  },
  {
    skill: 'SPEAKING',
    part: 3,
    name: 'Respond to questions',
    type: 'SPOKEN_RESPONSE',
    group: 'none',
    media: 'audio',
    defaultSeconds: { prep: 3, response: 15 },
  },
  {
    skill: 'SPEAKING',
    part: 4,
    name: 'Respond using information provided',
    type: 'SPOKEN_RESPONSE',
    group: 'required',
    groupContent: 'passage',
    media: 'audio',
    defaultSeconds: { prep: 3, response: 15 },
  },
  {
    skill: 'SPEAKING',
    part: 5,
    name: 'Express an opinion',
    type: 'SPOKEN_RESPONSE',
    group: 'none',
    media: 'none',
    defaultSeconds: { prep: 45, response: 60 },
  },
  {
    skill: 'WRITING',
    part: 1,
    name: 'Write a sentence based on a picture',
    type: 'WRITTEN_RESPONSE',
    group: 'none',
    media: 'image',
  },
  {
    skill: 'WRITING',
    part: 2,
    name: 'Respond to a written request',
    type: 'WRITTEN_RESPONSE',
    group: 'none',
    media: 'none',
  },
  {
    skill: 'WRITING',
    part: 3,
    name: 'Write an opinion essay',
    type: 'WRITTEN_RESPONSE',
    group: 'none',
    media: 'none',
  },
];

export function findPartRule(skill: Skill, part: number): PartRule | undefined {
  return PART_RULES.find((rule) => rule.skill === skill && rule.part === part);
}

export function partsOfSkill(skill: Skill): PartRule[] {
  return PART_RULES.filter((rule) => rule.skill === skill);
}

export const SKILLS: readonly Skill[] = ['LISTENING', 'READING', 'SPEAKING', 'WRITING'];

/** Part dùng nhóm câu: L3, L4, R6, R7, S4 */
export const GROUP_PART_RULES = PART_RULES.filter((rule) => rule.group === 'required');
/** Writing không có Part nhóm */
export const GROUP_SKILLS: readonly Skill[] = ['LISTENING', 'READING', 'SPEAKING'];

export function groupPartsOfSkill(skill: Skill): PartRule[] {
  return GROUP_PART_RULES.filter((rule) => rule.skill === skill);
}

/** Số câu mỗi nhóm theo định dạng TOEIC (chỉ để gợi ý, backend không chặn) */
const GROUP_SIZES: Record<string, { min: number; max: number }> = {
  'LISTENING-3': { min: 3, max: 3 },
  'LISTENING-4': { min: 3, max: 3 },
  'READING-6': { min: 4, max: 4 },
  'READING-7': { min: 2, max: 5 },
  'SPEAKING-4': { min: 3, max: 3 },
};

export function groupSize(skill: Skill, part: number): { min: number; max: number } | undefined {
  return GROUP_SIZES[`${skill}-${part}`];
}

/** "3 câu" hoặc "2–5 câu" */
export function groupSizeLabel(size: { min: number; max: number }): string {
  return size.min === size.max
    ? t('{{min}} câu', { min: size.min })
    : t('{{min}}–{{max}} câu', { min: size.min, max: size.max });
}

interface SkillMeta {
  label: string;
  subtitle: Msg;
  icon: LucideIcon;
  /** Pill nhỏ: nền nhạt + chữ đậm theo màu kỹ năng */
  pill: string;
  /** Chấm màu, ô icon */
  dot: string;
  tile: string;
}

export const SKILL_META: Record<Skill, SkillMeta> = {
  LISTENING: {
    label: 'Listening',
    subtitle: msg('Nghe hiểu'),
    icon: Headphones,
    pill: 'bg-skill-listening-soft text-skill-listening-ink',
    dot: 'bg-skill-listening',
    tile: 'bg-skill-listening-soft text-skill-listening-ink',
  },
  READING: {
    label: 'Reading',
    subtitle: msg('Đọc hiểu'),
    icon: BookOpen,
    pill: 'bg-skill-reading-soft text-skill-reading-ink',
    dot: 'bg-skill-reading',
    tile: 'bg-skill-reading-soft text-skill-reading-ink',
  },
  SPEAKING: {
    label: 'Speaking',
    subtitle: msg('Nói'),
    icon: Mic,
    pill: 'bg-skill-speaking-soft text-skill-speaking-ink',
    dot: 'bg-skill-speaking',
    tile: 'bg-skill-speaking-soft text-skill-speaking-ink',
  },
  WRITING: {
    label: 'Writing',
    subtitle: msg('Viết'),
    icon: PenLine,
    pill: 'bg-skill-writing-soft text-skill-writing-ink',
    dot: 'bg-skill-writing',
    tile: 'bg-skill-writing-soft text-skill-writing-ink',
  },
};

export const DIFFICULTY_META: Record<Difficulty, { label: Msg; pill: string }> = {
  EASY: { label: msg('Dễ'), pill: 'bg-success-soft text-success' },
  MEDIUM: { label: msg('Trung bình'), pill: 'bg-warning-soft text-on-warning-soft' },
  HARD: { label: msg('Khó'), pill: 'bg-danger-soft text-on-danger-soft' },
};

export const STATUS_META: Record<QuestionStatus, { label: Msg; pill: string }> = {
  DRAFT: { label: msg('Nháp'), pill: 'bg-background text-muted-foreground' },
  ACTIVE: { label: msg('Đang dùng'), pill: 'bg-success-soft text-success' },
  INACTIVE: {
    label: msg('Ngừng dùng'),
    pill: 'bg-background text-muted-foreground line-through decoration-subtle/60',
  },
};

export const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

/** "Part 5 · Incomplete Sentences" */
export function partLabel(rule: Pick<PartRule, 'part' | 'name'>): string {
  return `Part ${rule.part} · ${rule.name}`;
}

/** Nội dung chính của nhóm để trích ngắn: lời thoại (Listening) hoặc đoạn văn */
export function groupText(group: { passage: string | null; transcript: string | null }): string {
  return (group.transcript ?? group.passage ?? '').trim();
}

/**
 * Câu hướng dẫn in thay câu hỏi Listening Part 2 ở màn làm bài và xem trước đề. Lời đề thi nên luôn
 * là tiếng Anh, không dịch theo ngôn ngữ giao diện
 */
export const LISTENING_PART_2_DIRECTION = 'Listen to the question and choose the best response.';

/**
 * Listening Part 1, 2 và Reading Part 6 trong đề thật không in câu hỏi bằng chữ, nhưng backend
 * bắt buộc có content: form điền sẵn một nhãn chuẩn (giáo viên vẫn sửa được).
 * Không dịch: đây là nội dung câu hỏi được lưu vào ngân hàng, không phải chữ của giao diện.
 * Part 6 ghi số chỗ trống theo thứ tự trong nhóm, khớp dấu [n] ___ trong đoạn văn của nhóm.
 */
export function defaultContent(
  skill: Skill | '',
  part: number,
  orderInGroup?: string,
): string | undefined {
  if (skill === 'LISTENING' && part === 1) return 'Nghe và chọn câu mô tả đúng nhất bức tranh.';
  if (skill === 'LISTENING' && part === 2) return 'Nghe câu hỏi và chọn câu trả lời phù hợp nhất.';
  if (skill === 'READING' && part === 6) {
    const order = Number(orderInGroup);
    return Number.isInteger(order) && order > 0 ? `Chỗ trống [${order}]` : 'Chỗ trống';
  }
  return undefined;
}

/** Nội dung còn là nhãn mặc định (giáo viên chưa tự sửa): được phép thay theo Part/thứ tự mới */
export function isDefaultContent(content: string): boolean {
  const text = content.trim();
  return (
    text === defaultContent('LISTENING', 1) ||
    text === defaultContent('LISTENING', 2) ||
    /^Chỗ trống( \[\d+\])?$/.test(text)
  );
}

/**
 * Bản sao quy tắc audio/ảnh của backend (backend/src/modules/questions/question-media.ts):
 * loại tệp tải lên được cho một câu / một nhóm câu. Sửa bên nào thì sửa cả bên kia.
 */
const QUESTION_MEDIA: Record<string, MediaKind[]> = {
  'LISTENING-1': ['image', 'audio'],
  'LISTENING-2': ['audio'],
  'SPEAKING-2': ['image'],
  'SPEAKING-3': ['audio'],
  'SPEAKING-4': ['audio'],
  'WRITING-1': ['image'],
};
const GROUP_MEDIA: Record<string, MediaKind[]> = {
  'LISTENING-3': ['audio', 'image'],
  'LISTENING-4': ['audio', 'image'],
  'READING-6': ['image'],
  'READING-7': ['image'],
  'SPEAKING-4': ['image'],
};

export function questionMediaKinds(skill: Skill, part: number): MediaKind[] {
  return QUESTION_MEDIA[`${skill}-${part}`] ?? [];
}

export function groupMediaKinds(skill: Skill, part: number): MediaKind[] {
  return GROUP_MEDIA[`${skill}-${part}`] ?? [];
}

/** Ảnh của nhóm là tùy chọn (chỉ một số đoạn có biểu đồ); audio hội thoại L3, L4 thì nên có */
export function groupMediaOptional(kind: MediaKind): boolean {
  return kind === 'image';
}

/** Tên ô tệp của nhóm câu: dùng chung cho form nhóm và trang chi tiết nhóm */
export function groupMediaLabel(skill: Skill, part: number, kind: MediaKind): string {
  if (kind === 'audio') return part === 4 ? t('Âm thanh bài nói') : t('Âm thanh hội thoại');
  if (skill === 'SPEAKING') return t('Bảng thông tin');
  return skill === 'READING' ? t('Hình ảnh đoạn văn') : t('Hình ảnh, biểu đồ');
}
