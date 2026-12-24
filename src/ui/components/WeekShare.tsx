import { useEffect, useState } from 'react'
import type { AdherenceDay } from '../../coach/types.ts'
import { shareImage } from '../share-image.ts'
import { renderWeekImage } from '../week-image.ts'
import { t } from '../../coach/lang.ts'

/** The week as a picture, handed to the share sheet. Nothing to show for a week without training. */
export const WeekShare = ({ history }: { readonly history: readonly AdherenceDay[] }) => {
  const [image, setImage] = useState<Blob | null>(null)
  const [failed, setFailed] = useState(false)
  const trained = history.some((day) => day.load > 0)

  // Drawn ahead: iOS opens the share sheet only straight from a tap, not after an await.
  useEffect(() => {
    if (!trained) return
    let current = true
    renderWeekImage(history).then(
      (blob) => current && setImage(blob),
      () => current && setFailed(true),
    )
    return () => {
      current = false
    }
  }, [history, trained])

  if (!trained) return null

  const share = () => {
    if (!image) return
    setFailed(false)
    shareImage(image, `etmal-${history[history.length - 1]?.date ?? 'woche'}`).catch((caught: unknown) =>
      // Closing the share sheet is not a failure.
      setFailed(!(caught instanceof DOMException && caught.name === 'AbortError')),
    )
  }

  return (
    <div className="week-share">
      <button type="button" disabled={!image} onClick={share}>
        {image ? t('Woche als Bild teilen') : t('Zeichnet…')}
      </button>
      {failed && <p className="exec__note">{t('Bild ließ sich nicht erzeugen.')}</p>}
    </div>
  )
}
