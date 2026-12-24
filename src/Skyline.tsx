import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { BUILDING_GAP, BUILDING_WIDTH, SKYLINE_HEIGHT, WINDOW_ROW, type Building, type Skyline as SkylineData } from './core/skyline'
import {
  formatCount,
  SKYLINE_CAPTION,
  SKYLINE_COLUMNS,
  SKYLINE_DEMO_LABEL,
  SKYLINE_EXPLORE,
  SKYLINE_LABEL,
  SKYLINE_TITLE,
  skylineDetail,
  skylineHeadline,
  skylineValueText,
  TIMELINE_TO_CHART,
  TIMELINE_TO_TABLE,
  timelineStateText,
} from './core/copy'
import { skylineMethod } from './core/methods'
import { dayText } from './dates'
import { Method } from './Method'

const PITCH = BUILDING_WIDTH + BUILDING_GAP
const GROUND = 2
// The marker on the chosen week reaches past the building so it stays visible when buildings are thin.
const CURSOR_REACH = 2
// Windows light in a stagger that ends, with the last one's own fade, inside 650 ms.
const FADE_MS = 300
const LIGHT_UP_MS = 650

const MOON = 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z'

function windowsPath(building: Building, x: number) {
  let path = ''
  for (let k = 0; k < building.windows; k++) path += `M${x + 1} ${SKYLINE_HEIGHT - (k + 1) * WINDOW_ROW + 1}h${BUILDING_WIDTH - 2}v2h-${BUILDING_WIDTH - 2}z`
  return path
}

type Props = { skyline: SkylineData; onExplore: (start: string) => void }

export function Skyline({ skyline, onExplore }: Props) {
  const { buildings, perWindow, busiest } = skyline
  const count = buildings.length
  const home = useMemo(() => {
    const moon = buildings.findIndex((b) => b.start === busiest)
    if (moon >= 0) return moon
    return Math.max(0, buildings.reduce((best, b, i) => (b.messages > buildings[best].messages ? i : best), 0))
  }, [buildings, busiest])
  const [pinned, setPinned] = useState(home)
  const [preview, setPreview] = useState<number | null>(null)
  const [asTable, setAsTable] = useState(false)
  // Hiding the chart cancels its animations, so once it has been left the windows stay lit instead of lighting again.
  const [settled, setSettled] = useState(false)
  const chart = useRef<HTMLDivElement>(null)
  if (count === 0) return null

  const shown = buildings[preview ?? pinned]
  const current = buildings[pinned]
  const clamp = (index: number) => Math.max(0, Math.min(count - 1, index))
  const weekAt = (clientX: number) => {
    const box = chart.current!.getBoundingClientRect()
    return clamp(Math.floor(((clientX - box.left) / box.width) * count))
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    setPreview(null)
    setPinned(weekAt(event.clientX))
  }
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.buttons === 0) setPreview(weekAt(event.clientX))
    else setPinned(weekAt(event.clientX))
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = { ArrowLeft: pinned - 1, ArrowRight: pinned + 1, Home: 0, End: count - 1, Escape: home }
    const next = Object.hasOwn(moves, event.key) ? moves[event.key] : undefined
    if (next === undefined) return
    event.preventDefault()
    setPreview(null)
    setPinned(clamp(next))
  }

  return (
    <section className="skyline" aria-labelledby="skyline-title">
      <h2 id="skyline-title" className="sr-only">
        {SKYLINE_TITLE}
      </h2>
      <div className="skyline-head">
        <span className="skyline-label">{SKYLINE_DEMO_LABEL}</span>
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
          aria-valuenow={pinned + 1}
          aria-valuetext={skylineValueText(dayText(current.start), current)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setPreview(null)}
          onKeyDown={onKeyDown}
        >
          {busiest !== null && (
            <svg className="moon" data-testid="skyline-moon" viewBox="0 0 24 24" aria-hidden="true" style={{ left: `${((home + 0.5) / count) * 100}%` }}>
              <path d={MOON} />
            </svg>
          )}
          <svg viewBox={`0 0 ${count * PITCH} ${SKYLINE_HEIGHT + GROUND}`} preserveAspectRatio="none" aria-hidden="true">
            <rect className="cursor" x={(preview ?? pinned) * PITCH - CURSOR_REACH} y={0} width={BUILDING_WIDTH + 2 * CURSOR_REACH} height={SKYLINE_HEIGHT + GROUND} />
            {buildings.map((building, i) => {
              const x = i * PITCH
              const height = Math.max(building.height, 1)
              const delay = count < 2 ? 0 : Math.round((i / (count - 1)) * (LIGHT_UP_MS - FADE_MS))
              return (
                <g key={building.start} data-testid="skyline-building" className={`building ${building.state}`}>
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
            {skylineHeadline(dayText(shown.start), shown, shown.start === busiest)}
            <span className="insight-support">{skylineDetail(shown, perWindow)}</span>
          </p>
          <button type="button" className="choice" onClick={() => onExplore(current.start)}>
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
                  <td>{timelineStateText('week', b.state)}</td>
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
