import { useI18n } from '../i18n/LocaleProvider'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { presets, createModel, type Preset } from './presets'
import { columnTypes, newId, primaryColumn, type ColumnType, type ModelColumn, type ModelTable, type Relationship, type SchemaModel } from './schema'

export function Modal({ title, close, children }: { title: string; close(): void; children: ReactNode }) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { const el = dialog.current!; el.showModal(); return () => el.close() }, [])
  return <dialog className="dialog model-modal" ref={dialog} aria-labelledby="model-dialog-title" onCancel={event => { event.preventDefault(); close() }}>
    <div className="model-modal-head"><h2 id="model-dialog-title">{t(title)}</h2><button className="icon-button" aria-label={t("Close dialog")} onClick={close}><X size={18}/></button></div>
    {children}
  </dialog>
}

export function NewModel({ models, save, close }: { models: SchemaModel[]; save(model: SchemaModel): void; close(): void }) {
  const { t } = useI18n()
  const [preset, setPreset] = useState<Preset>('blank')
  const [name, setName] = useState('')
  const [custom, setCustom] = useState(false)
  const duplicate = models.some(m => m.name === name.trim())
  function suggestedName(base: string) {
    let candidate = base
    for (let i = 2; models.some(m => m.name === candidate); i++) candidate = base + ' (' + i + ')'
    return candidate
  }
  return <Modal title={t("Create a model")} close={close}><form onSubmit={e => { e.preventDefault(); if (name.trim() && !duplicate) save(createModel(preset, name.trim())) }}>
    <fieldset className="model-presets"><legend>{t("Starting point")}</legend>
      {(['blank', ...Object.keys(presets)] as Preset[]).map(id => {
        const item = id === 'blank' ? { name: 'Blank canvas', description: 'Design tables for a topic of your choice.' } : presets[id]
        return <label key={id}><input type="radio" name="preset" value={id} checked={preset === id} onChange={() => {
          setPreset(id); if (!custom) setName(id === 'blank' ? '' : suggestedName(item.name))
        }} /><span><strong>{t(item.name)}</strong><small>{t(item.description)}</small></span></label>
      })}
    </fieldset>
    <label className="field">{t("Model name")}<input required maxLength={100} placeholder={t("e.g. Music festival")} value={name} onChange={e => { setName(e.target.value); setCustom(!!e.target.value.trim()) }} /></label>
    {duplicate && <p className="model-error" role="status">{t("A saved model already uses this name.")}</p>}
    <div className="model-form-actions"><button className="button" type="button" onClick={close}>{t("Cancel")}</button><button className="button primary" disabled={!name.trim() || duplicate}>{t("Create model")}</button></div>
  </form></Modal>
}

type Save = (edit: (model: SchemaModel) => SchemaModel | string) => string | undefined

export function TableForm({ initial, existing, model, save, close }: { initial: ModelTable; existing: boolean; model: SchemaModel; save: Save; close(): void }) {
  const { t } = useI18n()
  const [draft, setDraft] = useState(initial)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const links = model.relationships.filter(r => r.parent === initial.id || r.child === initial.id)
  const update = (id: string, changes: Partial<ModelColumn>) => setDraft(d => ({ ...d, columns: d.columns.map(c => c.id === id ? { ...c, ...changes } : c) }))
  return <Modal title={existing ? 'Edit table' : 'Add a table'} close={close}>
    <form onSubmit={e => {
      e.preventDefault()
      const table = { ...draft, name: draft.name.trim(), columns: draft.columns.map(c => ({ ...c, name: c.name.trim(), required: c.id === draft.primaryKey || c.required })) }
      const problem = save(m => {
        if (!existing) return { ...m, tables: [...m.tables, table] }
        const current = m.tables.find(t => t.id === table.id)
        if (!current || current.name !== initial.name || current.primaryKey !== initial.primaryKey ||
          JSON.stringify(current.columns) !== JSON.stringify(initial.columns)) return 'This table changed in another tab. Close the editor and reopen the current table.'
        return { ...m, tables: m.tables.map(t => t.id === table.id ? { ...table, x: t.x, y: t.y } : t) }
      })
      if (problem) setError(problem); else close()
    }}>
      <label className="field">{t("Table name")}<input autoFocus required value={draft.name} placeholder={t("e.g. venues")} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
      <fieldset className="model-columns"><legend>{t("Columns")}</legend>
        {draft.columns.map((col, i) => <div className="model-column-edit" key={col.id}>
          <label className="field">{t("Column name")}<input aria-label={t('Column {number} name', { number: i + 1 })} required value={col.name} onChange={e => update(col.id, { name: e.target.value })} /></label>
          <label className="field">{t("Type")}<select aria-label={t('Column {number} type', { number: i + 1 })} value={col.type} onChange={e => update(col.id, { type: e.target.value as ColumnType })}>
            {columnTypes.map(type => <option key={type}>{type}</option>)}</select></label>
          <label><input type="radio" name="primary" aria-label={t('Primary key for column {number}', { number: i + 1 })} checked={draft.primaryKey === col.id} onChange={() => setDraft({ ...draft, primaryKey: col.id })} /> PK</label>
          <label><input type="checkbox" aria-label={t('Required column {number}', { number: i + 1 })} checked={col.required || draft.primaryKey === col.id} disabled={draft.primaryKey === col.id} onChange={e => update(col.id, { required: e.target.checked })} /> {" "}{t("Required")}</label>
          <button type="button" className="icon-button" aria-label={t('Remove column {number}', { number: i + 1 })} disabled={col.id === draft.primaryKey} onClick={() => setDraft({ ...draft, columns: draft.columns.filter(c => c.id !== col.id) })}><Trash2 size={15} /></button>
        </div>)}
      </fieldset>
      <button type="button" className="button small" onClick={() => setDraft({ ...draft, columns: [...draft.columns, { id: newId(), name: '', type: 'text', required: false }] })}><Plus size={14} /> {" "}{t("Add column")}</button>
      {error && <p className="model-error" role="alert">{t(error)}</p>}
      <div className="model-form-actions">{existing && <button type="button" className="text-button model-danger" onClick={() => setDeleting(true)}>{t("Delete table")}</button>}
        <button type="button" className="button" onClick={close}>{t("Cancel")}</button><button className="button primary">{t("Save table")}</button></div>
    </form>
    {deleting && <div className="model-confirm"><p>{t('Delete {name} and its {count} attached relationships?', { name: initial.name, count: links.length })}</p>
      <button className="button small" onClick={() => setDeleting(false)}>{t("Keep table")}</button> <button className="button small" onClick={() => {
        const problem = save(m => ({ ...m, tables: m.tables.filter(t => t.id !== initial.id), relationships: m.relationships.filter(r => r.parent !== initial.id && r.child !== initial.id) }))
        if (problem) setError(problem); else close()
      }}>{t("Confirm deletion")}</button></div>}
  </Modal>
}

