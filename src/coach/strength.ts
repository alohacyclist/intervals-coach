import type { Equipment, StrengthExercise, StrengthPhase, StrengthSuggestion } from './types.ts'
import { perLang, t } from './lang.ts'

/**
 * Strength progresses by sessions actually done, not by calendar weeks: someone
 * who skipped a month should not land in the full programme. The intro phase
 * keeps volume low so soreness never reaches the next quality endurance day.
 */
/**
 * Without heavy loads the stimulus has to come from somewhere else: single-leg
 * work halves the resistance needed, slow eccentrics extend time under tension,
 * and plyometrics carry the best evidence for running economy — which is why
 * jumps move from optional extra to core work once weights run out.
 */
const EXERCISES: Readonly<Record<Equipment, { core: readonly StrengthExercise[]; extra: readonly StrengthExercise[] }>> = perLang(() => ({
  gym: {
    core: [
      { name: t('Kniebeuge / Beinpresse'), sets: '4 × 5', load: t('~85 % 1RM') },
      { name: t('Rumänisches Kreuzheben'), sets: '3 × 6', load: 'schwer' },
    ],
    extra: [
      { name: 'Bulgarian Split Squat', sets: t('3 × 6 je Seite'), load: 'schwer' },
      { name: t('Einbeiniges Wadenheben'), sets: '3 × 8', load: 'schwer' },
      { name: t('Rumpf (Plank, Pallof Press)'), sets: t('2 Sätze'), load: '—' },
      { name: t('Vorweg: Hops / Drop Jumps'), sets: '3 × 10', load: t('Körpergewicht') },
    ],
  },
  dumbbells: {
    core: [
      { name: 'Bulgarian Split Squat', sets: t('4 × 6 je Seite'), load: '2 × 10 kg' },
      { name: t('Einbeiniges Kreuzheben'), sets: t('3 × 8 je Seite'), load: '2 × 10 kg' },
    ],
    extra: [
      { name: t('Wadenheben einbeinig, Ferse erhöht'), sets: t('4 × 10 je Seite'), load: '1 × 10 kg' },
      { name: t('Step-up auf hohe Stufe'), sets: t('3 × 8 je Seite'), load: '2 × 10 kg' },
      { name: t('Rumpf (Plank, Pallof Press)'), sets: t('2 Sätze'), load: '—' },
      { name: t('Vorweg: Drop Jumps / Bounding'), sets: '3 × 10', load: t('Körpergewicht') },
    ],
  },
  bodyweight: {
    core: [
      { name: t('Einbeinige Kniebeuge zum Stuhl'), sets: t('4 × 6 je Seite'), load: t('3s abwärts') },
      { name: t('Nordic Hamstring Curl (Füße fixiert)'), sets: '3 × 5', load: t('so langsam wie möglich') },
    ],
    extra: [
      { name: t('Wadenheben einbeinig, Ferse erhöht'), sets: t('4 × 15 je Seite'), load: t('3s abwärts') },
      { name: 'Split-Squat-Isometrie', sets: t('3 × 30s je Seite'), load: t('tiefe Position halten') },
      { name: t('Rumpf (Plank, Pallof Press mit Band)'), sets: t('2 Sätze'), load: '—' },
      { name: t('Vorweg: Drop Jumps / Bounding'), sets: '4 × 10', load: t('Körpergewicht') },
    ],
  },
}))

const EQUIPMENT_NOTE: Readonly<Record<Equipment, string>> = perLang(() => ({
  gym: '',
  dumbbells: t(' Bei leichten Hanteln entsteht der Reiz durch die einbeinige Ausführung — die letzte Wiederholung muss hart sein, sonst geht das Gewicht hoch oder die Stufe höher.'),
  bodyweight: t(' Ohne Zusatzgewicht tragen die langsame Absenkphase und die Sprünge den Reiz. Sprünge immer ausgeruht zu Beginn, nie am Ende der Einheit.'),
}))

const INTRO_SESSIONS = 6
const FULL_SESSIONS = 20

export const strengthPhaseFor = (completed: number): StrengthPhase =>
  completed < INTRO_SESSIONS ? 'intro' : completed < FULL_SESSIONS ? 'full' : 'maintain'

const PHASE_NOTE: Readonly<Record<StrengthPhase, string>> = perLang(() => ({
  intro: t('Einstieg: nur zwei Übungen, moderate Last. Muskelkater darf die nächste Qualitätseinheit nicht treffen.'),
  full: t('Volles Programm, zweimal pro Woche. 2 Wiederholungen in Reserve, kein Muskelversagen — Ziel ist neuromuskuläre Anpassung, nicht Masse.'),
  maintain: t('Erhalt: einmal pro Woche genügt jetzt. Die frei werdende Zeit gehört wieder der Ausdauer.'),
}))

export const strengthSession = (completed: number, equipment: Equipment): StrengthSuggestion => {
  const phase = strengthPhaseFor(completed)
  const { core, extra } = EXERCISES[equipment]
  return {
    name: t('Krafttraining'),
    phase,
    minutes: phase === 'intro' ? 20 : 28,
    note: t`${PHASE_NOTE[phase]}${EQUIPMENT_NOTE[equipment]} Am selben Tag wie die harte Ausdauereinheit — direkt danach oder mindestens 6h später, nie am Tag davor.`,
    exercises: phase === 'intro' ? core : [...core, ...extra],
    completed,
    perWeek: phase === 'maintain' ? 1 : 2,
  }
}
