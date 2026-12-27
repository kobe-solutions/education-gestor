import {
  createQuestionRepository,
  createTopicRepository,
  findDuplicateTopicRepository,
  findQuestionRepository,
  findTopicRepository,
  listQuestionAuthorsRepository,
  listQuestionsRepository,
  listTopicSeriesRepository,
  listTopicSummariesRepository,
  listTopicsRepository,
  serieExistsRepository,
  subjectExistsRepository,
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

export async function listTopicSeriesService(schoolId: string) {
  return listTopicSeriesRepository(schoolId)
}

export async function createTopicService(schoolId: string, input: CreateTopicInput) {
  const data = {
    subjectId: input.subjectId,
    serieId: input.serieId ?? null,
    code: input.code || null,
    name: input.name,
  }
  if (!(await subjectExistsRepository(schoolId, data.subjectId))) throw new Error('Subject not found')
  if (data.serieId && !(await serieExistsRepository(schoolId, data.serieId))) throw new Error('Serie not found')
  if (await findDuplicateTopicRepository(schoolId, data)) throw new Error('Topic already exists')

  const { id } = await createTopicRepository({ ...data, schoolId })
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
  const data = normalizeQuestionInput(schoolId, authorId, input)
  const { id } = await createQuestionRepository({ ...data, schoolId, authorId })
  return getQuestionService(schoolId, id)
}

export async function updateQuestionService(schoolId: string, id: string, authorId: string, input: SaveQuestionInput) {
  await ensureTopicExists(schoolId, input.topicId)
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
