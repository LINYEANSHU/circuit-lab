// node test/transient-bench.cjs <baseline git revision>
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'..');
const baseline = process.argv[2] || 'HEAD';
const T = 300.15;

function load(old){
  const win={CL:{I18N:{t:x=>x,pick:(_,en)=>en}}};
  for (const name of ['util','analog','netlist','solver','examples']){
    const file='js/'+name+'.js';
    const code=old ? execFileSync('git',['show',baseline+':'+file],{cwd:root,encoding:'utf8'})
      : fs.readFileSync(path.join(root,file),'utf8');
    vm.compileFunction(code,['window'],{filename:file})(win);
  }
  return win.CL;
}

function run(CL,circuit,net,steps){
  const dc=CL.solver.solveDC(circuit,net,T);
  assert.ok(dc.ok);
  const cfg={steps,tstop:0.008,traces:[1,net.nodeCount-1].map(ref=>({key:'v'+ref,type:'node',ref}))};
  return ()=>CL.solver.runTransient(circuit,net,dc,T,cfg);
}

function experiment(CL,id,steps){
  const circuit=CL.examples.list.find(e=>e.id===id).build();
  return run(CL,circuit,CL.netlist.build(circuit),steps);
}

function ladder(CL,stages){
  const elements=[{id:'V',type:'vac',nodes:[1,0],params:{dc:0,ac:1,freq:1000}}];
  for (let i=1;i<=stages;i++){
    elements.push({id:'R'+i,type:'res',nodes:[i,i+1],params:{R:1000}});
    elements.push({id:'C'+i,type:'cap',nodes:[i+1,0],params:{C:1e-9}});
  }
  return run(CL,{elements,wires:[]},{nodeCount:stages+2,warnings:[],errors:[],pn:(el,i)=>el.nodes[i]},4000);
}

const before=load(true), after=load(false);
function compare(a,b){
  const plain=r=>({ok:r.ok,t:[...r.t],traces:[...r.traces].map(([k,v])=>[k,[...v]]),warnings:[...r.warnings],fail:r.fail});
  assert.deepEqual(plain(a()),plain(b()));
}
for (const ex of after.examples.list) compare(experiment(before,ex.id,200),experiment(after,ex.id,200));
console.log('Two node traces checked in',after.examples.list.length,'stock labs.');
for (const [name,make] of [
  ['Lab 16',cl=>experiment(cl,'rc-filter',4000)],
  ['24-stage RC ladder',cl=>ladder(cl,24)],
  ['48-stage RC ladder',cl=>ladder(cl,48)],
]){
  const a=make(before), b=make(after);
  compare(a,b);
  const timed=fn=>{const start=performance.now();fn();return performance.now()-start;};
  const old=[],fresh=[];
  for (let i=0;i<12;i++){
    if (i%2) {old.push(timed(a));fresh.push(timed(b));}
    else {fresh.push(timed(b));old.push(timed(a));}
  }
  const median=times=>times.slice(3).sort((a,b)=>a-b)[4];
  const t0=median(old), t1=median(fresh);
  console.log(name,'4000 steps, median of 9:',t0.toFixed(2),'ms ->',t1.toFixed(2),'ms', (t0/t1).toFixed(2)+'x');
}
