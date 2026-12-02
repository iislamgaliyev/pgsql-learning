export const columnTypes = ['integer', 'bigint', 'text', 'numeric', 'boolean', 'date', 'timestamp', 'uuid'] as const
export type ColumnType = typeof columnTypes[number]
export interface ModelColumn {
  id: string
  name: string
  type: ColumnType
  required: boolean
  samples?: string[]
}
export interface ModelTable {
  id: string
  name: string
  columns: ModelColumn[]
  primaryKey: string
  x: number
  y: number
}
export interface Relationship {
  id: string
  parent: string
  child: string
  column: string
}
export interface SchemaModel {
  id: string
  name: string
  tables: ModelTable[]
  relationships: Relationship[]
}

export const newId = () => crypto.randomUUID()
export const primaryColumn = (table: ModelTable) => table.columns.find(column => column.id === table.primaryKey)!
const quote = (name: string) => '"' + name.replaceAll('"', '""') + '"'
const literal = (value: string) => "'" + value.replaceAll("'", "''") + "'"
const distinct = (items: string[]) => new Set(items).size === items.length
const validName = (name: string) => name.trim().length > 0 && !name.includes('\0') && new TextEncoder().encode(name).length <= 63

export function relationshipEnds(model: SchemaModel, link: Relationship) {
  const parent = model.tables.find(table => table.id === link.parent)!
  const child = model.tables.find(table => table.id === link.child)!
  return { parent, child, key: primaryColumn(parent), foreign: child.columns.find(column => column.id === link.column)! }
}

export function modelError(model: SchemaModel): string | undefined {
  if (!model.name.trim()) return 'Give your model a name.'
  if (!distinct(model.tables.map(t => t.name))) return 'Each table needs a different name.'
  if (!distinct(model.tables.map(t => t.id)) || !distinct(model.relationships.map(r => r.id))) return 'Duplicate model identifiers.'
  for (const table of model.tables) {
    if (typeof table.id !== 'string' || !table.id) return 'Invalid table identifier.'
    if (!validName(table.name)) return 'Give each table a name of up to 63 bytes.'
    if (!Number.isFinite(table.x) || !Number.isFinite(table.y) || table.x < 0 || table.y < 0) return 'Invalid diagram position.'
    if (!table.columns.length || !primaryColumn(table)) return 'Choose a primary key for this table.'
    if (!distinct(table.columns.map(c => c.name)) || !distinct(table.columns.map(c => c.id))) return 'Each column in a table needs a different name.'
    for (const column of table.columns) {
      if (typeof column.id !== 'string' || !column.id || typeof column.required !== 'boolean') return 'Invalid column definition.'
      if (column.samples !== undefined && (!Array.isArray(column.samples) || !column.samples.every(s => typeof s === 'string' && !s.includes('\0')))) return 'Invalid sample values.'
      if (!validName(column.name)) return 'Give each column a name of up to 63 bytes.'
      if (['tableoid', 'xmin', 'cmin', 'xmax', 'cmax', 'ctid'].includes(column.name)) return column.name + ' is a PostgreSQL system column. Choose another name.'
      if (!columnTypes.includes(column.type)) return 'Choose a supported PostgreSQL column type.'
    }
  }
  const usedColumns = new Set<string>()
  for (const link of model.relationships) {
    if (typeof link.id !== 'string' || !link.id) return 'Invalid relationship identifier.'
    const parent = model.tables.find(table => table.id === link.parent)
    const child = model.tables.find(table => table.id === link.child)
    const foreign = child?.columns.find(c => c.id === link.column)
    if (!parent || !child || !foreign) return 'Remove the attached relationship before removing its column.'
    const key = primaryColumn(parent)
    if (parent === child && key === foreign) return 'A self-reference needs a separate foreign key column.'
    if (foreign.type !== key.type) return child.name + '.' + foreign.name + ' must match the ' + key.type + ' key on ' + parent.name + '.'
    const endpoint = JSON.stringify([child.id, foreign.id])
    if (usedColumns.has(endpoint)) return 'This column already has a relationship.'
    usedColumns.add(endpoint)
  }
}

