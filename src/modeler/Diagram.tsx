import { useI18n } from '../i18n/LocaleProvider'
import { useRef, useState, type PointerEvent } from 'react'
import { GripVertical, KeyRound, Link2, Maximize, Minus, Pencil, Plus, Table2 } from 'lucide-react'
import { relationshipEnds, type ModelTable, type SchemaModel } from './schema'

const width = 216
const header = 42
const row = 29
export function nextPosition(tables: ModelTable[]) {
  // Fill the first free slot so newly added tables stay near the existing diagram.
  for (let i = 0; ; i++) {
    const x = 24 + (i % 3) * 280
    const y = 24 + Math.floor(i / 3) * 195
    if (tables.every(t => x + width + 12 <= t.x || t.x + width + 12 <= x ||
      y + header + row + 14 <= t.y || t.y + header + t.columns.length * row + 14 <= y)) return { x, y }
  }
}

interface Position { id: string; x: number; y: number }
export function Diagram({ model, selected, onSelect, onMove, onEdit, onAdd, onConnect }: {
  model: SchemaModel; selected?: string; onSelect(id: string): void
  onMove(position: Position): void; onEdit(table: ModelTable): void; onAdd(): void
  onConnect(parent: string, child: string, column: string): string | undefined
}) {
  const { t } = useI18n()
  const drag = useRef<{ start: Position; clientX: number; clientY: number } | null>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1)
  const [connecting, setConnecting] = useState<string>()
  const [message, setMessage] = useState<{ error: string } | { column: string; key: string }>()
  const source = model.tables.find(t => t.id === connecting)
  const sourceKey = source?.columns.find(c => c.id === source.primaryKey)
  const [moving, setMoving] = useState<Position>()
  const tables = model.tables.map(t => moving?.id === t.id ? { ...t, ...moving } : t)
  const layout = { ...model, tables }
  const canvasWidth = Math.max(640, ...tables.map(t => t.x + width + 75))
  const canvasHeight = Math.max(340, ...tables.map(t => t.y + header + row * t.columns.length + 32))
  function position(event: PointerEvent<HTMLButtonElement>) {
    const d = drag.current!
    return { id: d.start.id, x: Math.max(8, Math.round(d.start.x + (event.clientX - d.clientX) / zoom)),
      y: Math.max(8, Math.round(d.start.y + (event.clientY - d.clientY) / zoom)) }
  }

  if (!tables.length) return <div className="model-empty">
    <Table2 size={32} aria-hidden="true" /><h3>{t("Your diagram starts with a table")}</h3>
    <p>{t("Choose one thing your model records, such as a band, a venue or an event.")}</p>
    <button className="button primary" onClick={onAdd}>{t("Add your first table")}</button>
  </div>

  return <>{source && sourceKey && <div className="model-connect-note"><span role="status">{t('Choose a highlighted {type} column to reference {key}.', { type: sourceKey.type, key: source.name + '.' + sourceKey.name })}</span>
    <button className="text-button" onClick={() => setConnecting(undefined)}>{t("Cancel connection")}</button></div>}
  {message && <p className="model-feedback" role="status">{'error' in message ? t(message.error) : t('Connected {column} to {key}.', message)}</p>}
  <div ref={scroll} className="model-scroll" role="region" aria-label={t("Table diagram")} tabIndex={0} onKeyDown={e => { if (e.key === 'Escape') setConnecting(undefined) }}>
    <div className="model-scaled" style={{ width: Math.ceil(canvasWidth * zoom), height: Math.ceil(canvasHeight * zoom) }}>
    <div className="model-board" style={{ width: canvasWidth, height: canvasHeight, transform: 'scale(' + zoom + ')' }}>
      <svg width={canvasWidth} height={canvasHeight} className="model-wires" aria-hidden="true">
        {model.relationships.map(link => {
          const { parent, child, key, foreign } = relationshipEnds(layout, link)
          const overlap = Math.abs(parent.x - child.x) < width + 12
          const right = overlap || parent.x < child.x
          const px = parent.x + (right ? width : 0)
          const cx = child.x + (overlap || !right ? width : 0)
          const py = parent.y + header + row * (parent.columns.indexOf(key) + .5)
          const cy = child.y + header + row * (child.columns.indexOf(foreign) + .5)
          const bend = overlap ? Math.max(px, cx) + 70 : (px + cx) / 2
          const path = 'M' + px + ',' + py + ' C' + bend + ',' + py + ' ' + bend + ',' + cy + ' ' + cx + ',' + cy
          return <g key={link.id} className={selected === link.id ? 'is-selected' : ''} data-relationship={link.id}>
            <path className="model-wire" d={path} /><path className="model-wire-hit" d={path} onClick={() => onSelect(link.id)} />
            <circle cx={px} cy={py} r="3"/><circle cx={cx} cy={cy} r="3"/>
            <text x={px + (right ? 7 : -7)} y={py - 5} textAnchor={right ? 'start' : 'end'}>1</text>
            <text x={cx + (overlap || !right ? 7 : -7)} y={cy - 5} textAnchor={overlap || !right ? 'start' : 'end'}>{foreign.id === child.primaryKey ? '1' : 'N'}</text>
          </g>
        })}
      </svg>
      {tables.map(table => <section className="model-node" key={table.id} aria-label={t('Table {name}', { name: table.name })} style={{ left: table.x, top: table.y, width }}>
        <header style={{height: header}}>
          <button className="model-grip" title={t("Drag or use the arrow keys to move")} aria-label={t('Move {name}', { name: table.name })}
            onPointerDown={event => {
              if (event.button !== 0) return
              event.currentTarget.setPointerCapture(event.pointerId)
              drag.current = { start: { id: table.id, x: table.x, y: table.y }, clientX: event.clientX, clientY: event.clientY }
            }}
            onPointerMove={event => { if (drag.current?.start.id === table.id) setMoving(position(event)) }}
            onPointerUp={event => {
              if (!drag.current) return
              const final = position(event)
              drag.current = null; setMoving(undefined); onMove(final)
            }}
            onPointerCancel={() => { drag.current = null; setMoving(undefined) }}
            onKeyDown={event => {
              const step = { ArrowLeft: [-16,0], ArrowRight: [16,0], ArrowUp: [0,-16], ArrowDown: [0,16] }[event.key]
              if (!step) return
              event.preventDefault()
              onMove({ id: table.id, x: Math.max(8, table.x + step[0]), y: Math.max(8, table.y + step[1]) })
            }}><GripVertical size={15} /></button>
          <button className="model-edit-table" onClick={() => onEdit(table)} aria-label={t('Edit table {name}', { name: table.name })}>
            <strong title={table.name}>{table.name}</strong><Pencil size={13} aria-hidden="true" /></button>
        </header>
        {table.columns.map(column => {
          const fk = model.relationships.some(r => r.child === table.id && r.column === column.id)
          const pk = column.id === table.primaryKey
          const target = source && sourceKey?.type === column.type && !(source.id === table.id && pk) && !fk
          const icons = <>{pk && <KeyRound size={12} aria-label={t("Primary key")} />}{(fk || target) && <Link2 size={12} aria-label={t("Foreign key")} />}</>
          return <div className="model-node-field" key={column.id} style={{ height: row }}>
            {(!source && pk) || target ? <button className={'model-keys model-port' + (target ? ' is-target' : '')}
              aria-label={target ? t('Connect {column} to {key}', { column: table.name + '.' + column.name, key: source.name + '.' + sourceKey!.name }) : t('Connect from {column}', { column: table.name + '.' + column.name })}
              title={t(target ? 'Use as foreign key' : 'Connect to a foreign key')}
              onClick={() => {
                if (!source) { setConnecting(table.id); setMessage(undefined); return }
                const error = onConnect(source.id, table.id, column.id)
                setMessage(error ? { error } : { column: table.name + '.' + column.name, key: source.name + '.' + sourceKey!.name })
                if (!error) setConnecting(undefined)
              }}>{icons}</button> : <span className="model-keys">{icons}</span>}
            <span title={column.name}>{column.name}</span><small>{column.type}</small>
          </div>
        })}
      </section>)}
    </div></div>
  </div>
  <div className="model-view-controls" role="group" aria-label={t("Diagram zoom")}>
    <span>{t("Drag a grip to move a table. Select a key to connect columns.")}</span>
    <button aria-label={t("Zoom out")} disabled={zoom <= .25} onClick={() => setZoom(Math.max(.25, zoom - .25))}><Minus size={15} /></button>
    <output aria-label={t("Zoom level")}>{Math.round(zoom * 100)}%</output>
    <button aria-label={t("Zoom in")} disabled={zoom >= 1.75} onClick={() => setZoom(Math.min(1.75, zoom + .25))}><Plus size={15} /></button>
    <button onClick={() => {
      const viewport = scroll.current!
      const maxHeight = parseFloat(getComputedStyle(viewport).maxHeight)
      setZoom(Math.min(1, (viewport.clientWidth - 1) / canvasWidth, maxHeight / canvasHeight))
      viewport.scrollTo(0, 0)
    }}><Maximize size={14} /> {" "}{t("Fit diagram")}</button>
  </div></>
}
