import { useI18n } from '../i18n/LocaleProvider'
import { lazy, Suspense, useState } from 'react'
import { ArrowRight, Braces, Download, FolderOpen, GitFork, KeyRound, Link2, Network, Pencil, Plus, Table2, Terminal } from 'lucide-react'
import { Diagram, nextPosition } from '../modeler/Diagram'
import { Modal, NewModel, RelationshipForm, TableForm } from '../modeler/Forms'
import { joinSql, newId, practiceFixture, relationshipEnds, schemaSql, type ModelTable, type Relationship, type SchemaModel } from '../modeler/schema'
import { useModels } from '../modeler/useModels'
import { PlaygroundNav } from '../ui/PlaygroundNav'
import '../modeler/modeler.css'

const SqlLab = lazy(() => import('../ui/SqlLab').then(module => ({ default: module.SqlLab })))
type Dialog = { kind: 'new' | 'manage' } | { kind: 'table'; table: ModelTable; existing: boolean } | { kind: 'link'; initial?: Relationship }

function downloadSchema(model: SchemaModel) {
  const url = URL.createObjectURL(new Blob([schemaSql(model) + '\n'], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = (model.name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-|-$/g, '') || 'schema') + '.sql'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ManageModel({ model, close, rename, remove }: { model: SchemaModel; close(): void; rename(name: string): string | undefined; remove(): void }) {
  const { t } = useI18n()
  const [name, setName] = useState(model.name)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  return <Modal title={t("Manage model")} close={close}><form onSubmit={e => {
    e.preventDefault()
    if (name.trim()) { const problem = rename(name.trim()); if (problem) setError(problem); else close() }
  }}>
    <label className="field">{t("Model name")}<input required autoFocus value={name} maxLength={100} onChange={e => setName(e.target.value)} /></label>
    {error && <p className="model-error" role="alert">{t(error)}</p>}
    <div className="model-form-actions"><button className="text-button model-danger" type="button" onClick={() => setDeleting(true)}>{t("Delete model")}</button>
      <button className="button" type="button" onClick={close}>{t("Cancel")}</button><button className="button primary" disabled={!name.trim()}>{t("Save name")}</button></div>
  </form>{deleting && <div className="model-confirm"><p>{t('Delete {name} and all its tables from this browser?', { name: model.name })}</p>
    <button className="button small" onClick={() => setDeleting(false)}>{t("Keep model")}</button> <button className="button small" onClick={remove}>{t("Confirm deletion")}</button></div>}</Modal>
}

function Studio({ store }: { store: ReturnType<typeof useModels> }) {
  const { t } = useI18n()
  const { model, models, notice, updateModel } = store
  const [dialog, setDialog] = useState<Dialog>()
  const [view, setView] = useState<'diagram' | 'sql'>('diagram')
  const [selected, setSelected] = useState(model.relationships[0]?.id)
  const [kind, setKind] = useState<'INNER' | 'LEFT'>('LEFT')
  const [openedSql, setOpenedSql] = useState(false)
  const activeLink = model.relationships.find(r => r.id === selected) ?? model.relationships[0]
  const ddl = schemaSql(model)
  const hasTables = model.tables.length > 0
  const sqlVisible = view === 'sql' && hasTables
  const starter = joinSql(model, activeLink, kind)
  const seed = openedSql ? practiceFixture(model) : ''
  function openSql() { setOpenedSql(true); setView('sql') }
  function addTable() {
    const id = newId()
    setDialog({ kind: 'table', existing: false, table: { id: newId(), name: '', primaryKey: id,
      columns: [{ id, name: 'id', type: 'integer', required: true }], ...nextPosition(model.tables) } })
  }
  function describe(link: Relationship) {
    const { parent, key, child, foreign } = relationshipEnds(model, link)
    return parent.name + '.' + key.name + ' → ' + child.name + '.' + foreign.name
  }
  return <>
    <div className="model-filebar">
      <label className="model-picker"><FolderOpen size={18} aria-hidden="true" /><span className="sr-only">{t("Saved model")}</span>
        <select value={model.id} onChange={e => store.select(e.target.value)}>{models.map(m => <option key={m.id} value={m.id}>{m.id === 'starter-library' && m.name === 'Library lending' ? t(m.name) : m.name}</option>)}</select></label>
      <button className="icon-button" onClick={() => setDialog({ kind: 'manage' })} aria-label={t("Manage model")} title={t("Rename or delete model")}><Pencil size={15} /></button>
      <button className="button small" onClick={() => setDialog({ kind: 'new' })}><Plus size={15} /> {" "}{t("New model")}</button>
      <span className="model-save-status" role="status">{t(notice || 'Saved in this browser')}</span>
    </div>
    <div className="model-workspace">
      <div className="model-toolbar">
        <div className="segmented" role="group" aria-label={t("Model workspace view")}>
          <button aria-pressed={!sqlVisible} onClick={() => setView('diagram')}><Network size={15} /> {" "}{t("Diagram")}</button>
          <button aria-pressed={sqlVisible} disabled={!hasTables} onClick={openSql}><Terminal size={15} /> {" "}{t("SQL lab")}</button>
        </div>
        {!sqlVisible && <div className="model-tools">
          <button className="button small" onClick={addTable}><Plus size={15} /> {" "}{t("Add table")}</button>
          <button className="button small" disabled={!hasTables} onClick={() => setDialog({ kind: 'link' })}><GitFork size={15} /> {" "}{t("Connect tables")}</button>
        </div>}
      </div>
      <div hidden={sqlVisible}>
        <div className="model-design">
          <div className="model-canvas"><Diagram model={model} selected={activeLink?.id} onSelect={setSelected} onAdd={addTable}
            onConnect={(parent, child, column) => {
              const id = newId()
              const error = updateModel(m => ({ ...m, relationships: [...m.relationships, { id, parent, child, column }] }))
              if (!error) setSelected(id)
              return error
            }}
            onEdit={table => setDialog({ kind: 'table', table, existing: true })}
            onMove={pos => updateModel(m => ({ ...m, tables: m.tables.map(t => t.id === pos.id ? { ...t, x: pos.x, y: pos.y } : t) }))} />
            <div className="model-legend"><span><KeyRound size={13} /> {" "}{t("Primary key")}</span><span><Link2 size={13} /> {" "}{t("Foreign key")}</span><span>{t('Tables: {tables} · Relationships: {edges}', { tables: model.tables.length, edges: model.relationships.length })}</span></div>
          </div>
          <section className="model-relations" aria-labelledby="model-relations-title"><h2 id="model-relations-title">{t("Relationships")}</h2>
            {model.relationships.length ? <ul>{model.relationships.map(r => {
              const { child, parent, key, foreign } = relationshipEnds(model, r)
              return <li key={r.id}><button aria-label={t('Select {item}', { item: describe(r) })} className="model-rel-option" aria-pressed={activeLink?.id === r.id} onClick={() => setSelected(r.id)}>
                <span>{parent.name}.{key.name}</span><small>{foreign.id === child.primaryKey ? '1 : 1' : '1 : N'} <ArrowRight size={12} /> {child.name}.{foreign.name}</small>
              </button></li>
            })}</ul> : <p className="muted">{t("Connect a foreign key to a primary key to define a relationship.")}</p>}
            {activeLink && <div className="model-rel-actions">
              <button className="button primary small" onClick={openSql}>{t("Try this join")}{" "} <ArrowRight size={14} /></button>
              <button className="text-button" onClick={() => setDialog({kind:'link',initial:activeLink})}>{t("Edit relationship")}</button>
            </div>}
          </section>
        </div>
      </div>
      {openedSql && hasTables && <section className="model-lab" aria-label={t("Model SQL lab")} hidden={!sqlVisible}>
        {activeLink && <div className="filters">
          <label className="field">{t("Relationship")}<select value={activeLink.id} onChange={e => setSelected(e.target.value)}>{model.relationships.map(r => <option key={r.id} value={r.id}>{describe(r)}</option>)}</select></label>
          <label className="field">{t("Join type")}<select value={kind} onChange={e => setKind(e.target.value as typeof kind)}><option value="LEFT">{t("LEFT JOIN")}</option><option value="INNER">{t("INNER JOIN")}</option></select></label>
        </div>}
        <p className="muted">{t(activeLink ? (kind === 'LEFT' ? 'A left join keeps each referenced row, including rows without a match.' : 'An inner join returns one row for each matching pair.') : 'Start by reading a table, or connect tables in the diagram to generate a join.')} {" "}{t("Changing the schema or generated query starts a fresh sample database.")}</p>
        <Suspense fallback={<p role="status">{t("Loading SQL editor…")}</p>}><SqlLab key={seed + '\n' + starter} title={t("Model query editor")} dataset={{ name: model.name, sql: seed }} datasetLabel={model.name} starter={starter} /></Suspense>
      </section>}
    </div>
    {hasTables && <details className="model-ddl"><summary><Braces size={16} /> {" "}{t("PostgreSQL schema")}</summary><pre className="syntax"><code>{ddl}</code></pre>
      <button className="button small" onClick={() => downloadSchema(model)}><Download size={15} /> {" "}{t("Download schema")}</button></details>}
    {dialog?.kind === 'new' && <NewModel models={models} close={() => setDialog(undefined)} save={store.add} />}
    {dialog?.kind === 'manage' && <ManageModel model={model} close={() => setDialog(undefined)} remove={store.remove}
      rename={name => updateModel(m => ({ ...m, name }))} />}
    {dialog?.kind === 'table' && <TableForm initial={dialog.table} existing={dialog.existing} model={model} save={updateModel} close={() => setDialog(undefined)} />}
    {dialog?.kind === 'link' && hasTables && <RelationshipForm initial={dialog.initial} model={model} save={updateModel} close={() => setDialog(undefined)} />}
  </>
}

export default function ModelPlayground() {
  const { t } = useI18n()
  const store = useModels()
  return <main id="main" className="page model-page"><PlaygroundNav />
    <header className="model-page-heading"><span className="model-page-icon"><Table2 size={24} aria-hidden="true" /></span>
      <div><h1>{t("Database modeler")}</h1><p className="lede">{t("Design a schema for your own topic, connect its tables, and run joins on sample data.")}</p></div></header>
    <Studio key={store.model.id} store={store} />
  </main>
}
