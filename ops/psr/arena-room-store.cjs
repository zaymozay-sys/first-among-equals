'use strict';
// Isolated candidate; never wired to live runtime. All writers use the same
// advisory lock: shared for one room, exclusive for membership/lifecycle.
const assert=require('node:assert/strict'),{isDeepStrictEqual}=require('node:util'),{archiveCompleted,history}=require('./arena-result-archive.cjs');
function split(s){
 if(!s)return {meta:{version:1,waiting:[],invites:[],choices:[]},members:[],rooms:[]};
 if(s.version!==1||!Array.isArray(s.rooms)||!Array.isArray(s.queue?.active))throw Error('unsupported arena snapshot');
 const rooms=s.rooms.map((item,ord)=>({id:item.room.id,ord,item}));
 const ids=new Map(rooms.map(r=>[r.id,r.item.room.players]));
 if(ids.size!==rooms.length)throw Error('duplicate room');
 const members=s.queue.active.map(([account,id],ord)=>({account,id,ord}));
 if(new Set(members.map(m=>m.account)).size!==members.length||members.some(m=>!ids.get(m.id)?.includes(m.account)))throw Error('invalid membership');
 return {meta:{version:1,waiting:s.queue.waiting,invites:s.queue.invites,choices:s.choices},members,rooms};
}
function join(meta,members,rooms){
 return {version:1,queue:{waiting:meta.waiting,invites:meta.invites,active:members.map(m=>[m.account,m.id])},choices:meta.choices,rooms:rooms.map(r=>r.item)};
}
async function createRoomStore(pool){
 if(process.env.WIP_LOAD_DATABASE!=='disposable')throw Error('disposable room store only');
 const c=await pool.connect();
 try{
  const {rows:[id]}=await c.query('SELECT current_database() AS db,current_user AS role');
  if(id.db!=='wip_pvp_load_qa'||id.role!=='wip_pvp_load_qa')throw Error('wrong database');
  await c.query('BEGIN');
  await c.query('SELECT pg_advisory_xact_lock(74382517)');
  await c.query('CREATE SCHEMA IF NOT EXISTS arena_v2');
  await c.query('CREATE TABLE IF NOT EXISTS arena_v2.meta(singleton boolean PRIMARY KEY CHECK(singleton),data jsonb NOT NULL)');
  await c.query('CREATE TABLE IF NOT EXISTS arena_v2.rooms(id text PRIMARY KEY,ord integer NOT NULL UNIQUE,item jsonb NOT NULL)');
  await c.query('CREATE TABLE IF NOT EXISTS arena_v2.members(account text PRIMARY KEY,id text NOT NULL REFERENCES arena_v2.rooms(id),ord integer NOT NULL UNIQUE)');
  await c.query("INSERT INTO arena_v2.meta VALUES(true,'{\"version\":1,\"waiting\":[],\"invites\":[],\"choices\":[]}'::jsonb) ON CONFLICT DO NOTHING");
  await c.query('CREATE TABLE IF NOT EXISTS arena_v2.results(id text PRIMARY KEY,left_account text NOT NULL,right_account text NOT NULL,payload jsonb NOT NULL,CHECK(left_account<>right_account))');
  await c.query('CREATE INDEX IF NOT EXISTS results_left_idx ON arena_v2.results(left_account)');
  await c.query('CREATE INDEX IF NOT EXISTS results_right_idx ON arena_v2.results(right_account)');
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e;}finally{c.release();}
 async function tx(shared,fn){
  const db=await pool.connect();
  try{await db.query('BEGIN');await db.query(shared?'SELECT pg_advisory_xact_lock_shared(74382517)':'SELECT pg_advisory_xact_lock(74382517)');const result=await fn(db);await db.query('COMMIT');return result;}
  catch(e){await db.query('ROLLBACK').catch(()=>{});throw e;}finally{db.release();}
 }
 async function readAll(db){
  const {rows:[m]}=await db.query('SELECT data FROM arena_v2.meta WHERE singleton=true');
  const {rows:members}=await db.query('SELECT account,id,ord FROM arena_v2.members ORDER BY ord');
  const {rows:rooms}=await db.query('SELECT id,ord,item FROM arena_v2.rooms ORDER BY ord');
  return join(m.data,members,rooms);
 }
 async function writeAll(db,s){
  const {meta,members,rooms}=split(s);
  await db.query('DELETE FROM arena_v2.members');
  await db.query('DELETE FROM arena_v2.rooms');
  await db.query('INSERT INTO arena_v2.rooms(id,ord,item) SELECT id,ord,item FROM jsonb_to_recordset($1::jsonb) AS x(id text,ord integer,item jsonb)',[JSON.stringify(rooms)]);
  await db.query('INSERT INTO arena_v2.members(account,id,ord) SELECT account,id,ord FROM jsonb_to_recordset($1::jsonb) AS x(account text,id text,ord integer)',[JSON.stringify(members)]);
  await db.query('UPDATE arena_v2.meta SET data=$1::jsonb WHERE singleton=true',[JSON.stringify(meta)]);
 }
 return Object.freeze({
  async run(fn){return tx(false,async db=>{const previous=await readAll(db),{response,snapshot,completed}=fn(structuredClone(previous));await archiveCompleted(db,completed);if(!isDeepStrictEqual(previous,snapshot))await writeAll(db,snapshot);return response;});},
  async history(user){const db=await pool.connect();try{return await history(db,user);}finally{db.release();}},
  async exportSnapshot(){return tx(false,readAll);},
  async importSnapshot(s){return tx(false,async db=>{await writeAll(db,s);assert.deepEqual(await readAll(db),s);});},
  async readRoom(user){const db=await pool.connect();try{const {rows:[r]}=await db.query('SELECT r.item FROM arena_v2.members m JOIN arena_v2.rooms r ON r.id=m.id WHERE m.account=$1',[user]);return r?.item??null;}finally{db.release();}},
  async runRoom(user,fn){return tx(true,async db=>{
   const {rows:[r]}=await db.query('SELECT r.id,r.item FROM arena_v2.members m JOIN arena_v2.rooms r ON r.id=m.id WHERE m.account=$1 FOR UPDATE OF r',[user]);
   if(!r)return null;
   const {rows:members}=await db.query('SELECT account,id,ord FROM arena_v2.members WHERE id=$1 ORDER BY ord',[r.id]);
   const scoped=join({waiting:[],invites:[],choices:[]},members,[r]);
   const original=structuredClone(scoped);
   const result=fn(scoped);
   if(!result)return null;
   const {response,snapshot,completed}=result;
   // Fast path must not create/delete a room, change membership, or queue.
   assert.deepEqual(snapshot.queue,original.queue);assert.deepEqual(snapshot.choices,[]);
   assert.equal(snapshot.rooms.length,1);assert.deepEqual(snapshot.rooms[0].room,original.rooms[0].room);
   await archiveCompleted(db,completed);
   await db.query('UPDATE arena_v2.rooms SET item=$2::jsonb WHERE id=$1 AND item IS DISTINCT FROM $2::jsonb',[r.id,JSON.stringify(snapshot.rooms[0])]);
   return response;
  });}
 });
}
module.exports={split,join,createRoomStore};
