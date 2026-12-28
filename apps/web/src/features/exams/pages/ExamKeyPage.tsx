import { useEffect, useState } from 'react'
import type { Exam } from '@education-gestor/types'
import { Badge } from '../../../components/ui/badge'
import { alternativeLetter } from '../../questions/labels'
import { Section } from '../components/Section'
import { shortTopic } from '../labels'
import { ExamForm } from './ExamFormPage'
import { useExamContext } from './ExamLayout'

export function ExamKeyPage() {
  const { exam } = useExamContext()
  const [current, setCurrent] = useState(exam)
  const [revision, setRevision] = useState(0)
  useEffect(() => { setCurrent(exam); setRevision(0) }, [exam.id])
  if (!current.canEdit) return <AnswerKey exam={current} />
  return (
    <ExamForm
      key={`${current.id}-${revision}`}
      exam={current}
      onSaved={(saved) => { setCurrent(saved); setRevision((value) => value + 1) }}
    />
  )
}

function originOf(question: Exam['questions'][number]) {
  if (question.questionId) return 'Do banco'
  if (question.statement) return 'Avulsa'
  return 'Só gabarito'
}

function AnswerKey({ exam }: { exam: Exam }) {
  return (
    <Section title="Questões e gabarito" description="Só quem criou a avaliação ou o gestor pode alterar as questões.">
      <ol className="space-y-3">
        {exam.questions.map((question) => (
          <li key={question.id} className="flex items-start gap-3 rounded-lg border p-3 text-sm">
            <span className="w-7 shrink-0 pt-1.5 font-semibold">{question.number}.</span>
            <span aria-label={`Letra correta: ${alternativeLetter(question.correctIndex)}`} className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary font-semibold text-primary-foreground">{alternativeLetter(question.correctIndex)}</span>
            <span className="min-w-0 break-words pt-1">
              <Badge variant="outline">{originOf(question)}</Badge>
              <span className="mt-1 block">{shortTopic(question)}</span>
              {question.statement && <span className="mt-1 block text-[13px] text-muted-foreground">{question.statement}</span>}
            </span>
          </li>
        ))}
      </ol>
    </Section>
  )
}
