import { useI18n } from '../i18n/LocaleProvider'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { BookOpen, Check, Clock3, Eye, FlaskConical, Map, Sparkles } from 'lucide-react'
import { chapters, curriculum, lessonPath, topicById, topicBySlug } from '../content/curriculum'
import { paths, readRole, roleLessonPath, roles } from '../content/professional'
import { datasets } from '../content/datasets'
import { loadLesson } from '../content/lessons'
import type { Exercise, Lesson, Topic } from '../content/types'
import type { Grade } from '../db/grade'
import type { Database } from '../db/contracts'
import { applyCompletion, lessonStatus, nextTopic, passMark } from '../progress'
import { useProgress } from '../progress-context'
import { ProgressBar } from '../ui/ProgressBar'
import { LessonConcept, LessonWhy, LessonPitfalls, WorkedCase } from '../ui/LessonGuide'
import { LessonOutline, LessonSection, NorthwindBrief } from '../ui/LessonSections'
import { NorthwindTryIt } from '../ui/NorthwindTryIt'
import { northwindLessons } from '../content/northwind-lessons'
import { problems } from '../content/leetcode'
import { practiceByLesson } from '../content/extra-practice'
import { LeetCodePractice } from '../ui/ExtraPractice'
import { LessonQuiz } from '../ui/LessonQuiz'
import { LearningOutcomes, PrerequisiteList, TopicPreview } from '../ui/TopicPreview'

const SqlLab = lazy(() => import('../ui/SqlLab').then(module => ({ default: module.SqlLab })))

export default function LessonPage() {
  const { t } = useI18n()
  const { slug } = useParams()
  const [parameters] = useSearchParams()
  const preview = parameters.get('preview') === '1'
  const topic = slug ? topicBySlug.get(slug) : undefined
  const { progress } = useProgress()
  if (!topic) return <main id="main" className="page"><h1>{t("Lesson not found")}</h1><Link to="/map">{t("Return to the map")}</Link></main>
  if (!preview && lessonStatus(topic, progress) === 'Locked') return <main id="main" className="page reading-width">
    <Link className="back-link" to={'/map?topic=' + topic.id}><Map size={16} /> {" "}{t("Learning map")}</Link>
    <TopicPreview topic={topic} heading="h1" />
  </main>
  return <LoadedLesson key={topic.id} topic={topic} preview={preview} />
}

function LoadedLesson({ topic, preview }: { topic: Topic; preview: boolean }) {
  const { t } = useI18n()
  const [lesson, setLesson] = useState<Lesson>()
  const [error, setError] = useState(false)
  const { update } = useProgress()

  useEffect(() => {
    let mounted = true
    void loadLesson(topic.id, topic.chapter).then(content => {
      if (mounted) setLesson(content)
    }).catch(() => { if (mounted) setError(true) })
    return () => { mounted = false }
  }, [topic])

  useEffect(() => {
    if (!lesson || preview) return
    update(progress => lessonStatus(topic, progress) === 'Locked' ? progress : {
      ...progress, started: progress.started.includes(topic.id) ? progress.started : [...progress.started, topic.id],
      lastLesson: topic.id, lastActivity: new Date().toISOString(),
    })
  }, [lesson, preview, topic, update])

  if (error) return <main id="main" className="page"><p role="alert">{t("Could not load this lesson. Refresh to retry.")}</p><Link to="/map">{t("Learning map")}</Link></main>
  if (!lesson) return <main id="main" className="page" role="status">{t("Loading lesson…")}</main>
  return <LessonContent topic={topic} lesson={lesson} preview={preview} />
}

