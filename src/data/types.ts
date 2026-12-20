export type Row = Record<string, unknown>;
/** truncated: the query returned more rows than CONFIG.maxResultRows and was cut off there. */
export type QueryResult = { columns: string[]; rows: Row[]; rowCount: number; truncated?: boolean };

export interface DataSource {
  /** e.g. "sales.csv · 12,400 rows · 8 columns" */
  label: string;
  /** Schema summary text for the system prompt. */
  describe(): Promise<string>;
  /** Full result of one SQL statement. */
  query(sql: string): Promise<QueryResult>;
  /** Whole dataset as CSV for Python's df; null when not available. */
  fullTableCsv(): Promise<string | null>;
}

export class DataLoadError extends Error {
  name = 'DataLoadError';
}
