import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify'
import { authenticate } from '../../middlewares/auth'
import { injectTenant } from '../../middlewares/tenant'
import { authorizeRoles } from '../../middlewares/authorize'
import { getSchoolId } from '../../lib/routeHelpers'
import { errorHandler, handleRouteError, successHandler } from '../../lib/responseHandlers'
import {
  OmrEngineError,
  omrEnginePreflight,
  omrEngineRead,
  omrEngineTemplate,
  type OmrEngineFile,
} from '../../lib/omrClient'
import { attachOmrContextService, OmrContextError } from './omr.service'
import { omrPreflightFieldsSchema, omrReadFieldsSchema, omrTemplateQuerySchema } from './omr.schema'

const MAX_OMR_FILE_BYTES = 20 * 1024 * 1024
const MAX_OMR_PIXELS = 40_000_000
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const omrAllowed = [
  authenticate,
  injectTenant,
  authorizeRoles(['gestor', 'secretaria', 'professor']),
]

class OmrInputError extends Error {
  readonly statusCode: number
  constructor(message: string, statusCode: number) {
    super(message)
    this.name = 'OmrInputError'
    this.statusCode = statusCode
  }
}

function detectImageMime(buffer: Buffer): 'image/jpeg' | 'image/png' | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return 'image/png'
  }
  return null
}

function readPngDimensions(buffer: Buffer) {
  if (buffer.length < 24 || buffer.toString('ascii', 12, 16) !== 'IHDR') return null
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

function readJpegDimensions(buffer: Buffer) {
  let offset = 2
  while (offset + 1 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1
      continue
    }
    let marker = buffer[offset + 1]
    while (marker === 0xff && offset + 2 < buffer.length) {
      offset += 1
      marker = buffer[offset + 1]
    }
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2
      continue
    }
    if (marker === 0xd9 || marker === 0xda) return null
    if (offset + 4 > buffer.length) return null
    const segmentLength = buffer.readUInt16BE(offset + 2)
    if (segmentLength < 2) return null
    const isSof =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    if (isSof) {
      if (offset + 9 > buffer.length) return null
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) }
    }
    offset += 2 + segmentLength
  }
  return null
}

function isMultipartLimitError(error: unknown) {
  if (typeof error !== 'object' || error === null) return false
  const record = error as { code?: unknown; statusCode?: unknown }
  return (
    record.statusCode === 413 ||
    record.code === 'FST_REQ_FILE_TOO_LARGE' ||
    record.code === 'FST_FILES_LIMIT' ||
    record.code === 'FST_PARTS_LIMIT' ||
    record.code === 'FST_FIELDS_LIMIT'
  )
}

async function parseOmrMultipart(request: FastifyRequest): Promise<{
  fields: Record<string, string | undefined>
  file: OmrEngineFile
}> {
  if (!request.isMultipart()) {
    throw new OmrInputError('Envie a imagem como multipart/form-data no campo file.', 400)
  }
  const fields: Record<string, string | undefined> = {}
  let file: OmrEngineFile | null = null
  try {
    for await (const part of request.parts({
      limits: { fileSize: MAX_OMR_FILE_BYTES, files: 1, fields: 16 },
    })) {
      if (part.type === 'field') {
        if (typeof part.value === 'string') fields[part.fieldname] = part.value
        continue
      }
      if (part.fieldname !== 'file') {
        part.file.destroy()
        throw new OmrInputError('Envie a imagem no campo file.', 400)
      }
      if (file) {
        part.file.destroy()
        throw new OmrInputError('Envie apenas uma imagem por leitura.', 400)
      }
      const buffer = await part.toBuffer()
      const mimetype = detectImageMime(buffer)
      if (!mimetype) {
        throw new OmrInputError('Envie uma imagem JPG ou PNG válida.', 422)
      }
      const dimensions =
        mimetype === 'image/png' ? readPngDimensions(buffer) : readJpegDimensions(buffer)
      if (dimensions && dimensions.width * dimensions.height > MAX_OMR_PIXELS) {
        throw new OmrInputError('A imagem excede o limite de 40 megapixels.', 413)
      }
      file = {
        buffer,
        mimetype,
        filename: mimetype === 'image/png' ? 'folha.png' : 'folha.jpg',
      }
    }
  } catch (error) {
    if (error instanceof OmrInputError) throw error
    if (isMultipartLimitError(error)) {
      throw new OmrInputError('A imagem excede o limite de 20 MB.', 413)
    }
    throw new OmrInputError('Não foi possível ler o formulário enviado.', 400)
  }
  if (!file) {
    throw new OmrInputError('Envie uma imagem JPG ou PNG da folha.', 400)
  }
  return { fields, file }
}