function LessonContent({ topic, lesson, preview }: { topic: Topic; lesson: Lesson; preview: boolean }) {
  const { t } = useI18n()
  const { progress } = useProgress()
  const [params] = useSearchParams()
  const role = params.has('role') ? readRole(params.get('role')) : null
  const roleQuery = role ? '?role=' + role : ''
  const readings = role ? paths[role].stages.flatMap(stage => stage.lessons) : []
  const readingIndex = readings.indexOf(topic.id)
  const nextReading = readingIndex >= 0 ? topicById.get(readings[readingIndex + 1]) : undefined
  const material = practiceByLesson[topic.id]
  const practiceChapter = topicById.get(problems[material.problems[0].id].topicId)!.chapter
  const chapter = chapters.find(item => item.id === topic.chapter)
  const passed = lesson.exercises.filter(exercise => progress.passedExercises.includes(exercise.id)).length
  const quizPassed = (progress.quizzes[topic.id]?.best ?? 0) >= passMark
  const status = lessonStatus(topic, progress)
  const completed = status === 'Completed'
  const next = nextTopic(progress)
  const unlocked = completed ? curriculum.filter(item => item.prerequisites.includes(topic.id) && lessonStatus(item, progress) === 'Available') : []
  const completion = Math.round(100 * (passed + Number(quizPassed)) / (lesson.exercises.length + 1))
  const [activeExercise, setActiveExercise] = useState(0)
  const [challengeMode, setChallengeMode] = useState<'sql' | 'quiz' | 'leetcode'>('sql')
  const mode = preview ? 'leetcode' : challengeMode
  return <main id="main" className="page lesson-page">
    <div className="breadcrumb">{role ? <Link to={'/paths/' + role}>{t('{role} path', { role: t(roles[role]) })}</Link> : <Link to={'/map?topic=' + topic.id}>{t("Learning map")}</Link>}<span>/</span><span>{chapter?.title && t(chapter.title)}</span></div>
    <div className="lesson-layout">
      <header className="lesson-hero">
        <h1>{t(topic.title)}</h1>
        <div className="meta-row"><span><Clock3 size={16} /> {topic.minutes} {" "}{t("min")}</span><span><BookOpen size={16} /> {t(topic.difficulty)}</span>{completed && <span className="success-text"><Check size={16} /> {" "}{t("Completed")}</span>}</div>
        <LearningOutcomes topic={topic} heading="h2" />
      </header>
      <LessonOutline preview={preview}>
        {!preview && <div className="lesson-meter"><ProgressBar value={completion} label={t("Lesson requirements")} /><span>{passed}/{lesson.exercises.length} {" "}{t("exercises ·")}{" "} {t(quizPassed ? 'Quiz passed' : 'Quiz pending')}</span></div>}
      </LessonOutline>
      <article className="lesson-content">
        {preview && <section className="lesson-preview-notice" aria-labelledby="lesson-preview-heading">
          <Eye size={21} aria-hidden="true" />
          <div>
            <h2 id="lesson-preview-heading">{t("Lesson preview")}</h2>
            <p>{t("Read ahead and run the Northwind examples in a scratch database.")}</p>
            {status === 'Locked'
              ? <><p>{t("Complete these prerequisites to unlock graded practice and the quiz.")}</p>
                <div className="prerequisites"><PrerequisiteList topic={topic} /></div></>
              : <Link className="button small primary" to={lessonPath(topic) + roleQuery}>
                {t(status === 'Completed' ? 'Review lesson' : status === 'In progress' ? 'Resume lesson' : 'Start lesson')}
              </Link>}
          </div>
        </section>}
        <LessonSection id="concept"><LessonConcept lesson={lesson} /></LessonSection>
        <LessonSection id="why"><LessonWhy lesson={lesson} /></LessonSection>
        <LessonSection id="use-case">
          <NorthwindBrief topicId={topic.id} />
          <WorkedCase lesson={lesson} />
        </LessonSection>
        <LessonSection id="try-it"><NorthwindTryIt topicId={topic.id} /></LessonSection>
        <LessonSection id="pitfalls"><LessonPitfalls lesson={lesson} probe={northwindLessons[topic.id].probe} /></LessonSection>
        <LessonSection id="challenge">
          <div className="challenge-selector" role="group" aria-label={t("Choose a challenge")}>
            <button disabled={preview} aria-pressed={mode === 'sql'} onClick={() => setChallengeMode('sql')}>{t("SQL exercises")}{" "} <small>{lesson.exercises.length}</small></button>
            <button disabled={preview} aria-pressed={mode === 'quiz'} onClick={() => setChallengeMode('quiz')}>{t("Quiz")}{" "} <small>{lesson.quiz.length} {" "}{t("questions")}</small></button>
            <button aria-pressed={mode === 'leetcode'} onClick={() => setChallengeMode('leetcode')}>LeetCode <small>{t("Optional")}</small></button>
          </div>
          {preview && <p className="muted">{t(status === 'Locked' ? 'SQL exercises and the quiz unlock after the prerequisites. You can try the LeetCode practice now.' : 'Open the graded lesson to save exercise and quiz results.')}</p>}
          {!preview && <>
            <div hidden={mode !== 'sql'}>
              <div className="segmented exercise-selector" role="group" aria-label={t("Choose an exercise")}>{lesson.exercises.map((exercise, index) =>
                <button key={exercise.id} type="button" aria-pressed={activeExercise === index} onClick={() => setActiveExercise(index)}>
                  {progress.passedExercises.includes(exercise.id) ? <Check size={14} /> : <FlaskConical size={14} />} {" "}{t("Exercise")}{" "} {index + 1}
                </button>)}</div>
              <Practice key={lesson.exercises[activeExercise].id} topic={topic} lesson={lesson} exercise={lesson.exercises[activeExercise]} />
            </div>
            <div hidden={mode !== 'quiz'}><LessonQuiz lesson={lesson} topic={topic} /></div>
          </>}
          <section className="lesson-extra" aria-label={t("LeetCode practice")} hidden={mode !== 'leetcode'}>
            <p className="muted">{t("Solve a problem on LeetCode, then mark it solved here to track your practice.")}</p>
            <LeetCodePractice topicId={topic.id} material={material} />
            <Link className="source-link" to={'/practice?chapter=' + practiceChapter}>{t("Browse practice by lesson")}</Link>
          </section>
          {preview ? <div className="lesson-preview-end">
            <Link className="button small" to={'/map?topic=' + topic.id}><Map size={16} /> {" "}{t("Return to map")}</Link>
          </div> : <section className={'completion-card ' + (completed ? 'is-complete' : '')} aria-live="polite">
            <Sparkles size={22} />
            <div><h3>{t(completed ? 'Lesson completed' : 'Finish this lesson')}</h3>
              <p>{completed ? (unlocked.length ? t('New lessons unlocked: {lessons}.', { lessons: unlocked.map(item => t(item.title)).join(', ') }) : t('Your progress has been saved.')) :
                t('Pass every exercise and score at least {score}% on the quiz.', { score: passMark })}</p>
              <div className="actions">
                <Link className="button small" to={'/map?topic=' + topic.id}><Map size={16} /> {" "}{t("Return to map")}</Link>
                {completed && next && <Link className="button primary small" to={lessonPath(next) + roleQuery}>{t("Continue learning")}</Link>}
                {!completed && <Link className="text-button" to="/guide">{t("How lesson grading works")}</Link>}
              </div>
            </div>
          </section>}
        </LessonSection>
        <a className="source-link" href={'https://www.postgresql.org/docs/current/' + lesson.reference} target="_blank" rel="noreferrer">{t("PostgreSQL documentation")}</a>
        {role && readingIndex >= 0 && <div className="path-next">
          <span>{t('{role} path', { role: t(roles[role]) })}</span>
          {nextReading ? <Link to={roleLessonPath(nextReading, role, lessonStatus(nextReading, progress) === 'Locked')}>{t("Next reading ·")} {t(nextReading.title)}</Link>
            : <Link to={'/workshop/' + role}>{t("Open workshop ·")} {t(paths[role].workshop)}</Link>}
        </div>}
      </article>
    </div>
  </main>
}

