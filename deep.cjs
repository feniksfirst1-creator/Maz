const ctx=require('./harness.cjs');const API=ctx.INNC_ADMIN_API;
console.log('MOD pool',API.MODERATOR_QUESTIONS.length);
let fails=0;const f=(m)=>{fails++;if(fails<15)console.log('FAIL',m)};
for(const mode of ['PRO','IQE'])for(const fn of API.POOLS[mode])for(let i=0;i<1500;i++){
  const q=fn();
  if(q.type==='radio'){ if(new Set(q.options).size!==q.options.length)f(fn.name+' dup '+q.options);
    if(fn.name==='inequality'){const m=/(\d+)x > (\d+)/.exec(q.text);const a=+m[1],rhs=+m[2];const ok=q.options.filter(o=>a*(+o)>rhs);if(ok.length!==1||q.options[q.correct]!==ok[0])f('ineq '+q.text+q.options)}
    if(fn.name==='anagram'){const m=/«(.+)»/.exec(q.text)[1];const srt=w=>w.split('').sort().join('');const good=q.options.filter(o=>srt(o)===srt(m));if(good.length!==1)f('anagram '+q.text+q.options)}
  } else { if(/undefined|NaN|ост/.test(q.correct)||/\.\d{3,}/.test(q.correct))f(fn.name+' '+q.text+' -> '+q.correct)}
}
for(const n of [10,20,30])for(const mode of['PRO','IQE']){const qs=ctx.__gen(mode,n);if(qs.length!==n||qs.some(q=>!q.text||!q.points))f('gen '+mode+n);
  if(new Set(qs.map(q=>q.text)).size!==qs.length)f('dupe text '+mode+n)}
// scoring
const S=API.score;
const mk=(q,v,mode='PRO')=>S({mode,questions:[q],answers:[v]}).earned;
const T=(c)=>({type:'text',correct:c,points:2,text:'x'});
const checks=[[mk(T('1/2'),'0,5'),2],[mk(T('1/2'),'2/4'),2],[mk(T('7'),' 7 '),2],[mk(T('7'),''),0],[mk(T('7'),null),0],[mk(T('суббота'),'Суббота'),2],[mk(T('-3'),'−3'),2],[mk(T('1/1'),'1'),2],[mk({type:'text',correct:'',points:2,text:'x'},''),0]];
checks.forEach(([got,exp],i)=>{if(got!==exp)f('score check '+i+' got '+got+' exp '+exp)});
console.log('moderator gen:',ctx.__gen('BASE').length);
console.log('fails',fails);process.exit(fails?1:0);
// extra checks for new generators
for(const name of ['seqPrimes','seqSquarePlus','seqDoubleAdd','matrixMissing','caesarShift','analogyNum','workTogether','ageDifference','oddMultiple']){
  const fn=[...API.POOLS.IQE].find(f=>f.name===name); if(!fn){console.log('NOT IN POOL',name);continue}
  for(let i=0;i<2000;i++){const q=fn();
    if(name==='oddMultiple'){const k=0;const nums=q.options.map(Number);const mult=[3,4,6,7,9].filter(k=>nums.filter(n=>n%k===0).length===3);if(mult.length<1||nums[q.correct]%mult[0]===0&&mult.length===1)console.log('ODD BAD',q.options,q.correct)}
    if(q.type==='text'&&(!q.correct||/NaN|undefined|-/.test(q.correct)&&name!=='seqSquarePlus'))console.log('BAD',name,q.text,q.correct);
  }}
console.log('extra checks done');
