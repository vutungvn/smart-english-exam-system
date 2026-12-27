import { Calculator, Mic, type LucideIcon } from 'lucide-react';
import type { ScoringSettingsDto, SettingGroup } from '@/api/generated';
import { msg, t, type Msg } from '@/i18n';
import { currentLocale } from '@/i18n/format';

export interface SettingTab {
  /** Hạn mức AI không có tab ở đây: sửa ở trang Thống kê AI */
  value: Exclude<SettingGroup, 'ai'>;
  label: Msg;
  icon: LucideIcon;
}

export const SETTING_TABS: SettingTab[] = [
  { value: 'scoring', label: msg('Quy đổi điểm'), icon: Calculator },
  { value: 'recording', label: msg('Ghi âm Speaking'), icon: Mic },
];

export type ScoringSkill = keyof ScoringSettingsDto;

export interface ScoringSkillMeta {
  value: ScoringSkill;
  label: string;
  /** Ý nghĩa cột mốc: LR đếm số câu đúng, SW theo tỉ lệ điểm thô */
  rawLabel: Msg;
  color: string;
}

export const SCORING_SKILLS: ScoringSkillMeta[] = [
  {
    value: 'listening',
    label: 'Listening',
    rawLabel: msg('Số câu đúng'),
    color: 'var(--skill-listening)',
  },
  {
    value: 'reading',
    label: 'Reading',
    rawLabel: msg('Số câu đúng'),
    color: 'var(--skill-reading)',
  },
  {
    value: 'speaking',
    label: 'Speaking',
    rawLabel: msg('% điểm thô'),
    color: 'var(--skill-speaking)',
  },
  {
    value: 'writing',
    label: 'Writing',
    rawLabel: msg('% điểm thô'),
    color: 'var(--skill-writing)',
  },
];

export const rangeHint = ({ min, max }: { min: number; max: number }) =>
  t('Từ {{min}} đến {{max}}', {
    min: min.toLocaleString(currentLocale()),
    max: max.toLocaleString(currentLocale()),
  });

/** Câu lỗi khi số nằm ngoài khoảng. Để tiếng Việt, FieldError dịch lúc hiển thị */
export const rangeMessage = ({ min, max }: { min: number; max: number }) =>
  `Từ ${min.toLocaleString('vi-VN')} đến ${max.toLocaleString('vi-VN')}`;
