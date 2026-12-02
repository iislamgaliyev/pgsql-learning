export interface SqlResult {
  rows: unknown[][]
  fields: { name: string; dataTypeID: number }[]
  affectedRows?: number
  command?: string
}
export interface Database {
  query(sql: string, params?: unknown[], options?: { rowMode: 'array' }): Promise<SqlResult>
  exec(sql: string, options?: { rowMode: 'array' }): Promise<SqlResult[]>
  close(): Promise<void>
}
export type OpenDatabase = (fixture: string) => Promise<Database>

export function sqlError(error: unknown): string {
  if (!(error instanceof Error)) return String(error)
  const { code, detail, hint } = error as Error & { code?: string; detail?: string; hint?: string }
  return [error.message, detail, hint, code && 'SQLSTATE ' + code].filter(Boolean).join('\n')
}
