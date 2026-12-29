import { z } from 'zod'

const questionsField = z.coerce
  .number()
  .int('Informe um número inteiro de questões.')
  .min(1, 'Informe de 1 a 100 questões.')
  .max(100, 'Informe de 1 a 100 questões.')

const choicesField = z.coerce
  .number()
  .int('Informe um número inteiro de alternativas.')
  .min(2, 'Informe de 2 a 5 alternativas.')
  .max(5, 'Informe de 2 a 5 alternativas.')

const optionalText = (max: number, message: string) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().trim().max(max, message).optional(),
  )

const optionalUuid = (message: string) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.string().uuid(message).optional(),
  )

function normalizeAnswerKey(
  raw: string,
  questions: number,
  choices: number,
): Array<string | null> | string {
  const text = raw.trim()
  let values: unknown[]
  if (text.startsWith('[')) {
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      return 'Gabarito inválido. Envie uma lista JSON ou alternativas separadas por vírgula.'
    }
    if (!Array.isArray(parsed)) {
      return 'Gabarito inválido. Envie uma lista JSON ou alternativas separadas por vírgula.'
    }
    values = parsed
  } else {
    values = text.split(',').map((part) => part.trim())
  }
  if (values.length !== questions) {
    return `O gabarito precisa ter ${questions} entradas, uma por questão.`
  }
  const allowed = new Set(
    Array.from({ length: choices }, (_, index) => String.fromCharCode(65 + index)),
  )
  const normalized: Array<string | null> = []
  for (const value of values) {
    if (value === null || (typeof value === 'string' && value.trim() === '')) {
      normalized.push(null)
      continue
    }
    if (typeof value === 'string') {
      const upper = value.trim().toUpperCase()
      if (allowed.has(upper)) {
        normalized.push(upper)
        continue
      }
    }
    return 'O gabarito contém uma alternativa que não existe neste modelo de folha.'
  }
  return normalized
}

export const omrPreflightFieldsSchema = z.object({
  questions: questionsField,
  choices: choicesField,
})

const omrReadBaseSchema = z.object({
  questions: questionsField,
  choices: choicesField,
  title: optionalText(120, 'O título deve ter no máximo 120 caracteres.'),
  answer_key: optionalText(5000, 'O gabarito enviado é longo demais.'),
  class_id: optionalUuid('Selecione uma turma válida para a leitura.'),
  assessment_id: optionalUuid('Selecione uma avaliação válida para a leitura.'),
  include_overlay: z.preprocess((value) => value === 'true' || value === true, z.boolean()).optional().default(false),
})

export const omrReadFieldsSchema = omrReadBaseSchema
  .superRefine((data, ctx) => {
    if (data.assessment_id && !data.class_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['assessment_id'],
        message: 'Selecione a turma antes de informar a avaliação.',
      })
    }
    if (data.answer_key === undefined) return
    const result = normalizeAnswerKey(data.answer_key, data.questions, data.choices)
    if (typeof result === 'string') {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['answer_key'], message: result })
    }
  })
  .transform((data) => {
    const answerKey =
      data.answer_key === undefined
        ? undefined
        : (normalizeAnswerKey(data.answer_key, data.questions, data.choices) as Array<string | null>)
    return {
      questions: data.questions,
      choices: data.choices,
      ...(data.title ? { title: data.title } : {}),
      ...(answerKey ? { answerKey } : {}),
      ...(data.class_id ? { classId: data.class_id } : {}),
      ...(data.assessment_id ? { assessmentId: data.assessment_id } : {}),
      includeOverlay: data.include_overlay,
    }
  })

export const omrTemplateQuerySchema = z
  .object({
    questions: questionsField,
    choices: choicesField,
    title: optionalText(120, 'O título deve ter no máximo 120 caracteres.'),
    format: z.enum(['pdf', 'png']).default('pdf'),
    printSize: z.enum(['A4', 'A5', 'A6', 'A7']).default('A4'),
    copiesPerA4: z.coerce
      .number()
      .int('Use 1, 2, 4, 6, 8 ou 12 cópias por A4.')
      .refine((value) => [1, 2, 4, 6, 8, 12].includes(value), {
        message: 'Use 1, 2, 4, 6, 8 ou 12 cópias por A4.',
      })
      .default(1),
  })
  .superRefine((data, ctx) => {
    if (data.copiesPerA4 > 1 && (data.format !== 'pdf' || data.printSize !== 'A4')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['copiesPerA4'],
        message: 'A repetição de cópias exige PDF em tamanho A4.',
      })
    }
  })

export type OmrPreflightFields = z.infer<typeof omrPreflightFieldsSchema>
export type OmrReadFields = z.infer<typeof omrReadFieldsSchema>
export type OmrTemplateQuery = z.infer<typeof omrTemplateQuerySchema>
