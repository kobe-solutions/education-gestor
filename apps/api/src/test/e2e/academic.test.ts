import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest'
import { buildTestApp, makeGestorToken, makeProfessorToken } from '../helpers'
import type { FastifyInstance } from 'fastify'

vi.mock('../../modules/academic/academic.service', () => ({
  registerGradeService: vi.fn(),
  registerBulkGradesService: vi.fn(),
  getStudentGradesService: vi.fn(),
  getClassGradesService: vi.fn(),
  getClassAssessmentsService: vi.fn(),
  createAssessmentService: vi.fn(),
  updateAssessmentService: vi.fn(),
  deleteAssessmentService: vi.fn(),
  getClassPeriodGradeConfigsService: vi.fn(),
  upsertPeriodGradeConfigService: vi.fn(),
  registerAttendanceService: vi.fn(),
  registerBulkAttendanceService: vi.fn(),
  getStudentAttendancesService: vi.fn(),
  getClassAttendanceByDateService: vi.fn(),
  getStudentReportService: vi.fn(),
}))

import * as academicService from '../../modules/academic/academic.service'

const IDS = {
  class: '00000000-0000-0000-0000-000000000001',
  student: '00000000-0000-0000-0000-000000000002',
  teacher: '00000000-0000-0000-0000-000000000003',
  student2: '00000000-0000-0000-0000-000000000004',
  subject: '00000000-0000-0000-0000-000000000005',
  period: '00000000-0000-0000-0000-000000000006',
}

let app: FastifyInstance
let gestorToken: string
let professorToken: string

const mockGrade = {
  id: 'grade-id',
  classId: IDS.class,
  studentId: IDS.student,
  teacherId: IDS.teacher,
  subjectId: IDS.subject,
  academicPeriodId: IDS.period,
  value: '8.5',
  subject: { id: IDS.subject, name: 'Matemática' },
  academicPeriod: { id: IDS.period, name: '1º Bimestre' },
  createdAt: new Date(),
}

const mockAttendance = {
  id: 'attendance-id',
  classId: IDS.class,
  studentId: IDS.student,
  date: '2025-04-01',
  present: true,
  createdAt: new Date(),
}

beforeAll(async () => {
  app = await buildTestApp()
  gestorToken = makeGestorToken(app)
  professorToken = makeProfessorToken(app)
})

afterAll(async () => {
  await app.close()
})

describe('POST /grades', () => {
  it('retorna 201 para professor', async () => {
    vi.mocked(academicService.registerGradeService).mockResolvedValue(mockGrade as any)

    const response = await app.inject({
      method: 'POST',
      url: '/grades',
      headers: { authorization: `Bearer ${professorToken}` },
      body: {
        classId: IDS.class,
        studentId: IDS.student,
        teacherId: IDS.teacher,
        subjectId: IDS.subject,
        academicPeriodId: IDS.period,
        value: 8.5,
      },
    })

    expect(response.statusCode).toBe(201)
  })

  it('retorna 201 para gestor (atribuição de nota permitida a todas as roles)', async () => {
    vi.mocked(academicService.registerGradeService).mockResolvedValue(mockGrade as any)

    const response = await app.inject({
      method: 'POST',
      url: '/grades',
      headers: { authorization: `Bearer ${gestorToken}` },
      body: {
        classId: IDS.class,
        studentId: IDS.student,
        teacherId: IDS.teacher,
        subjectId: IDS.subject,
        academicPeriodId: IDS.period,
        value: 8.5,
      },
    })

    expect(response.statusCode).toBe(201)
  })

  it('retorna 400 com nota fora do range', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/grades',
      headers: { authorization: `Bearer ${professorToken}` },
      body: {
        classId: IDS.class,
        studentId: IDS.student,
        teacherId: IDS.teacher,
        subjectId: IDS.subject,
        academicPeriodId: IDS.period,
        value: 15, // > 10
      },
    })

    expect(response.statusCode).toBe(400)
  })

  it('retorna 401 sem token', async () => {
    const response = await app.inject({ method: 'POST', url: '/grades', body: {} })
    expect(response.statusCode).toBe(401)
  })
})

