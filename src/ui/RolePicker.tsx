import { useI18n } from '../i18n/LocaleProvider'
import { roleIds, roles, type RoleId } from '../content/professional'

export function RolePicker({ role, label, onChange }: { role: RoleId; label: string; onChange: (role: RoleId) => void }) {
  const { t } = useI18n()
  return <label className="field role-picker"><span>{label}</span>
    <select aria-label={label} value={role} onChange={event => onChange(event.target.value as RoleId)}>
      {roleIds.map(id => <option key={id} value={id}>{t(roles[id])}</option>)}
    </select>
  </label>
}
