function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const OPENERS = ['hey', 'hi', 'hello', 'good evening', 'hey there']
const REPLIES = ['haha', 'sounds good', 'where are you', 'maybe later', 'on my way', 'what are you up to', 'sure']
const TYPES: [string, number][] = [
  ['Text', 0.85],
  ['Album', 0.1],
  ['Image', 0.04],
  ['Location', 0.01],
]
const HOUR = 3_600_000
const DAY = 24 * HOUR
// Six in ten made-up conversations start between 20:00 and 04:00, so the landing skyline has night windows to light. The same random draw is used, so dates and lengths do not change.
const timeOfDay = (u: number) => (u < 0.6 ? Math.floor((20 * HOUR + (u / 0.6) * 8 * HOUR) % DAY) : Math.floor(((u - 0.6) / 0.4) * DAY))
const FROM = Date.UTC(2023, 2, 4)
const TO = Date.UTC(2026, 11, 20)

export const DEMO_SEED = 20261223

// Raw, export-shaped reports, so the demo goes through the same code as a real export.
export function demoExport(seed = DEMO_SEED, scale = 1) {
  const rand = mulberry32(seed)
  const pick = <T>(items: T[]) => items[Math.floor(rand() * items.length)]
  const weighted = (pairs: [string, number][]) => {
    let r = rand()
    for (const [value, weight] of pairs) if ((r -= weight) <= 0) return value
    return pairs[0][0]
  }

  const conversations = []
  for (let i = 0; i < 150 * scale; i++) {
    let at = FROM + Math.floor(rand() * ((TO - FROM) / DAY)) * DAY + timeOfDay(rand())
    const length = rand() < 0.3 ? 1 : Math.ceil(-Math.log(1 - rand()) * 8)
    const messages = []
    for (let m = 0; m < length && at < TO; m++) {
      const type = m === 0 ? 'Text' : weighted(TYPES)
      const body = type === 'Text' ? { text: pick(m === 0 ? OPENERS : REPLIES) } : { file: `made-up-${i}-${m}` }
      const typeless = m > 0 && rand() < 0.01
      messages.push({ time: new Date(at).toISOString(), type: typeless ? null : type, sender: null, body: typeless ? null : body })
      at += Math.floor(rand() * 900_000) + 20_000
    }
    conversations.push({ messages })
  }

  const within = (from: number, to: number, count: number) =>
    Array.from({ length: count }, () => from + Math.floor(rand() * (to - from)))
  const clock = (at: number) => new Date(at).toISOString().replace('T', ' ').replace('Z', '')

  return {
    chat_report: { conversations },
    location_report: {
      locations: within(Date.UTC(2024, 11, 19), Date.UTC(2026, 11, 18), 60).map((at) => ({ timestampUTC: new Date(at).toISOString() })),
    },
    login_report: {
      loginActivity: within(Date.UTC(2026, 8, 21), Date.UTC(2026, 11, 20), 40).map((at) => ({ timestamp: clock(at) })),
    },
    right_now_report: { posts: [] },
  }
}
