import type { Goal } from './types.ts'

/** Realistic FTP gain for a trained athlete on two to three sessions per week. */
const FTP_PERCENT_PER_MONTH = 2.5
/** Realistic 10k improvement per month with adequate run frequency. */
const RACE_PERCENT_PER_MONTH = 0.8
const WEEKS_PER_MONTH = 4.345

/**
 * What a goal typically moves by in a week, for a trained athlete on two to three
 * sessions: watts for an FTP, seconds for a race time. Always positive.
 */
export const typicalGainPerWeek = (goal: Goal, current: number): number =>
  (current * (goal.kind === 'ftp' ? FTP_PERCENT_PER_MONTH : RACE_PERCENT_PER_MONTH)) / 100 / WEEKS_PER_MONTH
