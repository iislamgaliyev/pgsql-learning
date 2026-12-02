import { expect, test } from 'vitest'
import { curriculum, topicById } from '../src/content/curriculum'
import { datasets } from '../src/content/datasets'
import { localHomeworkPath, practiceByLesson } from '../src/content/extra-practice'
import { difficulties, problemIds, problems, problemUrl } from '../src/content/leetcode'
import { emptyProgress, parseProgress, setProblemSolved } from '../src/progress'

test('every lesson has homework and every problem is assigned and linked to its official page', () => {
  expect(Object.keys(practiceByLesson).sort()).toEqual(curriculum.map(topic => topic.id).sort())
  for (const [topicId, material] of Object.entries(practiceByLesson)) {
    expect(material.homework.trim(), topicId).not.toBe('')
    if (material.local) {
      const { dataset, title, starter } = material.local
      expect(datasets[dataset], topicId).toBeDefined()
      expect(title.trim()).not.toBe('')
      expect(starter.trim()).not.toBe('')
      const url = new URL(localHomeworkPath(topicId, material.local), 'http://localhost')
      expect(url.pathname).toBe('/playground')
      expect(Object.fromEntries(url.searchParams)).toEqual({ dataset, homework: topicId })
    }
    expect(material.problems.length, topicId).toBeGreaterThan(0)
    expect(new Set(material.problems.map(item => item.id)).size).toBe(material.problems.length)
    for (const { id, focus } of material.problems) {
      expect(problems[id].title.trim()).not.toBe('')
      expect(problemUrl(id)).toMatch(/^https:\/\/leetcode\.com\/problems\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/)
      expect(focus.trim(), topicId).not.toBe('')
    }
  }
})

test('the full Database snapshot has distinct URLs, valid primary lessons, and complete difficulty and access metadata', () => {
  expect(problemIds).toHaveLength(323)
  expect(new Set(problemIds.map(id => problems[id].slug)).size).toBe(problemIds.length)
  expect(difficulties.map(level => problemIds.filter(id => problems[id].difficulty === level).length)).toEqual([113, 144, 66])
  expect(problemIds.filter(id => problems[id].premium)).toHaveLength(218)
  for (const id of problemIds) {
    expect(topicById.has(problems[id].topicId), problems[id].title).toBe(true)
    expect(problemUrl(id)).toMatch(/^https:\/\/leetcode\.com\/problems\/[a-z0-9]+(?:-[a-z0-9]+)*\/$/)
  }
})

test('old backups gain an empty solved list and malformed LeetCode records are rejected', () => {
  const base = emptyProgress()
  const { solvedLeetCode, ...legacy } = base
  expect(parseProgress(JSON.stringify(legacy))).toEqual(base)
  for (const invalid of [null, 175, ['175'], [175.5], [999999]]) {
    expect(() => parseProgress(JSON.stringify({ ...base, solvedLeetCode: invalid }))).toThrow(/LeetCode problem ID/)
  }
  expect(parseProgress(JSON.stringify({ ...base, solvedLeetCode: [175, 175, 178] })).solvedLeetCode).toEqual([175, 178])
})

test('marking and unmarking are idempotent and independent of lesson completion', () => {
  const base = emptyProgress()
  const solved = setProblemSolved(base, 178, true)
  expect(setProblemSolved(solved, 178, true)).toBe(solved)
  expect(parseProgress(JSON.stringify(solved))).toEqual(solved)
  expect(solved.completed).toEqual([])
  expect(solved.started).toEqual([])
  expect(solved.lastActivity).toBeTruthy()
  const cleared = setProblemSolved(solved, 178, false)
  expect(cleared.solvedLeetCode).toEqual([])
  expect(setProblemSolved(cleared, 178, false)).toBe(cleared)
})
