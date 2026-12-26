import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../components/ui/button'
import { AnswerCell, AnswerLegend } from '../components/AnswerCell'
import { Section } from '../components/Section'
import { describeAnswer, formatPercent, shortTopic } from '../labels'
import { useClassResults } from './ExamLayout'

const nameCell = 'sticky left-0 z-10 max-w-36 border-r bg-card py-1.5 pr-3 text-left sm:max-w-56'

export function ExamMapPage() {
  const { exam, results, fallback } = useClassResults()
  const [hardestFirst, setHardestFirst] = useState(false)
  if (!results) return fallback

  const questions = hardestFirst
    ? [...results.questions].sort((a, b) => a.correct - b.correct || a.number - b.number)
    : results.questions
  const students = results.students
    .flatMap((student) => (student.score ? [{ ...student, score: student.score }] : []))
    .sort((a, b) => b.score.correct - a.score.correct || a.studentName.localeCompare(b.studentName, 'pt-BR'))

  return (
    <Section
      title="Mapa de acertos"
      actions={(
        <div role="group" aria-label="Ordem das questões" className="flex flex-wrap gap-1.5">
          <Button variant={hardestFirst ? 'outline' : 'default'} aria-pressed={!hardestFirst} onClick={() => setHardestFirst(false)}>Por número</Button>
          <Button variant={hardestFirst ? 'default' : 'outline'} aria-pressed={hardestFirst} onClick={() => setHardestFirst(true)}>Mais difíceis primeiro</Button>
        </div>
      )}
    >
      <AnswerLegend />
      <div className="relative overflow-x-auto">
        <table className="border-separate border-spacing-0 text-sm">
          <thead>
            <tr>
              <th scope="col" className={`${nameCell} min-w-36 border-b font-semibold sm:min-w-56`}>Aluno</th>
              {questions.map((question) => (
                <th key={question.id} scope="col" title={`Questão ${question.number} · ${shortTopic(question)}`} className="min-w-9 border-b px-1 py-2 text-center font-semibold">{question.number}</th>
              ))}
              <th scope="col" className="border-b px-3 py-2 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => {
              const answers = new Map(student.answers.map((answer) => [answer.examQuestionId, answer]))
              return (
                <tr key={student.studentId}>
                  <th scope="row" className={`${nameCell} border-b font-normal`}>
                    <Link to={`/exams/students/${student.studentId}?examId=${exam.id}`} title={student.studentName} className="block truncate text-primary underline-offset-4 hover:underline">{student.studentName}</Link>
                  </th>
                  {questions.map((question) => (
                    <td key={question.id} className="border-b px-1 py-1.5 text-center">
                      <AnswerCell
                        answer={answers.get(question.id)}
                        correctIndex={question.correctIndex}
                        label={`${student.studentName}, questão ${question.number}, ${shortTopic(question)}: ${describeAnswer(answers.get(question.id), question.correctIndex)}`}
                      />
                    </td>
                  ))}
                  <td className="border-b px-3 py-1.5 text-right font-semibold tabular-nums">{student.score.correct}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className={`${nameCell} font-semibold`}>% da turma</th>
              {questions.map((question) => (
                <td key={question.id} className="px-1 py-2 text-center text-[13px] tabular-nums">{Math.round(question.percent ?? 0)}</td>
              ))}
              <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatPercent(results.summary.averagePercent)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Section>
  )
}
