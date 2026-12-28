DO $$
DECLARE
	duplicate_id uuid;
	canonical_id uuid;
	duplicate_code text;
BEGIN
	IF EXISTS (
		SELECT 1
		FROM topics AS topic_a
		INNER JOIN topics AS topic_b
			ON topic_b.school_id = topic_a.school_id
			AND topic_b.subject_id = topic_a.subject_id
			AND topic_b.id > topic_a.id
			AND (
				(
					lower(topic_a.name) = lower(topic_b.name)
					AND topic_a.code IS NOT NULL
					AND topic_b.code IS NOT NULL
					AND lower(topic_a.code) <> lower(topic_b.code)
				)
				OR (
					topic_a.code IS NOT NULL
					AND topic_b.code IS NOT NULL
					AND lower(topic_a.code) = lower(topic_b.code)
					AND lower(topic_a.name) <> lower(topic_b.name)
				)
			)
	) THEN
		RAISE EXCEPTION 'Topics with conflicting names and descriptor codes must be reconciled before migration';
	END IF;

	LOOP
		SELECT duplicate.id, canonical.id, duplicate.code
		INTO duplicate_id, canonical_id, duplicate_code
		FROM topics AS duplicate
		INNER JOIN topics AS canonical
			ON canonical.school_id = duplicate.school_id
			AND canonical.subject_id = duplicate.subject_id
			AND canonical.id < duplicate.id
			AND (
				lower(canonical.name) = lower(duplicate.name)
				OR (
					canonical.code IS NOT NULL
					AND duplicate.code IS NOT NULL
					AND lower(canonical.code) = lower(duplicate.code)
				)
			)
		ORDER BY duplicate.id DESC, canonical.id
		LIMIT 1;

		EXIT WHEN NOT FOUND;

		UPDATE topics
		SET code = duplicate_code
		WHERE id = canonical_id AND code IS NULL;
		UPDATE questions SET topic_id = canonical_id WHERE topic_id = duplicate_id;
		UPDATE exam_questions SET topic_id = canonical_id WHERE topic_id = duplicate_id;
		DELETE FROM topics WHERE id = duplicate_id;
	END LOOP;
END $$;
--> statement-breakpoint
ALTER TABLE "topics" DROP CONSTRAINT "topics_serie_id_series_id_fk";
--> statement-breakpoint
CREATE UNIQUE INDEX "topics_school_subject_name_unique" ON "topics" USING btree ("school_id","subject_id",lower("name"));--> statement-breakpoint
CREATE UNIQUE INDEX "topics_school_subject_code_unique" ON "topics" USING btree ("school_id","subject_id",lower("code")) WHERE "topics"."code" is not null;--> statement-breakpoint
ALTER TABLE "topics" DROP COLUMN "serie_id";
