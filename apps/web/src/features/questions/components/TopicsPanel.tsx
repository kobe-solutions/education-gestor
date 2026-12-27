import { Link } from 'react-router'
import { Library, Plus } from 'lucide-react'
import type { TopicSummary } from '@education-gestor/types'
import { EmptyState } from '../../../components/EmptyState'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { useTopicSummaries } from '../hooks/useQuestions'
import { describeQuestionCounts, topicLabel } from '../labels'
import { FilterSelect } from './FilterSelect'

interface TopicsPanelProps {
  subjects: { id: string; name: string }[]
  subjectId: string
  isTeacher: boolean
  onSubjectChange: (subjectId: string) => void
  onViewQuestions: (topic: TopicSummary) => void
}

export function TopicsPanel({ subjects, subjectId, isTeacher, onSubjectChange, onViewQuestions }: TopicsPanelProps) {
  const { data: topics = [], isLoading, isError, refetch } = useTopicSummaries(subjectId)
  const groups = subjects
    .map((subject) => ({ subject, topics: topics.filter((topic) => topic.subjectId === subject.id) }))
    .filter((group) => group.topics.length > 0)

  return (
    <div className="space-y-4">
      <section aria-label="Filtros dos assuntos" className="grid gap-3 rounded-xl border bg-card p-4 sm:max-w-sm">
        <FilterSelect
          id="topics-subject"
          label="Disciplina"
          allLabel="Todas as disciplinas"
          value={subjectId}
          options={subjects.map((subject) => ({ value: subject.id, label: subject.name }))}
          onChange={onSubjectChange}
        />
      </section>

      {isLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-24 w-full rounded-xl" />)}</div>
      ) : isError ? (
        <EmptyState icon={Library} title="Não foi possível carregar os assuntos" action={<Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button>} />
      ) : groups.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState icon={Library} title="Nenhum assunto cadastrado" description="Crie o primeiro assunto para organizar as questões." />
        </div>
      ) : (
        groups.map(({ subject, topics: subjectTopics }) => (
          <section key={subject.id} className="space-y-2">
            <h2 className="text-sm font-semibold">{subject.name}</h2>
            <ul className="space-y-2">
              {subjectTopics.map((topic) => {
                const total = topic.questionCounts.easy + topic.questionCounts.medium + topic.questionCounts.hard + topic.questionCounts.unset
                return (
                  <li key={topic.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{topicLabel(topic)}</p>
                      <p className="mt-1 text-sm text-muted-foreground">{describeQuestionCounts(topic.questionCounts)}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {total > 0 && (
                        <Button type="button" variant="outline" onClick={() => onViewQuestions(topic)}>Ver questões</Button>
                      )}
                      {isTeacher && (
                        <Link to={`/questions/new?subjectId=${topic.subjectId}&topicId=${topic.id}`} className={buttonVariants()}>
                          <Plus />Nova questão
                        </Link>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  )
}
