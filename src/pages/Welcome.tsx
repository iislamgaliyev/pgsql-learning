import { useI18n } from '../i18n/LocaleProvider'
import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Braces, CheckCheck, Database, GitFork, Layers3, Lock, Play, Terminal } from 'lucide-react'
import { chapters, curriculum, lessonPath } from '../content/curriculum'
import { datasets } from '../content/datasets'
import { nextTopic } from '../progress'
import { useProgress } from '../progress-context'

const SqlLab = lazy(() => import('../ui/SqlLab').then(module => ({ default: module.SqlLab })))

export default function Welcome() {
  const { t } = useI18n()
  const { progress } = useProgress()
  const [showLab, setShowLab] = useState(false)
  const returning = progress.started.length > 0
  const next = nextTopic(progress)
  return <main id="main" className="page welcome">
    <section className="hero">
      <div className="hero-copy">
        <span className="hero-kicker"><span /> {" "}{t("Interactive PostgreSQL course")}</span>
        <h1>{t("Learn PostgreSQL")}<br /> <em>{t("by writing SQL.")}</em></h1>
        <p className="lede">{t("Go from reading your first table to building a sales report. Run real PostgreSQL in your browser and unlock new lessons as you practice.")}</p>
        <div className="actions">
          <Link className="button primary hero-action" to={returning ? next ? lessonPath(next) : '/dashboard' : '/map'}><Play size={17} />
            {t(returning ? next ? 'Continue Learning' : 'View Your Progress' : 'Start Learning')}
          </Link>
          <Link className="button hero-action" to="/paths/developer"><Layers3 size={17} /> {" "}{t("Study by role")}</Link>
          <Link className="text-button" to="/map?view=list">{t("Explore Curriculum")}</Link>
        </div>
        <p className="local-note"><Database size={15} /> {" "}{t("Runs locally in your browser. No account needed.")}</p>
      </div>
      <div className="hero-map" aria-label={t("Preview of the learning map")}>
        <div className="preview-window-title"><span><GitFork size={15} /> {" "}{t("Curriculum preview")}</span><span>{t('{count} lessons', { count: curriculum.length })}</span></div>
        <div className="preview-grid">
          <div className="preview-node preview-root"><span className="mini-icon"><Database size={19} /></span><div><small>{t("FOUNDATIONS")}</small><strong>{t("Relational tables")}</strong></div><span className="current-dot" /></div>
          <div className="preview-vertical" aria-hidden="true" />
          <div className="preview-node preview-core"><span className="mini-icon"><Terminal size={19} /></span><div><small>{t("RETRIEVING DATA")}</small><strong>{t("Write a SELECT")}</strong></div><Lock size={14} className="mini-lock" /></div>
          <div className="preview-branch" aria-hidden="true" />
          <div className="preview-children">
            <div className="preview-node"><span className="mini-icon"><Layers3 size={17} /></span><div><small>{t("AGGREGATIONS")}</small><strong>{t("Group records")}</strong></div></div>
            <div className="preview-node"><span className="mini-icon"><GitFork size={17} /></span><div><small>{t("RELATIONSHIPS")}</small><strong>{t("Join tables")}</strong></div></div>
          </div>
        </div>
        <div className="preview-footer"><span className="current-dot" /> {" "}{t("First lesson available")}</div>
      </div>
    </section>
    <section className="course-strip" aria-label={t("Course and practice")}>
      <div><BookOpen size={20} /><span><strong>{t('{count} lessons', { count: curriculum.length })}</strong><small>{t("From SELECT to window functions")}</small></span></div>
      <div><GitFork size={20} /><span><strong>{t('{count} chapters', { count: chapters.length })}</strong><small>{t("A map that grows with your progress")}</small></span></div>
      <div><CheckCheck size={20} /><span><strong>{t("Graded practice")}</strong><small>{t("Exercises and quizzes in every lesson")}</small></span></div>
    </section>
    <section className="welcome-example">
      <div><span className="overline">{t("Try PostgreSQL")}</span><h2>{t("Run your first query.")}</h2>
        <p>{t("This query finds products priced above 100. Change the number and see which rows PostgreSQL returns.")}</p>
        {!showLab && <button className="button primary" onClick={() => setShowLab(true)}><Terminal size={17} /> {" "}{t("Open SQL editor")}</button>}
      </div>
      {showLab ? <Suspense fallback={<p role="status">{t("Loading SQL editor…")}</p>}>
        <SqlLab title={t("Try a SELECT")} dataset={datasets.shop} starter={datasets.shop.examples[1].sql} />
      </Suspense> : <div className="code-preview"><div><Braces size={16} /> catalog.sql</div>
        <pre><code><b>SELECT</b> name, price<br /><b>FROM</b> products<br /><b>WHERE</b> price &gt; <em>100</em><br /><b>ORDER BY</b> price <b>DESC</b>, id;</code></pre>
      </div>}
    </section>
  </main>
}