function Practice({ topic, lesson, exercise }: { topic: Topic; lesson: Lesson; exercise: Exercise }) {
  const { t } = useI18n()
  const { progress, update } = useProgress()
  const [hint, setHint] = useState(0)
  const [solution, setSolution] = useState(false)
  const [grade, setGrade] = useState<Grade>()
  const [checking, setChecking] = useState(false)
  const attempt = useRef<{ db: Database | null } | null>(null)
  const sql = progress.drafts[exercise.id] ?? exercise.starter

  function stop() {
    const current = attempt.current
    attempt.current = null
    void current?.db?.close()
  }
  useEffect(() => stop, [])

  async function check() {
    if (attempt.current) return
    const current: { db: Database | null } = { db: null }
    attempt.current = current
    setChecking(true)
    setGrade(undefined)
    try {
      const [{ gradeExercise }, { WorkerDatabase }] = await Promise.all([import('../db/grade'), import('../db/worker-db')])
      const outcome = await gradeExercise(async fixture => {
        if (attempt.current !== current) throw new Error('Check cancelled.')
        const db = new WorkerDatabase(fixture)
        current.db = db
        try { await db.ready(); return db } catch (error) { await db.close(); throw error }
      }, datasets[lesson.dataset], exercise, sql)
      if (attempt.current !== current) return
      setGrade(outcome)
      if (outcome.passed) update(value => {
        if (lessonStatus(topic, value) === 'Locked') return value
        return applyCompletion({ ...value, lastActivity: new Date().toISOString(),
          passedExercises: value.passedExercises.includes(exercise.id) ? value.passedExercises : [...value.passedExercises, exercise.id],
        }, lesson)
      })
    } catch (error) {
      if (attempt.current === current) setGrade({
        passed: false, message: error instanceof Error ? error.message : 'Grading could not start. Try again.',
      })
    } finally {
      if (attempt.current === current) {
        attempt.current = null
        setChecking(false)
      }
    }
  }

  return <div className="practice-card">
    <div className="exercise-copy">
      <h3>{t(exercise.title)}</h3><p>{t(exercise.scenario)}</p><p><strong>{t(exercise.task)}</strong></p>
      <p className="muted">{t(datasets[lesson.dataset].description)}</p>
    </div>
    <Suspense fallback={<p role="status">{t("Loading practice editor…")}</p>}>
      <SqlLab title={exercise.title} dataset={datasets[lesson.dataset]} starter={exercise.starter} draft={sql}
        onChange={value => update(previous => ({ ...previous, drafts: { ...previous.drafts, [exercise.id]: value } }))} />
    </Suspense>
    <div className="exercise-actions">
      <button className="button primary" disabled={checking} onClick={() => void check()}><Check size={17} /> {t(checking ? 'Checking answer…' : 'Check Answer')}</button>
      {checking && <button className="button" onClick={() => { stop(); setChecking(false) }}>{t("Cancel check")}</button>}
      <button className="button quiet" disabled={hint >= 2} onClick={() => setHint(hint + 1)}>{t("Show hint")}{" "} {Math.min(hint + 1, 2)}</button>
      <button className="button quiet" onClick={() => setSolution(!solution)} aria-expanded={solution}>{t(solution ? 'Hide solution' : 'Show solution')}</button>
      {!checking && progress.passedExercises.includes(exercise.id) && <span className="success-text"><Check size={16} /> {" "}{t("Passed")}</span>}
    </div>
    <div role="status" className={grade ? 'grade ' + (grade.passed ? 'grade-pass' : 'grade-miss') : 'sr-only'}>
      {t(grade?.message ?? (checking ? 'Checking SQL against the fixtures.' : ''))}
    </div>
    {hint > 0 && <ol className="hint-list">{exercise.hints.slice(0, hint).map(item => <li key={item}>{t(item)}</li>)}</ol>}
    {solution && <div className="solution"><pre className="syntax"><code>{exercise.solution}</code></pre><p>{t(exercise.explanation)}</p></div>}
  </div>
}
