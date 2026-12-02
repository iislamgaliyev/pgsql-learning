import { useI18n } from '../i18n/LocaleProvider'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, ChevronRight, Database, Flag, GitFork, List, LocateFixed, Route, Search, ShieldCheck, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { chapters, curriculum, lessonPath, topicById } from '../content/curriculum'
import { chapterOutcomes } from '../content/professional'
import type { Topic } from '../content/types'
import { lessonStatus, nextTopic, type LessonStatus, type Progress } from '../progress'
import { useProgress } from '../progress-context'
import { Status, TopicPreview } from '../ui/TopicPreview'
import { ProgressBar } from '../ui/ProgressBar'
import Graph from './Graph'
import { mapEdges } from './map-layout'

const statuses: LessonStatus[] = ['Available', 'In progress', 'Completed', 'Locked']
const firstLesson = curriculum[0]
const firstFork = curriculum.find(topic => mapEdges.filter(edge => edge.source.topic.id === topic.id).length > 1)!
const firstMerge = curriculum.find(topic => topic.prerequisites.length > 1)!

function CourseGuide({ current, progress, onJump }: { current: Topic | undefined; progress: Progress; onJump(id: string): void }) {
  const { t } = useI18n()
  return <aside className="map-guide" aria-label={t("Course guide")}>
    <section className="map-guide-next">
      <span className="map-guide-icon"><BookOpen size={19} aria-hidden="true" /></span>
      <h2>{t(current ? 'Next lesson' : 'Course completed')}</h2>
      {current && <>
        <p className="map-guide-title">{t(current.title)}</p>
        <p>{t(current.description)}</p>
        <Link className="button primary" to={lessonPath(current)}>
          {t(lessonStatus(current, progress) === 'In progress' ? 'Resume lesson' : 'Start lesson')}
        </Link>
      </>}
    </section>
    <section className="map-guide-sections">
      <h2>{t("Jump to section")}</h2>
      {[
        { topic: firstLesson, label: 'Start of course', icon: Flag },
        { topic: firstFork, label: 'Aggregations and joins fork', icon: GitFork },
        { topic: firstMerge, label: 'Advanced querying', icon: BookOpen },
        { topic: topicById.get('jsonb')!, label: 'JSONB', icon: Database },
        { topic: topicById.get('indexes-explain')!, label: 'Performance and reliability', icon: ShieldCheck },
      ].map(({ topic, label, icon: Icon }) =>
        <button type="button" className="map-jump" key={topic.id} onClick={() => onJump(topic.id)}>
          <Icon size={16} aria-hidden="true" /><span>{t(label)}</span><ChevronRight size={15} aria-hidden="true" />
        </button>)}
    </section>
  </aside>
}

function LessonList({ progress, current, search, onSelect }: {
  progress: Progress
  current: Topic | undefined
  search: string
  onSelect(id: string): void
}) {
  const { t, locale } = useI18n()
  const normalized = search.trim().toLocaleLowerCase(locale)
  const groups = chapters.flatMap(chapter => {
    const topics = curriculum.filter(topic => topic.chapter === chapter.id)
    const matches = topics.filter(topic => [topic.title, topic.description, t(topic.title), t(topic.description), t(chapter.title)].join(' ').toLocaleLowerCase(locale).includes(normalized))
    return matches.length ? [{ chapter, topics, matches }] : []
  })
  if (!groups.length) return <p className="map-no-results" role="status">{t("No lessons match your search.")}</p>
  return <div className="curriculum-list">
    {groups.map(({ chapter, topics, matches }) => <section className="list-chapter" key={chapter.id}>
      <header><h2>{t(chapter.title)}</h2><span>{topics.filter(topic => progress.completed.includes(topic.id)).length}/{topics.length} {" "}{t("complete")}</span></header>
      <p className="chapter-outcome">{t(chapterOutcomes[chapter.id])}</p>
      <ul>{matches.map(topic => <li key={topic.id}>
        <button className="topic-row" id={`map-lesson-${topic.id}`} type="button" aria-haspopup="dialog" onClick={() => onSelect(topic.id)}>
          <span><strong>{t(topic.title)}</strong>{current?.id === topic.id && <span className="current-label">{t("Current")}</span>}</span>
          <Status status={lessonStatus(topic, progress)} />
        </button>
      </li>)}</ul>
    </section>)}
  </div>
}

