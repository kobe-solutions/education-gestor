import { describe, expect, it } from 'vitest'
import {
  assignStudentNumbers,
  sortStudentsAlphabetically,
} from '../../modules/classes/studentNumbers'

describe('studentNumbers', () => {
  it('ordena em pt-BR e numera a partir de 1', () => {
    const students = [
      { id: '3', name: 'Zélia Martins' },
      { id: '1', name: 'Álvaro Costa' },
      { id: '2', name: 'Beatriz Rocha' },
    ]

    expect(assignStudentNumbers(students)).toEqual([
      { id: '1', name: 'Álvaro Costa', studentNumber: 1 },
      { id: '2', name: 'Beatriz Rocha', studentNumber: 2 },
      { id: '3', name: 'Zélia Martins', studentNumber: 3 },
    ])
  })

  it('desempata nomes iguais pelo id para manter a ordem determinística', () => {
    const students = [
      { id: 'b', name: 'Ana Lima' },
      { id: 'a', name: 'Ana Lima' },
    ]

    expect(sortStudentsAlphabetically(students).map((student) => student.id)).toEqual(['a', 'b'])
    expect(assignStudentNumbers(students).map((student) => student.studentNumber)).toEqual([1, 2])
  })

  it('não altera a lista original', () => {
    const students = [
      { id: 'b', name: 'Bruno' },
      { id: 'a', name: 'Ana' },
    ]

    assignStudentNumbers(students)

    expect(students.map((student) => student.name)).toEqual(['Bruno', 'Ana'])
  })
})
