-- CreateTable
CREATE TABLE "attempt_audio_plays" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "attempt_id" UUID NOT NULL,
    "audio_id" UUID NOT NULL,
    "position_seconds" DECIMAL(7,2) NOT NULL,
    "finished" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pk_attempt_audio_plays" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "uq_attempt_audio_plays_attempt_audio" ON "attempt_audio_plays"("attempt_id", "audio_id");

-- AddForeignKey
ALTER TABLE "attempt_audio_plays" ADD CONSTRAINT "fk_attempt_audio_plays_attempt_id" FOREIGN KEY ("attempt_id") REFERENCES "exam_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

