import type { FastifyInstance, FastifyRequest } from 'fastify'
import { errorHandler } from '../../lib/responseHandlers'
import { extFromMime, validateImageFile } from '../../lib/validators'
import { authenticate } from '../../middlewares/auth'
import { injectTenant } from '../../middlewares/tenant'
import { authorizeRoles, type TenantPayload } from '../../middlewares/authorize'
import { getSchoolId } from '../../lib/routeHelpers'
import { handleRouteError, successHandler, type RouteErrorMapping } from '../../lib/responseHandlers'
import { logAudit } from '../../lib/audit'
import {
  createTopicSchema,
  listQuestionsQuerySchema,
  listTopicsQuerySchema,
  questionParamsSchema,
  saveQuestionSchema,
  shareQuestionSchema,
} from './questions.schema'
import {
  createQuestionService,
  createTopicService,
  deleteQuestionService,
  getQuestionService,
  listQuestionAuthorsService,
  listQuestionsService,
  listTopicSeriesService,
  listTopicSummariesService,
  listTopicsService,
  shareQuestionService,
  updateQuestionService,
} from './questions.service'
import { uploadQuestionImageService } from './questions.images'

const readAccess = [authenticate, injectTenant, authorizeRoles(['gestor', 'professor'])]
const teacherAccess = [authenticate, injectTenant, authorizeRoles(['professor'])]

const QUESTION_ERRORS: RouteErrorMapping[] = [
  { message: 'Question not found', status: 404, responseMessage: 'Questão não encontrada.' },
  { message: 'Topic not found', status: 404, responseMessage: 'O assunto informado não foi encontrado.' },
]

function getViewerTeacherId(request: FastifyRequest) {
  const user = request.user as TenantPayload
  return user.role === 'professor' ? user.userId : undefined
}

function getAuditContext(request: FastifyRequest) {
  const user = request.user as TenantPayload
  return { userId: user.userId, userRole: user.role, schoolId: getSchoolId(request) }
}

