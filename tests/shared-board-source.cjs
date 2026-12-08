const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const manifest=require('../dev/board-surface-source.json');
for(const [p,sha] of Object.entries(manifest.files)){const b=fs.readFileSync(path.join(__dirname,'..',p));assert.equal(crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),sha,p);}
console.log('Pinned common browser board files: byte identity verified.');
