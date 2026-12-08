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
 const hall=require('../dev/art-originals/approved-hall.json'),source=Buffer.concat(hall.files.map(p=>fs.readFileSync(path.join(root,p))));
 assert.equal(crypto.createHash('sha256').update(source).digest('hex'),hall.sha256,'approved hall');
 const exact=path.join(dest,'approved-hall.webp');fs.writeFileSync(exact,source);
 // Mobile uses lossless crops of the same original artwork, without redrawing.
 cp.execFileSync('python3',['-c','from PIL import Image; import sys,os; im=Image.open(sys.argv[1]); assert im.size==(1672,941); out=sys.argv[2]; crops={"title":(620,0,1052,202),"heroes":(212,112,750,805),"monsters":(925,112,1462,805)}; [(im.crop(box).save(os.path.join(out,"approved-"+name+".png"))) for name,box in crops.items()]',exact,dest]);
 // Lossless native-size artwork slices; the original WebP is never overwritten.
 cp.execFileSync('python3',['-c','from PIL import Image; import sys,os; im=Image.open(sys.argv[1]); out=sys.argv[2]; crops={"back":(0,850,104,941),"hero":(126,850,318,941),"gear":(317,850,509,941),"talents":(507,850,699,941),"battle":(715,830,915,941),"quests":(912,850,1104,941),"rating":(1098,850,1290,941),"chronicle":(1284,850,1476,941),"settings":(1568,850,1672,941)}; [(im.crop(box).save(os.path.join(out,"nav-"+name+".png"))) for name,box in crops.items()]',exact,dest]);
 console.log('Approved hall: original WebP bytes preserved, lossless mobile and navigation crops generated.');
};
