import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { env } from '../env'

const endpoint = env.DO_SPACES_ENDPOINT || env.MINIO_ENDPOINT
const bucket = env.DO_SPACES_BUCKET || env.MINIO_BUCKET
const region = env.DO_SPACES_REGION || env.MINIO_REGION
const accessKeyId = env.DO_SPACES_KEY || env.MINIO_KEY
const secretAccessKey = env.DO_SPACES_SECRET || env.MINIO_SECRET

const wait = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds))

function createClient() {
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    return null
  }

  return new S3Client({
    endpoint,
    region,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  })
}

async function ensureBucket(client: S3Client) {
  try {
    await client.send(new HeadBucketCommand({ Bucket: bucket }))
  } catch (error) {
    const code = typeof error === 'object' && error !== null && '$metadata' in error
      ? (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode
      : undefined

    if (code !== 404) {
      throw error
    }

    await client.send(new CreateBucketCommand({ Bucket: bucket }))
  }

  if (!env.MINIO_PUBLIC_READ || !env.MINIO_ENDPOINT) return

  await client.send(new PutBucketPolicyCommand({
    Bucket: bucket,
    Policy: JSON.stringify({
      Version: '2012-10-17',
      Statement: [{
        Sid: 'PublicReadObjects',
        Effect: 'Allow',
        Principal: '*',
        Action: ['s3:GetObject'],
        Resource: [`arn:aws:s3:::${bucket}/*`],
      }],
    }),
  }))
}

async function main() {
  const client = createClient()
  if (!client) {
    console.log('Storage não configurado; inicialização ignorada.')
    return
  }

  let lastError: unknown
  for (let attempt = 1; attempt <= 60; attempt += 1) {
    try {
      await ensureBucket(client)
      console.log(`Bucket ${bucket} pronto.`)
      return
    } catch (error) {
      lastError = error
      if (attempt < 60) await wait(5000)
    }
  }

  throw lastError
}

main().catch((error) => {
  console.error('Falha ao inicializar o storage:', error)
  process.exit(1)
})
