import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../modules/academicYears/academicYears.repository', () => ({
  findAllAcademicYearsRepository: vi.fn(),
  findAcademicYearByIdRepository: vi.fn(),
  findActiveAcademicYearRepository: vi.fn(),
  createAcademicYearRepository: vi.fn(),
  updateAcademicYearRepository: vi.fn(),
  updateAcademicYearStatusRepository: vi.fn(),
  activateAcademicYearRepository: vi.fn(),
  deleteAcademicYearRepository: vi.fn(),
}))

import * as repository from '../../modules/academicYears/academicYears.repository'
import { activateAcademicYearService } from '../../modules/academicYears/academicYears.service'

const year = (id: string, status: 'planning' | 'active' | 'closed') => ({
  id,
  schoolId: 'school-id',
  year: 2027,
  name: '2027',
  startDate: '2027-02-01',
  endDate: '2027-12-15',
  status,
})

describe('activateAcademicYearService', () => {
  beforeEach(() => vi.resetAllMocks())

  it('não ativa outro ano sem autorização para encerrar o atual', async () => {
    vi.mocked(repository.findAcademicYearByIdRepository).mockResolvedValue(year('new', 'planning') as never)
    vi.mocked(repository.findActiveAcademicYearRepository).mockResolvedValue(year('current', 'active') as never)

    await expect(activateAcademicYearService('school-id', 'new', {
      closeActiveYear: false,
      copyClassesFromYearId: undefined,
    })).rejects.toThrow('Já existe um ano letivo ativo nesta escola')
    expect(repository.activateAcademicYearRepository).not.toHaveBeenCalled()
  })

  it('ativa encerrando o atual e copiando turmas da origem', async () => {
    vi.mocked(repository.findAcademicYearByIdRepository).mockResolvedValue(year('new', 'planning') as never)
    vi.mocked(repository.findActiveAcademicYearRepository).mockResolvedValue(year('current', 'active') as never)
    vi.mocked(repository.activateAcademicYearRepository).mockResolvedValue({
      year: year('new', 'active'),
      copiedClasses: 3,
    } as never)

    const result = await activateAcademicYearService('school-id', 'new', {
      closeActiveYear: true,
      copyClassesFromYearId: 'current',
    })

    expect(result.copiedClasses).toBe(3)
    expect(repository.activateAcademicYearRepository).toHaveBeenCalledWith('school-id', 'new', {
      closeActiveYear: true,
      copyClassesFromYearId: 'current',
    })
  })

  it('permite reativar ano encerrado quando não há outro ativo', async () => {
    vi.mocked(repository.findAcademicYearByIdRepository).mockResolvedValue(year('old', 'closed') as never)
    vi.mocked(repository.findActiveAcademicYearRepository).mockResolvedValue(undefined as never)
    vi.mocked(repository.activateAcademicYearRepository).mockResolvedValue({
      year: year('old', 'active'),
      copiedClasses: 0,
    } as never)

    await expect(activateAcademicYearService('school-id', 'old', {
      closeActiveYear: false,
      copyClassesFromYearId: undefined,
    })).resolves.toMatchObject({ year: { status: 'active' }, copiedClasses: 0 })
  })
})
