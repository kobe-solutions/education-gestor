WITH legacy AS (
	SELECT
		school_id,
		class_id,
		subject_id,
		academic_period_id,
		MIN(teacher_id::text)::uuid AS teacher_id
	FROM grades g
	WHERE g.assessment_id IS NULL
	GROUP BY school_id, class_id, subject_id, academic_period_id
),
inserted AS (
	INSERT INTO assessments (school_id, class_id, subject_id, academic_period_id, teacher_id, name, weight, "order")
	SELECT l.school_id, l.class_id, l.subject_id, l.academic_period_id, l.teacher_id, 'Nota do período (legado)', 1.00, 0
	FROM legacy l
	WHERE NOT EXISTS (
		SELECT 1 FROM assessments a
		WHERE a.school_id = l.school_id
			AND a.class_id = l.class_id
			AND a.subject_id = l.subject_id
			AND a.academic_period_id = l.academic_period_id
			AND a.name = 'Nota do período (legado)'
	)
	RETURNING id, school_id, class_id, subject_id, academic_period_id
), candidates AS (
	SELECT id, school_id, class_id, subject_id, academic_period_id FROM inserted
	UNION ALL
	SELECT a.id, a.school_id, a.class_id, a.subject_id, a.academic_period_id
	FROM assessments a
	JOIN legacy l ON l.school_id = a.school_id
		AND l.class_id = a.class_id
		AND l.subject_id = a.subject_id
		AND l.academic_period_id = a.academic_period_id
	WHERE a.name = 'Nota do período (legado)'
)
UPDATE grades g
SET assessment_id = i.id
FROM candidates i
WHERE g.assessment_id IS NULL
	AND g.school_id = i.school_id
	AND g.class_id = i.class_id
	AND g.subject_id = i.subject_id
	AND g.academic_period_id = i.academic_period_id;
