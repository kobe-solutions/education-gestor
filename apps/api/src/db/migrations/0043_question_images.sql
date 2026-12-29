ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "statement_images" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "questions" ADD COLUMN IF NOT EXISTS "alternative_images" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "exam_questions" ADD COLUMN IF NOT EXISTS "statement_images" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "exam_questions" ADD COLUMN IF NOT EXISTS "alternative_images" jsonb DEFAULT '[]'::jsonb NOT NULL;