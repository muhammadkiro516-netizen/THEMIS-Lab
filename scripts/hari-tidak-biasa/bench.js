const T=require('./engine.js'),c=require('crypto'); console.log('sha ok',T.sha('abc')===c.createHash('sha256').update('abc').digest('hex'),T.sha('x'.repeat(200))===c.createHash('sha256').update('x'.repeat(200)).digest('hex'));
for(const odd of[false,true]){const g=T.rng(5),N=1500,R={};let asked=0;const t0=Date.now();
for(let k=0;k<N;k++){const t=T.train(g,odd),cars=[...Array(t.n).keys()];const y=q=>t.up[q]+g.n(odd?4:0,odd?20:14);
 let b=T.belief(t.n);for(let i=0;i<10;i++){const q=Math.floor(g.u()*t.n);b=T.tell(b,q,y(q));}
 let a=T.belief(t.n),av=cars.filter(()=>g.u()<.6);for(let i=0;i<3;i++){const q=T.ask(a,av);if(q.v<.05||q.c===null)break;a=T.tell(a,q.c,y(q.c));av=av.filter(x=>x!==q.c);asked++;}
 const Z=T.hist.map(()=>Array(12).fill(0)),pl={none:Z,random:T.spreadAny(t.n),'hist+len':T.share(T.belief(t.n).m),ten:T.share(b.m),ask3:T.share(a.m)};const b0=T.peak(t.arr,Z,t.w,.3);
 for(const n in pl){const v=T.peak(t.arr,pl[n],t.w,.3);(R[n]??=[]).push([v,v-b0>1]);}}
console.log(odd?'odd':'normal',Date.now()-t0+'ms','asked',(asked/N).toFixed(2));for(const n in R)console.log(n.padEnd(9),(R[n].reduce((s,v)=>s+v[0],0)/N).toFixed(1),(100*R[n].filter(v=>v[1]).length/N).toFixed(1)+'% worse')}
