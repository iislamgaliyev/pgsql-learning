import { useEffect, useRef, useState } from 'react'
import { createModel } from './presets'
import { modelError, type SchemaModel } from './schema'

const storageKey = 'pgsql-learning:models:v1'
interface Collection { active: string; models: SchemaModel[] }
let temporaryCollection: Collection | undefined
const blankCollection = (): Collection => {
  const first = createModel('library', 'Library lending')
  first.id = 'starter-library'
  return { active: first.id, models: [first] }
}
function readCollection(raw: string): Collection {
  const stored = JSON.parse(raw) as Collection
  if (!Array.isArray(stored.models) || !stored.models.some(m => m.id === stored.active) ||
    new Set(stored.models.map(m => m.id)).size !== stored.models.length || stored.models.some(m => !m.id || modelError(m))) {
    throw new Error('Invalid saved models')
  }
  return stored
}
function load() {
  if (temporaryCollection) return { value: temporaryCollection, notice: 'Model changes are available in memory for this visit.' }
  try {
    const raw = localStorage.getItem(storageKey)
    return { value: raw ? readCollection(raw) : blankCollection(), notice: '' }
  } catch {
    return { value: blankCollection(), notice: 'Saved models could not be loaded. You can design in this tab.' }
  }
}

export function useModels() {
  const [initial] = useState(load)
  const [value, setValue] = useState(initial.value)
  const [notice, setNotice] = useState(initial.notice)
  const current = useRef(value)
  const memoryOnly = useRef(!!initial.notice)
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (memoryOnly.current || (event.key !== storageKey && event.key !== null)) return
      try {
        const next = event.newValue ? readCollection(event.newValue) : blankCollection()
        current.current = next
        setValue(next)
      } catch { setNotice('A saved model could not be read. Your open design is still available.') }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function change(edit: (previous: Collection) => Collection) {
    let previous = current.current
    if (!memoryOnly.current) {
      try {
        const raw = localStorage.getItem(storageKey)
        if (raw) previous = readCollection(raw)
      } catch { memoryOnly.current = true }
    }
    const next = edit(previous)
    current.current = next
    setValue(next)
    try {
      if (memoryOnly.current) throw new Error('Only in memory')
      localStorage.setItem(storageKey, JSON.stringify(next))
      setNotice('')
    } catch {
      memoryOnly.current = true
      temporaryCollection = next
      setNotice('Model changes are available in memory. Closing or refreshing this tab clears them.')
    }
  }
  const model = value.models.find(item => item.id === value.active)!
  function updateModel(edit: (previous: SchemaModel) => SchemaModel | string) {
    let error: string | undefined
    change(previous => {
      const stored = previous.models.find(item => item.id === model.id)
      if (!stored) { error = 'This model was removed in another tab.'; return previous }
      const next = edit(stored)
      if (typeof next === 'string') { error = next; return previous }
      if (next.name !== stored.name && previous.models.some(m => m.id !== model.id && m.name === next.name)) { error = 'A saved model already uses this name.'; return previous }
      error = modelError(next)
      return error ? previous : { ...previous, models: previous.models.map(item => item.id === model.id ? next : item) }
    })
    return error
  }
  return { model, models: value.models, notice, updateModel,
    select: (active: string) => change(previous => previous.models.some(m => m.id === active) ? { ...previous, active } : previous),
    add: (item: SchemaModel) => change(previous => ({ active: item.id, models: [...previous.models, item] })),
    remove: () => change(previous => {
      const remaining = previous.models.filter(item => item.id !== model.id)
      if (remaining.length) return { active: remaining[0].id, models: remaining }
      const blank = createModel('blank', 'Untitled model')
      return { active: blank.id, models: [blank] }
    }),
  }
}
