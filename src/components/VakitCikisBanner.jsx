import { Hourglass } from 'lucide-react'
import { formatClock } from '../utils/reminders'

/**
 * K-43: Takip ekranının üstünde "vaktin çıkmasına X dk" şeridi.
 *  - son 10 dk: altın · son 3 dk: kırmızı
 *  - geçiş (vakit çıktı, sonraki henüz girmedi): nötr, "bekle"
 */
export default function VakitCikisBanner({ state }) {
  if (!state) return null

  if (state.phase === 'gecis') {
    return (
      <div
        role="status"
        data-testid="vakit-cikis"
        className="mb-4 flex items-start gap-2.5 rounded-2xl border border-white/[0.08] bg-surface-900/70 px-3.5 py-3"
      >
        <Hourglass size={16} className="mt-0.5 shrink-0 text-zinc-400" />
        <p className="text-xs leading-relaxed text-zinc-300">
          <strong className="text-zinc-100">{state.name} vakti çıktı.</strong>{' '}
          {state.next.name} girişi: {formatClock(state.next.start)}. Girene kadar bekle.
        </p>
      </div>
    )
  }

  const critical = state.critical
  return (
    <div
      role="alert"
      data-testid="vakit-cikis"
      className={`mb-4 flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 ${
        critical ? 'border-rose-400/40 bg-rose-500/[0.10]' : 'border-gold-400/30 bg-gold-500/[0.08]'
      }`}
    >
      <Hourglass size={16} className={`mt-0.5 shrink-0 ${critical ? 'text-rose-300' : 'text-gold-300'}`} />
      <p className={`text-xs leading-relaxed ${critical ? 'text-rose-100' : 'text-gold-100'}`}>
        {critical ? (
          <>
            <strong>{state.name} vakti çıkmak üzere</strong> ({formatClock(state.end)}).
            Son {state.minutesLeft} dk.
          </>
        ) : (
          <>
            <strong>
              {state.name} vaktinin çıkmasına {state.minutesLeft} dk
            </strong>{' '}
            ({formatClock(state.end)}). Henüz kılmadıysan şimdi kıl.
          </>
        )}
      </p>
    </div>
  )
}
