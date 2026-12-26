import { memo, useCallback, useRef, useState } from 'react'
import type { ExamAnswer, ExamQuestion, ExamStudentAnswers, ExamStudentStatus } from '@education-gestor/types'
import { Button } from '../../../components/ui/button'
import { useUnsavedChanges } from '../../../lib/useUnsavedChanges'
import { cn } from '../../../lib/utils'
import { alternativeLetter } from '../../questions/labels'
import { useSaveAnswers } from '../hooks/useExams'
import { markedLetter } from '../labels'

const INVALID = 'X'

/** `cells` guarda o que aparece na grade: letra marcada, X para anulada e vazio para em branco. */
interface GridRow {
  studentId: string
  studentName: string
  status: ExamStudentStatus
  cells: string[]
  dirty: boolean
}

function toRows(students: ExamStudentAnswers[], questions: ExamQuestion[]): GridRow[] {
  return students.map((student) => {
    const answers = new Map(student.answers.map((answer) => [answer.examQuestionId, answer]))
    return {
      studentId: student.studentId,
      studentName: student.studentName,
      status: student.status,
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

interface AnswerGridProps {
  examId: string
  classId: string
  questions: ExamQuestion[]
  students: ExamStudentAnswers[]
  onDirtyChange: (dirty: boolean) => void
}

export function AnswerGrid({ examId, classId, questions, students, onDirtyChange }: AnswerGridProps) {
  const [rows, setRows] = useState(() => toRows(students, questions))
  const tableRef = useRef<HTMLTableElement>(null)
  const dirtyRows = rows.filter((row) => row.dirty)
  useUnsavedChanges(dirtyRows.length > 0)

  const saveMutation = useSaveAnswers(examId, classId, (saved) => {
    setRows(toRows(saved, questions))
    onDirtyChange(false)
  })

  const updateRow = useCallback((rowIndex: number, change: (row: GridRow) => Partial<GridRow>) => {
    setRows((current) => current.map((row, index) => (index === rowIndex ? { ...row, ...change(row), dirty: true } : row)))
    onDirtyChange(true)
  }, [onDirtyChange])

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
    saveMutation.mutate(dirtyRows.map((row) => ({
      studentId: row.studentId,
      status: row.status,
      answers: row.status === 'present' ? row.cells.map((cell, index) => toAnswer(cell, questions[index].id)) : [],
    })))
  }

  const launched = rows.filter((row) => row.status === 'present').length
  const absent = rows.filter((row) => row.status === 'absent').length

  return (
    <div className="space-y-3">
      <p id="answer-help" className="text-sm text-muted-foreground">
        Digite a letra marcada pelo aluno. Deixe vazio para em branco e use X quando houver mais de uma letra marcada. Enter e setas mudam de célula.
      </p>
      <div className="overflow-auto rounded-xl border bg-card" style={{ maxHeight: '65vh' }}>
        <table ref={tableRef} className="border-separate border-spacing-0 text-sm" aria-describedby="answer-help">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 top-0 z-20 min-w-40 border-b border-r bg-card px-3 py-2 text-left font-medium sm:min-w-56">Aluno</th>
              <th scope="col" className="sticky top-0 z-10 border-b bg-card px-2 py-2 text-left font-medium">Situação</th>
              {questions.map((question) => (
                <th key={question.id} scope="col" className="sticky top-0 z-10 border-b bg-card px-1 py-2 text-center font-medium">{question.number}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <AnswerRow key={row.studentId} row={row} rowIndex={index} questions={questions} onUpdate={updateRow} onMove={moveFocus} />
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {launched} {launched === 1 ? 'presente' : 'presentes'} · {absent} {absent === 1 ? 'ausente' : 'ausentes'} · {rows.length - launched - absent} sem lançamento
          {dirtyRows.length > 0 && <span className="font-medium text-foreground"> · Há alterações não salvas</span>}
        </p>
        <Button disabled={dirtyRows.length === 0 || saveMutation.isPending} onClick={handleSave}>{saveMutation.isPending ? 'Salvando…' : 'Salvar respostas'}</Button>
      </div>
    </div>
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
    onUpdate(rowIndex, (current) => ({
      status: 'present',
      cells: current.cells.map((cell, index) => (index === column ? value : cell)),
    }))
  }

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
      <th scope="row" className="sticky left-0 z-10 max-w-40 truncate border-b border-r bg-card px-3 py-1 text-left font-normal sm:max-w-56" title={row.studentName}>{row.studentName}</th>
      <td className="border-b px-2 py-1">
        <select
          aria-label={`Situação de ${row.studentName}`}
          value={row.status}
          onChange={(event) => {
            const status = event.target.value as ExamStudentStatus
            onUpdate(rowIndex, (current) => ({ status, cells: status === 'present' ? current.cells : current.cells.map(() => '') }))
          }}
          className="h-9 rounded-md border bg-background px-2 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
        >
          <option value="pending">Sem lançamento</option>
          <option value="present">Presente</option>
          <option value="absent">Ausente</option>
        </select>
      </td>
      {row.cells.map((cell, column) => (
        <td key={questions[column].id} className="border-b p-0.5">
          <input
            data-cell={`${rowIndex}-${column}`}
            aria-label={`${row.studentName}, questão ${questions[column].number}, de A a ${alternativeLetter(questions[column].alternativeCount - 1)}`}
            value={cell}
            disabled={row.status === 'absent'}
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
              'size-9 scroll-ml-44 scroll-mt-12 rounded-md sm:scroll-ml-60 border bg-background text-center font-medium uppercase outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:bg-muted',
              cell === INVALID && 'bg-[var(--badge-warning-bg)] text-[var(--badge-warning-fg)]',
            )}
          />
        </td>
      ))}
    </tr>
  )
})
