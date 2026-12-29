-- Repair migration for databases where migrations 0035/0036 were recorded
-- without creating the guardian account tables (for example after a restore).
CREATE TABLE IF NOT EXISTS "guardian_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'guardian' NOT NULL,
	"phone" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "guardian_accounts_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "guardian_account_students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guardian_account_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$
BEGIN
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'guardian_account_students_guardian_account_id_guardian_accounts_id_fk') THEN
		ALTER TABLE "guardian_account_students"
			ADD CONSTRAINT "guardian_account_students_guardian_account_id_guardian_accounts_id_fk"
			FOREIGN KEY ("guardian_account_id") REFERENCES "public"."guardian_accounts"("id") ON DELETE cascade ON UPDATE no action;
	END IF;
	IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'guardian_account_students_student_id_students_id_fk') THEN
		ALTER TABLE "guardian_account_students"
			ADD CONSTRAINT "guardian_account_students_student_id_students_id_fk"
			FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
	END IF;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "guardian_account_students_unique"
	ON "guardian_account_students" USING btree ("guardian_account_id", "student_id");
