import { useSyncExternalStore } from 'react'
import { PHONE_MAX_WIDTH } from './core/analyze'

export const query = `(max-width: ${PHONE_MAX_WIDTH}px)`

const subscribe = (notify: () => void) => {
  const media = matchMedia(query)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}

export const usePhone = () => useSyncExternalStore(subscribe, () => matchMedia(query).matches)
