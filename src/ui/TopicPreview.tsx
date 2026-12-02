import { useI18n } from '../i18n/LocaleProvider'
import { useId } from 'react'
import { BookOpen, Check, ChevronRight, Clock3, Eye, Lock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { chapters, curriculum, lessonPath, lessonPreviewPath, topicById } from '../content/curriculum'
import type { Topic } from '../content/types'
import { lessonStatus, type LessonStatus } from '../progress'
import { useProgress } from '../progress-context'

export function Status({ status }: { status: LessonStatus }) {
  const { t } = useI18n()
  const Icon = status === 'Locked' ? Lock : status === 'Completed' ? Check : BookOpen
  return <span className={'status status-' + status.toLowerCase().replace(' ', '-')}><Icon size={13} />{t(status)}</span>
}

export function LearningOutcomes({ topic, heading: Heading }: { topic: Topic; heading: 'h2' | 'h3' }) {
  const { t } = useI18n()
  const headingId = useId()
  return <section className="learning-outcomes" aria-labelledby={headingId}>
    <Heading id={headingId}>{t("What you’ll learn")}</Heading>
    <ul className="objectives">{topic.objectives.map(item => <li key={item}>{t(item)}</li>)}</ul>
  </section>
}

export function TopicPreview({ topic, onSelect, heading: Heading = 'h2' }: { topic: Topic; onSelect?(id: string): void; heading?: 'h1' | 'h2' }) {
  const { t } = useI18n()
  const { progress } = useProgress()
  const status = lessonStatus(topic, progress)
  const chapter = chapters.find(item => item.id === topic.chapter)
  const nextTopics = onSelect ? curriculum.filter(item => item.prerequisites.includes(topic.id)) : []
  return <section className="topic-preview" aria-label={t('Preview of {topic}', { topic: t(topic.title) })}>
    <div className="preview-top"><span className="overline">{chapter?.title && t(chapter.title)}</span><Status status={status} /></div>
    <Heading>{t(topic.title)}</Heading>
    <p>{t(topic.description)}</p>
    <div className="meta-row"><span><Clock3 size={15} /> {topic.minutes} {" "}{t("min")}</span><span>{t(topic.difficulty)}</span></div>
    <LearningOutcomes topic={topic} heading="h3" />
    {!!topic.prerequisites.length && <div className="prerequisites">
      <h3>{t("Prerequisites")}</h3>
      {status === 'Locked' && <p>{t("Complete the required lessons to unlock this topic.")}</p>}
      <PrerequisiteList topic={topic} onSelect={onSelect} />
    </div>}
    {!!nextTopics.length && <div className="prerequisites">
      <h3>{t("Leads to")}</h3>
      <ul>{nextTopics.map(next => <li key={next.id}>
        <ChevronRight size={14} aria-hidden="true" />
        <button className="text-button" type="button" onClick={() => onSelect?.(next.id)}>{t(next.title)}</button>
      </li>)}</ul>
    </div>}
    {status === 'Locked'
      ? <Link className="button" to={lessonPreviewPath(topic)}><Eye size={17} aria-hidden="true" /> {" "}{t("Preview anyway")}</Link>
      : <Link className="button primary" to={lessonPath(topic)}>
        {t(status === 'Completed' ? 'Review lesson' : status === 'In progress' ? 'Resume lesson' : 'Start lesson')}
      </Link>}
  </section>
}

export function PrerequisiteList({ topic, onSelect }: { topic: Topic; onSelect?(id: string): void }) {
  const { t } = useI18n()
  const { progress } = useProgress()
  return <ul>{topic.prerequisites.map(id => {
    const prerequisite = topicById.get(id)!
    const done = lessonStatus(prerequisite, progress) === 'Completed'
    return <li key={id}>{done ? <Check size={14} /> : <Lock size={14} />}
      {onSelect ? <button className="text-button" onClick={() => onSelect(id)}>{t(prerequisite.title)}</button> :
        <Link to={'/map?topic=' + id}>{t(prerequisite.title)}</Link>}
      <span className="sr-only">{t(done ? 'Completed' : 'Incomplete')}</span>
    </li>
  })}</ul>
}
