import { useEffect, useState } from 'react'
import type { ExamKind } from '@education-gestor/types'
import { useExams } from './useExams'

export const PAGE_SIZE = 20

/** Filtros e paginação das duas listas: a de avaliações e a da Análise de dados. */
export function useExamList(options: { hasResults?: true } = {}) {
  const [kind, setKind] = useState<ExamKind | ''>('')
  const [subjectId, setSubjectId] = useState('')
  const [serieId, setSerieId] = useState('')
  const [classId, setClassId] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [kind, subjectId, serieId, classId])

  const query = useExams({
    ...options,
    kind: kind || undefined,
    subjectId: subjectId || undefined,
    serieId: serieId || undefined,
    classId: classId || undefined,
    page,
    limit: PAGE_SIZE,
  })

  // Excluir o último item de uma página deixaria a lista vazia.
  const { data } = query
  useEffect(() => {
    if (data && page > 1 && data.data.length === 0) setPage(page - 1)
  }, [data, page])

  return {
    query,
    exams: data?.data ?? [],
    total: data?.total ?? 0,
    page,
    setPage,
    hasFilters: !!(kind || subjectId || serieId || classId),
    filters: { kind, setKind, subjectId, setSubjectId, serieId, setSerieId, classId, setClassId },
  }
}

export type ExamListFilters = ReturnType<typeof useExamList>['filters']
