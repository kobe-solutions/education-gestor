import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Library, Plus } from 'lucide-react'
import type { Question, TopicSummary } from '@education-gestor/types'
import { ConfirmDialog } from '../../../components/ConfirmDialog'
import { DataTablePagination } from '../../../components/DataTablePagination'
import { EmptyState } from '../../../components/EmptyState'
import { PageHead } from '../../../components/PageHead'
import { SearchInput } from '../../../components/SearchInput'
import { Button, buttonVariants } from '../../../components/ui/button'
import { Skeleton } from '../../../components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../components/ui/tabs'
import { useAuth } from '../../../contexts/AuthContext'
import { useSubjects } from '../../subjects/hooks/useSubjects'
import { FilterSelect } from '../components/FilterSelect'
import { NewTopicDialog } from '../components/NewTopicDialog'
import { QuestionCard } from '../components/QuestionCard'
import { TopicsPanel } from '../components/TopicsPanel'
import {
  useDeleteQuestion,
  useQuestionAuthors,
  useQuestions,
  useShareQuestion,
  useTopics,
  type QuestionScope,
} from '../hooks/useQuestions'
import { topicLabel } from '../labels'

const PAGE_SIZE = 20

const SCOPES: { value: QuestionScope; label: string; description?: string }[] = [
  { value: 'mine', label: 'Minhas questões' },
  { value: 'all', label: 'Todas', description: 'Minhas e compartilhadas dos colegas' },
]

const DIFFICULTY_FILTERS = [
  { value: 'easy', label: 'Fácil' },
  { value: 'medium', label: 'Média' },
  { value: 'hard', label: 'Difícil' },
  { value: 'unset', label: 'Não informada' },
]

