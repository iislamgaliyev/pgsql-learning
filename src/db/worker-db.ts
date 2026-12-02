import { PGliteWorker } from '@electric-sql/pglite/worker'
import EngineWorker from './engine.worker?worker'
import type { Database, SqlResult } from './contracts'

const loadFailure = 'PostgreSQL could not load. Retry to start a fresh database.'
const queryTimeout = 'The query took too long. PostgreSQL stopped and the database needs to be restarted.'

export class WorkerDatabase implements Database {
  private engine: Worker
  private client: PGliteWorker | undefined
  private active: { fail(error: Error): void } | undefined
  private stopped = false

  constructor(private fixture: string) {
    if (!window.isSecureContext || typeof Worker === 'undefined' ||
        typeof WebAssembly === 'undefined' || typeof BroadcastChannel === 'undefined' || !navigator.locks) {
      throw new Error('This browser cannot start PostgreSQL here. Open the course in a current browser using HTTPS or localhost.')
    }
    this.engine = new EngineWorker({ name: 'pgsql-learning' })
    this.engine.addEventListener('error', event => {
      event.preventDefault()
      this.stop(new Error(loadFailure))
    })
  }

  private async operation<T>(request: () => Promise<T>, timeout: number, timeoutMessage: string): Promise<T> {
    if (this.stopped) throw new Error('The database has stopped. Reset the database to start again.')
    if (this.active) throw new Error('PostgreSQL is already running an operation.')

    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const interrupted = new Promise<never>((_, reject) => {
        this.active = { fail: reject }
        timer = setTimeout(() => this.stop(new Error(timeoutMessage)), timeout)
      })
      return await Promise.race([request(), interrupted])
    } finally {
      clearTimeout(timer)
      this.active = undefined
    }
  }

  private stop(error: Error) {
    if (this.stopped) return
    this.stopped = true
    this.active?.fail(error)
    if (this.client) void this.client.close()
    else this.engine.terminate()
  }

  get closed() { return this.stopped }

  ready() {
    return this.operation(async () => {
      // Finish WASM startup before attaching the PGlite client. The native
      // worker can then be stopped cleanly during fixture loading.
      await new Promise<void>((resolve, reject) => {
        const prepared = (event: MessageEvent) => {
          if (event.data?.type === 'database-prepared') resolve()
          else if (event.data?.type === 'database-prepare-failed') reject(new Error(loadFailure))
          else return
          this.engine.removeEventListener('message', prepared)
        }
        this.engine.addEventListener('message', prepared)
        this.engine.postMessage({ type: 'prepare-database', fixture: this.fixture })
      })
      if (this.stopped) return
      this.client = new PGliteWorker(this.engine, { id: crypto.randomUUID() })
      this.engine.postMessage({ type: 'attach-database' })
      await this.client.waitReady
    }, 25_000, 'PostgreSQL did not finish loading. Retry to load a fresh database.').catch(error => {
      this.stop(error instanceof Error ? error : new Error(loadFailure))
      throw error
    })
  }

  private readyClient() {
    if (!this.client) throw new Error('PostgreSQL is still starting.')
    return this.client
  }

  query(sql: string, params?: unknown[]): Promise<SqlResult> {
    return this.operation(
      () => this.readyClient().query<unknown[]>(sql, params, { rowMode: 'array' }),
      5_000, queryTimeout,
    )
  }

  exec(sql: string): Promise<SqlResult[]> {
    return this.operation(
      () => this.readyClient().exec(sql, { rowMode: 'array' }) as Promise<SqlResult[]>,
      5_000, queryTimeout,
    )
  }

  async close() {
    this.stop(new Error('Operation stopped.'))
  }
}
