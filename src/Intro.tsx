import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import { FIRST_MESSAGE_CAVEAT, formatCount, NIGHT_SPAN } from './core/copy'
import { introFirstFormula, introLongestFormula, nightFormula, totalFormula } from './core/formulas'
import { Formula } from './Formula'
import { INTRO_METHOD } from './core/methods'
import { Method } from './Method'
import { spanText } from './core/conversations'
import type { IntroFacts } from './core/intro'
import { dayText } from './dates'

type Slide = { title: string; figure: string; lines: string[]; how: string[]; formula?: { label: string; text: string } }

type Props = {
  hidden: boolean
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
      how: INTRO_METHOD.coverage,
    },
    {
      title: 'How much you wrote',
      figure: formatCount(facts.messages),
      lines: [`messages sent, in ${plural(facts.conversations, 'conversation', 'conversations')}.`],
      how: INTRO_METHOD.messages,
      formula: { label: 'the total', text: totalFormula(facts.messages, facts.conversations) },
    },
    {
      title: 'Your week and your nights',
      figure: `${facts.nightPercent}%`,
      lines: [`of your messages were sent at night, from ${NIGHT_SPAN} in the ${timeZone} time zone.`, `Your busiest day of the week was ${facts.busiestDay}.`],
      how: INTRO_METHOD.week,
      formula: { label: 'the night share', text: nightFormula(facts.night, facts.weekTotal, facts.nightPercent) },
    },
    {
      title: 'Your first message',
      figure: dayText(facts.first.date),
      lines: [`at ${facts.first.time}. ${FIRST_MESSAGE_CAVEAT}`],
      how: INTRO_METHOD.first,
      formula: { label: 'the first message', text: introFirstFormula(facts.conversations, dayText(facts.first.date), facts.first.time) },
    },
    {
      title: 'Your longest conversation',
      figure: plural(facts.longest.size, 'message', 'messages'),
      lines: ['You sent this many in your biggest conversation.', `From its first to its last message: ${spanText(facts.longest.spanMs).toLowerCase()}.`],
      how: INTRO_METHOD.longest,
      formula: { label: 'the biggest conversation', text: introLongestFormula(facts.longest.size, facts.conversations) },
    },
  ]
}

export function Intro({ hidden, heading, facts, timeZone, onDone }: Props) {
  const all = slides(facts, timeZone)
  const [index, setIndex] = useState(0)
  const start = useRef<number | null>(null)
  const swiped = useRef(false)
  const last = index === all.length - 1
  const slide = all[index]

  const hiddenRef = useRef(hidden)
  useEffect(() => {
    hiddenRef.current = hidden
  }, [hidden])
  const dismissing = useRef(false)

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
      if (hiddenRef.current || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key === 'ArrowRight') move(1)
      else if (event.key === 'ArrowLeft') move(-1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  // A press that closes an open popover is only that, so it neither swipes nor turns the slide.
  function down(event: PointerEvent) {
    dismissing.current = document.querySelector('.formula-panel:popover-open') !== null
    start.current = event.clientX
    swiped.current = false
  }

  function cancel() {
    start.current = null
  }

  // Dragging across text selects it, so neither the drag nor the click that ends it may turn the slide.
  const selecting = () => (getSelection()?.toString().length ?? 0) > 0

  function up(event: PointerEvent) {
    if (start.current === null || dismissing.current) return
    const distance = event.clientX - start.current
    start.current = null
    if (Math.abs(distance) < SWIPE || selecting()) return
    swiped.current = true
    move(distance < 0 ? 1 : -1)
  }

  function tap() {
    if (selecting()) return
    if (swiped.current || dismissing.current) {
      swiped.current = false
      dismissing.current = false
    } else move(1)
  }

  return (
    <section aria-labelledby="title" className="intro" hidden={hidden} onPointerDown={down} onPointerUp={up} onPointerCancel={cancel}>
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
        <div onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()} onPointerUp={(event) => event.stopPropagation()}>
          {slide.formula && <Formula label={slide.formula.label}>{slide.formula.text}</Formula>}
          <Method lines={slide.how} />
        </div>
      </div>
      <div className="choices">
        {index > 0 && (
          <button type="button" className="choice" onClick={() => move(-1)}>
            Back
          </button>
        )}
        {last ? (
          <button type="button" className="choice primary" onClick={finish}>
            Explore your export
          </button>
        ) : (
          <>
            <button type="button" className="choice primary" onClick={() => move(1)}>
              Next
            </button>
            <button type="button" className="choice link" onClick={finish}>
              Skip intro
            </button>
          </>
        )}
      </div>
    </section>
  )
}
