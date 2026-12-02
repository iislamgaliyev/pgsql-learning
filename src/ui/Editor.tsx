import { useI18n } from '../i18n/LocaleProvider'
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands'
import { PostgreSQL, sql } from '@codemirror/lang-sql'
import { indentOnInput, syntaxHighlighting } from '@codemirror/language'
import { Annotation, Compartment, EditorState } from '@codemirror/state'
import { EditorView, keymap, lineNumbers, highlightActiveLine, placeholder } from '@codemirror/view'
import { classHighlighter } from '@lezer/highlight'
import { useEffect, useRef } from 'react'

const external = Annotation.define<boolean>()
const language = new Compartment()

function localLabels(label: string, prompt: string) {
  return [placeholder(prompt), EditorView.contentAttributes.of({ 'aria-label': label, spellcheck: 'false' })]
}

export default function Editor({ label, value, onChange, onRun }: {
  label: string
  value: string
  onChange(value: string): void
  onRun(): void
}) {
  const { t } = useI18n()
  const prompt = t('Write PostgreSQL here…')
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const callbacks = useRef({ onChange, onRun, value, label })
  callbacks.current = { onChange, onRun, value, label }

  useEffect(() => {
    if (!host.current) return
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: callbacks.current.value,
        extensions: [
          lineNumbers(), history(), highlightActiveLine(), indentOnInput(), EditorView.lineWrapping,
          sql({ dialect: PostgreSQL }), syntaxHighlighting(classHighlighter),
          EditorState.changeFilter.of(transaction => transaction.newDoc.length <= 40_000),
          language.of(localLabels(callbacks.current.label, prompt)),
          keymap.of([{ key: 'Mod-Enter', run: () => { callbacks.current.onRun(); return true } }, ...historyKeymap, ...defaultKeymap]),
          EditorView.updateListener.of(update => {
            if (update.docChanged && !update.transactions.some(transaction => transaction.annotation(external))) {
              callbacks.current.onChange(update.state.doc.toString())
            }
          }),
        ],
      }),
    })
    view.current = editor
    return () => { editor.destroy(); view.current = null }
  }, [])

  useEffect(() => {
    view.current?.dispatch({ effects: language.reconfigure(localLabels(label, prompt)) })
  }, [label, prompt])

  useEffect(() => {
    const editor = view.current
    if (editor && editor.state.doc.toString() !== value) {
      editor.dispatch({ changes: { from: 0, to: editor.state.doc.length, insert: value }, annotations: external.of(true) })
    }
  }, [value])

  return <div className="editor-host" ref={host} />
}
