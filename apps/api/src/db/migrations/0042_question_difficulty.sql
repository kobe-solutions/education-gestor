ALTER TABLE "exam_questions" ADD COLUMN IF NOT EXISTS "difficulty" text;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "difficulty" text;