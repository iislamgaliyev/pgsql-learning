import { useI18n } from '../i18n/LocaleProvider'
import { ArrowRight, BookOpen, ClipboardCheck, Code2, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { lessonPath } from '../content/curriculum'
import { nextTopic, passMark } from '../progress'
import { useProgress } from '../progress-context'

const quizLength = 10
const passingAnswers = Math.ceil(quizLength * passMark / 100)

export default function LearningGuide() {
  const { t } = useI18n()
  const { progress } = useProgress()
  const next = nextTopic(progress)
  const lessonAction = progress.started.length || progress.completed.length ? 'Continue learning' : 'Start the first lesson'

  return <main id="main" className="page learning-guide">
    <div className="guide-intro">
      <header>
        <h1>{t("How to learn and pass lessons")}</h1>
        <p className="lede">{t("Choose an available topic on the learning map. Each lesson takes you from a PostgreSQL concept to a query you can explain and write yourself.")}</p>
        <div className="actions">
          <Link className="button primary" to={next ? lessonPath(next) : '/dashboard'}>
            {t(next ? lessonAction : 'View your course progress')}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link className="button" to="/map">{t("Open learning map")}</Link>
        </div>
      </header>
      <section className="guide-pass-card" aria-labelledby="guide-pass">
        <h2 id="guide-pass"><ClipboardCheck size={20} aria-hidden="true" /> {" "}{t("What counts as a pass?")}</h2>
        <dl>
          <div><dt>{t("Both SQL exercises")}</dt><dd>{t("Pass the two exercises in each lesson.")}</dd></div>
          <div><dt>{t("{count} of {total} quiz questions", { count: passingAnswers, total: quizLength })}</dt><dd>{t("A best score of {score}% or higher.", { score: passMark })}</dd></div>
        </dl>
        <p>{t("Meet both requirements in either order and the lesson completes automatically.")}</p>
      </section>
    </div>

    <section className="guide-chapter" aria-labelledby="guide-study">
      <h2 id="guide-study"><BookOpen size={21} aria-hidden="true" /> {" "}{t("How to study a topic")}</h2>
      <ol className="guide-steps">
        <li><h3>{t("Read for the rule")}</h3><p>{t("Start with “What you’ll learn.” Read “Concept,” predict what the short SQL example does, then open “Explain the SQL.” In “Why,” choose a professional perspective to see where the rule matters.")}</p></li>
        <li><h3>{t("Change one thing")}</h3><p>{t("Read the Northwind brief in “Use case.” In “Try it,” run an example, change one expression, and predict which rows or values will change.")}</p></li>
        <li><h3>{t("Check your reasoning")}</h3><p>{t("Use “Pitfalls” to test your explanation against a common mistake. When you can explain the result in your own words, open “Challenge.”")}</p></li>
      </ol>
    </section>

    <section className="guide-chapter" aria-labelledby="guide-challenge">
      <h2 id="guide-challenge"><Code2 size={21} aria-hidden="true" /> {" "}{t("How to submit the challenge")}</h2>
      <div className="guide-submissions">
        <section><h3>{t("SQL exercises")}</h3>
          <p>{t("Read the task and check the dataset above the editor. Use Schema explorer to inspect the columns and Run Query to see your output.")}</p>
          <p>{t("Select Check Answer to grade your SQL on fresh data. If a check fails, read the feedback or open a hint, revise the query, and check it again.")}</p>
        </section>
        <section><h3>{t("Quiz")}</h3>
          <p>{t("Answer all {count} questions. Choose every correct option where multiple answers are allowed. Use Previous and Next to revisit answers before you submit.", { count: quizLength })}</p>
          <p>{t("After submitting, select Review answers for the explanations. You can retry the quiz. Your best score and passed exercises are kept.")}</p>
        </section>
      </div>
    </section>

    <section className="guide-chapter guide-questions" aria-labelledby="guide-progress">
      <h2 id="guide-progress"><Compass size={21} aria-hidden="true" /> {" "}{t("Unlocks and saved progress")}</h2>
      <details><summary>{t("How do I unlock a topic?")}</summary>
        <p>{t("Select the locked topic on the map to see its prerequisites. Complete each listed lesson to unlock its graded challenge.")}</p>
        <p><strong>{t("Preview anyway")}</strong>{' · '}{t("Read ahead and run the Northwind examples in a scratch database.")}</p>
      </details>
      <details><summary>{t("Does extra practice count toward a pass?")}</summary>
        <p>{t("The Northwind examples and standalone playground are for experimentation. LeetCode is optional homework. After solving a problem on LeetCode, use Mark solved to add it to your separate practice record.")}</p>
      </details>
      <details><summary>{t("How do I pick up where I left off?")}</summary>
        <p>{t("This browser saves graded exercise drafts, passed exercises, and submitted quiz scores. Finish and submit a quiz before leaving the lesson to record the attempt.")}</p>
        <Link to="/dashboard">{t("progress dashboard")}</Link>
        <p>{t("Scratch database changes last only for the session. To move your learning record to another browser, export your progress in Settings and import the file in the other browser.")}</p>
      </details>
    </section>
  </main>
}
