import { randomUUID } from 'node:crypto'
import { extractKeyFromUrl, uploadFile } from '../../lib/storage'
import type { SaveQuestionInput } from './questions.schema'

const ALLOWED_KEY_PREFIX = 'schools/'

export function questionImageKeyPrefix(schoolId: string, authorId: string) {
  return `schools/${schoolId}/questions/${authorId}/`
}

function storageKeyFromUrl(url: string) {
  const key = extractKeyFromUrl(url)
  if (key.startsWith(ALLOWED_KEY_PREFIX)) return key
  const marker = '/schools/'
  const index = url.indexOf(marker)
  if (index >= 0) return url.slice(index + 1)
  return key
}

export function assertQuestionImageUrls(urls: (string | null | undefined)[], schoolId: string, authorId: string) {
  const prefix = questionImageKeyPrefix(schoolId, authorId)
  for (const url of urls) {
    if (!url) continue
    const key = storageKeyFromUrl(url)
    if (!key.startsWith(prefix)) {
      throw new Error('Invalid question image')
    }
  }
}

export function prepareQuestionImages(input: SaveQuestionInput): { statementImages: string[]; alternativeImages: (string | null)[] } {
  const statementImages = input.statementImages ?? []
  const alternativeImages = input.alternatives.map((_, index) => input.alternativeImages?.[index] ?? null)
  return { statementImages, alternativeImages }
}

export async function uploadQuestionImageService(
  schoolId: string,
  authorId: string,
  buffer: Buffer,
  mimeType: string,
  ext: string,
) {
  const key = `${questionImageKeyPrefix(schoolId, authorId)}${randomUUID()}.${ext}`
  const url = await uploadFile(key, buffer, mimeType)
  return { url, key }
}