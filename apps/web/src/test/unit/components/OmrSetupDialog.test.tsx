import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import type { AcademicPeriod, Assessment, SchoolClass, Subject } from '@education-gestor/types'
import { renderWithProviders } from '../../render'
import { OmrSetupDialog } from '../../../features/omr/components/OmrSetupDialog'
import { useAcademicPeriods, useClass, useClasses } from '../../../features/classes/hooks/useClasses'
import { useClassAssessments, useCreateAssessment } from '../../../features/academic/hooks/useAcademic'
import { useSubjects } from '../../../features/subjects/hooks/useSubjects'
import { useAllTeachers } from '../../../features/teachers/hooks/useTeachers'

vi.mock('../../../features/classes/hooks/useClasses', () => ({
  useClasses: vi.fn(),
  useClass: vi.fn(),
  useAcademicPeriods: vi.fn(),
}))

vi.mock('../../../features/academic/hooks/useAcademic', () => ({
  useClassAssessments: vi.fn(),
  useCreateAssessment: vi.fn(),
}))

vi.mock('../../../features/subjects/hooks/useSubjects', () => ({
  useSubjects: vi.fn(),
}))

vi.mock('../../../features/teachers/hooks/useTeachers', () => ({
  useAllTeachers: vi.fn(),
}))

const mockUseClasses = vi.mocked(useClasses)
const mockUseClass = vi.mocked(useClass)
const mockUseAcademicPeriods = vi.mocked(useAcademicPeriods)
const mockUseClassAssessments = vi.mocked(useClassAssessments)
const mockUseCreateAssessment = vi.mocked(useCreateAssessment)
const mockUseSubjects = vi.mocked(useSubjects)
const mockUseAllTeachers = vi.mocked(useAllTeachers)

