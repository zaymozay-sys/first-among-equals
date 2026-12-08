'use strict';
// Reassemble immutable PNG originals and render full-resolution game copies.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict'),cp=require('node:child_process');
const root=path.join(__dirname,'..'),manifest=require('../dev/art-originals/manifest.json');
module.exports=function buildArenaArt(out){
 const dest=path.join(out,'art','psr');fs.mkdirSync(dest,{recursive:true});
 for(const [name,asset] of Object.entries(manifest)){
  const png=Buffer.concat(asset.files.map(p=>fs.readFileSync(path.join(root,p))));
  assert.equal(crypto.createHash('sha256').update(png).digest('hex'),asset.sha256,name);
  const target=path.join(dest,'arena-'+name+'.webp');
  cp.execFileSync('python3',['-c','import sys,io; from PIL import Image; im=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB"); assert im.size==(1536,1024); im.save(sys.argv[1],quality=93,method=6)',target],{input:png});
  console.log('Original arena '+name+' hash verified; full-resolution WebP '+fs.statSync(target).size+' bytes.');
 }
};
