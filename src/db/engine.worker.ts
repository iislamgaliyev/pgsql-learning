import { PGlite } from '@electric-sql/pglite'
import { worker } from '@electric-sql/pglite/worker'

self.addEventListener('message', async (event: MessageEvent) => {
  if (event.data?.type !== 'prepare-database') return
  // The WASM loader can reject a background fetch before its readiness
  // promise settles. Report that failure while bootstrapping the database.
  const onLoadRejection = (error: PromiseRejectionEvent) => {
    error.preventDefault()
    self.postMessage({ type: 'database-prepare-failed' })
  }
  self.addEventListener('unhandledrejection', onLoadRejection)
  try {
    const db = await PGlite.create('memory://', {
      startParams: [...PGlite.defaultStartParams, '-c', 'timezone=UTC', '-c', 'max_parallel_workers_per_gather=0'],
    })
    await db.exec(event.data.fixture)
    self.addEventListener('message', function attach(message: MessageEvent) {
      if (message.data?.type !== 'attach-database') return
      self.removeEventListener('message', attach)
      worker({ async init() { return db } })
    })
    self.postMessage({ type: 'database-prepared' })
  } catch {
    self.postMessage({ type: 'database-prepare-failed' })
  } finally {
    self.removeEventListener('unhandledrejection', onLoadRejection)
  }
})
