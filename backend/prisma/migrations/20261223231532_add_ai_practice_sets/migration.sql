-- AlterTable
ALTER TABLE "exams" ADD COLUMN     "owner_student_id" UUID,
ALTER COLUMN "author_id" DROP NOT NULL;

-- CreateIndex
CREATE INDEX "ix_exams_owner_student_created" ON "exams"("owner_student_id", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "exams" ADD CONSTRAINT "fk_exams_owner_student_id" FOREIGN KEY ("owner_student_id") REFERENCES "students"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- SQL viết tay (SPRINT-61): Prisma không khai báo được CHECK.
-- Đề STANDARD do giáo viên soạn; bộ luyện tập AI thuộc riêng một học viên, không có giáo viên soạn
ALTER TABLE "exams" ADD CONSTRAINT "ck_exams_kind_owner" CHECK (
  ("kind" = 'STANDARD' AND "author_id" IS NOT NULL AND "owner_student_id" IS NULL)
  OR ("kind" = 'AI_PRACTICE' AND "owner_student_id" IS NOT NULL AND "author_id" IS NULL)
);
