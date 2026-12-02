import { lessonPath, lessonPreviewPath } from './curriculum'
import type { Topic } from './types'

export const roles = {
  developer: 'Application developer',
  architect: 'Data architect',
  analyst: 'Business analyst',
  engineer: 'Data engineer',
} as const
export type RoleId = keyof typeof roles
export const roleIds = Object.keys(roles) as RoleId[]
export function readRole(id: string | null): RoleId {
  return id && Object.hasOwn(roles, id) ? id as RoleId : 'developer'
}

export function roleLessonPath(topic: Topic, role: RoleId, locked: boolean) {
  return locked ? lessonPreviewPath(topic) + '&role=' + role : lessonPath(topic) + '?role=' + role
}

export const chapterOutcomes: Record<string, string> = {
  foundations: 'Describe what one stored row represents and choose types that preserve its meaning.',
  retrieval: 'Publish a predictable result shape and retrieve a reproducible page of records.',
  filtering: 'Translate a policy into predicates and test boundaries, missing values and text matches.',
  aggregation: 'Define the population, grain and denominator of a metric before publishing it.',
  relationships: 'Trace keys across tables and account for every row that disappears or multiplies.',
  structure: 'Encode a business rule in the schema and evolve it with existing data in place.',
  modification: 'Predict the affected records and make writes safe to verify or replay.',
  advanced: 'Decompose a multi-stage question and preserve the detail that its consumer needs.',
  postgresql: 'Choose between typed columns and document attributes, then query their values precisely.',
  reliability: 'Use observed plans and transaction boundaries to reason about cost and correctness.',
}

interface Stage { title: string; outcome: string; lessons: string[] }
interface Path { goal: string; stages: Stage[]; workshop: string }
export const paths: Record<RoleId, Path> = {
  developer: {
    goal: 'Build a stock reservation endpoint whose caller can distinguish a successful write, a rejected request and a replay.',
    stages: [
      { title: 'Define the API response', outcome: 'Describe what each row means, which fields can be missing and how paging behaves on ties.', lessons: ['relational-tables', 'postgresql-syntax', 'select-columns', 'ordering-pagination', 'null'] },
      { title: 'Encode the write contract', outcome: 'Use database rules and the affected row to decide which response to return.', lessons: ['keys', 'constraints', 'insert-returning', 'update', 'delete'] },
      { title: 'Handle retries and cost', outcome: 'Choose a conflict key, place the commit boundary, and inspect the query plan for a lookup.', lessons: ['upsert', 'transactions', 'indexes-explain'] },
    ],
    workshop: 'Reserve stock when a request is retried',
  },
  architect: {
    goal: 'Design an invoice model that records what the buyer agreed to pay and still supports changes to the catalog.',
    stages: [
      { title: 'Model independent facts', outcome: 'Define the grain, identity and type of each fact before drawing relationships.', lessons: ['relational-tables', 'create-table', 'keys', 'constraints'] },
      { title: 'Test relationship cardinality', outcome: 'Predict which matches can multiply a fact or remove it from a report.', lessons: ['inner-join', 'outer-joins', 'multiple-self-joins', 'group-by'] },
      { title: 'Evolve the model', outcome: 'Separate a historical observation from a current attribute, protect consumers during a migration and choose a representation.', lessons: ['alter-table', 'ctes', 'jsonb', 'indexes-explain'] },
    ],
    workshop: 'Model invoice history with keys and views',
  },
  analyst: {
    goal: 'Publish a daily order metric whose population, reporting time zone and treatment of silent days can be reconciled.',
    stages: [
      { title: 'Define the reporting population', outcome: 'Identify the observation, boundaries, missing values and identities behind a count.', lessons: ['relational-tables', 'select-columns', 'aliases-distinct', 'where', 'logic-ranges', 'null'] },
      { title: 'Build a defensible metric', outcome: 'Choose a denominator and retain entities with no activity when the question requires them.', lessons: ['aggregates', 'group-by', 'having', 'case-aggregation', 'inner-join', 'outer-joins'] },
      { title: 'Explain a trend', outcome: 'Reconcile detail to a daily result, then choose the right window and treatment of ties.', lessons: ['subqueries', 'ctes', 'windows'] },
    ],
    workshop: 'Report local business days, including zero days',
  },
  engineer: {
    goal: 'Load a price feed that can arrive twice or out of order and prove that each product retains its latest revision.',
    stages: [
      { title: 'Establish a source contract', outcome: 'Pin the source grain, typed key, null policy and extraction boundaries.', lessons: ['create-table', 'select-columns', 'where', 'logic-ranges', 'null', 'keys'] },
      { title: 'Reconcile a batch', outcome: 'Detect unmatched IDs, duplicate keys and competing revisions before publishing rows.', lessons: ['group-by', 'having', 'outer-joins', 'ctes', 'windows'] },
      { title: 'Publish and replay', outcome: 'Maintain a target key, apply accepted updates, and retry within an explicit transaction boundary.', lessons: ['constraints', 'alter-table', 'insert-returning', 'upsert', 'transactions'] },
    ],
    workshop: 'Load an out-of-order price feed',
  },
}
