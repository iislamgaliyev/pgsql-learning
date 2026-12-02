export type DatasetId = 'shop' | 'people' | 'school' | 'library' | 'northwind'
export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced'
export interface Topic {
  id: string
  slug: string
  chapter: string
  title: string
  description: string
  objectives: string[]
  minutes: number
  difficulty: Difficulty
  prerequisites: string[]
}
export interface Question {
  prompt: string
  sql?: string
  options: string[]
  correct: number[]
  explanation: string
}
export interface QueryCheck {
  sql: string
  label: string
}
export type ExerciseRule =
  | { kind: 'rows'; ordered?: boolean; matchNames?: boolean }
  | { kind: 'state'; checks: QueryCheck[] }
export interface Exercise {
  id: string
  title: string
  scenario: string
  task: string
  starter: string
  solution: string
  explanation: string
  hints: [string, string]
  variant?: boolean | string
  rule: ExerciseRule
}
export interface ResultTable {
  columns: string[]
  rows: (string | number | boolean | null)[][]
}
export interface ModelCase {
  label: string
  sql: string
  result: ResultTable | { sqlstate: string; reason: string }
  explanation: string
}
export interface TeachingGuide {
  opening: string
  model: {
    title: string
    instruction: string
    cases: ModelCase[]
    sequence?: boolean
    parameter?: { label: string; initial: string; alternatives: { value: string; cases: ModelCase[] }[] }
  }
  check: { question: string; options: [answer: string, feedback: string][]; correct: number }
  figure?: { image: 'categories' | 'price-plan'; alt: string; caption: string; width: number; height: number }
  sections: [heading: string, ...paragraphs: string[]][]
  prediction: ResultTable & {
    question: string
    sql: string
    explanation: string
  }
}
export interface Lesson {
  topicId: string
  dataset: DatasetId
  guide: TeachingGuide
  concept: {
    definition: string
    terms: [term: string, meaning: string][]
    rule: string
    sql: string
    explanation: string
  }
  application: string
  syntax: string
  mistake: string
  example: { sql: string; explanation: string }
  exercises: Exercise[]
  quiz: Question[]
  reference: string
}
