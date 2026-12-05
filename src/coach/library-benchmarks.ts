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

/**
 * Reference sessions. They never change and never progress, because their whole
 * value is comparability: same work, same targets, and the heart rate needed to
 * hold them tells you more than a fresh threshold test would.
 */
export const BENCHMARKS: readonly WorkoutTemplate[] = [
  {
    id: 'test-bike-ftp20',
    sport: 'Ride',
    stimulus: 'THRESHOLD',
    name: 'Standortbestimmung FTP 20min',
    minutes: 47,
    load: 72,
    benchmark: true,
    measures: 'threshold',
    phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'],
    coachNote:
      'Ein einziger maximaler Block, gleichmäßig gefahren — nicht die ersten fünf Minuten verheizen. Die FTP sind 95 % der Durchschnittsleistung über die 20 Minuten. Nur so ein Wert nach oben begrenzt die Schätzung; Intervalle können das nicht.',
    blocks: [
      warmupBike('12m'),
      repeat(3, [step('1m', '105%', { cadence: '95-105rpm' }), step('1m', '50%')]),
      step('3m', '50%'),
      step('20m', '100-108%', { label: 'Maximal, gleichmäßig' }),
      cooldownBike('6m', '55%'),
    ],
  },
  {
    id: 'test-run-thr20',
    sport: 'Run',
    stimulus: 'THRESHOLD',
    name: 'Standortbestimmung Schwelle 20min',
    minutes: 46,
    load: 70,
    benchmark: true,
    measures: 'threshold',
    phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'],
    coachNote:
      'Flache Runde, gleichmäßig laufen, nicht die ersten Minuten verschenken. Deine Schwellenpace liegt etwa 5 % über der Durchschnittszeit dieser 20 Minuten — schneller gelaufen heißt also auch: neue Zielpaces für alles danach.',
    blocks: [
      step('12m', '72-78% Pace', { label: 'Einlaufen' }),
      repeat(3, [step('1m', '105% Pace'), step('1m', '60% Pace')]),
      step('2m', '60% Pace'),
      step('20m', '100-106% Pace', { label: 'Maximal, gleichmäßig' }),
      cooldownRun('6m', '72% Pace'),
    ],
  },
  {
    id: 'test-swim-css',
    sport: 'Swim',
    stimulus: 'THRESHOLD',
    name: 'Standortbestimmung CSS 400/200',
    minutes: 40,
    load: 50,
    benchmark: true,
    measures: 'threshold',
    phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'],
    coachNote:
      'Zwei maximale Strecken: erst 400 m, dann nach lockerem Schwimmen 200 m, beide gleichmäßig und so schnell wie möglich. Aus der Zeitdifferenz ergibt sich deine CSS: (Zeit 400 − Zeit 200) ÷ 2 pro 100 m.',
    blocks: [
      warmupSwim('400mtr'),
      repeat(4, [step('50mtr', '90-100% Pace', { label: 'Steigern' }), wallRest('20s')]),
      step('400mtr', '103-110% Pace', { label: 'Maximal, gleichmäßig' }),
      step('200mtr', '58-66% Pace', { label: 'Locker' }),
      step('200mtr', '106-114% Pace', { label: 'Maximal, gleichmäßig' }),
      cooldownSwim('200mtr', '60% Pace'),
    ],
  },
  {
    id: 'bench-bike-4x4',
    sport: 'Ride',
    stimulus: 'VO2',
    name: 'Formkontrolle Rad 4x4min',
    minutes: 52,
    load: 68,
    benchmark: true,
    measures: 'vo2',
    phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'],
    coachNote: 'Vergleichseinheit. Immer identisch fahren — gleiche Watt, gleiche Trittfrequenz. Sinkt die Herzfrequenz bei gleicher Leistung, bist du besser geworden.',
    blocks: [
      warmupBike('15m'),
      repeat(4, [step('4m', '105-110%', { cadence: '90-100rpm' }), step('4m', '50%')]),
      cooldownBike('9m', '55%'),
    ],
  },
  {
    id: 'bench-run-4x4',
    sport: 'Run',
    stimulus: 'VO2',
    name: 'Formkontrolle Lauf 4x4min',
    measures: 'vo2',
    minutes: 48,
    load: 62,
    benchmark: true,
    phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'],
    coachNote: 'Vergleichseinheit. Gleiche Pace wie beim letzten Mal, nicht schneller. Die Herzfrequenz ist das Ergebnis, nicht die Zeit.',
    blocks: [
      step('12m', '72-78% Pace', { label: 'Einlaufen' }),
      repeat(4, [step('4m', '104-108% Pace'), step('3m', '62-68% Pace')]),
      cooldownRun('8m', '72% Pace'),
    ],
  },
  {
    id: 'bench-swim-400',
    sport: 'Swim',
    stimulus: 'THRESHOLD',
    name: 'Formkontrolle Schwimmen 400m',
    minutes: 35,
    load: 45,
    benchmark: true,
    phases: ['BASE', 'BUILD', 'SPECIFIC', 'TAPER', 'RECOVERY'],
    coachNote: 'Vergleichseinheit. 400 m gleichmäßig auf CSS-Tempo, danach dieselbe Auswertung wie bei Rad und Lauf.',
    blocks: [
      warmupSwim('300mtr'),
      step('400mtr', '98-102% Pace'),
      cooldownSwim('200mtr', '60% Pace'),
    ],
  },
]
