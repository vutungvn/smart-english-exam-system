-- CreateEnum
CREATE TYPE "chat_role" AS ENUM ('USER', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "chat_message_status" AS ENUM ('STREAMING', 'DONE', 'STOPPED', 'INCOMPLETE', 'FAILED');

-- AlterEnum
ALTER TYPE "ai_feature" ADD VALUE 'CHAT';

-- CreateTable
CREATE TABLE "chat_conversations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "title" VARCHAR(100),
    "attempt_id" UUID,
    "exam_question_id" UUID,
    "last_message_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pk_chat_conversations" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chat_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "conversation_id" UUID NOT NULL,
    "seq" SERIAL NOT NULL,
    "role" "chat_role" NOT NULL,
    "status" "chat_message_status" NOT NULL DEFAULT 'DONE',
    "content" TEXT NOT NULL,
    "client_id" UUID,
    "reply_to_id" UUID,
    "sources" JSONB NOT NULL DEFAULT '[]',
    "model" VARCHAR(100),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pk_chat_messages" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ix_chat_conversations_student_last_message" ON "chat_conversations"("student_id", "last_message_at" DESC);

-- CreateIndex
CREATE INDEX "ix_chat_conversations_exam_question_id" ON "chat_conversations"("exam_question_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_chat_conversations_attempt_question" ON "chat_conversations"("attempt_id", "exam_question_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_chat_messages_reply_to_id" ON "chat_messages"("reply_to_id");

-- CreateIndex
CREATE INDEX "ix_chat_messages_conversation_seq" ON "chat_messages"("conversation_id", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "uq_chat_messages_conversation_client" ON "chat_messages"("conversation_id", "client_id");

-- AddForeignKey
ALTER TABLE "chat_conversations" ADD CONSTRAINT "fk_chat_conversations_student_id" FOREIGN KEY ("student_id") REFERENCES "students"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_conversations" ADD CONSTRAINT "fk_chat_conversations_attempt_id" FOREIGN KEY ("attempt_id") REFERENCES "exam_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_conversations" ADD CONSTRAINT "fk_chat_conversations_exam_question_id" FOREIGN KEY ("exam_question_id") REFERENCES "exam_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "fk_chat_messages_conversation_id" FOREIGN KEY ("conversation_id") REFERENCES "chat_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chat_messages" ADD CONSTRAINT "fk_chat_messages_reply_to_id" FOREIGN KEY ("reply_to_id") REFERENCES "chat_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Hội thoại hỏi chung không gắn gì; hội thoại gắn câu hỏi phải có đủ bài làm và câu trong đề
ALTER TABLE "chat_conversations" ADD CONSTRAINT "ck_chat_conversations_question"
    CHECK (("attempt_id" IS NULL) = ("exam_question_id" IS NULL));

-- Chỉ câu trả lời của AI mới gắn với một tin và có trạng thái khác DONE
ALTER TABLE "chat_messages" ADD CONSTRAINT "ck_chat_messages_role"
    CHECK (("role" = 'ASSISTANT') = ("reply_to_id" IS NOT NULL)
        AND ("role" = 'ASSISTANT' OR "status" = 'DONE'));
