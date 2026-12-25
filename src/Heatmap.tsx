import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { blockCounts, blockName, BLOCKS, type Blocks, legendSteps, rampStep, WEEKDAYS, type Week, type WeekCell } from './core/analyze'
import { busiestHourFormula } from './core/formulas'
import { busiestCells, weekInsight } from './core/insights'
import { INSIGHT_METHOD, weekMethod } from './core/methods'
import { usePhone } from './usePhone'
import { Insight } from './Insight'
import { Method } from './Method'
import { BUSIEST_HOUR, formatCount, legendRange, weekCellLabel, weekBlockLabel, weekNote, WEEK_BLOCKS_LABEL, WEEK_INTRO, WEEK_INTRO_BLOCKS, WEEK_NONE, WEEK_PICK, WEEK_TITLE, WEEK_TO_HEATMAP, WEEK_TO_TABLE } from './core/copy'

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
const hourText = (hour: number) => String(hour).padStart(2, '0')

type Props = { week: Week; timeZone: string; active: WeekCell | null; onPick: (cell: WeekCell) => void }

export function Heatmap({ week, timeZone, active, onPick }: Props) {
  const [asTable, setAsTable] = useState(false)
  const insight = useMemo(() => weekInsight(week), [week])
  const peaks = useMemo(() => new Set(insight ? busiestCells(week).map(cellId) : []), [week, insight])
  const busiestText = useMemo(() => busiestHourFormula(week), [week])
  const phone = usePhone()
  const blocks = useMemo(() => blockCounts(week), [week])

  return (
    <section className="week" aria-labelledby="week-title">
      <div className="head">
        <h2 id="week-title" tabIndex={-1}>{WEEK_TITLE}</h2>
        <button type="button" className="choice link" onClick={() => setAsTable(!asTable)}>
          {asTable ? WEEK_TO_HEATMAP : WEEK_TO_TABLE}
        </button>
      </div>
      <p className="note">{phone && !asTable ? WEEK_INTRO_BLOCKS : WEEK_INTRO}</p>
      <Insight insight={insight} testId="insight-week" formula={busiestText ? { label: 'the busiest hour', text: busiestText } : null} />
      {asTable ? <WeekTable week={week} peaks={peaks} /> : phone ? <WeekBlocks blocks={blocks} /> : <WeekGrid week={week} active={active} peaks={peaks} onPick={onPick} />}
      <Method lines={insight ? [...weekMethod(week.max, phone && !asTable ? blocks.max : undefined), ...INSIGHT_METHOD[insight.methodId]] : weekMethod(week.max, phone && !asTable ? blocks.max : undefined)}>
        <p data-testid="week-note">{weekNote(timeZone)}</p>
      </Method>
    </section>
  )
}

const cellId = ({ row, hour }: WeekCell) => `${row}-${hour}`

