import { describe, it, expect } from 'vitest'
import { computeAgeGroup, hashDeviceToken } from '../../modules/facial/facial.service'

describe('computeAgeGroup', () => {
  const reference = new Date('2026-12-24T12:00:00Z')

  it('trata ausência de data de nascimento como menor', () => {
    expect(computeAgeGroup(null, reference)).toBe('child')
    expect(computeAgeGroup('', reference)).toBe('child')
    expect(computeAgeGroup('data-invalida', reference)).toBe('child')
  })

  it('classifica criança, adolescente e adulto corretamente', () => {
    expect(computeAgeGroup('2018-12-24', reference)).toBe('child')
    expect(computeAgeGroup('2014-12-25', reference)).toBe('child')
    expect(computeAgeGroup('2014-12-24', reference)).toBe('teen')
    expect(computeAgeGroup('2008-12-25', reference)).toBe('teen')
    expect(computeAgeGroup('2008-12-24', reference)).toBe('adult')
    expect(computeAgeGroup('1990-01-01', reference)).toBe('adult')
  })
})

describe('hashDeviceToken', () => {
  it('é determinístico e não reversível para o token cru', () => {
    const hash = hashDeviceToken('fdev_token_teste')
    expect(hash).toHaveLength(64)
    expect(hash).toBe(hashDeviceToken('fdev_token_teste'))
    expect(hash).not.toContain('fdev_token_teste')
    expect(hashDeviceToken('fdev_outro')).not.toBe(hash)
  })
})
