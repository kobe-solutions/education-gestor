import { describe, expect, it } from 'vitest'
import { averageFrameDifference } from '../../../features/facial/hooks/useCamera'

describe('averageFrameDifference', () => {
  it('retorna zero para amostras idênticas', () => {
    const frame = new Uint8ClampedArray(64 * 48 * 4).fill(120)
    expect(averageFrameDifference(frame, frame)).toBe(0)
  })

  it('detecta mudança de luz/movimento entre quadros', () => {
    const previous = new Uint8ClampedArray(64 * 48 * 4).fill(40)
    const current = new Uint8ClampedArray(64 * 48 * 4).fill(160)
    expect(averageFrameDifference(previous, current)).toBe(120)
  })
})
