import { useI18n } from '../i18n/LocaleProvider'
import { NavLink } from 'react-router-dom'
import { PanelsTopLeft, Terminal } from 'lucide-react'

export function PlaygroundNav() {
  const { t } = useI18n()
  return <nav className="playground-nav" aria-label={t("Playground modes")}>
    <NavLink to="/playground" end><Terminal size={16} aria-hidden="true" /> {" "}{t("SQL editor")}</NavLink>
    <NavLink to="/playground/model"><PanelsTopLeft size={16} aria-hidden="true" /> {" "}{t("Visual modeler")}</NavLink>
  </nav>
}
