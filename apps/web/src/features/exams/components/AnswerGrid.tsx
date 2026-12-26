import { memo, useCallback, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { ExamAnswer, ExamQuestion, ExamStudentAnswers } from '@education-gestor/types'
import { Button } from '../../../components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../components/ui/tooltip'
import { useUnsavedChanges } from '../../../lib/useUnsavedChanges'
import { cn } from '../../../lib/utils'
import { alternativeLetter } from '../../questions/labels'
import { useSaveAnswers } from '../hooks/useExams'
import { calculateGrade, countOf, formatGrade, markedLetter, OUTCOME_STYLES } from '../labels'
import { Section } from './Section'

const INVALID = 'X'

/** `cells` guarda o que aparece na grade: letra marcada, X para anulada e vazio para em branco. */
interface GridRow {
  studentId: string
  studentName: string
  absent: boolean
  cells: string[]
  dirty: boolean
}

function toRows(students: ExamStudentAnswers[], questions: ExamQuestion[]): GridRow[] {
  return students.map((student) => {
    const answers = new Map(student.answers.map((answer) => [answer.examQuestionId, answer]))
    return {
      studentId: student.studentId,
      studentName: student.studentName,
      absent: student.status === 'absent',
      dirty: false,
      cells: questions.map((question) => {
        const answer = answers.get(question.id)
        return answer?.status === 'invalid' ? INVALID : markedLetter(answer) ?? ''
      }),
    }
  })
}

function toAnswer(cell: string, examQuestionId: string): ExamAnswer {
  if (!cell) return { examQuestionId, status: 'blank', selectedIndex: null }
  if (cell === INVALID) return { examQuestionId, status: 'invalid', selectedIndex: null }
  return { examQuestionId, status: 'answered', selectedIndex: cell.charCodeAt(0) - 65 }
}

const hasAnswers = (row: GridRow) => row.cells.some(Boolean)

/** Todas as questões em branco é o mesmo que não ter lançado nada. */
function getStatus(row: GridRow) {
  if (row.absent) return 'absent'
  return hasAnswers(row) ? 'present' : 'pending'
}

interface AnswerGridProps {
  examId: string
  classId: string
  questions: ExamQuestion[]
  students: ExamStudentAnswers[]
}

export function AnswerGrid({ examId, classId, questions, students }: AnswerGridProps) {
  const [rows, setRows] = useState(() => toRows(students, questions))
  const tableRef = useRef<HTMLTableElement>(null)
  const sentRows = useRef<GridRow[]>([])
  const dirtyRows = rows.filter((row) => row.dirty)
  useUnsavedChanges(dirtyRows.length > 0)

  const saveMutation = useSaveAnswers(examId, classId, (saved) => {
    // Mantém o que foi digitado enquanto a gravação estava em andamento.
    setRows((current) => toRows(saved, questions).map((fresh) => {
      const row = current.find((item) => item.studentId === fresh.studentId)
      return row?.dirty && !sentRows.current.includes(row) ? row : fresh
    }))
  })

  const updateRow = useCallback((rowIndex: number, change: (row: GridRow) => Partial<GridRow>) => {
    setRows((current) => current.map((row, index) => (index === rowIndex ? { ...row, ...change(row), dirty: true } : row)))
  }, [])

  /** Vai para a célula vizinha e pula as linhas de alunos ausentes. */
  const moveFocus = useCallback((row: number, column: number, rowStep: number, columnStep: number) => {
    let nextRow = row + rowStep
    let nextColumn = column + columnStep
    if (nextColumn >= questions.length) { nextColumn = 0; nextRow += 1 }
    if (nextColumn < 0) { nextColumn = questions.length - 1; nextRow -= 1 }
    const step = nextRow < row ? -1 : 1
    for (;;) {
      const cell = tableRef.current?.querySelector<HTMLInputElement>(`[data-cell="${nextRow}-${nextColumn}"]`)
      if (!cell) return
      if (!cell.disabled) {
        cell.focus()
        cell.select()
        return
      }
      nextRow += step
    }
  }, [questions.length])

  function handleSave() {
    sentRows.current = dirtyRows
    saveMutation.mutate(dirtyRows.map((row) => ({
      studentId: row.studentId,
      status: getStatus(row),
      answers: getStatus(row) === 'present' ? row.cells.map((cell, index) => toAnswer(cell, questions[index].id)) : [],
    })))
  }

  const launched = rows.filter((row) => getStatus(row) === 'present').length
  const absent = rows.filter((row) => row.absent).length
  const discarded = rows.filter((row) => row.absent && hasAnswers(row)).map((row) => row.studentName)
  const state = saveMutation.isPending ? 'Salvando…'
    : saveMutation.isError ? 'Não foi possível salvar. Tente de novo.'
      : dirtyRows.length > 0 ? 'Alterações não salvas'
        : saveMutation.isSuccess ? 'Respostas salvas' : ''

  return (
    <Section
      title="Registrar resultados"
      actions={(
        <div className="flex flex-wrap items-center gap-3">
          {saveMutation.isSuccess && dirtyRows.length === 0 && launched > 0 && (
            <Link to={`/exams/${examId}/results?classId=${classId}`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">Ver análise desta turma</Link>
          )}
          <p role="status" className={cn('text-sm font-medium', saveMutation.isError ? 'text-[var(--level-very-critical-fg)]' : 'text-muted-foreground')}>{state}</p>
          <Button disabled={dirtyRows.length === 0 || saveMutation.isPending} onClick={handleSave}>Salvar respostas</Button>
        </div>
      )}
    >
      <p id="answer-help" className="text-sm text-muted-foreground">
        Digite a letra marcada pelo aluno. Deixe vazio para em branco e use X para anulada. Setas mudam de célula e Enter desce.
      </p>
      {discarded.length > 0 && (
        <p role="alert" className={cn('rounded-lg p-3 text-sm', OUTCOME_STYLES.invalid)}>
          {discarded.join(', ')}: ao salvar como ausente, as letras já digitadas serão descartadas.
        </p>
      )}
      <div className="relative overflow-auto rounded-lg border bg-card" style={{ maxHeight: '65vh' }}>
        <table ref={tableRef} className="border-separate border-spacing-0 text-sm" aria-describedby="answer-help">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-20 min-w-36 border-b border-r bg-card px-3 py-2 text-left font-semibold sm:min-w-56">Aluno</th>
              <th scope="col" className="sticky top-0 z-10 border-b bg-card px-3 py-2 text-center font-semibold">Ausente</th>
              {questions.map((question) => (
                <th key={question.id} scope="col" className="sticky top-0 z-10 border-b bg-card px-1 py-2 text-center font-semibold">
                  <QuestionNumber question={question} />
                  <span className="block font-normal text-muted-foreground" aria-label={`correta ${alternativeLetter(question.correctIndex)}`}>{alternativeLetter(question.correctIndex)}</span>
                </th>
              ))}
              <th scope="col" className="sticky top-0 z-10 border-b bg-card px-3 py-2 text-right font-semibold">Nota</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <AnswerRow key={row.studentId} row={row} rowIndex={index} questions={questions} onUpdate={updateRow} onMove={moveFocus} />
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-muted-foreground">
        {launched} com resultados · {countOf(absent, 'ausente', 'ausentes')} · {rows.length - launched - absent} sem resultados registrados
      </p>
    </Section>
  )
}

/** Com enunciado, o número mostra o começo do texto ao passar o mouse ou focar. */
function QuestionNumber({ question }: { question: ExamQuestion }) {
  if (!question.statement) return question.number
  const preview = question.statement.length > 160 ? `${question.statement.slice(0, 160).trimEnd()}…` : question.statement
  return (
    <Tooltip>
      <TooltipTrigger type="button" aria-label={`Questão ${question.number}: ${preview}`} className="cursor-help rounded-sm px-1 underline decoration-dotted underline-offset-4">{question.number}</TooltipTrigger>
      <TooltipContent className="whitespace-normal text-left font-normal">{preview}</TooltipContent>
    </Tooltip>
  )
}

interface AnswerRowProps {
  row: GridRow
  rowIndex: number
  questions: ExamQuestion[]
  onUpdate: (rowIndex: number, change: (row: GridRow) => Partial<GridRow>) => void
  onMove: (row: number, column: number, rowStep: number, columnStep: number) => void
}

const MOVES: Record<string, [number, number]> = {
  Enter: [1, 0],
  ArrowDown: [1, 0],
  ArrowUp: [-1, 0],
  ArrowRight: [0, 1],
  ArrowLeft: [0, -1],
}

const AnswerRow = memo(function AnswerRow({ row, rowIndex, questions, onUpdate, onMove }: AnswerRowProps) {
  function setCell(column: number, value: string) {
    onUpdate(rowIndex, (current) => ({ cells: current.cells.map((cell, index) => (index === column ? value : cell)) }))
  }

  const correct = row.cells.filter((cell, index) => cell === alternativeLetter(questions[index].correctIndex)).length

  function handleChange(column: number, text: string) {
    const letter = text.trim().slice(-1).toUpperCase()
    if (!letter) return setCell(column, '')
    const option = letter.charCodeAt(0) - 65
    if (letter !== INVALID && !(option >= 0 && option < questions[column].alternativeCount)) return
    setCell(column, letter)
    onMove(rowIndex, column, 0, 1)
  }

  return (
    <tr>
      <th scope="row" className="sticky left-0 z-10 max-w-36 truncate border-b border-r bg-card px-3 py-1 text-left font-normal sm:max-w-56" title={row.studentName}>{row.studentName}</th>
      <td className="border-b p-0 text-center">
        <label className="inline-flex size-11 cursor-pointer items-center justify-center">
          <input
            type="checkbox"
            aria-label={`${row.studentName}, ausente`}
            checked={row.absent}
            onChange={(event) => { const absent = event.target.checked; onUpdate(rowIndex, () => ({ absent })) }}
            className="size-4.5 cursor-pointer accent-[hsl(var(--primary))]"
          />
        </label>
      </td>
      {row.cells.map((cell, column) => (
        <td key={questions[column].id} className="border-b p-0.5">
          <input
            data-cell={`${rowIndex}-${column}`}
            aria-label={`${row.studentName}, questão ${questions[column].number}, de A a ${alternativeLetter(questions[column].alternativeCount - 1)}`}
            value={cell}
            disabled={row.absent}
            autoComplete="off"
            autoCapitalize="characters"
            onFocus={(event) => event.target.select()}
            onChange={(event) => handleChange(column, event.target.value)}
            onKeyDown={(event) => {
              const move = MOVES[event.key]
              if (!move) return
              event.preventDefault()
              onMove(rowIndex, column, ...move)
            }}
            className={cn(
              // A margem evita que a célula em foco fique atrás da coluna e do cabeçalho fixos.
              'size-8 scroll-ml-40 scroll-mt-16 rounded-md border bg-background text-center font-medium uppercase outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-40 sm:scroll-ml-60',
              cell === INVALID ? OUTCOME_STYLES.invalid : cell && cell !== alternativeLetter(questions[column].correctIndex) && OUTCOME_STYLES.wrong,
            )}
          />
        </td>
      ))}
      <td className="border-b px-3 py-1 text-right font-semibold tabular-nums">{formatGrade(row.absent || !hasAnswers(row) ? null : calculateGrade(correct, questions.length))}</td>
    </tr>
  )
})