describe('POST /grades/bulk', () => {
  it('retorna 201 ao lançar notas em lote para professor', async () => {
    vi.mocked(academicService.registerBulkGradesService).mockResolvedValue([
      mockGrade as any,
      { ...mockGrade, id: 'grade-2', studentId: IDS.student2, value: '9.0' },
    ])

    const response = await app.inject({
      method: 'POST',
      url: '/grades/bulk',
      headers: { authorization: `Bearer ${professorToken}` },
      body: {
        classId: IDS.class,
        subjectId: IDS.subject,
        teacherId: IDS.teacher,
        grades: [
          { studentId: IDS.student, academicPeriodId: IDS.period, value: 8.5 },
          { studentId: IDS.student2, academicPeriodId: IDS.period, value: 9.0 },
        ],
      },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().data).toHaveLength(2)
  })

  it('retorna 201 para gestor (atribuição de nota permitida a todas as roles)', async () => {
    vi.mocked(academicService.registerBulkGradesService).mockResolvedValue([mockGrade as any])

    const response = await app.inject({
      method: 'POST',
      url: '/grades/bulk',
      headers: { authorization: `Bearer ${gestorToken}` },
      body: {
        classId: IDS.class,
        subjectId: IDS.subject,
        teacherId: IDS.teacher,
        grades: [{ studentId: IDS.student, academicPeriodId: IDS.period, value: 8.5 }],
      },
    })

    expect(response.statusCode).toBe(201)
  })

  it('retorna 400 com nota fora do range', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/grades/bulk',
      headers: { authorization: `Bearer ${professorToken}` },
      body: {
        classId: IDS.class,
        subjectId: IDS.subject,
        teacherId: IDS.teacher,
        grades: [{ studentId: IDS.student, academicPeriodId: IDS.period, value: 15 }],
      },
    })

    expect(response.statusCode).toBe(400)
  })

  it('retorna 401 sem token', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/grades/bulk',
      body: { classId: IDS.class, subjectId: IDS.subject, teacherId: IDS.teacher, grades: [] },
    })
    expect(response.statusCode).toBe(401)
  })
})

