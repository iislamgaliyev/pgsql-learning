import { useI18n } from '../i18n/LocaleProvider'
import { BookOpen, ChevronDown, Code2, Search, Terminal } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { chapters, curriculum, lessonPath, lessonPreviewPath } from '../content/curriculum'
import { practiceByLesson, type ProblemUse } from '../content/extra-practice'
import { difficulties, problemIds, problems, type ProblemId } from '../content/leetcode'
import type { Topic } from '../content/types'
import { lessonStatus } from '../progress'
import { useProgress } from '../progress-context'
import { LocalHomework, ProblemRow } from '../ui/ExtraPractice'
import { ProgressBar } from '../ui/ProgressBar'

const byLesson = new Map<string, ProblemId[]>()
for (const id of problemIds) {
  const topicId = problems[id].topicId
  const list = byLesson.get(topicId) ?? []
  list.push(id)
  byLesson.set(topicId, list)
}
for (const ids of byLesson.values()) {
  ids.sort((a, b) => difficulties.indexOf(problems[a].difficulty) - difficulties.indexOf(problems[b].difficulty) || a - b)
}

// Preserve bookmarks to the previous library's warm-up, focused and stretch collections.
const recommendations = new Map<ProblemUse, Set<ProblemId>>()
for (const material of Object.values(practiceByLesson)) {
  for (const { id, use } of material.problems) {
    const ids = recommendations.get(use) ?? new Set()
    ids.add(id)
    recommendations.set(use, ids)
  }
}

