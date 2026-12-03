import { describe, expect, it } from 'vitest'
import { compareSize, coverRect } from './_sprite'

describe('compareSize', () => {
  it('keeps the larger dimension of each axis', () => {
    expect(compareSize({ width: 120, height: 80 }, { width: 60, height: 140 })).toEqual({
      width: 120,
      height: 140,
    })
  })

  it('is the shared size when both images match', () => {
    expect(compareSize({ width: 100, height: 50 }, { width: 100, height: 50 })).toEqual({
      width: 100,
      height: 50,
    })
  })
})

describe('coverRect', () => {
  it('draws at native size when sizes match', () => {
    expect(coverRect({ width: 100, height: 50 }, { width: 100, height: 50 })).toEqual({
      dx: 0,
      dy: 0,
      dw: 100,
      dh: 50,
    })
  })

  it('fills the wider axis and crops the overflow, centered', () => {
    expect(coverRect({ width: 50, height: 25 }, { width: 100, height: 100 })).toEqual({
      dx: -50,
      dy: 0,
      dw: 200,
      dh: 100,
    })
  })

  it('fills the taller axis and crops the overflow, centered', () => {
    expect(coverRect({ width: 100, height: 200 }, { width: 100, height: 100 })).toEqual({
      dx: 0,
      dy: -50,
      dw: 100,
      dh: 200,
    })
  })
})