export function RelationshipForm({ model, initial, save, close }: { model: SchemaModel; initial?: Relationship; save: Save; close(): void }) {
  const { t } = useI18n()
  const [parentId, setParent] = useState(initial?.parent ?? model.tables[0].id)
  const [childId, setChild] = useState(initial?.child ?? (model.tables[1] ?? model.tables[0]).id)
  const [columnId, setColumn] = useState(initial?.column ?? '')
  const [newName, setName] = useState('')
  const [error, setError] = useState('')
  const parent = model.tables.find(t => t.id === parentId)
  const child = model.tables.find(t => t.id === childId)
  if (!parent || !child || (initial && !model.relationships.some(r => r.id === initial.id))) {
    return <Modal title={t("Relationship changed")} close={close}><p>{t("This connection or one of its tables was removed in another tab.")}</p>
      <button className="button" onClick={close}>{t("Return to diagram")}</button></Modal>
  }
  const pk = primaryColumn(parent)
  const available = child.columns.filter(c => c.type === pk.type && !(parent === child && c.id === pk.id) &&
    !model.relationships.some(r => r.id !== initial?.id && r.child === child.id && r.column === c.id))
  const suggested = parent.name + '_' + pk.name
  return <Modal title={initial ? 'Edit relationship' : 'Connect tables'} close={close}><form onSubmit={event => {
    event.preventDefault()
    const newField = { id: newId(), name: (newName || suggested).trim(), type: pk.type, required: false }
    const link = { id: initial?.id ?? newId(), parent: parentId, child: childId, column: columnId || newField.id }
    const problem = save(m => ({ ...m, tables: columnId ? m.tables : m.tables.map(t => t.id === childId ? { ...t, columns: [...t.columns, newField] } : t),
      relationships: initial ? m.relationships.map(r => r.id === initial.id ? link : r) : [...m.relationships, link] }))
    if (problem) setError(problem); else close()
  }}>
    <label className="field">{t("Referenced table")}<select value={parentId} onChange={e => { setParent(e.target.value); setColumn(''); setName('') }}>
      {model.tables.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    <p className="muted">{t("Primary key ·")}{" "} <code>{parent.name}.{pk.name}</code> ({pk.type})</p>
    <label className="field">{t("Referencing table")}<select value={childId} onChange={e => { setChild(e.target.value); setColumn('') }}>
      {model.tables.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>
    <label className="field">{t("Foreign key")}<select value={columnId} onChange={e => setColumn(e.target.value)}>
      <option value="">{t('Create a new {type} column', { type: pk.type })}</option>{available.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
    {!columnId && <label className="field">{t("New column name")}<input placeholder={suggested} value={newName} onChange={e => setName(e.target.value)} /></label>}
    <p className="muted">{t('Each supplied foreign key must match a primary key in {table}.', { table: parent.name })}</p>
    {error && <p className="model-error" role="alert">{t(error)}</p>}
    <div className="model-form-actions">
      {initial && <button type="button" className="text-button model-danger" onClick={() => {
        const problem = save(m => ({ ...m, relationships: m.relationships.filter(r => r.id !== initial.id) }))
        if (problem) setError(problem); else close()
      }}>{t("Disconnect")}</button>}
      <button type="button" className="button" onClick={close}>{t("Cancel")}</button><button className="button primary">{t("Save relationship")}</button>
    </div>
  </form></Modal>
}
