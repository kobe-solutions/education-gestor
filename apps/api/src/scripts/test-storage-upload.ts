import { uploadFile } from '../lib/storage'
import { resolveStorageConfig } from '../lib/storageConfig'

async function main() {
  const config = resolveStorageConfig()
  if (!config) {
    console.error('Storage não configurado.')
    process.exit(1)
  }
  console.log('Endpoint API:', config.endpoint)
  console.log('URL pública:', config.publicBaseUrl)

  const key = `diagnostics/${Date.now()}-probe.txt`
  const url = await uploadFile(key, Buffer.from('iris-storage-probe'), 'text/plain')
  console.log('Upload OK:', url)
}

main().catch((error) => {
  console.error('Upload falhou:', error instanceof Error ? error.message : error)
  process.exit(1)
})