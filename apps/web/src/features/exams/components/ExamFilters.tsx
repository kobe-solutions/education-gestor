import { Button } from '../../../components/ui/button'
import { FilterSelect } from '../../questions/components/FilterSelect'
import { useTopicSeries } from '../../questions/hooks/useQuestions'
import type { ExamListFilters } from '../hooks/useExamList'
import { useExamOptions } from '../hooks/useExams'
import { KIND_OPTIONS } from '../labels'

const KIND_FILTERS = [{ value: '', plural: 'Todos' }, ...KIND_OPTIONS] as const

export function ExamFilters({ filters }: { filters: ExamListFilters }) {
  const { subjects, getClasses } = useExamOptions()
  const { data: series = [] } = useTopicSeries()
  return (
    <section aria-label="Filtros" className="space-y-3 rounded-xl border bg-card p-4">
      <div role="group" aria-label="Tipo" className="flex flex-wrap gap-1.5">
        {KIND_FILTERS.map(({ value, plural }) => (
          <Button key={value} variant={filters.kind === value ? 'default' : 'outline'} aria-pressed={filters.kind === value} onClick={() => filters.setKind(value)}>{plural}</Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <FilterSelect
          id="exam-filter-subject"
          label="Disciplina"
          allLabel="Todas as disciplinas"
          value={filters.subjectId}
          options={subjects.map((subject) => ({ value: subject.id, label: subject.name }))}
          onChange={(value) => { filters.setSubjectId(value); filters.setClassId('') }}
        />
        <FilterSelect
          id="exam-filter-serie"
          label="Série"
          allLabel="Todas as séries"
          value={filters.serieId}
          options={series.map((serie) => ({ value: serie.id, label: `${serie.name} · ${serie.educationLevelName}` }))}
          onChange={filters.setSerieId}
        />
        <FilterSelect
          id="exam-filter-class"
          label="Turma"
          allLabel="Todas as turmas"
          value={filters.classId}
          options={getClasses(filters.subjectId).map((item) => ({ value: item.id, label: item.name }))}
          onChange={filters.setClassId}
        />
      </div>
    </section>
  )
}
