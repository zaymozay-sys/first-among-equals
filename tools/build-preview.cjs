'use strict';
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const root=path.join(__dirname,'..'),out=path.join(root,'preview-dist');
const globals={balance:[],tiers:[],hero:['Tiers','Balance'],items:['Tiers','Hero','Balance'],factions:['Tiers','Balance'],bestiary:['Tiers','Gear','Balance']};
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
async function main(){
 fs.rmSync(out,{recursive:true,force:true});fs.cpSync(path.join(root,'public'),out,{recursive:true});
 const plugin={name:'offline-baseline',setup(build){
  build.onLoad({filter:/development-rules\.cjs$/},()=>{
   let src=read('src/development-rules.cjs').replace("const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');",'');
   src=src.replace(/require\(core\+'([^']+)'\)/g,(_,name)=>"require('../vendor/game-core/src/"+name+"')");
   const start=src.indexOf('function load('),end=src.indexOf('function createDevelopmentRules(');
   if(start<0||end<start)throw Error('Baseline loader changed');
   // Build fixed lexical wrappers around the pinned legacy modules. No eval or runtime VM.
   const cases=Object.entries(globals).map(([name,keys])=>{
    const code=read('dev/legacy/wip-'+name+'-293.cjs');
    return 'case '+JSON.stringify(name)+': (function(_t,module,require'+keys.map(k=>','+k).join('')+'){\n'+code+'\n})(s=>s,module,undefined'+keys.map(k=>',globals.'+k).join('')+'); break;';
   }).join('\n');
   src=src.slice(0,start)+'function load(name,globals={}){const module={exports:{}};switch(name){'+cases+'default:throw Error("Unknown baseline");}return module.exports;}\n'+src.slice(end);
   return {contents:src,loader:'js',resolveDir:path.join(root,'src')};
  });
  build.onLoad({filter:/protocol\.cjs$/},args=>{
   const source=fs.readFileSync(args.path,'utf8'),needle="Buffer.byteLength(raw,'utf8')";
   if(!source.includes(needle))throw Error('Protocol length guard changed');
   return {contents:source.replace(needle,'new TextEncoder().encode(raw).length'),loader:'js',resolveDir:path.dirname(args.path)};
  });
 }};
 await esbuild.build({entryPoints:[path.join(root,'src/browser-preview.cjs')],bundle:true,platform:'browser',target:'es2022',outfile:path.join(out,'preview-engine.js'),plugins:[plugin],legalComments:'inline'});
 let app=read('public/app.js');
 const anchor='async function api(url,body){';
 if(!app.includes(anchor))throw Error('API anchor missing');
 app=app.replace(anchor,anchor+'if(globalThis.PSRPreview)return globalThis.PSRPreview.api(url,body);').replaceAll("'/art/","'art/").replace("im.src='/'+art","im.src=art");
 fs.writeFileSync(path.join(out,'app.js'),app);
 fs.writeFileSync(path.join(out,'style.css'),read('public/style.css').replaceAll("url('/art/","url('art/"));
 let html=read('public/index.html').replace('href="/style.css"','href="style.css"').replaceAll('href="/shared/','href="shared/').replaceAll('src="/shared/','src="shared/').replace('<script defer src="/app.js"></script>','<script defer src="preview-engine.js"></script><script defer src="app.js"></script>').replace('Локальный прототип','Офлайн-альфа').replace('техническая сборка, без наград и сохранений','офлайн-альфа · без аккаунтов, наград и сохранений');
 fs.writeFileSync(path.join(out,'index.html'),html);
 fs.copyFileSync(path.join(root,'vendor/game-core/LICENSE'),path.join(out,'LICENSE-game-core.txt'));
 fs.writeFileSync(path.join(out,'.nojekyll'),'');
 fs.writeFileSync(path.join(out,'START.txt'),'Open index.html in a current browser. Offline PvE preview only. No login, saves, or real PvP. Keep all files together.\n');
 console.log('Offline browser preview created: '+out);
}
main().catch(e=>{console.error(e);process.exitCode=1;});
