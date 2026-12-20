import * as duckdb from '@duckdb/duckdb-wasm';
import { DataType, Table, type RecordBatch } from 'apache-arrow';
import mvpWasm from '@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url';
import mvpWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url';
import ehWasm from '@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url';
import ehWorker from '@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url';
import { CONFIG } from '../config';
import { blobWorker } from '../blobWorker';
import { DataLoadError, type DataSource, type QueryResult, type Row } from './types';
import { quoteIdent, summarizeSchema, type ColumnStats } from './schemaSummary';

const abs = (u: string) => new URL(u, location.href).href;
let dbPromise: Promise<duckdb.AsyncDuckDB> | null = null;
let loads = 0;

function getDb(): Promise<duckdb.AsyncDuckDB> {
  dbPromise ??= (async () => {
    const bundle = await duckdb.selectBundle({
      // absolute, because a blob: worker cannot resolve relative paths
      mvp: { mainModule: abs(mvpWasm), mainWorker: mvpWorker },
      eh: { mainModule: abs(ehWasm), mainWorker: ehWorker },
    });
    const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), blobWorker(bundle.mainWorker!, 'classic'));
    await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
    return db;
  })();
  return dbPromise;
}

function normalize(v: unknown, type: DataType): unknown {
  if (v === null || v === undefined) return null;
  if (typeof v === 'bigint') return Number.isSafeInteger(Number(v)) ? Number(v) : v.toString();
  if (DataType.isDate(type)) return new Date(Number(v)).toISOString().slice(0, 10);
  if (DataType.isTimestamp(type)) return new Date(Number(v)).toISOString().replace('.000Z', 'Z');
  if (DataType.isDecimal(type)) return Number(String(v)) / 10 ** (type as { scale: number }).scale;
  if (typeof v === 'object') return String(v);
  return v;
}

function toResult(table: Table): QueryResult {
  const fields = table.schema.fields;
  // SELECT a.x, b.x gives two columns named x; rename the repeats so no value is overwritten.
  const seen = new Map<string, number>();
  const columns = fields.map((f) => {
    const n = (seen.get(f.name) ?? 0) + 1;
    seen.set(f.name, n);
    return n === 1 ? f.name : `${f.name}_${n}`;
  });
  const rows: Row[] = new Array(table.numRows);
  const vectors = fields.map((_, i) => table.getChildAt(i)!);
  for (let r = 0; r < table.numRows; r++) {
    const row: Row = {};
    for (let c = 0; c < fields.length; c++) row[columns[c]] = normalize(vectors[c].get(r), fields[c].type);
    rows[r] = row;
  }
  return { columns, rows, rowCount: table.numRows };
}

class SqlTimeout extends Error {}

/** Runs a model-written query with a time limit and a row limit, so one bad query cannot hang or crash the page. */
async function runLimited(conn: duckdb.AsyncDuckDBConnection, sql: string): Promise<QueryResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new SqlTimeout()), CONFIG.sqlTimeoutMs); });
  const collect = async () => {
    const reader = await conn.send(sql, true);
    const batches: RecordBatch[] = [];
    let n = 0;
    for await (const b of reader) {
      batches.push(b);
      n += b.numRows;
      if (n > CONFIG.maxResultRows) break;
    }
    const r = toResult(batches.length ? new Table(batches) : new Table(reader.schema));
    if (n <= CONFIG.maxResultRows) return r;
    return { ...r, rows: r.rows.slice(0, CONFIG.maxResultRows), rowCount: CONFIG.maxResultRows, truncated: true };
  };
  try {
    return await Promise.race([collect(), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

const headerOnly = (head: string) => {
  const nl = head.search(/\r\n|\n|\r/); // old Mac files end lines with \r only
  return nl === -1 || head.slice(nl + 1).trim() === '';
};

export async function loadCsv(file: File | { name: string; text: string }): Promise<DataSource> {
  const size = file instanceof File ? file.size : file.text.length;
  if (size > CONFIG.maxCsvBytes) throw new DataLoadError('The file is larger than 50 MB.');
  const bytes = file instanceof File ? new Uint8Array(await file.arrayBuffer()) : new TextEncoder().encode(file.text);
  if (bytes.length > CONFIG.maxCsvBytes) throw new DataLoadError('The file is larger than 50 MB.');
  const head = new TextDecoder().decode(bytes.subarray(0, 1 << 20));
  if (head.trim() === '') throw new DataLoadError('The file is empty.');
  if (headerOnly(head)) throw new DataLoadError('The file has a header but no rows.');

  const fileName = `upload_${++loads}.csv`;
  let db!: duckdb.AsyncDuckDB;
  let conn!: duckdb.AsyncDuckDBConnection;
  const open = async () => {
    db = await getDb();
    await db.registerFileBuffer(fileName, bytes.slice()); // a copy: the buffer is handed to the worker
    conn = await db.connect();
    try {
      await conn.query(`CREATE OR REPLACE TABLE upload AS SELECT * FROM read_csv_auto('${fileName}', sample_size = -1, null_padding = true)`);
    } finally {
      await db.dropFile(fileName); // the table holds the data now; free the worker's copy of the file
    }
    // The AI queries a view, so a DELETE or UPDATE it writes fails instead of changing the user's data.
    await conn.query('CREATE OR REPLACE VIEW data AS SELECT * FROM upload');
  };
  try {
    await open();
  } catch (e) {
    throw new DataLoadError(`Could not read this CSV: ${(e as Error).message}`);
  }
  const run = async (sql: string) => toResult(await conn.query(sql));
  const rowCount = Number((await run('SELECT count(*) AS n FROM data')).rows[0].n);
  if (rowCount === 0) throw new DataLoadError('The file has no rows.');

  const summary = await run('SUMMARIZE data');
  const stats: ColumnStats[] = [];
  for (const s of summary.rows) {
    const name = String(s.column_name);
    const type = String(s.column_type);
    const col: ColumnStats = { name, type, nullPct: Number(s.null_percentage ?? 0), min: String(s.min), max: String(s.max) };
    if (type === 'VARCHAR' && stats.length < 40) {
      const top = await run(`SELECT ${quoteIdent(name)} AS v FROM data WHERE ${quoteIdent(name)} IS NOT NULL GROUP BY 1 ORDER BY count(*) DESC LIMIT 5`);
      col.top = top.rows.map((r) => String(r.v));
    }
    stats.push(col);
  }
  const sample = (await run('SELECT * FROM data LIMIT 5')).rows;
  const schemaText = summarizeSchema(stats, sample, rowCount);

  return {
    label: `${file.name} · ${rowCount.toLocaleString('en-US')} rows · ${stats.length} columns`,
    describe: async () => schemaText,
    async query(sql) {
      try {
        return await runLimited(conn, sql);
      } catch (e) {
        if (!(e instanceof SqlTimeout)) throw e;
        // A busy DuckDB worker cannot be interrupted, so restart it and load the file again.
        const old = db;
        dbPromise = null;
        await old.terminate();
        await open();
        throw new Error(`The query took longer than ${Math.round(CONFIG.sqlTimeoutMs / 1000)} s and was stopped. Try a simpler query.`);
      }
    },
    fullTableCsv: async () => {
      const out = `export_${loads}.csv`;
      await conn.query(`COPY data TO '${out}' (HEADER, DELIMITER ',')`);
      const buf = await db.copyFileToBuffer(out);
      await db.dropFile(out);
      return new TextDecoder().decode(buf);
    },
  };
}
