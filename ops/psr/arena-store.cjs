'use strict';
// MVP: one transactional, private snapshot in the PSR database. No client writes.
// A row lock serializes all arena requests across processes; replies follow COMMIT.
async function createArenaStore(pool){
  const client=await pool.connect();
  try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(74382516)');
    await client.query('CREATE SCHEMA IF NOT EXISTS arena_v1');
    await client.query(`CREATE TABLE IF NOT EXISTS arena_v1.state (
      singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
      snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
      updated_at timestamptz NOT NULL DEFAULT now()
    )`);
    await client.query("INSERT INTO arena_v1.state(singleton,snapshot) VALUES(true,'{}'::jsonb) ON CONFLICT DO NOTHING");
    await client.query('COMMIT');
  }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
  return Object.freeze({async run(fn){
    const db=await pool.connect();
    try{
      await db.query('BEGIN');
      const {rows}=await db.query('SELECT snapshot FROM arena_v1.state WHERE singleton=true FOR UPDATE');
      if(rows.length!==1)throw Error('Arena state missing');
      const previous=rows[0].snapshot;
      const {response,snapshot}=fn(Object.keys(previous).length?previous:null);
      await db.query('UPDATE arena_v1.state SET snapshot=$1::jsonb,updated_at=now() WHERE singleton=true AND snapshot IS DISTINCT FROM $1::jsonb',[JSON.stringify(snapshot)]);
      await db.query('COMMIT');
      return response;
    }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
  }});
}
module.exports={createArenaStore};
