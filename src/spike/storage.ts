import type { SqlExecutor } from '../platform/sql'

export interface DatabaseReport {
  foreignKeys: boolean
  rejectedInvalidReference: boolean
  rolledBack: boolean
}

export interface SpikeStorage {
  readMarker(): Promise<string | null>
  saveMarker(marker: string): Promise<void>
  checkDatabase?: () => Promise<DatabaseReport>
}

export function createPreviewStorage(): SpikeStorage {
  let marker = '2026-09-10T08:30:00.000Z'
  return {
    async readMarker() {
      return marker
    },
    async saveMarker(value) {
      marker = value
    },
  }
}

export async function createNativeStorage(sql: SqlExecutor): Promise<SpikeStorage> {
  await sql.execute(`
    CREATE TABLE IF NOT EXISTS spike_marker (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      stamp TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS spike_parent (id INTEGER PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS spike_child (
      id INTEGER PRIMARY KEY,
      parent_id INTEGER NOT NULL REFERENCES spike_parent(id) ON DELETE RESTRICT
    );
  `)

  return {
    async readMarker() {
      const [row] = await sql.query<{ stamp: string }>('SELECT stamp FROM spike_marker WHERE id = 1;')
      return row?.stamp ?? null
    },
    async saveMarker(marker) {
      await sql.run('INSERT OR REPLACE INTO spike_marker (id, stamp) VALUES (1, ?);', [marker])
    },
    async checkDatabase() {
      const [setting] = await sql.query<{ foreign_keys: number }>('PRAGMA foreign_keys;')
      const probeRows = async () => {
        const [row] = await sql.query<{ parents: number; children: number }>(`
          SELECT (SELECT COUNT(*) FROM spike_parent) AS parents,
                 (SELECT COUNT(*) FROM spike_child) AS children;
        `)
        return row
      }

      let wroteBoth = false
      await sql.begin()
      try {
        await sql.run('INSERT INTO spike_parent (id) VALUES (?);', [1])
        await sql.run('INSERT INTO spike_child (id, parent_id) VALUES (?, ?);', [1, 1])
        const written = await probeRows()
        wroteBoth = written?.parents === 1 && written.children === 1
      } finally {
        await sql.rollback()
      }

      const remaining = await probeRows()
      let rejectedInvalidReference = false
      await sql.begin()
      try {
        await sql.run('INSERT INTO spike_child (id, parent_id) VALUES (?, ?);', [1, 999])
      } catch (error) {
        if (!/FOREIGN KEY/i.test(String(error))) throw error
        rejectedInvalidReference = true
      } finally {
        await sql.rollback()
      }

      return {
        foreignKeys: setting?.foreign_keys === 1,
        rejectedInvalidReference,
        rolledBack: wroteBoth && remaining?.parents === 0 && remaining.children === 0,
      }
    },
  }
}
