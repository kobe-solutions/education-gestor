import type { FastifyInstance, FastifyRequest } from 'fastify'
import { authenticate } from '../../middlewares/auth'
import { injectTenant } from '../../middlewares/tenant'
import { authorizeRoles, type TenantPayload } from '../../middlewares/authorize'
import { getSchoolId } from '../../lib/routeHelpers'
import { handleRouteError, successHandler, type RouteErrorMapping } from '../../lib/responseHandlers'
import { logAudit } from '../../lib/audit'
import {
  addToBankSchema,
  examClassParamsSchema,
  examParamsSchema,
  compareExamsQuerySchema,
  examResultsQuerySchema,
  examStudentParamsSchema,
  listExamsQuerySchema,
  saveExamAnswersSchema,
  saveExamSchema,
  studentExamsQuerySchema,
} from './exams.schema'
import {
  compareExamsService,
  getClassAnswersService,
  getExamResultsService,
  getStudentExamsService,
  saveClassAnswersService,
} from './examResults.service'
import {
  addExamQuestionsToBankService,
  createExamService,
  deleteExamService,
  getExamService,
  listExamsService,
  updateExamService,
} from './exams.service'

const preHandler = [authenticate, injectTenant, authorizeRoles(['gestor', 'professor'])]

const EXAM_ERRORS: RouteErrorMapping[] = [
  { message: 'Exam not found', status: 404, responseMessage: 'Prova não encontrada.' },
  { message: 'Subject not found', status: 404, responseMessage: 'A disciplina informada não foi encontrada.' },
  { message: 'Serie not found', status: 404, responseMessage: 'A série informada não foi encontrada.' },
  { message: 'Class not found', status: 404, responseMessage: 'Turma não encontrada nesta prova ou escola.' },
  { message: 'Topic not found', status: 404, responseMessage: 'Um dos assuntos não foi encontrado nesta disciplina.' },
  { message: 'Question not found', status: 404, responseMessage: 'Uma das questões não foi encontrada ou não está disponível para você.' },
  { message: 'Student not found', status: 404, responseMessage: 'Aluno não encontrado.' },
  { message: 'Invalid answer', status: 400, responseMessage: 'Uma das respostas não corresponde às questões desta prova.' },
  { message: 'Invalid alternative count', status: 400, responseMessage: 'O número de alternativas não confere com a questão do banco.' },
  { message: 'Class not taught by teacher', status: 403, responseMessage: 'Você só pode incluir turmas em que leciona esta disciplina.' },
  { message: 'Exam belongs to another author', status: 403, responseMessage: 'Só quem criou a prova ou o gestor pode alterá-la.' },
  { message: 'Only the author can add to bank', status: 403, responseMessage: 'Só o professor que criou a avaliação pode adicionar as questões ao banco.' },
  { message: 'Question already in bank', status: 409, responseMessage: 'Esta questão já está no banco.' },
  { message: 'Question has no text', status: 400, responseMessage: 'Escreva o enunciado e as alternativas antes de adicionar ao banco.' },
  { message: 'Class has answers', status: 409, responseMessage: 'Uma turma com respostas lançadas não pode ser retirada da prova.' },
  { message: 'Exam has answers', status: 409, responseMessage: 'Esta prova já tem respostas. Enunciado, alternativas e resolução não podem mais mudar; só é possível corrigir tipo, título, data, série, níveis, gabarito, assunto e dificuldade das questões.' },
  { message: 'Invalid compare selection', status: 400, responseMessage: 'Escolha de dois a dez simulados diferentes.' },
  { message: 'Exams not comparable', status: 400, responseMessage: 'Compare somente avaliações do mesmo tipo e disciplina aplicadas à turma.' },
]

function getViewerTeacherId(request: FastifyRequest) {
  const user = request.user as TenantPayload
  return user.role === 'professor' ? user.userId : undefined
}

function getAuditContext(request: FastifyRequest) {
  const user = request.user as TenantPayload
  return { userId: user.userId, userRole: user.role, schoolId: getSchoolId(request) }
}

