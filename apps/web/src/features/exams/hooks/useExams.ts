import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import type {
  Exam,
  ExamEvolutionComparison,
  ExamKind,
  ExamResults,
  ExamStudentAnswers,
  ExamSummary,
  StudentExamHistory,
} from '@education-gestor/types'
import { useAuth } from '../../../contexts/AuthContext'
import { useApiMutation } from '../../../hooks/useApiMutation'
import { api, type ApiSuccessResponse } from '../../../lib/api'
import { useSchoolKey } from '../../../lib/useSchoolKey'
import { useClasses } from '../../classes/hooks/useClasses'
import { useSubjects } from '../../subjects/hooks/useSubjects'
import { useTeacherDashboard } from '../../teacher-dashboard/hooks/useTeacherDashboard'

export interface ExamFilters {
  kind?: ExamKind
  hasResults?: true
  subjectId?: string
  serieId?: string
  classId?: string
  page: number
  limit: number
}

export interface ExamInput {
  kind: ExamKind
  title: string
  subjectId: string
  serieId: string | null
  date: string
  criticalMin: number
  intermediateMin: number
  adequateMin: number
  classIds: string[]
  questions: {
    id?: string
    topicId: string
    alternativeCount: number
    correctIndex: number
    questionId: string | null
    statement: string | null
    statementImages: string[] | null
    alternatives: string[] | null
    alternativeImages: (string | null)[] | null
    explanation: string | null
    difficulty: 'easy' | 'medium' | 'hard' | null
  }[]
}

type ClassAnswers = { students: ExamStudentAnswers[] }

// O interceptor do axios já mostra o erro da API; sem isto a mensagem apareceria duas vezes.
const skipErrorToast = { headers: { 'X-Skip-Error-Toast': 'true' } }
const EXAM_KEYS = [['exams'], ['exam'], ['exam-results'], ['student-exams']]
const BANK_KEYS = [...EXAM_KEYS, ['questions'], ['topics-summary']]

export function useExams(filters: ExamFilters) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['exams', schoolKey, filters],
    queryFn: async () => (await api.get<ApiSuccessResponse<{ data: ExamSummary[]; total: number }>>('/exams', { params: filters })).data.data,
    placeholderData: keepPreviousData,
    enabled,
  })
}

export function useExam(id?: string) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['exam', schoolKey, id],
    queryFn: async () => (await api.get<ApiSuccessResponse<Exam>>(`/exams/${id}`)).data.data,
    enabled: enabled && !!id,
  })
}

/** Sem cache e sem recarregar sozinho: a grade em edição parte sempre do que está salvo. */
export function useClassAnswers(examId: string | undefined, classId: string) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['exam-answers', schoolKey, examId, classId],
    queryFn: async () => (await api.get<ApiSuccessResponse<ClassAnswers>>(`/exams/${examId}/classes/${classId}/answers`)).data.data,
    enabled: enabled && !!examId && !!classId,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useExamResults(examId: string | undefined, classId: string) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['exam-results', schoolKey, examId, classId],
    queryFn: async () => (await api.get<ApiSuccessResponse<ExamResults>>(`/exams/${examId}/results`, { params: { classId: classId || undefined } })).data.data,
    enabled: enabled && !!examId,
  })
}

export function useExamCompare(classId: string, examIds: string[]) {
  const { schoolKey, enabled } = useSchoolKey()
  const sortedKey = [...examIds].sort().join(',')
  return useQuery({
    queryKey: ['exam-compare', schoolKey, classId, sortedKey],
    queryFn: async () => (await api.get<ApiSuccessResponse<ExamEvolutionComparison>>('/exams/compare', {
      params: { classId, examIds: examIds.join(',') },
    })).data.data,
    enabled: enabled && !!classId && examIds.length >= 2,
    refetchOnWindowFocus: false,
  })
}

export function useStudentExams(studentId: string | undefined, examId: string | undefined) {
  const { schoolKey, enabled } = useSchoolKey()
  return useQuery({
    queryKey: ['student-exams', schoolKey, studentId, examId],
    queryFn: async () => (await api.get<ApiSuccessResponse<StudentExamHistory>>(`/exams/students/${studentId}`, { params: { examId } })).data.data,
    enabled: enabled && !!studentId,
  })
}

export function useSaveExam(id: string | undefined, onSuccess: (exam: Exam) => void) {
  const queryClient = useQueryClient()
  const { schoolKey } = useSchoolKey()
  return useApiMutation({
    mutationFn: async (input: ExamInput) => (id
      ? await api.put<ApiSuccessResponse<Exam>>(`/exams/${id}`, input, skipErrorToast)
      : await api.post<ApiSuccessResponse<Exam>>('/exams', input, skipErrorToast)).data,
    invalidate: EXAM_KEYS,
    onSuccess: ({ data: exam }) => {
      queryClient.setQueryData(['exam', schoolKey, exam.id], exam)
      onSuccess(exam)
    },
    errorMessage: 'Não foi possível salvar a avaliação.',
  })
}

export function useAddExamQuestionsToBank(examId: string, onSuccess: (exam: Exam) => void) {
  const queryClient = useQueryClient()
  const { schoolKey } = useSchoolKey()
  return useApiMutation({
    mutationFn: async (input: { examQuestionIds: string[]; shared: boolean }) =>
      (await api.post<ApiSuccessResponse<Exam>>(`/exams/${examId}/questions/bank`, input, skipErrorToast)).data,
    invalidate: BANK_KEYS,
    onSuccess: ({ data: exam }) => {
      queryClient.setQueryData(['exam', schoolKey, exam.id], exam)
      onSuccess(exam)
    },
    errorMessage: 'Não foi possível adicionar as questões ao banco.',
  })
}

export function useDeleteExam() {
  return useApiMutation({
    mutationFn: async (id: string) => (await api.delete<ApiSuccessResponse<null>>(`/exams/${id}`, skipErrorToast)).data,
    invalidate: EXAM_KEYS,
    errorMessage: 'Não foi possível excluir a avaliação.',
  })
}

export function useSaveAnswers(examId: string, classId: string, onSuccess: (students: ExamStudentAnswers[]) => void) {
  return useApiMutation({
    mutationFn: async (students: Omit<ExamStudentAnswers, 'studentName'>[]) =>
      (await api.put<ApiSuccessResponse<ClassAnswers>>(`/exams/${examId}/classes/${classId}/answers`, { students }, skipErrorToast)).data,
    invalidate: EXAM_KEYS,
    onSuccess: ({ data }) => onSuccess(data.students),
    errorMessage: 'Não foi possível salvar as respostas.',
  })
}

/** Disciplinas e turmas que a pessoa pode usar em provas: o professor vê só as que leciona. */
export function useExamOptions() {
  const { payload } = useAuth()
  const isTeacher = payload?.role === 'professor'
  const { data: allSubjects = [] } = useSubjects()
  const { data: allClasses = [] } = useClasses()
  const { data: dashboard } = useTeacherDashboard(isTeacher)

  const teacherClasses = dashboard?.classes ?? []
  const taughtSubjectIds = new Set(teacherClasses.flatMap((item) => item.subjects.map((subject) => subject.id)))
  const subjects = allSubjects.filter((subject) => !isTeacher || taughtSubjectIds.has(subject.id))

  function getClasses(subjectId?: string) {
    const classes = isTeacher
      ? teacherClasses.filter((item) => !subjectId || item.subjects.some((subject) => subject.id === subjectId))
      : allClasses
    return classes.map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }))
  }

  return { subjects, getClasses }
}
