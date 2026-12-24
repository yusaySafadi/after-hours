import type { Ref } from 'react'
import { problemText, type Analysis } from './core/analyze'
import { ConversationList } from './ConversationList'
import { formatCount } from './core/copy'
import { Coverage } from './Coverage'
import { dayText } from './dates'
import { Heatmap } from './Heatmap'
import { TimeZonePicker } from './TimeZonePicker'
import { Timeline } from './Timeline'

type Props = {
  heading: Ref<HTMLHeadingElement>
  result: Analysis
  demo: boolean
  timeZone: string
  onZone: (timeZone: string) => void
  onClear: () => void
}

export function Result({ heading, result, demo, timeZone, onZone, onClear }: Props) {
  return (
    <section aria-labelledby="title">
      <h1 id="title" ref={heading} tabIndex={-1} className="sr-only">
        {demo ? 'Your made-up export' : 'Your export'}
      </h1>
      <p className="number" data-testid="total">{formatCount(result.totalMessages)}</p>
      <p className="lede">messages sent{rangeText(result)}</p>
      <p className="note">
        Counted from the chat report, in {formatCount(result.conversationCount)} conversations. A duplicate record counts once.
      </p>
      {result.unknownTypeCount > 0 && (
        <p className="note">
          {formatCount(result.unknownTypeCount)} of them have no message type in the export. They are counted as unknown type.
        </p>
      )}
      {result.problems.length > 0 && (
        <div className="problems">
          <h2>Skipped while reading</h2>
          <ul>
            {result.problems.map((problem) => (
              <li key={`${problem.report}-${problem.reason}`}>{problemText(problem)}</li>
            ))}
          </ul>
        </div>
      )}
      <TimeZonePicker timeZone={timeZone} onChange={onZone} />
      <Heatmap week={result.week} timeZone={result.timeZone} />
      <Timeline months={result.timeline} />
      <ConversationList rows={result.conversations} />
      <Coverage result={result} />
      <button type="button" className="choice quiet" onClick={onClear}>
        Clear and close
      </button>
    </section>
  )
}

function rangeText({ firstDate, lastDate }: Analysis) {
  if (firstDate === null || lastDate === null) return ''
  return ` between ${dayText(firstDate)} and ${dayText(lastDate)}`
}
