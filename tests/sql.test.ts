import { workshops } from '../src/content/workshops'
import { PGlite } from '@electric-sql/pglite'
import { afterEach, describe, expect, test } from 'vitest'
import { beginner } from '../src/content/beginner'
import { intermediate } from '../src/content/intermediate'
import { advanced } from '../src/content/advanced'
import { northwindLessons } from '../src/content/northwind-lessons'
import { northwindCases } from '../src/content/northwind'
import { practiceByLesson } from '../src/content/extra-practice'
import { datasets, fixtureSql } from '../src/content/datasets'
import type { Exercise } from '../src/content/types'
import type { Database } from '../src/db/contracts'
import { gradeExercise, gradingFixtures } from '../src/db/grade'

const snapshots = new Map<string, Promise<Blob>>()
async function seedSnapshot(fixture: string) {
  const db = await PGlite.create()
  try { await db.exec(fixture); return await db.dumpDataDir('none') } finally { await db.close() }
}

const opened = new Set<PGlite>()
async function open(fixture: string): Promise<Database> {
  if (!snapshots.has(fixture)) snapshots.set(fixture, seedSnapshot(fixture))
  const db = await PGlite.create({ loadDataDir: await snapshots.get(fixture) })
  opened.add(db)
  return {
    query: (sql, params) => db.query<unknown[]>(sql, params, { rowMode: 'array' }),
    exec: (sql, options) => db.exec(sql, options) as ReturnType<Database['exec']>,
    close: async () => { opened.delete(db); await db.close() },
  }
}
afterEach(async () => { await Promise.all([...opened].map(db => db.close())); opened.clear() })

const authored = [...beginner, ...intermediate, ...advanced]
const find = (id: string): Exercise => authored.flatMap(lesson => lesson.exercises).find(exercise => exercise.id === id)!

describe('real PostgreSQL evaluation', () => {
  test('runs every playground homework starter on its assigned fixture', async () => {
    for (const material of Object.values(practiceByLesson)) {
      if (!material.local) continue
      const { dataset, title, starter } = material.local
      const db = await open(await fixtureSql(datasets[dataset]))
      try {
        expect((await db.query(starter)).rows.length, title).toBeGreaterThan(0)
      } finally { await db.close() }
    }
  })
  test('executes SQL, returns empty rows, and recovers after invalid SQL', async () => {
    const db = await open(datasets.shop.sql)
    await expect(db.query('SELECT COUNT(*) FROM products')).resolves.toMatchObject({ rows: [[8]] })
    await expect(db.query('SELECT * FROM products WHERE id = -1')).resolves.toMatchObject({ rows: [] })
    await expect(db.query('SELECT FROM WHERE')).rejects.toThrow(/syntax error/)
    await expect(db.query('SELECT 9')).resolves.toMatchObject({ rows: [[9]] })
  })

  test('preserves positional columns, duplicates, NULLs, and ordering when required', async () => {
    expect(await gradeExercise(open, datasets.shop, find('minimum-price'),
      'SELECT p.name, p.price::numeric(10,4) FROM products p WHERE NOT (p.price < 100) ORDER BY p.name')).toMatchObject({ passed: true })
    expect(await gradeExercise(open, datasets.shop, find('missing-stock'),
      'SELECT name, 0 FROM products WHERE stock IS NULL')).toMatchObject({ passed: false, message: expect.stringContaining('values differ') })
    expect(await gradeExercise(open, datasets.shop, find('read-categories'),
      "SELECT name FROM categories WHERE id <> 2 UNION ALL SELECT name FROM categories WHERE id = 1")).toMatchObject({ passed: false })
    expect(await gradeExercise(open, datasets.shop, find('top-three-products'),
      'SELECT name, price FROM (SELECT * FROM products ORDER BY price DESC, id LIMIT 3) p ORDER BY price ASC, id')).toMatchObject({ passed: false, message: expect.stringContaining('order differs') })
    expect(await gradeExercise(open, datasets.people, find('employee-department'),
      'SELECT e.name, d.name FROM departments d JOIN employees e ON d.id = e.department_id')).toMatchObject({ passed: true })
  })

  test('rejects baseline-only hardcoding on a changed fixture', async () => {
    expect(await gradeExercise(open, datasets.shop, find('read-catalog'),
      'SELECT name, price FROM products WHERE id <= 8')).toMatchObject({ passed: false, message: expect.stringContaining('second fixture') })
  })

  test('checks inserts, updates, deletes, schema constraints and committed state', async () => {
    const cases = [
      ['add-category', datasets.shop, "INSERT INTO categories (name, id) VALUES ('Refurbished', 20);"],
      ['restock-one', datasets.shop, 'UPDATE products SET stock = 3 + stock WHERE id = 4;'],
      ['remove-cancelled-order', datasets.shop, find('remove-cancelled-order').solution],
      ['unique-book-shelf', datasets.library, 'CREATE TABLE shelves (id int, book_id int NOT NULL, code text NOT NULL, PRIMARY KEY (id), FOREIGN KEY (book_id) REFERENCES books(id), UNIQUE (code))'],
      ['index-product-price', datasets.shop, 'CREATE INDEX another_name ON products USING btree (price)'],
    ] as const
    for (const [id, dataset, sql] of cases) expect(await gradeExercise(open, dataset, find(id), sql), id).toMatchObject({ passed: true })
    expect(await gradeExercise(open, datasets.shop, find('restock-one'), 'BEGIN; UPDATE products SET stock = stock + 3 WHERE id = 4;')).toMatchObject({ passed: false })
    expect(await gradeExercise(open, datasets.shop, find('restock-one'), 'UPDATE products SET stock = stock + 3;')).toMatchObject({ passed: false })
    expect(await gradeExercise(open, datasets.shop, find('category-upsert'),
      "UPDATE categories SET name = 'Outlet' WHERE id = 4")).toMatchObject({ passed: false, message: expect.stringContaining('second fixture') })
    expect(await gradeExercise(open, datasets.library, find('create-review-table'),
      'CREATE TABLE book_reviews (review text, book_id integer, posted_on date)')).toMatchObject({ passed: false })
    expect(await gradeExercise(open, datasets.library, find('require-positive-copies'),
      'CREATE TABLE requests (id integer PRIMARY KEY, copies integer NOT NULL)')).toMatchObject({ passed: false })
  })

  test('starts isolated practice databases from identical fixtures', async () => {
    const before = await open(datasets.shop.sql)
    await before.exec('DELETE FROM customers WHERE id = 6')
    await before.close()
    const after = await open(datasets.shop.sql)
    await expect(after.query('SELECT id FROM customers WHERE id = 6')).resolves.toMatchObject({ rows: [[6]] })
  })
})

