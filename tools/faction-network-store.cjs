'use strict';
// Single-process local QA persistence. Atomic replacement on Linux; no multi-writer support.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function openStore(file){
 if(typeof file!=='string'||!path.isAbsolute(file))throw TypeError('absolute store path required');
 const dir=path.dirname(file);
 function load(){
  let raw;try{raw=fs.readFileSync(file,'utf8');}catch(e){if(e.code==='ENOENT')return null;throw e;}
  if(Buffer.byteLength(raw)>4*1024*1024)throw Error('oversize snapshot');
  const envelope=JSON.parse(raw);
  if(envelope.version!==1||typeof envelope.payload!=='string'||hash(envelope.payload)!==envelope.sha256)throw Error('corrupt snapshot');
  const o=JSON.parse(envelope.payload);
  if(!o||o.schema!==1||!o.settings||!o.record||!o.auth||!['left','right'].every(s=>/^[a-f0-9]{64}$/.test(o.auth[s]||'')))throw Error('invalid snapshot');
  return o;
 }
 function save(value){
  const payload=JSON.stringify(value,(_k,v)=>{if(typeof v==='number'&&!Number.isFinite(v))throw Error('nonfinite snapshot');return v;});
  const raw=JSON.stringify({version:1,payload,sha256:hash(payload)});
  if(Buffer.byteLength(raw)>4*1024*1024)throw Error('oversize snapshot');
  const temp=path.join(dir,'.'+path.basename(file)+'.'+crypto.randomBytes(8).toString('hex')+'.tmp');
  let fd=null,renamed=false;
  try{
   fd=fs.openSync(temp,'wx',0o600);fs.writeFileSync(fd,raw,'utf8');fs.fsyncSync(fd);fs.closeSync(fd);fd=null;
   fs.renameSync(temp,file);renamed=true;
   const d=fs.openSync(dir,'r');try{fs.fsyncSync(d);}finally{fs.closeSync(d);}
  }catch(e){if(fd!==null)try{fs.closeSync(fd);}catch{};if(!renamed)try{fs.unlinkSync(temp);}catch{};e.commitUncertain=renamed;throw e;}
 }
 return {load,save};
}
module.exports={openStore,hash};
