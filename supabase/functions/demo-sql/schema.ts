type Run = (sql: string) => Promise<Record<string, unknown>[]>;

/** Tables, columns, row counts, a few example rows and the links between tables, for the AI's system prompt. */
export async function describeDemo(run: Run): Promise<string> {
  const cols = await run(
    "select table_name::text t, column_name::text c, data_type::text d from information_schema.columns where table_schema = 'demo' order by table_name, ordinal_position",
  );
  const tables = [...new Set(cols.map((r) => String(r.t)))];
  const lines = [`Postgres database, schema demo (read-only): ${tables.length} tables.`];
  for (const t of tables) {
    const [{ n }] = await run(`select count(*)::int n from demo."${t}"`);
    const sample = await run(`select row_to_json(x)::text j from (select * from demo."${t}" order by 1 limit 3) x`);
    lines.push(`- demo.${t} (${n} rows): ${cols.filter((r) => r.t === t).map((r) => `${r.c} ${r.d}`).join(', ')}`);
    lines.push(`  e.g. ${sample.map((r) => r.j).join('; ')}`);
  }
  const links = await run(
    "select conrelid::regclass::text t, pg_get_constraintdef(oid) d from pg_constraint where contype = 'f' and connamespace = 'demo'::regnamespace order by 1, 2",
  );
  lines.push('Links between tables:', ...links.map((r) => `- ${String(r.t).replace(/^(demo\.)?/, 'demo.')}: ${r.d}`));
  return lines.join('\n');
}
