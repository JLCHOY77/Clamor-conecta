import { drizzle } from 'drizzle-orm/node-postgres';
import { getPool } from './postgres';
import * as schema from './schema';
export async function getDb() { return drizzle({ client: await getPool(), schema }); }
