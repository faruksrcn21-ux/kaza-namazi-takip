import { useEffect, useState } from 'react'
import { daysAround } from './useReminders'
import { exitWarning } from '../utils/vakitCikis'

const TICK_MS = 15 * 1000

/**
 * K-43: Takip ekranı için "vaktin çıkmasına X dk" durumu.
 * Bildirim izninden bağımsızdır; uygulama açıkken her 15 sn'de ve
 * uygulama öne geldiğinde yeniden hesaplanır.
 */
export function useVakitCikis(location, offsets) {
  const [state, setState] = useState(null)

  useEffect(() => {
    const update = () => {
      const now = new Date()
      setState(exitWarning(daysAround(location, offsets, now), now))
    }
    update()
    const timer = setInterval(update, TICK_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') update()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [location, offsets])

  return state
}
