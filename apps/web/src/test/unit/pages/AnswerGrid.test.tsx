import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import type { ExamQuestion, ExamStudentAnswers } from '@education-gestor/types'
import { AnswerGrid } from '../../../features/exams/components/AnswerGrid'
import { renderWithProviders } from '../../render'

const questions: ExamQuestion[] = [1, 2].map((number) => ({
  id: `q${number}`, number, topicId: 't1', topicCode: 'D01', topicName: 'Frações', alternativeCount: 4,
  correctIndex: 0, questionId: null, statement: null, statementImages: [], alternatives: null, alternativeImages: [], explanation: null, difficulty: null,
}))
const students: ExamStudentAnswers[] = [
  { studentId: 's1', studentName: 'Aluno Um', status: 'pending', answers: [] },
  { studentId: 's2', studentName: 'Aluno Dois', status: 'absent', answers: [] },
  { studentId: 's3', studentName: 'Aluno Três', status: 'pending', answers: [] },
]
const put = vi.fn()

function cell(student: string, question: number) {
  return screen.getByRole<HTMLInputElement>('textbox', { name: new RegExp(`^${student}, questão ${question},`) })
}

beforeEach(() => {
  put.mockReset()
  put.mockResolvedValue({ data: { data: { students } } })
  renderWithProviders(
    <AnswerGrid examId="e1" classId="c1" questions={questions} students={students} />,
    { mockApi: { put } },
  )
})

describe('AnswerGrid', () => {
  it('aceita só letras da questão e X, e avança para a próxima célula', () => {
    cell('Aluno Um', 1).focus()
    fireEvent.change(cell('Aluno Um', 1), { target: { value: 'e' } })
    expect(cell('Aluno Um', 1)).toHaveValue('')

    fireEvent.change(cell('Aluno Um', 1), { target: { value: 'b' } })
    expect(cell('Aluno Um', 1)).toHaveValue('B')
    expect(cell('Aluno Um', 2)).toHaveFocus()
    expect(screen.getByRole('row', { name: /Aluno Um/ })).toHaveTextContent('0,0')

    fireEvent.change(cell('Aluno Um', 2), { target: { value: 'x' } })
    expect(cell('Aluno Um', 2)).toHaveValue('X')
    expect(cell('Aluno Três', 1)).toHaveFocus()
  })

  it('pula o aluno ausente ao usar Enter e setas', () => {
    cell('Aluno Um', 1).focus()
    fireEvent.keyDown(cell('Aluno Um', 1), { key: 'Enter' })
    expect(cell('Aluno Três', 1)).toHaveFocus()
    fireEvent.keyDown(cell('Aluno Três', 1), { key: 'ArrowUp' })
    expect(cell('Aluno Um', 1)).toHaveFocus()
  })

  it('avisa que marcar ausente descarta as letras e tira a nota', async () => {
    fireEvent.change(cell('Aluno Um', 1), { target: { value: 'a' } })
    expect(screen.getByRole('row', { name: /Aluno Um/ })).toHaveTextContent('5,0')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Aluno Um, ausente' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Aluno Um')
    expect(cell('Aluno Um', 1)).toBeDisabled()
    expect(screen.getByRole('row', { name: /Aluno Um/ })).toHaveTextContent('–')

    fireEvent.click(screen.getByRole('button', { name: 'Salvar respostas' }))
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(put.mock.calls[0][1]).toEqual({ students: [{ studentId: 's1', status: 'absent', answers: [] }] })
  })

  it('apagar todas as letras volta o aluno para sem respostas lançadas', async () => {
    fireEvent.change(cell('Aluno Um', 1), { target: { value: 'a' } })
    fireEvent.change(cell('Aluno Um', 1), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar respostas' }))
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(put.mock.calls[0][1]).toEqual({ students: [{ studentId: 's1', status: 'pending', answers: [] }] })
  })

  it('salva só os alunos alterados, com branco e anulada separados', async () => {
    fireEvent.change(cell('Aluno Um', 2), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar respostas' }))
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(put.mock.calls[0].slice(0, 2)).toEqual(['/exams/e1/classes/c1/answers', {
      students: [{
        studentId: 's1', status: 'present', answers: [
          { examQuestionId: 'q1', status: 'blank', selectedIndex: null },
          { examQuestionId: 'q2', status: 'invalid', selectedIndex: null },
        ],
      }],
    }])
  })
})