// One tab stop for the whole grid. Arrow keys move between cells, Home and End go along the row.
function WeekGrid({ week, active, peaks, onPick }: { week: Week; active: WeekCell | null; peaks: Set<string>; onPick: (cell: WeekCell) => void }) {
  const [at, setAt] = useState<WeekCell>(active ?? { row: 0, hour: 0 })
  const grid = useRef<HTMLDivElement>(null)
  const heat = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<{ text: string; x: number; y: number; edge: string } | null>(null)

  const tipFor = useRef<{ target: HTMLElement; text: string } | null>(null)

  const place = () => {
    const frame = heat.current?.getBoundingClientRect()
    const current = tipFor.current
    if (!frame || !current) return
    const box = current.target.getBoundingClientRect()
    const view = grid.current?.parentElement?.getBoundingClientRect()
    if (view && (box.right <= view.left || box.left >= view.right)) {
      setTip(null)
      return
    }
    const x = box.left - frame.left + box.width / 2
    const share = x / frame.width
    setTip({ text: current.text, x, y: box.top - frame.top, edge: share < 0.25 ? 'start' : share > 0.75 ? 'end' : '' })
  }

  const showTip = (target: HTMLElement, row: number, hour: number, count: number) => {
    tipFor.current = { target, text: weekCellLabel(WEEKDAYS[row], hour, count, peaks.has(cellId({ row, hour }))) }
    place()
  }

  const hideTip = () => {
    tipFor.current = null
    setTip(null)
  }

  useEffect(() => {
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  })

  const move = (next: WeekCell) => {
    setAt(next)
    grid.current?.querySelector<HTMLElement>(`[data-cell="${cellId(next)}"]`)?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const { row, hour } = at
    const last = WEEKDAYS.length - 1
    switch (event.key) {
      case 'ArrowLeft':
        move({ row, hour: Math.max(0, hour - 1) })
        break
      case 'ArrowRight':
        move({ row, hour: Math.min(23, hour + 1) })
        break
      case 'ArrowUp':
        move({ row: Math.max(0, row - 1), hour })
        break
      case 'ArrowDown':
        move({ row: Math.min(last, row + 1), hour })
        break
      case 'Home':
        move({ row: event.ctrlKey ? 0 : row, hour: 0 })
        break
      case 'End':
        move({ row: event.ctrlKey ? last : row, hour: 23 })
        break
      case 'PageUp':
        move({ row: 0, hour })
        break
      case 'PageDown':
        move({ row: last, hour })
        break
      case 'Escape':
        hideTip()
        return
      case 'Enter':
      case ' ':
        if (week.cells[row][hour] > 0) onPick(at)
        break
      default:
        return
    }
    event.preventDefault()
  }

  return (
    <>
      <div className="heat" ref={heat}>
      <div className="scroll" tabIndex={0} role="region" aria-label="Scrollable week view" onScroll={place}>
        <div ref={grid} className="grid" role="grid" aria-label="Messages by weekday and hour" data-testid="heatmap" onKeyDown={onKeyDown}>
          <div role="row" className="grid-row" aria-hidden="true">
            <span />
            {HOURS.map((hour) => (
              <span key={hour} className="hour">
                {hour % 3 === 0 ? hourText(hour) : ''}
              </span>
            ))}
          </div>
          {week.cells.map((counts, row) => (
            <div key={WEEKDAYS[row]} role="row" className="grid-row">
              <span role="rowheader" className="day">
                {WEEKDAYS[row].slice(0, 3)}
              </span>
              {counts.map((count, hour) => {
                const here = { row, hour }
                const chosen = active?.row === row && active.hour === hour
                return (
                  <span
                    key={hour}
                    role="gridcell"
                    tabIndex={at.row === row && at.hour === hour ? 0 : -1}
                    aria-label={weekCellLabel(WEEKDAYS[row], hour, count, peaks.has(cellId(here)))}
                    aria-selected={count > 0 ? chosen : undefined}
                    className={`cell step-${rampStep(count, week.max)}${chosen ? ' chosen' : ''}${peaks.has(cellId(here)) ? ' peak' : ''}`}
                    data-testid="cell"
                    data-cell={cellId(here)}
                    onFocus={(event) => {
                      setAt(here)
                      showTip(event.currentTarget, row, hour, count)
                    }}
                    onBlur={hideTip}
                    onMouseEnter={(event) => showTip(event.currentTarget, row, hour, count)}
                    onMouseLeave={hideTip}
                    onClick={() => {
                      if (count > 0) onPick(here)
                    }}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      {tip && (
        <div className={`tip ${tip.edge}`} style={{ left: tip.x, top: tip.y }} aria-hidden="true" data-testid="tip">
          {tip.text}
        </div>
      )}
      <Legend max={week.max} />
      </div>
      <p className="note">{WEEK_PICK}</p>
    </>
  )
}

// A block adds up a whole export, so its count can be wider than the cell. It may break after a thousands separator, and stays complete.
function BlockCount({ text }: { text: string }) {
  return text.split(',').map((part, index) => (
    <Fragment key={index}>
      {index > 0 && (
        <>
          ,<wbr />
        </>
      )}
      {part}
    </Fragment>
  ))
}

// Phones get no hour filter: a block is not one hour, and the list filter is for a single hour.
function WeekBlocks({ blocks }: { blocks: Blocks }) {
  return (
    <div className="heat">
      <table className="blocks" data-testid="week-blocks">
        <caption className="sr-only">{WEEK_BLOCKS_LABEL}</caption>
        <thead>
          <tr>
            <td />
            {Array.from({ length: BLOCKS }, (_, block) => (
              <th key={block} scope="col" aria-label={blockName(block)}>
                {blockName(block).slice(0, 5)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {blocks.cells.map((counts, row) => (
            <tr key={WEEKDAYS[row]}>
              <th scope="row" aria-label={WEEKDAYS[row]}>
                {WEEKDAYS[row].slice(0, 3)}
              </th>
              {counts.map((count, block) => (
                <td key={block} className={`step-${rampStep(count, blocks.max)}`} aria-label={weekBlockLabel(WEEKDAYS[row], blockName(block), count)}>
                  {count > 0 ? <BlockCount text={formatCount(count)} /> : ''}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <Legend max={blocks.max} />
    </div>
  )
}

function Legend({ max }: { max: number }) {
  return (
    <ul className="legend" aria-label="Colour steps" data-testid="legend">
      <li>
        <span className="cell step-0" aria-hidden="true" />
        {WEEK_NONE}
      </li>
      {legendSteps(max).map(({ step, from, to }) => (
        <li key={step}>
          <span className={`cell step-${step}`} aria-hidden="true" />
          {legendRange(from, to)}
        </li>
      ))}
    </ul>
  )
}

function WeekTable({ week, peaks }: { week: Week; peaks: Set<string> }) {
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="Scrollable week view">
      <table className="week-table" data-testid="week-table">
        <caption className="sr-only">Messages by weekday and hour</caption>
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">Weekday</span>
            </th>
            {HOURS.map((hour) => (
              <th key={hour} scope="col">
                {hourText(hour)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {week.cells.map((row, day) => (
            <tr key={WEEKDAYS[day]}>
              <th scope="row">{WEEKDAYS[day]}</th>
              {row.map((count, hour) => (
                <td key={hour} className={peaks.has(cellId({ row: day, hour })) ? 'peak' : undefined} aria-description={peaks.has(cellId({ row: day, hour })) ? BUSIEST_HOUR : undefined}>
                  {formatCount(count)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
