import { newId, type ColumnType, type ModelColumn, type ModelTable, type SchemaModel } from './schema'

type Field = [name: string, type: ColumnType, samples?: string[]]
function entity(name: string, x: number, y: number, ...fields: Field[]): ModelTable {
  const columns: ModelColumn[] = [{ id: 'id', name: 'id', type: 'integer', required: true }]
  for (const [label, type, samples] of fields) columns.push({ id: label, name: label, type, required: true, samples })
  return { id: name, name, x, y, primaryKey: 'id', columns }
}
function reference(parent: string, child: string, column: string) {
  return { id: child + '.' + column, parent, child, column }
}
export const presets = {
  library: {
    name: 'Library lending',
    description: 'Link members and books through individual loans. A member can borrow more than one book.',
    tables: [
      entity('members', 24, 20, ['name', 'text', ['Amira', 'Jules', 'Nora']]),
      entity('loans', 360, 88, ['member_id', 'integer'], ['book_id', 'integer'], ['borrowed_on', 'date']),
      entity('books', 24, 194, ['title', 'text', ['Sea Atlas', 'Paper City', 'Small Worlds']]),
    ],
    relationships: [reference('members', 'loans', 'member_id'), reference('books', 'loans', 'book_id')],
  },
  shop: {
    name: 'Online shop', description: 'Follow a customer through orders and line items. Each line identifies the product being bought.',
    tables: [
      entity('customers', 24, 24, ['name', 'text', ['Rae', 'Morgan', 'Lee']]),
      entity('orders', 320, 24, ['customer_id', 'integer'], ['placed_on', 'date']),
      entity('products', 320, 218, ['name', 'text', ['Lamp', 'Chair', 'Desk']]),
      entity('order_items', 624, 110, ['order_id', 'integer'], ['product_id', 'integer'], ['quantity', 'integer']),
    ],
    relationships: [reference('customers', 'orders', 'customer_id'), reference('orders', 'order_items', 'order_id'), reference('products', 'order_items', 'product_id')],
  },
  courses: {
    name: 'Course enrollment', description: 'Use enrollment records to model a many-to-many relationship between students and courses.',
    tables: [
      entity('students', 24, 20, ['name', 'text', ['Rowan', 'Sam', 'Imani']]),
      entity('enrollments', 360, 88, ['student_id', 'integer'], ['course_id', 'integer'], ['enrolled_on', 'date']),
      entity('courses', 24, 194, ['title', 'text', ['Drawing', 'Geometry', 'History']]),
    ],
    relationships: [reference('students', 'enrollments', 'student_id'), reference('courses', 'enrollments', 'course_id')],
  },
  projects: {
    name: 'Project tracker', description: 'Assign tasks to people and projects. Connect a task to another task to explore a self join.',
    tables: [
      entity('projects', 24, 20, ['title', 'text', ['Website', 'Catalog', 'Reporting']]),
      entity('tasks', 360, 74, ['title', 'text', ['Outline', 'Review', 'Publish']], ['project_id', 'integer'], ['assignee_id', 'integer'], ['parent_id', 'integer']),
      entity('people', 24, 194, ['name', 'text', ['Casey', 'Robin', 'Fern']]),
    ],
    relationships: [reference('projects', 'tasks', 'project_id'), reference('people', 'tasks', 'assignee_id'), reference('tasks', 'tasks', 'parent_id')],
  },
} satisfies Record<string, Omit<SchemaModel, 'id'> & { description: string }>
export type Preset = keyof typeof presets | 'blank'

export function createModel(preset: Preset, name: string): SchemaModel {
  if (preset === 'blank') return { id: newId(), name, tables: [], relationships: [] }
  const { tables, relationships } = structuredClone(presets[preset])
  if (preset === 'projects') tables.find(t => t.id === 'tasks')!.columns.find(c => c.id === 'parent_id')!.required = false
  return { id: newId(), name, tables, relationships }
}
