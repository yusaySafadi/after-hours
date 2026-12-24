import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  BUILDING_GAP,
  BUILDING_WIDTH,
  defaultYear,
  homeWeek,
  MIN_HEIGHT,
  SKYLINE_HEIGHT,
  skylineYears,
  stepWeek,
  WINDOW_HEIGHT,
  WINDOW_ROW,
  weekYear,
  yearView,
  type Building,
  type Skyline as SkylineData,
} from './core/skyline'
import {
  formatCount,
  SKYLINE_CAPTION,
  SKYLINE_COLUMNS,
  SKYLINE_DEMO_LABEL,
  SKYLINE_EXPLORE,
  SKYLINE_LABEL,
  SKYLINE_TITLE,
  SKYLINE_YEAR_LABEL,
  skylineDetail,
  skylineHeadline,
  skylineStateText,
  skylineValueText,
  TIMELINE_TO_CHART,
  TIMELINE_TO_TABLE,
} from './core/copy'
import { skylineMethod } from './core/methods'
import { dayText } from './dates'
import { Method } from './Method'

const PITCH = BUILDING_WIDTH + BUILDING_GAP
const GROUND = 2
// The marker on the chosen week reaches past the building so it stays visible when buildings are thin, and above the tallest roof so a selected outline never leaves it.
const CURSOR_REACH = 2
// Windows light in a stagger that ends, with the last one's own fade, inside 650 ms.
const FADE_MS = 300
const LIGHT_UP_MS = 650

const MOON = 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'

function windowsPath(building: Building, x: number) {
  let path = ''
  for (let k = 0; k < building.windows; k++) path += `M${x + 1} ${SKYLINE_HEIGHT - (k + 1) * WINDOW_ROW + 1}h${BUILDING_WIDTH - 2}v${WINDOW_HEIGHT}h-${BUILDING_WIDTH - 2}z`
  return path
}

type Props = { skyline: SkylineData; onExplore: (start: string) => void }

export function Skyline(props: Props) {
  return props.skyline.buildings.length === 0 ? null : <YearSkyline {...props} />
}

