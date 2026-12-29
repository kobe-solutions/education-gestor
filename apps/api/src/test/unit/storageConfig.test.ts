import { describe, expect, it } from 'vitest'
import { normalizeSpacesEndpoint } from '../../lib/storageConfig'

describe('configuração do storage', () => {
  it('normaliza o endpoint do DigitalOcean Spaces para o host regional', () => {
    expect(normalizeSpacesEndpoint('https://lucrei.nyc3.digitaloceanspaces.com', 'lucrei', 'nyc3'))
      .toBe('https://nyc3.digitaloceanspaces.com')
  })

  it('mantém endpoint regional já informado', () => {
    expect(normalizeSpacesEndpoint('https://nyc3.digitaloceanspaces.com', 'lucrei', 'nyc3'))
      .toBe('https://nyc3.digitaloceanspaces.com')
  })
})