import { useEffect, useState } from 'react'

// How many leading items to render now. More are added one frame at a time, so a very long list never becomes one long task.
// The count starts again from one chunk when `restartOn` changes, and `generation` changes with it, so a caller can key the
// container and let React drop the old rows in one step. A new list under the same `restartOn` keeps its rows and updates them.
export function useProgressive(items: readonly unknown[], chunk: number, restartOn: unknown = items): { shown: number; generation: number } {
  const [progress, setProgress] = useState({ restartOn, count: chunk, generation: 0 })
  const fresh = !Object.is(progress.restartOn, restartOn)
  const count = fresh ? chunk : progress.count
  const generation = fresh ? progress.generation + 1 : progress.generation

  useEffect(() => {
    if (fresh) {
      setProgress({ restartOn, count, generation })
      return
    }
    if (count >= items.length) return
    const frame = requestAnimationFrame(() => setProgress({ restartOn, count: count + chunk, generation }))
    return () => cancelAnimationFrame(frame)
  }, [items.length, restartOn, count, chunk, generation, fresh])

  return { shown: Math.min(count, items.length), generation }
}
