'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url'),{chromium}=require('playwright-core');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),reference=read('tests/fixtures/hm-board-reference.css');
const manifest=require('./fixtures/hm-board-reference.json');
assert.equal(crypto.createHash('sha1').update('blob '+Buffer.byteLength(reference)+'\0').update(reference).digest('hex'),manifest.cssBlob);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'psr-board-parity-'));
const assets=pathToFileURL(path.join(root,'public','art')+path.sep).href;
const shared=read('public/shared/board-surface.css'),host=read('public/style.css');
const gemTypes=['sapphire','ruby','emerald','onyx'];
const data=Array.from({length:36},(_,i)=>({type:gemTypes[(i+Math.floor(i/6))%4],ti:(i+Math.floor(i/6))%4,value:i%7===0?5:i%4===0?3:1}));
const input=JSON.stringify(data);
const common=`
html,body{margin:0!important;padding:0!important;width:100%;height:100%;background:#17181b!important;display:block!important;}
#battle{display:block!important;position:static!important}
#battle .arena-frame{position:static!important;padding:0!important;overflow:visible!important;width:auto!important}
#board{position:absolute!important;top:30px!important;left:30px!important;margin:0!important;width:var(--fixture-size)!important;height:var(--fixture-size)!important;--bt3-board:url('${assets}ui/battle3-board-full.webp')!important;background-image:url('${assets}gems/board.webp')!important;background-size:cover!important;background-position:center!important;}
#board .cell-bg i{background:rgba(10,11,14,.34);border-color:rgba(230,220,200,.10);opacity:1}
`;
function make(name,css,js){
 const html='<!doctype html><meta charset="utf-8"><style>'+css+'\n'+common+'</style><body class="bt-gold"><div id="battle"><div class="arena-frame"><div class="board" id="board"></div></div></div><script>const N=6,boardEl=document.getElementById("board"),GEM_SVG=Object.fromEntries('+JSON.stringify(gemTypes)+'.map(k=>[k,\'<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image href="'+assets+'gems/\'+k+\'.webp" x="0.0" y="0.0" width="100" height="100" preserveAspectRatio="xMidYMid meet"/></svg>\']));let aimKind="fire";const FIRE_RADIUS=2;'+js+'\nconst data='+input+';buildBoard();data.forEach((t,i)=>createTile(t,Math.floor(i/6),i%6));</script>';
 const target=path.join(dir,name+'.html');fs.writeFileSync(target,html);return pathToFileURL(target).href;
}
const original=make('hm',reference,read('tests/fixtures/hm-board-reference.js'));
const candidate=make('psr',host+'\n'+shared,read('public/shared/board-surface.js')+'\nconst S=createBoardSurface({boardEl,N,GEM_SVG,document});const {buildBoard,createTile,showCross,hideCross}=S;');
(async()=>{let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});
 for(const width of [1440,390,320]){
  const size=width>700?540:width-64,results=[];
  for(const [name,url] of [['hm',original],['psr',candidate]]){
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'no-preference'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(url);
   await page.evaluate(size=>document.documentElement.style.setProperty('--fixture-size',size+'px'),size);
   await page.locator('#board .tile').last().waitFor();await page.evaluate(()=>document.fonts.ready);
   const styles=await page.evaluate(()=>{
    const pick=(selector,props,pseudo)=>{const s=getComputedStyle(document.querySelector(selector),pseudo);return Object.fromEntries(props.map(p=>[p,s.getPropertyValue(p)]));};
    return {board:pick('#board',['border-radius','overflow','background-size','filter']),frame:pick('#board',['top','left','width','height','background-size','z-index'],'::after'),tile:pick('.tile',['width','height','transition-duration','transition-timing-function']),gem:pick('.tile .gem',['width','height','margin-top','margin-left','transition-duration']),badge:pick('.tile .mult',['font-size','line-height','font-weight','color','background-color','border-radius','border-top-color']),cell:pick('.cell-bg i',['background-color','border-top-color','opacity']),corner:pick('.tile.corner-tl .mult',['right','bottom','left','top']),seams:document.querySelectorAll('.turn-glow .seam').length};
   });
   assert.deepEqual(errors,[]);if(process.env.CI){fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/parity-'+name+'-'+width+'.png',clip:{x:0,y:0,width:Math.min(width,size+60),height:size+60}});}
   if(name==='psr'){
    await page.emulateMedia({reducedMotion:'reduce'});
    for(const selector of ['.tile','.tile .gem']){
     assert.equal(await page.locator(selector).first().evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
    }
   }
   results.push(styles);await page.close();
  }
  assert.deepEqual(results[1],results[0],'HM/PSR computed board properties at '+width);
 }
 console.log('Pinned original HM vs shared PSR: computed field, frame, gem, badge and seam styles equal at 1440/390/320; paired screenshots captured.');
 }finally{if(browser)await browser.close();fs.rmSync(dir,{recursive:true,force:true});}})().catch(e=>{console.error(e);process.exitCode=1;});