describe('GET /students/:id/grades', () => {
  it('retorna 200 com notas do aluno', async () => {
    vi.mocked(academicService.getStudentGradesService).mockResolvedValue([mockGrade as any])

    const response = await app.inject({
      method: 'GET',
      url: '/students/student-id/grades',
      headers: { authorization: `Bearer ${gestorToken}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().data).toHaveLength(1)
  })

  it('retorna 404 se aluno não existe', async () => {
    vi.mocked(academicService.getStudentGradesService).mockRejectedValue(new Error('Student not found'))

    const response = await app.inject({
      method: 'GET',
      url: '/students/nao-existe/grades',
      headers: { authorization: `Bearer ${gestorToken}` },
    })

    expect(response.statusCode).toBe(404)
  })
})

describe('POST /attendances', () => {
  it('retorna 201 ao registrar frequência', async () => {
    vi.mocked(academicService.registerAttendanceService).mockResolvedValue(mockAttendance as any)

    const response = await app.inject({
      method: 'POST',
      url: '/attendances',
      headers: { authorization: `Bearer ${professorToken}` },
      body: { classId: IDS.class, studentId: IDS.student, date: '2025-04-01', present: true },
    })

    expect(response.statusCode).toBe(201)
  })

  it('retorna 400 com data inválida', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/attendances',
      headers: { authorization: `Bearer ${professorToken}` },
      body: { classId: IDS.class, studentId: IDS.student, date: 'nao-e-data', present: true },
    })

    expect(response.statusCode).toBe(400)
  })
})

describe('POST /attendances/bulk', () => {
  it('retorna 201 ao registrar frequência em lote', async () => {
    vi.mocked(academicService.registerBulkAttendanceService).mockResolvedValue([
      mockAttendance as any,
      { ...mockAttendance, id: 'att-2', studentId: IDS.student2, present: false },
    ])

    const response = await app.inject({
      method: 'POST',
      url: '/attendances/bulk',
      headers: { authorization: `Bearer ${professorToken}` },
      body: {
        classId: IDS.class,
        date: '2025-04-01',
        attendances: [
          { studentId: IDS.student, present: true },
          { studentId: IDS.student2, present: false },
        ],
      },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().data).toHaveLength(2)
  })
})

describe('GET /school-classes/:id/attendances', () => {
  it('retorna 200 com frequências da turma na data', async () => {
    vi.mocked(academicService.getClassAttendanceByDateService).mockResolvedValue([
      mockAttendance as any,
    ])

    const response = await app.inject({
      method: 'GET',
      url: '/school-classes/class-id/attendances?date=2025-04-01',
      headers: { authorization: `Bearer ${gestorToken}` },
    })

    expect(response.statusCode).toBe(200)
  })

  it('retorna 400 sem query param date', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/school-classes/class-id/attendances',
      headers: { authorization: `Bearer ${gestorToken}` },
    })

    expect(response.statusCode).toBe(400)
  })
})

describe('GET /students/:id/report', () => {
  const mockReport = {
    studentId: IDS.student,
    studentName: 'João',
    enrollmentCode: 'MAT001',
    periods: [
      { id: IDS.period, name: '1º Bimestre', order: 1 },
      { id: 'period-2', name: '2º Bimestre', order: 2 },
    ],
    subjects: [
      {
        subjectId: IDS.subject,
        subjectName: 'Matemática',
        classId: IDS.class,
        className: '1A',
        grades: [
          { academicPeriodId: IDS.period, academicPeriodName: '1º Bimestre', value: '8.5' },
        ],
        average: 8.5,
        status: 'approved',
        attendance: { rate: 100, presentCount: 2, totalCount: 2 },
      },
    ],
    overall: {
      average: 8.5,
      status: 'approved',
      attendance: { rate: 100, presentCount: 2, totalCount: 2 },
      approvedSubjects: 1,
      totalSubjects: 1,
    },
    generatedAt: '2025-04-01T00:00:00.000Z',
  }

  it('retorna 200 com o boletim agregado do aluno', async () => {
    vi.mocked(academicService.getStudentReportService).mockResolvedValue(mockReport as any)

    const response = await app.inject({
      method: 'GET',
      url: `/students/${IDS.student}/report`,
      headers: { authorization: `Bearer ${gestorToken}` },
    })

    expect(response.statusCode).toBe(200)
    const body = response.json().data
    expect(body.studentId).toBe(IDS.student)
    expect(body.subjects).toHaveLength(1)
    expect(body.subjects[0].status).toBe('approved')
    expect(body.overall.average).toBe(8.5)
  })

  it('retorna 404 se aluno não existe', async () => {
    vi.mocked(academicService.getStudentReportService).mockRejectedValue(
      new Error('Student not found'),
    )

    const response = await app.inject({
      method: 'GET',
      url: '/students/nao-existe/report',
      headers: { authorization: `Bearer ${gestorToken}` },
    })

    expect(response.statusCode).toBe(404)
  })

  it('retorna 401 sem token', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/students/${IDS.student}/report`,
    })

    expect(response.statusCode).toBe(401)
  })
})

describe('Assessments & Period Grade Configs routes', () => {
  it('GET /school-classes/:id/assessments retorna 200 com avaliações', async () => {
    vi.mocked(academicService.getClassAssessmentsService).mockResolvedValue([
      { id: 'a1', name: 'Prova 1', weight: '2.00' } as any,
    ])

    const response = await app.inject({
      method: 'GET',
      url: `/school-classes/${IDS.class}/assessments?subjectId=${IDS.subject}`,
      headers: { authorization: `Bearer ${professorToken}` },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json()).toHaveLength(1)
  })

  it('POST /assessments retorna 201 ao criar avaliação', async () => {
    vi.mocked(academicService.createAssessmentService).mockResolvedValue({
      id: 'a1',
      name: 'Prova 1',
      weight: '2.00',
    } as any)

    const response = await app.inject({
      method: 'POST',
      url: '/assessments',
      headers: { authorization: `Bearer ${professorToken}` },
      body: {
        classId: IDS.class,
        subjectId: IDS.subject,
        academicPeriodId: IDS.period,
        teacherId: IDS.teacher,
        name: 'Prova 1',
        weight: 2,
      },
    })

    expect(response.statusCode).toBe(201)
    expect(response.json().name).toBe('Prova 1')
  })

  it('POST /assessments retorna 400 quando peso é inválido', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/assessments',
      headers: { authorization: `Bearer ${professorToken}` },
      body: {
        classId: IDS.class,
        subjectId: IDS.subject,
        academicPeriodId: IDS.period,
        teacherId: IDS.teacher,
        name: 'Prova 1',
        weight: 0,
      },
    })

    expect(response.statusCode).toBe(400)
  })

  it('PATCH /assessments/:id retorna 200 ao atualizar e 404 quando não existe', async () => {
    vi.mocked(academicService.updateAssessmentService).mockResolvedValue({
      id: 'a1',
      name: 'Trabalho',
      weight: '1.50',
    } as any)

    const ok = await app.inject({
      method: 'PATCH',
      url: '/assessments/a1',
      headers: { authorization: `Bearer ${professorToken}` },
      body: { name: 'Trabalho', weight: 1.5 },
    })
    expect(ok.statusCode).toBe(200)

    vi.mocked(academicService.updateAssessmentService).mockRejectedValue(new Error('Assessment not found'))
    const notFound = await app.inject({
      method: 'PATCH',
      url: '/assessments/missing',
      headers: { authorization: `Bearer ${professorToken}` },
      body: { name: 'Trabalho' },
    })
    expect(notFound.statusCode).toBe(404)
  })

  it('DELETE /assessments/:id retorna 204 ao excluir', async () => {
    vi.mocked(academicService.deleteAssessmentService).mockResolvedValue({ id: 'a1' } as any)

    const response = await app.inject({
      method: 'DELETE',
      url: '/assessments/a1',
      headers: { authorization: `Bearer ${professorToken}` },
    })
    expect(response.statusCode).toBe(204)
  })

  it('PUT /period-grade-configs retorna 200 ao salvar método de cálculo', async () => {
    vi.mocked(academicService.upsertPeriodGradeConfigService).mockResolvedValue({
      id: 'cfg1',
      calculationMethod: 'weighted',
    } as any)

    const response = await app.inject({
      method: 'PUT',
      url: '/period-grade-configs',
      headers: { authorization: `Bearer ${professorToken}` },
      body: {
        classId: IDS.class,
        subjectId: IDS.subject,
        academicPeriodId: IDS.period,
        calculationMethod: 'weighted',
      },
    })

    expect(response.statusCode).toBe(200)
    expect(response.json().calculationMethod).toBe('weighted')
  })
})
