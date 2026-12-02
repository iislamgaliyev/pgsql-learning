import { expect, test } from 'vitest'
import { chapters, curriculum, topicById } from '../src/content/curriculum'
import { decisions } from '../src/content/decisions'
import { chapterOutcomes, paths, readRole, roleIds } from '../src/content/professional'
import { workshops } from '../src/content/workshops'

test('every module and lesson teaches an identifiable decision for each profession', () => {
  expect(Object.keys(chapterOutcomes).sort()).toEqual(chapters.map(c => c.id).sort())
  expect(Object.keys(decisions).sort()).toEqual(curriculum.map(t => t.id).sort())
  for (const note of Object.values(decisions)) {
    expect(note.question.trim()).toMatch(/\?$/)
    expect(note.explanation.trim()).not.toBe('')
    expect(Object.keys(note.perspectives).sort()).toEqual([...roleIds].sort())
    expect(new Set(Object.values(note.perspectives)).size).toBe(roleIds.length)
  }
})

test('professional paths lead through existing topics to distinct hands-on workshops', () => {
  expect(readRole('__proto__')).toBe('developer')
  expect(readRole('analyst')).toBe('analyst')
  for (const role of roleIds) {
    const ids = paths[role].stages.flatMap(stage => stage.lessons)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every(id => topicById.has(id))).toBe(true)
    expect(workshops[role].investigations).toHaveLength(2)
  }
})
