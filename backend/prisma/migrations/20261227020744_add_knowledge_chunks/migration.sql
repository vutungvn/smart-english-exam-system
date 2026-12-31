-- SQL viết tay (SPRINT-64): kiểu vector của pgvector, phải có trước khi tạo bảng
CREATE EXTENSION IF NOT EXISTS vector;

-- CreateEnum
CREATE TYPE "knowledge_source" AS ENUM ('NOTE', 'EXPLANATION');

-- AlterEnum
ALTER TYPE "ai_feature" ADD VALUE 'EMBEDDING';

-- CreateTable
CREATE TABLE "knowledge_chunks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "source" "knowledge_source" NOT NULL,
    "source_key" VARCHAR(150) NOT NULL,
    "question_id" UUID,
    "title" VARCHAR(255) NOT NULL,
    "content" TEXT NOT NULL,
    "content_hash" CHAR(64) NOT NULL,
    "model" VARCHAR(100) NOT NULL,
    "embedding" vector(768) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pk_knowledge_chunks" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_knowledge_chunks_source_key" ON "knowledge_chunks"("source_key");

-- CreateIndex
CREATE INDEX "ix_knowledge_chunks_question_id" ON "knowledge_chunks"("question_id");

-- AddForeignKey
ALTER TABLE "knowledge_chunks" ADD CONSTRAINT "fk_knowledge_chunks_question_id" FOREIGN KEY ("question_id") REFERENCES "questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- SQL viết tay (SPRINT-64): Prisma không khai báo được CHECK.
-- Lời giải thích luôn gắn một câu hỏi (để kiểm tra quyền xem), ghi chú thì không
ALTER TABLE "knowledge_chunks" ADD CONSTRAINT "ck_knowledge_chunks_source" CHECK (
  ("source" = 'EXPLANATION') = ("question_id" IS NOT NULL)
);
