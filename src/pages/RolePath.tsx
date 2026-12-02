import { useI18n } from '../i18n/LocaleProvider'
import { BookOpen, ChevronRight, FlaskConical } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { topicById } from '../content/curriculum'
import { paths, readRole, roleLessonPath, roles } from '../content/professional'
import { lessonStatus } from '../progress'
import { useProgress } from '../progress-context'
import { RolePicker } from '../ui/RolePicker'

export default function RolePath() {
  const { t } = useI18n()
  const { role: requested } = useParams()
  const role = readRole(requested ?? null)
  const navigate = useNavigate()
  const { progress } = useProgress()
  const path = paths[role]
  return <main id="main" className="page professional-page">
    <div className="breadcrumb"><Link to="/map">{t("Learning map")}</Link><span>/</span><span>{t("Role paths")}</span></div>
    <header className="path-intro"><div><h1>{t("Study by role")}</h1>
      <p className="lede">{t("Follow a reading sequence for your work, then apply it in a PostgreSQL workshop. You can read ahead in any lesson preview.")}</p></div>
      <RolePicker role={role} label={t("Learning path")} onChange={id => navigate('/paths/' + id)} />
    </header>
    <section aria-labelledby="path-title" className="path-goal"><h2 id="path-title">{t(roles[role])}</h2><p>{t(path.goal)}</p></section>
    <ol className="path-stages">{path.stages.map(stage => <li key={stage.title}><h2>{t(stage.title)}</h2><p>{t(stage.outcome)}</p>
      <ul>{stage.lessons.map(id => {
        const topic = topicById.get(id)!
        const status = lessonStatus(topic, progress)
        const locked = status === 'Locked'
        const target = roleLessonPath(topic, role, locked)
        return <li key={id}><Link to={target}><BookOpen size={14} /><span>{t(topic.title)}</span>
          <small>{t(locked ? 'Preview' : status)}</small><ChevronRight size={14} /></Link></li>
      })}</ul></li>)}</ol>
    <section className="path-workshop"><FlaskConical size={22} aria-hidden="true" /><div><h2>{t(path.workshop)}</h2>
      <Link className="button primary small" to={'/workshop/' + role}>{t("Open workshop")}</Link></div></section>
  </main>
}
