import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { resolveStorageConfig } from './storageConfig'

const config = resolveStorageConfig()

const s3 = config
  ? new S3Client({
      endpoint: config.endpoint,
      region: config.region,
      forcePathStyle: config.forcePathStyle,
      requestChecksumCalculation: 'WHEN_REQUIRED',
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    })
  : null

const UPLOAD_TIMEOUT_MS = 30_000

export async function uploadFile(
  key: string,
  body: Buffer,
  contentType: string,
): Promise<string> {
  if (!s3 || !config) {
    throw new Error('Storage not configured. Set DO_SPACES_* or MINIO_* env vars.')
  }

  const upload = s3.send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  )
  await Promise.race([
    upload,
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Storage upload timeout')), UPLOAD_TIMEOUT_MS)
    }),
  ])

  return `${config.publicBaseUrl}/${key}`
}

export async function deleteFile(key: string): Promise<void> {
  if (!s3 || !config) return

  await s3.send(
    new DeleteObjectCommand({
      Bucket: config.bucket,
      Key: key,
    }),
  )
}

export function extractKeyFromUrl(url: string): string {
  if (!config) return url
  const base = config.publicBaseUrl.replace(/\/$/, '')
  if (url.startsWith(`${base}/`)) return url.slice(base.length + 1)
  const marker = `/schools/`
  const index = url.indexOf(marker)
  if (index >= 0) return url.slice(index + 1)
  return url.replace(`${base}/`, '')
}