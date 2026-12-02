import { useI18n } from '../i18n/LocaleProvider'
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react'
import { Binary, Database, Play, RotateCcw, Square, Table2 } from 'lucide-react'
import { fixtureSql, type Dataset } from '../content/datasets'
import { sqlError, type SqlResult } from '../db/contracts'
import type { WorkerDatabase } from '../db/worker-db'

const Editor = lazy(() => import('./Editor'))
interface LabResult { results: SqlResult[]; elapsed: number }
type TableInfo = { schema: string; table: string; columns: { name: string; type: string; nullable: boolean }[] }
const maxSqlLength = 40_000
const resultLimit = 200
const quoteIdentifier = (identifier: string) => '"' + identifier.replaceAll('"', '""') + '"'
function cellText(value: unknown) {
  if (value instanceof Date) return value.toISOString()
  if (typeof value === 'object') return JSON.stringify(value, (_, item) => typeof item === 'bigint' ? String(item) : item)
  return String(value)
}

function Results({ result, limit = resultLimit }: { result: SqlResult; limit?: number }) {
  const { t } = useI18n()
  if (!result.fields.length) {
    return <p className="result-message">{result.command ? t('{command} complete.', { command: result.command }) : t('Statement complete.')}
      {result.affectedRows ? ' ' + t('Rows affected: {count}.', { count: result.affectedRows }) : ''}</p>
  }
  if (!result.rows.length) return <p className="result-message">{t("No rows returned.")}</p>
  return <>
    <p className="result-caption">{t(result.rows.length === 1 ? '{count} row' : '{count} rows', { count: result.rows.length })}{result.rows.length > limit && ' · ' + t('showing first {count}', { count: limit })}</p>
    <div className="table-scroll" role="region" aria-label={t("Query result table")} tabIndex={0}>
      <table><thead><tr>{result.fields.map((field, index) => <th key={index} scope="col">{field.name}</th>)}</tr></thead>
        <tbody>{result.rows.slice(0, limit).map((row, index) => <tr key={index}>{row.map((cell, position) =>
          <td key={position}>{cell == null ? <span className="null-value">NULL</span> : cellText(cell)}</td>)}</tr>)}</tbody>
      </table>
    </div>
  </>
}

