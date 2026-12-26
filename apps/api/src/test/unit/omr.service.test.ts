import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { OmrReadResult } from '@education-gestor/types'
import { attachOmrContextService, OmrContextError } from '../../modules/omr/omr.service'
import * as classesRepo from '../../modules/classes/schoolClasses.repository'
import * as academicRepo from '../../modules/academic/academic.repository'
import * as academicService from '../../modules/academic/academic.service'

vi.mock('../../modules/classes/schoolClasses.repository')
vi.mock('../../modules/academic/academic.repository')
vi.mock('../../modules/academic/academic.service')

const schoolClass = {
  id: 'class-id',
  schoolId: 'school-id',
  name: '1º Ano A',
}

const students = [
  { id: 'student-b', name: 'Bruno Alves', enrollmentCode: '20260002' },
  { id: 'student-a', name: 'Ana Lima', enrollmentCode: '20260001' },
]

const assessment = {
  id: 'assessment-id',
  schoolId: 'school-id',
  classId: 'class-id',
  subjectId: 'subject-id',
  academicPeriodId: 'period-id',
  teacherId: 'teacher-id',
  name: 'Prova de Matemática',
  weight: '2.00',
  order: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
}

function makeResult(overrides: Partial<OmrReadResult> = {}): OmrReadResult {
  return {
    status: 'needs_review',
    review_reasons: ['thresholds_not_calibrated'],
    layout_id: 'omr-a4-v3-q4-c5',
    markers: [0, 1, 2, 3],
    quality: {},
    qr: { state: 'read', payload: { layout_id: 'omr-a4-v3-q4-c5' } },
    attendance: { value: 2, digits: [] },
    answers: [],
    score: { value: 3, max: 4, provisional: true },
    correct_count: 3,
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(classesRepo.findSchoolClassByIdRepository).mockResolvedValue(schoolClass as never)
  vi.mocked(classesRepo.findStudentsByClassRepository).mockResolvedValue(students as never)
  vi.mocked(academicRepo.findAssessmentByIdRepository).mockResolvedValue(assessment as never)
  vi.mocked(academicService.registerBulkGradesService).mockResolvedValue([] as never)
})

describe('attachOmrContextService', () => {
  it('identifica o aluno pelo número da turma e registra a nota automaticamente', async () => {
    const result = await attachOmrContextService({
      schoolId: 'school-id',
      classId: 'class-id',
      assessmentId: 'assessment-id',
      result: makeResult(),
    })

    expect(result.student_match).toEqual({
      status: 'matched',
      student_number: 2,
      student: {
        id: 'student-b',
        name: 'Bruno Alves',
        student_number: 2,
        enrollment_code: '20260002',
      },
    })
    expect(result.grade).toEqual({
      status: 'saved',
      value: 7.5,
      assessment_id: 'assessment-id',
      student_id: 'student-b',
    })
    expect(academicService.registerBulkGradesService).toHaveBeenCalledWith({
      schoolId: 'school-id',
      classId: 'class-id',
      teacherId: 'teacher-id',
      subjectId: 'subject-id',
      grades: [
        {
          studentId: 'student-b',
          academicPeriodId: 'period-id',
          assessmentId: 'assessment-id',
          value: 7.5,
        },
      ],
    })
  })

  it('arredonda a nota proporcional com duas casas decimais', async () => {
    const result = await attachOmrContextService({
      schoolId: 'school-id',
      classId: 'class-id',
      assessmentId: 'assessment-id',
      result: makeResult({ score: { value: 2, max: 3, provisional: true } }),
    })

    expect(result.grade?.value).toBe(6.67)
  })

  it('retorna aluno não encontrado sem registrar nota', async () => {
    const result = await attachOmrContextService({
      schoolId: 'school-id',
      classId: 'class-id',
      assessmentId: 'assessment-id',
      result: makeResult({ attendance: { value: 9, digits: [] } }),
    })

    expect(result.student_match).toEqual({
      status: 'student_not_found',
      student_number: 9,
      student: null,
    })
    expect(result.grade).toEqual({
      status: 'student_not_matched',
      value: null,
      assessment_id: 'assessment-id',
      student_id: null,
    })
    expect(academicService.registerBulkGradesService).not.toHaveBeenCalled()
  })

  it('não registra nota quando o número do aluno não foi lido', async () => {
    const result = await attachOmrContextService({
      schoolId: 'school-id',
      classId: 'class-id',
      assessmentId: 'assessment-id',
      result: makeResult({ attendance: { value: null, digits: [] }, score: undefined }),
    })

    expect(result.student_match?.status).toBe('attendance_unreadable')
    expect(result.grade?.status).toBe('student_not_matched')
    expect(academicService.registerBulkGradesService).not.toHaveBeenCalled()
  })

  it('não registra nota sem gabarito informado', async () => {
    const result = await attachOmrContextService({
      schoolId: 'school-id',
      classId: 'class-id',
      assessmentId: 'assessment-id',
      result: makeResult({ score: undefined, correct_count: undefined }),
    })

    expect(result.student_match?.status).toBe('matched')
    expect(result.grade).toEqual({
      status: 'missing_answer_key',
      value: null,
      assessment_id: 'assessment-id',
      student_id: 'student-b',
    })
    expect(academicService.registerBulkGradesService).not.toHaveBeenCalled()
  })

  it('não registra nota quando o QR indica modelo diferente da folha', async () => {
    const result = await attachOmrContextService({
      schoolId: 'school-id',
      classId: 'class-id',
      assessmentId: 'assessment-id',
      result: makeResult({ review_reasons: ['qr_layout_mismatch'] }),
    })

    expect(result.grade?.status).toBe('layout_mismatch')
    expect(academicService.registerBulkGradesService).not.toHaveBeenCalled()
  })

  it('devolve erro de assimilação sem perder o resultado da leitura', async () => {
    vi.mocked(academicService.registerBulkGradesService).mockRejectedValue(new Error('db down'))

    const result = await attachOmrContextService({
      schoolId: 'school-id',
      classId: 'class-id',
      assessmentId: 'assessment-id',
      result: makeResult(),
    })

    expect(result.grade?.status).toBe('error')
    expect(result.answers).toEqual([])
  })

  it('retorna apenas o aluno quando a avaliação não é informada', async () => {
    const result = await attachOmrContextService({
      schoolId: 'school-id',
      classId: 'class-id',
      result: makeResult(),
    })

    expect(result.student_match?.student?.name).toBe('Bruno Alves')
    expect(result.grade).toBeUndefined()
  })

  it('rejeita turma inexistente e avaliação de outra turma', async () => {
    vi.mocked(classesRepo.findSchoolClassByIdRepository).mockResolvedValueOnce(null as never)

    await expect(
      attachOmrContextService({
        schoolId: 'school-id',
        classId: 'missing',
        result: makeResult(),
      }),
    ).rejects.toMatchObject({ name: 'OmrContextError', statusCode: 404 })

    vi.mocked(academicRepo.findAssessmentByIdRepository).mockResolvedValueOnce({
      ...assessment,
      classId: 'other-class',
    } as never)

    await expect(
      attachOmrContextService({
        schoolId: 'school-id',
        classId: 'class-id',
        assessmentId: 'assessment-id',
        result: makeResult(),
      }),
    ).rejects.toBeInstanceOf(OmrContextError)
  })
})