export async function examsRoutes(app: FastifyInstance) {
  app.get('/exams/compare', { preHandler }, async (request, reply) => {
    try {
      const { classId, examIds } = compareExamsQuerySchema.parse(request.query)
      const comparison = await compareExamsService(getSchoolId(request), classId, examIds, getViewerTeacherId(request))
      return successHandler(reply, 'Comparativo carregado com sucesso.', 200, comparison)
    } catch (error) {
      return handleRouteError(reply, error, 'O comparativo é inválido.', EXAM_ERRORS)
    }
  })

  app.get('/exams', { preHandler }, async (request, reply) => {
    try {
      const query = listExamsQuerySchema.parse(request.query)
      const result = await listExamsService(getSchoolId(request), query, getViewerTeacherId(request))
      return successHandler(reply, 'Provas carregadas com sucesso.', 200, result)
    } catch (error) {
      return handleRouteError(reply, error, 'Os filtros das provas são inválidos.')
    }
  })

  app.post('/exams', { preHandler }, async (request, reply) => {
    try {
      const context = getAuditContext(request)
      const exam = await createExamService(context.schoolId, saveExamSchema.parse(request.body), getViewerTeacherId(request))
      await logAudit(context, 'CREATE', 'exam', exam.id)
      return successHandler(reply, 'Prova criada com sucesso.', 201, exam)
    } catch (error) {
      return handleRouteError(reply, error, 'Os dados da prova são inválidos.', EXAM_ERRORS)
    }
  })

  app.get('/exams/:id', { preHandler }, async (request, reply) => {
    try {
      const { id } = examParamsSchema.parse(request.params)
      const exam = await getExamService(getSchoolId(request), id, getViewerTeacherId(request))
      return successHandler(reply, 'Prova carregada com sucesso.', 200, exam)
    } catch (error) {
      return handleRouteError(reply, error, 'Prova inválida.', EXAM_ERRORS)
    }
  })

  app.put('/exams/:id', { preHandler }, async (request, reply) => {
    try {
      const context = getAuditContext(request)
      const { id } = examParamsSchema.parse(request.params)
      const exam = await updateExamService(context.schoolId, id, saveExamSchema.parse(request.body), getViewerTeacherId(request))
      await logAudit(context, 'UPDATE', 'exam', id)
      return successHandler(reply, 'Prova atualizada com sucesso.', 200, exam)
    } catch (error) {
      return handleRouteError(reply, error, 'Os dados da prova são inválidos.', EXAM_ERRORS)
    }
  })

  app.post('/exams/:id/questions/bank', { preHandler }, async (request, reply) => {
    try {
      const context = getAuditContext(request)
      const { id } = examParamsSchema.parse(request.params)
      const input = addToBankSchema.parse(request.body)
      const { exam, questionIds } = await addExamQuestionsToBankService(context.schoolId, id, input, getViewerTeacherId(request))
      await Promise.all(questionIds.map((questionId) => logAudit(context, 'CREATE', 'question', questionId, { examId: id })))
      const message = questionIds.length === 1 ? 'Questão adicionada ao banco' : 'Questões adicionadas ao banco'
      return successHandler(reply, message, 201, exam)
    } catch (error) {
      return handleRouteError(reply, error, 'As questões escolhidas são inválidas.', EXAM_ERRORS)
    }
  })

  app.delete('/exams/:id', { preHandler }, async (request, reply) => {
    try {
      const context = getAuditContext(request)
      const { id } = examParamsSchema.parse(request.params)
      await deleteExamService(context.schoolId, id, getViewerTeacherId(request))
      await logAudit(context, 'DELETE', 'exam', id)
      return successHandler(reply, 'Prova excluída com sucesso.', 200, null)
    } catch (error) {
      return handleRouteError(reply, error, 'Prova inválida.', EXAM_ERRORS)
    }
  })

  app.get('/exams/:id/classes/:classId/answers', { preHandler }, async (request, reply) => {
    try {
      const { id, classId } = examClassParamsSchema.parse(request.params)
      const answers = await getClassAnswersService(getSchoolId(request), id, classId, getViewerTeacherId(request))
      return successHandler(reply, 'Respostas carregadas com sucesso.', 200, answers)
    } catch (error) {
      return handleRouteError(reply, error, 'Prova ou turma inválida.', EXAM_ERRORS)
    }
  })

  app.put('/exams/:id/classes/:classId/answers', { preHandler }, async (request, reply) => {
    try {
      const context = getAuditContext(request)
      const { id, classId } = examClassParamsSchema.parse(request.params)
      const input = saveExamAnswersSchema.parse(request.body)
      const answers = await saveClassAnswersService(context.schoolId, id, classId, input, getViewerTeacherId(request))
      await logAudit(context, 'UPDATE', 'exam_answers', id, { classId, students: input.students.length })
      return successHandler(reply, 'Respostas salvas com sucesso.', 200, answers)
    } catch (error) {
      return handleRouteError(reply, error, 'As respostas são inválidas.', EXAM_ERRORS)
    }
  })

  app.get('/exams/:id/results', { preHandler }, async (request, reply) => {
    try {
      const { id } = examParamsSchema.parse(request.params)
      const { classId } = examResultsQuerySchema.parse(request.query)
      const results = await getExamResultsService(getSchoolId(request), id, classId, getViewerTeacherId(request))
      return successHandler(reply, 'Resultados carregados com sucesso.', 200, results)
    } catch (error) {
      return handleRouteError(reply, error, 'Prova ou turma inválida.', EXAM_ERRORS)
    }
  })

  app.get('/exams/students/:studentId', { preHandler }, async (request, reply) => {
    try {
      const { studentId } = examStudentParamsSchema.parse(request.params)
      const { examId } = studentExamsQuerySchema.parse(request.query)
      const history = await getStudentExamsService(getSchoolId(request), studentId, examId, getViewerTeacherId(request))
      return successHandler(reply, 'Provas do aluno carregadas com sucesso.', 200, history)
    } catch (error) {
      return handleRouteError(reply, error, 'Aluno inválido.', EXAM_ERRORS)
    }
  })
}