function LessonGroup({ topic, ids, total, completed, path, initialOpen }: {
  topic: Topic; ids: ProblemId[]; total: number; completed: number; path: string; initialOpen: boolean
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(initialOpen)
  const material = practiceByLesson[topic.id]
  return <details className="catalog-lesson" open={open} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary><ChevronDown size={16} className="disclosure" aria-hidden="true" /><h3>{t(topic.title)}</h3>
      <span>{completed} / {total} {" "}{t("solved")}</span></summary>
    {open && <div className="catalog-lesson-body">
      <Link className="catalog-lesson-link" to={path} aria-label={t('Open lesson on {topic}', { topic: t(topic.title) })}>
        <BookOpen size={14} /> {t('Open lesson')}
      </Link>
      <ul className="problem-list">{ids.map(id => <ProblemRow key={id} id={id} />)}</ul>
      <details className="practice-homework"><summary>{t("Homework prompt")}</summary><p>{t(material.homework)}</p></details>
    </div>}
  </details>
}

export default function PracticeLibrary() {
  const { t, locale } = useI18n()
  const { progress } = useProgress()
  const [params, setParams] = useSearchParams()
  const chapterId = params.get('chapter') ?? ''
  const query = params.get('q') ?? ''
  const needle = query.trim().toLocaleLowerCase(locale)
  const difficulty = params.get('difficulty') ?? ''
  const status = params.get('status') ?? ''
  const access = params.get('access') ?? ''
  const activity = params.get('activity') ?? ''
  const homework = params.get('view') === 'homework' || activity === 'Playground'
  const filtered = Boolean(chapterId || needle || (!homework && (difficulty || status || access || activity)))
  const collection = recommendations.get(activity as ProblemUse)
  const solved = new Set(progress.solvedLeetCode)
  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: key === 'q' })
  }
  const groups = chapters.filter(chapter => !chapterId || chapter.id === chapterId).map(chapter => {
    const lessons = curriculum.filter(topic => chapter.id === topic.chapter).flatMap(topic => {
      const material = practiceByLesson[topic.id]
      const topicMatches = [chapter.title, topic.title, t(chapter.title), t(topic.title)].join(' ').toLocaleLowerCase(locale).includes(needle)
      const all = byLesson.get(topic.id) ?? []
      if (homework) return material.local && (topicMatches || [material.local.title, t(material.local.title)].join(' ').toLocaleLowerCase(locale).includes(needle))
        ? [{ topic, all, ids: [] as ProblemId[] }] : []
      const ids = all.filter(id => {
        const problem = problems[id]
        const matches = topicMatches || ('#' + id + ' ' + problem.title).toLowerCase().includes(needle)
        return matches && (!difficulty || difficulty === problem.difficulty) &&
          (!status || solved.has(id) === (status === 'solved')) &&
          (!access || problem.premium === (access === 'premium')) && (!collection || collection.has(id))
      })
      return ids.length ? [{ topic, all, ids }] : []
    })
    return { chapter, lessons, count: lessons.reduce((sum, item) => sum + item.ids.length, 0) }
  }).filter(group => group.lessons.length)
  const lessonCount = groups.reduce((sum, group) => sum + group.lessons.length, 0)
  const count = groups.reduce((sum, group) => sum + group.count, 0)
  const chapterOptions = chapters.filter(chapter => chapter.id === chapterId || curriculum.some(topic =>
    topic.chapter === chapter.id && (homework ? practiceByLesson[topic.id].local : byLesson.has(topic.id))))
  return <main id="main" className="page practice-library">
    <div className="practice-views" aria-label={t("Practice collections")}>
      <Link to="/practice" aria-current={!homework ? 'page' : undefined}><Code2 size={16} /> LeetCode SQL</Link>
      <Link to="/practice?view=homework" aria-current={homework ? 'page' : undefined}><Terminal size={16} /> {" "}{t("Playground homework")}</Link>
    </div>
    <header className="catalog-intro"><div>
      <h1>{t(homework ? 'Playground homework' : 'LeetCode SQL practice')}</h1>
      <p className="lede">{t(homework ? 'Work through a lesson assignment on its own PostgreSQL dataset.' :
        'Choose a problem by lesson. After LeetCode accepts your SQL, mark it solved here to record your progress.')}</p>
    </div>
    {!homework && <section className="catalog-progress" aria-label={t("LeetCode progress")}>
      <span className="overline">{t("Problems solved")}</span>
      <div className="tally"><strong>{solved.size}</strong><span> / {problemIds.length}</span></div>
      <ProgressBar value={solved.size} max={problemIds.length} label={t("LeetCode problems solved")} />
    </section>}</header>
    <div className="catalog-filters">
      <label className="field catalog-search">{t("Search practice")}<span><Search size={16} aria-hidden="true" /><input type="search" placeholder={t("Lesson, problem title or number")} value={query} onChange={event => setFilter('q', event.target.value)} /></span></label>
      <label className="field">{t("Chapter")}<select value={chapterId} onChange={event => setFilter('chapter', event.target.value)}>
        <option value="">{t("All chapters")}</option>{chapterOptions.map(chapter => <option key={chapter.id} value={chapter.id}>{t(chapter.title)}</option>)}
      </select></label>
      {!homework && <>
        <label className="field">{t("Difficulty")}<select value={difficulty} onChange={event => setFilter('difficulty', event.target.value)}>
          <option value="">{t("Any difficulty")}</option>{difficulties.map(level => <option key={level} value={level}>{t(level)}</option>)}
        </select></label>
        <label className="field">{t("Access")}<select value={access} onChange={event => setFilter('access', event.target.value)}>
          <option value="">{t("All problems")}</option><option value="free">{t("Free")}</option><option value="premium">{t("Premium")}</option>
        </select></label>
      </>}
    </div>
    <div className="catalog-controls">
      {!homework && <div className="segmented" role="group" aria-label={t("Problem status")}>
        {[['', 'All'], ['unsolved', 'Unsolved'], ['solved', 'Solved']].map(([value, label]) =>
          <button key={label} aria-pressed={status === value} onClick={() => setFilter('status', value)}>{t(label)}</button>)}
      </div>}
      <span role="status">{!homework && <>{t(count === 1 ? '{count} problem' : '{count} problems', { count })} · </>}{t(lessonCount === 1 ? '{count} lesson' : '{count} lessons', { count: lessonCount })}{collection && ' · ' + t(activity)}</span>
      {filtered && <button className="text-button" onClick={() => setParams(homework ? { view: 'homework' } : {})}>{t("Clear filters")}</button>}
    </div>
    {!lessonCount && <div className="panel catalog-empty"><h2>{t(!homework && status === 'solved' && !solved.size ? 'Your solved list is empty' : 'No matches')}</h2>
      <p>{t(!homework && status === 'solved' && !solved.size ? 'Mark a problem solved after you finish it on LeetCode.' : 'Try another search or clear the filters.')}</p></div>}
    {groups.map(({ chapter, lessons, count: chapterCount }) => <section className="practice-chapter" key={chapter.id} aria-labelledby={'chapter-' + chapter.id}>
      <div className="catalog-chapter-heading"><h2 id={'chapter-' + chapter.id}>{t(chapter.title)}</h2>
        <span>{homework ? t(lessons.length === 1 ? '{count} assignment' : '{count} assignments', { count: lessons.length }) : t(chapterCount === 1 ? '{count} problem' : '{count} problems', { count: chapterCount })}</span></div>
      <div className="catalog-branch">{lessons.map(({ topic, ids, all }) => {
        const path = lessonStatus(topic, progress) === 'Locked' ? lessonPreviewPath(topic) : lessonPath(topic)
        const material = practiceByLesson[topic.id]
        if (homework) return <article className="library-lesson" key={topic.id}>
          <header><h3><Link to={path}>{t(topic.title)}</Link></h3></header>
          <LocalHomework topicId={topic.id} material={material} />
        </article>
        return <LessonGroup key={topic.id + params.toString()} topic={topic} ids={ids} total={all.length}
          completed={all.filter(id => solved.has(id)).length} path={path} initialOpen={filtered || topic === groups[0]?.lessons[0]?.topic} />
      })}</div>
    </section>)}
  </main>
}
