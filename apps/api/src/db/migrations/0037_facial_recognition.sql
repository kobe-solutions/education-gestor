CREATE TABLE "biometric_consents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status" text DEFAULT 'granted' NOT NULL,
	"guardian_name" text NOT NULL,
	"guardian_relation" text NOT NULL,
	"verification_method" text NOT NULL,
	"document_ref" text NOT NULL,
	"terms_version" text DEFAULT 'v1.0' NOT NULL,
	"granted_at" timestamp DEFAULT now() NOT NULL,
	"revoked_at" timestamp,
	"created_by_user_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "biometric_consents_status_check" CHECK ("biometric_consents"."status" IN ('granted', 'revoked'))
);
--> statement-breakpoint
CREATE TABLE "facial_checkins" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"device_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"provider_event_id" text NOT NULL,
	"occurred_at" timestamp DEFAULT now() NOT NULL,
	"local_date" date NOT NULL,
	"distance" real,
	"margin" real,
	"attendance_applied" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "facial_devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"name" text NOT NULL,
	"location" text,
	"token_hash" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"last_seen_at" timestamp,
	"app_version" text,
	"model_version" text,
	"pending_events" integer DEFAULT 0 NOT NULL,
	"created_by_user_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "facial_devices_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "facial_devices_status_check" CHECK ("facial_devices"."status" IN ('active', 'revoked'))
);
--> statement-breakpoint
CREATE TABLE "facial_enrollments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"school_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"status" text DEFAULT 'not_enrolled' NOT NULL,
	"age_group" text DEFAULT 'child' NOT NULL,
	"template_count" integer DEFAULT 0 NOT NULL,
	"engine" text,
	"model_version" text,
	"provider_person_id" text,
	"last_enrolled_at" timestamp,
	"last_synced_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "facial_enrollments_status_check" CHECK ("facial_enrollments"."status" IN ('not_enrolled', 'capture_requested', 'active', 'failed', 'revoked')),
	CONSTRAINT "facial_enrollments_age_group_check" CHECK ("facial_enrollments"."age_group" IN ('child', 'teen', 'adult'))
);
--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN "timezone" text DEFAULT 'America/Sao_Paulo' NOT NULL;--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN "facial_recognition_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "schools" ADD COLUMN "facial_attendance_mode" text DEFAULT 'auto_present' NOT NULL;--> statement-breakpoint
ALTER TABLE "biometric_consents" ADD CONSTRAINT "biometric_consents_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "biometric_consents" ADD CONSTRAINT "biometric_consents_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facial_checkins" ADD CONSTRAINT "facial_checkins_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facial_checkins" ADD CONSTRAINT "facial_checkins_device_id_facial_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."facial_devices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facial_checkins" ADD CONSTRAINT "facial_checkins_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facial_devices" ADD CONSTRAINT "facial_devices_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facial_enrollments" ADD CONSTRAINT "facial_enrollments_school_id_schools_id_fk" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facial_enrollments" ADD CONSTRAINT "facial_enrollments_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "biometric_consents_student_idx" ON "biometric_consents" USING btree ("school_id","student_id");--> statement-breakpoint
CREATE UNIQUE INDEX "biometric_consents_active_unique" ON "biometric_consents" USING btree ("school_id","student_id") WHERE "biometric_consents"."status" = 'granted';--> statement-breakpoint
CREATE UNIQUE INDEX "facial_checkins_school_event_unique" ON "facial_checkins" USING btree ("school_id","provider_event_id");--> statement-breakpoint
CREATE INDEX "facial_checkins_school_date_idx" ON "facial_checkins" USING btree ("school_id","local_date");--> statement-breakpoint
CREATE UNIQUE INDEX "facial_checkins_school_student_date_unique" ON "facial_checkins" USING btree ("school_id","student_id","local_date");--> statement-breakpoint
CREATE INDEX "facial_devices_school_idx" ON "facial_devices" USING btree ("school_id");--> statement-breakpoint
CREATE UNIQUE INDEX "facial_enrollments_school_student_unique" ON "facial_enrollments" USING btree ("school_id","student_id");--> statement-breakpoint
ALTER TABLE "schools" ADD CONSTRAINT "schools_facial_attendance_mode_check" CHECK ("schools"."facial_attendance_mode" IN ('checkin_only', 'suggest', 'auto_present'));