import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../modules/questions/questions.repository')

import * as repository from '../../modules/questions/questions.repository'
import {
  createQuestionService,
  createTopicService,
  deleteQuestionService,
  getQuestionService,
  shareQuestionService,
  updateQuestionService,
} from '../../modules/questions/questions.service'

const schoolId = 'school-id'
const teacherId = 'teacher-id'
const input = {
  topicId: 'topic-id',
  statement: 'Quanto é 2 + 2?',
  statementImages: [],
  alternatives: ['3', '4'],
  alternativeImages: [null, null],
  correctIndex: 1,
  explanation: '',
  difficulty: 'medium' as const,
  shared: false,
}

beforeEach(() => vi.resetAllMocks())

describe('questions services', () => {
  it('cria a questão em nome do professor e da escola', async () => {
    vi.mocked(repository.findTopicRepository).mockResolvedValue({ id: 'topic-id', subjectId: 'subject-id' } as never)
    vi.mocked(repository.teacherTeachesSubjectRepository).mockResolvedValue(true)
    vi.mocked(repository.createQuestionRepository).mockResolvedValue({ id: 'question-id' })
    vi.mocked(repository.findQuestionRepository).mockResolvedValue({ id: 'question-id' } as never)

    await createQuestionService(schoolId, teacherId, input)

    expect(repository.createQuestionRepository).toHaveBeenCalledWith({
      ...input,
      explanation: null,
      statementImages: [],
      alternativeImages: [null, null],
      schoolId,
      authorId: teacherId,
    })
  })

  it('recusa assunto de outra escola ao criar e ao editar', async () => {
    vi.mocked(repository.findTopicRepository).mockResolvedValue(undefined as never)

    await expect(createQuestionService(schoolId, teacherId, input)).rejects.toThrow('Topic not found')
    await expect(updateQuestionService(schoolId, 'question-id', teacherId, input)).rejects.toThrow('Topic not found')
    expect(repository.createQuestionRepository).not.toHaveBeenCalled()
    expect(repository.updateOwnQuestionRepository).not.toHaveBeenCalled()
  })

  it('não altera, compartilha nem exclui questão de outro autor', async () => {
    vi.mocked(repository.findTopicRepository).mockResolvedValue({ id: 'topic-id' } as never)
    vi.mocked(repository.updateOwnQuestionRepository).mockResolvedValue(undefined as never)

    await expect(updateQuestionService(schoolId, 'question-id', teacherId, input)).rejects.toThrow('Question not found')
    await expect(shareQuestionService(schoolId, 'question-id', teacherId, true)).rejects.toThrow('Question not found')
    await expect(deleteQuestionService(schoolId, 'question-id', teacherId)).rejects.toThrow('Question not found')
  })

  it('não mostra questão que o professor não pode ver', async () => {
    vi.mocked(repository.findQuestionRepository).mockResolvedValue(undefined as never)

    await expect(getQuestionService(schoolId, 'question-id', teacherId)).rejects.toThrow('Question not found')
    expect(repository.findQuestionRepository).toHaveBeenCalledWith(schoolId, 'question-id', teacherId)
  })

  it('valida disciplina, série e duplicidade ao criar assunto', async () => {
    const topic = { subjectId: 'subject-id', code: 'D01', name: 'Inferência' }

    vi.mocked(repository.subjectExistsRepository).mockResolvedValue(false)
    await expect(createTopicService(schoolId, topic)).rejects.toThrow('Subject not found')

    vi.mocked(repository.subjectExistsRepository).mockResolvedValue(true)
    vi.mocked(repository.findDuplicateTopicRepository).mockResolvedValue({ id: 'other' })
    await expect(createTopicService(schoolId, topic)).rejects.toThrow('Topic already exists')
    expect(repository.createTopicRepository).not.toHaveBeenCalled()
  })

  it.each(['topics_school_subject_name_unique', 'topics_school_subject_code_unique'])(
    'converte colisão concorrente no índice %s em conflito de assunto', async (constraint) => {
    vi.mocked(repository.subjectExistsRepository).mockResolvedValue(true)
    vi.mocked(repository.findDuplicateTopicRepository).mockResolvedValue(undefined as never)
    vi.mocked(repository.createTopicRepository).mockRejectedValue({
      code: '23505',
      constraint,
    })

    await expect(createTopicService(schoolId, { subjectId: 'subject-id', name: 'Inferência' }))
      .rejects.toThrow('Topic already exists')
    },
  )
})