function mapEngineError(
  error: OmrEngineError,
  timeoutMessage = 'Tempo esgotado ao ler a folha. Tente novamente.',
  fallbackMessage = 'Não foi possível concluir a leitura da folha. Tente novamente.',
): { message: string; status: number } {
  if (error.statusCode === 504) {
    return { message: timeoutMessage, status: 504 }
  }
  if (error.statusCode === 413) {
    return { message: 'A imagem excede o limite permitido pelo serviço de leitura.', status: 413 }
  }
  if (error.statusCode === 415 || error.statusCode === 422) {
    const engineMessage = error.message.trim()
    return {
      message: engineMessage && engineMessage.length <= 300
        ? engineMessage
        : 'Não foi possível ler a folha. Verifique o enquadramento e tente novamente.',
      status: 422,
    }
  }
  if (error.statusCode === 401 || error.statusCode === 403 || error.statusCode === 503) {
    return {
      message: 'Serviço de leitura de gabaritos indisponível. Tente novamente em instantes.',
      status: 503,
    }
  }
  return { message: fallbackMessage, status: 502 }
}

function handleOmrRouteError(
  reply: FastifyReply,
  error: unknown,
  invalidMessage: string,
  timeoutMessage?: string,
  fallbackMessage?: string,
) {
  if (error instanceof OmrInputError) {
    return errorHandler(reply, error.message, error.statusCode)
  }
  if (error instanceof OmrContextError) {
    return errorHandler(reply, error.message, error.statusCode)
  }
  if (error instanceof OmrEngineError) {
    const mapped = mapEngineError(error, timeoutMessage, fallbackMessage)
    return errorHandler(reply, mapped.message, mapped.status)
  }
  return handleRouteError(reply, error, invalidMessage)
}

export async function omrRoutes(app: FastifyInstance) {
  app.get('/omr/template', { preHandler: omrAllowed }, async (request, reply) => {
    try {
      getSchoolId(request)
      const input = omrTemplateQuerySchema.parse(request.query)
      const file = await omrEngineTemplate(input)
      reply.header('Content-Type', file.mimetype)
      reply.header('Content-Disposition', `attachment; filename="${file.filename}"`)
      reply.header('Cache-Control', 'no-store')
      return reply.send(file.buffer)
    } catch (error) {
      return handleOmrRouteError(
        reply,
        error,
        'Revise os dados do modelo de folha e tente novamente.',
        'Tempo esgotado ao gerar o modelo da folha. Tente novamente.',
        'Não foi possível gerar o modelo da folha. Tente novamente.',
      )
    }
  })

  app.post('/omr/preflight', { preHandler: omrAllowed }, async (request, reply) => {
    try {
      getSchoolId(request)
      const { fields, file } = await parseOmrMultipart(request)
      const input = omrPreflightFieldsSchema.parse(fields)
      const result = await omrEnginePreflight({ file, ...input })
      return successHandler(reply, 'Prévia analisada com sucesso.', 200, result)
    } catch (error) {
      return handleOmrRouteError(reply, error, 'Revise os dados da prévia e tente novamente.')
    }
  })

  app.post('/omr/read', { preHandler: omrAllowed }, async (request, reply) => {
    try {
      const schoolId = getSchoolId(request)
      const { fields, file } = await parseOmrMultipart(request)
      const { classId, assessmentId, ...engineInput } = omrReadFieldsSchema.parse(fields)
      const engineResult = await omrEngineRead({ file, ...engineInput })
      const result = classId
        ? await attachOmrContextService({ schoolId, classId, assessmentId, result: engineResult })
        : engineResult
      const message = result.grade?.status === 'saved'
        ? 'Folha lida e nota registrada automaticamente. Confira as respostas antes de usar o resultado.'
        : 'Folha lida. Confira as respostas antes de usar o resultado.'
      return successHandler(reply, message, 200, result)
    } catch (error) {
      return handleOmrRouteError(reply, error, 'Revise os dados da folha e tente novamente.')
    }
  })
}
