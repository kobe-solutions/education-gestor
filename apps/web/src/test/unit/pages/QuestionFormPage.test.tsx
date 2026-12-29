import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../render'
import { QuestionFormPage } from '../../../features/questions/pages/QuestionFormPage'

const subject = { id: 's-1', schoolId: 'school-1', name: 'Português', code: null, weeklyHours: 4, createdAt: '2026-12-01T00:00:00Z' }
const topic = { id: 't-1', schoolId: 'school-1', subjectId: 's-1', subjectName: 'Português', serieId: null, serieName: null, code: 'D01', name: 'Inferência' }

describe('QuestionFormPage', () => {
  it('salvar e criar outra mantém assunto e dificuldade e limpa o enunciado', async () => {
    const user = userEvent.setup()
    renderWithProviders(<QuestionFormPage />, {
      initialRoute: '/questions/new?subjectId=s-1&topicId=t-1',
      mockAuth: { payload: { userId: 'teacher-1', schoolId: 'school-1', role: 'professor', name: 'Ana' } },
      mockApi: {
        get: async (url) => {
          if (url === '/subjects') return { data: { data: [subject] } }
          if (url === '/topics') return { data: { data: [topic] } }
          return { data: { data: [] } }
        },
        post: async () => ({ data: { message: 'Questão criada com sucesso.', data: { id: 'q-1' } } }),
      },
    })

    await screen.findByRole('radio', { name: 'Média' })
    await user.click(screen.getByRole('radio', { name: 'Média' }))
    await user.type(screen.getByLabelText('Enunciado'), 'Qual é a ideia principal?')
    await user.type(screen.getByLabelText('Texto da alternativa A'), 'Primeira')
    await user.type(screen.getByLabelText('Texto da alternativa B'), 'Segunda')
    await user.type(screen.getByLabelText('Texto da alternativa C'), 'Terceira')
    await user.type(screen.getByLabelText('Texto da alternativa D'), 'Quarta')
    await user.click(screen.getByRole('radio', { name: 'Alternativa A é a correta' }))
    await user.click(screen.getByRole('button', { name: 'Salvar e criar outra' }))

    expect(await screen.findByText('Questão salva. Escreva a próxima.')).toBeInTheDocument()
    expect(screen.getByLabelText('Enunciado')).toHaveValue('')
    expect(screen.getByRole('radio', { name: 'Média' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('combobox', { name: 'Assunto' })).toHaveTextContent('D01 · Inferência')
  })
})
