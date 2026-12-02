import { fixtureSql, type Dataset } from '../content/datasets'
import type { Exercise } from '../content/types'
import { sqlError, type Database, type OpenDatabase, type SqlResult } from './contracts'

export interface Grade {
  passed: boolean
  message: string
}

const numericTypes = new Set([20, 21, 23, 26, 700, 701, 1700])

function normalizeDecimal(value: unknown): string {
  const text = String(value)
  const parts = /^(-?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text)
  if (!parts) return text
  const [, sign, whole, fraction = '', exponent = '0'] = parts
  const digits = (whole + fraction).replace(/^0+/, '')
  if (!digits) return '0'
  const significant = digits.replace(/0+$/, '')
  const power = Number(exponent) - fraction.length + digits.length - significant.length
  return sign + significant + 'e' + power
}

function valueKey(value: unknown): unknown {
  if (typeof value === 'bigint') return ['bigint', String(value)]
  if (typeof value === 'number' && !Number.isFinite(value)) return ['nonfinite', String(value)]
  if (value instanceof Date) return ['date', value.toISOString()]
  if (Array.isArray(value)) return ['array', value.map(valueKey)]
  if (value && typeof value === 'object') {
    return ['object', Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, valueKey(item)])]
  }
  return value
}

function rowKeys(result: SqlResult) {
  return result.rows.map(row => JSON.stringify(row.map((value, index) => {
    if (value != null && numericTypes.has(result.fields[index].dataTypeID)) {
      return ['numeric', normalizeDecimal(value)]
    }
    return valueKey(value)
  })))
}

export function compareResults(expected: SqlResult, actual: SqlResult, ordered = false, matchNames = false): string | undefined {
  if (expected.fields.length !== actual.fields.length) {
    return 'Expected ' + expected.fields.length + ' columns, but your query returned ' + actual.fields.length + '. Check your SELECT list.'
  }
  if (matchNames && expected.fields.some((field, index) => field.name !== actual.fields[index].name)) {
    return 'Check the output column names and their order.'
  }
  if (expected.rows.length !== actual.rows.length) {
    return 'Expected ' + expected.rows.length + ' rows, but your query returned ' + actual.rows.length + '. Check the conditions and duplicate rows.'
  }
  const left = rowKeys(expected)
  const right = rowKeys(actual)
  if (left.every((row, index) => row === right[index])) return
  left.sort()
  right.sort()
  const matchesUnordered = left.every((row, index) => row === right[index])
  if (ordered && matchesUnordered) return 'The rows match, but their order differs. Check sort direction and tiebreakers.'
  if (!matchesUnordered) return 'The result has the expected shape, but some values differ. Check the selected columns and calculations.'
}

async function seeded<T>(open: OpenDatabase, fixture: string, work: (db: Database) => Promise<T>): Promise<T> {
  const db = await open(fixture)
  try { return await work(db) } finally { await db.close() }
}

async function answer(open: OpenDatabase, fixture: string, exercise: Exercise, sql: string) {
  return seeded(open, fixture, async db => {
    if (exercise.rule.kind === 'rows') {
      const result = await db.query(sql, undefined, { rowMode: 'array' })
      if (!result.fields.length) throw new Error('Return rows with a single query for this exercise.')
      return [result]
    }
    await db.exec(sql)
    // Discard changes left inside an open transaction before evaluating durable state.
    await db.exec('ROLLBACK;')
    return readChecks(db, exercise.rule.checks)
  })
}

async function readChecks(db: Database, checks: { sql: string }[]) {
  const results: SqlResult[] = []
  for (const check of checks) results.push(await db.query(check.sql, undefined, { rowMode: 'array' }))
  return results
}

export async function gradingFixtures(dataset: Dataset, exercise: Exercise) {
  const base = await fixtureSql(dataset)
  if (!exercise.variant) return [base]
  const extension = typeof exercise.variant === 'string' ? '\n' + exercise.variant : ''
  return [base, base + '\n' + dataset.variantSql + extension]
}

export async function gradeExercise(open: OpenDatabase, dataset: Dataset, exercise: Exercise, sql: string): Promise<Grade> {
  if (!sql.trim()) return { passed: false, message: 'Write a query before checking your answer.' }
  for (const [index, fixture] of (await gradingFixtures(dataset, exercise)).entries()) {
    const expected = await answer(open, fixture, exercise, exercise.solution)
    let actual: SqlResult[]
    try {
      actual = await answer(open, fixture, exercise, sql)
    } catch (error) {
      return { passed: false, message: 'PostgreSQL could not check your answer. ' + sqlError(error) }
    }
    const rule = exercise.rule
    for (const [resultIndex, result] of expected.entries()) {
      const mismatch = compareResults(
        result, actual[resultIndex], rule.kind === 'rows' && rule.ordered,
        rule.kind === 'state' || rule.matchNames,
      )
      if (!mismatch) continue
      if (index > 0) {
        return { passed: false, message: 'Your answer worked on the visible dataset but differed on a second fixture. Use the data and test the edge cases in the prompt.' }
      }
      const message = rule.kind === 'rows' ? mismatch : 'The resulting database differs in ' + rule.checks[resultIndex].label + '. Review which records or schema properties the task asks you to change.'
      return { passed: false, message }
    }
  }
  return { passed: true, message: 'Correct. Your answer matches the required result.' }
}
