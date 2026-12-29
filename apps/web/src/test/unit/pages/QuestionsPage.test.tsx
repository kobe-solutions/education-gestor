import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import type { Question } from '@education-gestor/types'
import { renderWithProviders } from '../../render'
import { QuestionsPage } from '../../../features/questions/pages/QuestionsPage'

function makeQuestion(overrides: Partial<Question>): Question {
  return {
    id: 'q-1', schoolId: 'school-1', topicId: 't-1', topicCode: 'D01', topicName: 'Inferência',
    subjectId: 's-1', subjectName: 'Português', serieName: null, authorId: 'teacher-1', authorName: 'Ana',
    statement: 'Enunciado', statementImages: [], alternatives: ['Um', 'Dois'], alternativeImages: [null, null], correctIndex: 0, explanation: null, difficulty: null, shared: true,
    createdAt: '2026-12-25T12:00:00Z', updatedAt: '2026-12-25T12:00:00Z', ...overrides,
  }
}

function renderAs(role: 'gestor' | 'professor', questions: Question[]) {
  renderWithProviders(<QuestionsPage />, {
    mockAuth: { payload: { userId: role === 'professor' ? 'teacher-1' : 'gestor-1', schoolId: 'school-1', role, name: 'Ana' } },
    mockApi: {
      get: async (url) => ({ data: { data: url === '/questions' ? { data: questions, total: questions.length } : [] } }),
    },
  })
}

describe('QuestionsPage', () => {
  it('permite ao professor gerenciar só as próprias questões', async () => {
    renderAs('professor', [makeQuestion({}), makeQuestion({ id: 'q-2', authorId: 'teacher-2', authorName: 'Bruno' })])
    expect(await screen.findByText(/Criada por Bruno/)).toBeInTheDocument()
    expect(screen.getByText(/Criada por você/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Excluir' })).toHaveLength(1)
    expect(screen.getByText('Nova questão')).toBeInTheDocument()
  })

  it('mostra as questões ao gestor somente para consulta', async () => {
    renderAs('gestor', [makeQuestion({ shared: false })])
    expect(await screen.findByText(/Criada por Ana/)).toBeInTheDocument()
    expect(screen.getByText('Não compartilhada')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Excluir' })).toBeNull()
    expect(screen.queryByText('Nova questão')).toBeNull()
  })
})
