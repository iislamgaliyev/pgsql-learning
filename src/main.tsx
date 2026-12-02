import { LocaleProvider, useI18n } from './i18n/LocaleProvider'
import { LanguageSelect } from './i18n/LanguageSelect'
import { lazy, Suspense, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { BookOpen, ChartNoAxesColumn, Compass, Database, GitFork, Settings, Terminal } from 'lucide-react'
import { ProgressProvider, useProgress } from './progress-context'
import Welcome from './pages/Welcome'
import './style.css'

const MapPage = lazy(() => import('./pages/MapPage'))
const LearningGuide = lazy(() => import('./pages/LearningGuide'))
const RolePath = lazy(() => import('./pages/RolePath'))
const Workshop = lazy(() => import('./pages/Workshop'))
const LessonPage = lazy(() => import('./pages/LessonPage'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Playground = lazy(() => import('./pages/Playground'))
const ModelPlayground = lazy(() => import('./pages/ModelPlayground'))
const PracticeLibrary = lazy(() => import('./pages/PracticeLibrary'))
const SettingsPage = lazy(() => import('./pages/Settings'))

function App() {
  const { t, failed } = useI18n()
  const { pathname } = useLocation()
  const { storageMessage } = useProgress()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  useEffect(() => {
    const section = pathname.split('/')[1]
    const titles: Record<string, string> = { guide: 'Learning guide', map: 'Learning map', paths: 'Study by role', workshop: 'Professional workshop', lesson: 'Lesson', practice: 'SQL practice library', dashboard: 'Your progress', playground: 'SQL playground', settings: 'Settings' }
    const title = pathname === '/playground/model' ? 'Database modeler' : titles[section]
    document.title = title ? t(title) + ' · pgsql-learning' : 'pgsql-learning · ' + t('Learn PostgreSQL by doing')
  }, [pathname, t])

  return <>
    <a className="skip-link" href="#main" onClick={event => {
      event.preventDefault()
      const main = document.getElementById('main')
      main?.setAttribute('tabindex', '-1')
      main?.focus()
    }}>{t("Skip to content")}</a>
    <header className="site-header"><div className="header-content">
      <Link to="/" className="wordmark"><span className="brand-mark"><Database size={20} /></span><span>pgsql<span className="wordmark-accent">-learning</span></span></Link>
      <nav aria-label={t("Main navigation")}>
        <NavLink to="/guide"><Compass size={16} aria-hidden="true" /> {" "}{t("Guide")}</NavLink>
        <NavLink to="/map" className={pathname.startsWith('/lesson/') ? 'active' : undefined}><GitFork size={16} /> {" "}{t("Map")}</NavLink>
        <NavLink to="/practice"><BookOpen size={17} /> {" "}{t("Practice")}</NavLink>
        <NavLink to="/playground"><Terminal size={17} /> {" "}{t("Playground")}</NavLink>
        <NavLink to="/dashboard"><ChartNoAxesColumn size={17} /> {" "}{t("Progress")}</NavLink>
        <NavLink to="/settings" aria-label={t("Settings")}><Settings size={18} /><span className="settings-label">{t("Settings")}</span></NavLink>
      </nav>
      <LanguageSelect compact />
    </div></header>
    {storageMessage && <p className="storage-notice" role="status">{t(storageMessage)}</p>}
    {failed && <p className="storage-notice" role="status">{t('The selected language could not load. Choose it again to retry.')}</p>}
    <Suspense fallback={<main id="main" className="page" role="status">{t("Loading page…")}</main>}>
      <Routes>
        <Route path="/" element={<Welcome />} />
        <Route path="/guide" element={<LearningGuide />} />
        <Route path="/map" element={<MapPage />} />
        <Route path="/paths/:role" element={<RolePath />} />
        <Route path="/workshop/:role" element={<Workshop />} />
        <Route path="/lesson/:slug" element={<LessonPage />} />
        <Route path="/practice" element={<PracticeLibrary />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/playground" element={<Playground />} />
        <Route path="/playground/model" element={<ModelPlayground />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<main id="main" className="page"><h1>{t("Page not found")}</h1><Link to="/map">{t("Go to the learning map")}</Link></main>} />
      </Routes>
    </Suspense>
    <footer className="site-footer"><span>pgsql-learning</span><Link to="/settings">{t("Local progress settings")}</Link></footer>
  </>
}

createRoot(document.getElementById('root')!).render(<HashRouter><LocaleProvider><ProgressProvider><App /></ProgressProvider></LocaleProvider></HashRouter>)
