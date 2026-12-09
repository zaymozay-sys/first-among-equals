'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),manifest=require('../dev/original-hm/source.json');
for(const [file,record] of Object.entries(manifest.files)){
 const data=fs.readFileSync(process.env.PSR_HM_SOURCE ? path.resolve(process.env.PSR_HM_SOURCE,record.source) : path.join(__dirname,'..',file));const hash=crypto.createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');assert.equal(hash,record.blob,file);
}
console.log('Original HM battle source: '+Object.keys(manifest.files).length+' source blobs match pinned original.');
