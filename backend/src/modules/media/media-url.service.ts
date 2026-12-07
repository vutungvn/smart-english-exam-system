import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Env } from '../../config/env.schema.js';
import {
  QUESTION_MEDIA_KEY_PREFIX,
  QUESTION_MEDIA_URL_PREFIX,
  RECORDING_KEY_PREFIX,
  RECORDING_URL_PREFIX,
  TEACHER_CREDENTIAL_KEY_PREFIX,
  TEACHER_CREDENTIAL_URL_PREFIX,
} from './media.constants.js';

// URL còn hạn ít nhất 4 giờ: đủ cho một bài thi LR 120 phút kể cả khi tải trang từ đầu giờ
const URL_TTL_SECONDS = 4 * 60 * 60;
// Làm tròn hạn lên đầu giờ kế tiếp: trong cùng một giờ URL không đổi nên trình duyệt dùng lại cache
const ROUND_SECONDS = 60 * 60;
// Tệp minh chứng (giấy tờ cá nhân): hạn ngắn 30–35 phút, xem lâu hơn thì tải lại trang hồ sơ
const CREDENTIAL_TTL_SECONDS = 30 * 60;
const CREDENTIAL_ROUND_SECONDS = 5 * 60;

export interface MediaKeys {
  audioKey: string | null;
  imageKey: string | null;
}

export interface MediaUrls {
  audioUrl: string | null;
  imageUrl: string | null;
}

/**
 * URL có chữ ký cho audio, ảnh câu hỏi. Bucket riêng tư và <audio>/<img> không gửi được header
 * Bearer, nên kiểm tra quyền diễn ra lúc PHÁT URL: chỉ API đã kiểm tra quyền xem câu hỏi/đề mới
 * trả URL; route /media/questions chỉ kiểm tra chữ ký và hạn dùng.
 */
@Injectable()
export class MediaUrlService {
  private readonly key: Buffer;

  constructor(config: ConfigService<Env, true>) {
    // Khóa ký riêng, dẫn xuất từ secret JWT: không cần thêm biến môi trường,
    // và chữ ký URL không dùng lại được làm chữ ký JWT
    this.key = createHmac('sha256', config.get('JWT_ACCESS_SECRET', { infer: true }))
      .update('media-url-v1')
      .digest();
  }

  /** null khi câu chưa có tệp, hoặc key không phải tệp câu hỏi */
  questionMediaUrl(key: string | null, now = Date.now()): string | null {
    if (!key?.startsWith(QUESTION_MEDIA_KEY_PREFIX)) return null;
    const file = key.slice(QUESTION_MEDIA_KEY_PREFIX.length);
    const exp = this.expiry(now);
    // Chữ ký tính trên tên tệp trong kho (<uuid>.<đuôi>); trên URL đổi dấu chấm để đường dẫn không có đuôi tệp
    const segment = file.replace('.', '_');
    return `${QUESTION_MEDIA_URL_PREFIX}${segment}?exp=${exp}&sig=${this.sign(file, exp)}`;
  }

  /**
   * Bài nói của học viên. Chỉ API bài làm, xem lại bài của chính học viên đó gọi hàm này. Chữ ký
   * tính trên cả key (có recordings/) nên URL ký của tệp câu hỏi không dùng được để tải bài nói
   */
  recordingUrl(key: string | null, now = Date.now()): string | null {
    if (!key?.startsWith(RECORDING_KEY_PREFIX)) return null;
    const exp = this.expiry(now);
    const segment = key.slice(RECORDING_KEY_PREFIX.length).replace('.', '_');
    return `${RECORDING_URL_PREFIX}${segment}?exp=${exp}&sig=${this.sign(key, exp)}`;
  }

  /**
   * Tệp minh chứng của hồ sơ giáo viên. Chỉ API hồ sơ của chính giáo viên đó (và admin khi duyệt)
   * gọi hàm này. Chữ ký tính trên cả key nên URL ký của loại tệp khác không dùng được ở đây
   */
  credentialUrl(key: string, now = Date.now()): string | null {
    if (!key.startsWith(TEACHER_CREDENTIAL_KEY_PREFIX)) return null;
    const exp = this.expiry(now, CREDENTIAL_TTL_SECONDS, CREDENTIAL_ROUND_SECONDS);
    const segment = key.slice(TEACHER_CREDENTIAL_KEY_PREFIX.length).replace('.', '_');
    return `${TEACHER_CREDENTIAL_URL_PREFIX}${segment}?exp=${exp}&sig=${this.sign(key, exp)}`;
  }

  /** Thêm audioUrl, imageUrl cạnh audioKey, imageKey */
  withUrls<T extends MediaKeys>(item: T): T & MediaUrls {
    return {
      ...item,
      audioUrl: this.questionMediaUrl(item.audioKey),
      imageUrl: this.questionMediaUrl(item.imageKey),
    };
  }

  verify(file: string, exp: unknown, sig: unknown, now = Date.now()): boolean {
    if (typeof exp !== 'string' || typeof sig !== 'string' || !/^\d{1,12}$/.test(exp)) return false;
    if (Number(exp) * 1000 < now) return false;

    const expected = Buffer.from(this.sign(file, exp));
    const actual = Buffer.from(sig);
    // So sánh thời gian hằng: không lộ chữ ký đúng qua thời gian phản hồi
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  private expiry(now: number, ttl = URL_TTL_SECONDS, round = ROUND_SECONDS): string {
    return (Math.ceil(now / 1000 / round) * round + ttl).toString();
  }

  private sign(file: string, exp: string): string {
    return createHmac('sha256', this.key).update(`${file}:${exp}`).digest('base64url');
  }
}
