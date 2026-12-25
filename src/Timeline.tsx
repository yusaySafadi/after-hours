import { useEffect, useMemo, useRef, useState } from 'react'
import { busiestPeriods, timelineInsight } from './core/insights'
import { Insight } from './Insight'
import {
  formatCount,
  TIMELINE_UNIT,
  TIMELINE_TO_CHART,
  TIMELINE_TO_TABLE,
  TIMELINE_ZOOM_LABEL,
  TIMELINE_ZOOM_TEXT,
  timelineCountText,
  timelineLine,
  timelineNote,
  timelineStateText,
} from './core/copy'
import { INSIGHT_METHOD, timelineMethod } from './core/methods'
import { Method } from './Method'
import type { Timeline as TimelineData, TimelinePeriod, Zoom } from './core/timeline'
import { dayText, longMonth, shortMonth } from './dates'

const ZOOMS: Zoom[] = ['day', 'week', 'month']

function at(start: string) {
  const [year, month, day] = start.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

function name(zoom: Zoom, start: string) {
  if (zoom === 'month') return longMonth.format(at(start))
  return zoom === 'week' ? `Week of ${dayText(start)}` : dayText(start)
}

function insightName(zoom: Zoom, start: string) {
  return zoom === 'week' ? `The week of ${dayText(start)}` : name(zoom, start)
}

function describe(zoom: Zoom, { start, count, state }: TimelinePeriod) {
  const label = name(zoom, start)
  return state === 'outside' ? `${label}: ${timelineStateText(zoom, state)}` : `${label}: ${timelineCountText(count)}, ${timelineStateText(zoom, state)}`
}

export function Timeline({ timeline, focusWeek = null }: { timeline: TimelineData; focusWeek?: string | null }) {
  const [zoom, setZoom] = useState<Zoom>(focusWeek ? 'week' : 'month')
  const [asTable, setAsTable] = useState(false)
  const section = useRef<HTMLElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!focusWeek) return
    title.current?.focus({ preventScroll: true })
    section.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'center', inline: 'center' })
  }, [])
  const periods = timeline[zoom]
  const insight = useMemo(() => timelineInsight(periods, zoom, (start) => insightName(zoom, start)), [periods, zoom])
  const peaks = useMemo(() => new Set(insight ? busiestPeriods(periods) : []), [periods, insight])
  if (periods.length === 0) return null

  return (
    <section className="timeline" aria-labelledby="timeline-title" ref={section}>
      <h2 id="timeline-title" ref={title} tabIndex={-1}>
        {TIMELINE_UNIT[zoom].title}
      </h2>
      <p className="note">{timelineLine(zoom)}</p>
      <Insight insight={insight} testId="insight-timeline" />
      <div className="controls">
        <div className="zoom" role="group" aria-label={TIMELINE_ZOOM_LABEL}>
          {ZOOMS.map((z) => (
            <button key={z} type="button" className="choice seg" aria-pressed={z === zoom} onClick={() => setZoom(z)}>
              {TIMELINE_ZOOM_TEXT[z]}
            </button>
          ))}
        </div>
        <button type="button" className="choice link" onClick={() => setAsTable(!asTable)}>
          {asTable ? TIMELINE_TO_CHART : TIMELINE_TO_TABLE}
        </button>
      </div>
      {asTable ? <PeriodTable zoom={zoom} periods={periods} /> : <PeriodBars zoom={zoom} periods={periods} peaks={peaks} focusWeek={zoom === 'week' ? focusWeek : null} />}
      <Method lines={insight ? [...timelineMethod(zoom), ...INSIGHT_METHOD[insight.methodId]] : timelineMethod(zoom)}>
        <p>{timelineNote(zoom)}</p>
      </Method>
    </section>
  )
}

function PeriodBars({ zoom, periods, peaks, focusWeek }: { zoom: Zoom; periods: TimelinePeriod[]; peaks: Set<string>; focusWeek: string | null }) {
  const busiest = Math.max(1, ...periods.map((p) => p.count))
  return (
    <>
      <div className="scroll" tabIndex={0} role="region" aria-label={TIMELINE_UNIT[zoom].scroll}>
        <ul className={`timeline-bars ${zoom}`} data-testid="timeline">
          {periods.map((p, i) => {
            const dayOfMonth = Number(p.start.slice(8))
            const startsMonth = zoom === 'month' || i === 0 || dayOfMonth <= (zoom === 'week' ? 7 : 1)
            const showYear = startsMonth && (i === 0 || p.start.slice(5, 7) === '01')
            return (
              <li key={p.start} className={`month ${p.state}${peaks.has(p.start) ? ' peak' : ''}${p.start === focusWeek ? ' chosen' : ''}`} data-testid={zoom} aria-current={p.start === focusWeek ? 'true' : undefined}>
                <span className="sr-only">{describe(zoom, p)}</span>
                <span className="count" aria-hidden="true">
                  {p.state === 'outside' || zoom === 'day' ? '' : formatCount(p.count)}
                </span>
                <span className="well" aria-hidden="true">
                  {p.state === 'outside' ? <span className="hatch" /> : <span className="bar" style={{ height: `${(p.count / busiest) * 100}%` }} />}
                </span>
                <span className="name" aria-hidden="true">
                  {startsMonth ? shortMonth.format(at(p.start)) : ''}
                </span>
                <span className="year" aria-hidden="true">
                  {showYear ? p.start.slice(0, 4) : ''}
                </span>
                <span className="flag" aria-hidden="true">
                  {p.state === 'partial' ? 'partial' : ''}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
      <ul className="legend" aria-label={`${zoom[0].toUpperCase()}${zoom.slice(1)} marks`}>
        <li>
          <span className="key hatch" aria-hidden="true" />
          Outside the chat report: unknown
        </li>
        <li>
          <span className="key zero" aria-hidden="true" />
          Inside it with no messages: zero
        </li>
        {zoom !== 'day' && (
          <li>
            <span className="key part" aria-hidden="true" />
            Partial {zoom}
          </li>
        )}
      </ul>
    </>
  )
}

function PeriodTable({ zoom, periods }: { zoom: Zoom; periods: TimelinePeriod[] }) {
  const unit = TIMELINE_UNIT[zoom]
  return (
    <div className="scroll bounded" tabIndex={0} role="region" aria-label={unit.scroll}>
      <table className="week-table" data-testid="timeline-table">
        <caption className="sr-only">{unit.caption}</caption>
        <thead>
          <tr>
            <th scope="col">{unit.column}</th>
            <th scope="col">Messages sent</th>
            <th scope="col">In the export</th>
          </tr>
        </thead>
        <tbody>
          {periods.map((p) => (
            <tr key={p.start}>
              <th scope="row">{zoom === 'week' ? dayText(p.start) : name(zoom, p.start)}</th>
              <td>{p.state === 'outside' ? 'Unknown' : formatCount(p.count)}</td>
              <td>{timelineStateText(zoom, p.state)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
