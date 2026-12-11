import type { WorkoutTemplate } from './types.ts'
import {
  step,
  repeat,
  warmupBike,
  cooldownBike,
  cooldownRun,
  cooldownSwim,
  wallRest,
  warmupSwim,
} from './library-steps.ts'
import { perLang, t } from './lang.ts'

/**
 * Tests. They never change and never progress: one sustained maximal effort per
 * sport that settles the threshold every target hangs on. Nothing in between —
 * the plan already adapts to every session as it is done.
 */
export const TESTS: readonly WorkoutTemplate[] = perLang(() => [
  {
    id: 'test-bike-ftp20',
    sport: 'Ride',
    stimulus: 'THRESHOLD',
    name: t('Standortbestimmung FTP 20min'),
    minutes: 47,
    load: 72,
    benchmark: true,
    measures: 'threshold',
    phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'],
    coachNote:
      t('So hart, wie du 20 min gleichmäßig halten kannst. Der Bereich in der Grafik ist nur eine Orientierung. Nicht die ersten fünf Minuten verheizen. Die FTP sind 95 % der Durchschnittsleistung über die 20 Minuten. Nur so ein Wert nach oben begrenzt die Schätzung; Intervalle können das nicht.'),
    blocks: [
      warmupBike('12m'),
      repeat(3, [step('1m', '105%', { cadence: '95-105rpm' }), step('1m', '50%')]),
      step('3m', '50%'),
      step('20m', '100-108%', { label: t('Maximal, gleichmäßig') }),
      cooldownBike('6m', '55%'),
    ],
  },
  {
    id: 'test-run-thr20',
    sport: 'Run',
    stimulus: 'THRESHOLD',
    name: t('Standortbestimmung Schwelle 20min'),
    minutes: 46,
    load: 70,
    benchmark: true,
    measures: 'threshold',
    phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'],
    coachNote:
      t('So schnell, wie du 20 min gleichmäßig halten kannst. Der Bereich in der Grafik ist nur eine Orientierung. Flache Runde, nicht die ersten Minuten verschenken. Deine Schwellenpace liegt etwa 5 % über der Durchschnittszeit dieser 20 Minuten — schneller gelaufen heißt also auch: neue Zielpaces für alles danach.'),
    blocks: [
      step('12m', '72-78% Pace', { label: t('Einlaufen') }),
      repeat(3, [step('1m', '105% Pace'), step('1m', '60% Pace')]),
      step('2m', '60% Pace'),
      step('20m', '100-106% Pace', { label: t('Maximal, gleichmäßig') }),
      cooldownRun('6m', '72% Pace'),
    ],
  },
  {
    id: 'test-swim-css',
    sport: 'Swim',
    stimulus: 'THRESHOLD',
    name: t('Standortbestimmung CSS 400/200'),
    minutes: 40,
    load: 50,
    benchmark: true,
    measures: 'threshold',
    phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'],
    coachNote:
      t('Zwei maximale Strecken: erst 400 m, dann nach lockerem Schwimmen 200 m, beide gleichmäßig und so schnell wie möglich. Die Bereiche in der Grafik sind nur eine Orientierung. Aus der Zeitdifferenz ergibt sich deine CSS: (Zeit 400 − Zeit 200) ÷ 2 pro 100 m.'),
    blocks: [
      warmupSwim('400mtr'),
      repeat(4, [step('50mtr', '90-100% Pace', { label: t('Steigern') }), wallRest('20s')]),
      step('400mtr', '103-110% Pace', { label: t('Maximal, gleichmäßig') }),
      step('200mtr', '58-66% Pace', { label: t('Locker') }),
      step('200mtr', '106-114% Pace', { label: t('Maximal, gleichmäßig') }),
      cooldownSwim('200mtr', '60% Pace'),
    ],
  },
])