export default function MapPage() {
  const { t } = useI18n()
  const { progress } = useProgress()
  const [parameters, setParameters] = useSearchParams()
  const view = parameters.get('view') === 'list' ? 'list' : 'tree'
  const [search, setSearch] = useState('')
  const [dialogTopic, setDialogTopic] = useState<Topic>()
  const [jump, setJump] = useState<{ id: string; focus: boolean } | null>(() => {
    const linked = topicById.get(parameters.get('topic') ?? '')
    return linked ? { id: linked.id, focus: false } : null
  })
  const dialog = useRef<HTMLDialogElement>(null)
  const current = nextTopic(progress)
  const selected = topicById.get(parameters.get('topic') ?? '')
  const percent = Math.round(100 * progress.completed.length / curriculum.length)

  useEffect(() => {
    if (dialogTopic && dialog.current && !dialog.current.open) dialog.current.showModal()
  }, [dialogTopic])

  useEffect(() => {
    if (!jump) return
    const frame = requestAnimationFrame(() => {
      const element = document.getElementById('map-lesson-' + jump.id)
      if (!element) return
      if (jump.focus) element.focus({ preventScroll: true })
      const smooth = jump.focus && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      element.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'instant' })
    })
    return () => cancelAnimationFrame(frame)
  }, [jump])

  function select(id: string) {
    setParameters(previous => {
      const next = new URLSearchParams(previous)
      next.set('topic', id)
      return next
    }, { replace: true })
  }

  function openTopic(id: string) {
    select(id)
    setDialogTopic(topicById.get(id))
  }

  function jumpTo(id: string, tree = false) {
    dialog.current?.close()
    setSearch('')
    if (tree) {
      setParameters(previous => {
        const next = new URLSearchParams(previous)
        next.delete('view')
        next.set('topic', id)
        return next
      }, { replace: true })
    } else {
      select(id)
    }
    setJump({ id, focus: true })
  }

  function changeView(list: boolean) {
    setParameters(previous => {
      const next = new URLSearchParams(previous)
      if (list) next.set('view', 'list')
      else next.delete('view')
      return next
    }, { replace: true })
  }

  return <main id="main" className="page map-page">
    <header className="map-intro">
      <div>
        <span className="overline map-eyebrow"><Route size={15} aria-hidden="true" /> {" "}{t("PostgreSQL curriculum")}</span>
        <h1>{t("Learning map")}</h1>
        <p className="lede">{t("Follow the prerequisites from SQL foundations to JSONB, query plans, and transactions. Choose a role path for a reading sequence and workshop tailored to your work.")}</p>
      </div>
      <div className="map-count">
        <div><strong>{progress.completed.length} / {curriculum.length}</strong><span>{t("lessons completed")}</span></div>
        <ProgressBar value={percent} label={t("Course progress")} />
      </div>
    </header>
    <div className="map-toolbar">
      <div className="segmented" role="group" aria-label={t("Curriculum view")}>
        <button type="button" aria-pressed={view === 'tree'} onClick={() => changeView(false)}><GitFork size={16} /> {" "}{t("Tree")}</button>
        <button type="button" aria-pressed={view === 'list'} onClick={() => changeView(true)}><List size={16} /> {" "}{t("List")}</button>
      </div>
      <div className="legend" aria-label={t("Lesson states")}>{statuses.map(status => <Status key={status} status={status} />)}</div>
      <Link className="button small" to="/paths/developer"><BookOpen size={16} /> {" "}{t("Study by role")}</Link>
      {current && <button type="button" className="button small map-current-button" onClick={() => jumpTo(current.id)}>
        <LocateFixed size={16} /> {" "}{t("Current lesson")}
      </button>}
    </div>
    <div className="map-layout">
      <div className="map-main-column">
        {view === 'tree'
          ? <Graph progress={progress} selectedId={selected?.id} currentId={current?.id} onSelect={openTopic} />
          : <>
            <label className="search-field"><Search size={18} /><span className="sr-only">{t("Search curriculum")}</span>
              <input type="search" placeholder={t("Search curriculum")} value={search} onChange={event => setSearch(event.target.value)} />
            </label>
            <LessonList progress={progress} current={current} search={search} onSelect={openTopic} />
          </>}
      </div>
      <CourseGuide current={current} progress={progress} onJump={id => jumpTo(id, true)} />
    </div>
    <dialog ref={dialog} className="dialog map-dialog" aria-label={t("Lesson preview")} onClose={() => setDialogTopic(undefined)}>
      <div className="dialog-bar"><button type="button" className="icon-button" aria-label={t("Close preview")} onClick={() => dialog.current?.close()}><X size={20} /></button></div>
      {dialogTopic && <TopicPreview topic={dialogTopic} onSelect={id => jumpTo(id, true)} />}
    </dialog>
  </main>
}
