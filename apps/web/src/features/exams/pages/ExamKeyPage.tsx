import type { Exam } from '@education-gestor/types'
import { alternativeLetter } from '../../questions/labels'
import { Section } from '../components/Section'
import { shortTopic } from '../labels'
import { ExamForm } from './ExamFormPage'
import { useExamContext } from './ExamLayout'

export function ExamKeyPage() {
  const { exam } = useExamContext()
  return exam.canEdit ? <ExamForm key={exam.id} exam={exam} /> : <AnswerKey exam={exam} />
}

function AnswerKey({ exam }: { exam: Exam }) {
  return (
    <Section title="Gabarito" description="Só quem criou a prova ou o gestor pode alterar o gabarito.">
      <ol className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-3">
        {exam.questions.map((question) => (
          <li key={question.id} className="flex items-start gap-3 rounded-lg border p-3 text-sm">
            <span className="w-7 shrink-0 pt-1.5 font-semibold">{question.number}.</span>
            <span aria-label={`Letra correta: ${alternativeLetter(question.correctIndex)}`} className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary font-semibold text-primary-foreground">{alternativeLetter(question.correctIndex)}</span>
            <span className="min-w-0 break-words pt-1.5">
              {shortTopic(question)}
              {question.statement && <span className="mt-1 line-clamp-2 text-[13px] text-muted-foreground">{question.statement}</span>}
            </span>
          </li>
        ))}
      </ol>
    </Section>
  )
}
