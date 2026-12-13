'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {version,releaseDate}=require('../package.json');
assert.match(version,/^\d\.\d\.\d$/);
assert.match(releaseDate,/^\d\d\.\d\d\.\d{4}$/);
for(const file of ['README.md','CHANGELOG.md','RELEASE.md'])assert.ok(fs.readFileSync(file,'utf8').includes('равных '+version),file);
if(process.argv[2]){
 const dir=process.argv[2],client=JSON.parse(fs.readFileSync(dir+'/package.json'));
 assert.equal(client.version,version);assert.equal(client.releaseDate,releaseDate);
 const dist=dir+'/original-battle-dist/';
 assert.deepEqual(JSON.parse(fs.readFileSync(dist+'version.json')),{v:version,date:releaseDate});
 const js=fs.readFileSync(dist+'js/version.js','utf8');
 assert.ok(js.includes("GAME_VERSION = '"+version+"'")&&js.includes("GAME_UPDATED = '"+releaseDate+"'"));
}
console.log('ПСР',version,releaseDate);