export function schemaSql(model: SchemaModel) {
  const tables = model.tables.map(table => {
    const columns = table.columns.map(c => '  ' + quote(c.name) + ' ' + c.type +
      (c.required || c.id === table.primaryKey ? ' NOT NULL' : ''))
    return 'CREATE TABLE ' + quote(table.name) + ' (\n' + columns.join(',\n') + '\n);'
  })
  // Reserve all table names before PostgreSQL chooses names for the supporting key indexes.
  const keys = model.tables.map(t => 'ALTER TABLE ' + quote(t.name) + ' ADD PRIMARY KEY (' + quote(primaryColumn(t).name) + ');')
  return [...tables, ...keys, ...foreignKeys(model)].join('\n\n')
}

function foreignKeys(model: SchemaModel) {
  return model.relationships.map(link => {
    const { parent, child, foreign, key } = relationshipEnds(model, link)
    return 'ALTER TABLE ' + quote(child.name) + '\n  ADD FOREIGN KEY (' + quote(foreign.name) +
      ') REFERENCES ' + quote(parent.name) + ' (' + quote(key.name) + ');'
  })
}

function sampleValue(type: ColumnType, n: number) {
  switch (type) {
    case 'integer': case 'bigint': case 'numeric': return String(n)
    case 'boolean': return n === 1 ? 'FALSE' : 'TRUE'
    case 'date': return literal('2025-01-0' + n)
    case 'timestamp': return literal('2025-01-0' + n + ' 09:00:00')
    case 'uuid': return literal('00000000-0000-4000-8000-00000000000' + n)
    case 'text': return literal('key-' + n)
  }
}

// Shared key values keep synthetic references valid, including cycles and shared primary keys.
export function practiceFixture(model: SchemaModel) {
  const definitions = schemaSql({ ...model, relationships: [] })
  const inserts = model.tables.map(table => {
    const count = primaryColumn(table).type === 'boolean' ? 2 : 3
    const links = model.relationships.filter(link => link.child === table.id)
    const rows = Array.from({ length: count }, (_, index) => {
      const n = index + 1
      const values = table.columns.map(c => {
        if (c.id === table.primaryKey) return sampleValue(c.type, n)
        const linkIndex = links.findIndex(link => link.column === c.id)
        if (linkIndex >= 0) {
          if (links[linkIndex].parent === table.id && !c.required) return n === 1 ? 'NULL' : sampleValue(c.type, 1)
          if (n === 3 && !c.required) return 'NULL'
          const target = linkIndex % 2 === 0 ? [1, 1, 2] : [1, 2, 1]
          return sampleValue(c.type, target[index])
        }
        if (c.type === 'text') return literal(c.samples?.[index] ?? c.name + ' ' + n)
        return sampleValue(c.type, n)
      })
      return '(' + values.join(', ') + ')'
    })
    return 'INSERT INTO ' + quote(table.name) + ' VALUES\n  ' + rows.join(',\n  ') + ';'
  })
  return [definitions, ...inserts, ...foreignKeys(model)].join('\n\n')
}

export function joinSql(model: SchemaModel, relationship: Relationship | undefined, kind: 'INNER' | 'LEFT') {
  if (!relationship) return model.tables.length ? 'SELECT * FROM ' + quote(model.tables[0].name) + ';' : ''
  const { parent, child, key, foreign } = relationshipEnds(model, relationship)
  const fields = ['p.' + quote(key.name) + ' AS parent_key']
  const parentLabel = parent.columns.find(c => c.type === 'text' && c.id !== key.id)
  if (parentLabel) fields.push('p.' + quote(parentLabel.name) + ' AS parent_label')
  fields.push('c.' + quote(primaryColumn(child).name) + ' AS child_key')
  const childLabel = child.columns.find(c => c.type === 'text' && c.id !== child.primaryKey && c.id !== foreign.id)
  if (childLabel) fields.push('c.' + quote(childLabel.name) + ' AS child_label')
  return 'SELECT ' + fields.join(',\n       ') + '\nFROM ' + quote(parent.name) + ' AS p\n' +
    kind + ' JOIN ' + quote(child.name) + ' AS c\n  ON c.' + quote(foreign.name) + ' = p.' + quote(key.name) +
    '\nORDER BY parent_key, child_key;'
}
