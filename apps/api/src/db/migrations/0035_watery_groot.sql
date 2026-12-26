CREATE TABLE "guardian_account_students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"guardian_account_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guardian_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" text DEFAULT 'guardian' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "guardian_accounts_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "guardian_account_students" ADD CONSTRAINT "guardian_account_students_guardian_account_id_guardian_accounts_id_fk" FOREIGN KEY ("guardian_account_id") REFERENCES "public"."guardian_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "guardian_account_students" ADD CONSTRAINT "guardian_account_students_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "guardian_account_students_unique" ON "guardian_account_students" USING btree ("guardian_account_id","student_id");