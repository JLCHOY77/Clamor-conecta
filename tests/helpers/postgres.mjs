import EmbeddedPostgres from 'embedded-postgres';
import pg from 'pg';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { closeDatabase } from '../../db/postgres.ts';

export async function startTestPostgres({ migrate = true } = {}) {
  const server = net.createServer();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  const directory = await mkdtemp(join(tmpdir(), 'clamor-postgres-'));
  const password = randomBytes(24).toString('hex');
  const postgres = new EmbeddedPostgres({ databaseDir: join(directory, 'data'), port, user: 'postgres', password, persistent: false,
    authMethod: 'scram-sha-256', postgresFlags: ['-h', '127.0.0.1', '-k', directory], onLog() {}, onError() {} });
  let pool;
  let stopped = false;
  async function stop() {
    if (stopped) return;
    stopped = true;
    await closeDatabase();
    if (pool) await pool.end();
    await postgres.stop();
    await rm(directory, { recursive: true, force: true });
  }
  try {
    await postgres.initialise();
    await postgres.start();
    const url = `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`;
    pool = new pg.Pool({ connectionString: url, max: 12 });
    await pool.query('CREATE SCHEMA extensions; CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN;');
    if (migrate) {
      const folder = fileURLToPath(new URL('../../migrations/', import.meta.url));
      for (const name of (await readdir(folder)).filter(name => name.endsWith('.sql')).sort()) {
        await pool.query(await readFile(join(folder, name), 'utf8'));
      }
    }
    process.env.CLAMOR_DATABASE_URL = url;
    return { url, pool, stop };
  } catch (error) {
    await stop().catch(() => {});
    throw error;
  }
}