function makeClass(overrides: Partial<SchoolClass> & Pick<SchoolClass, 'id' | 'name'>): SchoolClass {
  return {
    schoolId: 'school-1',
    shift: 'manha',
    serieId: 'serie-1',
    academicYearId: 'year-2026',
    maxStudents: 35,
    studentCount: 12,
    serie: { id: 'serie-1', name: '1º Ano', educationLevel: { id: 'level-1', name: 'Ensino Fundamental', type: 'fundamental' } },
    academicYear: { id: 'year-2026', name: '2026', year: 2026 },
    teachers: [],
    students: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function makePeriod(overrides: Partial<AcademicPeriod> & Pick<AcademicPeriod, 'id' | 'name'>): AcademicPeriod {
  return {
    schoolId: 'school-1',
    academicYearId: 'year-2026',
    type: 'bimestre',
    order: 1,
    startDate: '2026-02-01',
    endDate: '2026-04-30',
    gradeClosingDate: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function makeAssessment(overrides: Partial<Assessment> & Pick<Assessment, 'id' | 'name'>): Assessment {
  return {
    schoolId: 'school-1',
    classId: 'class-a',
    subjectId: 'subject-math',
    academicPeriodId: 'period-1',
    teacherId: 'teacher-1',
    weight: '2',
    order: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

const classes = [
  makeClass({ id: 'class-a', name: '1º Ano A' }),
  makeClass({ id: 'class-b', name: '2º Ano B', shift: 'tarde', academicYearId: 'year-2026' }),
]

const periods = [
  makePeriod({ id: 'period-1', name: '1º Bimestre', order: 1 }),
  makePeriod({ id: 'period-2', name: '2º Bimestre', order: 2, startDate: '2026-05-01', endDate: '2026-07-15' }),
  makePeriod({ id: 'period-old', name: '1º Bimestre 2025', academicYearId: 'year-2025' }),
]

const assessments = [
  makeAssessment({ id: 'assessment-1', name: 'Prova de Matemática', academicPeriodId: 'period-1' }),
  makeAssessment({ id: 'assessment-2', name: 'Trabalho de Ciências', academicPeriodId: 'period-2', subjectId: 'subject-science' }),
]

const subjects: Subject[] = [
  { id: 'subject-math', schoolId: 'school-1', name: 'Matemática', code: null, weeklyHours: 5, createdAt: '2026-01-01T00:00:00.000Z' },
  { id: 'subject-science', schoolId: 'school-1', name: 'Ciências', code: null, weeklyHours: 3, createdAt: '2026-01-01T00:00:00.000Z' },
]

const createAssessmentMutate = vi.fn()

function mockQueries(overrides?: {
  classes?: Partial<ReturnType<typeof useClasses>>
  periods?: Partial<ReturnType<typeof useAcademicPeriods>>
  assessments?: Partial<ReturnType<typeof useClassAssessments>>
  teachers?: Partial<ReturnType<typeof useAllTeachers>>
}) {
  mockUseClasses.mockReturnValue({
    data: classes,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides?.classes,
  } as unknown as ReturnType<typeof useClasses>)
  mockUseClass.mockReturnValue({
    data: undefined,
  } as unknown as ReturnType<typeof useClass>)
  mockUseAcademicPeriods.mockReturnValue({
    data: periods,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides?.periods,
  } as unknown as ReturnType<typeof useAcademicPeriods>)
  mockUseClassAssessments.mockReturnValue({
    data: assessments,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
    ...overrides?.assessments,
  } as unknown as ReturnType<typeof useClassAssessments>)
  mockUseCreateAssessment.mockReturnValue({
    mutate: createAssessmentMutate,
    isPending: false,
  } as unknown as ReturnType<typeof useCreateAssessment>)
  mockUseSubjects.mockReturnValue({
    data: subjects,
  } as unknown as ReturnType<typeof useSubjects>)
  mockUseAllTeachers.mockReturnValue({
    data: [{ id: 'teacher-1', name: 'Professor Teste' }],
    ...overrides?.teachers,
  } as unknown as ReturnType<typeof useAllTeachers>)
}

beforeEach(() => {
  vi.clearAllMocks()
  mockQueries()
})

describe('OmrSetupDialog', () => {
  it('seleciona turma, período e prova e conclui com o contexto escolhido', () => {
    const onComplete = vi.fn()
    renderWithProviders(
      <OmrSetupDialog open onOpenChange={vi.fn()} onComplete={onComplete} />,
    )

    expect(screen.getByRole('heading', { name: 'Selecione a turma' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Continuar/ })).toBeDisabled()

    fireEvent.click(screen.getByRole('radio', { name: /1º Ano A/ }))
    expect(screen.getByRole('radio', { name: /1º Ano A/ })).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))

    expect(screen.getByRole('heading', { name: 'Selecione o período e a prova' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /1º Bimestre/ })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /1º Bimestre 2025/ })).not.toBeInTheDocument()
    expect(screen.getByText(/As provas cadastradas para a turma aparecerão aqui/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Iniciar leitura/ })).toBeDisabled()

    fireEvent.click(screen.getByRole('radio', { name: /1º Bimestre/ }))
    expect(screen.getByRole('radio', { name: /Prova de Matemática/ })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: /Trabalho de Ciências/ })).not.toBeInTheDocument()
    expect(screen.getByText('Matemática')).toBeInTheDocument()
    expect(screen.getByText('Peso 2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('radio', { name: /Prova de Matemática/ }))
    fireEvent.click(screen.getByRole('button', { name: /Iniciar leitura/ }))

    expect(onComplete).toHaveBeenCalledWith({
      classId: 'class-a',
      className: '1º Ano A',
      classShift: 'Manhã',
      periodId: 'period-1',
      periodName: '1º Bimestre',
      assessmentId: 'assessment-1',
      assessmentName: 'Prova de Matemática',
      subjectName: 'Matemática',
    })
  })

  it('volta para a etapa da turma mantendo a turma selecionada', () => {
    renderWithProviders(
      <OmrSetupDialog open onOpenChange={vi.fn()} onComplete={vi.fn()} />,
    )

    fireEvent.click(screen.getByRole('radio', { name: /1º Ano A/ }))
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    fireEvent.click(screen.getByRole('radio', { name: /1º Bimestre/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    expect(screen.getByRole('heading', { name: 'Selecione a turma' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /1º Ano A/ })).toBeChecked()
  })

  it('exibe orientação quando a turma não possui avaliações no período', () => {
    mockQueries({ assessments: { data: [] } })
    renderWithProviders(
      <OmrSetupDialog open onOpenChange={vi.fn()} onComplete={vi.fn()} />,
    )

    fireEvent.click(screen.getByRole('radio', { name: /1º Ano A/ }))
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    fireEvent.click(screen.getByRole('radio', { name: /1º Bimestre/ }))

    expect(screen.getByText('Nenhuma prova cadastrada neste período')).toBeInTheDocument()
    expect(screen.getByText(/Cadastre uma avaliação para esta turma/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Iniciar leitura/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Criar avaliação/ })).toBeInTheDocument()
  })

  it('cria uma avaliação diretamente pelo diálogo de leitura e a seleciona', async () => {
    mockQueries({ assessments: { data: [] } })
    createAssessmentMutate.mockImplementation((_input, options) => {
      options?.onSuccess?.({ id: 'assessment-new', name: 'Prova criada' })
    })
    renderWithProviders(
      <OmrSetupDialog open onOpenChange={vi.fn()} onComplete={vi.fn()} />,
    )

    fireEvent.click(screen.getByRole('radio', { name: /1º Ano A/ }))
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    fireEvent.click(screen.getByRole('radio', { name: /1º Bimestre/ }))
    fireEvent.click(screen.getByRole('button', { name: /Criar avaliação/ }))

    expect(screen.getByRole('heading', { name: 'Nova avaliação' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Nome da avaliação/i), { target: { value: 'Prova criada' } })
    fireEvent.change(screen.getByLabelText(/Peso/i), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar avaliação' }))

    expect(createAssessmentMutate).toHaveBeenCalledWith(
      {
        classId: 'class-a',
        subjectId: 'subject-science',
        academicPeriodId: 'period-1',
        teacherId: 'teacher-1',
        name: 'Prova criada',
        weight: 2,
      },
      expect.any(Object),
    )
  })

  it('exibe estado vazio quando não há turmas cadastradas', () => {
    mockQueries({ classes: { data: [] } })
    renderWithProviders(
      <OmrSetupDialog open onOpenChange={vi.fn()} onComplete={vi.fn()} />,
    )

    expect(screen.getByText('Nenhuma turma cadastrada')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Continuar/ })).toBeDisabled()
  })

  it('reabre com a seleção atual preenchida', () => {
    renderWithProviders(
      <OmrSetupDialog
        open
        onOpenChange={vi.fn()}
        onComplete={vi.fn()}
        initialContext={{
          classId: 'class-b',
          className: '2º Ano B',
          classShift: 'Tarde',
          periodId: 'period-2',
          periodName: '2º Bimestre',
          assessmentId: 'assessment-2',
          assessmentName: 'Trabalho de Ciências',
          subjectName: 'Ciências',
        }}
      />,
    )

    expect(screen.getByRole('radio', { name: /2º Ano B/ })).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: /Continuar/ }))
    expect(screen.getByRole('radio', { name: /2º Bimestre/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /Trabalho de Ciências/ })).toBeChecked()
    expect(screen.getByRole('button', { name: /Iniciar leitura/ })).toBeEnabled()
  })
})