function YearSkyline({ skyline, onExplore }: Props) {
  const years = useMemo(() => skylineYears(skyline), [skyline])
  const [pinned, setPinned] = useState(() => homeWeek(yearView(skyline, defaultYear(skyline))))
  const year = weekYear(pinned)
  const view = useMemo(() => yearView(skyline, year), [skyline, year])
  const { buildings, busiest } = view
  const perWindow = skyline.perWindow
  const count = buildings.length
  const home = homeWeek(view)
  const [preview, setPreview] = useState<number | null>(null)
  const [asTable, setAsTable] = useState(false)
  // Hiding the chart cancels its animations, and a new year draws new windows, so once either has happened the windows stay lit instead of lighting again.
  const [settled, setSettled] = useState(false)
  const chart = useRef<HTMLDivElement>(null)

  const pinnedIndex = buildings.findIndex((b) => b.start === pinned)
  const shownIndex = preview ?? pinnedIndex
  const shown = buildings[shownIndex]
  const current = buildings[pinnedIndex]
  // A week the chat report does not reach, whether an empty lot or a gap between reports, is labelled "not in your export" and has nothing to open.
  const canExplore = current.state !== 'outside'
  const moonIndex =buildings.findIndex((b) => b.start === busiest)
  const clamp = (index: number) => Math.max(0, Math.min(count - 1, index))
  const weekAt = (clientX: number) => {
    const box = chart.current!.getBoundingClientRect()
    return clamp(Math.floor(((clientX - box.left) / box.width) * count))
  }
  const choose = (start: string) => {
    if (weekYear(start) !== year) setSettled(true)
    setPreview(null)
    setPinned(start)
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    choose(buildings[weekAt(event.clientX)].start)
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.buttons === 0) setPreview(weekAt(event.clientX))
    else choose(buildings[weekAt(event.clientX)].start)
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, () => string> = {
      ArrowLeft: () => stepWeek(skyline, pinned, -1),
      ArrowRight: () => stepWeek(skyline, pinned, 1),
      Home: () => buildings[0].start,
      End: () => buildings[count - 1].start,
      Escape: () => home,
    }
    if (!Object.hasOwn(moves, event.key)) return
    event.preventDefault()
    choose(moves[event.key]())
  }

  return (
    <section className="skyline" aria-labelledby="skyline-title">
      <h2 id="skyline-title" className="sr-only">
        {SKYLINE_TITLE}
      </h2>
      <div className="skyline-head">
        <span className="skyline-label">{SKYLINE_DEMO_LABEL}</span>
        <div className="zoom" role="group" aria-label={SKYLINE_YEAR_LABEL}>
          {years.map((y) => (
            <button key={y} type="button" className="choice seg" aria-pressed={y === year} onClick={() => choose(homeWeek(yearView(skyline, y)))}>
              {y}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="choice link"
          onClick={() => {
            setSettled(true)
            setAsTable(!asTable)
          }}
        >
          {asTable ? TIMELINE_TO_CHART : TIMELINE_TO_TABLE}
        </button>
      </div>

      <div hidden={asTable}>
        <div
          ref={chart}
          className="skyline-chart"
          role="slider"
          tabIndex={0}
          aria-label={SKYLINE_LABEL}
          aria-orientation="horizontal"
          aria-valuemin={1}
          aria-valuemax={count}
          aria-valuenow={pinnedIndex + 1}
          aria-valuetext={skylineValueText(dayText(current.start), current)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setPreview(null)}
          onBlur={() => setPreview(null)}
          onKeyDown={onKeyDown}
        >
          {moonIndex >= 0 && (
            <svg className="moon" data-testid="skyline-moon" viewBox="0 0 24 24" aria-hidden="true" style={{ left: `${((moonIndex + 0.5) / count) * 100}%` }}>
              <path d={MOON} />
            </svg>
          )}
          <svg viewBox={`0 ${-CURSOR_REACH} ${count * PITCH} ${SKYLINE_HEIGHT + GROUND + CURSOR_REACH}`} preserveAspectRatio="none" aria-hidden="true">
            <rect className="cursor" x={shownIndex * PITCH - CURSOR_REACH} y={-CURSOR_REACH} width={BUILDING_WIDTH + 2 * CURSOR_REACH} height={SKYLINE_HEIGHT + GROUND + CURSOR_REACH} />
            {buildings.map((building, i) => {
              const x = i * PITCH
              const height = building.state === 'outside' ? MIN_HEIGHT : Math.max(building.height, 1)
              const delay = count < 2 ? 0 : Math.round((i / (count - 1)) * (LIGHT_UP_MS - FADE_MS))
              return (
                <g key={building.start} data-testid="skyline-building" className={`building ${building.state}${i === shownIndex ? ' selected' : ''}`}>
                  <rect x={x} y={SKYLINE_HEIGHT - height} width={BUILDING_WIDTH} height={height} />
                  {building.windows > 0 && <path className={settled ? 'windows settled' : 'windows'} data-windows d={windowsPath(building, x)} style={{ animationDelay: `${delay}ms` }} />}
                </g>
              )
            })}
            <rect className="ground" x={0} y={SKYLINE_HEIGHT} width={count * PITCH} height={GROUND} />
          </svg>
        </div>

        <div className="skyline-read" data-testid="skyline-readout">
          <p className="insight">
            {skylineHeadline(dayText(shown.start), shown, shown.start === busiest, year)}
            <span className="insight-support">{skylineDetail(shown, perWindow)}</span>
          </p>
          <button type="button" className="choice" aria-disabled={!canExplore || undefined} onClick={() => canExplore && onExplore(current.start)}>
            {SKYLINE_EXPLORE}
          </button>
        </div>
      </div>

      {asTable && (
        <div className="scroll bounded" tabIndex={0} role="region" aria-label="Scrollable week table">
          <table className="week-table" data-testid="skyline-table">
            <caption className="sr-only">{SKYLINE_CAPTION}</caption>
            <thead>
              <tr>
                <th scope="col">{SKYLINE_COLUMNS.week}</th>
                <th scope="col">{SKYLINE_COLUMNS.messages}</th>
                <th scope="col">{SKYLINE_COLUMNS.night}</th>
                <th scope="col">{SKYLINE_COLUMNS.conversations}</th>
                <th scope="col">{SKYLINE_COLUMNS.state}</th>
              </tr>
            </thead>
            <tbody>
              {buildings.map((b) => (
                <tr key={b.start}>
                  <th scope="row">{dayText(b.start)}</th>
                  <td>{b.state === 'outside' ? 'Unknown' : formatCount(b.messages)}</td>
                  <td>{b.state === 'outside' ? 'Unknown' : formatCount(b.night)}</td>
                  <td>{b.state === 'outside' ? 'Unknown' : formatCount(b.conversations)}</td>
                  <td>{skylineStateText(b.state)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Method lines={skylineMethod(perWindow)} />
    </section>
  )
}
