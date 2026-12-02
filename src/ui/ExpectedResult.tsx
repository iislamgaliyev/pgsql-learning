import { useI18n } from '../i18n/LocaleProvider'
import type { ResultTable } from '../content/types'

export function ExpectedResult({ columns, rows, caption }: ResultTable & { caption?: string }) {
  const { t } = useI18n()
  return <div className="table-scroll" tabIndex={0} role="region" aria-label={caption ?? t('Expected result on a fresh database')}>
    <table><caption>{caption ?? t('Final result on a fresh database')}</caption>
      <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
      <tbody>{rows.length === 0 && <tr><td colSpan={columns.length}>{t("No rows returned.")}</td></tr>}{rows.map((row, index) => <tr key={index}>{row.map((cell, position) =>
        <td key={position}>{cell === null ? <span className="null-value">NULL</span> : String(cell)}</td>)}</tr>)}</tbody>
    </table>
  </div>
}
