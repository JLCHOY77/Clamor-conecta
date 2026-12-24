import { AsyncLocalStorage } from 'node:async_hooks';
import type { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

// Translate only SQL syntax, never quoted values, identifiers, or comments.
export function translateSql(sql: string): string {
  let out = '', i = 0, parameter = 0;
  while (i < sql.length) {
    const char = sql[i];
    if (char === "'" || char === '"') {
      const quote = char;
      const escaped = quote === "'" && /(?:^|[^\w])E$/i.test(sql.slice(0, i));
      out += char; i++;
      while (i < sql.length) {
        const c = sql[i++]; out += c;
        if (escaped && c === '\\' && i < sql.length) { out += sql[i++]; continue; }
        if (c === quote) {
          if (sql[i] === quote) { out += sql[i++]; continue; }
          break;
        }
      }
      continue;
    }
    if (sql.startsWith('--', i)) {
      const end = sql.indexOf('\n', i);
      if (end < 0) { out += sql.slice(i); break; }
      out += sql.slice(i, end + 1); i = end + 1; continue;
    }
    if (sql.startsWith('/*', i)) {
      let depth = 1; out += '/*'; i += 2;
      while (i < sql.length && depth) {
        if (sql.startsWith('/*', i)) { depth++; out += '/*'; i += 2; }
        else if (sql.startsWith('*/', i)) { depth--; out += '*/'; i += 2; }
        else out += sql[i++];
      }
      continue;
    }
    const delimiter = char === '$' ? sql.slice(i).match(/^\$(?:[A-Za-z_][\w]*)?\$/)?.[0] : undefined;
    if (delimiter) {
      const end = sql.indexOf(delimiter, i + delimiter.length);
      if (end < 0) { out += sql.slice(i); break; }
      out += sql.slice(i, end + delimiter.length); i = end + delimiter.length; continue;
    }
    out += char === '?' ? `$${++parameter}` : char;
    i++;
  }
  return out;
}

type Transaction = { client: PoolClient; failed: boolean };
const transactions = new AsyncLocalStorage<Transaction>();
let poolPromise: Promise<Pool> | undefined;

export async function getPool(): Promise<Pool> {
  if (!poolPromise) {
    poolPromise = (async () => {
      const { default: pg } = await import('pg');
      let config;
      if (process.env.CLAMOR_DATABASE_URL) {
        const url = new URL(process.env.CLAMOR_DATABASE_URL);
        if (!['postgres:', 'postgresql:'].includes(url.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || process.env.AMPLIFY_BACKEND_BRANCH_ARN) {
          throw new Error('CLAMOR_DATABASE_URL solo admite PostgreSQL local; Amplify utiliza su conector administrado.');
        }
        config = { connectionString: url.href };
      } else {
        const { createDatabaseConnector } = await import('@aws-amplifygen3/db-js');
        config = await createDatabaseConnector().pgConfig();
      }
      return new pg.Pool({
        ...config,
        max: 8,
        connectionTimeoutMillis: 15000,
        idleTimeoutMillis: 30000,
        types: { getTypeParser(oid: number, format?: 'text' | 'binary') {
          if (oid === 20 && format !== 'binary') return (value: string) => {
            const parsed = Number(value);
            if (!Number.isSafeInteger(parsed)) throw new Error('El entero de PostgreSQL excede el rango seguro.');
            return parsed;
          };
          return pg.types.getTypeParser(oid, format);
        } },
      });
    })();
    poolPromise.catch(() => { poolPromise = undefined; });
  }
  return poolPromise;
}

export async function closeDatabase(): Promise<void> {
  const pending = poolPromise;
  poolPromise = undefined;
  if (pending) await (await pending).end();
}

async function execute<Row extends QueryResultRow = Record<string, any>>(sql: string, args: readonly unknown[] = []): Promise<QueryResult<Row>> {
  const connection = transactions.getStore()?.client ?? await getPool();
  try {
    return await connection.query<Row>(translateSql(sql), [...args]);
  } catch (error) {
    const transaction = transactions.getStore();
    if (transaction) transaction.failed = true;
    throw error;
  }
}

export async function query<Row extends QueryResultRow = Record<string, any>>(sql: string, args: readonly unknown[] = []): Promise<Row[]> {
  return (await execute<Row>(sql, args)).rows;
}

export async function withTransaction<T>(operation: () => Promise<T>): Promise<T> {
  const current = transactions.getStore();
  if (current) {
    try { return await operation(); }
    catch (error) { current.failed = true; throw error; }
  }
  const client = await (await getPool()).connect();
  const transaction: Transaction = { client, failed: false };
  try {
    await client.query('BEGIN');
    const result = await transactions.run(transaction, operation);
    if (transaction.failed) throw new Error('Transacción cancelada por una operación fallida.');
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

export type StatementResult<Row = Record<string, any>> = { success: true; results: Row[]; meta: { changes: number } };
export class PostgresStatement {
  readonly sql: string;
  readonly args: readonly unknown[];
  readonly onlyIfChanged: boolean;
  constructor(sql: string, args: readonly unknown[] = []) {
    this.onlyIfChanged = /^\s*INSERT\s+INTO\s+audit\b/i.test(sql) && /\s+WHERE\s+changes\(\)\s*=\s*1\s*$/i.test(sql);
    this.sql = this.onlyIfChanged ? sql.replace(/\s+WHERE\s+changes\(\)\s*=\s*1\s*$/i, '') : sql;
    this.args = args;
  }
  bind(...args: unknown[]): PostgresStatement { return new PostgresStatement(this.onlyIfChanged ? `${this.sql} WHERE changes()=1` : this.sql, args); }
  async all<Row extends QueryResultRow = Record<string, any>>(): Promise<StatementResult<Row>> {
    if (this.onlyIfChanged) throw new Error('La auditoría condicional requiere batch.');
    const result = await execute<Row>(this.sql, this.args);
    return { success: true, results: result.rows, meta: { changes: result.rowCount ?? 0 } };
  }
  async first<Row extends QueryResultRow = Record<string, any>>(column?: string): Promise<Row | null> {
    const row = (await this.all<Row>()).results[0];
    return (column ? row?.[column] : row) ?? null;
  }
  async run(): Promise<StatementResult> { return this.all(); }
}

const instance = {
  prepare(sql: string) { return new PostgresStatement(sql); },
  async batch(statements: PostgresStatement[]): Promise<StatementResult[]> {
    return withTransaction(async () => {
      const results: StatementResult[] = [];
      let changed = 0;
      for (const statement of statements) {
        if (statement.onlyIfChanged && changed !== 1) {
          results.push({ success: true, results: [], meta: { changes: 0 } });
          changed = 0;
          continue;
        }
        const result = await execute(statement.sql, statement.args);
        changed = result.rowCount ?? 0;
        results.push({ success: true, results: result.rows, meta: { changes: changed } });
      }
      return results;
    });
  },
};
export function database() { return instance; }
