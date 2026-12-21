import type { Repeat, Step } from './types.ts'
import { REST_TARGET } from './format.ts'
import { t } from './lang.ts'

export const step = (duration: string, target: string, extra: Partial<Step> = {}): Step => ({
  kind: 'step',
  duration,
  target,
  ...extra,
})

export const repeat = (times: number, steps: readonly Step[]): Repeat => ({ kind: 'repeat', times, steps })

export const warmupBike = (duration: string): Step =>
  step(duration, 'ramp 50%-72%', { label: t('Einfahren') })

export const cooldownBike = (duration: string, target: string): Step =>
  step(duration, target, { label: t('Ausfahren') })

export const cooldownRun = (duration: string, target: string): Step =>
  step(duration, target, { label: t('Auslaufen') })

export const cooldownSwim = (duration: string, target: string): Step =>
  step(duration, target, { label: t('Ausschwimmen') })

/** Pool rests are spent at the wall, not swum slowly: a rest step, not a pace. */
export const wallRest = (duration: string): Step => step(duration, REST_TARGET)

export const warmupSwim = (duration: string): Step =>
  step(duration, '60-68% Pace', { label: t('Einschwimmen') })
