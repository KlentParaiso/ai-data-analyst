import { CONFIG } from '../config';
import { LimitError } from '../llm/types';
import type { DataSource, QueryResult } from './types';

/** The read-only demo database on Supabase; every query goes through the demo-sql function. */
export function createPostgresDemoSource(fetchFn: typeof fetch = (...a) => fetch(...a)): DataSource {
  const post = async (body: object) => {
    let res: Response;
    try {
      res = await fetchFn(CONFIG.demoSqlUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    } catch {
      throw new Error('Could not reach the demo database. Check your internet connection and try again.');
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 429) throw new LimitError(data.reason ?? 'global');
    if (!res.ok) throw new Error(data.error ?? `The demo database had a problem (${res.status}). Try again in a moment.`);
    return data;
  };
  return {
    label: 'Demo database · Postgres · 3 tables',
    dialect: 'postgres',
    previewSql: 'select * from demo.orders order by id limit 5',
    describe: async () => (await post({ describe: true })).schema,
    query: async (sql): Promise<QueryResult> => {
      const d = await post({ sql });
      return { columns: d.columns, rows: d.rows, rowCount: d.rowCount, truncated: d.truncated };
    },
    fullTableCsv: async () => null,
  };
}
