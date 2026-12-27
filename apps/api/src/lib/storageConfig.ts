import { env } from '../env'

export type StorageConfig = {
  endpoint: string
  bucket: string
  region: string
  accessKeyId: string
  secretAccessKey: string
  forcePathStyle: boolean
  publicBaseUrl: string
}

export function normalizeSpacesEndpoint(rawEndpoint: string, bucket: string, region: string) {
  let endpoint = rawEndpoint.replace(/\/$/, '')
  const bucketHost = endpoint.match(/^https?:\/\/([^.]+)\.([^.]+)\.digitaloceanspaces\.com$/i)
  if (bucketHost && bucketHost[1] === bucket) {
    endpoint = `https://${bucketHost[2]}.digitaloceanspaces.com`
  } else if (!endpoint.includes('digitaloceanspaces.com')) {
    endpoint = `https://${region}.digitaloceanspaces.com`
  }
  return endpoint
}

/** MinIO usa path-style; DigitalOcean Spaces usa endpoint regional + host virtual do bucket. */
export function resolveStorageConfig(): StorageConfig | null {
  const accessKeyId = env.DO_SPACES_KEY || env.MINIO_KEY
  const secretAccessKey = env.DO_SPACES_SECRET || env.MINIO_SECRET
  const bucket = env.DO_SPACES_BUCKET || env.MINIO_BUCKET
  if (!accessKeyId || !secretAccessKey || !bucket) return null

  const usesSpaces = !!(env.DO_SPACES_KEY && env.DO_SPACES_SECRET && env.DO_SPACES_ENDPOINT)
  if (usesSpaces) {
    const region = env.DO_SPACES_REGION || 'nyc3'
    const endpoint = normalizeSpacesEndpoint(env.DO_SPACES_ENDPOINT!, bucket, region)
    const publicBaseUrl = (env.DO_SPACES_CDN_URL ?? `https://${bucket}.${region}.digitaloceanspaces.com`).replace(/\/$/, '')
    return {
      endpoint,
      bucket,
      region,
      accessKeyId,
      secretAccessKey,
      forcePathStyle: false,
      publicBaseUrl,
    }
  }

  const endpoint = env.MINIO_ENDPOINT?.replace(/\/$/, '')
  if (!endpoint) return null
  const region = env.MINIO_REGION || 'us-east-1'
  const publicBaseUrl = (env.MINIO_PUBLIC_URL ?? `${endpoint}/${bucket}`).replace(/\/$/, '')
  return {
    endpoint,
    bucket,
    region,
    accessKeyId,
    secretAccessKey,
    forcePathStyle: true,
    publicBaseUrl,
  }
}