const fs=require('fs'),vm=require('vm');
const file=process.argv[2]||require('path').join(__dirname,'..','src','assets','app.js');
const store={};
const ctx={console,Math,JSON,Date,Set,Map,Array,Object,String,Number,Promise,setTimeout,clearTimeout,setInterval,clearInterval,
 localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}},
 document:{querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},createElement:()=>({})},
 location:{search:'',href:''},crypto:{randomUUID:()=>'x'}};
ctx.window=ctx;ctx.addEventListener=()=>{};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(file,'utf8').replace('window.renderHome=renderHome;','window.__gen=gen;window.renderHome=renderHome;'),ctx);
module.exports=ctx;
if(require.main===module){
 const API=ctx.INNC_ADMIN_API;const bad={};
 const note=(n,m)=>{(bad[n]??=new Set()).add(m)};
 for(const mode of ['PRO','IQE']){
  for(const fn of API.POOLS[mode]){
   for(let i=0;i<400;i++){
    const q=fn();
    if(!q||!q.text)note(fn.name,'no text');
    else if(q.type==='radio'){
      const u=new Set(q.options);
      if(u.size!==q.options.length)note(fn.name,'duplicate options: '+q.options.join('|'));
      if(q.correct<0||q.correct>=q.options.length)note(fn.name,'bad correct');
    } else {
      if(/undefined|NaN/.test(q.correct))note(fn.name,'bad answer: '+q.text+' -> '+q.correct);
      if(/\.\d{3,}/.test(q.correct))note(fn.name,'ugly decimal: '+q.text+' -> '+q.correct);
      if(/ост/.test(q.correct))note(fn.name,'format answer: '+q.correct);
    }
   }
  }
 }
 for(const [k,v] of Object.entries(bad))console.log(k,'=>',[...v].slice(0,3));
 for(const mode of ['PRO','IQE','BASE']){
  const qs=ctx.__gen(mode);
  const broken=qs.filter(q=>!q||!q.text||(q.type!=='radio'&&q.type!=='text'));
  console.log(mode,'count',qs.length,'broken',broken.length);if(broken.length)process.exitCode=1;
 }
}
