import type { AdherenceDay } from '../coach/types.ts'
import { t } from '../coach/lang.ts'

/**
 * The last seven days as a square picture for the share sheet: a bar per day, the days
 * trained and the load they add up to. Always the dark look — a shared image has no
 * theme to follow. No heart rate and no place: only what the athlete did, never where.
 */

const SIZE = 1080
const MARGIN = 72
const GROUND = '#0a1128'
const SHEET = '#121b38'
const RULE = '#243056'
const INK = '#f2f4fa'
const DIM = '#a9b3cf'
const CORAL = '#ff7a59'
const MINT = '#5ee0c0'
const DISPLAY = "'Archivo Variable', system-ui, sans-serif"
const SANS = "'Instrument Sans Variable', system-ui, sans-serif"
const FOOTER = t('Geplant und ausgewertet mit Etmal · etmal.coach')

const BARS = { x: MARGIN + 40, y: 470, width: SIZE - 2 * (MARGIN + 40), height: 330 }

export type WeekFigures = {
  readonly load: number
  readonly trained: number
  /** Days that carried a proposal and are over, and how many of them were done as planned. */
  readonly planned: number
  readonly done: number
}

export const weekFigures = (history: readonly AdherenceDay[]): WeekFigures => {
  const settled = history.filter((day) => day.planned.length > 0 && day.status !== 'open')
  return {
    load: history.reduce((sum, day) => sum + day.load, 0),
    trained: history.filter((day) => day.load > 0).length,
    planned: settled.length,
    done: settled.filter((day) => day.status === 'done' || day.status === 'race').length,
  }
}

/** First and last day as "26.11. – 02.12.". */
export const weekRange = (history: readonly AdherenceDay[]): string => {
  const short = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}.`
  const first = history[0]
  const last = history[history.length - 1]
  return first && last ? `${short(first.date)} – ${short(last.date)}` : ''
}

const text = (
  context: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'left',
) => {
  context.font = font
  context.fillStyle = color
  context.textAlign = align
  context.fillText(value, x, y)
}

const rounded = (context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) => {
  const r = Math.min(radius, width / 2, height / 2)
  context.beginPath()
  context.moveTo(x + r, y)
  context.arcTo(x + width, y, x + width, y + height, r)
  context.arcTo(x + width, y + height, x, y + height, r)
  context.arcTo(x, y + height, x, y, r)
  context.arcTo(x, y, x + width, y, r)
  context.closePath()
}

const drawBars = (context: CanvasRenderingContext2D, history: readonly AdherenceDay[]) => {
  const peak = Math.max(1, ...history.map((day) => day.load))
  const slot = BARS.width / Math.max(1, history.length)
  const width = Math.min(84, slot * 0.62)
  history.forEach((day, index) => {
    const centre = BARS.x + slot * (index + 0.5)
    const height = day.load > 0 ? Math.max(18, (day.load / peak) * BARS.height) : 10
    // Done as planned is mint, anything else trained is coral; a day off is a quiet stub.
    context.fillStyle = day.load === 0 ? RULE : day.status === 'done' ? MINT : CORAL
    rounded(context, centre - width / 2, BARS.y + BARS.height - height, width, height, 16)
    context.fill()
    if (day.load > 0) text(context, String(day.load), centre, BARS.y + BARS.height - height - 16, `700 30px ${DISPLAY}`, INK, 'center')
    text(context, day.weekday, centre, BARS.y + BARS.height + 48, `600 28px ${SANS}`, DIM, 'center')
  })
}

export const renderWeekImage = async (history: readonly AdherenceDay[]): Promise<Blob> => {
  // The app's faces, not the fallback: the canvas only draws faces already loaded.
  await Promise.all([document.fonts.load(`800 96px ${DISPLAY}`), document.fonts.load(`600 28px ${SANS}`)])
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const context = canvas.getContext('2d')
  if (!context) throw new Error(t('Dieser Browser kann kein Bild zeichnen'))
  const figures = weekFigures(history)

  context.fillStyle = GROUND
  context.fillRect(0, 0, SIZE, SIZE)
  context.fillStyle = SHEET
  rounded(context, MARGIN - 24, 400, SIZE - 2 * (MARGIN - 24), 500, 48)
  context.fill()

  text(context, `${t('MEINE WOCHE')} · ${weekRange(history)}`, MARGIN, 112, `600 28px ${SANS}`, DIM)
  text(context, `${figures.trained} ${figures.trained === 1 ? t('Tag trainiert') : t('Tage trainiert')}`, MARGIN, 222, `800 92px ${DISPLAY}`, INK)

  const facts: readonly (readonly [string, string])[] = [
    [String(figures.load), t('TSS BELASTUNG')],
    ...(figures.planned > 0 ? [[`${figures.done}/${figures.planned}`, t('WIE GEPLANT')] as const] : []),
  ]
  facts.forEach(([value, label], index) => {
    const x = MARGIN + index * 330
    text(context, value, x, 318, `800 60px ${DISPLAY}`, index === 0 ? CORAL : MINT)
    text(context, label, x, 358, `600 22px ${SANS}`, DIM)
  })

  drawBars(context, history)

  context.strokeStyle = INK
  context.lineWidth = 3
  context.beginPath()
  context.arc(MARGIN + 18, 990, 17, 0, 2 * Math.PI)
  context.stroke()
  context.fillStyle = CORAL
  context.beginPath()
  context.arc(MARGIN + 30, 982, 5, 0, 2 * Math.PI)
  context.fill()
  text(context, FOOTER, MARGIN + 52, 998, `500 24px ${SANS}`, DIM)

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error(t('Bild konnte nicht erzeugt werden')))), 'image/png'),
  )
}
