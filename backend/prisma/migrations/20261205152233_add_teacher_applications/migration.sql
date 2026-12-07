-- CreateEnum
CREATE TYPE "teacher_application_status" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "teacher_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "teacher_id" UUID NOT NULL,
    "status" "teacher_application_status" NOT NULL DEFAULT 'PENDING',
    "organization" VARCHAR(255) NOT NULL,
    "specialization" VARCHAR(255) NOT NULL,
    "credential_files" JSONB NOT NULL DEFAULT '[]',
    "reject_reason" VARCHAR(500),
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMPTZ(6),
    "submitted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pk_teacher_applications" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ix_teacher_applications_teacher_submitted" ON "teacher_applications"("teacher_id", "submitted_at" DESC);

-- CreateIndex
CREATE INDEX "ix_teacher_applications_status_submitted" ON "teacher_applications"("status", "submitted_at");

-- CreateIndex
CREATE INDEX "ix_teacher_applications_reviewed_by" ON "teacher_applications"("reviewed_by");

-- AddForeignKey
ALTER TABLE "teacher_applications" ADD CONSTRAINT "fk_teacher_applications_teacher_id" FOREIGN KEY ("teacher_id") REFERENCES "teachers"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "teacher_applications" ADD CONSTRAINT "fk_teacher_applications_reviewed_by" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ================================================================
-- SQL viết tay: Prisma không khai báo được CHECK và chỉ mục một phần
-- ================================================================

-- Mỗi giáo viên có tối đa một hồ sơ đang chờ duyệt (gửi lại hai lần cùng lúc chỉ một lần thành công)
CREATE UNIQUE INDEX "uq_teacher_applications_teacher_pending" ON "teacher_applications" ("teacher_id")
  WHERE "status" = 'PENDING';

-- Từ chối phải có lý do
ALTER TABLE "teacher_applications" ADD CONSTRAINT "ck_teacher_applications_reject_reason"
  CHECK ("status" <> 'REJECTED' OR "reject_reason" IS NOT NULL);
-- Đã duyệt hoặc từ chối thì có thời điểm xử lý (reviewed_by có thể về NULL khi tài khoản admin bị xóa)
ALTER TABLE "teacher_applications" ADD CONSTRAINT "ck_teacher_applications_reviewed_at"
  CHECK ("status" = 'PENDING' OR "reviewed_at" IS NOT NULL);
-- Tệp minh chứng là mảng, tối đa 3 tệp
ALTER TABLE "teacher_applications" ADD CONSTRAINT "ck_teacher_applications_credential_files"
  CHECK (jsonb_typeof("credential_files") = 'array' AND jsonb_array_length("credential_files") <= 3);
