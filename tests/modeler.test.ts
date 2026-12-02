import { PGlite } from '@electric-sql/pglite'
import { describe, expect, test } from 'vitest'
import { createModel, presets } from '../src/modeler/presets'
import { columnTypes, joinSql, modelError, practiceFixture, schemaSql, type ColumnType, type ModelTable, type SchemaModel } from '../src/modeler/schema'

describe('visual modeler', () => {
  for (const key of Object.keys(presets) as (keyof typeof presets)[]) {
    test(key + ' generates valid tables, foreign keys and runnable joins', async () => {
      const model = createModel(key, presets[key].name)
      expect(modelError(model)).toBeUndefined()
      const db = await PGlite.create()
      try {
        await db.exec('BEGIN;\n' + schemaSql(model) + '\nROLLBACK;')
        await db.exec(practiceFixture(model))
        const constraints = await db.query("SELECT count(*)::int AS n FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace")
        expect(constraints.rows).toEqual([{ n: model.relationships.length }])
        for (const r of model.relationships) {
          const inner = await db.query(joinSql(model, r, 'INNER'))
          const left = await db.query(joinSql(model, r, 'LEFT'))
          expect(inner.rows.length).toBeGreaterThan(0)
          expect(left.rows.length).toBeGreaterThanOrEqual(inner.rows.length)
        }
        if (key === 'library') {
          const { rows } = await db.query(joinSql(model, model.relationships[0], 'LEFT'))
          expect(rows).toContainEqual({ parent_key: 3, parent_label: 'Nora', child_key: null })
          await expect(db.exec('INSERT INTO loans VALUES (4, 99, 1, CURRENT_DATE)')).rejects.toThrow(/foreign key/)
        }
        if (key === 'courses') {
          const result = await db.query('SELECT student_id, course_id FROM enrollments ORDER BY id', [], { rowMode: 'array' })
          expect(result.rows).toEqual([[1, 1], [1, 2], [2, 1]])
        }
      } finally { await db.close() }
    })
  }

  test('handles arbitrary identifiers, every supported key type, cycles and one-to-one references', async () => {
    const tables: ModelTable[] = []
    for (const [i, type] of columnTypes.entries()) {
      for (const name of ['a','b']) tables.push({ id: name+i, name: name + ' "' + type + '"', primaryKey: 'key', x: 0, y: 0, columns: [
        { id: 'key', name: 'select', type, required: true }, { id: 'other', name: 'other key', type, required: true },
      ] })
    }
    const model: SchemaModel = { id: 'model', name: 'Types', tables, relationships: columnTypes.flatMap((_, i) => [
      { id: 'first'+i, parent: 'a'+i, child:'b'+i, column:'key' },
      { id: 'reverse'+i, parent: 'b'+i, child:'a'+i, column:'other' },
    ]) }
    expect(modelError(model)).toBeUndefined()
    const db = await PGlite.create()
    try {
      await db.exec(practiceFixture(model))
      for (const link of model.relationships) expect((await db.query(joinSql(model, link, 'INNER'))).rows.length).toBeGreaterThan(0)
    } finally { await db.close() }
  })

  test('keeps references valid across edits and rejects incompatible or duplicate definitions', () => {
    const model = createModel('library', 'Draft')
    const copy = createModel('library', 'Second copy')
    model.tables[0].name = 'reader'
    model.tables[0].columns[0].name = 'reader_key'
    expect(copy.tables[0].name).toBe('members')
    expect(schemaSql(model)).toContain('REFERENCES "reader" ("reader_key")')
    const fk = model.tables[1].columns[1]
    fk.type = 'text'
    expect(modelError(model)).toMatch(/must match/)
    fk.type = 'integer'
    model.relationships.push({ ...model.relationships[0], id: 'another' })
    expect(modelError(model)).toMatch(/already has a relationship/)
    model.relationships.pop()
    fk.type = 'invalid' as ColumnType
    expect(modelError(model)).toMatch(/supported/)
    fk.type = 'integer'
    model.tables[0].columns[1].name = 'reader_key'
    expect(modelError(model)).toMatch(/different name/)
    expect(schemaSql(createModel('blank', 'My own topic'))).toBe('')
  })
})
