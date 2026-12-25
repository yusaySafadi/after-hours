import { memo, type Ref } from 'react'
import type { Category, ConversationDetail as Detail } from './core/detail'
import { spanText } from './core/conversations'
import {
  CATEGORIES_FACT,
  DETAIL_BACK,
  DETAIL_CLOSE,
  DETAIL_FACTS_TITLE,
  DETAIL_LOADING,
  DETAIL_TIMELINE_TITLE,
  FIRST_MESSAGE_CAVEAT,
  FIRST_MESSAGE_FACT,
  FIRST_MESSAGE_METHOD,
  formatCount,
  GAP_FACT,
  messageCountText,
  NO_GAP,
  NO_TEXT,
  SIZE_FACT,
  SHOW_TEXT,
  SHOW_TEXT_NOTE,
  SPAN_FACT,
  STARTED_EARLIER,
  TEXT_LOADING,
  textCutText,
} from './core/copy'
import { firstMessageFormula, gapFormula, sizeFormula, spanFormula } from './core/formulas'
import { Formula } from './Formula'
import { detailInsight } from './core/insights'
import { FACTS_METHOD, INSIGHT_METHOD } from './core/methods'
import { Insight } from './Insight'
import { Method } from './Method'
import { TEXT_LIMIT, type RevealedText } from './core/reveal'
import { dayText } from './dates'
import { useProgressive } from './progressive'

const NONE: never[] = []

const ICONS: Record<Category, string> = {
  Text: 'M4 5h16v11H9l-5 4z',
  Albums: 'M3 7h13v13H3zM8 3h13v13',
  'Photos and video': 'M3 6h18v13H3zM10 9.5v6l5-3z',
  Location: 'M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12zM12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  Other: 'M5 12h.01M12 12h.01M19 12h.01',
}

function CategoryIcon({ category }: { category: Category }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[category]} />
    </svg>
  )
}

export type Reveal = {
  shown: boolean
  texts: RevealedText[] | null
  onChange: (shown: boolean) => void
}

type Props = {
  detail: Detail | null
  heading: Ref<HTMLHeadingElement>
  reveal: Reveal
  onClose: () => void
  phone: boolean
}

const MESSAGE_CHUNK = 200

// A full chunk keeps the same props while later ones are added, so React skips it and a long conversation is not rebuilt on every frame.
const MessageChunk = memo(function MessageChunk({ messages, start, end, texts }: { messages: Detail['messages']; start: number; end: number; texts: RevealedText[] | null }) {
  return messages.slice(start, end).map((message, offset) => {
    const words = texts?.[start + offset]
    return (
      <li key={start + offset}>
        <CategoryIcon category={message.category} />
        <span className="what">{message.category}</span>
        <span className="when">
          {dayText(message.date)}, {message.time}
        </span>
        {words?.text && (
          <span className="words">
            {words.text}
            {words.truncated && (
              <>
                {'… '}
                <span className="when">{textCutText(TEXT_LIMIT, words.length)}</span>
              </>
            )}
          </span>
        )}
      </li>
    )
  })
})

export function ConversationDetail({ detail, heading, reveal, onClose, phone }: Props) {
  const { shown } = useProgressive(detail?.messages ?? NONE, MESSAGE_CHUNK)
  const close = (
    <button type="button" className="choice link" onClick={onClose}>
      {phone ? DETAIL_BACK : DETAIL_CLOSE}
    </button>
  )
  if (!detail) {
    return (
      <>
        {phone && close}
        <p role="status" className="note">
          {DETAIL_LOADING}
        </p>
      </>
    )
  }
  const first = detail.messages[0]
  const insight = detailInsight(detail)
  return (
    <>
      {phone && close}
      <h3 ref={heading} tabIndex={-1}>
        {dayText(first.date)}, {first.time}
      </h3>
      {!phone && close}
      <Insight insight={insight} testId="insight-detail" />
      <h4>{DETAIL_FACTS_TITLE}</h4>
      <dl className="facts">
        <dt>{FIRST_MESSAGE_FACT}</dt>
        <dd>
          {dayText(first.date)}, {first.time}
          <Formula label="the first message">{firstMessageFormula(detail)}</Formula>
          {detail.mayHaveStartedEarlier && <p className="note">{STARTED_EARLIER}</p>}
          <p className="note">
            {FIRST_MESSAGE_METHOD} {FIRST_MESSAGE_CAVEAT}
          </p>
        </dd>
        <dt>{SIZE_FACT}</dt>
        <dd>
          {messageCountText(detail.size)}
          <Formula label="the conversation size">{sizeFormula(detail)}</Formula>
        </dd>
        <dt>{SPAN_FACT}</dt>
        <dd>
          {spanText(detail.spanMs)}
          <Formula label="the conversation span">{spanFormula(detail)}</Formula>
        </dd>
        <dt>{GAP_FACT}</dt>
        <dd>
          {detail.longestGapMs === null ? NO_GAP : spanText(detail.longestGapMs)}
          <Formula label="the longest quiet gap">{gapFormula(detail)}</Formula>
        </dd>
        <dt>{CATEGORIES_FACT}</dt>
        <dd>
          <ul>
            {detail.categories.map(({ category, count }) => (
              <li key={category}>
                <CategoryIcon category={category} /> {category}: {formatCount(count)}
              </li>
            ))}
          </ul>
        </dd>
      </dl>
      <Method lines={insight ? [...FACTS_METHOD, ...INSIGHT_METHOD[insight.methodId]] : FACTS_METHOD} />
      <h4>{DETAIL_TIMELINE_TITLE}</h4>
      <label className="reveal">
        <input type="checkbox" checked={reveal.shown} aria-describedby="reveal-note" onChange={(event) => reveal.onChange(event.target.checked)} /> {SHOW_TEXT}
      </label>
      <p id="reveal-note" className="note reveal-note">
        {SHOW_TEXT_NOTE}
      </p>
      {reveal.shown && (!reveal.texts || !reveal.texts.some((words) => words.text)) && (
        <p role="status" className="note">
          {reveal.texts ? NO_TEXT : TEXT_LOADING}
        </p>
      )}
      <div className="scroll bounded detail-scroll" tabIndex={0} role="region" aria-label="Scrollable message timeline">
        <ol className="message-timeline">
          {Array.from({ length: Math.ceil(shown / MESSAGE_CHUNK) }, (_, chunk) => (
            <MessageChunk key={chunk} messages={detail.messages} start={chunk * MESSAGE_CHUNK} end={Math.min((chunk + 1) * MESSAGE_CHUNK, shown)} texts={reveal.shown ? reveal.texts : null} />
          ))}
        </ol>
      </div>
    </>
  )
}
