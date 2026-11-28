export type SqlValue = string | number | null

export interface SqlExecutor {
  execute(statement: string): Promise<void>
  run(statement: string, values: SqlValue[]): Promise<void>
  query<Row>(statement: string, values?: SqlValue[]): Promise<Row[]>
  begin(): Promise<void>
  commit(): Promise<void>
  rollback(): Promise<void>
}
