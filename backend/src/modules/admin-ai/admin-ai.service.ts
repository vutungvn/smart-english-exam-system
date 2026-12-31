import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { AiFeature } from '../../generated/prisma/enums.js';
import { AiCacheStatsService } from '../../infra/ai/ai-cache-stats.service.js';
import { AiGateway } from '../../infra/ai/ai-gateway.service.js';
import { FAKE_MODEL } from '../../infra/ai/fake-ai.provider.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { RedisService } from '../../infra/redis/redis.service.js';
import { explanationBudget } from '../../infra/settings/settings.schema.js';
import { SystemSettingsService } from '../../infra/settings/system-settings.service.js';
import {
  bucketKeys,
  DASHBOARD_CACHE_PREFIX,
  DASHBOARD_CACHE_TTL_SECONDS,
  fillBuckets,
  resolveRange,
} from '../admin-dashboard/dashboard-range.js';
import type {
  BucketCount,
  DashboardGranularity,
  DashboardRange,
} from '../admin-dashboard/dashboard-range.js';
import type { DashboardTrendsQueryDto } from '../admin-dashboard/dto/dashboard-query.dto.js';
import { percentOf } from '../progress/progress-stats.js';
import type { AiTodayStats, AiUsageStats, AiUsageSummary } from './admin-ai.types.js';
import { countErrors, countModels } from './ai-usage-stats.js';

// Đơn vị date_trunc ghi thẳng vào SQL (đã qua whitelist ở DTO), như dashboard tổng quan
const TRUNC_UNIT: Record<DashboardGranularity, Prisma.Sql> = {
  day: Prisma.sql`'day'`,
  week: Prisma.sql`'week'`,
};

type SummaryRow = Omit<AiUsageSummary, 'successRate'>;

interface FeatureBucketCount extends BucketCount {
  feature: AiFeature;
}

/**
 * Thống kê AI cho admin (SPRINT-71). Số liệu theo kỳ đếm mỗi lần gọi model (kể cả thử lại, model
 * dự phòng) từ ai_usage_logs, ngày theo giờ Việt Nam, lưu Redis chung tiền tố với dashboard nên
 * nút Làm mới của dashboard xóa luôn. Khối "Hôm nay" đọc bộ đếm hạn mức (ngày giờ Thái Bình
 * Dương), luôn là số thực.
 * Đã có GEMINI_API_KEY thì bỏ các lượt của model "fake" (ghi lại từ lúc chạy chưa có key) khỏi mọi số
 * liệu theo kỳ; chưa có key thì giữ, vì đó là số liệu giả lập duy nhất
 */
