import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../render'
import { StandaloneQuestionDialog } from '../../../features/exams/components/StandaloneQuestionDialog'

const topic = { id: 't-1', schoolId: 'school-1', subjectId: 's-1', subjectName: 'Português', serieId: null, serieName: null, code: 'D01', name: 'Inferência' }

describe('StandaloneQuestionDialog', () => {
  it('criar assunto dentro da avulsa não inclui a questão na lista', async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onParentSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())

    renderWithProviders(
      <form onSubmit={onParentSubmit}>
        <StandaloneQuestionDialog
          subjectId="s-1"
          subjectName="Português"
          topics={[topic]}
          onClose={() => undefined}
          onSave={onSave}
        />
      </form>,
      {
        mockAuth: { payload: { userId: 'teacher-1', schoolId: 'school-1', role: 'professor', name: 'Ana' } },
        mockApi: {
          get: async (url) => ({ data: { data: url === '/topics/series' ? [] : [] } }),
          post: async () => ({ data: { message: 'Assunto criado com sucesso.', data: { ...topic, id: 't-2', name: 'Coesão' } } }),
        },
      },
    )

    await user.click(screen.getByRole('button', { name: 'Criar assunto' }))
    await user.type(screen.getByLabelText('Nome do assunto'), 'Coesão')
    await user.click(screen.getByRole('button', { name: 'Criar assunto' }))

    expect(await screen.findByRole('button', { name: 'Criar assunto' })).toBeInTheDocument()
    expect(onSave).not.toHaveBeenCalled()
    expect(onParentSubmit).not.toHaveBeenCalled()
  })
})
