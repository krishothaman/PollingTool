import { describe, expect, it } from 'vitest'
import { STAR_CLEARANCE, STAR_GAP, layoutStars } from './stars'

const phone = { width: 375, height: 150, keepOut: { left: 20, top: 66, right: 355, bottom: 130 } }
const laptop = { width: 1440, height: 260, keepOut: { left: 480, top: 150, right: 960, bottom: 232 } }

describe('layoutStars', () => {
  it.each([
    ['phone', phone],
    ['laptop', laptop],
  ])('keeps stars apart on a %s', (_, sky) => {
    const stars = layoutStars('poll-1', sky, 140)
    expect(stars.length).toBeGreaterThan(10)
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        expect(Math.hypot(stars[i].x - stars[j].x, stars[i].y - stars[j].y)).toBeGreaterThanOrEqual(STAR_GAP)
      }
    }
  })

  it.each([
    ['phone', phone],
    ['laptop', laptop],
  ])('keeps stars clear of the caption on a %s', (_, sky) => {
    const k = sky.keepOut
    for (const s of layoutStars('poll-1', sky, 140)) {
      const inside =
        s.x > k.left - STAR_CLEARANCE &&
        s.x < k.right + STAR_CLEARANCE &&
        s.y > k.top - STAR_CLEARANCE &&
        s.y < k.bottom + STAR_CLEARANCE
      expect(inside).toBe(false)
      expect(s.x).toBeGreaterThan(0)
      expect(s.x).toBeLessThan(sky.width)
      expect(s.y).toBeGreaterThan(0)
      expect(s.y).toBeLessThan(sky.height)
    }
  })

  it('gives the same sky for the same poll', () => {
    expect(layoutStars('poll-1', phone, 140)).toEqual(layoutStars('poll-1', phone, 140))
    expect(layoutStars('poll-1', phone, 140)).not.toEqual(layoutStars('poll-2', phone, 140))
  })

  it('never returns more than the cap', () => {
    expect(layoutStars('poll-1', laptop, 5)).toHaveLength(5)
  })
})