for (const lesson of authored) {
  test('authored SQL executes on its fixtures: ' + lesson.topicId, async () => {
    const notation = await open('')
    try { await notation.exec(lesson.concept.sql) } finally { await notation.close() }
    const dataset = datasets[lesson.dataset]
    const seed = await fixtureSql(dataset)
    const example = await open(seed)
    await example.exec(lesson.example.sql)
    await example.close()
    const model = lesson.guide.model
    const cases = [...model.cases, ...(model.parameter?.alternatives.flatMap(option => option.cases) ?? [])]
    for (const item of cases) {
      const lab = await open(seed)
      try {
        const run = lab.exec(item.sql, { rowMode: 'array' })
        if ('sqlstate' in item.result) {
          await expect(run, item.label).rejects.toMatchObject({ code: item.result.sqlstate })
        } else {
          const result = (await run).at(-1)!
          expect(result.fields.map(field => field.name), item.label).toEqual(item.result.columns)
          expect(result.rows, item.label).toEqual(item.result.rows)
        }
      } finally {
        await lab.close()
      }
    }
    const prediction = lesson.guide.prediction
    const experiment = await open(seed)
    const results = await experiment.exec(prediction.sql, { rowMode: 'array' })
    const final = results.at(-1)!
    expect(final.fields.map(field => field.name)).toEqual(prediction.columns)
    expect(final.rows).toEqual(prediction.rows)
    await experiment.close()
    for (const exercise of lesson.exercises) {
      for (const fixture of await gradingFixtures(dataset, exercise)) {
        const db = await open(fixture)
        if (exercise.rule.kind === 'rows') {
          const result = await db.query(exercise.solution)
          expect(result.fields.length, exercise.id).toBeGreaterThan(0)
          expect(result.rows.length, exercise.id).toBeGreaterThan(0)
        } else {
          await db.exec(exercise.solution)
          await db.exec('ROLLBACK;')
          for (const check of exercise.rule.checks) expect((await db.query(check.sql)).fields.length, check.label).toBeGreaterThan(0)
        }
        await db.close()
      }
    }
  })
}

test('loads the Northwind records and reconciles every guided practice answer', async () => {
  const db = await open(await fixtureSql(datasets.northwind))
  const counts = await db.query('SELECT (SELECT COUNT(*) FROM orders), (SELECT COUNT(*) FROM order_details), (SELECT COUNT(*) FROM products), (SELECT COUNT(*) FROM customers), (SELECT COUNT(*) FROM categories)')
  expect(counts.rows).toEqual([[830, 2155, 77, 91, 8]])
  for (const exercise of northwindCases) {
    expect((await db.query(exercise.sql)).rows.length, exercise.title).toBeGreaterThan(0)
    const answer = await db.query(exercise.solution)
    expect(answer.fields.map(field => field.name), exercise.title).toEqual(exercise.columns)
    expect(answer.rows, exercise.title).toEqual(exercise.rows)
  }
})

for (const [role, workshop] of Object.entries(workshops)) {
  test('executes the specialist investigations on fresh fixtures: ' + role, async () => {
    const seed = await fixtureSql(datasets[workshop.dataset])
    for (const step of workshop.investigations) {
      const starter = await open(seed)
      try { await starter.exec(step.starter) } finally { await starter.close() }
      const db = await open(seed)
      try {
        const result = (await db.exec(step.solution, { rowMode: 'array' })).at(-1)!
        expect(result.fields.map(field => field.name), step.name).toEqual(step.columns)
        expect(result.rows, step.name).toEqual(step.rows)
      } finally { await db.close() }
    }
  })
}

test('every lesson has two repeatable Northwind examples with verified observations', async () => {
  expect(Object.keys(northwindLessons).sort()).toEqual(authored.map(lesson => lesson.topicId).sort())
  const db = await open(await fixtureSql(datasets.northwind))
  for (const [topic, material] of Object.entries(northwindLessons)) {
    expect(new Set(material.examples.map(item => item.title)).size, topic).toBe(2)
    for (const item of material.examples) {
      const label = topic + ' / ' + item.title
      for (let run = 0; run < 2; run++) {
        const results = await db.exec(item.sql, { rowMode: 'array' })
        const table = results.filter(result => result.fields.length > 0).at(-1)!
        if ('planRelation' in item.expected) {
          expect(table.fields[0].name, label).toBe('QUERY PLAN')
          expect(table.rows.flat().join(' '), label).toContain(item.expected.planRelation)
        } else {
          expect.soft(table.fields.map(field => field.name), label).toEqual(item.expected.columns)
          expect.soft(table.rows, label).toEqual(item.expected.rows)
        }
      }
    }
  }
})