export async function questionsRoutes(app: FastifyInstance) {
  app.get('/topics', { preHandler: readAccess }, async (request, reply) => {
    try {
      const { subjectId } = listTopicsQuerySchema.parse(request.query)
      const topics = await listTopicsService(getSchoolId(request), subjectId)
      return successHandler(reply, 'Assuntos carregados com sucesso.', 200, topics)
    } catch (error) {
      return handleRouteError(reply, error, 'Os filtros de assunto são inválidos.')
    }
  })

  app.get('/topics/summary', { preHandler: readAccess }, async (request, reply) => {
    try {
      const { subjectId } = listTopicsQuerySchema.parse(request.query)
      const topics = await listTopicSummariesService(getSchoolId(request), subjectId, getViewerTeacherId(request))
      return successHandler(reply, 'Assuntos carregados com sucesso.', 200, topics)
    } catch (error) {
      return handleRouteError(reply, error, 'Os filtros de assunto são inválidos.')
    }
  })

  // GET /series é restrito à gestão; aqui o professor recebe só os nomes para classificar o assunto.
  app.get('/topics/series', { preHandler: readAccess }, async (request, reply) => {
    try {
      const series = await listTopicSeriesService(getSchoolId(request))
      return successHandler(reply, 'Séries carregadas com sucesso.', 200, series)
    } catch (error) {
      return handleRouteError(reply, error, 'Não foi possível carregar as séries.')
    }
  })

  // O gestor também cria assuntos, porque cadastra provas.
  app.post('/topics', { preHandler: readAccess }, async (request, reply) => {
    try {
      const topic = await createTopicService(getSchoolId(request), createTopicSchema.parse(request.body))
      await logAudit(getAuditContext(request), 'CREATE', 'topic', topic.id)
      return successHandler(reply, 'Assunto criado com sucesso.', 201, topic)
    } catch (error) {
      return handleRouteError(reply, error, 'Os dados do assunto são inválidos.', [
        { message: 'Subject not found', status: 404, responseMessage: 'A disciplina informada não foi encontrada.' },
        { message: 'Serie not found', status: 404, responseMessage: 'A série informada não foi encontrada.' },
        { message: 'Topic already exists', status: 409, responseMessage: 'Já existe um assunto com este nome ou código nesta disciplina e série.' },
      ])
    }
  })

  app.get('/questions', { preHandler: readAccess }, async (request, reply) => {
    try {
      const query = listQuestionsQuerySchema.parse(request.query)
      const result = await listQuestionsService(getSchoolId(request), query, getViewerTeacherId(request))
      return successHandler(reply, 'Questões carregadas com sucesso.', 200, result)
    } catch (error) {
      return handleRouteError(reply, error, 'Os filtros das questões são inválidos.')
    }
  })

  app.get('/questions/authors', { preHandler: readAccess }, async (request, reply) => {
    try {
      const authors = await listQuestionAuthorsService(getSchoolId(request), getViewerTeacherId(request))
      return successHandler(reply, 'Autores carregados com sucesso.', 200, authors)
    } catch (error) {
      return handleRouteError(reply, error, 'Não foi possível carregar os autores.')
    }
  })

  app.get('/questions/:id', { preHandler: readAccess }, async (request, reply) => {
    try {
      const { id } = questionParamsSchema.parse(request.params)
      const question = await getQuestionService(getSchoolId(request), id, getViewerTeacherId(request))
      return successHandler(reply, 'Questão carregada com sucesso.', 200, question)
    } catch (error) {
      return handleRouteError(reply, error, 'Questão inválida.', QUESTION_ERRORS)
    }
  })

  app.post('/questions/images', { preHandler: teacherAccess }, async (request, reply) => {
    try {
      const context = getAuditContext(request)
      const data = await request.file()
      if (!data) return errorHandler(reply, 'Nenhum arquivo enviado.', 400)

      const buffer = await data.toBuffer()
      const validation = validateImageFile(data.mimetype, buffer.length)
      if (!validation.valid) return errorHandler(reply, validation.message, 400)

      const image = await uploadQuestionImageService(
        context.schoolId,
        context.userId,
        buffer,
        data.mimetype,
        extFromMime(data.mimetype),
      )
      return successHandler(reply, 'Imagem enviada com sucesso.', 201, image)
    } catch (error) {
      return handleRouteError(reply, error, 'Não foi possível enviar a imagem.', [
        { message: 'Storage not configured', status: 503, responseMessage: 'O armazenamento de arquivos não está configurado na API.' },
        { message: 'Storage upload timeout', status: 504, responseMessage: 'O envio da imagem demorou demais. Tente de novo em instantes.' },
      ])
    }
  })

  app.post('/questions', { preHandler: teacherAccess }, async (request, reply) => {
    try {
      const context = getAuditContext(request)
      const input = saveQuestionSchema.parse(request.body)
      const question = await createQuestionService(context.schoolId, context.userId, input)
      await logAudit(context, 'CREATE', 'question', question.id)
      return successHandler(reply, 'Questão criada com sucesso.', 201, question)
    } catch (error) {
      return handleRouteError(reply, error, 'Os dados da questão são inválidos.', [
        ...QUESTION_ERRORS,
        { message: 'Invalid question image', status: 400, responseMessage: 'Uma das imagens não pertence a esta escola ou ao seu usuário.' },
      ])
    }
  })

  app.put('/questions/:id', { preHandler: teacherAccess }, async (request, reply) => {
    try {
      const context = getAuditContext(request)
      const { id } = questionParamsSchema.parse(request.params)
      const input = saveQuestionSchema.parse(request.body)
      const question = await updateQuestionService(context.schoolId, id, context.userId, input)
      await logAudit(context, 'UPDATE', 'question', id)
      return successHandler(reply, 'Questão atualizada com sucesso.', 200, question)
    } catch (error) {
      return handleRouteError(reply, error, 'Os dados da questão são inválidos.', [
        ...QUESTION_ERRORS,
        { message: 'Invalid question image', status: 400, responseMessage: 'Uma das imagens não pertence a esta escola ou ao seu usuário.' },
      ])
    }
  })

  app.patch('/questions/:id/sharing', { preHandler: teacherAccess }, async (request, reply) => {
    try {
      const context = getAuditContext(request)
      const { id } = questionParamsSchema.parse(request.params)
      const { shared } = shareQuestionSchema.parse(request.body)
      const question = await shareQuestionService(context.schoolId, id, context.userId, shared)
      await logAudit(context, 'UPDATE', 'question', id, { shared })
      const message = shared ? 'Questão compartilhada com os professores da escola.' : 'A questão deixou de ser compartilhada.'
      return successHandler(reply, message, 200, question)
    } catch (error) {
      return handleRouteError(reply, error, 'Não foi possível alterar o compartilhamento.', QUESTION_ERRORS)
    }
  })

  app.delete('/questions/:id', { preHandler: teacherAccess }, async (request, reply) => {
    try {
      const context = getAuditContext(request)
      const { id } = questionParamsSchema.parse(request.params)
      await deleteQuestionService(context.schoolId, id, context.userId)
      await logAudit(context, 'DELETE', 'question', id)
      return successHandler(reply, 'Questão excluída com sucesso.', 200, null)
    } catch (error) {
      return handleRouteError(reply, error, 'Questão inválida.', QUESTION_ERRORS)
    }
  })
}
