import type { ExpectedFtp } from '../coach/types.ts'
import { t } from '../coach/lang.ts'

/**
 * The expected FTP in words, the same on the progress page and under the test
 * itself: where it starts from and what was trained since. The number is a rule
 * of thumb, so the sentences say what it rests on rather than how it is computed.
 */

const fullDate = (date: string): string => `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`

/** Whether the training since the proof moved the number at all; without, there is nothing to tell. */
export const hasTrainingSince = (expected: ExpectedFtp): boolean =>
  expected.qualitySessions > 0 || expected.idleWeeks > 0

export const proofText = ({ proof }: ExpectedFtp): string =>
  proof.kind === 'test'
    ? t`Dein Test am ${fullDate(proof.date)} ergab ${proof.value} W.`
    : t`Dein bester Nachweis der letzten Wochen sind ${proof.value} W am ${fullDate(proof.date)}.`

export const sinceText = ({ qualitySessions, idleWeeks }: ExpectedFtp): string | null => {
  const parts = [
    qualitySessions === 1 ? t('eine harte Radeinheit') : qualitySessions > 1 ? t`${qualitySessions} harte Radeinheiten` : null,
    idleWeeks === 1 ? t('eine Woche ohne Training') : idleWeeks > 1 ? t`${idleWeeks} Wochen ohne Training` : null,
  ].filter((part): part is string => part !== null)
  return parts.length === 0 ? null : t`Seitdem: ${parts.join(t(' und '))}.`
}

export const bandText = (expected: ExpectedFtp): string => `${expected.low}–${expected.high} W`
