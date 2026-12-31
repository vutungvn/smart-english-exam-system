import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../redis/redis.service.js';

const KEY = 'ai:explanation-cache';
// Ngày theo giờ Việt Nam, dạng yyyy-MM-dd, cùng cách chia ngày với thống kê AI của admin
const VIETNAM_DATE = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });

export interface AiCacheCounts {
  /** Lượt xem lấy lời giải thích có sẵn, không gọi AI */
  hits: number;
  /** Lượt xem phải gọi AI (thành công) */
  misses: number;
}

/**
 * Đếm lượt xem giải thích đáp án lấy từ cache và phải gọi AI. Lượt lấy từ cache không có trong
 * ai_usage_logs nên đếm riêng: một hash Redis, mỗi ngày hai trường "<ngày>:hits", "<ngày>:misses"
 */
@Injectable()
export class AiCacheStatsService {
  private readonly logger = new Logger(AiCacheStatsService.name);

  constructor(private readonly redis: RedisService) {}

  async record(kind: keyof AiCacheCounts, at = new Date()): Promise<void> {
    try {
      await this.redis.hincrby(KEY, `${VIETNAM_DATE.format(at)}:${kind}`, 1);
    } catch (error) {
      // Chỉ là số liệu thống kê, lỗi thì học viên vẫn phải xem được lời giải thích
      this.logger.warn(`Không đếm được lượt dùng cache: ${(error as Error).message}`);
    }
  }

  /** Tổng trong kỳ, from và to dạng yyyy-MM-dd, tính cả hai ngày */
  async counts(from: string, to: string): Promise<AiCacheCounts> {
    const counts: AiCacheCounts = { hits: 0, misses: 0 };
    for (const [field, value] of Object.entries(await this.redis.hgetall(KEY))) {
      const [day, kind] = field.split(':') as [string, keyof AiCacheCounts];
      if (day >= from && day <= to) counts[kind] += Number(value);
    }
    return counts;
  }
}
