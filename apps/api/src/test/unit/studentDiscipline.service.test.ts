import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../modules/studentDiscipline/studentDiscipline.repository')

import * as repository from '../../modules/studentDiscipline/studentDiscipline.repository'
import {
  createStudentOccurrenceService,
  createStudentWarningService,
  listStudentOccurrencesService,
  listStudentWarningsService,
} from '../../modules/studentDiscipline/studentDiscipline.service'

const schoolId = 'school-id'
const studentId = 'student-id'

beforeEach(() => vi.clearAllMocks())

describe('studentDiscipline services', () => {
  it('registra advertência vinculada ao aluno e escola', async () => {
    vi.mocked(repository.findActiveStudentRepository).mockResolvedValue({ id: studentId })
    vi.mocked(repository.createStudentWarningRepository).mockResolvedValue({ id: 'warning-id' } as never)
    const input = { title: 'Advertência', description: 'Descrição', severity: 'suspensao' as const }

    await createStudentWarningService(schoolId, studentId, input)

    expect(repository.createStudentWarningRepository).toHaveBeenCalledWith({ ...input, schoolId, studentId })
  })

  it('não permite registrar ocorrência se o aluno não pertence à escola', async () => {
    vi.mocked(repository.findActiveStudentRepository).mockResolvedValue(undefined as never)

    await expect(createStudentOccurrenceService(schoolId, studentId, {
      title: 'Saída antecipada', description: 'Responsável buscou o aluno.',
    })).rejects.toThrow('Student not found')
    expect(repository.createStudentOccurrenceRepository).not.toHaveBeenCalled()
  })

  it('lista advertências somente após validar o aluno', async () => {
    vi.mocked(repository.findActiveStudentRepository).mockResolvedValue({ id: studentId })
    vi.mocked(repository.listStudentWarningsRepository).mockResolvedValue([])

    await listStudentWarningsService(schoolId, studentId)

    expect(repository.listStudentWarningsRepository).toHaveBeenCalledWith(schoolId, studentId)
  })

  it('lista ocorrências somente após validar o aluno', async () => {
    vi.mocked(repository.findActiveStudentRepository).mockResolvedValue({ id: studentId })
    vi.mocked(repository.listStudentOccurrencesRepository).mockResolvedValue([])

    await listStudentOccurrencesService(schoolId, studentId)

    expect(repository.listStudentOccurrencesRepository).toHaveBeenCalledWith(schoolId, studentId)
  })
})
