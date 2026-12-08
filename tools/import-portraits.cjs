'use strict';
// Copy exact original bytes from a local Git checkout, never recompress.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const source=process.argv[2],manifest=require('../dev/bestiary-source.json');
if(!source)throw Error('Usage: npm run assets -- /path/to/world-in-pieces');
let count=0;for(const p of Object.values(manifest.portraits)){
 const bytes=execFileSync('git',['-C',source,'show',manifest.commit+':'+p.path],{maxBuffer:8*1024*1024});
 const sha=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(sha!==p.blob||bytes.length!==p.bytes)throw Error('Source mismatch '+p.path);
 const dest=path.join(__dirname,'../public',p.path);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);count++;
}console.log('Verified original portraits: '+count);
