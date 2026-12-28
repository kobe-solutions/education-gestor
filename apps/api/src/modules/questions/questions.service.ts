import {
  createQuestionRepository,
  createTopicRepository,
  findDuplicateTopicRepository,
  findQuestionRepository,
  findTopicRepository,
  listQuestionAuthorsRepository,
  listQuestionsRepository,
  listTopicsRepository,
  subjectExistsRepository,
  updateOwnQuestionRepository,
} from './questions.repository'
import type { CreateTopicInput, ListQuestionsQuery, SaveQuestionInput } from './questions.schema'

export async function listTopicsService(schoolId: string, subjectId?: string) {
  return listTopicsRepository(schoolId, subjectId)
}

export async function createTopicService(schoolId: string, input: CreateTopicInput) {
  const data = {
    subjectId: input.subjectId,
    code: input.code || null,
    name: input.name,
  }
  if (!(await subjectExistsRepository(schoolId, data.subjectId))) throw new Error('Subject not found')
  if (await findDuplicateTopicRepository(schoolId, data)) throw new Error('Topic already exists')

  let id: string
  try {
    const topic = await createTopicRepository({ ...data, schoolId })
    id = topic.id
  } catch (error) {
    if (error && typeof error === 'object') {
      const databaseError = error as { code?: string; constraint?: string }
      if (
        databaseError.code === '23505' &&
        ['topics_school_subject_name_unique', 'topics_school_subject_code_unique'].includes(databaseError.constraint ?? '')
      ) {
        throw new Error('Topic already exists')
      }
    }
    throw error
  }
  return findTopicRepository(schoolId, id)
}

/** `viewerTeacherId` só é informado para professores; o gestor vê todas as questões da escola. */
export async function listQuestionsService(schoolId: string, query: ListQuestionsQuery, viewerTeacherId?: string) {
  return listQuestionsRepository(schoolId, query, viewerTeacherId)
}

export async function listQuestionAuthorsService(schoolId: string, viewerTeacherId?: string) {
  return listQuestionAuthorsRepository(schoolId, viewerTeacherId)
}

export async function getQuestionService(schoolId: string, id: string, viewerTeacherId?: string) {
  const question = await findQuestionRepository(schoolId, id, viewerTeacherId)
  if (!question) throw new Error('Question not found')
  return question
}

async function ensureTopicExists(schoolId: string, topicId: string) {
  if (!(await findTopicRepository(schoolId, topicId))) throw new Error('Topic not found')
}

export async function createQuestionService(schoolId: string, authorId: string, input: SaveQuestionInput) {
  await ensureTopicExists(schoolId, input.topicId)
  const { id } = await createQuestionRepository({
    ...input,
    explanation: input.explanation || null,
    schoolId,
    authorId,
  })
  return getQuestionService(schoolId, id)
}

export async function updateQuestionService(schoolId: string, id: string, authorId: string, input: SaveQuestionInput) {
  await ensureTopicExists(schoolId, input.topicId)
  const updated = await updateOwnQuestionRepository(schoolId, id, authorId, {
    ...input,
    explanation: input.explanation || null,
  })
  if (!updated) throw new Error('Question not found')
  return getQuestionService(schoolId, id)
}

export async function shareQuestionService(schoolId: string, id: string, authorId: string, shared: boolean) {
  const updated = await updateOwnQuestionRepository(schoolId, id, authorId, { shared })
  if (!updated) throw new Error('Question not found')
  return getQuestionService(schoolId, id)
}

export async function deleteQuestionService(schoolId: string, id: string, authorId: string) {
  const deleted = await updateOwnQuestionRepository(schoolId, id, authorId, { deletedAt: new Date() })
  if (!deleted) throw new Error('Question not found')
}
