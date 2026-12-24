import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { formatCount } from './core/copy'
import { spanText } from './core/conversations'
import type { IntroFacts } from './core/intro'
import { dayText } from './dates'

type Slide = { title: string; figure: string; lines: string[] }

type Props = {
  heading: RefObject<HTMLHeadingElement | null>
  facts: IntroFacts
  timeZone: string
  onDone: () => void
}

// The intro runs once per page load. Nothing is saved, so a reload shows it again.
let seen = false
export const introSeen = () => seen

const SWIPE = 50

const plural = (count: number, one: string, many: string) => `${formatCount(count)} ${count === 1 ? one : many}`

function slides(facts: IntroFacts, timeZone: string): Slide[] {
  return [
    {
      title: 'What your export covers',
      figure: `${dayText(facts.firstDate)} to ${dayText(facts.lastDate)}`,
      lines: ['These are the days your chat report reaches. Anything before the first day is not in this export, so it is unknown, not empty.'],
    },
    {
      title: 'How much you wrote',
      figure: formatCount(facts.messages),
      lines: [`messages sent, in ${plural(facts.conversations, 'conversation', 'conversations')}.`],
    },
    {
      title: 'Your week and your nights',
      figure: `${facts.nightPercent}%`,
      lines: [`of your messages were sent at night, from 18:00 to 06:00 in the ${timeZone} time zone.`, `Your busiest day of the week was ${facts.busiestDay}.`],
    },
    {
      title: 'Your first message',
      figure: dayText(facts.first.date),
      lines: [`at ${facts.first.time}. It may have been a reply, and the conversation may have started before this export begins.`],
    },
    {
      title: 'Your longest conversation',
      figure: plural(facts.longest.size, 'message', 'messages'),
      lines: ['You sent this many in your biggest conversation.', `From its first to its last message: ${spanText(facts.longest.spanMs).toLowerCase()}.`],
    },
  ]
}

export function Intro({ heading, facts, timeZone, onDone }: Props) {
  const all = slides(facts, timeZone)
  const [index, setIndex] = useState(0)
  const start = useRef<number | null>(null)
  const swiped = useRef(false)
  const last = index === all.length - 1
  const slide = all[index]

  const move = (step: number) => setIndex((current) => Math.min(all.length - 1, Math.max(0, current + step)))
  const finish = () => {
    seen = true
    onDone()
  }

  const firstRender = useRef(true)
  useLayoutEffect(() => {
    if (firstRender.current) firstRender.current = false
    else heading.current?.focus()
  }, [index, heading])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'ArrowRight') move(1)
      else if (event.key === 'ArrowLeft') move(-1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  function down(event: PointerEvent) {
    start.current = event.clientX
    swiped.current = false
  }

  function up(event: PointerEvent) {
    if (start.current === null) return
    const distance = event.clientX - start.current
    start.current = null
    if (Math.abs(distance) < SWIPE) return
    swiped.current = true
    move(distance < 0 ? 1 : -1)
  }

  function tap() {
    if (swiped.current) swiped.current = false
    else move(1)
  }

  return (
    <section aria-labelledby="title" className="intro" onPointerDown={down} onPointerUp={up}>
      <p className="note" data-testid="intro-step">
        {index + 1} of {all.length}
      </p>
      <div className="slide" key={index} onClick={tap}>
        <h1 id="title" ref={heading} tabIndex={-1}>
          {slide.title}
        </h1>
        <p className="figure">{slide.figure}</p>
        {slide.lines.map((line) => (
          <p className="lede" key={line}>
            {line}
          </p>
        ))}
      </div>
      <div className="choices">
        {index > 0 && (
          <button type="button" className="choice" onClick={() => move(-1)}>
            Back
          </button>
        )}
        {last ? (
          <button type="button" className="choice" onClick={finish}>
            Explore your export
          </button>
        ) : (
          <>
            <button type="button" className="choice" onClick={() => move(1)}>
              Next
            </button>
            <button type="button" className="choice" onClick={finish}>
              Skip intro
            </button>
          </>
        )}
      </div>
    </section>
  )
}
