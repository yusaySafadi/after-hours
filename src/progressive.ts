import { useEffect, useState } from 'react'

// How many leading items to render now. More are added one frame at a time, so a very long list never becomes one long task.
// `generation` changes with the list, so a caller can key the container and let React drop the old rows in one step.
export function useProgressive(items: readonly unknown[], chunk: number): { shown: number; generation: number } {
  const [progress, setProgress] = useState({ of: items, count: chunk, generation: 0 })
  const fresh = progress.of !== items
  const count = fresh ? chunk : progress.count
  const generation = fresh ? progress.generation + 1 : progress.generation

  useEffect(() => {
    if (count >= items.length) return
    const frame = requestAnimationFrame(() => setProgress({ of: items, count: count + chunk, generation }))
    return () => cancelAnimationFrame(frame)
  }, [items, count, chunk, generation])

  return { shown: Math.min(count, items.length), generation }
}
