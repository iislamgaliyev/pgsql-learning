// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { emptyProgress, storageKey } from '../src/progress'
import { ProgressProvider, useProgress } from '../src/progress-context'

function Probe() {
  const { progress, storageMessage, update } = useProgress()
  return <><span>{progress.theme}</span><p>{storageMessage}</p>
    <button onClick={() => update(value => ({ ...value, theme: 'dark' }))}>Use dark theme</button></>
}

beforeEach(() => {
  localStorage.clear()
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: () => ({
    matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }) })
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

test('recovers from malformed local storage', () => {
  localStorage.setItem(storageKey, '{')
  render(<ProgressProvider><Probe /></ProgressProvider>)
  expect(screen.getByText('system')).toBeDefined()
  expect(screen.getByText(/saved progress could not be read/i)).toBeDefined()
})

test('commits changes and applies storage events from other tabs', () => {
  render(<ProgressProvider><Probe /></ProgressProvider>)
  act(() => screen.getByRole('button').click())
  expect(JSON.parse(localStorage.getItem(storageKey)!).theme).toBe('dark')
  const updated = JSON.stringify({ ...emptyProgress(), theme: 'light' })
  act(() => window.dispatchEvent(new StorageEvent('storage', { key: storageKey, newValue: updated })))
  expect(screen.getByText('light')).toBeDefined()
})

test('keeps progress usable when writes fail', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError') })
  render(<ProgressProvider><Probe /></ProgressProvider>)
  act(() => screen.getByRole('button').click())
  expect(screen.getByText('dark')).toBeDefined()
  expect(screen.getByText(/browser storage is unavailable/i)).toBeDefined()
})
