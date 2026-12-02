import type { ModelCase, ResultTable, TeachingGuide } from '../types'

export function sample(label: string, sql: string, columns: string[], rows: ResultTable['rows'], explanation: string): ModelCase {
  return { label, sql, result: { columns, rows }, explanation }
}

export function rejected(label: string, sql: string, sqlstate: string, reason: string, explanation: string): ModelCase {
  return { label, sql, result: { sqlstate, reason }, explanation }
}

export function model(title: string, instruction: string, cases: ModelCase[], options?: Pick<TeachingGuide['model'], 'sequence' | 'parameter'>): TeachingGuide['model'] {
  return { title, instruction, cases, ...options }
}

export function checkpoint(question: string, correct: number, options: TeachingGuide['check']['options']): TeachingGuide['check'] {
  return { question, correct, options }
}
