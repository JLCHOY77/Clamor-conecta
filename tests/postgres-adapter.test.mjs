import test from 'node:test';
import assert from 'node:assert/strict';
import { translateSql } from '../db/postgres.ts';

test('SQL placeholders are bound, not replaced inside SQL literals or comments', () => {
  const sql = `SELECT '?' as literal, "?" as identifier, $$?$$ as body, $tag$?$tag$ as tagged, ? as bound -- ?\n/* ? /* ? */ ? */ WHERE x=? AND y='it''s ?'`;
  assert.equal(translateSql(sql), `SELECT '?' as literal, "?" as identifier, $$?$$ as body, $tag$?$tag$ as tagged, $1 as bound -- ?\n/* ? /* ? */ ? */ WHERE x=$2 AND y='it''s ?'`);
});

test('SQL escaped strings and repeated values preserve bind positions', () => {
  assert.equal(translateSql("SELECT E'it\\'s ?', ?, 'ordinary?', ?"), "SELECT E'it\\'s ?', $1, 'ordinary?', $2");
  assert.equal(translateSql('SELECT $1::integer + $2::integer'), 'SELECT $1::integer + $2::integer');
});

test('adapter commits batches atomically, binds binary values, and audits only changed rows', async t => {
  const { startTestPostgres } = await import('./helpers/postgres.mjs');
  const { database, query, withTransaction } = await import('../db/postgres.ts');
  const instance = await startTestPostgres(); t.after(instance.stop);
  const db = database();
  const stmt=(sql,...args)=>db.prepare(sql).bind(...args);
  await db.batch([
    stmt("INSERT INTO branches(id,name,normalized_name,created_at,updated_at) VALUES(?,?,?,?,?)",'b','B','b','t','t'),
    stmt("INSERT INTO audit(id,user_id,user_name,action,entity,entity_id,at) VALUES(?,?,?,?,?,?,?)",'one','u','U','create','branch','b','t')]);
  assert.equal((await stmt('SELECT COUNT(*) AS n FROM branches').first()).n,1);
  await assert.rejects(db.batch([
    stmt("INSERT INTO branches(id,name,normalized_name,created_at,updated_at) VALUES('rollback','R','r','t','t')"),
    stmt("INSERT INTO branches(id,name,normalized_name,created_at,updated_at) VALUES('b','Duplicate','duplicate','t','t')")]), /duplicate/);
  assert.equal(await stmt("SELECT id FROM branches WHERE id='rollback'").first(),null);
  const audit=(id)=>stmt('INSERT INTO audit(id,user_id,user_name,action,entity,entity_id,at) SELECT ?,?,?,?,?,?,? WHERE changes()=1',id,'u','U','update','branch','b','t');
  const unchanged=await db.batch([stmt("UPDATE branches SET address='none' WHERE id='missing'"),audit('skip')]);
  assert.equal(unchanged[0].meta.changes,0);
  assert.equal(unchanged[1].meta.changes,0);
  assert.equal(await stmt("SELECT id FROM audit WHERE id='skip'").first(),null);
  const changed=await db.batch([stmt("UPDATE branches SET address=? WHERE id=?",'literal ?; DROP TABLE people','b'),audit('saved')]);
  assert.equal(changed[0].meta.changes,1);
  assert.equal((await stmt("SELECT id FROM audit WHERE id='saved'").first()).id,'saved');
  assert.equal((await query('SELECT ?::bytea AS bytes',[Buffer.from([0,1,255])]))[0].bytes.toString('hex'),'0001ff');
  await assert.rejects(withTransaction(async()=>{
    await query("UPDATE branches SET address='rollback outer' WHERE id='b'");
    try { await withTransaction(async()=>{throw new Error('inner failure');}); } catch {}
  }), /Transacción cancelada/);
  assert.equal((await stmt("SELECT address FROM branches WHERE id='b'").first()).address,'literal ?; DROP TABLE people');
});