export function QuestionsPage() {
  const { payload } = useAuth()
  const isTeacher = payload?.role === 'professor'
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'topics' ? 'topics' : 'questions'
  const [scope, setScope] = useState<QuestionScope>('mine')
  const [subjectId, setSubjectId] = useState(params.get('subjectId') ?? '')
  const [topicId, setTopicId] = useState(params.get('topicId') ?? '')
  const [authorId, setAuthorId] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [toDelete, setToDelete] = useState<Question | null>(null)
  const [creatingTopic, setCreatingTopic] = useState(false)
  const [topicsSubjectId, setTopicsSubjectId] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 300)
    return () => clearTimeout(timer)
  }, [searchText])
  useEffect(() => setPage(1), [scope, subjectId, topicId, authorId, difficulty, search])

  const { data: subjects = [] } = useSubjects()
  const { data: topics = [] } = useTopics(subjectId)
  const { data: authors = [] } = useQuestionAuthors()
  const { data, isLoading, isError, refetch } = useQuestions({
    scope: isTeacher ? scope : 'all',
    subjectId: subjectId || undefined,
    topicId: topicId || undefined,
    authorId: authorId || undefined,
    difficulty: difficulty === 'easy' || difficulty === 'medium' || difficulty === 'hard' || difficulty === 'unset' ? difficulty : undefined,
    search: search || undefined,
    page,
    limit: PAGE_SIZE,
  })
  const shareMutation = useShareQuestion()
  const deleteMutation = useDeleteQuestion()
  const questions = data?.data ?? []
  const total = data?.total ?? 0

  // Excluir a última questão de uma página deixaria a lista vazia.
  useEffect(() => {
    if (data && page > 1 && data.data.length === 0) setPage(page - 1)
  }, [data, page])

  const hasFilters = !!(subjectId || topicId || authorId || difficulty || search)
  const showAuthorFilter = !isTeacher || scope === 'all'
  const newQuestionLink = <Link to="/questions/new" className={buttonVariants()}><Plus />Nova questão</Link>

  function changeTab(next: string) {
    const nextParams = new URLSearchParams(params)
    if (next === 'topics') nextParams.set('tab', 'topics')
    else nextParams.delete('tab')
    setParams(nextParams)
  }

  function viewQuestions(topic: TopicSummary) {
    setSubjectId(topic.subjectId)
    setTopicId(topic.id)
    setScope('all')
    const nextParams = new URLSearchParams()
    nextParams.set('subjectId', topic.subjectId)
    nextParams.set('topicId', topic.id)
    setParams(nextParams)
  }

  function emptyText() {
    if (hasFilters) return { title: 'Nenhuma questão encontrada', description: 'Mude os filtros ou a busca.' }
    if (!isTeacher) return { title: 'Nenhuma questão criada ainda', description: 'As questões criadas pelos professores da escola aparecem aqui.' }
    if (scope === 'all') {
      return {
        title: 'Nenhuma questão disponível',
        description: 'Crie as suas ou aguarde colegas compartilharem questões com a escola.',
      }
    }
    return { title: 'Você ainda não criou questões', description: 'Crie a primeira e escolha se quer compartilhar com os outros professores.' }
  }

  return (
    <div className="space-y-4">
      <PageHead
        title="Banco de questões"
        subtitle={isTeacher
          ? 'Crie questões por assunto e compartilhe com os professores da escola. O gestor vê todas as questões.'
          : 'Consulte todas as questões criadas pelos professores da escola.'}
        actions={(
          <>
            <Button type="button" variant="outline" onClick={() => setCreatingTopic(true)}><Plus />Novo assunto</Button>
            {isTeacher && newQuestionLink}
          </>
        )}
      />

      <Tabs value={tab} onValueChange={changeTab}>
        <TabsList aria-label="Seções do banco de questões">
          <TabsTrigger value="questions">Questões</TabsTrigger>
          <TabsTrigger value="topics">Assuntos</TabsTrigger>
        </TabsList>
        <TabsContent value="topics" className="mt-4">
          <TopicsPanel
            subjects={subjects}
            subjectId={topicsSubjectId}
            isTeacher={isTeacher}
            onSubjectChange={setTopicsSubjectId}
            onViewQuestions={viewQuestions}
          />
        </TabsContent>
        <TabsContent value="questions" className="mt-4 space-y-4">

      {isTeacher && (
        <div className="grid w-full max-w-lg grid-cols-1 gap-1 rounded-lg bg-muted p-1 sm:grid-cols-2" role="group" aria-label="Origem das questões">
          {SCOPES.map((item) => (
            <Button
              key={item.value}
              variant={scope === item.value ? 'default' : 'ghost'}
              aria-pressed={scope === item.value}
              title={item.description}
              className="h-auto min-h-11 whitespace-normal px-2 py-2 sm:h-11 sm:whitespace-nowrap"
              onClick={() => { setScope(item.value); setAuthorId('') }}
            >
              {item.label}
            </Button>
          ))}
        </div>
      )}

      <section aria-label="Filtros" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="min-w-0 space-y-1.5">
          <span className="flex items-center text-sm leading-none font-medium">Busca</span>
          <SearchInput value={searchText} onChange={setSearchText} placeholder="Enunciado ou assunto" />
        </div>
        <FilterSelect
          id="filter-subject"
          label="Disciplina"
          allLabel="Todas as disciplinas"
          value={subjectId}
          options={subjects.map((subject) => ({ value: subject.id, label: subject.name }))}
          onChange={(value) => { setSubjectId(value); setTopicId('') }}
        />
        <FilterSelect
          id="filter-topic"
          label="Assunto"
          allLabel={subjectId ? 'Todos os assuntos' : 'Escolha a disciplina'}
          value={topicId}
          options={topics.map((topic) => ({ value: topic.id, label: topicLabel(topic) }))}
          onChange={setTopicId}
          disabled={!subjectId}
        />
        <FilterSelect
          id="filter-difficulty"
          label="Dificuldade"
          allLabel="Todas"
          value={difficulty}
          options={DIFFICULTY_FILTERS}
          onChange={setDifficulty}
        />
        {showAuthorFilter && (
          <FilterSelect
            id="filter-author"
            label="Professor"
            allLabel="Todos os professores"
            value={authorId}
            options={authors.filter((author) => !isTeacher || author.id !== payload?.userId).map((author) => ({ value: author.id, label: author.name }))}
            onChange={setAuthorId}
          />
        )}
      </section>

      {isLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((key) => <Skeleton key={key} className="h-36 w-full rounded-xl" />)}</div>
      ) : isError ? (
        <EmptyState icon={Library} title="Não foi possível carregar as questões" action={<Button variant="outline" onClick={() => refetch()}>Tentar novamente</Button>} />
      ) : questions.length === 0 ? (
        <div className="rounded-xl border bg-card">
          <EmptyState icon={Library} {...emptyText()} action={isTeacher && scope === 'mine' && !hasFilters ? newQuestionLink : undefined} />
        </div>
      ) : (
        <>
          <div className="space-y-3">
            {questions.map((question) => (
              <QuestionCard
                key={question.id}
                question={question}
                isOwner={isTeacher && question.authorId === payload?.userId}
                isSharing={shareMutation.isPending}
                onShare={(shared) => shareMutation.mutate({ id: question.id, shared })}
                onDelete={() => setToDelete(question)}
              />
            ))}
          </div>
          <DataTablePagination page={page} pageSize={PAGE_SIZE} total={total} onPageChange={setPage} />
        </>
      )}

        </TabsContent>
      </Tabs>

      {creatingTopic && (
        <NewTopicDialog
          subjectId={tab === 'topics' ? topicsSubjectId || undefined : subjectId || undefined}
          subjectName={subjects.find((subject) => subject.id === (tab === 'topics' ? topicsSubjectId : subjectId))?.name}
          subjects={subjects}
          onClose={() => setCreatingTopic(false)}
          onCreated={() => setCreatingTopic(false)}
        />
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Excluir questão"
        description="A questão sai do banco para você, para os outros professores e para o gestor."
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) deleteMutation.mutate(toDelete.id)
          setToDelete(null)
        }}
      />
    </div>
  )
}
