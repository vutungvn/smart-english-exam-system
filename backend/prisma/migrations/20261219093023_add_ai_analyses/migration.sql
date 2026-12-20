-- CreateEnum
CREATE TYPE "ai_analysis_status" AS ENUM ('PENDING', 'DONE');

-- CreateEnum
CREATE TYPE "ai_analysis_source" AS ENUM ('AI', 'RULE');

-- CreateEnum
CREATE TYPE "ai_analysis_fallback" AS ENUM ('AI_ERROR', 'AI_BUDGET_EXHAUSTED', 'USER_QUOTA_EXCEEDED');

-- AlterEnum
ALTER TYPE "ai_feature" ADD VALUE 'ANALYSIS';

-- CreateTable
CREATE TABLE "ai_analyses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "status" "ai_analysis_status" NOT NULL DEFAULT 'PENDING',
    "source" "ai_analysis_source",
    "fallback_reason" "ai_analysis_fallback",
    "stats" JSONB NOT NULL,
    "fingerprint" CHAR(64) NOT NULL,
    "content" JSONB,
    "model" VARCHAR(100),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),

    CONSTRAINT "pk_ai_analyses" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ix_ai_analyses_student_created" ON "ai_analyses"("student_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "ix_ai_analyses_status_updated" ON "ai_analyses"("status", "updated_at");

-- AddForeignKey
ALTER TABLE "ai_analyses" ADD CONSTRAINT "fk_ai_analyses_student_id" FOREIGN KEY ("student_id") REFERENCES "students"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Viết tay: mỗi học viên tối đa một lượt phân tích đang chạy (bấm hai lần, hai tab cùng lúc)
CREATE UNIQUE INDEX "uq_ai_analyses_student_pending" ON "ai_analyses"("student_id") WHERE "status" = 'PENDING';

-- Viết tay: xong thì phải có nguồn, nội dung, thời điểm; chỉ lời khuyên theo quy tắc mới có lý do dự phòng
ALTER TABLE "ai_analyses"
  ADD CONSTRAINT "ck_ai_analyses_done" CHECK (
    "status" = 'PENDING'
    OR ("source" IS NOT NULL AND "content" IS NOT NULL AND "completed_at" IS NOT NULL)
  ),
  ADD CONSTRAINT "ck_ai_analyses_fallback" CHECK ("fallback_reason" IS NULL OR "source" = 'RULE');
