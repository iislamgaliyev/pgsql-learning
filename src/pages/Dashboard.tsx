import { useI18n } from '../i18n/LocaleProvider'
import { BookOpen, CheckCheck, FlaskConical, Map } from 'lucide-react'
import { Link } from 'react-router-dom'
import { chapters, curriculum, lessonPath, topicById } from '../content/curriculum'
import { problemIds } from '../content/leetcode'
import { lessonStatus, nextTopic } from '../progress'
import { useProgress } from '../progress-context'
import { ProgressBar } from '../ui/ProgressBar'

export default function Dashboard() {
  const { t } = useI18n()
  const { progress } = useProgress()
  const next = nextTopic(progress)
  const recent = progress.lastLesson ? topicById.get(progress.lastLesson) : undefined
  const scores = Object.values(progress.quizzes)
  const average = scores.length ? Math.round(scores.reduce((total, score) => total + score.best, 0) / scores.length) + '%' : '—'
  const percent = Math.round(100 * progress.completed.length / curriculum.length)
  const currentChapter = chapters.find(chapter => chapter.id === (next ?? recent)?.chapter)
  return <main id="main" className="page">
    <header className="page-intro"><h1>{t("Your progress")}</h1><p className="lede">{t("See where you are and pick up your next lesson.")}</p></header>
    <div className="dashboard-top">
      <section className="panel continue-card">
        <span className="overline">{t(currentChapter?.title ?? 'Course')}</span>
        <h2>{t(next?.title ?? 'Course completed')}</h2>
        <p>{t(next?.description ?? 'You’ve completed every authored lesson.')}</p>
        {recent && <p className="muted">{t("Last studied:")}{" "} <Link to={lessonPath(recent)}>{t(recent.title)}</Link></p>}
        <div className="actions">{next && <Link className="button primary" to={lessonPath(next)}>{t(progress.started.length ? 'Continue Learning' : 'Start Learning')}</Link>}
          <Link className="button" to={next ? '/map?topic=' + next.id : '/map'}><Map size={16} /> {" "}{t("Learning map")}</Link></div>
      </section>
      <section className="panel overall-card">
        <div className="overall-number"><strong>{percent}%</strong><span>{t("course complete")}</span></div>
        <ProgressBar value={percent} label={t("Overall course completion")} />
        <p>{t('{count} of {total} lessons completed', { count: progress.completed.length, total: curriculum.length })}</p>
        <div className="stats">
          <span><BookOpen size={16} /> {curriculum.filter(topic => lessonStatus(topic, progress) === 'Available').length} {" "}{t("available")}</span>
          <span><FlaskConical size={16} /> {progress.passedExercises.length} {" "}{t("exercises passed")}</span>
          <span><CheckCheck size={16} /> {average} {" "}{t("average best quiz score")}</span>
          <Link to="/practice"><CheckCheck size={16} /> {t('{count} of {total} LeetCode problems solved', { count: progress.solvedLeetCode.length, total: problemIds.length })}</Link>
        </div>
      </section>
    </div>
    <section className="chapter-progress"><h2>{t("Progress by chapter")}</h2>
      <div className="chapter-grid">{chapters.map(chapter => {
        const topics = curriculum.filter(topic => topic.chapter === chapter.id)
        const completed = topics.filter(topic => progress.completed.includes(topic.id)).length
        return <article className="panel chapter-progress-card" key={chapter.id}>
          <h3>{t(chapter.title)}</h3><ProgressBar value={Math.round(100 * completed / topics.length)} label={t('{chapter} completion', { chapter: t(chapter.title) })} />
          <p className="muted">{completed}/{topics.length} {" "}{t("complete")}{" "} {completed === topics.length && <span className="success-text">· {t("Chapter mastered")}</span>}</p>
        </article>
      })}</div>
    </section>
  </main>
}
