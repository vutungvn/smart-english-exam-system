-- CreateEnum
CREATE TYPE "knowledge_note_category" AS ENUM ('GRAMMAR', 'VOCABULARY', 'STRATEGY');

-- CreateEnum
CREATE TYPE "knowledge_index_status" AS ENUM ('PENDING', 'READY', 'FAILED');

-- AlterTable
ALTER TABLE "knowledge_chunks" ADD COLUMN     "note_id" UUID;

-- CreateTable
CREATE TABLE "knowledge_notes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" VARCHAR(200) NOT NULL,
    "category" "knowledge_note_category" NOT NULL,
    "skill" "skill",
    "part" SMALLINT,
    "content" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "index_status" "knowledge_index_status" NOT NULL DEFAULT 'PENDING',
    "index_failed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pk_knowledge_notes" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "knowledge_note_seeds" (
    "code" VARCHAR(20) NOT NULL,
    "note_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pk_knowledge_note_seeds" PRIMARY KEY ("code")
);

-- CreateIndex
CREATE INDEX "ix_knowledge_notes_category" ON "knowledge_notes"("category");

-- CreateIndex
CREATE UNIQUE INDEX "uq_knowledge_note_seeds_note_id" ON "knowledge_note_seeds"("note_id");

-- CreateIndex
CREATE INDEX "ix_knowledge_chunks_note_id" ON "knowledge_chunks"("note_id");

-- AddForeignKey
ALTER TABLE "knowledge_note_seeds" ADD CONSTRAINT "fk_knowledge_note_seeds_note_id" FOREIGN KEY ("note_id") REFERENCES "knowledge_notes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "knowledge_chunks" ADD CONSTRAINT "fk_knowledge_chunks_note_id" FOREIGN KEY ("note_id") REFERENCES "knowledge_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- SQL viết tay (SPRINT-64): Prisma không khai báo được chỉ mục theo biểu thức và CHECK.
-- Tiêu đề không trùng, không phân biệt hoa thường
CREATE UNIQUE INDEX "uq_knowledge_notes_title" ON "knowledge_notes"(lower("title"));

-- Mỗi kỹ năng đánh số Part riêng nên phải có kỹ năng mới có Part
ALTER TABLE "knowledge_notes" ADD CONSTRAINT "ck_knowledge_notes_part" CHECK (
  "part" IS NULL OR "skill" IS NOT NULL
);

-- Mỗi đoạn gắn đúng một nguồn: câu hỏi (để kiểm tra quyền xem) hoặc ghi chú
ALTER TABLE "knowledge_chunks" DROP CONSTRAINT "ck_knowledge_chunks_source";
ALTER TABLE "knowledge_chunks" ADD CONSTRAINT "ck_knowledge_chunks_source" CHECK (
  ("source" = 'EXPLANATION' AND "question_id" IS NOT NULL AND "note_id" IS NULL)
  OR ("source" = 'NOTE' AND "note_id" IS NOT NULL AND "question_id" IS NULL)
);
