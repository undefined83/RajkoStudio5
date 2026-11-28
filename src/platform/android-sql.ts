import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite'
import type { SqlExecutor, SqlValue } from './sql'

export async function openAndroidSql(name: string): Promise<SqlExecutor> {
  const sqlite = new SQLiteConnection(CapacitorSQLite)
  await sqlite.checkConnectionsConsistency()
  const connection = await sqlite.createConnection(name, false, 'no-encryption', 1, false)

  try {
    await connection.open()
    await connection.execute('PRAGMA foreign_keys = ON;', false)
  } catch (error) {
    await sqlite.closeConnection(name, false)
    throw error
  }

  return {
    async execute(statement) {
      await connection.execute(statement, false)
    },
    async run(statement, values) {
      await connection.run(statement, values, false)
    },
    async query<Row>(statement: string, values?: SqlValue[]) {
      return ((await connection.query(statement, values)).values ?? []) as Row[]
    },
    async begin() {
      await connection.beginTransaction()
    },
    async commit() {
      await connection.commitTransaction()
    },
    async rollback() {
      await connection.rollbackTransaction()
    },
  }
}