@Injectable()
export class AdminAiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly ai: AiGateway,
    private readonly cacheStats: AiCacheStatsService,
    private readonly settings: SystemSettingsService,
  ) {}

  async usage(query: DashboardTrendsQueryDto): Promise<AiUsageStats> {
    const range = resolveRange(query, new Date());
    const unit = query.granularity;
    // Kèm chế độ AI: có/không có key cho số liệu khác nhau (có key thì bỏ lượt "fake")
    const mode = this.ai.usesFake ? 'fake' : 'real';
    // v4: có thêm explanationCache, không đọc lại bản lưu tạm thiếu phần này
    const key = `${DASHBOARD_CACHE_PREFIX}ai-usage:v4:${mode}:${range.from}:${range.to}:${unit}`;
    const hit = await this.redis.get(key);
    if (hit) return JSON.parse(hit) as AiUsageStats;

    const value = await this.computeUsage(range, unit);
    await this.redis.set(key, JSON.stringify(value), 'EX', DASHBOARD_CACHE_TTL_SECONDS);
    return value;
  }

  async today(): Promise<AiTodayStats> {
    const [ai, usage] = await Promise.all([this.settings.get('ai'), this.ai.today()]);
    const explanationCap = explanationBudget(ai);
    return {
      used: usage.used,
      budget: ai.dailyBudget,
      explanationUsed: usage.byFeature[AiFeature.EXPLANATION],
      explanationCap,
      analysisUsed: usage.byFeature[AiFeature.ANALYSIS],
      chatUsed: usage.byFeature[AiFeature.CHAT],
      swGradingUsed: usage.byFeature[AiFeature.SW_GRADING],
      swGradingReserved: ai.dailyBudget - explanationCap,
      embeddingUsed: usage.embedding.used,
      embeddingLimit: usage.embedding.limit,
      resetAt: usage.resetAt,
      simulated: this.ai.usesFake,
    };
  }

  private async computeUsage(
    range: DashboardRange,
    unit: DashboardGranularity,
  ): Promise<AiUsageStats> {
    const keepFake = this.ai.usesFake;
    const where: Prisma.AiUsageLogWhereInput = {
      createdAt: { gte: range.start, lt: range.endExclusive },
      ...(keepFake ? {} : { model: { not: FAKE_MODEL } }),
    };
    const rawWhere = Prisma.sql`created_at >= ${range.start} AND created_at < ${range.endExclusive}
      ${keepFake ? Prisma.empty : Prisma.sql`AND model <> ${FAKE_MODEL}`}`;
    const [summaryRows, bucketRows, modelRows, errorRows, cache] = await Promise.all([
      // ::float8 để Prisma trả number (SUM của int là bigint); độ trễ chỉ tính lượt thành công
      this.prisma.$queryRaw<SummaryRow[]>`
        SELECT COUNT(*)::int AS calls,
               COUNT(*) FILTER (WHERE status = 'SUCCESS')::int AS success,
               COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed,
               COUNT(*) FILTER (WHERE status = 'INVALID_OUTPUT')::int AS "invalidOutput",
               COALESCE(SUM(input_tokens), 0)::float8 AS "inputTokens",
               COALESCE(SUM(output_tokens), 0)::float8 AS "outputTokens",
               ROUND(AVG(latency_ms) FILTER (WHERE status = 'SUCCESS'))::int AS "avgLatencyMs",
               ROUND(percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms)
                 FILTER (WHERE status = 'SUCCESS'))::int AS "p95LatencyMs",
               COUNT(DISTINCT user_id)::int AS users
        FROM ai_usage_logs
        WHERE ${rawWhere}`,
      this.prisma.$queryRaw<FeatureBucketCount[]>`
        SELECT to_char(date_trunc(${TRUNC_UNIT[unit]}, created_at AT TIME ZONE 'Asia/Ho_Chi_Minh'), 'YYYY-MM-DD') AS bucket,
               feature,
               COUNT(*)::int AS count
        FROM ai_usage_logs
        WHERE ${rawWhere}
        GROUP BY 1, 2`,
      this.prisma.aiUsageLog.groupBy({
        by: ['model', 'status'],
        where,
        _count: { _all: true },
      }),
      this.prisma.aiUsageLog.groupBy({
        by: ['status', 'errorCode'],
        where,
        _count: { _all: true },
      }),
      this.cacheStats.counts(range.from, range.to),
    ]);

    const summary = summaryRows[0];
    const keys = bucketKeys(range.from, range.to, unit);
    const series = (feature: AiFeature) =>
      fillBuckets(
        keys,
        bucketRows.filter((row) => row.feature === feature),
      );
    const explanation = series(AiFeature.EXPLANATION);
    const swGrading = series(AiFeature.SW_GRADING);
    const analysis = series(AiFeature.ANALYSIS);
    const chat = series(AiFeature.CHAT);
    const embedding = series(AiFeature.EMBEDDING);

    return {
      range: { from: range.from, to: range.to },
      granularity: unit,
      generatedAt: new Date().toISOString(),
      simulated: keepFake,
      summary: { ...summary, successRate: percentOf(summary.success, summary.calls) },
      explanationCache: { ...cache, hitRate: percentOf(cache.hits, cache.hits + cache.misses) },
      points: keys.map((bucket, index) => ({
        bucket,
        explanation: explanation[index],
        swGrading: swGrading[index],
        analysis: analysis[index],
        chat: chat[index],
        embedding: embedding[index],
      })),
      models: countModels(
        modelRows.map((row) => ({ model: row.model, status: row.status, count: row._count._all })),
        this.ai.models,
      ),
      errors: countErrors(
        errorRows.map((row) => ({
          status: row.status,
          errorCode: row.errorCode,
          count: row._count._all,
        })),
      ),
    };
  }
}
