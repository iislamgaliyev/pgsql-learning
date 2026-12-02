import type { Exercise, ExerciseRule, Lesson, Question, QueryCheck } from './types'

export function question(prompt: string, options: string[], correct: number | number[], explanation: string, sql?: string): Question {
  return { prompt, sql, options, correct: typeof correct === 'number' ? [correct] : correct, explanation }
}

export function exercise(
  id: string, title: string, scenario: string, task: string, starter: string, solution: string,
  hints: [string, string], explanation: string, rule: ExerciseRule = { kind: 'rows' }, variant: boolean | string = true,
): Exercise {
  return { id, title, scenario, task, starter, solution, hints, explanation, rule, variant }
}

export const ordered: ExerciseRule = { kind: 'rows', ordered: true }
export const named: ExerciseRule = { kind: 'rows', matchNames: true }
export function state(...checks: QueryCheck[]): ExerciseRule { return { kind: 'state', checks } }

export function lesson(
  topicId: string, dataset: Lesson['dataset'], guide: Lesson['guide'], concept: Lesson['concept'], application: string, syntax: string,
  mistake: string, sql: string, explanation: string, exercises: Exercise[], quiz: Question[], reference: string,
): Lesson {
  return { topicId, dataset, guide, concept, application, syntax, mistake, example: { sql, explanation }, exercises, quiz, reference }
}

export const columns = (table: string) => ({
  label: table + ' columns and types',
  sql: "SELECT ordinal_position, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '" + table + "'",
})
export const rows = (table: string) => ({ label: table + ' contents', sql: 'SELECT * FROM public.' + table })
