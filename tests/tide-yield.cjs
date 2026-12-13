// Gross coloured mana on identical full boards. No spell cost, theft or enemy effects.
const E=require('node:path').resolve(process.argv[2]||'../review','js/engine.js');
const engine=require(E);
let seed=20261214;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const samples=[[],[],[],[]];
for(let i=0;i<10000;i++){
 const t=Array(36).fill(-1),v=Array(36).fill(0);
 engine.fillEmpty(t,v,rand,{x5:.05,x3:.12});
 const best=[0,0,0,0];
 for(let from=0;from<3;from++)for(let to=0;to<3;to++){
  if(from===to||!t.includes(from))continue;
  const sum=[0,0,0,0];
  engine.resolve(t.map(x=>x===from?to:x),v.slice(),[0,0,0,0],3,(types,values,bon)=>{
   for(let j=0;j<36;j++)if(types[j]>=0&&types[j]<3&&bon[j]){
    const b=bon[j],n=values[j];
    sum[0]+=n*b;sum[1]+=n*Math.min(b,3);sum[2]+=n*Math.min(b,2);sum[3]+=n;
   }
  });
  sum.forEach((s,k)=>best[k]=Math.max(best[k],s));
 }
 best.forEach((s,k)=>samples[k].push(s));
}
for(const [k,a] of samples.entries()){
 a.sort((x,y)=>x-y);
 console.log(['current','max3','max2','base'][k],{median:a[4999],p95:a[9499],max:a.at(-1),hundred:a.filter(n=>n>=100).length});
}