export function SqlLab({ title, dataset, datasetLabel, starter, draft, onChange }: {
  title: string
  dataset: Pick<Dataset, 'name' | 'sql'>
  datasetLabel?: string
  starter: string
  draft?: string
  onChange?(sql: string): void
}) {
  const { t } = useI18n()
  const tableLabel = useId()
  const [text, setText] = useState(draft ?? starter)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [result, setResult] = useState<LabResult>()
  const [tables, setTables] = useState<TableInfo[] | null>(null)
  const [selectedTable, setSelectedTable] = useState('')
  const [preview, setPreview] = useState<SqlResult>()
  const session = useRef<WorkerDatabase | null>(null)
  const active = useRef<symbol | null>(null)
  const [schemaVisible, setSchemaVisible] = useState(false)

  useEffect(() => {
    if (draft !== undefined) setText(draft)
  }, [draft])

  useEffect(() => () => {
    active.current = null
    void session.current?.close()
    session.current = null
  }, [])

  function change(sql: string) {
    setText(sql)
    if (sql.length <= maxSqlLength) onChange?.(sql)
  }

  async function action(label: string, work: (db: WorkerDatabase) => Promise<void>) {
    if (active.current) return
    const token = Symbol()
    active.current = token
    setError('')
    setNotice('')
    try {
      if (!session.current || session.current.closed) {
        setBusy('Starting PostgreSQL…')
        const [{ WorkerDatabase }, seed] = await Promise.all([import('../db/worker-db'), fixtureSql(dataset)])
        if (active.current !== token) return
        const db = new WorkerDatabase(seed)
        session.current = db
        await db.ready()
      }
      if (active.current !== token) return
      setBusy(label)
      await work(session.current)
    } catch (cause) {
      if (active.current === token) {
        setError(sqlError(cause))
        if (session.current?.closed) {
          setTables(null)
          setSelectedTable('')
          setPreview(undefined)
        }
      }
    } finally {
      if (active.current === token) {
        active.current = null
        setBusy('')
      }
    }
  }

  async function run() {
    if (active.current) return
    if (!text.trim() || text.length > maxSqlLength) {
      setError(text.trim() ? 'Keep your SQL below 40,000 characters.' : 'Write a SQL statement first.')
      return
    }
    setResult(undefined)
    await action('Running SQL…', async db => {
      const start = performance.now()
      const results = await db.exec(text)
      setResult({ results, elapsed: performance.now() - start })
      setTables(null)
      setSelectedTable('')
      setPreview(undefined)
    })
  }

  function reset(cancelled = false) {
    active.current = null
    void session.current?.close()
    session.current = null
    setBusy('')
    setError('')
    setResult(undefined)
    setTables(null)
    setSelectedTable('')
    setPreview(undefined)
    setNotice(cancelled ? 'Operation stopped. PostgreSQL will restart from the original dataset.' : 'Database reset. The next run starts from the original dataset.')
  }

  async function inspect() {
    setSchemaVisible(true)
    await action('Reading schema…', async db => {
      const schema = await db.query(
        "SELECT table_schema, table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' ORDER BY table_name, ordinal_position",
      )
      const groups = new Map<string, TableInfo>()
      for (const [schemaName, table, column, type, nullable] of schema.rows as string[][]) {
        const key = schemaName + '.' + table
        if (!groups.has(key)) groups.set(key, { schema: schemaName, table, columns: [] })
        groups.get(key)?.columns.push({ name: column, type, nullable: nullable === 'YES' })
      }
      setTables([...groups.values()])
    })
  }

  const table = tables?.find(item => item.table === selectedTable)
  async function formatSql() {
    try {
      const { format } = await import('sql-formatter')
      const formatted = format(text, { language: 'postgresql', keywordCase: 'upper' })
      if (formatted.length > maxSqlLength) throw new Error('Formatted SQL exceeds the editor limit.')
      change(formatted)
      setError('')
    } catch {
      setError('This SQL could not be formatted. You can still edit and run it.')
    }
  }

  return <section className="lab" aria-label={t(title)}>
    <header className="lab-header"><span className="lab-label"><Binary size={17} /> {t(title)}</span><span className="lab-dataset"><Database size={14} /> {datasetLabel ?? t(dataset.name)}</span></header>
    <Suspense fallback={<div className="editor-host editor-placeholder">{t("Loading editor…")}</div>}>
      <Editor label={t('SQL for {title}', { title: t(title) })} value={text} onChange={change} onRun={() => { void run() }} />
    </Suspense>
    <div className="lab-tools">
      <button className="button primary small" onClick={() => void run()} disabled={!!busy}><Play size={15} /> {" "}{t("Run Query")}</button>
      {busy ? <button className="button small" onClick={() => reset(true)}><Square size={13} /> {" "}{t("Stop")}</button> :
        <button className="button small" onClick={() => void formatSql()} disabled={!text.trim()}>{t("Format")}</button>}
      <button className="button small" onClick={() => change(starter)} disabled={!!busy}>{t("Reset Query")}</button>
      <button className="button small quiet" onClick={() => reset()} disabled={!!busy}><RotateCcw size={14} /> {" "}{t("Reset Database")}</button>
      <span className="shortcut"><kbd>Ctrl/⌘</kbd> <kbd>Enter</kbd></span>
    </div>
    <div className="schema-panel">
      <button className="text-button" type="button" disabled={!!busy} onClick={() => schemaVisible ? setSchemaVisible(false) : void inspect()} aria-expanded={schemaVisible}>
        <Table2 size={16} /> {" "}{t("Schema explorer")}
      </button>
      {schemaVisible && <div className="schema-content">
        {!tables && !busy && <button className="button small" onClick={() => void inspect()}>{t("Load schema")}</button>}
        {tables?.length === 0 && <p>{t("No public tables or views.")}</p>}
        {!!tables?.length && <label className="field"><span id={tableLabel}>{t("Table")}</span>
          <select aria-labelledby={tableLabel} value={selectedTable} onChange={event => { setSelectedTable(event.target.value); setPreview(undefined) }}>
            <option value="">{t("Choose a table")}</option>
            {tables.map(item => <option key={item.table}>{item.table}</option>)}
          </select>
        </label>}
        {table && <>
          <dl className="schema-columns">{table.columns.map(column => <div key={column.name}>
            <dt>{column.name}</dt><dd>{column.type}{column.nullable ? '' : ' · ' + t('required')}</dd>
          </div>)}</dl>
          <button className="button small" disabled={!!busy} onClick={() => void action('Reading rows…', async db => {
            setPreview(await db.query('SELECT * FROM ' + quoteIdentifier(table.schema) + '.' + quoteIdentifier(table.table) + ' LIMIT 10;'))
          })}>{t("Preview up to 10 rows")}</button>
          {preview && <Results result={preview} limit={10} />}
        </>}
      </div>}
    </div>
    <div className="lab-output">
      <div className="output-label"><span>{t("Results")}</span>{result && <span>{Math.round(result.elapsed)} ms</span>}</div>
      <div role="status" aria-live="polite">
        {busy && <p className="result-message"><span className="spinner" />{t(busy)}</p>}
        {notice && <p className="result-message">{t(notice)}</p>}
        {result && <span className="sr-only">{t("Query complete.")}{" "} {result.results.at(-1)?.rows.length ?? 0} {" "}{t("rows in the final result.")}</span>}
      </div>
      {error && <pre className="sql-error" role="alert">{t(error)}</pre>}
      {result?.results.map((item, index) => <div className="result-set" key={index}>
        {result.results.length > 1 && <p className="result-caption">{t("Statement")}{" "} {index + 1}</p>}
        <Results result={item} />
      </div>)}
      {!busy && !error && !notice && !result && <p className="result-message">{t("Run a query to see PostgreSQL output.")}</p>}
    </div>
  </section>
}
