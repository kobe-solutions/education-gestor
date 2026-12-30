import { describe, expect, it } from 'vitest'
import { findPromotionDestination } from '../../modules/academicYears/promotionRules'

const destinationClasses = [
  { id: 'morning-full', name: '6A', serieId: 'serie-6', shift: 'Manhã', maxStudents: 2 },
  { id: 'morning-b', name: '6B', serieId: 'serie-6', shift: 'Manhã', maxStudents: 3 },
  { id: 'afternoon', name: '6C', serieId: 'serie-6', shift: 'Tarde', maxStudents: 3 },
  { id: 'wrong-series', name: '7A', serieId: 'serie-7', shift: 'Manhã', maxStudents: 3 },
]

describe('findPromotionDestination', () => {
  it('seleciona uma turma com vaga da série seguinte no mesmo turno', () => {
    const target = findPromotionDestination(
      destinationClasses,
      new Map([['morning-full', 2], ['morning-b', 1], ['afternoon', 0]]),
      'serie-6',
      'Manhã',
    )

    expect(target?.id).toBe('morning-b')
  })

  it('não move o aluno para outro turno quando não há vaga no turno de origem', () => {
    const target = findPromotionDestination(
      destinationClasses,
      new Map([['morning-full', 2], ['morning-b', 3], ['afternoon', 0]]),
      'serie-6',
      'Manhã',
    )

    expect(target).toBeUndefined()
  })

  it('não escolhe turma de outra série', () => {
    const target = findPromotionDestination(
      destinationClasses,
      new Map(),
      'serie-6',
      'Manhã',
    )

    expect(target?.serieId).toBe('serie-6')
  })
})
