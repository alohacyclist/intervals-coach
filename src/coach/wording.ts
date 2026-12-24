import type { DayType, Fitness, ReadinessScore } from './types.ts'
import { t } from './lang.ts'
import { diffDays } from './dates.ts'

/** A number as the athlete reads it on a display: a real minus, and a plus when above zero. */
export const signed = (value: number): string =>
  value > 0 ? `+${value}` : value < 0 ? `−${Math.abs(value)}` : '0'

const formWords = (tsb: number): string => {
  if (tsb >= 10) return t('Du bist ausgeruht')
  if (tsb >= -10) return t('Belastung und Erholung halten sich die Waage')
  if (tsb >= -18) return t('Du trägst etwas Ermüdung mit, das gehört zum Training')
  if (tsb >= -30) return t('Du bist deutlich ermüdet')
  return t('Du bist überlastet')
}

/** The day's form as a sentence first; the three numbers follow for whoever reads them. */
export const formNote = (fitness: Fitness): string => {
  // A projected day carries decimals the athlete's own display never shows.
  const [tsb, ctl, atl] = [fitness.tsb, fitness.ctl, fitness.atl].map(Math.round) as [number, number, number]
  return t`${formWords(tsb)} (Form ${signed(tsb)}, Fitness ${ctl}, Ermüdung ${atl}).`
}

export type TodaySummaryInput = {
  readonly readiness: ReadinessScore
  readonly tsb: number
  readonly dayType: DayType
  /** Something already counted for today. */
  readonly trained: boolean
  /** The day the sentence heads: it picks which of several wordings is shown, so tomorrow reads differently. */
  readonly date?: string
}

// Bands follow the engine's own thresholds, so the sentence never contradicts the day it heads.
const TIRED_TSB = -18
const OVERLOADED_TSB = -30
const FRESH_TSB = 5

/**
 * One of several ways to say the same thing, chosen by the day: the same sentence all
 * day long, the next one tomorrow. Without a date it is the first, the plain one.
 */
export const variantFor = <T>(options: readonly T[], date: string | undefined): T => {
  const day = date === undefined ? 0 : Math.abs(diffDays('2020-01-01', date))
  return options[day % options.length]!
}

/**
 * The wordings per situation. Where the body says stop — red readiness, overload — the
 * sentence stays sober; the jokes are for the days that can take one.
 */
const WORDINGS = {
  trained: () => [
    t('Heute schon trainiert – der Rest des Tages gehört der Erholung.'),
    t('Erledigt für heute – jetzt essen, trinken, Beine hoch.'),
    t('Heute schon trainiert – gut gemacht, Feierabend.'),
    t('Haken dran – der Rest des Tages gehört dir.'),
  ],
  restRed: () => [
    t('Dein Körper braucht Erholung – heute ist Pause.'),
    t('Heute ist Pause – dein Körper hat darum gebeten.'),
  ],
  rest: () => [
    t('Heute ist Pause – Erholung gehört zum Training.'),
    t('Heute ist Pause – schneller wirst du gerade auf dem Sofa.'),
    t('Ruhetag – Füße hoch, das ist eine Anweisung.'),
    t('Heute frei – die Form entsteht in der Pause, nicht im Intervall.'),
    t('Pause heute – auch Nichtstun will gekonnt sein.'),
    t('Ruhetag – der Körper baut um, bitte nicht stören.'),
  ],
  recoveryOverloaded: () => [
    t('Du bist stark ermüdet – heute nur ganz locker.'),
    t('Da steckt viel Training in dir – heute nur ganz locker.'),
  ],
  recovery: () => [
    t('Heute nur ganz locker – Regeneration hat Vorrang.'),
    t('Heute ganz locker – Beine ausschütteln, mehr nicht.'),
    t('Regeneration heute – Bummeln ist ausdrücklich erlaubt.'),
    t('Heute nur ganz locker – Kaffeefahrt-Tempo.'),
  ],
  easyBelow: () => [
    t('Deine Erholungswerte liegen unter normal – heute locker.'),
    t('Dein Körper ist noch nicht ganz zurück – heute locker.'),
  ],
  easyTired: () => [
    t('Du bist müde vom Training – heute locker.'),
    t('Die Beine melden Arbeit – heute nur locker.'),
    t('Das Training steckt in den Knochen – heute locker bleiben.'),
    t('Müde ist erlaubt – heute zählt nur locker.'),
  ],
  easy: () => [
    t('Heute locker – die nächste harte Einheit kommt bald.'),
    t('Heute locker – wer jetzt bremst, ist später schneller.'),
    t('Lockerer Tag – so langsam, dass es sich fast albern anfühlt.'),
    t('Heute rollen lassen – Tempo gibt es ein andermal.'),
    t('Heute locker – Plaudertempo, auch wenn keiner zuhört.'),
    t('Ruhig angehen – Grundlage entsteht nicht im roten Bereich.'),
  ],
  keyFresh: () => [
    t('Du bist erholt – heute darf es hart sein.'),
    t('Die Beine sind frisch – lass es krachen.'),
    t('Akku voll – heute wird abgeliefert.'),
    t('Ausgeruht und ohne Ausrede – heute zählt es.'),
    t('Frische Beine, harter Tag – genau so war das gedacht.'),
    t('Heute bist du dran – die Intervalle fragen schon, wo du bleibst.'),
    t('Alles auf Grün – gib Gas.'),
    t('Du bist erholt – heute darf geschnauft werden.'),
  ],
  keyReady: () => [
    t('Du bist bereit – heute darf es hart sein.'),
    t('Nicht taufrisch, aber bereit – heute wird gearbeitet.'),
    t('Die Form trägt – heute geht es zur Sache.'),
    t('Bereit genug – die Intervalle warten nicht.'),
    t('Heute ein harter Tag – du hast das drauf.'),
    t('Etwas Training in den Beinen, genug Kraft für heute – los.'),
  ],
} as const

export type WordingKind = keyof typeof WORDINGS
/** Every wording of one situation, for whoever wants to check them all. */
export const wordingsOf = (kind: WordingKind): readonly string[] => WORDINGS[kind]()
export const WORDING_KINDS = Object.keys(WORDINGS) as readonly WordingKind[]

/** One sentence above today's session: how the athlete stands and what that means for today. */
export const todaySummary = ({ readiness, tsb, dayType, trained, date }: TodaySummaryInput): string => {
  const say = (kind: WordingKind): string => variantFor(wordingsOf(kind), date)
  if (trained) return say('trained')
  switch (dayType) {
    case 'REST':
      return say(readiness === 'red' ? 'restRed' : 'rest')
    case 'RECOVERY':
      if (readiness === 'red') return t('Deine Erholungswerte sind schwach – heute nur ganz locker.')
      return say(tsb < OVERLOADED_TSB ? 'recoveryOverloaded' : 'recovery')
    case 'EASY':
      if (readiness !== 'green') return say('easyBelow')
      return say(tsb < TIRED_TSB ? 'easyTired' : 'easy')
    case 'KEY':
      if (readiness === 'red') return t('Deine Erholungswerte sind schwach – hart nur, wenn du dich wirklich gut fühlst.')
      if (readiness === 'amber') return t('Kleine Warnsignale – hart nur, wenn es sich gut anfühlt.')
      return say(tsb >= FRESH_TSB ? 'keyFresh' : 'keyReady')
  }
}
