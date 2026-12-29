import {
  createQuestionRepository,
  createTopicRepository,
  findDuplicateTopicRepository,
  findQuestionRepository,
  findTopicRepository,
  listQuestionAuthorsRepository,
  listQuestionsRepository,
  listTopicSummariesRepository,
  listTopicsRepository,
  subjectExistsRepository,
  teacherTeachesSubjectRepository,
  updateOwnQuestionRepository,
} from './questions.repository'
import type { CreateTopicInput, ListQuestionsQuery, SaveQuestionInput } from './questions.schema'
import { assertQuestionImageUrls, prepareQuestionImages } from './questions.images'

function normalizeQuestionInput(schoolId: string, authorId: string, input: SaveQuestionInput) {
  const images = prepareQuestionImages(input)
  assertQuestionImageUrls([...images.statementImages, ...images.alternativeImages], schoolId, authorId)
  return { ...input, explanation: input.explanation || null, ...images }
}

export async function listTopicsService(schoolId: string, subjectId?: string) {
  return listTopicsRepository(schoolId, subjectId)
}

export async function listTopicSummariesService(schoolId: string, subjectId?: string, viewerTeacherId?: string) {
  return listTopicSummariesRepository(schoolId, subjectId, viewerTeacherId)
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
  const topic = await findTopicRepository(schoolId, topicId)
  if (!topic) throw new Error('Topic not found')
  return topic
}

async function ensureTeacherTeachesTopic(schoolId: string, teacherId: string, topicId: string) {
  const topic = await ensureTopicExists(schoolId, topicId)
  if (!(await teacherTeachesSubjectRepository(schoolId, teacherId, topic.subjectId))) {
    throw new Error('Subject not taught by teacher')
  }
  return topic
}

export async function createQuestionService(schoolId: string, authorId: string, input: SaveQuestionInput) {
  await ensureTeacherTeachesTopic(schoolId, authorId, input.topicId)
  const data = normalizeQuestionInput(schoolId, authorId, input)
  const { id } = await createQuestionRepository({ ...data, schoolId, authorId })
  return getQuestionService(schoolId, id)
}

export async function updateQuestionService(schoolId: string, id: string, authorId: string, input: SaveQuestionInput) {
  const nextTopic = await ensureTopicExists(schoolId, input.topicId)
  const currentQuestion = await findQuestionRepository(schoolId, id, authorId)
  if (!currentQuestion || currentQuestion.authorId !== authorId) throw new Error('Question not found')
  if (currentQuestion.subjectId !== nextTopic.subjectId) {
    await ensureTeacherTeachesTopic(schoolId, authorId, input.topicId)
  }
  const data = normalizeQuestionInput(schoolId, authorId, input)
  const updated = await updateOwnQuestionRepository(schoolId, id, authorId, data)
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
