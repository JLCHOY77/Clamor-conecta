import test from 'node:test';
import assert from 'node:assert/strict';
import { startTestPostgres } from './helpers/postgres.mjs';

test('PostgreSQL migrations expose the complete application schema', async t => {
  const db = await startTestPostgres(); t.after(db.stop);
  const {rows} = await db.pool.query("SELECT tablename FROM pg_tables WHERE schemaname='public'");
  assert.deepEqual(rows.map(row => row.tablename).sort(), ['audit','branches','intake_confidential','intakes','people','photos','settings','user_branches','users','visits'].sort());
});

test('PostgreSQL enforces integrity and access even for concurrent writes', async t => {
  const db = await startTestPostgres(); t.after(db.stop);
  const q = (sql, values=[]) => db.pool.query(sql, values);
  const stamp = '2026-01-01T00:00:00.000Z';
  await q(`INSERT INTO users VALUES ('a','a@example.test','Admin','admin',1,1,NULL,$1,$1),('b','b@example.test','Admin2','admin',1,1,NULL,$1,$1);`, [stamp]);
  await q(`INSERT INTO branches(id,name,normalized_name,created_at,updated_at) VALUES ('central','Central','central',$1,$1),('other','Otra','otra',$1,$1)`, [stamp]);
  async function person(id,cedula=id) { return q(`INSERT INTO people(id,first_name,last_name,cedula,normalized_cedula,search_text,occupation,created_at,updated_at) VALUES($1,'Ana','Prueba',$2,$2,'ana','Prueba',$3,$3)`, [id,cedula,stamp]); }
  await person('p');
  function visit(id, person_id='p', entry='2026-01-02T10:00:00.000Z', exit=null, branch='central') {
    return q(`INSERT INTO visits(id,person_id,branch_id,entry_at,exit_at,entry_user,created_at,updated_at) VALUES($1,$2,$3,$4,$5,'Admin',$6,$6)`, [id,person_id,branch,entry,exit,stamp]);
  }
  await t.test('cedula normalization and email uniqueness are database invariants', async () => {
    await person('ced1','8-123-456');
    await assert.rejects(person('ced2','8 123456'), /people_cedula_unique/);
    await assert.rejects(q(`INSERT INTO users VALUES('c','A@EXAMPLE.TEST','Otro','viewer',1,0,NULL,$1,$1)`,[stamp]), /users_email_unique/);
  });
  await t.test('simultaneous open admissions in different branches cannot both commit', async () => {
    const results = await Promise.allSettled([visit('open1'), visit('open2','p',undefined,null,'other')]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    assert.match(results.find(r=>r.status==='rejected').reason.message,/open_visit|visits_one_open|overlap_visit/);
  });
  await t.test('closed overlapping admissions are rejected, adjacent ones allowed', async () => {
    await person('history');
    const concurrent = await Promise.allSettled([
      visit('h1','history','2026-02-01T10:00:00Z','2026-02-01T12:00:00Z'),
      visit('h2','history','2026-02-01T11:00:00Z','2026-02-01T13:00:00Z')]);
    assert.equal(concurrent.filter(r=>r.status==='fulfilled').length,1);
    const winner=(await q("SELECT entry_at,exit_at FROM visits WHERE person_id='history'")).rows[0];
    await visit('adjacent','history',winner.exit_at,'2026-02-01T14:00:00Z');
    await assert.rejects(visit('offset','history','2026-02-01T06:30:00-05:00','2026-02-01T06:45:00-05:00'), /overlap_visit/);
  });
  await t.test('dates are checked even on voided imports', async () => {
    for (const entry of ['not-a-date','2999-01-01T00:00:00Z','2026-02-31T00:00:00Z','2026-01-01']) {
      await assert.rejects(q(`INSERT INTO visits(id,person_id,branch_id,entry_at,entry_user,created_at,updated_at,voided_at) VALUES($1,'p','central',$2,'Admin',$3,$3,$3)`, [entry,entry,stamp]), /invalid_visit|future_visit/);
    }
  });
  await t.test('simultaneous administrator demotions preserve one active administrator', async () => {
    const results=await Promise.allSettled([q("UPDATE users SET active=0 WHERE id='a'"),q("UPDATE users SET active=0 WHERE id='b'")]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
    assert.equal((await q("SELECT count(*)::integer AS n FROM users WHERE role='admin' AND active=1")).rows[0].n,1);
    await assert.rejects(q("DELETE FROM users WHERE role='admin' AND active=1"), /last_admin/);
    await q("INSERT INTO users(id,email,name,role,active,can_export,created_at,updated_at) SELECT id,email,name,'admin',1,1,created_at,updated_at FROM users WHERE active=1 ON CONFLICT DO NOTHING");
    await assert.rejects(q("DELETE FROM users WHERE role='admin' AND active=1"), /last_admin/);
  });
  await t.test('audit rows cannot be changed, deleted or truncated', async () => {
    await q(`INSERT INTO audit(id,user_id,user_name,action,entity,entity_id,at) VALUES('au','a','Admin','test','person','p',$1)`,[stamp]);
    await assert.rejects(q("UPDATE audit SET action='hidden'"), /audit_immutable/);
    await assert.rejects(q('DELETE FROM audit'), /audit_immutable/);
    await assert.rejects(q('TRUNCATE audit'), /audit_immutable/);
  });
  await t.test('photos enforce byte length and one current image per person', async () => {
    await assert.rejects(q(`INSERT INTO photos VALUES('large','p',$1,'image/jpeg',409601,$2)`,[Buffer.alloc(409601),stamp]), /photos_size/);
    await assert.rejects(q(`INSERT INTO photos VALUES('mismatch','p',$1,'image/jpeg',2,$2)`,[Buffer.alloc(1),stamp]), /photos_size/);
    await q(`INSERT INTO photos VALUES('photo','p',$1,'image/jpeg',1,$2)`,[Buffer.from([1]),stamp]);
    await assert.rejects(q(`INSERT INTO photos VALUES('second','p',$1,'image/jpeg',1,$2)`,[Buffer.from([1]),stamp]), /photos_person_unique/);
  });
  await t.test('direct data API roles cannot read any application table, even after an accidental grant', async () => {
    const tables=['users','branches','people','visits','audit','settings','user_branches','photos','intakes','intake_confidential'];
    for(const table of tables) {
      assert.equal((await q('SELECT relrowsecurity FROM pg_class WHERE oid=$1::regclass',[table])).rows[0].relrowsecurity,true,table);
      assert.equal((await q("SELECT has_table_privilege('anon',$1,'SELECT') AS allowed",[table])).rows[0].allowed,false);
      assert.equal((await q("SELECT has_table_privilege('authenticated',$1,'SELECT') AS allowed",[table])).rows[0].allowed,false);
    }
    await q('GRANT SELECT ON public.people TO anon');
    const client=await db.pool.connect();
    try {await client.query('SET ROLE anon');assert.equal((await client.query('SELECT * FROM public.people')).rowCount,0);}
    finally {await client.query('RESET ROLE');client.release();}
  });
});

test('zero-duration visits preserve the existing overlap semantics', async t => {
  const db = await startTestPostgres(); t.after(db.stop);
  await db.pool.query(`INSERT INTO branches(id,name,normalized_name,created_at,updated_at) VALUES('b','B','b','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z');
    INSERT INTO people(id,first_name,last_name,cedula,normalized_cedula,search_text,occupation,created_at,updated_at) VALUES('p','A','B','p','p','a','x','2026-01-01T00:00:00Z','2026-01-01T00:00:00Z');`);
  const insert=(id,start,end)=>db.pool.query("INSERT INTO visits(id,person_id,branch_id,entry_at,exit_at,entry_user,created_at,updated_at) VALUES($1,'p','b',$2,$3,'x',$2,$2)",[id,start,end]);
  await insert('range','2026-01-02T10:00:00Z','2026-01-02T12:00:00Z');
  await assert.rejects(insert('point','2026-01-02T11:00:00Z','2026-01-02T11:00:00Z'),/overlap_visit/);
  await insert('boundary','2026-01-02T12:00:00Z','2026-01-02T12:00:00Z');
});
