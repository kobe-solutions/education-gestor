import type {
  OmrGradeAssimilation,
  OmrGradeStatus,
  OmrReadResult,
  OmrStudentMatch,
} from '@education-gestor/types'
import { findAssessmentByIdRepository } from '../academic/academic.repository'
import { registerBulkGradesService } from '../academic/academic.service'
import { assignStudentNumbers } from '../classes/studentNumbers'
import {
  findSchoolClassByIdRepository,
  findStudentsByClassRepository,
} from '../classes/schoolClasses.repository'

const GRADE_MAX = 10

export class OmrContextError extends Error {
  readonly statusCode: number

  constructor(message: string, statusCode = 404) {
    super(message)
    this.name = 'OmrContextError'
    this.statusCode = statusCode
  }
}

function roundGrade(value: number): number {
  return Math.round(value * 100) / 100
}

function computeGrade(result: OmrReadResult): number | null {
  const score = result.score
  if (!score || score.value === null || score.max <= 0) return null
  const grade = (score.value / score.max) * GRADE_MAX
  if (!Number.isFinite(grade)) return null
  return Math.min(GRADE_MAX, Math.max(0, roundGrade(grade)))
}

function gradeResult(
  status: OmrGradeStatus,
  assessmentId: string,
  studentId: string | null,
  value: number | null = null,
): OmrGradeAssimilation {
  return {
    status,
    value,
    assessment_id: assessmentId,
    student_id: studentId,
  }
}

export async function attachOmrContextService(input: {
  schoolId: string
  classId: string
  assessmentId?: string
  result: OmrReadResult
}): Promise<OmrReadResult> {
  const { schoolId, classId, assessmentId, result } = input

  const schoolClass = await findSchoolClassByIdRepository(schoolId, classId)
  if (!schoolClass) {
    throw new OmrContextError('A turma selecionada não foi encontrada.', 404)
  }

  let assessment: Awaited<ReturnType<typeof findAssessmentByIdRepository>> | null = null
  if (assessmentId) {
    assessment = await findAssessmentByIdRepository(schoolId, assessmentId)
    if (!assessment || assessment.classId !== classId) {
      throw new OmrContextError('A avaliação selecionada não pertence à turma informada.', 404)
    }
  }

  const students = assignStudentNumbers(await findStudentsByClassRepository(classId))
  const attendance = result.attendance?.value ?? null

  let studentMatch: OmrStudentMatch
  if (attendance === null) {
    studentMatch = { status: 'attendance_unreadable', student_number: null, student: null }
  } else {
    const student = students.find((item) => item.studentNumber === attendance) ?? null
    if (!student) {
      studentMatch = { status: 'student_not_found', student_number: attendance, student: null }
    } else {
      studentMatch = {
        status: 'matched',
        student_number: attendance,
        student: {
          id: student.id,
          name: student.name,
          student_number: student.studentNumber,
          enrollment_code: student.enrollmentCode,
        },
      }
    }
  }

  const enriched: OmrReadResult = { ...result, student_match: studentMatch }
  if (!assessment) return enriched

  const student = studentMatch.student
  if (!student) {
    return {
      ...enriched,
      grade: gradeResult('student_not_matched', assessment.id, null),
    }
  }

  if (result.review_reasons.includes('qr_layout_mismatch')) {
    return {
      ...enriched,
      grade: gradeResult('layout_mismatch', assessment.id, student.id),
    }
  }

  const value = computeGrade(result)
  if (value === null) {
    return {
      ...enriched,
      grade: gradeResult('missing_answer_key', assessment.id, student.id),
    }
  }

  try {
    await registerBulkGradesService({
      schoolId,
      classId,
      teacherId: assessment.teacherId,
      subjectId: assessment.subjectId,
      grades: [
        {
          studentId: student.id,
          academicPeriodId: assessment.academicPeriodId,
          assessmentId: assessment.id,
          value,
        },
      ],
    })
    return {
      ...enriched,
      grade: gradeResult('saved', assessment.id, student.id, value),
    }
  } catch {
    return {
      ...enriched,
      grade: gradeResult('error', assessment.id, student.id),
    }
  }
}
